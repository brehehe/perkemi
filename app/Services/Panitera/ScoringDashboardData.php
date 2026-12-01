<?php

namespace App\Services\Panitera;

use App\Models\Event;
use App\Models\EventCourtAssignment;
use App\Models\EventMatchCategory;
use App\Models\TournamentMatch;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ScoringDashboardData
{
    /** @param Collection<int, string>|null $assignedCourtIds */
    public function courts(Event $event, ?Collection $assignedCourtIds): Collection
    {
        $clerkNames = $event->clerks()->pluck('clerks.name', 'clerks.id');

        return $event->courts()
            ->when($assignedCourtIds !== null, fn (Builder $query) => $query->whereIn('id', $assignedCourtIds))
            ->with([
                'assignments' => fn ($query) => $query->where('staff_type', 'clerk'),
                'tournamentMatches' => fn ($query) => $query
                    ->where('event_id', $event->id)
                    ->select(['id', 'event_court_id', 'event_match_category_id', 'match_sequence', 'status', 'scheduled_start_at'])
                    ->where('is_bye', false)
                    ->whereIn('status', ['ready', 'in_progress'])
                    ->with('matchCategory:id,name')
                    ->orderByRaw('scheduled_start_at IS NULL')
                    ->orderBy('scheduled_start_at')
                    ->orderBy('match_sequence')
                    ->orderBy('id')
                    ->limit(1),
            ])
            ->withCount([
                'tournamentMatches as total_matches_count' => fn ($query) => $query->where('event_id', $event->id)->where('is_bye', false),
                'tournamentMatches as completed_matches_count' => fn ($query) => $query
                    ->where('is_bye', false)
                    ->where('event_id', $event->id)
                    ->where('status', 'completed'),
            ])
            ->get()
            ->map(function ($court) use ($clerkNames): array {
                $clerks = $court->assignments
                    ->where('staff_type', 'clerk')
                    ->map(fn (EventCourtAssignment $assignment): array => [
                        'id' => $assignment->id,
                        'name' => $clerkNames->get($assignment->staff_id, 'Panitera tidak tersedia'),
                        'role' => Str::title(str_replace('_', ' ', $assignment->role)),
                    ])->values();
                $activeMatch = $court->tournamentMatches->first();

                return [
                    'id' => $court->id,
                    'name' => $court->name,
                    'location' => $court->location,
                    'is_active' => (bool) $court->is_active,
                    'access_code' => $court->access_code,
                    'order' => (int) ($court->order ?: 1),
                    'var_url' => $court->var_url,
                    'raw_var_url' => $court->raw_var_url,
                    'is_var_enabled' => (bool) $court->is_var_enabled,
                    'clerks' => $clerks,
                    'total_matches' => (int) $court->total_matches_count,
                    'completed_matches' => (int) $court->completed_matches_count,
                    'active_match' => $activeMatch ? [
                        'id' => $activeMatch->id,
                        'label' => "Partai #{$activeMatch->match_sequence} · {$activeMatch->matchCategory?->name}",
                    ] : null,
                ];
            })
            ->values();
    }

    /**
     * @param  Collection<int, EventMatchCategory>  $categoryOptions
     * @param  Collection<int, string>|null  $assignedCourtIds
     * @return Collection<int, array<string, mixed>>
     */
    public function categories(Event $event, Collection $categoryOptions, ?Collection $assignedCourtIds, string $selectedCourtId, string $sortBy): Collection
    {
        $base = TournamentMatch::query()
            ->whereBelongsTo($event)
            ->where('is_bye', false)
            ->whereIn('event_match_category_id', $categoryOptions->modelKeys())
            ->when($assignedCourtIds !== null, fn (Builder $q) => $q->whereIn('event_court_id', $assignedCourtIds))
            ->when($selectedCourtId !== '', fn (Builder $q) => $q->where('event_court_id', $selectedCourtId))
            ->toBase();
        $grammar = $base->getGrammar();
        $stage = "CASE WHEN phase = 'final' THEN 'final' ELSE 'pool' END";
        $pool = "CASE WHEN TRIM(COALESCE(pool, '')) = '' THEN NULL ELSE pool END";
        $partition = "PARTITION BY event_match_category_id, {$stage}, {$pool}";
        $placeholder = $grammar->wrap('metadata->placeholder');
        $textType = in_array($base->getConnection()->getDriverName(), ['mysql', 'mariadb'], true) ? 'CHAR' : 'VARCHAR';
        $finished = $grammar->wrap('metadata->panitera->finished_at');
        $rows = $base->select(['event_match_category_id', 'event_court_id', 'scheduled_start_at', 'match_sequence', 'id'])
            ->selectRaw("{$stage} AS panel_stage, {$pool} AS panel_pool")
            ->selectRaw("COUNT(*) OVER ({$partition}) AS total")
            ->selectRaw("SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) OVER ({$partition}) AS completed")
            ->selectRaw("SUM(CASE WHEN status IN ('in_progress', 'live', 'finished') THEN 1 ELSE 0 END) OVER ({$partition}) AS started")
            ->selectRaw("SUM(CASE WHEN status = 'finished' OR (status IN ('in_progress', 'live') AND NULLIF(TRIM({$finished}), '') IS NOT NULL) THEN 1 ELSE 0 END) OVER ({$partition}) AS awaiting")
            ->selectRaw("MAX(CASE WHEN CAST({$placeholder} AS {$textType}) IN ('true', '1') THEN 1 ELSE 0 END) OVER ({$partition}) AS placeholders")
            ->selectRaw("ROW_NUMBER() OVER ({$partition} ORDER BY CASE WHEN scheduled_start_at IS NULL THEN 1 ELSE 0 END, scheduled_start_at, match_sequence, id) AS panel_row");
        $panelRows = DB::query()->fromSub($rows, 'summary')
            ->where('panel_row', 1)
            ->orderByRaw('CASE WHEN scheduled_start_at IS NULL THEN 1 ELSE 0 END')
            ->orderBy('scheduled_start_at')->orderBy('match_sequence')->orderBy('id')
            ->get();
        $courtNames = $event->courts()->whereKey($panelRows->pluck('event_court_id')->filter()->unique()->values()->all())->pluck('name', 'id');
        $byCategory = $panelRows->groupBy('event_match_category_id');

        $categoriesData = $categoryOptions->map(function (EventMatchCategory $cat) use ($event, $byCategory, $courtNames): array {
            $rows = $byCategory->get($cat->id, collect());
            $total = (int) $rows->sum('total');
            $completed = (int) $rows->sum('completed');
            $preliminary = $rows->where('panel_stage', 'pool');
            $final = $rows->where('panel_stage', 'final');
            $preliminaryTotal = (int) $preliminary->sum('total');
            $preliminaryCompleted = (int) $preliminary->sum('completed');
            $finalTotal = (int) $final->sum('total');
            $first = $rows->first();
            $earliest = $first?->scheduled_start_at ? Carbon::parse($first->scheduled_start_at) : null;

            $panels = $rows->map(function (object $row) use ($event, $courtNames): array {
                $start = $row->scheduled_start_at ? Carbon::parse($row->scheduled_start_at) : null;

                return [
                    'key' => $row->panel_stage.($row->panel_pool === null ? '' : ':'.$row->panel_pool),
                    'stage' => $row->panel_stage,
                    'label' => $this->panelLabel($event, $row->panel_stage, $row->panel_pool),
                    'total' => (int) $row->total,
                    'completed' => (int) $row->completed,
                    'not_started' => $row->total - $row->completed - $row->started,
                    'in_progress' => $row->started - $row->awaiting,
                    'awaiting_verification' => (int) $row->awaiting,
                    'starts_at' => $start?->timestamp,
                    'start_label' => $start?->translatedFormat('d M, H:i'),
                    'court' => $start ? $courtNames->get($row->event_court_id) : null,
                ];
            });

            return [
                'id' => $cat->id,
                'panels' => $panels,
                'name' => $cat->name,
                'type' => $cat->type,
                'gender' => $cat->gender,
                'order' => $cat->order,
                'is_locked' => (bool) $cat->scoring_locked_at,
                'locked_at' => $cat->scoring_locked_at?->translatedFormat('d M Y, H:i'),
                'total_matches' => $total,
                'completed_matches' => $completed,
                'is_completed' => $total > 0 && $completed >= $total,
                'prelim_total' => $preliminaryTotal,
                'prelim_completed' => $preliminaryCompleted,
                'prelim_all_done' => $preliminaryTotal > 0 && $preliminaryTotal === $preliminaryCompleted,
                'final_total' => $finalTotal,
                'final_completed' => (int) $final->sum('completed'),
                'has_placeholders' => $final->contains(fn (object $row): bool => (bool) $row->placeholders),
                'format' => $cat->tournamentDrawing?->bracket_type,
                'can_advance_finalists' => $cat->type === 'embu' && $cat->tournamentDrawing?->bracket_type !== 'embu_direct_final' && $preliminaryTotal > 0 && $finalTotal > 0,
                'has_schedule' => $earliest !== null,
                'earliest_scheduled_timestamp' => $earliest?->timestamp,
                'earliest_scheduled_at' => $earliest?->translatedFormat('d M, H:i'),
                'earliest_scheduled_time' => $earliest?->format('H:i'),
                'earliest_court_name' => $courtNames->get($first?->event_court_id),
                'earliest_match_sequence' => $first?->match_sequence,
            ];
        })
            ->filter(fn ($cat) => $cat['total_matches'] > 0 || $selectedCourtId === '')
            ->values();

        if ($sortBy === 'schedule') {
            $categoriesData = $categoriesData->sort(function (array $a, array $b): int {
                $aHas = $a['has_schedule'] ? 0 : 1;
                $bHas = $b['has_schedule'] ? 0 : 1;
                if ($aHas !== $bHas) {
                    return $aHas <=> $bHas;
                }

                if ($a['has_schedule'] && $b['has_schedule']) {
                    if ($a['earliest_scheduled_timestamp'] !== $b['earliest_scheduled_timestamp']) {
                        return $a['earliest_scheduled_timestamp'] <=> $b['earliest_scheduled_timestamp'];
                    }
                    if (($a['earliest_match_sequence'] ?? 0) !== ($b['earliest_match_sequence'] ?? 0)) {
                        return ($a['earliest_match_sequence'] ?? 0) <=> ($b['earliest_match_sequence'] ?? 0);
                    }
                }

                if ($a['order'] !== $b['order']) {
                    return ($a['order'] ?? PHP_INT_MAX) <=> ($b['order'] ?? PHP_INT_MAX);
                }

                return strcmp($a['name'], $b['name']);
            })->values();
        } else {
            $categoriesData = $categoriesData->sortBy(fn (array $c): array => [
                $c['order'] ?? PHP_INT_MAX,
                $c['name'],
            ])->values();
        }

        return $categoriesData;
    }

    public function panelLabel(Event $event, string $stage, ?string $pool): string
    {
        if ($stage === 'final' && ! $event->isFestivalMode()) {
            return 'Pool Final';
        }

        $poolLabel = filled($pool) && ! Str::startsWith(Str::lower($pool), 'pool ') ? 'Pool '.$pool : $pool;

        return $stage === 'final'
            ? (filled($poolLabel) ? 'Final · '.$poolLabel : 'Final')
            : ($poolLabel ?: 'Penyisihan');
    }
}
