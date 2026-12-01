<?php

namespace App\Services\Panitera;

use App\Enums\RefereeCourtRole;
use App\Models\EventCourt;
use App\Models\EventCourtAssignment;
use App\Models\EventMatchCategory;
use App\Models\Referee;
use App\Models\RefereeCourtAssignmentHistory;
use App\Models\RefereeCourtAttendance;
use App\Models\TournamentMatch;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\Paginator;

class CourtCoordinatorData
{
    public const ActiveRoles = [
        RefereeCourtRole::Chief->value => 'Wasit Utama',
        RefereeCourtRole::RegionalOne->value => 'Wasit Pembantu 1 / Wasit Nasional 1',
        RefereeCourtRole::RegionalTwo->value => 'Wasit Pembantu 2 / Wasit Nasional 2',
        RefereeCourtRole::AssistantOne->value => 'Wasit Pembantu 3 / Wasit Daerah 1',
        RefereeCourtRole::AssistantTwo->value => 'Wasit Pembantu 4 / Wasit Daerah 2',
    ];

    /** @return array{panel: list<array<string, mixed>>, reserves: list<array<string, mixed>>, has_panel: bool, panel_ready: bool} */
    public function roster(EventCourt $court): array
    {
        $assignments = EventCourtAssignment::query()
            ->where('event_court_id', $court->id)
            ->where('staff_type', 'referee')
            ->get(['id', 'staff_id', 'role']);
        $refereeIds = $assignments->pluck('staff_id')->unique()->values();
        $referees = Referee::query()->whereKey($refereeIds->all())
            ->get(['id', 'name', 'dan_grade', 'license_number', 'certification_level', 'region', 'profile_photo_path'])
            ->keyBy('id');
        $attendance = RefereeCourtAttendance::query()
            ->where('event_id', $court->event_id)
            ->where('event_court_id', $court->id)
            ->where('attendance_date', now()->toDateString())
            ->whereIn('referee_id', $refereeIds)
            ->get(['referee_id', 'checked_in_at'])
            ->keyBy('referee_id');
        $counts = RefereeCourtAssignmentHistory::query()
            ->where('event_id', $court->event_id)
            ->where('action', RefereeCourtAssignmentHistory::ActionAssigned)
            ->whereIn('referee_id', $refereeIds)
            ->groupBy('referee_id')
            ->toBase()
            ->select('referee_id')
            ->selectRaw('COUNT(*) as event_count, SUM(CASE WHEN event_court_id = ? THEN 1 ELSE 0 END) as court_count', [$court->id])
            ->get()
            ->keyBy('referee_id');

        $member = static function (string $role, string $label, ?EventCourtAssignment $assignment) use ($referees, $attendance, $counts): array {
            $referee = $assignment ? $referees->get($assignment->staff_id) : null;
            $checkIn = $referee ? $attendance->get($referee->id) : null;
            $count = $referee ? $counts->get($referee->id) : null;

            return [
                'id' => $assignment?->id,
                'role' => $role,
                'role_label' => $label,
                'referee' => $referee ? [
                    'id' => $referee->id,
                    'name' => $referee->name,
                    'dan_grade' => $referee->dan_grade,
                    'license_number' => $referee->license_number,
                    'certification_level' => $referee->certification_level,
                    'region' => $referee->region,
                    'profile_photo_url' => $referee->profilePhotoUrl(),
                    'court_duty_count' => (int) ($count->court_count ?? 0),
                    'total_duty_count' => (int) ($count->event_count ?? 0),
                ] : null,
                'is_checked_in' => $checkIn !== null,
                'checked_in_at' => $checkIn?->checked_in_at?->translatedFormat('H:i'),
            ];
        };

        $panel = collect(self::ActiveRoles)->map(fn (string $label, string $role): array => $member($role, $label, $assignments->firstWhere('role', $role)));

        return [
            'panel' => $panel->values()->all(),
            'reserves' => $assignments->where('role', 'reserve')
                ->map(fn (EventCourtAssignment $assignment): array => $member('reserve', 'Wasit Cadangan', $assignment))
                ->values()->all(),
            'has_panel' => $panel->contains(fn (array $item): bool => $item['referee'] !== null),
            'panel_ready' => $panel->every(fn (array $item): bool => $item['referee'] !== null && $item['is_checked_in']),
        ];
    }

    /** @return list<array<string, mixed>> */
    public function categories(EventCourt $court): array
    {
        $summaries = $this->courtMatches($court)->toBase()
            ->select('event_match_category_id')
            ->selectRaw('COUNT(*) as total_matches, SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as completed_matches', ['completed'])
            ->selectRaw('MIN(scheduled_start_at) as first_scheduled_at, MIN(match_sequence) as first_sequence')
            ->groupBy('event_match_category_id')
            ->orderByRaw('CASE WHEN MIN(scheduled_start_at) IS NULL THEN 1 ELSE 0 END')
            ->orderBy('first_scheduled_at')
            ->orderBy('first_sequence')
            ->orderBy('event_match_category_id')
            ->get();
        $categories = EventMatchCategory::query()->where('event_id', $court->event_id)
            ->whereKey($summaries->pluck('event_match_category_id')->all())
            ->get(['id', 'name', 'type', 'gender'])
            ->keyBy('id');

        return $summaries->map(function (object $summary) use ($categories): array {
            $category = $categories->get($summary->event_match_category_id);

            return [
                'id' => $summary->event_match_category_id,
                'name' => $category?->name ?? 'Kategori Pertandingan',
                'type' => $category?->type ?? 'randori',
                'gender' => $category?->gender ?? 'campuran',
                'total_matches' => (int) $summary->total_matches,
                'completed_matches' => (int) $summary->completed_matches,
                'is_completed' => (int) $summary->completed_matches >= (int) $summary->total_matches,
                'scheduled_time' => $summary->first_scheduled_at
                    ? Carbon::parse($summary->first_scheduled_at)->translatedFormat('d M Y, H:i')
                    : 'Jadwal belum ditentukan',
            ];
        })->all();
    }

    public function matches(EventCourt $court, EventMatchCategory $category, int $page): Paginator
    {
        $entryRelations = $category->type === 'embu' ? ['participantEntry', 'redEntry', 'blueEntry'] : ['redEntry', 'blueEntry'];
        $query = $this->courtMatches($court)->whereBelongsTo($category, 'matchCategory');
        foreach ($entryRelations as $entryRelation) {
            $query->with([$entryRelation => fn ($entry) => $entry->where('event_id', $court->event_id)
                ->select(['id', 'athlete_id'])
                ->with('athlete:id,name,contingent_id', 'athlete.contingent:id,name')]);
        }

        return $query
            ->orderByRaw('scheduled_start_at IS NULL')
            ->orderBy('scheduled_start_at')
            ->orderBy('match_sequence')
            ->orderBy('id')
            ->simplePaginate(25, [
                'id', 'match_sequence', 'round_label', 'status', 'scheduled_start_at',
                'red_entry_id', 'blue_entry_id', 'participant_entry_id', 'red_label', 'blue_label', 'participant_label',
            ], 'page', $page)
            ->through(fn (TournamentMatch $match): array => $this->matchData($match, $category->type === 'embu'));
    }

    /** @return array<string, mixed> */
    private function matchData(TournamentMatch $match, bool $isEmbu): array
    {
        $hasEmbuParticipant = $isEmbu && ($match->participant_label || $match->participantEntry);
        $red = $hasEmbuParticipant ? $match->participantEntry?->athlete : $match->redEntry?->athlete;
        $blue = $match->blueEntry?->athlete;
        $redFallback = $hasEmbuParticipant ? ($match->participant_label ?: 'Kontestan') : ($match->red_label ?: 'AKA');

        return [
            'id' => $match->id,
            'sequence' => $match->match_sequence,
            'round_label' => $match->round_label,
            'status' => $match->status,
            'aka_name' => $red?->name ?: $redFallback,
            'aka_contingent' => $red?->contingent?->name ?? '',
            'shiro_name' => $blue?->name ?: ($match->blue_label ?: 'SHIRO'),
            'shiro_contingent' => $blue?->contingent?->name ?? '',
            'scheduled_time' => $match->scheduled_start_at?->translatedFormat('H:i') ?? '—',
        ];
    }

    /** @return Builder<TournamentMatch> */
    private function courtMatches(EventCourt $court): Builder
    {
        return TournamentMatch::query()
            ->where('event_id', $court->event_id)
            ->where('event_court_id', $court->id)
            ->where('is_bye', false);
    }
}
