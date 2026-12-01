<?php

namespace App\Services\Registration;

use App\Models\EmbuTeamTechnique;
use App\Models\Event;
use App\Models\EventMatchCategory;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class MatchCategoriesReportService
{
    /**
     * Build report data for all match categories in an event.
     */
    public function getReportData(Request $request, Event $event, Collection $events, Collection $eventOptions): array
    {
        $search = trim((string) $request->input('search', ''));
        $type = (string) $request->input('type', 'all');
        $techniqueStatus = $type === 'randori' ? 'all' : (string) $request->input('technique_status', 'all');
        $ageCategoryId = (string) $request->input('age_category_id', 'all');
        $perPage = (int) $request->input('per_page', 10);
        if ($perPage < 1 || $perPage > 100) {
            $perPage = 10;
        }

        // Fast Database Aggregated Statistics - Consolidated into single-pass queries
        $stats = function () use ($event): array {
            $categoryStats = EventMatchCategory::query()
                ->where('event_id', $event->id)
                ->where('is_active', true)
                ->whereNull('merged_into_id')
                ->whereHas('athleteEntries')
                ->selectRaw("
                    COUNT(*) as total,
                    COUNT(CASE WHEN type = 'embu' THEN 1 END) as embu,
                    COUNT(CASE WHEN type = 'randori' THEN 1 END) as randori
                ")
                ->first();

            $totalCategories = (int) ($categoryStats->total ?? 0);
            $totalEmbuCategories = (int) ($categoryStats->embu ?? 0);
            $totalRandoriCategories = (int) ($categoryStats->randori ?? 0);

            $registeredTeams = DB::table('athlete_match_category_entries')
                ->join('event_match_categories', 'event_match_categories.id', '=', 'athlete_match_category_entries.event_match_category_id')
                ->join('athletes', 'athletes.id', '=', 'athlete_match_category_entries.athlete_id')
                ->where('athlete_match_category_entries.event_id', $event->id)
                ->where('event_match_categories.event_id', $event->id)
                ->where('event_match_categories.type', 'embu')
                ->where('event_match_categories.is_active', true)
                ->whereNull('event_match_categories.merged_into_id')
                ->distinct()
                ->select('athlete_match_category_entries.event_match_category_id', 'athletes.contingent_id')
                ->selectRaw('COALESCE(athlete_match_category_entries.team_number, 1) as team_number');

            $techniqueExists = DB::table('embu_team_techniques')
                ->selectRaw('1')
                ->where('event_id', $event->id)
                ->whereColumn('event_match_category_id', 'registered_teams.event_match_category_id')
                ->whereColumn('contingent_id', 'registered_teams.contingent_id')
                ->whereColumn('team_number', 'registered_teams.team_number');

            $teamStats = DB::query()->fromSub($registeredTeams, 'registered_teams')
                ->selectRaw('COUNT(*) as total')
                ->selectRaw(
                    'COUNT(CASE WHEN EXISTS ('.$techniqueExists->toSql().') THEN 1 END) as with_techniques',
                    $techniqueExists->getBindings()
                )
                ->first();

            $totalEmbuTeams = (int) $teamStats->total;
            $embuTeamsWithTechniques = (int) $teamStats->with_techniques;
            $embuTeamsWithoutTechniques = $totalEmbuTeams - $embuTeamsWithTechniques;

            $athleteStats = DB::table('athlete_match_category_entries')
                ->join('event_match_categories', 'event_match_categories.id', '=', 'athlete_match_category_entries.event_match_category_id')
                ->where('athlete_match_category_entries.event_id', $event->id)
                ->where('event_match_categories.is_active', true)
                ->whereNull('event_match_categories.merged_into_id')
                ->selectRaw("
                    COUNT(CASE WHEN event_match_categories.type = 'embu' THEN 1 END) as embu_athletes,
                    COUNT(CASE WHEN event_match_categories.type = 'randori' THEN 1 END) as randori_athletes
                ")
                ->first();

            $totalEmbuAthletes = (int) ($athleteStats->embu_athletes ?? 0);
            $totalRandoriAthletes = (int) ($athleteStats->randori_athletes ?? 0);

            $uniqueContingentsCount = DB::table('athlete_match_category_entries')
                ->join('athletes', 'athletes.id', '=', 'athlete_match_category_entries.athlete_id')
                ->where('athlete_match_category_entries.event_id', $event->id)
                ->distinct()
                ->count('athletes.contingent_id');

            return [
                'total_categories' => $totalCategories,
                'total_embu_categories' => $totalEmbuCategories,
                'total_randori_categories' => $totalRandoriCategories,
                'total_embu_teams' => $totalEmbuTeams,
                'embu_teams_with_techniques' => $embuTeamsWithTechniques,
                'embu_teams_without_techniques' => $embuTeamsWithoutTechniques,
                'total_athletes' => $totalEmbuAthletes + $totalRandoriAthletes,
                'total_embu_athletes' => $totalEmbuAthletes,
                'total_randori_athletes' => $totalRandoriAthletes,
                'total_contingents' => $uniqueContingentsCount,
                'embu_completion_percent' => $totalEmbuTeams > 0
                    ? (int) round(($embuTeamsWithTechniques / $totalEmbuTeams) * 100)
                    : null,
            ];
        };

        // Categories Query with server-side filters
        $categoriesQuery = $event->matchCategories()
            ->where('is_active', true)
            ->whereNull('merged_into_id')
            ->whereHas('athleteEntries');

        if ($type !== 'all' && in_array($type, ['embu', 'randori'], true)) {
            $categoriesQuery->where('type', $type);
        }

        if ($ageCategoryId !== 'all' && ! empty($ageCategoryId)) {
            $categoriesQuery->where('age_category_id', $ageCategoryId);
        }

        if ($techniqueStatus === 'missing') {
            $categoriesQuery->where('type', 'embu')
                ->whereHas('athleteEntries', function ($entryQ) use ($event): void {
                    $entryQ->whereNotExists(function ($subQ) use ($event): void {
                        $subQ->select(DB::raw(1))
                            ->from('embu_team_techniques')
                            ->where('embu_team_techniques.event_id', $event->id)
                            ->whereColumn('embu_team_techniques.event_match_category_id', 'athlete_match_category_entries.event_match_category_id')
                            ->whereColumn('embu_team_techniques.team_number', DB::raw('COALESCE(athlete_match_category_entries.team_number, 1)'))
                            ->whereExists(function ($athSub): void {
                                $athSub->select(DB::raw(1))
                                    ->from('athletes')
                                    ->whereColumn('athletes.id', 'athlete_match_category_entries.athlete_id')
                                    ->whereColumn('athletes.contingent_id', 'embu_team_techniques.contingent_id');
                            });
                    });
                });
        } elseif ($techniqueStatus === 'complete') {
            $categoriesQuery->where('type', 'embu')
                ->whereDoesntHave('athleteEntries', function ($entryQ) use ($event): void {
                    $entryQ->whereNotExists(function ($subQ) use ($event): void {
                        $subQ->select(DB::raw(1))
                            ->from('embu_team_techniques')
                            ->where('embu_team_techniques.event_id', $event->id)
                            ->whereColumn('embu_team_techniques.event_match_category_id', 'athlete_match_category_entries.event_match_category_id')
                            ->whereColumn('embu_team_techniques.team_number', DB::raw('COALESCE(athlete_match_category_entries.team_number, 1)'))
                            ->whereExists(function ($athSub): void {
                                $athSub->select(DB::raw(1))
                                    ->from('athletes')
                                    ->whereColumn('athletes.id', 'athlete_match_category_entries.athlete_id')
                                    ->whereColumn('athletes.contingent_id', 'embu_team_techniques.contingent_id');
                            });
                    });
                });
        }

        if ($search !== '') {
            $categoriesQuery->where(function ($q) use ($search): void {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhereHas('athleteEntries.athlete', function ($athQ) use ($search): void {
                        $athQ->where('name', 'like', "%{$search}%")
                            ->orWhere('kyu_dan', 'like', "%{$search}%")
                            ->orWhere('nik', 'like', "%{$search}%")
                            ->orWhere('kenshi_number', 'like', "%{$search}%")
                            ->orWhereHas('contingent', function ($cQ) use ($search): void {
                                $cQ->where('name', 'like', "%{$search}%")
                                    ->orWhere('city', 'like', "%{$search}%");
                            });
                    })
                    ->orWhereHas('teamTechniques.technique', function ($techQ) use ($search): void {
                        $techQ->where('name', 'like', "%{$search}%");
                    });
            });
        }

        $paginatedCategories = $categoriesQuery
            ->orderBy('order')
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString();

        // Eager-load relations only for the paginated slice
        $paginatedCategories->getCollection()->load([
            'ageCategory:id,name,min_age,max_age',
            'athleteEntries' => fn ($q) => $q->select(['id', 'event_id', 'event_match_category_id', 'athlete_id', 'team_number'])
                ->with([
                    'athlete:id,contingent_id,name,gender,kyu_dan,weight,nik,kenshi_number',
                    'athlete.contingent:id,name,city',
                ]),
        ]);

        $pageCategoryIds = $paginatedCategories->pluck('id');
        $pageTechniques = EmbuTeamTechnique::query()
            ->whereIn('event_match_category_id', $pageCategoryIds)
            ->where('event_id', $event->id)
            ->with('technique:id,name,kyu_id')
            ->orderBy('order')
            ->get(['id', 'event_id', 'event_match_category_id', 'contingent_id', 'team_number', 'technique_id', 'order'])
            ->groupBy(fn ($t) => $t->event_match_category_id.'_'.$t->contingent_id.'_'.$t->team_number);

        $reportCategories = $paginatedCategories->through(function (EventMatchCategory $category) use ($pageTechniques): array {
            $isEmbu = $category->type === 'embu';
            $teams = [];
            $randoriAthletes = [];

            if ($isEmbu) {
                $grouped = $category->athleteEntries->groupBy(function ($entry) {
                    $cId = $entry->athlete?->contingent_id ?? 'unknown';
                    $tNo = $entry->team_number ?? 1;

                    return $cId.'_'.$tNo;
                });

                foreach ($grouped as $entries) {
                    $firstEntry = $entries->first();
                    $contingent = $firstEntry?->athlete?->contingent;
                    $contingentId = $contingent?->id;
                    $teamNumber = $firstEntry?->team_number ?? 1;

                    if (! $contingentId) {
                        continue;
                    }

                    $techKey = $category->id.'_'.$contingentId.'_'.$teamNumber;
                    $techs = $pageTechniques->get($techKey, collect());

                    $hasTechs = $techs->isNotEmpty();

                    $athleteList = $entries->map(fn ($e): array => [
                        'id' => $e->athlete?->id,
                        'name' => $e->athlete?->name ?? 'Tanpa Nama',
                        'gender' => $e->athlete?->gender,
                        'kyu_dan' => $e->athlete?->kyu_dan,
                        'weight' => $e->athlete?->weight,
                    ])->values()->all();

                    $techList = $techs->map(fn ($t): array => [
                        'id' => $t->id,
                        'technique_id' => $t->technique_id,
                        'name' => $t->technique?->name ?? 'Teknik Tanpa Nama',
                        'order' => $t->order,
                    ])->values()->all();

                    $teams[] = [
                        'team_key' => $techKey,
                        'contingent_id' => $contingentId,
                        'contingent_name' => $contingent->name ?? 'Kontingen Tanpa Nama',
                        'contingent_city' => $contingent->city ?? '',
                        'team_number' => $teamNumber,
                        'athletes' => $athleteList,
                        'techniques' => $techList,
                        'techniques_count' => count($techList),
                        'has_techniques' => $hasTechs,
                    ];
                }
            } else {
                foreach ($category->athleteEntries as $entry) {
                    $contingent = $entry->athlete?->contingent;

                    $randoriAthletes[] = [
                        'entry_id' => $entry->id,
                        'athlete_id' => $entry->athlete?->id,
                        'name' => $entry->athlete?->name ?? 'Tanpa Nama',
                        'gender' => $entry->athlete?->gender,
                        'kyu_dan' => $entry->athlete?->kyu_dan,
                        'weight' => $entry->athlete?->weight,
                        'contingent_id' => $contingent?->id,
                        'contingent_name' => $contingent?->name ?? 'Kontingen Tanpa Nama',
                        'contingent_city' => $contingent?->city ?? '',
                    ];
                }
            }

            $teamsWithoutTech = $isEmbu ? count(array_filter($teams, fn ($t) => ! $t['has_techniques'])) : 0;
            $teamsWithTech = $isEmbu ? count($teams) - $teamsWithoutTech : 0;

            return [
                'id' => $category->id,
                'name' => $category->name,
                'type' => $category->type,
                'gender' => $category->gender,
                'age_category_name' => $category->ageCategory?->name ?? 'Semua Usia',
                'min_kyu' => $category->min_kyu,
                'max_kyu' => $category->max_kyu,
                'min_weight' => $category->min_weight,
                'max_weight' => $category->max_weight,
                'max_athletes_per_team' => $category->max_athletes_per_team,
                'is_embu' => $isEmbu,
                'total_athletes' => $category->athleteEntries->count(),
                'total_teams' => count($teams),
                'teams_without_techniques' => $teamsWithoutTech,
                'teams_with_techniques' => $teamsWithTech,
                'teams' => $teams,
                'randori_athletes' => $randoriAthletes,
            ];
        });

        $ageCategories = $event->ageCategories()
            ->where('is_active', true)
            ->whereHas('matchCategories', fn ($q) => $q->where('is_active', true)->whereNull('merged_into_id')->whereHas('athleteEntries'))
            ->orderBy('order')
            ->get(['id', 'name', 'min_age', 'max_age']);

        return [
            'activeEvent' => $event->only(['id', 'name', 'start_date', 'end_date', 'city', 'location']),
            'eventOptions' => $eventOptions,
            'ageCategories' => $ageCategories,
            'categories' => $reportCategories,
            'stats' => $stats,
            'filters' => [
                'search' => $search,
                'type' => $type,
                'technique_status' => $techniqueStatus,
                'age_category_id' => $ageCategoryId,
                'per_page' => $perPage,
            ],
        ];
    }

    public function getMatchCategoriesReportPayload(Request $request): array
    {
        $events = $this->registrationEventsForRequest($request);
        $event = $events->firstWhere('id', $request->attributes->get('tenantEvent')?->id ?? $request->query('event_id'))
            ?? $events->firstWhere('is_active', true)
            ?? $events->first();

        if (! $event) {
            return [
                'activeEvent' => null,
                'eventOptions' => [],
                'ageCategories' => [],
                'categories' => [],
                'stats' => [],
                'filters' => [
                    'search' => '',
                    'type' => 'all',
                    'technique_status' => 'all',
                    'age_category_id' => 'all',
                    'per_page' => 10,
                ],
            ];
        }

        $eventStaff = $this->canManageMatchEntries($request, $event);
        $isContingentOwner = $event->contingents()->where('user_id', $request->user()?->id)->exists();

        abort_unless($eventStaff || $isContingentOwner || $this->isViewerUser($request, $event), 403);

        $eventOptions = $this->eventOptions($events);

        return $this->getReportData($request, $event, $events, $eventOptions);
    }

    private function registrationEventsForRequest(Request $request): Collection
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        if ($tenantEvent instanceof Event) {
            return collect([$tenantEvent]);
        }

        $user = $request->user();
        if (! $user) {
            return collect();
        }

        return Event::query()
            ->when(! $user->hasAnyRole(['Super Admin', 'Admin', 'Pertandingan']), fn ($query) => $query->where(
                fn ($eventQuery) => $eventQuery->whereHas('users', fn ($usersQuery) => $usersQuery->whereKey($user->id))
                    ->orWhereHas('contingents', fn ($contingentsQuery) => $contingentsQuery->where('user_id', $user->id))
            ))
            ->orderByDesc('is_active')
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->get();
    }

    private function eventOptions(Collection $events): Collection
    {
        return $events->map(function (Event $event): array {
            $dateLabel = $event->start_date?->translatedFormat('d M Y').' – '.$event->end_date?->translatedFormat('d M Y');

            return [
                'id' => $event->id,
                'name' => $event->name,
                'city' => $event->city,
                'date_label' => $dateLabel,
                'status' => $event->status->value,
                'is_active' => $event->is_active,
                'is_paid' => $event->is_paid,
            ];
        });
    }

    private function canManageMatchEntries(Request $request, ?Event $event): bool
    {
        $user = $request->user();

        if (! $user || ! $event instanceof Event) {
            return false;
        }

        if ($user->hasAnyRole(['Super Admin', 'Admin', 'Pertandingan'])) {
            return true;
        }

        return in_array($event->accessRoleFor($user), [
            Event::AccessRoleResponsible,
            Event::AccessRoleAdmin,
            Event::AccessRoleStaff,
        ], true);
    }

    private function isViewerUser(Request $request, ?Event $event): bool
    {
        $user = $request->user();
        if (! $user || ! $event instanceof Event) {
            return false;
        }

        return $user->hasRole('Viewer') || $event->accessRoleFor($user) === Event::AccessRoleViewer;
    }
}
