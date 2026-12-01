<?php

namespace App\Services;

use App\Models\Event;
use App\Models\TournamentMatch;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class TournamentScheduleGenerator
{
    public function schedule(Event $event): void
    {
        DB::transaction(function () use ($event): void {
            $this->scheduleWithinTransaction($event);
        });
    }

    private function scheduleWithinTransaction(Event $event): void
    {
        $courts = $event->courts()
            ->where('is_active', true)
            ->orderBy('order')
            ->orderBy('id')
            ->get();
        $sessions = $event->rundowns()
            ->where('is_match_session', true)
            ->orderBy('date')
            ->orderBy('order')
            ->orderBy('id')
            ->get();

        if ($courts->isEmpty() || $sessions->isEmpty()) {
            return;
        }

        $duration = max(1, (int) $event->match_duration_minutes);
        $rest = max(0, (int) $event->minimum_rest_minutes);
        $breaks = $this->protectedBreakIntervals($event);
        $slots = $this->slots($courts, $sessions, $duration, $breaks);
        [$slotIndexesByCourt, $slotPositionsByIndex] = $this->indexSlotsByCourt($slots);

        $event->tournamentMatches()
            ->whereHas('drawing', fn ($query) => $query->where('status', 'generated'))
            ->update([
                'event_court_id' => null,
                'rundown_id' => null,
                'scheduled_start_at' => null,
                'scheduled_end_at' => null,
            ]);

        $matches = $event->tournamentMatches()
            ->whereHas('drawing', fn ($query) => $query->where('status', 'generated'))
            ->where('is_bye', false)
            ->with('matchCategory:id,type,order')
            ->get()
            ->sortBy(fn (TournamentMatch $match): array => [
                $match->matchCategory?->type === 'embu' ? 0 : 1,
                $match->matchCategory?->order ?? PHP_INT_MAX,
                $match->event_match_category_id,
                $match->match_sequence,
            ])
            ->values();

        $usedSlotIndexes = [];
        $athleteAvailableAt = [];
        $athleteBusyUntil = [];
        $pendingScheduleUpdates = [];
        $lastEarlyEnd = null;
        $earlyRoundsComplete = true;

        foreach ($matches->groupBy(fn (TournamentMatch $match): int => $match->phase === 'final' ? 1 : 0)->sortKeys() as $stage => $stageMatches) {
            $notBefore = $stage === 1 ? $lastEarlyEnd?->addMinutes($rest) : null;

            foreach ($stageMatches->groupBy(fn (TournamentMatch $match): ?string => $match->matchCategory?->type) as $typeMatches) {
                $result = $this->scheduleMatchType(
                    $typeMatches,
                    $slots,
                    $slotIndexesByCourt,
                    $slotPositionsByIndex,
                    $usedSlotIndexes,
                    $athleteAvailableAt,
                    $athleteBusyUntil,
                    $rest,
                    $notBefore,
                    $pendingScheduleUpdates,
                );

                if ($stage === 0 && $result['last_end'] && (! $lastEarlyEnd || $result['last_end']->greaterThan($lastEarlyEnd))) {
                    $lastEarlyEnd = $result['last_end'];
                }

                if ($stage === 0 && ! $result['complete']) {
                    $earlyRoundsComplete = false;
                }
            }

            if (! $earlyRoundsComplete) {
                break;
            }
        }

        $embuMatches = $matches->filter(fn (TournamentMatch $match): bool => $match->matchCategory?->type === 'embu');
        if ($embuMatches->every(fn (TournamentMatch $match): bool => $match->scheduled_start_at !== null)) {
            $this->resequenceEmbuMatches($embuMatches);
        }

        $this->bulkUpdateScheduleMatches($pendingScheduleUpdates);
    }

    /**
     * Retrieve official break rundowns (e.g. ISHOMA / Istirahat) for this event.
     *
     * @return Collection<int, mixed>
     */
    public function getEventBreaks(Event $event): Collection
    {
        return $event->rundowns()
            ->where('is_match_session', false)
            ->where(function ($sub): void {
                $sub->whereRaw('LOWER(type) LIKE ?', ['%istirahat%'])
                    ->orWhereRaw('LOWER(type) LIKE ?', ['%ishoma%'])
                    ->orWhereRaw('LOWER(name) LIKE ?', ['%ishoma%'])
                    ->orWhereRaw('LOWER(name) LIKE ?', ['%istirahat%'])
                    ->orWhereRaw('LOWER(name) LIKE ?', ['%break%']);
            })
            ->orderBy('date')
            ->orderBy('order')
            ->get();
    }

    /** @return Collection<int, array{start: CarbonImmutable, end: CarbonImmutable}> */
    public function protectedBreakIntervals(Event $event): Collection
    {
        return $this->getEventBreaks($event)->map(function ($break): array {
            $start = CarbonImmutable::instance($break->date);

            return [
                'start' => $start,
                'end' => $break->end_time ? CarbonImmutable::instance($break->end_time) : $start->addHour(),
            ];
        });
    }

    /**
     * @param  Collection<int, mixed>  $courts
     * @param  Collection<int, mixed>  $sessions
     * @param  Collection<int, array{start: CarbonImmutable, end: CarbonImmutable}>  $breakIntervals
     * @return Collection<int, array{court_id: string, court_priority: int, rundown_id: string, start: CarbonImmutable, end: CarbonImmutable}>
     */
    private function slots(Collection $courts, Collection $sessions, int $duration, Collection $breakIntervals): Collection
    {
        $slots = collect();

        foreach ($sessions as $session) {
            $start = CarbonImmutable::instance($session->date);
            $end = $session->end_time
                ? CarbonImmutable::instance($session->end_time)
                : $start->addHours(4);

            for ($cursor = $start; $cursor->addMinutes($duration)->lessThanOrEqualTo($end); $cursor = $cursor->addMinutes($duration)) {
                $slotStart = $cursor;
                $slotEnd = $cursor->addMinutes($duration);

                $overlapsBreak = $breakIntervals->contains(function ($b) use ($slotStart, $slotEnd) {
                    return $slotEnd->greaterThan($b['start']) && $slotStart->lessThan($b['end']);
                });

                if ($overlapsBreak) {
                    continue;
                }

                foreach ($courts->values() as $courtPriority => $court) {
                    $slots->push([
                        'court_id' => $court->id,
                        'court_priority' => $courtPriority,
                        'rundown_id' => $session->id,
                        'start' => $slotStart,
                        'end' => $slotEnd,
                    ]);
                }
            }
        }

        return $slots;
    }

    /**
     * @param  Collection<int, TournamentMatch>  $matches
     * @param  Collection<int, array{court_id: string, court_priority: int, rundown_id: string, start: CarbonImmutable, end: CarbonImmutable}>  $slots
     * @param  array<string, list<int>>  $slotIndexesByCourt
     * @param  array<int, int>  $slotPositionsByIndex
     * @param  array<int, true>  $usedSlotIndexes
     * @param  array<string, CarbonImmutable>  $athleteAvailableAt
     * @param  array<string, CarbonImmutable>  $athleteBusyUntil
     * @param  array<string, array{event_court_id: string, rundown_id: string, scheduled_start_at: string, scheduled_end_at: string}>  $pendingScheduleUpdates
     * @return array{complete: bool, last_end: CarbonImmutable|null}
     */
    private function scheduleMatchType(
        Collection $matches,
        Collection $slots,
        array $slotIndexesByCourt,
        array $slotPositionsByIndex,
        array &$usedSlotIndexes,
        array &$athleteAvailableAt,
        array &$athleteBusyUntil,
        int $rest,
        ?CarbonImmutable $notBefore,
        array &$pendingScheduleUpdates = [],
    ): array {
        $matchesByCategory = $matches
            ->groupBy(fn (TournamentMatch $match): string => $match->event_match_category_id.':'.$match->scoringPanelKey())
            ->map(fn (Collection $categoryMatches) => $categoryMatches->sortBy('match_sequence')->values())
            ->values();
        $candidateCourtIndexes = $notBefore
            ? array_map(fn (array $indexes): array => array_values(array_filter(
                $indexes,
                fn (int $index): bool => $slots[$index]['start']->greaterThanOrEqualTo($notBefore),
            )), $slotIndexesByCourt)
            : $slotIndexesByCourt;
        $lastEnd = null;

        // Prefer the configured rest, then allow a shorter gap between matches if necessary.
        $passes = [
            ['preferContiguous' => true, 'useDirectBusy' => false],
            ['preferContiguous' => true, 'useDirectBusy' => true],
            ['preferContiguous' => false, 'useDirectBusy' => true],
        ];

        while ($matchesByCategory->isNotEmpty()) {
            $selectedCategoryIndex = null;
            $selectedAssignments = null;

            foreach ($passes as $pass) {
                $candidateSlotIndexes = $this->candidateSlotIndexes(
                    $candidateCourtIndexes,
                    $usedSlotIndexes,
                    $pass['preferContiguous'],
                );
                $earliestCandidateStart = $this->earliestCandidateStart(
                    $slots,
                    $candidateSlotIndexes,
                    $notBefore,
                );

                foreach ($matchesByCategory as $categoryIndex => $categoryMatches) {
                    $assignments = $this->findConsecutiveCategoryBlock(
                        $categoryMatches,
                        $slots,
                        $slotIndexesByCourt,
                        $slotPositionsByIndex,
                        $candidateSlotIndexes,
                        $usedSlotIndexes,
                        $athleteAvailableAt,
                        $athleteBusyUntil,
                        $notBefore,
                        $pass['useDirectBusy'],
                        $rest,
                    );

                    if ($assignments === null) {
                        continue;
                    }

                    $candidateStart = $assignments->first()['slot']['start'];

                    if ($selectedAssignments === null) {
                        $selectedCategoryIndex = $categoryIndex;
                        $selectedAssignments = $assignments;

                        if ($earliestCandidateStart && $candidateStart->equalTo($earliestCandidateStart)) {
                            break;
                        }

                        continue;
                    }

                    $currentSelectedStart = $selectedAssignments->first()['slot']['start'];

                    if ($candidateStart->lessThan($currentSelectedStart)) {
                        $selectedCategoryIndex = $categoryIndex;
                        $selectedAssignments = $assignments;
                    } elseif ($candidateStart->equalTo($currentSelectedStart)) {
                        // Tie-breaker: pick category with fewer potential cross-court clashes
                        $candidateClashCount = $this->countCrossCourtClashes($categoryMatches, $assignments, $athleteAvailableAt);
                        $currentClashCount = $this->countCrossCourtClashes(
                            $matchesByCategory[$selectedCategoryIndex],
                            $selectedAssignments,
                            $athleteAvailableAt
                        );

                        if ($candidateClashCount < $currentClashCount) {
                            $selectedCategoryIndex = $categoryIndex;
                            $selectedAssignments = $assignments;
                        }
                    }

                    if ($earliestCandidateStart
                        && $selectedAssignments->first()['slot']['start']->equalTo($earliestCandidateStart)) {
                        break;
                    }
                }

                if ($selectedCategoryIndex !== null && $selectedAssignments !== null) {
                    break;
                }
            }

            if ($selectedCategoryIndex === null || $selectedAssignments === null) {
                return ['complete' => false, 'last_end' => $lastEnd];
            }

            foreach ($selectedAssignments as $assignment) {
                $match = $assignment['match'];
                $slot = $assignment['slot'];
                $usedSlotIndexes[$assignment['slot_index']] = true;

                $match->event_court_id = $slot['court_id'];
                $match->rundown_id = $slot['rundown_id'];
                $match->scheduled_start_at = $slot['start'];
                $match->scheduled_end_at = $slot['end'];

                $pendingScheduleUpdates[$match->id] = [
                    'event_court_id' => $slot['court_id'],
                    'rundown_id' => $slot['rundown_id'],
                    'scheduled_start_at' => $slot['start']->toDateTimeString(),
                    'scheduled_end_at' => $slot['end']->toDateTimeString(),
                ];

                foreach ($this->athleteIds($match) as $athleteId) {
                    $busyUntil = $slot['end'];
                    $availableAt = $slot['end']->addMinutes($rest);

                    if (! isset($athleteBusyUntil[$athleteId])
                        || $busyUntil->greaterThan($athleteBusyUntil[$athleteId])) {
                        $athleteBusyUntil[$athleteId] = $busyUntil;
                    }

                    if (! isset($athleteAvailableAt[$athleteId])
                        || $availableAt->greaterThan($athleteAvailableAt[$athleteId])) {
                        $athleteAvailableAt[$athleteId] = $availableAt;
                    }
                }

                if (! $lastEnd || $slot['end']->greaterThan($lastEnd)) {
                    $lastEnd = $slot['end'];
                }
            }

            $matchesByCategory->forget($selectedCategoryIndex);
            $matchesByCategory = $matchesByCategory->values();
        }

        return [
            'complete' => true,
            'last_end' => $lastEnd,
        ];
    }

    /**
     * @param  Collection<int, TournamentMatch>  $categoryMatches
     * @param  Collection<int, array{court_id: string, court_priority: int, rundown_id: string, start: CarbonImmutable, end: CarbonImmutable}>  $slots
     * @param  array<string, list<int>>  $slotIndexesByCourt
     * @param  array<int, int>  $slotPositionsByIndex
     * @param  list<int>  $candidateSlotIndexes
     * @param  array<int, true>  $usedSlotIndexes
     * @param  array<string, CarbonImmutable>  $athleteAvailableAt
     * @param  array<string, CarbonImmutable>  $athleteBusyUntil
     * @return Collection<int, array{match: TournamentMatch, slot: array{court_id: string, court_priority: int, rundown_id: string, start: CarbonImmutable, end: CarbonImmutable}, slot_index: int}>|null
     */
    private function findConsecutiveCategoryBlock(
        Collection $categoryMatches,
        Collection $slots,
        array $slotIndexesByCourt,
        array $slotPositionsByIndex,
        array $candidateSlotIndexes,
        array $usedSlotIndexes,
        array $athleteAvailableAt,
        array $athleteBusyUntil,
        ?CarbonImmutable $notBefore,
        bool $useDirectBusyOnly = false,
        int $rest = 0,
    ): ?Collection {
        foreach ($candidateSlotIndexes as $slotIndex) {
            $slot = $slots->get($slotIndex);

            if (! is_array($slot)
                || isset($usedSlotIndexes[$slotIndex])
                || ($notBefore && $slot['start']->lessThan($notBefore))) {
                continue;
            }

            $courtId = $slot['court_id'];
            $courtSlotIndexes = $slotIndexesByCourt[$courtId] ?? [];
            $slotPosition = $slotPositionsByIndex[$slotIndex] ?? null;

            if ($slotPosition === null) {
                continue;
            }

            $block = collect(array_slice($courtSlotIndexes, $slotPosition, $categoryMatches->count()))
                ->map(fn (int $candidateIndex): array => [
                    'slot' => $slots->get($candidateIndex),
                    'slot_index' => $candidateIndex,
                ]);

            if (! $this->isAvailableMatchSessionBlock($block, $categoryMatches->count(), $usedSlotIndexes)) {
                continue;
            }

            $assignments = $this->assignMatchesToBlock(
                $categoryMatches,
                $block,
                $useDirectBusyOnly ? $athleteBusyUntil : $athleteAvailableAt,
                $useDirectBusyOnly ? 0 : $rest,
            );

            if ($assignments !== null) {
                return $assignments;
            }
        }

        return null;
    }

    /**
     * @param  Collection<int, array{court_id: string, court_priority: int, rundown_id: string, start: CarbonImmutable, end: CarbonImmutable}>  $slots
     * @return array{0: array<string, list<int>>, 1: array<int, int>}
     */
    private function indexSlotsByCourt(Collection $slots): array
    {
        $slotIndexesByCourt = [];
        $slotPositionsByIndex = [];

        foreach ($slots as $slotIndex => $slot) {
            $courtId = $slot['court_id'];
            $slotPositionsByIndex[$slotIndex] = count($slotIndexesByCourt[$courtId] ?? []);
            $slotIndexesByCourt[$courtId][] = $slotIndex;
        }

        return [$slotIndexesByCourt, $slotPositionsByIndex];
    }

    /**
     * @param  array<string, list<int>>  $slotIndexesByCourt
     * @param  array<int, true>  $usedSlotIndexes
     * @return list<int>
     */
    private function candidateSlotIndexes(
        array $slotIndexesByCourt,
        array $usedSlotIndexes,
        bool $preferContiguousOnly,
    ): array {
        $candidateSlotIndexes = [];

        foreach ($slotIndexesByCourt as $courtSlotIndexes) {
            $courtHasMatches = collect($courtSlotIndexes)
                ->contains(fn (int $slotIndex): bool => isset($usedSlotIndexes[$slotIndex]));

            foreach ($courtSlotIndexes as $slotIndex) {
                if (isset($usedSlotIndexes[$slotIndex])) {
                    continue;
                }

                $candidateSlotIndexes[] = $slotIndex;

                if ($preferContiguousOnly && $courtHasMatches) {
                    break;
                }
            }
        }

        sort($candidateSlotIndexes);

        return array_values(array_unique($candidateSlotIndexes));
    }

    /**
     * @param  Collection<int, array{court_id: string, court_priority: int, rundown_id: string, start: CarbonImmutable, end: CarbonImmutable}>  $slots
     * @param  list<int>  $candidateSlotIndexes
     */
    private function earliestCandidateStart(
        Collection $slots,
        array $candidateSlotIndexes,
        ?CarbonImmutable $notBefore,
    ): ?CarbonImmutable {
        foreach ($candidateSlotIndexes as $slotIndex) {
            $slot = $slots->get($slotIndex);

            if (is_array($slot) && (! $notBefore || $slot['start']->greaterThanOrEqualTo($notBefore))) {
                return $slot['start'];
            }
        }

        return null;
    }

    /**
     * @param  Collection<int, TournamentMatch>  $categoryMatches
     * @param  Collection<int, array{slot: array{court_id: string, court_priority: int, rundown_id: string, start: CarbonImmutable, end: CarbonImmutable}, slot_index: int}>  $assignments
     * @param  array<string, CarbonImmutable>  $athleteAvailableAt
     */
    private function countCrossCourtClashes(
        Collection $categoryMatches,
        Collection $assignments,
        array $athleteAvailableAt,
    ): int {
        $count = 0;
        foreach ($assignments as $assignment) {
            $match = $assignment['match'];
            $slot = $assignment['slot'];
            foreach ($this->athleteIds($match) as $athleteId) {
                if (isset($athleteAvailableAt[$athleteId]) && $slot['start']->lessThan($athleteAvailableAt[$athleteId])) {
                    $count++;
                }
            }
        }

        return $count;
    }

    /**
     * @param  Collection<int, array{slot: array{court_id: string, court_priority: int, rundown_id: string, start: CarbonImmutable, end: CarbonImmutable}, slot_index: int}>  $block
     * @param  array<int, true>  $usedSlotIndexes
     */
    private function isAvailableMatchSessionBlock(
        Collection $block,
        int $requiredCount,
        array $usedSlotIndexes,
    ): bool {
        if ($block->count() !== $requiredCount
            || $block->contains(fn (array $item): bool => isset($usedSlotIndexes[$item['slot_index']]))) {
            return false;
        }

        return $block->sliding(2)->every(
            fn (Collection $pair): bool => $pair->last()['slot']['start']->greaterThanOrEqualTo($pair->first()['slot']['end']),
        );
    }

    /**
     * Rest constraints are evaluated against previously scheduled categories.
     * Matches inside this category use consecutive match-session slots; official
     * non-match intervals may pause the block. Later bracket placeholders do not
     * reserve every possible athlete as a separate idle slot.
     *
     * @param  Collection<int, TournamentMatch>  $categoryMatches
     * @param  Collection<int, array{slot: array{court_id: string, court_priority: int, rundown_id: string, start: CarbonImmutable, end: CarbonImmutable}, slot_index: int}>  $block
     * @param  array<string, CarbonImmutable>  $athleteAvailableAt
     * @return Collection<int, array{match: TournamentMatch, slot: array{court_id: string, court_priority: int, rundown_id: string, start: CarbonImmutable, end: CarbonImmutable}, slot_index: int}>|null
     */
    private function assignMatchesToBlock(
        Collection $categoryMatches,
        Collection $block,
        array $athleteAvailableAt,
        int $rest = 0,
    ): ?Collection {
        $remainingMatches = $categoryMatches->values();
        $assignments = collect();
        $isEmbu = $remainingMatches->first()?->matchCategory?->type === 'embu';
        $localAthleteAvailableAt = $athleteAvailableAt;

        foreach ($block as $item) {
            /** @var TournamentMatch|null $firstMatch */
            $firstMatch = $remainingMatches->first();

            if (! $firstMatch) {
                return null;
            }

            $eligibleMatches = $isEmbu
                ? $remainingMatches
                    ->where('phase', $firstMatch->phase)
                    ->where('pool', $firstMatch->pool)
                : $remainingMatches
                    ->filter(fn (TournamentMatch $m): bool => ($m->round_label ?? $m->phase) === ($firstMatch->round_label ?? $firstMatch->phase));

            // Candidate selection:
            // Order eligible matches so that athletes who have rested the longest (or haven't played recently)
            // are scheduled first, deferring recently-active athletes to later slots in this round to maximize rest.
            $sortedEligibles = $eligibleMatches->sortBy(function (TournamentMatch $candidate) use ($localAthleteAvailableAt): array {
                $maxRestTimestamp = 0;
                foreach ($this->athleteIds($candidate) as $aId) {
                    if (isset($localAthleteAvailableAt[$aId])) {
                        $maxRestTimestamp = max($maxRestTimestamp, $localAthleteAvailableAt[$aId]->timestamp);
                    }
                }

                return [$maxRestTimestamp, $candidate->match_sequence];
            })->values();

            $candidate = $sortedEligibles->first(fn (TournamentMatch $candidate): bool => $this->athleteIds($candidate)->every(
                fn (string $athleteId): bool => ! isset($localAthleteAvailableAt[$athleteId])
                    || $item['slot']['start']->greaterThanOrEqualTo($localAthleteAvailableAt[$athleteId]),
            ));

            if (! $candidate) {
                return null;
            }

            $assignments->push([
                'match' => $candidate,
                'slot' => $item['slot'],
                'slot_index' => $item['slot_index'],
            ]);

            // Track athlete rest within this category block for subsequent matches (e.g. preliminary -> final)
            if ($rest > 0) {
                foreach ($this->athleteIds($candidate) as $athleteId) {
                    $localAthleteAvailableAt[$athleteId] = $item['slot']['end']->addMinutes($rest);
                }
            }

            $remainingMatches = $remainingMatches
                ->reject(fn (TournamentMatch $remainingMatch): bool => $remainingMatch->is($candidate))
                ->values();
        }

        return $remainingMatches->isEmpty() ? $assignments : null;
    }

    /**
     * Bulk update matches using batched CASE statements to prevent N+1 write queries.
     *
     * @param  array<string, array{event_court_id: string, rundown_id: string, scheduled_start_at: string, scheduled_end_at: string}>  $updates
     */
    private function bulkUpdateScheduleMatches(array $updates): void
    {
        if (empty($updates)) {
            return;
        }

        $now = now()->toDateTimeString();
        $isPgsql = DB::connection()->getDriverName() === 'pgsql';
        $uuidCast = $isPgsql ? '::uuid' : '';
        $timestampCast = $isPgsql ? '::timestamp' : '';

        foreach (array_chunk($updates, 500, true) as $chunk) {
            $ids = array_keys($chunk);
            $casesCourt = [];
            $paramsCourt = [];
            $casesRundown = [];
            $paramsRundown = [];
            $casesStart = [];
            $paramsStart = [];
            $casesEnd = [];
            $paramsEnd = [];

            foreach ($chunk as $id => $data) {
                $casesCourt[] = 'WHEN id = ? THEN ?';
                $paramsCourt[] = $id;
                $paramsCourt[] = $data['event_court_id'];

                $casesRundown[] = 'WHEN id = ? THEN ?';
                $paramsRundown[] = $id;
                $paramsRundown[] = $data['rundown_id'];

                $casesStart[] = 'WHEN id = ? THEN ?';
                $paramsStart[] = $id;
                $paramsStart[] = $data['scheduled_start_at'];

                $casesEnd[] = 'WHEN id = ? THEN ?';
                $paramsEnd[] = $id;
                $paramsEnd[] = $data['scheduled_end_at'];
            }

            $inPlaceholders = implode(',', array_fill(0, count($ids), '?'));
            $params = array_merge($paramsCourt, $paramsRundown, $paramsStart, $paramsEnd, [$now], $ids);

            $sql = 'UPDATE tournament_matches SET '
                .'event_court_id = (CASE '.implode(' ', $casesCourt)." END){$uuidCast}, "
                .'rundown_id = (CASE '.implode(' ', $casesRundown)." END){$uuidCast}, "
                .'scheduled_start_at = (CASE '.implode(' ', $casesStart)." END){$timestampCast}, "
                .'scheduled_end_at = (CASE '.implode(' ', $casesEnd)." END){$timestampCast}, "
                .'updated_at = ? '
                ."WHERE id IN ({$inPlaceholders})";

            DB::update($sql, $params);
        }
    }

    /** @param Collection<int, TournamentMatch> $matches */
    private function resequenceEmbuMatches(Collection $matches): void
    {
        $temporarySequenceUpdates = [];
        $sequenceUpdates = [];
        $matches->groupBy('event_match_category_id')->each(function (Collection $categoryMatches) use (&$temporarySequenceUpdates, &$sequenceUpdates): void {
            $orderedMatches = $categoryMatches->sortBy(fn (TournamentMatch $match): array => [
                $match->scheduled_start_at ? 0 : 1,
                $match->scheduled_start_at?->timestamp ?? PHP_INT_MAX,
                $match->pool ?? '',
                $match->match_sequence,
            ])->values();
            $temporaryOffset = ((int) $categoryMatches->max('match_sequence')) + $categoryMatches->count() + 1;

            $orderedMatches->each(function (TournamentMatch $match, int $index) use (&$sequenceUpdates): void {
                $newSequence = $index + 1;
                $match->match_sequence = $newSequence;
                $sequenceUpdates[$match->id] = $newSequence;
            });

            $categoryMatches->values()->each(function (TournamentMatch $match, int $index) use (&$temporarySequenceUpdates, $temporaryOffset): void {
                $temporarySequenceUpdates[$match->id] = $temporaryOffset + $index;
            });
        });

        if (empty($sequenceUpdates)) {
            return;
        }

        $this->bulkUpdateMatchSequences($temporarySequenceUpdates);
        $this->bulkUpdateMatchSequences($sequenceUpdates);
    }

    /** @param array<string, int> $sequenceUpdates */
    private function bulkUpdateMatchSequences(array $sequenceUpdates): void
    {
        if (empty($sequenceUpdates)) {
            return;
        }

        $now = now()->toDateTimeString();
        $isPgsql = DB::connection()->getDriverName() === 'pgsql';
        $intCast = $isPgsql ? '::integer' : '';

        foreach (array_chunk($sequenceUpdates, 500, true) as $chunk) {
            $ids = array_keys($chunk);
            $casesSequence = [];
            $params = [];

            foreach ($chunk as $id => $seq) {
                $casesSequence[] = 'WHEN id = ? THEN ?';
                $params[] = $id;
                $params[] = $seq;
            }

            $inPlaceholders = implode(',', array_fill(0, count($ids), '?'));
            $params = array_merge($params, [$now], $ids);

            $sql = 'UPDATE tournament_matches SET '
                .'match_sequence = (CASE '.implode(' ', $casesSequence)." END){$intCast}, "
                .'updated_at = ? '
                ."WHERE id IN ({$inPlaceholders})";

            DB::update($sql, $params);
        }
    }

    /** @return Collection<int, string> */
    private function athleteIds(TournamentMatch $match): Collection
    {
        if (! empty($match->metadata['placeholder'])) {
            return collect();
        }

        return collect($match->metadata['athlete_ids'] ?? [])
            ->filter(fn (mixed $athleteId): bool => is_string($athleteId) && $athleteId !== '')
            ->unique()
            ->values();
    }
}
