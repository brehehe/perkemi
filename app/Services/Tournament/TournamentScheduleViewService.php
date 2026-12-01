<?php

namespace App\Services\Tournament;

use App\Models\Event;
use App\Models\TournamentMatch;
use App\Services\TournamentScheduleGenerator;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class TournamentScheduleViewService
{
    private const UNSCHEDULED_PREVIEW_LIMIT = 50;

    public function __construct(
        private TournamentScheduleConflictDetector $conflictDetector,
        private TournamentScheduleGenerator $generator,
    ) {}

    /**
     * Build the view dataset for the Tournament Schedule board.
     *
     * @param  Collection<int, array<string, mixed>>  $accessibleEvents
     * @return array<string, mixed>
     */
    public function buildViewData(Request $request, ?Event $activeEvent, Collection $accessibleEvents, bool $canManageSchedule): array
    {
        $courts = $activeEvent instanceof Event
            ? $activeEvent->courts()
                ->where('is_active', true)
                ->orderBy('order')
                ->get(['id', 'name', 'order'])
                ->map(fn ($court) => [
                    'id' => $court->id,
                    'name' => $court->name,
                    'order' => (int) $court->order,
                ])->values()
            : collect();

        $sessions = $activeEvent instanceof Event
            ? $activeEvent->rundowns()
                ->where('is_match_session', true)
                ->orderBy('date')
                ->orderBy('order')
                ->get()
                ->map(fn ($session) => [
                    'id' => $session->id,
                    'name' => $session->name,
                    'date' => $session->date?->format('Y-m-d'),
                    'date_formatted' => $session->date?->translatedFormat('d F Y'),
                    'start_time' => $session->date?->format('H:i'),
                    'end_time' => ($session->end_time ?? $session->date?->copy()->addHours(4))?->format('H:i'),
                    'end_date' => ($session->end_time ?? $session->date?->copy()->addHours(4))?->format('Y-m-d'),
                    'order' => (int) $session->order,
                ])->values()
            : collect();

        $breaks = $activeEvent instanceof Event
            ? $this->generator->getEventBreaks($activeEvent)
                ->map(fn ($r) => [
                    'id' => $r->id,
                    'name' => $r->name,
                    'type' => $r->type,
                    'date' => $r->date?->format('Y-m-d'),
                    'date_formatted' => $r->date?->translatedFormat('d F Y'),
                    'start_time' => $r->date?->format('H:i'),
                    'end_time' => ($r->end_time ?? $r->date?->copy()->addHour())?->format('H:i'),
                    'end_date' => ($r->end_time ?? $r->date?->copy()->addHour())?->format('Y-m-d'),
                    'duration_minutes' => ($r->date && $r->end_time) ? (int) $r->date->diffInMinutes($r->end_time) : null,
                    'order' => (int) $r->order,
                    'description' => $r->description,
                ])->values()
            : collect();

        // Attach break_after to each session
        $sessions = $sessions->map(function ($session, $idx) use ($breaks, $sessions) {
            $breakAfter = $breaks->first(function ($b) use ($session) {
                return $b['date'] === $session['date']
                    && $b['start_time'] >= $session['end_time'];
            });

            // If no explicit break rundown but there is a gap >= 30 mins to the next session on the same day:
            $nextSession = $sessions->get($idx + 1);
            if (! $breakAfter && $nextSession && $nextSession['date'] === $session['date']) {
                $gapMinutes = (strtotime($nextSession['start_time']) - strtotime($session['end_time'])) / 60;
                if ($gapMinutes >= 30) {
                    $breakAfter = [
                        'id' => 'auto-break-'.$session['id'],
                        'name' => 'ISHOMA (Istirahat, Sholat, Makan)',
                        'type' => 'Istirahat',
                        'date' => $session['date'],
                        'date_formatted' => $session['date_formatted'],
                        'start_time' => $session['end_time'],
                        'end_time' => $nextSession['start_time'],
                        'duration_minutes' => (int) $gapMinutes,
                        'order' => $session['order'] + 1,
                        'description' => 'Jeda istirahat otomatis antar sesi pertandingan',
                    ];
                }
            }

            $session['break_after'] = $breakAfter;

            return $session;
        });

        return [
            'activeEvent' => $activeEvent?->only(['id', 'name', 'venue', 'city', 'start_date', 'end_date', 'status', 'is_active']),
            'events' => $accessibleEvents,
            'courts' => $courts,
            'sessions' => $sessions,
            'breaks' => $breaks,
            'settings' => $activeEvent ? [
                'match_duration_minutes' => (int) $activeEvent->match_duration_minutes,
                'minimum_rest_minutes' => (int) $activeEvent->minimum_rest_minutes,
            ] : null,
            'canManageSchedule' => $canManageSchedule,
        ];
    }

    /** @return array<string, mixed> */
    public function buildBoardData(Event $activeEvent): array
    {
        $scheduledMatches = $activeEvent->tournamentMatches()
            ->where('is_bye', false)
            ->whereNotNull('scheduled_start_at')
            ->with([
                'matchCategory:id,name,type,order',
                'court:id,name,order',
                'rundown:id,name',
                'redEntry.athlete.contingent:id,name',
                'blueEntry.athlete.contingent:id,name',
                'participantEntry.athlete.contingent:id,name',
            ])
            ->orderBy('scheduled_start_at')
            ->orderBy('match_sequence')
            ->get();

        $analysis = $this->conflictDetector->detectAndAnnotate($scheduledMatches);
        $matches = $analysis['matches'];
        $conflictSummary = $analysis['summary'];

        $unscheduledCountsByCategory = DB::table('tournament_matches')
            ->where('event_id', $activeEvent->id)
            ->whereNull('deleted_at')
            ->where('is_bye', false)
            ->whereNull('scheduled_start_at')
            ->groupBy('event_match_category_id')
            ->select('event_match_category_id', DB::raw('count(*) as count'))
            ->pluck('count', 'event_match_category_id');

        $totalUnscheduledCount = (int) $unscheduledCountsByCategory->sum();

        $unscheduledMatchesList = $activeEvent->tournamentMatches()
            ->where('is_bye', false)
            ->whereNull('scheduled_start_at')
            ->with([
                'matchCategory:id,name,type',
                'redEntry.athlete.contingent:id,name',
                'blueEntry.athlete.contingent:id,name',
                'participantEntry.athlete.contingent:id,name',
            ])
            ->orderBy('match_sequence')
            ->limit(self::UNSCHEDULED_PREVIEW_LIMIT)
            ->get()
            ->map(function (TournamentMatch $match): array {
                $meta = is_array($match->metadata) ? $match->metadata : [];
                $isEmbu = $match->matchCategory?->type === 'embu';
                $contingent = $isEmbu
                    ? ($meta['contingent_name'] ?? $meta['city'] ?? $match->participantEntry?->athlete?->contingent?->name)
                    : ($meta['red']['contingent_name'] ?? $meta['red']['city'] ?? $match->redEntry?->athlete?->contingent?->name);

                $athletes = [];
                if ($isEmbu && ! empty($meta['members'])) {
                    $athletes = $meta['members'];
                } elseif (! $isEmbu) {
                    if ($match->redEntry?->athlete?->name) {
                        $athletes[] = $match->redEntry->athlete->name;
                    }
                    if ($match->blueEntry?->athlete?->name) {
                        $athletes[] = $match->blueEntry->athlete->name;
                    }
                }

                return [
                    'id' => $match->id,
                    'category_id' => $match->event_match_category_id,
                    'category_name' => $match->matchCategory?->name,
                    'category_type' => $match->matchCategory?->type,
                    'round_label' => $match->round_label,
                    'sequence' => $match->match_sequence,
                    'status' => $match->status,
                    'is_schedule_locked' => $match->isScheduleLocked(),
                    'participant' => $match->participant_label
                        ?: implode(' vs ', array_filter([$match->red_label, $match->blue_label])),
                    'contingent_name' => $contingent,
                    'athlete_names' => $athletes,
                    'athlete_name' => ! empty($athletes) ? implode(' & ', $athletes) : null,
                ];
            })->values();

        $drawingsPublished = $activeEvent->tournamentDrawings()
            ->whereIn('status', ['published', 'in_progress', 'completed'])
            ->exists();

        $activeCourtCount = $activeEvent->courts()
            ->where('is_active', true)
            ->count();

        $scheduledMatchesByCategory = $scheduledMatches->groupBy('event_match_category_id');

        $categories = $activeEvent->matchCategories()
            ->where('is_active', true)
            ->orderBy('order')
            ->get(['id', 'name', 'type', 'order'])
            ->map(function ($cat) use ($scheduledMatchesByCategory, $unscheduledCountsByCategory) {
                $catMatches = $scheduledMatchesByCategory->get($cat->id, collect());
                $unschedCount = (int) ($unscheduledCountsByCategory[$cat->id] ?? 0);
                $schedCount = $catMatches->count();
                $courtNames = $catMatches->pluck('court.name')->filter()->unique()->values()->all();

                return [
                    'id' => $cat->id,
                    'name' => $cat->name,
                    'type' => $cat->type,
                    'scheduled_count' => $schedCount,
                    'unscheduled_count' => $unschedCount,
                    'total_count' => $schedCount + $unschedCount,
                    'courts' => $courtNames,
                    'primary_court_id' => $catMatches->first()?->event_court_id,
                ];
            })
            ->filter(fn ($cat) => $cat['total_count'] > 0)
            ->values();

        return [
            'categories' => $categories,
            'matches' => $matches,
            'unscheduledMatches' => $unscheduledMatchesList,
            'conflictSummary' => $conflictSummary,
            'summary' => [
                'scheduled_matches' => $matches->count(),
                'unscheduled_matches' => $totalUnscheduledCount,
                'categories' => $scheduledMatches->pluck('event_match_category_id')->unique()->count(),
                'courts' => $activeCourtCount,
            ],
            'totalUnscheduledMatches' => $totalUnscheduledCount,
            'drawingsPublished' => $drawingsPublished,
            'scheduleIsLocked' => false,
        ];
    }

    /** @return array<string, mixed> */
    public function emptyBoardData(): array
    {
        return [
            'categories' => collect(),
            'matches' => collect(),
            'unscheduledMatches' => collect(),
            'conflictSummary' => [
                'total_scheduled' => 0,
                'exact_clashes_count' => 0,
                'tight_clashes_count' => 0,
                'has_clashes' => false,
            ],
            'summary' => [
                'scheduled_matches' => 0,
                'unscheduled_matches' => 0,
                'categories' => 0,
                'courts' => 0,
            ],
            'totalUnscheduledMatches' => 0,
            'drawingsPublished' => false,
            'scheduleIsLocked' => false,
        ];
    }
}
