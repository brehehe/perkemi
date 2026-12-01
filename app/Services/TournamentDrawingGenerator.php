<?php

namespace App\Services;

use App\Enums\PaymentStatus;
use App\Enums\RegistrationStatus;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use App\Services\Tournament\FestivalDrawingService;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class TournamentDrawingGenerator
{
    public function __construct(
        private TournamentScheduleGenerator $scheduleGenerator,
        private ?FestivalDrawingService $festivalDrawingService = null,
    ) {
        $this->festivalDrawingService ??= new FestivalDrawingService;
    }

    /** @return Collection<int, array<string, mixed>> */
    public function precheck(Event $event, bool $includeParticipants = true, ?string $onlyCategoryId = null): Collection
    {
        $eligibleContingentIds = $this->eligibleContingentIds($event);

        if (! $includeParticipants) {
            $categoriesQuery = $event->matchCategories()
                ->where('is_active', true)
                ->whereNull('merged_into_id')
                ->with(['mergedSources:id,merged_into_id', 'ageCategory:id,name'])
                ->orderBy('order');

            if ($onlyCategoryId) {
                $categoriesQuery->where('id', $onlyCategoryId);
            }

            $categories = $categoriesQuery->get();

            $categoryTargetMap = [];
            foreach ($categories as $cat) {
                $categoryTargetMap[$cat->id] = $cat->id;
                foreach ($cat->mergedSources as $src) {
                    $categoryTargetMap[$src->id] = $cat->id;
                }
            }

            $eligibleContingentIdsArray = $eligibleContingentIds->all();
            $categorySourceIds = array_keys($categoryTargetMap);

            $embuRows = DB::table('athlete_match_category_entries as e')
                ->join('athletes as a', 'a.id', '=', 'e.athlete_id')
                ->join('contingents as ct', 'ct.id', '=', 'a.contingent_id')
                ->join('event_match_categories as c', 'c.id', '=', 'e.event_match_category_id')
                ->where('e.event_id', $event->id)
                ->where('ct.event_id', $event->id)
                ->where('c.event_id', $event->id)
                ->where('c.type', 'embu')
                ->whereNull('a.deleted_at')
                ->whereNull('ct.deleted_at')
                ->whereNull('c.deleted_at')
                ->whereIn('e.event_match_category_id', $categorySourceIds)
                ->whereIn('a.contingent_id', $eligibleContingentIdsArray)
                ->where(function ($q) {
                    $q->whereNull('e.weigh_in_status')
                        ->orWhereNotIn('e.weigh_in_status', ['overweight', 'underweight', 'failed', 'disqualified']);
                })
                ->selectRaw('e.event_match_category_id, e.team_number, a.contingent_id')
                ->groupBy('e.event_match_category_id', 'e.team_number', 'a.contingent_id')
                ->get();

            $randoriRows = DB::table('athlete_match_category_entries as e')
                ->join('athletes as a', 'a.id', '=', 'e.athlete_id')
                ->join('contingents as ct', 'ct.id', '=', 'a.contingent_id')
                ->join('event_match_categories as c', 'c.id', '=', 'e.event_match_category_id')
                ->where('e.event_id', $event->id)
                ->where('ct.event_id', $event->id)
                ->where('c.event_id', $event->id)
                ->where('c.type', 'randori')
                ->whereNull('a.deleted_at')
                ->whereNull('ct.deleted_at')
                ->whereNull('c.deleted_at')
                ->whereIn('e.event_match_category_id', $categorySourceIds)
                ->whereIn('a.contingent_id', $eligibleContingentIdsArray)
                ->where(function ($q) {
                    $q->whereNull('e.weigh_in_status')
                        ->orWhereNotIn('e.weigh_in_status', ['overweight', 'underweight', 'failed', 'disqualified']);
                })
                ->selectRaw('e.event_match_category_id, e.athlete_id, a.contingent_id')
                ->groupBy('e.event_match_category_id', 'e.athlete_id', 'a.contingent_id')
                ->get();

            $embuTeams = [];
            $embuContingents = [];
            foreach ($embuRows as $row) {
                $targetId = $categoryTargetMap[$row->event_match_category_id] ?? null;
                if ($targetId) {
                    $embuTeams[$targetId][] = $row->contingent_id.':'.$row->team_number;
                    $embuContingents[$targetId][$row->contingent_id] = true;
                }
            }

            $randoriAthletes = [];
            $randoriContingents = [];
            foreach ($randoriRows as $row) {
                $targetId = $categoryTargetMap[$row->event_match_category_id] ?? null;
                if ($targetId) {
                    $randoriAthletes[$targetId][$row->athlete_id] = true;
                    $randoriContingents[$targetId][$row->contingent_id] = true;
                }
            }

            $minimumEntries = max(1, (int) $event->minimum_entries_per_category);
            $minimumContingents = max(1, (int) $event->minimum_contingents_per_category);

            return $categories->map(function (EventMatchCategory $category) use (
                $event,
                $embuTeams,
                $embuContingents,
                $randoriAthletes,
                $randoriContingents,
                $minimumEntries,
                $minimumContingents
            ): array {
                $category->setRelation('event', $event);
                if ($category->type === 'embu') {
                    $participantCount = count(array_unique($embuTeams[$category->id] ?? []));
                    $contingentCount = count($embuContingents[$category->id] ?? []);
                } else {
                    $participantCount = count($randoriAthletes[$category->id] ?? []);
                    $contingentCount = count($randoriContingents[$category->id] ?? []);
                }

                $reasons = collect();
                if ($participantCount < $minimumEntries) {
                    $reasons->push("Minimal {$minimumEntries} ".($category->type === 'embu' ? 'tim' : 'atlet')."; tersedia {$participantCount}.");
                }
                if ($contingentCount < $minimumContingents) {
                    $reasons->push("Minimal {$minimumContingents} kontingen; tersedia {$contingentCount}.");
                }

                $availableFormats = $this->availableFormatsFor($category, $participantCount);
                $isRoundRobinEligible = $category->type === 'randori' && $participantCount >= 2 && $participantCount <= 5;

                return [
                    'id' => $category->id,
                    'name' => $category->name,
                    'type' => $category->type,
                    'capacity' => (int) $category->capacity,
                    'participant_label' => $category->type === 'embu' ? 'Tim' : 'Atlet',
                    'participant_count' => $participantCount,
                    'contingent_count' => $contingentCount,
                    'minimum_entries' => $minimumEntries,
                    'minimum_contingents' => $minimumContingents,
                    'is_eligible' => $reasons->isEmpty(),
                    'reason' => $reasons->join(' '),
                    'preferred_bracket_type' => $category->preferred_bracket_type,
                    'format' => $this->formatFor($category, $participantCount),
                    'available_formats' => $availableFormats,
                    'is_round_robin_eligible' => $isRoundRobinEligible,
                    'age_category_id' => $category->age_category_id,
                    'age_category_name' => $category->ageCategory?->name,
                    'participants' => collect(),
                ];
            })->values();
        }

        $categoriesQuery = $event->matchCategories()
            ->where('is_active', true)
            ->whereNull('merged_into_id')
            ->with(['mergedSources:id,merged_into_id', 'ageCategory:id,name'])
            ->orderBy('order');

        if ($onlyCategoryId) {
            $categoriesQuery->where('id', $onlyCategoryId);
        }

        $categories = $categoriesQuery->get();

        $categoryTargetMap = [];
        foreach ($categories as $cat) {
            $categoryTargetMap[$cat->id] = $cat->id;
            foreach ($cat->mergedSources as $src) {
                $categoryTargetMap[$src->id] = $cat->id;
            }
        }

        $eligibleContingentIdsArray = $eligibleContingentIds->all();

        $allEntries = AthleteMatchCategoryEntry::query()
            ->where('event_id', $event->id)
            ->where(function ($query) {
                $query->whereNull('weigh_in_status')
                    ->orWhereNotIn('weigh_in_status', ['overweight', 'underweight', 'failed', 'disqualified']);
            })
            ->with([
                'athlete:id,contingent_id,name',
                'athlete.contingent:id,name,city',
            ])
            ->get()
            ->filter(fn (AthleteMatchCategoryEntry $e) => in_array($e->athlete?->contingent_id, $eligibleContingentIdsArray));

        $groupedEntries = $allEntries->groupBy(fn (AthleteMatchCategoryEntry $e) => $categoryTargetMap[$e->event_match_category_id] ?? null);

        $minimumEntries = max(1, (int) $event->minimum_entries_per_category);
        $minimumContingents = max(1, (int) $event->minimum_contingents_per_category);

        return $categories->map(function (EventMatchCategory $category) use (
            $event,
            $groupedEntries,
            $minimumEntries,
            $minimumContingents
        ): array {
            $category->setRelation('event', $event);
            $entries = $groupedEntries->get($category->id, collect());
            $participants = $this->participantsFromEntries($category, $entries);
            $participantCount = $participants->count();
            $contingentCount = $participants->pluck('contingent_id')->filter()->unique()->count();
            $reasons = collect();

            if ($participantCount < $minimumEntries) {
                $reasons->push("Minimal {$minimumEntries} ".($category->type === 'embu' ? 'tim' : 'atlet')."; tersedia {$participantCount}.");
            }

            if ($contingentCount < $minimumContingents) {
                $reasons->push("Minimal {$minimumContingents} kontingen; tersedia {$contingentCount}.");
            }

            $availableFormats = $this->availableFormatsFor($category, $participantCount);
            $isRoundRobinEligible = $category->type === 'randori' && $participantCount >= 2 && $participantCount <= 5;

            return [
                'id' => $category->id,
                'name' => $category->name,
                'type' => $category->type,
                'capacity' => (int) $category->capacity,
                'participant_label' => $category->type === 'embu' ? 'Tim' : 'Atlet',
                'participant_count' => $participantCount,
                'contingent_count' => $contingentCount,
                'minimum_entries' => $minimumEntries,
                'minimum_contingents' => $minimumContingents,
                'is_eligible' => $reasons->isEmpty(),
                'reason' => $reasons->join(' '),
                'preferred_bracket_type' => $category->preferred_bracket_type,
                'format' => $this->formatFor($category, $participantCount),
                'available_formats' => $availableFormats,
                'is_round_robin_eligible' => $isRoundRobinEligible,
                'age_category_id' => $category->age_category_id,
                'age_category_name' => $category->ageCategory?->name,
                'participants' => $participants->values(),
            ];
        })->values();
    }

    /**
     * Generate drawing nodes for all eligible categories, or replace one category only.
     *
     * @return array{generated: int, skipped: int, matches: int}
     */
    public function generate(Event $event, ?EventMatchCategory $onlyCategory = null): array
    {
        $prechecks = $this->precheck($event, includeParticipants: true, onlyCategoryId: $onlyCategory?->id);

        return DB::transaction(function () use ($event, $prechecks, $onlyCategory): array {
            $generated = 0;
            $skipped = 0;

            if ($onlyCategory === null) {
                $event->tournamentMatches()->delete();
            }

            $categoryMap = $event->matchCategories()
                ->whereIn('id', $prechecks->pluck('id'))
                ->get()
                ->keyBy('id');

            $existingDrawings = TournamentDrawing::query()
                ->where('event_id', $event->id)
                ->whereIn('event_match_category_id', $prechecks->pluck('id'))
                ->get()
                ->keyBy('event_match_category_id');

            foreach ($prechecks as $check) {
                $drawingData = [
                    'status' => $check['is_eligible'] ? 'generated' : 'skipped',
                    'bracket_type' => $check['format'],
                    'participant_count' => $check['participant_count'],
                    'contingent_count' => $check['contingent_count'],
                    'skip_reason' => $check['is_eligible'] ? null : $check['reason'],
                    'generated_at' => now(),
                    'published_at' => null,
                ];

                $drawing = $existingDrawings->get($check['id']);
                if ($drawing) {
                    $drawing->update($drawingData);
                } else {
                    $drawing = TournamentDrawing::query()->create([
                        'event_id' => $event->id,
                        'event_match_category_id' => $check['id'],
                        ...$drawingData,
                    ]);
                    $existingDrawings->put($check['id'], $drawing);
                }

                if ($onlyCategory !== null) {
                    $drawing->matches()->delete();
                }

                if (! $check['is_eligible']) {
                    $skipped++;

                    continue;
                }

                $category = $categoryMap->get($check['id']) ?? $event->matchCategories()->findOrFail($check['id']);
                $participants = collect($check['participants']);

                if ($event->isFestivalMode()) {
                    $matchSequence = 1;
                    $this->festivalDrawingService->generateFestivalNodes(
                        $event,
                        $category,
                        $drawing,
                        $participants,
                        $matchSequence
                    );
                } elseif ($category->type === 'embu') {
                    $this->createEmbuNodes($event, $category, $drawing, $participants);
                } else {
                    $this->createRandoriNodes($event, $category, $drawing, $participants);
                }

                $generated++;
            }

            $this->scheduleGenerator->schedule($event);

            return [
                'generated' => $generated,
                'skipped' => $skipped,
                'matches' => $event->tournamentMatches()->count(),
            ];
        });
    }

    /** @return Collection<int, array<string, mixed>> */
    public function participantsFor(Event $event, EventMatchCategory $category, ?Collection $eligibleContingentIds = null): Collection
    {
        $eligibleContingentIds ??= $this->eligibleContingentIds($event);
        $categoryIds = collect([$category->id])->merge(
            EventMatchCategory::query()->where('merged_into_id', $category->id)->pluck('id'),
        );

        $entries = AthleteMatchCategoryEntry::query()
            ->whereBelongsTo($event)
            ->whereIn('event_match_category_id', $categoryIds)
            ->whereHas('athlete.contingent', fn ($query) => $query->whereIn('id', $eligibleContingentIds))
            ->where(function ($query) {
                $query->whereNull('weigh_in_status')
                    ->orWhereNotIn('weigh_in_status', ['overweight', 'underweight', 'failed', 'disqualified']);
            })
            ->with('athlete.contingent:id,name,city')
            ->get();

        return $this->participantsFromEntries($category, $entries);
    }

    /** @return Collection<int, array<string, mixed>> */
    public function participantsFromEntries(EventMatchCategory $category, Collection $entries): Collection
    {
        if ($category->type !== 'embu') {
            return $this->interleaveByContingent($entries->map(function (AthleteMatchCategoryEntry $entry): array {
                return [
                    'key' => $entry->athlete_id,
                    'entry_id' => $entry->id,
                    'entry_ids' => [$entry->id],
                    'athlete_ids' => [$entry->athlete_id],
                    'contingent_id' => $entry->athlete?->contingent_id,
                    'contingent_name' => $entry->athlete?->contingent?->name ?? 'Kontingen',
                    'city' => $entry->athlete?->contingent?->city ?? '',
                    'label' => $entry->athlete?->name ?? 'Atlet',
                    'team_number' => null,
                ];
            }));
        }

        $teams = $entries->groupBy(fn (AthleteMatchCategoryEntry $entry) => implode(':', [
            $entry->event_match_category_id,
            $entry->athlete?->contingent_id,
            $entry->team_number,
        ]))->map(function (Collection $team): array {
            /** @var AthleteMatchCategoryEntry $first */
            $first = $team->first();
            $contingent = $first->athlete?->contingent;

            return [
                'key' => $first->event_match_category_id.':'.$contingent?->id.':'.$first->team_number,
                'entry_id' => $first->id,
                'entry_ids' => $team->pluck('id')->values()->all(),
                'athlete_ids' => $team->pluck('athlete_id')->values()->all(),
                'contingent_id' => $contingent?->id,
                'contingent_name' => $contingent?->name ?? 'Kontingen',
                'city' => $contingent?->city ?? '',
                'label' => ($contingent?->name ?? 'Kontingen').' · Tim '.$first->team_number,
                'members' => $team->pluck('athlete.name')->filter()->values()->all(),
                'team_number' => $first->team_number,
            ];
        })->values();

        return $this->interleaveByContingent($teams);
    }

    /** @return Collection<int, string> */
    private function eligibleContingentIds(Event $event): Collection
    {
        return $event->registrations()
            ->where('status', RegistrationStatus::Verified)
            ->where('payment_status', PaymentStatus::Verified)
            ->pluck('contingent_id');
    }

    /** @param Collection<int, array<string, mixed>> $participants */
    private function interleaveByContingent(Collection $participants): Collection
    {
        $groups = $participants->groupBy('contingent_id')
            ->map(fn (Collection $group) => $group->shuffle()->values())
            ->shuffle()
            ->values();
        $ordered = collect();
        $position = 0;

        while ($groups->contains(fn (Collection $group) => $group->has($position))) {
            foreach ($groups as $group) {
                if ($group->has($position)) {
                    $ordered->push($group->get($position));
                }
            }

            $position++;
        }

        return $ordered;
    }

    /**
     * Get conditionally available tournament formats based on current entries count.
     *
     * @return array<string, string>
     */
    public function availableFormatsFor(EventMatchCategory $category, int $participantCount): array
    {
        if ($category->event?->isFestivalMode()) {
            return ['festival_pools' => 'Festival Pool-Based (Maksimal 4 Unit)'];
        }

        if ($category->type === 'embu') {
            return match (true) {
                $participantCount <= 9 => ['embu_direct_final' => 'Embu 1 Pool + Babak Final'],
                $participantCount <= 11 => ['embu_2_pools' => 'Embu 2 Pool (4 terbaik/pool ke final)'],
                $participantCount <= 17 => ['embu_3_pools' => 'Embu 3 Pool (3 terbaik/pool ke final)'],
                default => ['embu_4_pools' => 'Embu 4 Pool (2 terbaik/pool ke final)'],
            };
        }

        // Conditional Entry logic for Randori:
        // Round Robin (Setengah Kompetisi), Double Elimination, and Single Elimination:
        if ($participantCount >= 2 && $participantCount <= 5) {
            return [
                'round_robin' => 'Setengah Kompetisi (Round Robin)',
                'double_elimination' => 'Sistem Gugur Ganda (Double Elimination)',
                'single_elimination' => 'Sistem Gugur Tunggal (Single Elimination)',
            ];
        }

        return [
            'single_elimination' => 'Sistem Gugur Tunggal (Single Elimination)',
        ];
    }

    private function formatFor(EventMatchCategory $category, int $participantCount): string
    {
        if ($category->event?->isFestivalMode()) {
            return 'festival_pools';
        }

        $available = array_keys($this->availableFormatsFor($category, $participantCount));

        if ($category->preferred_bracket_type && in_array($category->preferred_bracket_type, $available, true)) {
            return $category->preferred_bracket_type;
        }

        if ($category->type === 'randori') {
            return $participantCount <= 4 ? 'double_elimination' : 'single_elimination';
        }

        return match (true) {
            $participantCount <= 9 => 'embu_direct_final',
            $participantCount <= 11 => 'embu_2_pools',
            $participantCount <= 17 => 'embu_3_pools',
            default => 'embu_4_pools',
        };
    }

    /** @param Collection<int, array<string, mixed>> $participants */
    private function createEmbuNodes(Event $event, EventMatchCategory $category, TournamentDrawing $drawing, Collection $participants): void
    {
        [$poolCount, $finalistsPerPool] = match (true) {
            $participants->count() <= 9 => [1, $participants->count()],
            $participants->count() <= 11 => [2, 4],
            $participants->count() <= 17 => [3, 3],
            default => [4, 2],
        };
        $poolNames = collect(range(0, $poolCount - 1))->map(fn (int $index) => chr(65 + $index));
        $poolAthleteIds = collect();
        $sequence = 1;

        $participantsByPool = collect();
        foreach ($poolNames as $pool) {
            $participantsByPool->put($pool, collect());
        }

        foreach ($participants as $index => $participant) {
            $pool = $poolNames[$index % $poolCount];
            $participantsByPool[$pool]->push($participant);

            $poolAthleteIds->put(
                $pool,
                collect($poolAthleteIds->get($pool, []))
                    ->merge($participant['athlete_ids'] ?? [])
                    ->unique()
                    ->values()
                    ->all(),
            );
        }

        foreach ($poolNames as $pool) {
            $poolParticipants = $participantsByPool->get($pool, collect());
            foreach ($poolParticipants as $pos => $participant) {
                $this->createNode($event, $category, $drawing, [
                    'phase' => 'preliminary',
                    'round_label' => $poolCount === 1 ? 'Babak Penyisihan' : "Penyisihan Pool {$pool}",
                    'pool' => $pool,
                    'match_sequence' => $sequence++,
                    'bracket_position' => $pos + 1,
                    'participant_entry_id' => $participant['entry_id'],
                    'participant_label' => $participant['label'],
                    'metadata' => $participant,
                ]);
            }
        }

        if ($poolCount === 1) {
            foreach ($participants as $index => $participant) {
                $this->createNode($event, $category, $drawing, [
                    'phase' => 'final',
                    'round_label' => 'Babak Final',
                    'pool' => 'F',
                    'match_sequence' => $sequence++,
                    'bracket_position' => $index + 1,
                    'participant_entry_id' => $participant['entry_id'],
                    'participant_label' => $participant['label'],
                    'metadata' => $participant,
                ]);
            }

            return;
        }

        foreach ($poolNames as $pool) {
            foreach (range(1, $finalistsPerPool) as $rank) {
                $this->createNode($event, $category, $drawing, [
                    'phase' => 'final',
                    'round_label' => 'Babak Final',
                    'pool' => 'F',
                    'match_sequence' => $sequence++,
                    'bracket_position' => $sequence,
                    'participant_label' => "Peringkat {$rank} Pool {$pool}",
                    'metadata' => [
                        'placeholder' => true,
                        'source_pool' => $pool,
                        'source_rank' => $rank,
                        'athlete_ids' => $poolAthleteIds->get($pool, []),
                    ],
                ]);
            }
        }
    }

    /** @param Collection<int, array<string, mixed>> $participants */
    private function createRandoriNodes(Event $event, EventMatchCategory $category, TournamentDrawing $drawing, Collection $participants): void
    {
        if ($drawing->bracket_type === 'round_robin') {
            $this->createRoundRobinNodes($event, $category, $drawing, $participants);

            return;
        }

        if ($drawing->bracket_type === 'double_elimination' || ($drawing->bracket_type === null && $participants->count() <= 4)) {
            $this->createDoubleEliminationNodes($event, $category, $drawing, $participants);
            $this->syncCategoryByes($category);

            return;
        }

        $bracketSize = 1;
        while ($bracketSize < $participants->count()) {
            $bracketSize *= 2;
        }

        $sequence = 1;
        $roundNumber = 1;
        $currentRound = collect();

        foreach ($this->singleEliminationFirstRoundPairs($participants, $bracketSize) as $position => $pair) {
            [$red, $blue] = $pair;
            $isBye = $red === null || $blue === null;
            $currentRound->push($this->createNode($event, $category, $drawing, [
                'phase' => 'preliminary',
                'round_label' => 'Babak 1',
                'match_sequence' => $sequence++,
                'bracket_position' => $position + 1,
                'red_entry_id' => $red['entry_id'] ?? null,
                'blue_entry_id' => $blue['entry_id'] ?? null,
                'red_label' => $red['label'] ?? 'BYE',
                'blue_label' => $blue['label'] ?? 'BYE',
                'is_bye' => $isBye,
                'status' => $isBye ? 'completed' : 'pending',
                'call_status' => $isBye ? 'completed' : 'waiting',
                'metadata' => $this->pairMetadata($red, $blue),
            ]));
        }

        while ($currentRound->count() > 1) {
            $roundNumber++;
            $nextRound = collect();
            $isFinal = $currentRound->count() === 2;

            foreach ($currentRound->chunk(2) as $position => $sourceMatches) {
                $sourceMatches = $sourceMatches->values();
                $sourceA = $sourceMatches->get(0);
                $sourceB = $sourceMatches->get(1);
                $redSource = $this->randoriAdvancementSource($sourceA);
                $blueSource = $this->randoriAdvancementSource($sourceB);
                $athleteIds = collect([$redSource['athlete_ids'], $blueSource['athlete_ids']])
                    ->flatten()
                    ->unique()
                    ->values()
                    ->all();
                $node = $this->createNode($event, $category, $drawing, [
                    'phase' => $isFinal ? 'final' : 'preliminary',
                    'round_label' => $isFinal ? 'Final' : "Babak {$roundNumber}",
                    'match_sequence' => $sequence++,
                    'bracket_position' => $position + 1,
                    'red_entry_id' => $redSource['entry_id'],
                    'blue_entry_id' => $blueSource['entry_id'],
                    'red_label' => $redSource['label'],
                    'blue_label' => $blueSource['label'],
                    'is_bye' => false,
                    'metadata' => [
                        'placeholder' => $redSource['participant'] === null || $blueSource['participant'] === null,
                        'red' => $redSource['participant'],
                        'blue' => $blueSource['participant'],
                        'athlete_ids' => $athleteIds,
                    ],
                ]);

                TournamentMatch::query()
                    ->whereIn('id', $sourceMatches->pluck('id'))
                    ->update(['next_match_id' => $node->id]);
                $sourceMatches->each(function (TournamentMatch $source) use ($node): void {
                    $source->next_match_id = $node->id;
                });
                $nextRound->push($node);
            }

            $currentRound = $nextRound;
        }

        $this->syncCategoryByes($category);
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $participants
     * @return Collection<int, array{0: array<string, mixed>, 1: array<string, mixed>|null}>
     */
    private function singleEliminationFirstRoundPairs(Collection $participants, int $bracketSize): Collection
    {
        $participantQueue = $participants->values();
        $firstRoundMatchCount = intdiv($bracketSize, 2);
        $competitiveMatchCount = $participants->count() - $firstRoundMatchCount;
        $competitivePositions = collect(range(0, $competitiveMatchCount - 1))
            ->mapWithKeys(fn (int $index): array => [
                intdiv(((2 * $index) + 1) * $firstRoundMatchCount, 2 * $competitiveMatchCount) => true,
            ]);
        $pairs = collect();

        foreach (range(0, $firstRoundMatchCount - 1) as $position) {
            $red = $participantQueue->shift();
            $blue = $competitivePositions->has($position) ? $participantQueue->shift() : null;
            $pairs->push([$red, $blue]);
        }

        return $pairs;
    }

    /**
     * @return array{
     *     entry_id: string|null,
     *     label: string,
     *     participant: array<string, mixed>|null,
     *     athlete_ids: list<string>
     * }
     */
    private function randoriAdvancementSource(TournamentMatch $source): array
    {
        $participant = null;

        if ($source->is_bye) {
            $participant = $source->metadata['red'] ?? $source->metadata['blue'] ?? null;
        }

        return [
            'entry_id' => $participant['entry_id'] ?? null,
            'label' => $participant['label'] ?? 'Pemenang Partai #'.$source->match_sequence,
            'participant' => $participant,
            'athlete_ids' => $participant['athlete_ids'] ?? $source->metadata['athlete_ids'] ?? [],
        ];
    }

    /** @param Collection<int, array<string, mixed>> $participants */
    private function createDoubleEliminationNodes(Event $event, EventMatchCategory $category, TournamentDrawing $drawing, Collection $participants): void
    {
        if ($participants->count() === 5) {
            $this->create5ParticipantDoubleEliminationNodes($event, $category, $drawing, $participants);

            return;
        }

        $this->create4ParticipantDoubleEliminationNodes($event, $category, $drawing, $participants);
    }

    /** @param Collection<int, array<string, mixed>> $participants */
    private function create5ParticipantDoubleEliminationNodes(Event $event, EventMatchCategory $category, TournamentDrawing $drawing, Collection $participants): void
    {
        $athleteIds = $participants
            ->flatMap(fn (array $participant) => $participant['athlete_ids'] ?? [])
            ->unique()
            ->values()
            ->all();

        $p = $participants->values();
        $p0 = $p->get(0);
        $p1 = $p->get(1);
        $p2 = $p->get(2);
        $p3 = $p->get(3);
        $p4 = $p->get(4);

        // 1. Upper Bracket · Babak 1 (Seed 4 vs Seed 5)
        $m1 = $this->createNode($event, $category, $drawing, [
            'phase' => 'preliminary',
            'round_label' => 'Upper Bracket · Babak 1',
            'match_sequence' => 1,
            'bracket_position' => 1,
            'red_entry_id' => $p3['entry_id'] ?? null,
            'blue_entry_id' => $p4['entry_id'] ?? null,
            'red_label' => $p3['label'] ?? 'Peserta',
            'blue_label' => $p4['label'] ?? 'Peserta',
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => array_merge($this->pairMetadata($p3, $p4), [
                'winner_target_match_sequence' => 3,
                'winner_target_corner' => 'blue',
                'loser_target_match_sequence' => 4,
                'loser_target_corner' => 'red',
            ]),
        ]);

        // 2. Upper Bracket · Semifinal 1 (Seed 2 vs Seed 3)
        $m2 = $this->createNode($event, $category, $drawing, [
            'phase' => 'preliminary',
            'round_label' => 'Upper Bracket · Semifinal',
            'match_sequence' => 2,
            'bracket_position' => 1,
            'red_entry_id' => $p1['entry_id'] ?? null,
            'blue_entry_id' => $p2['entry_id'] ?? null,
            'red_label' => $p1['label'] ?? 'Peserta',
            'blue_label' => $p2['label'] ?? 'Peserta',
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => array_merge($this->pairMetadata($p1, $p2), [
                'winner_target_match_sequence' => 5,
                'winner_target_corner' => 'red',
                'loser_target_match_sequence' => 4,
                'loser_target_corner' => 'blue',
            ]),
        ]);

        // 3. Upper Bracket · Semifinal 2 (Seed 1 vs Pemenang Partai #1)
        $m3 = $this->createNode($event, $category, $drawing, [
            'phase' => 'preliminary',
            'round_label' => 'Upper Bracket · Semifinal',
            'match_sequence' => 3,
            'bracket_position' => 2,
            'red_entry_id' => $p0['entry_id'] ?? null,
            'blue_entry_id' => null,
            'red_label' => $p0['label'] ?? 'Peserta',
            'blue_label' => 'Pemenang Partai #1',
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => [
                'placeholder' => true,
                'red' => $p0,
                'blue' => null,
                'athlete_ids' => $athleteIds,
                'winner_target_match_sequence' => 5,
                'winner_target_corner' => 'blue',
                'loser_target_match_sequence' => 6,
                'loser_target_corner' => 'blue',
            ],
        ]);

        // 4. Lower Bracket · Babak 1 (Kalah Partai #1 vs Kalah Partai #2)
        $m4 = $this->createNode($event, $category, $drawing, [
            'phase' => 'preliminary',
            'round_label' => 'Lower Bracket · Babak 1',
            'match_sequence' => 4,
            'bracket_position' => 1,
            'red_label' => 'Kalah Partai #1',
            'blue_label' => 'Kalah Partai #2',
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => [
                'placeholder' => true,
                'athlete_ids' => $athleteIds,
                'winner_target_match_sequence' => 6,
                'winner_target_corner' => 'red',
            ],
        ]);

        // 5. Final Upper Bracket (Pemenang Partai #2 vs Pemenang Partai #3)
        $m5 = $this->createNode($event, $category, $drawing, [
            'phase' => 'preliminary',
            'round_label' => 'Final Upper Bracket',
            'match_sequence' => 5,
            'bracket_position' => 1,
            'red_label' => 'Pemenang Partai #2',
            'blue_label' => 'Pemenang Partai #3',
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => [
                'placeholder' => true,
                'athlete_ids' => $athleteIds,
                'winner_target_match_sequence' => 8,
                'winner_target_corner' => 'red',
                'loser_target_match_sequence' => 7,
                'loser_target_corner' => 'blue',
            ],
        ]);

        // 6. Lower Bracket · Babak 2 (Pemenang Partai #4 vs Kalah Partai #3)
        $m6 = $this->createNode($event, $category, $drawing, [
            'phase' => 'preliminary',
            'round_label' => 'Lower Bracket · Babak 2',
            'match_sequence' => 6,
            'bracket_position' => 1,
            'red_label' => 'Pemenang Partai #4',
            'blue_label' => 'Kalah Partai #3',
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => [
                'placeholder' => true,
                'athlete_ids' => $athleteIds,
                'winner_target_match_sequence' => 7,
                'winner_target_corner' => 'red',
            ],
        ]);

        // 7. Final Lower Bracket (Pemenang Partai #6 vs Kalah Partai #5)
        $m7 = $this->createNode($event, $category, $drawing, [
            'phase' => 'preliminary',
            'round_label' => 'Final Lower Bracket',
            'match_sequence' => 7,
            'bracket_position' => 1,
            'red_label' => 'Pemenang Partai #6',
            'blue_label' => 'Kalah Partai #5',
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => [
                'placeholder' => true,
                'athlete_ids' => $athleteIds,
                'winner_target_match_sequence' => 8,
                'winner_target_corner' => 'blue',
            ],
        ]);

        // 8. Grand Final (Pemenang Partai #5 vs Pemenang Partai #7)
        $m8 = $this->createNode($event, $category, $drawing, [
            'phase' => 'final',
            'round_label' => 'Grand Final',
            'match_sequence' => 8,
            'bracket_position' => 1,
            'red_label' => 'Pemenang Partai #5',
            'blue_label' => 'Pemenang Partai #7',
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => [
                'placeholder' => true,
                'athlete_ids' => $athleteIds,
            ],
        ]);

        // 9. Grand Final Ulang (GF2) - Bila Perlu
        $m9 = $this->createNode($event, $category, $drawing, [
            'phase' => 'final',
            'round_label' => 'Grand Final Ulang (GF2)',
            'match_sequence' => 9,
            'bracket_position' => 2,
            'red_label' => 'Pemenang Upper Bracket (Bila Perlu)',
            'blue_label' => 'Pemenang Lower Bracket (Bila Perlu)',
            'is_bye' => false,
            'status' => 'pending',
            'metadata' => [
                'placeholder' => true,
                'is_gf2' => true,
                'athlete_ids' => $athleteIds,
            ],
        ]);

        // Wire target IDs and next_match_id
        $matchMap = collect([$m1, $m2, $m3, $m4, $m5, $m6, $m7, $m8, $m9])->keyBy('match_sequence');
        foreach ($matchMap as $match) {
            $meta = $match->metadata ?? [];
            $winSeq = $meta['winner_target_match_sequence'] ?? null;
            $loseSeq = $meta['loser_target_match_sequence'] ?? null;
            $updates = [];

            if ($winSeq && $matchMap->has($winSeq)) {
                $meta['winner_target_match_id'] = $matchMap->get($winSeq)->id;
                $updates['next_match_id'] = $matchMap->get($winSeq)->id;
            }
            if ($loseSeq && $matchMap->has($loseSeq)) {
                $meta['loser_target_match_id'] = $matchMap->get($loseSeq)->id;
            }
            if ($match->match_sequence === 8) {
                $updates['next_match_id'] = $m9->id;
            }
            $updates['metadata'] = $meta;
            $match->update($updates);
        }
    }

    /** @param Collection<int, array<string, mixed>> $participants */
    private function create4ParticipantDoubleEliminationNodes(Event $event, EventMatchCategory $category, TournamentDrawing $drawing, Collection $participants): void
    {
        $seeded = $participants->values()->pad(4, null);
        $athleteIds = $participants
            ->flatMap(fn (array $participant) => $participant['athlete_ids'] ?? [])
            ->unique()
            ->values()
            ->all();
        $sequence = 1;
        $upperMatches = collect();

        foreach ($seeded->chunk(2) as $position => $pair) {
            $pair = $pair->values();
            $red = $pair->get(0);
            $blue = $pair->get(1);
            $isBye = $red === null || $blue === null;
            $upperMatches->push($this->createNode($event, $category, $drawing, [
                'phase' => 'preliminary',
                'round_label' => 'Upper Bracket',
                'match_sequence' => $sequence++,
                'bracket_position' => $position + 1,
                'red_entry_id' => $red['entry_id'] ?? null,
                'blue_entry_id' => $blue['entry_id'] ?? null,
                'red_label' => $red['label'] ?? 'BYE',
                'blue_label' => $blue['label'] ?? 'BYE',
                'is_bye' => $isBye,
                'status' => $isBye ? 'completed' : 'pending',
                'call_status' => $isBye ? 'completed' : 'waiting',
                'metadata' => $this->pairMetadata($red, $blue),
            ]));
        }

        $upper1 = $upperMatches->get(0);
        $upper2 = $upperMatches->get(1);

        $upper1Winner = $upper1->is_bye ? ($upper1->metadata['red'] ?? $upper1->metadata['blue']) : null;
        $upper2Winner = $upper2->is_bye ? ($upper2->metadata['red'] ?? $upper2->metadata['blue']) : null;

        $lowerRoundIsBye = (bool) ($upper1->is_bye || $upper2->is_bye);
        $lowerRoundRedLabel = $upper1->is_bye ? 'BYE' : ('Kalah Partai #'.$upper1->match_sequence);
        $lowerRoundBlueLabel = $upper2->is_bye ? 'BYE' : ('Kalah Partai #'.$upper2->match_sequence);

        $lowerRound = $this->createNode($event, $category, $drawing, [
            'phase' => 'preliminary',
            'round_label' => 'Lower Bracket · Babak 1',
            'match_sequence' => $sequence++,
            'bracket_position' => 1,
            'red_label' => $lowerRoundRedLabel,
            'blue_label' => $lowerRoundBlueLabel,
            'is_bye' => $lowerRoundIsBye,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => ['placeholder' => true, 'athlete_ids' => $athleteIds],
        ]);

        $upperFinalRedLabel = $upper1Winner['label'] ?? ('Pemenang Partai #'.$upper1->match_sequence);
        $upperFinalBlueLabel = $upper2Winner['label'] ?? ('Pemenang Partai #'.$upper2->match_sequence);

        $upperFinal = $this->createNode($event, $category, $drawing, [
            'phase' => 'preliminary',
            'round_label' => 'Final Upper Bracket',
            'match_sequence' => $sequence++,
            'bracket_position' => 1,
            'red_entry_id' => $upper1Winner['entry_id'] ?? null,
            'blue_entry_id' => $upper2Winner['entry_id'] ?? null,
            'red_label' => $upperFinalRedLabel,
            'blue_label' => $upperFinalBlueLabel,
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => [
                'placeholder' => ! ($upper1Winner && $upper2Winner),
                'red' => $upper1Winner,
                'blue' => $upper2Winner,
                'athlete_ids' => $athleteIds,
            ],
        ]);
        TournamentMatch::query()
            ->whereIn('id', $upperMatches->pluck('id'))
            ->update(['next_match_id' => $upperFinal->id]);
        $upperMatches->each(function (TournamentMatch $match) use ($upperFinal): void {
            $match->next_match_id = $upperFinal->id;
        });

        $lowerFinal = $this->createNode($event, $category, $drawing, [
            'phase' => 'preliminary',
            'round_label' => 'Final Lower Bracket',
            'match_sequence' => $sequence++,
            'bracket_position' => 1,
            'red_label' => 'Pemenang Partai #'.$lowerRound->match_sequence,
            'blue_label' => 'Kalah Partai #'.$upperFinal->match_sequence,
            'metadata' => ['placeholder' => true, 'athlete_ids' => $athleteIds],
        ]);
        $lowerRound->update(['next_match_id' => $lowerFinal->id]);

        $grandFinal = $this->createNode($event, $category, $drawing, [
            'phase' => 'final',
            'round_label' => 'Grand Final',
            'match_sequence' => $sequence++,
            'bracket_position' => 1,
            'red_label' => 'Pemenang Partai #'.$upperFinal->match_sequence,
            'blue_label' => 'Pemenang Partai #'.$lowerFinal->match_sequence,
            'metadata' => ['placeholder' => true, 'athlete_ids' => $athleteIds],
        ]);
        $upperFinal->update(['next_match_id' => $grandFinal->id]);
        $lowerFinal->update(['next_match_id' => $grandFinal->id]);

        $grandFinal2 = $this->createNode($event, $category, $drawing, [
            'phase' => 'final',
            'round_label' => 'Grand Final Ulang (GF2)',
            'match_sequence' => $sequence,
            'bracket_position' => 2,
            'red_label' => 'Pemenang Upper Bracket (Bila Perlu)',
            'blue_label' => 'Pemenang Lower Bracket (Bila Perlu)',
            'is_bye' => false,
            'status' => 'pending',
            'metadata' => [
                'placeholder' => true,
                'is_gf2' => true,
                'athlete_ids' => $athleteIds,
            ],
        ]);
        $grandFinal->update(['next_match_id' => $grandFinal2->id]);

        // Enrich 4-participant nodes with explicit targets in metadata
        $u1Meta = $upper1->metadata ?? [];
        $u1Meta['winner_target_match_id'] = $upperFinal->id;
        $u1Meta['winner_target_corner'] = 'red';
        $u1Meta['loser_target_match_id'] = $lowerRound->id;
        $u1Meta['loser_target_corner'] = 'red';
        $upper1->update(['metadata' => $u1Meta]);

        $u2Meta = $upper2->metadata ?? [];
        $u2Meta['winner_target_match_id'] = $upperFinal->id;
        $u2Meta['winner_target_corner'] = 'blue';
        $u2Meta['loser_target_match_id'] = $lowerRound->id;
        $u2Meta['loser_target_corner'] = 'blue';
        $upper2->update(['metadata' => $u2Meta]);

        $lrMeta = $lowerRound->metadata ?? [];
        $lrMeta['winner_target_match_id'] = $lowerFinal->id;
        $lrMeta['winner_target_corner'] = 'red';
        $lowerRound->update(['metadata' => $lrMeta]);

        $ufMeta = $upperFinal->metadata ?? [];
        $ufMeta['winner_target_match_id'] = $grandFinal->id;
        $ufMeta['winner_target_corner'] = 'red';
        $ufMeta['loser_target_match_id'] = $lowerFinal->id;
        $ufMeta['loser_target_corner'] = 'blue';
        $upperFinal->update(['metadata' => $ufMeta]);

        $lfMeta = $lowerFinal->metadata ?? [];
        $lfMeta['winner_target_match_id'] = $grandFinal->id;
        $lfMeta['winner_target_corner'] = 'blue';
        $lowerFinal->update(['metadata' => $lfMeta]);
    }

    /** @param Collection<int, array<string, mixed>> $participants */
    private function createRoundRobinNodes(Event $event, EventMatchCategory $category, TournamentDrawing $drawing, Collection $participants): void
    {
        $list = $participants->values()->all();
        $rounds = $this->generateRoundRobinRounds($list);
        $sequence = 1;
        $totalRounds = count($rounds);

        foreach ($rounds as $roundIndex => $pairs) {
            $roundNumber = $roundIndex + 1;
            $roundLabel = "Putaran {$roundNumber}";

            foreach ($pairs as $pos => $pair) {
                [$red, $blue] = $pair;

                $this->createNode($event, $category, $drawing, [
                    'phase' => $roundNumber === $totalRounds ? 'final' : 'preliminary',
                    'round_label' => $roundLabel,
                    'match_sequence' => $sequence++,
                    'bracket_position' => $pos + 1,
                    'red_entry_id' => $red['entry_id'] ?? null,
                    'blue_entry_id' => $blue['entry_id'] ?? null,
                    'red_label' => $red['label'] ?? 'Sudut Merah',
                    'blue_label' => $blue['label'] ?? 'Sudut Putih',
                    'is_bye' => false,
                    'metadata' => $this->pairMetadata($red, $blue),
                ]);
            }
        }
    }

    /**
     * Generate balanced round-robin pairings using the standard circle/polygon rotation.
     *
     * @param  list<array<string, mixed>>  $participants
     * @return list<list<array{0: array<string, mixed>, 1: array<string, mixed>}>>
     */
    private function generateRoundRobinRounds(array $participants): array
    {
        $items = $participants;
        $count = count($items);

        if ($count % 2 !== 0) {
            $items[] = null; // Dummy for bye
            $count++;
        }

        $rounds = [];
        $totalRounds = $count - 1;
        $half = intdiv($count, 2);

        for ($r = 0; $r < $totalRounds; $r++) {
            $pairs = [];

            for ($i = 0; $i < $half; $i++) {
                $p1 = $items[$i];
                $p2 = $items[$count - 1 - $i];

                if ($p1 !== null && $p2 !== null) {
                    $pairs[] = [$p1, $p2];
                }
            }

            if (! empty($pairs)) {
                $rounds[] = $pairs;
            }

            // Rotate array keeping the very first element fixed
            $fixed = array_shift($items);
            $last = array_pop($items);
            array_unshift($items, $last);
            array_unshift($items, $fixed);
        }

        return $rounds;
    }

    /** @param array<string, mixed> $attributes */
    private function createNode(Event $event, EventMatchCategory $category, TournamentDrawing $drawing, array $attributes): TournamentMatch
    {
        return TournamentMatch::create([
            'tournament_drawing_id' => $drawing->id,
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'status' => 'pending',
            ...$attributes,
        ]);
    }

    /** @param array<string, mixed>|null $red @param array<string, mixed>|null $blue */
    private function pairMetadata(?array $red, ?array $blue): array
    {
        return [
            'red' => $red,
            'blue' => $blue,
            'athlete_ids' => collect([$red['athlete_ids'] ?? [], $blue['athlete_ids'] ?? []])->flatten()->values()->all(),
        ];
    }

    /**
     * Synchronize and advance initial BYEs into downstream match slots.
     */
    public function syncCategoryByes(EventMatchCategory $category): void
    {
        if ($category->type !== 'randori') {
            return;
        }

        $drawing = $category->tournamentDrawing;
        if (! $drawing) {
            return;
        }

        $matches = TournamentMatch::query()
            ->where('tournament_drawing_id', $drawing->id)
            ->where('event_match_category_id', $category->id)
            ->orderBy('match_sequence')
            ->get();

        if ($matches->isEmpty()) {
            return;
        }

        // 1. Double Elimination
        $isDoubleElim = $drawing->bracket_type === 'double_elimination' || $matches->contains(fn ($m) => str_contains($m->round_label ?? '', 'Lower Bracket'));
        if ($isDoubleElim) {
            $upperMatches = $matches->where('round_label', 'Upper Bracket')->values();
            if ($upperMatches->count() >= 2) {
                $upper1 = $upperMatches->get(0);
                $upper2 = $upperMatches->get(1);

                if ($upper1 instanceof TournamentMatch && $upper2 instanceof TournamentMatch) {
                    if ($upper1->is_bye && $upper1->status !== 'completed') {
                        $upper1->update(['status' => 'completed', 'call_status' => 'completed']);
                    }
                    if ($upper2->is_bye && $upper2->status !== 'completed') {
                        $upper2->update(['status' => 'completed', 'call_status' => 'completed']);
                    }

                    $upper1Winner = $upper1->is_bye ? (data_get($upper1->metadata, 'red') ?? data_get($upper1->metadata, 'blue')) : null;
                    $upper2Winner = $upper2->is_bye ? (data_get($upper2->metadata, 'red') ?? data_get($upper2->metadata, 'blue')) : null;

                    $upperFinal = $matches->firstWhere('round_label', 'Final Upper Bracket');
                    if ($upperFinal) {
                        $upperFinalMeta = $upperFinal->metadata ?? [];
                        $upperFinalUpdated = false;

                        if ($upper1Winner && empty($upperFinal->red_entry_id)) {
                            $upperFinal->red_entry_id = $upper1Winner['entry_id'] ?? null;
                            $upperFinal->red_label = $upper1Winner['label'] ?? 'Peserta';
                            $upperFinalMeta['red'] = $upper1Winner;
                            $upperFinalUpdated = true;
                        }
                        if ($upper2Winner && empty($upperFinal->blue_entry_id)) {
                            $upperFinal->blue_entry_id = $upper2Winner['entry_id'] ?? null;
                            $upperFinal->blue_label = $upper2Winner['label'] ?? 'Peserta';
                            $upperFinalMeta['blue'] = $upper2Winner;
                            $upperFinalUpdated = true;
                        }
                        if ($upperFinalUpdated) {
                            $upperFinalMeta['placeholder'] = ! isset($upperFinalMeta['red'], $upperFinalMeta['blue']);
                            $upperFinal->metadata = $upperFinalMeta;
                            $upperFinal->save();
                        }
                    }

                    $lowerRound = $matches->firstWhere('round_label', 'Lower Bracket · Babak 1');
                    if ($lowerRound && ($upper1->is_bye || $upper2->is_bye)) {
                        $lowerRoundUpdated = false;
                        if ($upper2->is_bye && $lowerRound->blue_label !== 'BYE') {
                            $lowerRound->blue_label = 'BYE';
                            $lowerRound->is_bye = true;
                            $lowerRoundUpdated = true;
                        }
                        if ($upper1->is_bye && $lowerRound->red_label !== 'BYE') {
                            $lowerRound->red_label = 'BYE';
                            $lowerRound->is_bye = true;
                            $lowerRoundUpdated = true;
                        }
                        if ($lowerRoundUpdated) {
                            $lowerRound->save();
                        }

                        // Check if competitive upper match has completed:
                        $competitiveUpper = $upper1->is_bye ? $upper2 : $upper1;
                        $corner = $upper1->is_bye ? 'blue' : 'red';
                        if ($competitiveUpper->status === 'completed' && ! empty($lowerRound->{$corner.'_entry_id'})) {
                            $loser = data_get($lowerRound->metadata, $corner);
                            if ($loser) {
                                $lowerRoundMeta = $lowerRound->metadata ?? [];
                                $lowerRoundMeta['placeholder'] = false;
                                $lowerRound->update([
                                    'status' => 'completed',
                                    'call_status' => 'completed',
                                    'is_bye' => true,
                                    'metadata' => $lowerRoundMeta,
                                ]);

                                $lowerFinal = $matches->firstWhere('round_label', 'Final Lower Bracket');
                                if ($lowerFinal && empty($lowerFinal->red_entry_id)) {
                                    $lowerFinalMeta = $lowerFinal->metadata ?? [];
                                    $lowerFinalMeta['red'] = $loser;
                                    $lowerFinalMeta['placeholder'] = ! isset($lowerFinalMeta['red'], $lowerFinalMeta['blue']);
                                    $lowerFinal->update([
                                        'red_entry_id' => $loser['entry_id'] ?? null,
                                        'red_label' => $loser['label'] ?? 'Peserta',
                                        'metadata' => $lowerFinalMeta,
                                    ]);
                                }
                            }
                        }
                    }
                }
            }

            return;
        }

        // 2. Single Elimination
        foreach ($matches->where('is_bye', true) as $byeMatch) {
            if ($byeMatch->status !== 'completed') {
                $byeMatch->update([
                    'status' => 'completed',
                    'call_status' => 'completed',
                ]);
            }
            if ($byeMatch->nextMatch) {
                $advancing = data_get($byeMatch->metadata, 'red') ?? data_get($byeMatch->metadata, 'blue');
                if ($advancing) {
                    $nextMatch = $byeMatch->nextMatch;
                    $sources = $nextMatch->sourceMatches()->orderBy('match_sequence')->pluck('id')->values();
                    $corner = $sources->search($byeMatch->id) === 1 ? 'blue' : 'red';
                    if (empty($nextMatch->{$corner.'_entry_id'})) {
                        $nextMeta = $nextMatch->metadata ?? [];
                        $nextMeta[$corner] = $advancing;
                        $nextMeta['placeholder'] = ! isset($nextMeta['red'], $nextMeta['blue']);
                        $nextMatch->update([
                            $corner.'_entry_id' => $advancing['entry_id'] ?? null,
                            $corner.'_label' => $advancing['label'] ?? 'Peserta',
                            'metadata' => $nextMeta,
                        ]);
                    }
                }
            }
        }
    }
}
