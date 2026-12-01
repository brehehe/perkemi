<?php

namespace App\Services\Tournament;

use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class FestivalDrawingService
{
    /**
     * Calculate optimal pool sizes for a given number of participants.
     *
     * Principles:
     * - Target pool capacity (default 4).
     * - Minimum pool capacity is 2 (unless total participants is 1).
     * - Disallow leaving a single participant stranded in a pool of 1 if total >= 2.
     * - By default, balances remaining participants (e.g. 9 -> [3, 3, 3], 6 -> [3, 3], 5 -> [3, 2], 10 -> [4, 3, 3]).
     *
     * @return list<int>
     */
    public function calculatePoolSizes(int $totalParticipants, int $targetCapacity = 4, bool $preferEqualDistribution = true): array
    {
        if ($totalParticipants <= 0) {
            return [];
        }

        $targetCapacity = max(2, $targetCapacity);

        if ($totalParticipants <= $targetCapacity) {
            return [$totalParticipants];
        }

        $poolCount = (int) ceil($totalParticipants / $targetCapacity);

        if ($preferEqualDistribution) {
            $baseSize = (int) floor($totalParticipants / $poolCount);
            $remainder = $totalParticipants % $poolCount;

            $sizes = [];
            for ($i = 0; $i < $poolCount; $i++) {
                $sizes[] = $i < $remainder ? $baseSize + 1 : $baseSize;
            }

            return $sizes;
        }

        // Greedy strategy: fill pools to target capacity, but avoid a trailing pool of 1
        $sizes = [];
        $remaining = $totalParticipants;

        while ($remaining > 0) {
            if ($remaining === $targetCapacity + 1) {
                // e.g. 5 remaining with target 4 -> split into [3, 2] instead of [4, 1]
                $half = (int) ceil($remaining / 2);
                $sizes[] = $half;
                $sizes[] = $remaining - $half;
                break;
            }

            $currentSize = min($targetCapacity, $remaining);
            $sizes[] = $currentSize;
            $remaining -= $currentSize;
        }

        return $sizes;
    }

    /**
     * Generate pool names (Pool A, Pool B, etc.).
     *
     * @return list<string>
     */
    public function getPoolNames(int $count): array
    {
        $names = [];
        for ($i = 0; $i < $count; $i++) {
            if ($i < 26) {
                $names[] = 'Pool '.chr(65 + $i);
            } else {
                $prefix = chr(65 + intdiv($i, 26) - 1);
                $suffix = chr(65 + ($i % 26));
                $names[] = 'Pool '.$prefix.$suffix;
            }
        }

        return $names;
    }

    /**
     * Distribute participants into pools using contingent dispersion.
     * Participants from the same contingent are spread across different pools as much as possible.
     *
     * @param  Collection<int, array<string, mixed>>|array<int, array<string, mixed>>  $participants
     * @param  list<int>  $poolSizes
     * @return array<string, list<array<string, mixed>>>
     */
    public function distributeParticipants(Collection|array $participants, array $poolSizes): array
    {
        $participants = $participants instanceof Collection ? $participants : collect($participants);
        $poolNames = $this->getPoolNames(count($poolSizes));

        /** @var array<string, list<array<string, mixed>>> $pools */
        $pools = [];
        /** @var array<string, int> $capacities */
        $capacities = [];

        foreach ($poolNames as $idx => $name) {
            $pools[$name] = [];
            $capacities[$name] = $poolSizes[$idx] ?? 4;
        }

        if ($participants->isEmpty()) {
            return $pools;
        }

        // Group by contingent, sort contingents with highest participant count first
        $contingentGroups = $participants->groupBy('contingent_id')
            ->sortByDesc(fn (Collection $group) => $group->count());

        foreach ($contingentGroups as $group) {
            // For each participant in this contingent, pick the pool with:
            // 1. Available remaining capacity > 0
            // 2. Minimum number of participants from this contingent already assigned
            // 3. Lowest current pool occupancy (tie-breaker)
            foreach ($group as $participant) {
                $contingentId = $participant['contingent_id'] ?? null;

                $bestPool = null;
                $lowestContingentCount = PHP_INT_MAX;
                $lowestOccupancy = PHP_INT_MAX;

                foreach ($poolNames as $poolName) {
                    $currentOccupancy = count($pools[$poolName]);
                    if ($currentOccupancy >= $capacities[$poolName]) {
                        continue;
                    }

                    $sameContingentCount = collect($pools[$poolName])
                        ->where('contingent_id', $contingentId)
                        ->count();

                    if ($sameContingentCount < $lowestContingentCount ||
                        ($sameContingentCount === $lowestContingentCount && $currentOccupancy < $lowestOccupancy)) {
                        $bestPool = $poolName;
                        $lowestContingentCount = $sameContingentCount;
                        $lowestOccupancy = $currentOccupancy;
                    }
                }

                if ($bestPool !== null) {
                    $pools[$bestPool][] = $participant;
                } else {
                    // Fallback to any pool with space
                    foreach ($poolNames as $poolName) {
                        if (count($pools[$poolName]) < $capacities[$poolName]) {
                            $pools[$poolName][] = $participant;
                            break;
                        }
                    }
                }
            }
        }

        return $pools;
    }

    /**
     * Generate festival tournament match nodes for a drawing.
     *
     * @param  Collection<int, array<string, mixed>>  $participants
     * @return array{pool_count: int, pools: list<string>, matches_count: int}
     */
    public function generateFestivalNodes(
        Event $event,
        EventMatchCategory $category,
        TournamentDrawing $drawing,
        Collection $participants,
        int &$matchSequence
    ): array {
        $poolCapacity = $category->getEffectivePoolCapacity();
        $poolSizes = $this->calculatePoolSizes($participants->count(), $poolCapacity);
        $distributed = $this->distributeParticipants($participants, $poolSizes);

        $matchesCreated = 0;

        foreach ($distributed as $poolName => $poolParticipants) {
            if ($category->type === 'embu') {
                $matchesCreated += $this->createFestivalEmbuMatches(
                    $event,
                    $category,
                    $drawing,
                    $poolName,
                    $poolParticipants,
                    $matchSequence
                );
            } else {
                $matchesCreated += $this->createFestivalRandoriMatches(
                    $event,
                    $category,
                    $drawing,
                    $poolName,
                    $poolParticipants,
                    $matchSequence
                );
            }
        }

        return [
            'pool_count' => count($poolSizes),
            'pools' => array_keys($distributed),
            'matches_count' => $matchesCreated,
        ];
    }

    /**
     * Create Embu match nodes for a festival pool.
     *
     * @param  list<array<string, mixed>>  $participants
     */
    private function createFestivalEmbuMatches(
        Event $event,
        EventMatchCategory $category,
        TournamentDrawing $drawing,
        string $poolName,
        array $participants,
        int &$matchSequence
    ): int {
        $count = count($participants);
        $records = [];
        $now = now();
        $isDirectAwarding = $event->isDirectCourtAwarding();
        $compositionCount = $category->getEffectiveEmbuCompositionCount();

        foreach ($participants as $pos => $participant) {
            $records[] = [
                'id' => (string) Str::uuid(),
                'tournament_drawing_id' => $drawing->id,
                'event_id' => $event->id,
                'event_match_category_id' => $category->id,
                'phase' => 'pool_stage',
                'round_label' => "{$poolName} - Giliran ".($pos + 1),
                'pool' => $poolName,
                'match_sequence' => $matchSequence++,
                'bracket_position' => $pos + 1,
                'participant_entry_id' => $participant['entry_id'] ?? null,
                'participant_label' => $participant['label'] ?? 'Peserta',
                'status' => 'pending',
                'call_status' => 'waiting',
                'is_bye' => false,
                'metadata' => json_encode([
                    'pool' => $poolName,
                    'pool_size' => $count,
                    'direct_court_awarding' => $isDirectAwarding,
                    'embu_composition_count' => $compositionCount,
                    'participant' => $participant,
                    'athlete_ids' => $participant['athlete_ids'] ?? [],
                ]),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if (! empty($records)) {
            TournamentMatch::insert($records);
        }

        return $count;
    }

    /**
     * Create Randori mini-bracket matches for a festival pool.
     *
     * - Pool of 4: Semifinal 1 (P1 vs P4), Semifinal 2 (P2 vs P3), Final (W1 vs W2).
     * - Pool of 3: Semifinal (P2 vs P3), Final (P1 vs W_Semi).
     * - Pool of 2: Final (P1 vs P2).
     * - Pool of 1: Apresiasi (P1).
     *
     * @param  list<array<string, mixed>>  $participants
     */
    private function createFestivalRandoriMatches(
        Event $event,
        EventMatchCategory $category,
        TournamentDrawing $drawing,
        string $poolName,
        array $participants,
        int &$matchSequence
    ): int {
        $count = count($participants);

        if ($count <= 0) {
            return 0;
        }

        if ($count === 1) {
            $p1 = $participants[0];
            TournamentMatch::create([
                'tournament_drawing_id' => $drawing->id,
                'event_id' => $event->id,
                'event_match_category_id' => $category->id,
                'phase' => 'final',
                'round_label' => "{$poolName} - Apresiasi",
                'pool' => $poolName,
                'match_sequence' => $matchSequence++,
                'bracket_position' => 1,
                'red_entry_id' => $p1['entry_id'] ?? null,
                'red_label' => $p1['label'] ?? 'Peserta',
                'blue_label' => 'Apresiasi',
                'is_bye' => true,
                'status' => 'completed',
                'call_status' => 'completed',
                'metadata' => [
                    'pool' => $poolName,
                    'pool_size' => 1,
                    'athlete_ids' => $p1['athlete_ids'] ?? [],
                    'direct_court_awarding' => $event->isDirectCourtAwarding(),
                ],
            ]);

            return 1;
        }

        if ($count === 2) {
            $p1 = $participants[0];
            $p2 = $participants[1];

            TournamentMatch::create([
                'tournament_drawing_id' => $drawing->id,
                'event_id' => $event->id,
                'event_match_category_id' => $category->id,
                'phase' => 'final',
                'round_label' => "{$poolName} - Final",
                'pool' => $poolName,
                'match_sequence' => $matchSequence++,
                'bracket_position' => 1,
                'red_entry_id' => $p1['entry_id'] ?? null,
                'blue_entry_id' => $p2['entry_id'] ?? null,
                'red_label' => $p1['label'] ?? 'Peserta 1',
                'blue_label' => $p2['label'] ?? 'Peserta 2',
                'is_bye' => false,
                'status' => 'pending',
                'call_status' => 'waiting',
                'metadata' => [
                    'pool' => $poolName,
                    'pool_size' => 2,
                    'red' => $p1,
                    'blue' => $p2,
                    'athlete_ids' => array_merge($p1['athlete_ids'] ?? [], $p2['athlete_ids'] ?? []),
                    'direct_court_awarding' => $event->isDirectCourtAwarding(),
                ],
            ]);

            return 1;
        }

        if ($count === 3) {
            $p1 = $participants[0]; // Seed 1 gets bye to final
            $p2 = $participants[1];
            $p3 = $participants[2];

            // 1. Final match first to get its ID for next_match_id
            $finalMatch = TournamentMatch::create([
                'tournament_drawing_id' => $drawing->id,
                'event_id' => $event->id,
                'event_match_category_id' => $category->id,
                'phase' => 'final',
                'round_label' => "{$poolName} - Final",
                'pool' => $poolName,
                'match_sequence' => $matchSequence + 1,
                'bracket_position' => 1,
                'red_entry_id' => $p1['entry_id'] ?? null,
                'red_label' => $p1['label'] ?? 'Peserta 1',
                'blue_label' => "Pemenang Semifinal {$poolName}",
                'is_bye' => false,
                'status' => 'pending',
                'call_status' => 'waiting',
                'metadata' => [
                    'pool' => $poolName,
                    'pool_size' => 3,
                    'placeholder' => true,
                    'red' => $p1,
                    'athlete_ids' => array_merge($p1['athlete_ids'] ?? [], $p2['athlete_ids'] ?? [], $p3['athlete_ids'] ?? []),
                    'direct_court_awarding' => $event->isDirectCourtAwarding(),
                ],
            ]);

            // 2. Semifinal match (P2 vs P3)
            TournamentMatch::create([
                'tournament_drawing_id' => $drawing->id,
                'event_id' => $event->id,
                'event_match_category_id' => $category->id,
                'next_match_id' => $finalMatch->id,
                'phase' => 'semifinal',
                'round_label' => "{$poolName} - Semifinal",
                'pool' => $poolName,
                'match_sequence' => $matchSequence,
                'bracket_position' => 1,
                'red_entry_id' => $p2['entry_id'] ?? null,
                'blue_entry_id' => $p3['entry_id'] ?? null,
                'red_label' => $p2['label'] ?? 'Peserta 2',
                'blue_label' => $p3['label'] ?? 'Peserta 3',
                'is_bye' => false,
                'status' => 'pending',
                'call_status' => 'waiting',
                'metadata' => [
                    'pool' => $poolName,
                    'pool_size' => 3,
                    'red' => $p2,
                    'blue' => $p3,
                    'athlete_ids' => array_merge($p2['athlete_ids'] ?? [], $p3['athlete_ids'] ?? []),
                    'direct_court_awarding' => $event->isDirectCourtAwarding(),
                ],
            ]);

            $matchSequence += 2;

            return 2;
        }

        // Pool of 4
        $p1 = $participants[0];
        $p2 = $participants[1];
        $p3 = $participants[2];
        $p4 = $participants[3];

        // 1. Create Final Match node
        $finalMatch = TournamentMatch::create([
            'tournament_drawing_id' => $drawing->id,
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'phase' => 'final',
            'round_label' => "{$poolName} - Final",
            'pool' => $poolName,
            'match_sequence' => $matchSequence + 2,
            'bracket_position' => 1,
            'red_label' => "Pemenang Semifinal 1 {$poolName}",
            'blue_label' => "Pemenang Semifinal 2 {$poolName}",
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => [
                'pool' => $poolName,
                'pool_size' => 4,
                'placeholder' => true,
                'athlete_ids' => array_merge(
                    $p1['athlete_ids'] ?? [],
                    $p2['athlete_ids'] ?? [],
                    $p3['athlete_ids'] ?? [],
                    $p4['athlete_ids'] ?? []
                ),
                'direct_court_awarding' => $event->isDirectCourtAwarding(),
            ],
        ]);

        // 2. Semifinal 1 (P1 vs P4)
        TournamentMatch::create([
            'tournament_drawing_id' => $drawing->id,
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'next_match_id' => $finalMatch->id,
            'phase' => 'semifinal',
            'round_label' => "{$poolName} - Semifinal 1",
            'pool' => $poolName,
            'match_sequence' => $matchSequence,
            'bracket_position' => 1,
            'red_entry_id' => $p1['entry_id'] ?? null,
            'blue_entry_id' => $p4['entry_id'] ?? null,
            'red_label' => $p1['label'] ?? 'Peserta 1',
            'blue_label' => $p4['label'] ?? 'Peserta 4',
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => [
                'pool' => $poolName,
                'pool_size' => 4,
                'red' => $p1,
                'blue' => $p4,
                'athlete_ids' => array_merge($p1['athlete_ids'] ?? [], $p4['athlete_ids'] ?? []),
                'direct_court_awarding' => $event->isDirectCourtAwarding(),
            ],
        ]);

        // 3. Semifinal 2 (P2 vs P3)
        TournamentMatch::create([
            'tournament_drawing_id' => $drawing->id,
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'next_match_id' => $finalMatch->id,
            'phase' => 'semifinal',
            'round_label' => "{$poolName} - Semifinal 2",
            'pool' => $poolName,
            'match_sequence' => $matchSequence + 1,
            'bracket_position' => 2,
            'red_entry_id' => $p2['entry_id'] ?? null,
            'blue_entry_id' => $p3['entry_id'] ?? null,
            'red_label' => $p2['label'] ?? 'Peserta 2',
            'blue_label' => $p3['label'] ?? 'Peserta 3',
            'is_bye' => false,
            'status' => 'pending',
            'call_status' => 'waiting',
            'metadata' => [
                'pool' => $poolName,
                'pool_size' => 4,
                'red' => $p2,
                'blue' => $p3,
                'athlete_ids' => array_merge($p2['athlete_ids'] ?? [], $p3['athlete_ids'] ?? []),
                'direct_court_awarding' => $event->isDirectCourtAwarding(),
            ],
        ]);

        $matchSequence += 3;

        return 3;
    }
}
