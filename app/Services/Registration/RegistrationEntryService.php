<?php

namespace App\Services\Registration;

use App\Enums\PaymentStatus;
use App\Models\Athlete;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\EmbuTeamTechnique;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\Registration;
use App\Models\Technique;
use App\Services\ParticipantEligibilityService;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RegistrationEntryService
{
    public function __construct(
        private readonly ParticipantEligibilityService $eligibility
    ) {}

    /**
     * Add an athlete into a match category for an event.
     */
    public function addMatchCategory(
        Event $activeEvent,
        Athlete $athlete,
        string $matchCategoryId,
        int $teamNumber = 1
    ): void {
        DB::transaction(function () use ($activeEvent, $athlete, $matchCategoryId, $teamNumber): void {
            $athlete = Athlete::query()->whereKey($athlete)->lockForUpdate()->firstOrFail();
            abort_unless($athlete->contingent()->whereBelongsTo($activeEvent)->exists(), 404);

            $matchCategory = EventMatchCategory::query()
                ->whereBelongsTo($activeEvent)
                ->whereKey($matchCategoryId)
                ->where('is_active', true)
                ->whereNull('merged_into_id')
                ->with('ageCategory:id,min_age,max_age')
                ->lockForUpdate()
                ->first();

            if ($matchCategory === null) {
                throw ValidationException::withMessages([
                    'event_match_category_id' => 'Nomor pertandingan tidak tersedia untuk event ini.',
                ]);
            }

            $this->ensureAthleteEligibleForMatchCategory($athlete, $matchCategory, $activeEvent);

            if (AthleteMatchCategoryEntry::query()
                ->where('athlete_id', $athlete->id)
                ->where('event_match_category_id', $matchCategory->id)
                ->exists()) {
                throw ValidationException::withMessages([
                    'event_match_category_id' => 'Atlet sudah terdaftar pada nomor pertandingan ini.',
                ]);
            }

            $maximumCategories = $activeEvent->max_match_categories_per_athlete;
            $registeredCategories = AthleteMatchCategoryEntry::query()
                ->whereBelongsTo($activeEvent)
                ->where('athlete_id', $athlete->id)
                ->count();

            if ($maximumCategories !== null && $registeredCategories >= $maximumCategories) {
                throw ValidationException::withMessages([
                    'event_match_category_id' => "Atlet hanya dapat mengikuti maksimal {$maximumCategories} nomor pertandingan pada event ini.",
                ]);
            }

            $teamEntries = AthleteMatchCategoryEntry::query()
                ->where('event_match_category_id', $matchCategory->id)
                ->whereHas('athlete', fn ($athleteQuery) => $athleteQuery->where('contingent_id', $athlete->contingent_id))
                ->when($matchCategory->type === 'embu', fn ($query) => $query->where('team_number', $teamNumber))
                ->count();

            if ($teamEntries >= $matchCategory->max_athletes_per_team) {
                throw ValidationException::withMessages($matchCategory->type === 'embu'
                    ? ['team_number' => "Tim ini sudah mencapai batas {$matchCategory->max_athletes_per_team} atlet. Pilih tim lain."]
                    : ['event_match_category_id' => "Kontingen sudah mencapai batas {$matchCategory->max_athletes_per_team} atlet untuk nomor pertandingan ini."]);
            }

            AthleteMatchCategoryEntry::create([
                'event_id' => $activeEvent->id,
                'athlete_id' => $athlete->id,
                'event_match_category_id' => $matchCategory->id,
                'team_number' => $matchCategory->type === 'embu' ? $teamNumber : 1,
            ]);
        });
    }

    /**
     * Remove an athlete's match category entry.
     */
    public function destroyAthleteMatchCategoryEntry(
        Event $activeEvent,
        Athlete $athlete,
        AthleteMatchCategoryEntry $entry
    ): void {
        abort_unless($entry->event_id === $activeEvent->id && $entry->athlete_id === $athlete->id, 404);

        $entry->delete();
        $registration = Registration::query()
            ->where('event_id', $activeEvent->id)
            ->where('contingent_id', $athlete->contingent_id)
            ->first();

        if ($registration !== null) {
            $this->removeTechniquesForEmptyTeam($registration, $entry);
        }
    }

    /**
     * Remove a contingent registration's athlete match category entry.
     */
    public function destroyRegistrationAthleteMatchCategoryEntry(
        Registration $registration,
        Athlete $athlete,
        AthleteMatchCategoryEntry $entry
    ): void {
        abort_unless($athlete->contingent_id === $registration->contingent_id, 404);
        abort_unless($entry->event_id === $registration->event_id && $entry->athlete_id === $athlete->id, 404);

        $entry->delete();
        $this->removeTechniquesForEmptyTeam($registration, $entry);
    }

    /**
     * Bulk store Entry by Number (mass category selection for a contingent).
     */
    public function storeEntryByNumber(
        Registration $registration,
        array $categoryIds,
        array $athleteAssignments = []
    ): void {
        $event = $registration->event;
        $contingent = $registration->contingent;
        $uniqueCategoryIds = collect($categoryIds)->unique();
        $assignments = collect($athleteAssignments);

        DB::transaction(function () use ($event, $contingent, $uniqueCategoryIds, $assignments, $registration): void {
            $athletes = Athlete::query()
                ->where('contingent_id', $contingent->id)
                ->select(['id', 'contingent_id', 'name', 'gender', 'kyu_dan'])
                ->get()
                ->keyBy('id');

            $categories = EventMatchCategory::query()
                ->whereBelongsTo($event)
                ->whereIn('id', $uniqueCategoryIds)
                ->where('is_active', true)
                ->whereNull('merged_into_id')
                ->with('ageCategory:id,min_age,max_age')
                ->get()
                ->keyBy('id');

            // Pre-load all current entries for contingent athletes to eliminate N+1 queries
            $existingEntries = AthleteMatchCategoryEntry::query()
                ->whereBelongsTo($event)
                ->whereIn('athlete_id', $athletes->keys())
                ->get(['id', 'athlete_id', 'event_match_category_id']);

            $athleteEntriesMap = [];
            foreach ($existingEntries as $entry) {
                $athleteEntriesMap[$entry->athlete_id][$entry->event_match_category_id] = true;
            }

            foreach ($categories as $category) {
                // If specific athlete was chosen for this category:
                $assignedAthleteId = $assignments->get($category->id);
                $targetAthlete = $assignedAthleteId ? $athletes->get($assignedAthleteId) : null;

                // Auto-match an available athlete from contingent if not explicitly assigned
                if (! $targetAthlete) {
                    $targetAthlete = $athletes->first(function (Athlete $athlete) use ($category, $event, &$athleteEntriesMap) {
                        if (! empty($athleteEntriesMap[$athlete->id][$category->id])) {
                            return false;
                        }

                        $currentCount = isset($athleteEntriesMap[$athlete->id]) ? count($athleteEntriesMap[$athlete->id]) : 0;

                        if ($event->max_match_categories_per_athlete && $currentCount >= $event->max_match_categories_per_athlete) {
                            return false;
                        }

                        if ($category->gender && $category->gender !== 'mixed') {
                            $expected = in_array(strtolower($category->gender), ['male', 'putra', 'l'], true) ? ['l', 'male', 'putra'] : ['p', 'female', 'putri'];
                            if (! in_array(strtolower($athlete->gender ?? ''), $expected, true)) {
                                return false;
                            }
                        }

                        return true;
                    });
                }

                // If contingent does not yet have an athlete matching the category, create a designated slot entry
                if (! $targetAthlete) {
                    $isFemale = in_array(strtolower($category->gender ?? ''), ['female', 'putri', 'p'], true);
                    $targetAthlete = Athlete::create([
                        'contingent_id' => $contingent->id,
                        'name' => "Kenshi {$contingent->name} ({$category->name})",
                        'gender' => $isFemale ? 'P' : 'L',
                        'kyu_dan' => 'Kyu III',
                    ]);
                    $athletes->put($targetAthlete->id, $targetAthlete);
                }

                if (empty($athleteEntriesMap[$targetAthlete->id][$category->id])) {
                    AthleteMatchCategoryEntry::create([
                        'event_id' => $event->id,
                        'athlete_id' => $targetAthlete->id,
                        'event_match_category_id' => $category->id,
                        'team_number' => 1,
                    ]);
                    $athleteEntriesMap[$targetAthlete->id][$category->id] = true;
                }
            }

            $this->syncRegistrationFees($registration);
        });
    }

    /**
     * Update team number for an embu category entry.
     */
    public function updateRegistrationAthleteTeam(
        Registration $registration,
        Athlete $athlete,
        AthleteMatchCategoryEntry $entry,
        int $newTeamNumber
    ): void {
        abort_unless($athlete->contingent_id === $registration->contingent_id && $entry->athlete_id === $athlete->id && $entry->event_id === $registration->event_id, 404);

        $category = EventMatchCategory::query()
            ->whereKey($entry->event_match_category_id)
            ->whereBelongsTo($registration->event)
            ->firstOrFail();
        abort_unless($category->type === 'embu', 404);

        if ($entry->team_number === $newTeamNumber) {
            return;
        }

        DB::transaction(function () use ($registration, $entry, $category, $newTeamNumber): void {
            EventMatchCategory::query()->whereKey($category)->lockForUpdate()->firstOrFail();
            $teamCount = AthleteMatchCategoryEntry::query()
                ->where('event_match_category_id', $category->id)
                ->where('team_number', $newTeamNumber)
                ->whereHas('athlete', fn ($query) => $query->where('contingent_id', $registration->contingent_id))
                ->count();

            if ($teamCount >= $category->max_athletes_per_team) {
                throw ValidationException::withMessages(['team_number' => 'Tim tujuan sudah penuh.']);
            }

            $previousTeamNumber = $entry->team_number;
            $entry->update(['team_number' => $newTeamNumber]);
            $this->removeTechniquesForEmptyTeam($registration, $entry, $previousTeamNumber);
        });
    }

    /**
     * Store technique for a team in an embu match category.
     */
    public function storeRegistrationTeamTechnique(
        Registration $registration,
        EventMatchCategory $category,
        int $teamNumber,
        array $validated
    ): void {
        abort_unless($category->event_id === $registration->event_id && $category->type === 'embu'
            && $category->is_active && $category->merged_into_id === null && $teamNumber >= 1 && $teamNumber <= 20, 404);

        $teamHasAthletes = AthleteMatchCategoryEntry::query()
            ->where('event_match_category_id', $category->id)
            ->where('team_number', $teamNumber)
            ->whereHas('athlete', fn ($query) => $query->where('contingent_id', $registration->contingent_id))
            ->exists();
        if (! $teamHasAthletes) {
            throw ValidationException::withMessages(['technique_id' => 'Tambahkan atlet ke tim sebelum memilih teknik.']);
        }

        $query = EmbuTeamTechnique::query()
            ->where('contingent_id', $registration->contingent_id)
            ->where('event_match_category_id', $category->id)
            ->where('team_number', $teamNumber);

        DB::transaction(function () use ($validated, $query, $registration, $category, $teamNumber): void {
            $techniqueId = $validated['technique_id'] ?? null;
            if (! $techniqueId) {
                $name = trim($validated['technique_name'] ?? '');
                if ($name === '') {
                    throw ValidationException::withMessages(['technique_name' => 'Nama teknik wajib diisi.']);
                }

                $technique = Technique::query()->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])->first();
                if (! $technique) {
                    $technique = Technique::create([
                        'name' => $name,
                        'order' => min(1000, (Technique::query()->max('order') ?? 0) + 1),
                        'is_active' => true,
                    ]);
                }
                if (! $technique->is_active) {
                    throw ValidationException::withMessages(['technique_name' => 'Teknik ini sudah ada tetapi belum aktif di Master Teknik.']);
                }
                $techniqueId = $technique->id;
            }

            if ((clone $query)->where('technique_id', $techniqueId)->exists()) {
                throw ValidationException::withMessages(['technique_id' => 'Teknik ini sudah dipilih untuk tim tersebut.']);
            }

            EmbuTeamTechnique::create([
                'event_id' => $registration->event_id,
                'contingent_id' => $registration->contingent_id,
                'event_match_category_id' => $category->id,
                'team_number' => $teamNumber,
                'technique_id' => $techniqueId,
                'order' => ((clone $query)->max('order') ?? 0) + 1,
            ]);
        });
    }

    /**
     * Delete technique from an embu team.
     */
    public function destroyRegistrationTeamTechnique(
        Registration $registration,
        EventMatchCategory $category,
        int $teamNumber,
        string $teamTechniqueId
    ): void {
        abort_unless($category->event_id === $registration->event_id && $category->type === 'embu', 404);

        $technique = EmbuTeamTechnique::query()->find($teamTechniqueId);
        if (! $technique) {
            return;
        }

        abort_unless($technique->event_id === $registration->event_id
            && $technique->contingent_id === $registration->contingent_id
            && $technique->event_match_category_id === $category->id
            && $technique->team_number === $teamNumber, 404);

        $technique->delete();
    }

    /**
     * Remove orphaned techniques if a team becomes empty.
     */
    public function removeTechniquesForEmptyTeam(
        Registration $registration,
        AthleteMatchCategoryEntry $entry,
        ?int $teamNumber = null
    ): void {
        $teamNumber ??= $entry->team_number;
        $category = $entry->matchCategory;
        if ($category?->type !== 'embu') {
            return;
        }

        $hasAthletes = AthleteMatchCategoryEntry::query()
            ->where('event_match_category_id', $entry->event_match_category_id)
            ->where('team_number', $teamNumber)
            ->whereHas('athlete', fn ($query) => $query->where('contingent_id', $registration->contingent_id))
            ->exists();

        if (! $hasAthletes) {
            EmbuTeamTechnique::query()
                ->where('contingent_id', $registration->contingent_id)
                ->where('event_match_category_id', $entry->event_match_category_id)
                ->where('team_number', $teamNumber)
                ->delete();
        }
    }

    /**
     * Synchronize registration fee amounts with participant counts.
     */
    public function syncRegistrationFees(Registration $registration): void
    {
        $event = $registration->event;
        if (! $event->is_paid) {
            $registration->update([
                'verification_code' => null,
                'total_amount' => 0,
                'final_amount' => 0,
                'payment_status' => PaymentStatus::Verified,
                'payment_amount' => 0,
                'payment_verified_at' => null,
                'payment_verified_by' => null,
                'payment_note' => 'Event gratis; pembayaran tidak diperlukan.',
            ]);

            return;
        }

        $athleteCount = Athlete::query()->where('contingent_id', $registration->contingent_id)
            ->whereHas('matchCategoryEntries', fn ($query) => $query->where('event_id', $registration->event_id))->count();
        $base = (float) $event->fee_per_contingent + $athleteCount * (float) $event->fee_per_athlete;
        if ($registration->verification_code === null) {
            Event::query()->whereKey($registration->event_id)->lockForUpdate()->firstOrFail();
        }
        $code = $registration->verification_code ?? Registration::nextVerificationCode($registration->event_id);
        $amount = $base + $code;
        $changes = ['verification_code' => $code, 'total_amount' => $base, 'final_amount' => $amount];
        if ((float) $registration->final_amount !== $amount || (float) $registration->total_amount !== $base) {
            $registration->update($changes);
        }
    }

    /**
     * Check athlete eligibility for a match category.
     */
    private function ensureAthleteEligibleForMatchCategory(Athlete $athlete, EventMatchCategory $matchCategory, Event $event): void
    {
        $this->eligibility->validateCategory($event, $athlete, $matchCategory, 'event_match_category_id');

        if ($matchCategory->min_weight !== null && ($athlete->weight === null || (float) $athlete->weight < (float) $matchCategory->min_weight)) {
            throw ValidationException::withMessages([
                'event_match_category_id' => 'Berat badan atlet belum memenuhi batas minimal nomor pertandingan.',
            ]);
        }

        if ($matchCategory->max_weight !== null && ($athlete->weight === null || (float) $athlete->weight > (float) $matchCategory->max_weight)) {
            throw ValidationException::withMessages([
                'event_match_category_id' => 'Berat badan atlet melebihi batas maksimal nomor pertandingan.',
            ]);
        }

        $ageCategory = $matchCategory->ageCategory;

        if ($ageCategory !== null && $athlete->event_age_category_id !== null) {
            if ($athlete->event_age_category_id !== $ageCategory->id) {
                throw ValidationException::withMessages([
                    'event_match_category_id' => 'Kelompok usia pilihan atlet berbeda dari nomor pertandingan. Gunakan Gabung Kelompok Usia Lain pada wizard untuk Embu ke kelompok lebih tua.',
                ]);
            }

            return;
        }

        if (! $this->eligibility->enabled($event) && $ageCategory !== null && ($ageCategory->min_age !== null || $ageCategory->max_age !== null)) {
            if ($athlete->birth_date === null) {
                throw ValidationException::withMessages([
                    'event_match_category_id' => 'Tanggal lahir atlet diperlukan untuk nomor pertandingan berdasarkan kelompok umur.',
                ]);
            }

            $age = (int) $athlete->birth_date->diffInYears($event->start_date);

            if (($ageCategory->min_age !== null && $age < $ageCategory->min_age)
                || ($ageCategory->max_age !== null && $age > $ageCategory->max_age)) {
                throw ValidationException::withMessages([
                    'event_match_category_id' => 'Usia atlet tidak sesuai dengan kelompok umur nomor pertandingan.',
                ]);
            }
        }
    }
}
