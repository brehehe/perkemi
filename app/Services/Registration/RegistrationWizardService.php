<?php

namespace App\Services\Registration;

use App\Enums\PaymentStatus;
use App\Models\Athlete;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\EmbuTeamTechnique;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\Official;
use App\Models\Registration;
use App\Models\User;
use App\Services\ParticipantEligibilityService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RegistrationWizardService
{
    public function __construct(
        private readonly ParticipantEligibilityService $eligibility
    ) {}

    public function updateContingent(Registration $registration, array $data): void
    {
        $registration->contingent->update($data);
    }

    public function saveOfficial(Registration $registration, array $data, ?Official $official = null): void
    {
        if ($official !== null) {
            abort_unless($official->contingent_id === $registration->contingent_id, 404);
        }

        $data['gender'] ??= $official?->gender ?? 'L';
        $registration->contingent->officials()->updateOrCreate(['id' => $official?->id], $data);
    }

    public function deleteOfficial(Registration $registration, Official $official): void
    {
        abort_unless($official->contingent_id === $registration->contingent_id, 404);
        $official->delete();
    }

    public function copyOfficial(Registration $registration, string $officialId): void
    {
        $source = Official::query()->with('contingent')->findOrFail($officialId);
        if ($source->contingent_id === $registration->contingent_id) {
            return;
        }

        $copy = $source->replicate();
        $copy->contingent_id = $registration->contingent_id;
        $copy->save();
    }

    public function copyAthlete(Registration $registration, string $athleteId, ?User $user = null): void
    {
        $source = Athlete::query()->with('contingent')->findOrFail($athleteId);
        if ($source->contingent_id === $registration->contingent_id) {
            return;
        }
        if ($source->contingent?->event_id === $registration->event_id) {
            throw ValidationException::withMessages([
                'athlete_id' => 'Atlet pada event yang sama harus tetap menggunakan kontingen asalnya.',
            ]);
        }

        $this->ensureIdentityAvailable($registration, $source->nik, $source->kenshi_number);

        $copy = $source->replicate(['school_document_path', 'school_verified_at', 'school_verified_by', 'school_verification_hash']);
        $copy->contingent_id = $registration->contingent_id;
        $copy->event_age_category_id = null;
        $this->eligibility->validateProfile($registration->event, $copy);
        $copy->save();

        if ($copy->kyu_dan) {
            $copy->rankHistories()->create([
                'changed_by' => $user?->id,
                'new_rank' => $copy->kyu_dan,
            ]);
        }
    }

    public function saveAthlete(
        Registration $registration,
        array $data,
        ?Athlete $athlete = null,
        ?UploadedFile $photo = null,
        ?UploadedFile $schoolDocument = null,
        ?User $user = null
    ): void {
        if ($athlete !== null) {
            abort_unless($athlete->contingent_id === $registration->contingent_id, 404);
        }

        $categoryIds = $data['category_ids'] ?? [];
        $promotedIds = $data['promoted_category_ids'] ?? [];
        $joinedGroupId = $data['joined_age_category_id'] ?? null;

        $maximum = (int) ($registration->event->max_match_categories_per_athlete ?? 1);
        if (count($categoryIds) > $maximum) {
            throw ValidationException::withMessages([
                'category_ids' => "Maksimal {$maximum} nomor pertandingan per atlet pada event ini.",
            ]);
        }
        if (array_diff($promotedIds, $categoryIds)) {
            throw ValidationException::withMessages([
                'promoted_category_ids' => 'Pilih nomor pertandingan sebelum memakai penyesuaian kelompok usia.',
            ]);
        }

        unset($data['category_ids'], $data['promoted_category_ids'], $data['joined_age_category_id'], $data['photo'], $data['school_document']);

        $candidate = $athlete ? clone $athlete : new Athlete;
        $candidate->fill($data);
        $this->eligibility->validateProfile($registration->event, $candidate);
        $this->ensureIdentityAvailable($registration, $data['nik'] ?? null, $data['kenshi_number'] ?? null, $athlete);

        DB::transaction(function () use ($registration, $athlete, $data, $categoryIds, $promotedIds, $joinedGroupId, $photo, $schoolDocument, $user): void {
            $selectedGroup = $registration->event->ageCategories()->whereKey($data['event_age_category_id'])
                ->where('is_active', true)->first();
            if ($selectedGroup === null) {
                throw ValidationException::withMessages([
                    'event_age_category_id' => 'Pilih kelompok usia yang tersedia pada event ini.',
                ]);
            }

            $joinedGroup = $joinedGroupId ? $registration->event->ageCategories()->whereKey($joinedGroupId)
                ->where('is_active', true)->first() : null;
            if ($joinedGroupId && $joinedGroup === null) {
                throw ValidationException::withMessages([
                    'joined_age_category_id' => 'Pilih kelompok usia tujuan yang tersedia pada event ini.',
                ]);
            }
            if ($joinedGroup && ($selectedGroup->max_age === null || $joinedGroup->min_age === null
                || $selectedGroup->max_age >= $joinedGroup->min_age)) {
                throw ValidationException::withMessages([
                    'joined_age_category_id' => 'Kelompok usia tujuan harus lebih tua dari kelompok asal.',
                ]);
            }

            $previousRank = $athlete?->kyu_dan;
            $savedAthlete = $registration->contingent->athletes()->updateOrCreate(['id' => $athlete?->id], $data);

            if ($previousRank !== $savedAthlete->kyu_dan) {
                $savedAthlete->rankHistories()->create([
                    'changed_by' => $user?->id,
                    'previous_rank' => $previousRank,
                    'new_rank' => $savedAthlete->kyu_dan,
                ]);
            }

            $event = $registration->event;
            $categories = EventMatchCategory::query()->whereBelongsTo($event)->whereIn('id', $categoryIds)
                ->where('is_active', true)->whereNull('merged_into_id')->with('ageCategory')->lockForUpdate()->get()->keyBy('id');

            if ($categories->count() !== count($categoryIds)) {
                throw ValidationException::withMessages([
                    'category_ids' => 'Salah satu nomor pertandingan tidak tersedia pada event ini.',
                ]);
            }

            $existing = AthleteMatchCategoryEntry::query()->where('event_id', $event->id)
                ->where('athlete_id', $savedAthlete->id)->get()->keyBy('event_match_category_id');

            if ($promotedIds && $joinedGroup === null) {
                throw ValidationException::withMessages([
                    'joined_age_category_id' => 'Pilih kelompok usia tujuan untuk Gabung Kelompok Usia Lain.',
                ]);
            }

            foreach ($promotedIds as $categoryId) {
                if ($categories->get($categoryId)?->age_category_id !== $joinedGroupId) {
                    throw ValidationException::withMessages([
                        'joined_age_category_id' => 'Nomor gabung harus sesuai dengan kelompok usia tujuan yang dipilih.',
                    ]);
                }
                if (! $event->allow_cross_age_group_embu && ! $existing->get($categoryId)?->age_group_promotion) {
                    throw ValidationException::withMessages([
                        'joined_age_category_id' => 'Gabung Kelompok Usia Lain dinonaktifkan untuk event ini.',
                    ]);
                }
            }

            foreach ($existing as $categoryId => $entry) {
                if (! in_array($categoryId, $categoryIds, true)) {
                    $entry->delete();
                    $this->clearEmptyTeamTechniques($registration, $entry);
                }
            }

            foreach ($categoryIds as $categoryId) {
                $category = $categories->get($categoryId);
                $promoted = in_array($categoryId, $promotedIds, true);
                $this->validateEligibility($savedAthlete, $category, $registration, $promoted);
                $entry = $existing->get($categoryId);
                if ($entry !== null) {
                    $entry->update(['age_group_promotion' => $promoted]);

                    continue;
                }

                $count = AthleteMatchCategoryEntry::query()->where('event_match_category_id', $categoryId)
                    ->whereHas('athlete', fn ($query) => $query->where('contingent_id', $registration->contingent_id))->count();
                $team = 1;

                if ($category->type === 'embu') {
                    for ($candidateTeam = 1; $candidateTeam <= 20; $candidateTeam++) {
                        $teamCount = AthleteMatchCategoryEntry::query()->where('event_match_category_id', $categoryId)
                            ->where('team_number', $candidateTeam)
                            ->whereHas('athlete', fn ($query) => $query->where('contingent_id', $registration->contingent_id))->count();
                        if ($teamCount < $category->max_athletes_per_team) {
                            $team = $candidateTeam;
                            break;
                        }
                    }
                    if ($candidateTeam > 20) {
                        throw ValidationException::withMessages([
                            'category_ids' => 'Batas 20 tim untuk nomor Embu ini tercapai.',
                        ]);
                    }
                }

                if ($category->type !== 'embu' && $count >= $category->max_athletes_per_team) {
                    throw ValidationException::withMessages([
                        'category_ids' => "Kuota {$category->name} untuk kontingen ini sudah penuh.",
                    ]);
                }

                AthleteMatchCategoryEntry::create([
                    'event_id' => $event->id,
                    'athlete_id' => $savedAthlete->id,
                    'event_match_category_id' => $categoryId,
                    'team_number' => $team,
                    'age_group_promotion' => $promoted,
                ]);
            }

            if ($photo !== null) {
                $savedAthlete->update(['profile_photo_path' => $photo->store('athlete-photos')]);
            }

            if ($schoolDocument !== null) {
                $path = $schoolDocument->store('school-documents', 'local');
                $savedAthlete->forceFill(['school_document_path' => $path])->save();
            }

            $this->syncFees($registration);
        });
    }

    public function verifySchool(Registration $registration, Athlete $athlete, User $user): void
    {
        abort_unless($athlete->contingent_id === $registration->contingent_id, 404);

        DB::transaction(function () use ($registration, $athlete, $user): void {
            $athlete = Athlete::query()->whereKey($athlete)->lockForUpdate()->firstOrFail();
            $event = $registration->event;
            $this->eligibility->validateProfile($event, $athlete);
            $this->eligibility->validateSchoolDocument($event, $athlete);

            foreach ($athlete->matchCategoryEntries()->where('event_id', $event->id)->with('matchCategory')->get() as $entry) {
                $this->eligibility->validateCategory($event, $athlete, $entry->matchCategory);
            }

            $athlete->forceFill([
                'school_verified_at' => now(),
                'school_verified_by' => $user->id,
                'school_verification_hash' => $this->eligibility->verificationHash($event, $athlete),
            ])->save();
        });
    }

    public function updateTeam(
        Registration $registration,
        AthleteMatchCategoryEntry $entry,
        int $team,
        ?string $swapEntryId = null
    ): void {
        abort_unless($entry->event_id === $registration->event_id && $entry->athlete?->contingent_id === $registration->contingent_id, 404);
        $category = $entry->matchCategory;
        abort_unless($category?->type === 'embu', 404);

        if ($team === $entry->team_number) {
            return;
        }

        DB::transaction(function () use ($registration, $entry, $category, $team, $swapEntryId): void {
            EventMatchCategory::query()->whereKey($category)->lockForUpdate()->firstOrFail();
            $entry = AthleteMatchCategoryEntry::query()->whereKey($entry)->lockForUpdate()->firstOrFail();
            $oldTeam = $entry->team_number;
            if ($oldTeam === $team) {
                return;
            }

            if (! empty($swapEntryId)) {
                $partner = AthleteMatchCategoryEntry::query()
                    ->whereKey($swapEntryId)
                    ->where('event_id', $registration->event_id)
                    ->where('event_match_category_id', $category->id)
                    ->whereHas('athlete', fn ($query) => $query->where('contingent_id', $registration->contingent_id))
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($partner->team_number !== $team) {
                    throw ValidationException::withMessages(['swap_entry_id' => 'Atlet tujuan tidak berada di tim yang dipilih.']);
                }

                $entry->update(['team_number' => $team]);
                $partner->update(['team_number' => $oldTeam]);

                return;
            }

            $count = AthleteMatchCategoryEntry::query()->where('event_match_category_id', $category->id)->where('team_number', $team)
                ->whereHas('athlete', fn ($query) => $query->where('contingent_id', $registration->contingent_id))->count();

            if ($count >= $category->max_athletes_per_team) {
                throw ValidationException::withMessages(['team_number' => 'Tim tujuan sudah penuh.']);
            }

            $entry->update(['team_number' => $team]);
            $entry->team_number = $oldTeam;
            $this->clearEmptyTeamTechniques($registration, $entry);
        });
    }

    public function recalculate(Registration $registration): void
    {
        DB::transaction(fn () => $this->syncFees($registration));
    }

    public function syncFees(Registration $registration): void
    {
        if (! $registration->event->is_paid) {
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

        $base = (float) $registration->event->fee_per_contingent + $athleteCount * (float) $registration->event->fee_per_athlete;
        if ($registration->verification_code === null) {
            Event::query()->whereKey($registration->event_id)->lockForUpdate()->firstOrFail();
        }

        $code = $registration->verification_code ?? Registration::nextVerificationCode($registration->event_id);
        $amount = $base + $code;
        $changes = ['verification_code' => $code, 'total_amount' => $base, 'final_amount' => $amount];

        if ((float) $registration->final_amount !== $amount
            && in_array($registration->payment_status, [PaymentStatus::Submitted, PaymentStatus::Verified], true)) {
            $changes['payment_status'] = PaymentStatus::Rejected;
            $changes['payment_verified_at'] = null;
            $changes['payment_verified_by'] = null;
            $changes['payment_note'] = 'Biaya berubah setelah data atlet diperbarui. Periksa dan ajukan ulang pembayaran.';
        }

        $registration->update($changes);
    }

    public function clearEmptyTeamTechniques(Registration $registration, AthleteMatchCategoryEntry $entry): void
    {
        if ($entry->matchCategory?->type !== 'embu') {
            return;
        }

        $hasAthletes = AthleteMatchCategoryEntry::query()->where('event_match_category_id', $entry->event_match_category_id)
            ->where('team_number', $entry->team_number)
            ->whereHas('athlete', fn ($query) => $query->where('contingent_id', $registration->contingent_id))->exists();

        if (! $hasAthletes) {
            EmbuTeamTechnique::query()->where('event_id', $registration->event_id)->where('contingent_id', $registration->contingent_id)
                ->where('event_match_category_id', $entry->event_match_category_id)->where('team_number', $entry->team_number)->delete();
        }
    }

    public function ensureIdentityAvailable(Registration $registration, ?string $nik, ?string $kenshiNumber, ?Athlete $except = null): void
    {
        $query = Athlete::query()->whereHas('contingent', fn ($builder) => $builder->where('event_id', $registration->event_id))
            ->when($except !== null, fn ($builder) => $builder->where('id', '!=', $except->id));

        if ($nik && (clone $query)->where('nik', $nik)->exists()) {
            throw ValidationException::withMessages(['nik' => 'NIK ini sudah terdaftar pada event yang sama.']);
        }
        if ($kenshiNumber && (clone $query)->where('kenshi_number', $kenshiNumber)->exists()) {
            throw ValidationException::withMessages(['kenshi_number' => 'Nomor Induk Kenshi ini sudah terdaftar pada event yang sama.']);
        }
    }

    public function validateEligibility(Athlete $athlete, EventMatchCategory $category, Registration $registration, bool $promoted): void
    {
        $this->eligibility->validateCategory($registration->event, $athlete, $category);

        if (($category->min_weight !== null && ($athlete->weight === null || $athlete->weight < $category->min_weight))
            || ($category->max_weight !== null && ($athlete->weight === null || $athlete->weight > $category->max_weight))) {
            throw ValidationException::withMessages(['category_ids' => "Berat badan tidak sesuai untuk {$category->name}."]);
        }

        $ageCategory = $category->ageCategory;
        $originalGroup = $athlete->ageCategory;

        if ($ageCategory === null) {
            if ($promoted) {
                throw ValidationException::withMessages(['promoted_category_ids' => 'Nomor ini tidak memiliki kelompok usia tujuan.']);
            }

            return;
        }

        if ($originalGroup?->id === $ageCategory->id) {
            if ($promoted) {
                throw ValidationException::withMessages(['promoted_category_ids' => 'Gabung Kelompok Usia Lain hanya diperlukan untuk nomor dengan kelompok usia berbeda.']);
            }

            return;
        }

        $isOlderGroup = $originalGroup?->event_id === $registration->event_id
            && $originalGroup?->max_age !== null && $ageCategory->min_age !== null
            && $originalGroup->max_age < $ageCategory->min_age;

        if ($category->type !== 'embu' || ! $promoted || ! $isOlderGroup) {
            throw ValidationException::withMessages([
                'category_ids' => "Kelompok usia {$originalGroup?->name} memerlukan pilihan Gabung Kelompok Usia Lain untuk {$category->name} (khusus Embu ke kelompok lebih tua).",
            ]);
        }
    }
}
