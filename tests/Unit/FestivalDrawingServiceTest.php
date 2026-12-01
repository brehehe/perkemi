<?php

use App\Services\Tournament\FestivalDrawingService;

test('calculatePoolSizes handles all standard and edge cases correctly', function () {
    $service = new FestivalDrawingService;

    // Edge cases
    expect($service->calculatePoolSizes(0))->toBe([])
        ->and($service->calculatePoolSizes(1))->toBe([1])
        ->and($service->calculatePoolSizes(2))->toBe([2])
        ->and($service->calculatePoolSizes(3))->toBe([3])
        ->and($service->calculatePoolSizes(4))->toBe([4]);

    // Balanced distribution cases (default)
    expect($service->calculatePoolSizes(5))->toBe([3, 2])
        ->and($service->calculatePoolSizes(6))->toBe([3, 3])
        ->and($service->calculatePoolSizes(7))->toBe([4, 3])
        ->and($service->calculatePoolSizes(8))->toBe([4, 4])
        ->and($service->calculatePoolSizes(9))->toBe([3, 3, 3])
        ->and($service->calculatePoolSizes(10))->toBe([4, 3, 3])
        ->and($service->calculatePoolSizes(11))->toBe([4, 4, 3])
        ->and($service->calculatePoolSizes(12))->toBe([4, 4, 4])
        ->and($service->calculatePoolSizes(13))->toBe([4, 3, 3, 3])
        ->and($service->calculatePoolSizes(14))->toBe([4, 4, 3, 3])
        ->and($service->calculatePoolSizes(15))->toBe([4, 4, 4, 3])
        ->and($service->calculatePoolSizes(16))->toBe([4, 4, 4, 4]);

    // Greedy distribution cases (when preferEqualDistribution is false)
    expect($service->calculatePoolSizes(10, 4, false))->toBe([4, 4, 2])
        ->and($service->calculatePoolSizes(5, 4, false))->toBe([3, 2])
        ->and($service->calculatePoolSizes(9, 4, false))->toBe([4, 3, 2]);
});

test('getPoolNames generates human readable labels', function () {
    $service = new FestivalDrawingService;

    $threePools = $service->getPoolNames(3);
    expect($threePools)->toBe(['Pool A', 'Pool B', 'Pool C']);

    $twentySevenPools = $service->getPoolNames(27);
    expect($twentySevenPools[0])->toBe('Pool A')
        ->and($twentySevenPools[25])->toBe('Pool Z')
        ->and($twentySevenPools[26])->toBe('Pool AA');
});

test('distributeParticipants disperses same-contingent participants evenly across pools', function () {
    $service = new FestivalDrawingService;

    // 10 participants: Contingent 1 has 4 athletes, Contingent 2 has 3, Contingent 3 has 2, Contingent 4 has 1
    $participants = collect([
        ['id' => 'p1', 'contingent_id' => 'c1', 'label' => 'Kenshi C1-1'],
        ['id' => 'p2', 'contingent_id' => 'c1', 'label' => 'Kenshi C1-2'],
        ['id' => 'p3', 'contingent_id' => 'c1', 'label' => 'Kenshi C1-3'],
        ['id' => 'p4', 'contingent_id' => 'c1', 'label' => 'Kenshi C1-4'],
        ['id' => 'p5', 'contingent_id' => 'c2', 'label' => 'Kenshi C2-1'],
        ['id' => 'p6', 'contingent_id' => 'c2', 'label' => 'Kenshi C2-2'],
        ['id' => 'p7', 'contingent_id' => 'c2', 'label' => 'Kenshi C2-3'],
        ['id' => 'p8', 'contingent_id' => 'c3', 'label' => 'Kenshi C3-1'],
        ['id' => 'p9', 'contingent_id' => 'c3', 'label' => 'Kenshi C3-2'],
        ['id' => 'p10', 'contingent_id' => 'c4', 'label' => 'Kenshi C4-1'],
    ]);

    $poolSizes = [4, 3, 3];
    $distributed = $service->distributeParticipants($participants, $poolSizes);

    expect(count($distributed))->toBe(3)
        ->and(array_keys($distributed))->toBe(['Pool A', 'Pool B', 'Pool C'])
        ->and(count($distributed['Pool A']))->toBe(4)
        ->and(count($distributed['Pool B']))->toBe(3)
        ->and(count($distributed['Pool C']))->toBe(3);

    // Check contingent dispersion: C1 has 4 athletes across 3 pools -> max in any single pool should be ceil(4/3) = 2
    $c1Counts = collect($distributed)->map(
        fn (array $pool) => collect($pool)->where('contingent_id', 'c1')->count()
    );

    expect($c1Counts->max())->toBeLessThanOrEqual(2)
        ->and($c1Counts->sum())->toBe(4);
});
