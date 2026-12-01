<?php

namespace App\Http\Controllers\Admin\Panitera;

use App\Http\Controllers\Controller;
use App\Models\EmbuScore;
use App\Models\RandoriScore;
use App\Models\TournamentMatch;
use App\Services\Panitera\ChampionResultService;
use App\Services\Panitera\EmbuResultService;
use App\Services\Panitera\EventContext;
use App\Services\Panitera\PaniteraCourtAccess;
use App\Services\Panitera\ScoringDashboardData;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class PaniteraDashboardController extends Controller
{
    public function __invoke(
        Request $request,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        ScoringDashboardData $dashboardData,
    ): Response {
        $event = $eventContext->eventFor($request);
        $assignedCourtIds = $courtAccess->assignedCourtIds($request, $event);
        $visibleCourts = $event->courts()
            ->when($assignedCourtIds !== null, fn (Builder $query) => $query->whereIn('id', $assignedCourtIds));
        $requestedCourtId = $request->string('court_id')->toString();
        $selectedCourtId = Str::isUuid($requestedCourtId) && (clone $visibleCourts)->whereKey($requestedCourtId)->exists()
            ? $requestedCourtId
            : '';
        if ($selectedCourtId === '' && $assignedCourtIds !== null) {
            $availableCourtIds = $visibleCourts->limit(2)->pluck('id');
            $selectedCourtId = $availableCourtIds->count() === 1 ? (string) $availableCourtIds->first() : '';
        }
        $requestedStatus = $request->string('status')->toString();
        $status = in_array($requestedStatus, ['completed', 'unfinished'], true) ? $requestedStatus : 'all';
        $requestedCategoryType = $request->string('category_type')->toString();
        $categoryType = in_array($requestedCategoryType, ['embu', 'randori'], true) ? $requestedCategoryType : 'all';
        $search = Str::limit(trim($request->string('search')->toString()), 100, '');

        $categoryOptions = $event->matchCategories()
            ->where('is_active', true)
            ->when($assignedCourtIds !== null, fn ($query) => $query->whereHas('tournamentMatches', fn (Builder $matches) => $matches
                ->whereBelongsTo($event)->where('is_bye', false)->whereIn('event_court_id', $assignedCourtIds)));
        $requestedCategoryId = $request->string('category_id')->toString();
        $selectedCategory = Str::isUuid($requestedCategoryId)
            ? (clone $categoryOptions)->whereKey($requestedCategoryId)->first()
            : null;
        $selectedCategoryId = $selectedCategory?->id ?? '';

        $requestedSortBy = $request->string('sort_by')->toString();
        $sortBy = in_array($requestedSortBy, ['schedule', 'category'], true) ? $requestedSortBy : 'schedule';

        $requestedViewMode = $request->string('view_mode')->toString();
        $viewMode = in_array($requestedViewMode, ['timeline', 'categories'], true) ? $requestedViewMode : 'timeline';

        $scopedMatches = fn (): Builder => TournamentMatch::query()
            ->whereBelongsTo($event)
            ->where('is_bye', false)
            ->when($assignedCourtIds !== null, fn (Builder $query) => $query->whereIn('event_court_id', $assignedCourtIds));

        $scoringPanels = collect();
        if ($selectedCategoryId !== '') {
            $scoringPanels = $scopedMatches()
                ->where('event_match_category_id', $selectedCategoryId)
                ->when($selectedCourtId !== '', fn (Builder $query) => $query->where('event_court_id', $selectedCourtId))
                ->select(['phase', 'pool'])
                ->selectRaw('COUNT(*) AS total, SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) AS completed', ['completed'])
                ->groupBy('phase', 'pool')
                ->get()
                ->map(function (TournamentMatch $match) use ($event, $dashboardData): array {
                    $stage = $match->phase === 'final' ? 'final' : 'pool';
                    $pool = filled($match->pool) ? $match->pool : null;

                    return [
                        'key' => $match->scoringPanelKey(), 'stage' => $stage, 'pool' => $pool, 'label' => $dashboardData->panelLabel($event, $stage, $pool),
                        'total' => (int) $match->total, 'completed' => (int) $match->completed,
                    ];
                })
                ->groupBy('key')
                ->map(fn (Collection $rows): array => array_replace($rows->first(), [
                    'total' => $rows->sum('total'),
                    'completed' => $rows->sum('completed'),
                ]))
                ->sortBy(fn (array $panel): array => [
                    $panel['stage'] === 'final' ? 1 : 0,
                    strlen($panel['pool'] ?? ''),
                    $panel['pool'] ?? '',
                ])
                ->values();
        }
        $requestedPanel = $request->string('panel')->toString();
        $selectedPanel = $scoringPanels->firstWhere('key', $requestedPanel) ?? $scoringPanels->first();

        $matchesQuery = $scopedMatches()
            ->with([
                'matchCategory:id,name,type,gender,order,scoring_locked_at,scoring_locked_by',
                'court:id,name',
                'embuScores',
                'randoriScore',
                'redEntry.athlete.contingent:id,name',
                'blueEntry.athlete.contingent:id,name',
            ])
            ->when($selectedCourtId !== '', fn (Builder $query) => $query->where('event_court_id', $selectedCourtId))
            ->when($selectedCategoryId !== '', fn (Builder $query) => $query->where('event_match_category_id', $selectedCategoryId))
            ->when($selectedPanel !== null, function (Builder $query) use ($selectedPanel): void {
                $query->where('tournament_matches.phase', $selectedPanel['stage'] === 'final' ? '=' : '!=', 'final');
                if ($selectedPanel['pool'] === null) {
                    $query->where(fn (Builder $poolQuery) => $poolQuery->whereNull('tournament_matches.pool')->orWhereRaw("TRIM(tournament_matches.pool) = ''"));
                } else {
                    $query->where('tournament_matches.pool', $selectedPanel['pool']);
                }
            })
            ->when($categoryType !== 'all', fn (Builder $query) => $query->whereHas(
                'matchCategory',
                fn (Builder $categoryQuery) => $categoryQuery->where('type', $categoryType),
            ))
            ->when($status === 'completed', fn (Builder $query) => $query->where('status', 'completed'))
            ->when($status === 'unfinished', fn (Builder $query) => $query->where('status', '!=', 'completed'))
            ->when($search !== '', function (Builder $query) use ($search): void {
                $keyword = '%'.Str::lower($search).'%';
                $query->where(function (Builder $matchQuery) use ($keyword): void {
                    $matchQuery->whereRaw('LOWER(participant_label) LIKE ?', [$keyword])
                        ->orWhereRaw('LOWER(red_label) LIKE ?', [$keyword])
                        ->orWhereRaw('LOWER(blue_label) LIKE ?', [$keyword])
                        ->orWhereRaw('LOWER(round_label) LIKE ?', [$keyword])
                        ->orWhereHas('matchCategory', fn (Builder $categoryQuery) => $categoryQuery->whereRaw('LOWER(name) LIKE ?', [$keyword]))
                        ->orWhereHas('court', fn (Builder $courtQuery) => $courtQuery->whereRaw('LOWER(name) LIKE ?', [$keyword]));
                });
            });

        $perPage = ($selectedCategoryId !== '') ? 50 : 15;

        $matches = function () use ($matchesQuery, $sortBy, $perPage): LengthAwarePaginator {
            if ($sortBy === 'category') {
                $matchesQuery->join('event_match_categories', 'tournament_matches.event_match_category_id', '=', 'event_match_categories.id')
                    ->select('tournament_matches.*')
                    ->orderBy('event_match_categories.order')
                    ->orderBy('event_match_categories.name')
                    ->orderBy('tournament_matches.match_sequence')
                    ->orderBy('tournament_matches.id');
            } else {
                $matchesQuery->orderByRaw('scheduled_start_at IS NULL')
                    ->orderBy('scheduled_start_at')
                    ->orderBy('event_court_id')
                    ->orderBy('match_sequence')
                    ->orderBy('id');
            }

            return $matchesQuery->paginate($perPage)
                ->withQueryString()
                ->through(fn (TournamentMatch $match): array => $this->matchData($match));
        };

        $scopeScoreToCourts = fn (Builder $query): Builder => $query->when(
            $assignedCourtIds !== null,
            fn (Builder $scoreQuery) => $scoreQuery->whereHas(
                'tournamentMatch',
                fn (Builder $matchQuery) => $matchQuery->whereIn('event_court_id', $assignedCourtIds),
            ),
        );

        $coversCategory = null;
        $canViewCategoryResults = function () use ($event, $selectedCategory, $assignedCourtIds, $courtAccess, &$coversCategory): bool {
            return $coversCategory ??= $selectedCategory !== null && $courtAccess->coversCategory($event, $selectedCategory->id, $assignedCourtIds);
        };
        $randoriView = $request->string('randori_view')->toString() === 'bracket' && $selectedCategory?->type === 'randori' && $canViewCategoryResults()
            ? 'bracket' : 'table';
        $randoriMatches = function () use ($event, $selectedCategory, $randoriView, $assignedCourtIds): array {
            if ($randoriView !== 'bracket') {
                return [];
            }

            return TournamentMatch::query()
                ->whereBelongsTo($event)
                ->where('event_match_category_id', $selectedCategory->id)
                ->when($assignedCourtIds !== null, fn (Builder $query) => $query->where(fn (Builder $matches) => $matches
                    ->whereIn('event_court_id', $assignedCourtIds)
                    ->orWhere(fn (Builder $bye) => $bye->where('is_bye', true)->whereNull('event_court_id'))))
                ->with([
                    'randoriScore',
                    'court:id,name',
                    'redEntry.athlete.contingent:id,name',
                    'blueEntry.athlete.contingent:id,name',
                ])
                ->orderBy('match_sequence')
                ->orderBy('id')
                ->get()
                ->map(fn (TournamentMatch $match): array => [
                    'id' => $match->id,
                    'phase' => $match->phase,
                    'round_label' => $match->round_label,
                    'sequence' => $match->match_sequence,
                    'court_id' => $match->event_court_id,
                    'bracket_position' => (int) ($match->bracket_position ?? 1),
                    'next_match_id' => $match->next_match_id,
                    'aka_label' => $match->red_label,
                    'shiro_label' => $match->blue_label,
                    'aka_contingent' => $match->metadata['red']['contingent_name'] ?? $match->redEntry?->athlete?->contingent?->name,
                    'shiro_contingent' => $match->metadata['blue']['contingent_name'] ?? $match->blueEntry?->athlete?->contingent?->name,
                    'red_contingent' => $match->metadata['red']['contingent_name'] ?? $match->redEntry?->athlete?->contingent?->name,
                    'blue_contingent' => $match->metadata['blue']['contingent_name'] ?? $match->blueEntry?->athlete?->contingent?->name,
                    'metadata' => $match->metadata,
                    'court' => $match->court?->name,
                    'scheduled_at' => $match->scheduled_start_at?->translatedFormat('d M Y, H:i'),
                    'status' => $match->status,
                    'is_bye' => (bool) $match->is_bye,
                    'is_ready' => ! ($match->metadata['placeholder'] ?? false),
                    'score' => $match->randoriScore ? [
                        'aka_total' => (int) $match->randoriScore->aka_total,
                        'shiro_total' => (int) $match->randoriScore->shiro_total,
                        'winner_corner' => $match->randoriScore->winner_corner,
                        'is_locked' => $match->randoriScore->locked_at !== null,
                        'locked_at' => $match->randoriScore->locked_at?->translatedFormat('d M Y, H:i'),
                        'notes' => $match->randoriScore->notes,
                    ] : null,
                ])->values()->all();
        };
        $embuData = function () use ($event, $selectedCategory, $canViewCategoryResults): ?array {
            if ($selectedCategory?->type !== 'embu' || $event->isFestivalMode() || ! $canViewCategoryResults()) {
                return null;
            }

            $embuService = app(EmbuResultService::class);
            $prelimRankings = $embuService->preliminaryRankings($selectedCategory)
                ->map(fn ($rows) => $rows->values());
            $finalRankings = $embuService->finalRankings($selectedCategory)->values();
            $quotaPerPool = $embuService->quotaPerPool($selectedCategory);
            $boundaryTies = $embuService->boundaryTies($selectedCategory);
            $activeTies = $embuService->activeTies($selectedCategory);

            return [
                'pending_finalist_pools' => $embuService->pendingFinalistPools($selectedCategory),
                'saved_finalists_by_pool' => $embuService->savedFinalistsByPool($prelimRankings, $finalRankings),
                'preliminary_rankings' => $prelimRankings,
                'final_rankings' => $finalRankings,
                'quota_per_pool' => $quotaPerPool,
                'boundary_ties' => $boundaryTies,
                'active_ties' => $activeTies,
                'has_top_four_tie' => $embuService->hasTopFourTie($finalRankings),
            ];
        };
        $championship = function () use ($event, $selectedCategory, $canViewCategoryResults): ?array {
            if ($event->isFestivalMode() || ! $canViewCategoryResults()) {
                return null;
            }

            $champData = app(ChampionResultService::class)->categoryData($event, $selectedCategory);
            if ($champData !== null) {
                return [
                    'required_count' => $champData['required_champion_count'],
                    'is_confirmed' => $champData['current_champions']->isNotEmpty(),
                    'current_champions' => $champData['current_champions']->values(),
                    'generation_ready' => (bool) ($champData['generation']['ready'] ?? false),
                    'generation_message' => (string) ($champData['generation']['message'] ?? ''),
                    'candidates' => collect($champData['generation']['champions'] ?? [])->values(),
                ];
            }

            return null;
        };

        return Inertia::render('Admin/Panitera/Dashboard', [
            'activeEvent' => $event->only(['id', 'name', 'city', 'venue', 'start_date', 'end_date']) + ['is_festival' => $event->isFestivalMode()],
            'events' => fn () => $eventContext->accessibleEvents($request),
            'canManage' => fn () => $eventContext->canManage($request, $event),
            'stats' => fn (): array => [
                'total_matches' => $scopedMatches()->count(),
                'completed_matches' => $scopedMatches()->where('status', 'completed')->count(),
                'embu_scored' => $scopeScoreToCourts(
                    EmbuScore::query()->whereBelongsTo($event)->where('status', 'verified'),
                )->count(),
                'randori_scored' => $scopeScoreToCourts(
                    RandoriScore::query()->whereBelongsTo($event)->where('status', 'verified'),
                )->count(),
            ],
            'courts' => fn () => $dashboardData->courts($event, $assignedCourtIds),
            'categories' => fn () => $dashboardData->categories(
                $event,
                $categoryOptions->with('tournamentDrawing:id,event_match_category_id,bracket_type')
                    ->orderBy('order')->orderBy('name')->orderBy('id')
                    ->get(['id', 'name', 'type', 'gender', 'order', 'scoring_locked_at']),
                $assignedCourtIds,
                $selectedCourtId,
                $sortBy,
            ),
            'matches' => $matches,
            'scoringPanels' => $scoringPanels,
            'randoriMatches' => $randoriMatches,
            'championship' => $championship,
            'embuData' => $embuData,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'category_type' => $categoryType,
                'court_id' => $selectedCourtId,
                'category_id' => $selectedCategoryId,
                'panel' => $selectedPanel['key'] ?? '',
                'sort_by' => $sortBy,
                'view_mode' => $viewMode,
                'randori_view' => $randoriView,
            ],
            'canViewCategoryResults' => $canViewCategoryResults,
            'isCourtRestricted' => $assignedCourtIds !== null,
        ]);
    }

    /** @return array<string, mixed> */
    private function matchData(TournamentMatch $match): array
    {
        $categoryType = $match->matchCategory?->type;
        $result = null;

        if ($match->status === 'completed') {
            if ($categoryType === 'embu') {
                $embuScore = $match->embuScores->first();
                if ($embuScore) {
                    $result = [
                        'type' => 'embu',
                        'final_score' => (float) $embuScore->final_score,
                        'total_penalty' => $embuScore->effectiveTotalPenalty(),
                        'is_disqualified' => (bool) $embuScore->is_disqualified,
                        'status' => $embuScore->status,
                        'status_label' => match ($embuScore->status) {
                            'verified' => 'Terverifikasi',
                            'ready_for_verification' => 'Siap Verifikasi',
                            default => 'Draft Wasit',
                        },
                    ];
                }
            } elseif ($categoryType === 'randori') {
                $randoriScore = $match->randoriScore;
                if ($randoriScore) {
                    $signatures = is_array($randoriScore->signatures) ? $randoriScore->signatures : [];
                    $signedCount = count(array_filter($signatures, fn ($signed): bool => (bool) $signed));

                    $result = [
                        'type' => 'randori',
                        'winner_corner' => $randoriScore->winner_corner,
                        'winner_label' => match ($randoriScore->winner_corner) {
                            'aka' => $match->red_label ?: 'AKA (Merah)',
                            'shiro' => $match->blue_label ?: 'SHIRO (Putih)',
                            default => 'Belum ditentukan',
                        },
                        'aka_total' => (int) $randoriScore->aka_total,
                        'shiro_total' => (int) $randoriScore->shiro_total,
                        'is_locked' => $randoriScore->locked_at !== null,
                        'signed_count' => $signedCount,
                        'status' => $randoriScore->status,
                    ];
                }
            }
        }

        $athleteNames = [];
        if ($categoryType === 'embu') {
            $members = data_get($match->metadata, 'members', []);
            if (! empty($members) && is_array($members)) {
                $athleteNames = array_values(array_filter($members));
            }
        }

        return [
            'id' => $match->id,
            'category_id' => $match->event_match_category_id,
            'category_name' => $match->matchCategory?->name,
            'category_type' => $categoryType,
            'category_is_locked' => (bool) $match->matchCategory?->scoring_locked_at,
            'category_locked_at' => $match->matchCategory?->scoring_locked_at?->translatedFormat('d M Y, H:i'),
            'court_id' => $match->event_court_id,
            'court' => $match->court?->name ?? 'Belum diplot',
            'phase' => $match->phase ?? (Str::contains(Str::lower((string) $match->round_label), 'final') ? 'final' : 'preliminary'),
            'pool' => $match->pool,
            'round_label' => $match->round_label,
            'sequence' => $match->match_sequence,
            'participant' => $match->participant_label ?: implode(' vs ', array_filter([$match->red_label, $match->blue_label])),
            'athlete_names' => $athleteNames,
            'athlete_name' => ! empty($athleteNames) ? implode(' & ', $athleteNames) : null,
            'red_label' => $match->red_label,
            'blue_label' => $match->blue_label,
            'aka_label' => $match->red_label,
            'shiro_label' => $match->blue_label,
            'red_contingent' => $match->metadata['red']['contingent_name'] ?? $match->redEntry?->athlete?->contingent?->name,
            'blue_contingent' => $match->metadata['blue']['contingent_name'] ?? $match->blueEntry?->athlete?->contingent?->name,
            'aka_contingent' => $match->metadata['red']['contingent_name'] ?? $match->redEntry?->athlete?->contingent?->name,
            'shiro_contingent' => $match->metadata['blue']['contingent_name'] ?? $match->blueEntry?->athlete?->contingent?->name,
            'contingent_name' => $match->metadata['contingent_name'] ?? $match->metadata['red']['contingent_name'] ?? null,
            'scheduled_at' => $match->scheduled_start_at?->translatedFormat('d M Y, H:i'),
            'status' => $match->status,
            'status_label' => match ($match->status) {
                'ready' => 'Siap Dipanggil',
                'in_progress' => 'Sedang Berlangsung',
                'completed' => 'Selesai',
                default => 'Menunggu',
            },
            'call_status' => $match->call_status,
            'call_status_label' => match ($match->call_status) {
                'officials_called' => 'Ofisial Dipanggil',
                'participants_called' => 'Peserta Dipanggil',
                'completed' => 'Selesai',
                default => 'Belum Dipanggil',
            },
            'is_placeholder' => (bool) ($match->metadata['placeholder'] ?? false),
            'result' => $result,
        ];
    }
}
