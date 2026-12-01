<?php

use App\Models\Athlete;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\Contingent;
use App\Models\Event;
use App\Models\EventCourt;
use App\Models\EventMatchCategory;
use App\Models\Rundown;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use App\Models\User;
use App\Services\TournamentDrawingGenerator;
use App\Services\TournamentScheduleGenerator;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

test('embu schedule fills consecutive slots by reordering available participants without athlete conflicts', function () {
    $event = Event::query()->create([
        'name' => 'Event Jadwal Embu Rapat',
        'slug' => 'event-jadwal-embu-rapat',
        'venue' => 'GOR Kempo',
        'city' => 'Surabaya',
        'start_date' => '2026-11-07',
        'end_date' => '2026-11-08',
        'match_duration_minutes' => 10,
        'minimum_rest_minutes' => 10,
        'status' => 'open_registration',
        'is_active' => true,
    ]);
    $courts = collect([1, 2])->map(fn (int $number) => EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => "Court {$number}",
        'order' => $number,
        'is_active' => true,
    ]));
    $session = Rundown::query()->create([
        'event_id' => $event->id,
        'date' => '2026-11-07 08:00:00',
        'end_time' => '2026-11-07 10:00:00',
        'name' => 'Sesi Pagi',
        'type' => 'Pertandingan',
        'is_match_session' => true,
        'order' => 1,
    ]);
    $categories = collect([1, 2])->map(fn (int $number) => EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => "Embu Nomor {$number}",
        'type' => 'embu',
        'gender' => 'male',
        'capacity' => 8,
        'max_athletes_per_team' => 1,
        'order' => $number,
        'is_active' => true,
    ]));
    $athleteIds = collect(range(1, 4))->map(fn (): string => (string) Str::uuid());
    $uniqueSecondaryAthleteId = (string) Str::uuid();
    $categoryAthletes = [
        $categories[0]->id => [$athleteIds[3], $athleteIds[2], $athleteIds[1], $athleteIds[0]],
        $categories[1]->id => [$uniqueSecondaryAthleteId, $athleteIds[0], $athleteIds[2], $athleteIds[1]],
    ];

    foreach ($categories as $category) {
        $drawing = TournamentDrawing::query()->create([
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'status' => 'generated',
            'bracket_type' => 'embu_direct_final',
            'participant_count' => 4,
            'contingent_count' => 4,
            'generated_at' => now(),
        ]);

        foreach ($categoryAthletes[$category->id] as $index => $athleteId) {
            TournamentMatch::query()->create([
                'tournament_drawing_id' => $drawing->id,
                'event_id' => $event->id,
                'event_match_category_id' => $category->id,
                'phase' => 'preliminary',
                'round_label' => 'Babak Penyisihan',
                'pool' => 'A',
                'match_sequence' => $index + 1,
                'bracket_position' => $index + 1,
                'participant_label' => "Atlet {$index}",
                'status' => 'pending',
                'is_bye' => false,
                'metadata' => ['athlete_ids' => [$athleteId]],
            ]);
        }
    }

    app(TournamentScheduleGenerator::class)->schedule($event);

    foreach ($categories as $category) {
        $categoryMatches = TournamentMatch::query()
            ->where('event_match_category_id', $category->id)
            ->orderBy('scheduled_start_at')
            ->get();
        $starts = $categoryMatches
            ->map(fn (TournamentMatch $match): CarbonImmutable => CarbonImmutable::instance($match->scheduled_start_at));

        expect($categoryMatches->pluck('event_court_id')->unique())->toHaveCount(1)
            ->and($categoryMatches->pluck('match_sequence')->all())->toBe([1, 2, 3, 4])
            ->and($starts->sliding(2)->every(
                fn (Collection $pair): bool => $pair->first()->diffInMinutes($pair->last()) === 10.0,
            ))->toBeTrue();
    }

    expect(TournamentMatch::query()
        ->whereBelongsTo($event)
        ->pluck('event_court_id')
        ->unique())->toHaveCount($courts->count());

    $scheduledMatches = TournamentMatch::query()
        ->whereBelongsTo($event)
        ->orderBy('scheduled_start_at')
        ->get();

    foreach ($athleteIds->take(3) as $athleteId) {
        $athleteMatches = $scheduledMatches
            ->filter(fn (TournamentMatch $match): bool => in_array($athleteId, $match->metadata['athlete_ids'], true))
            ->values();

        expect($athleteMatches)->toHaveCount(2)
            ->and($athleteMatches->last()->scheduled_start_at->greaterThanOrEqualTo(
                $athleteMatches->first()->scheduled_end_at->addMinutes(10),
            ))->toBeTrue();
    }
});

test('independent embu category fills the second court at session start while shared athletes wait', function () {
    $event = Event::query()->create([
        'name' => 'Event Jadwal Court Serentak',
        'slug' => 'event-jadwal-court-serentak',
        'venue' => 'GOR Kempo',
        'city' => 'Surabaya',
        'start_date' => '2026-11-07',
        'end_date' => '2026-11-07',
        'match_duration_minutes' => 10,
        'minimum_rest_minutes' => 10,
        'status' => 'open_registration',
        'is_active' => true,
    ]);
    $courts = collect([1, 2])->map(fn (int $number) => EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => "Court {$number}",
        'order' => $number,
        'is_active' => true,
    ]));
    Rundown::query()->create([
        'event_id' => $event->id,
        'date' => '2026-11-07 08:00:00',
        'end_time' => '2026-11-07 10:00:00',
        'name' => 'Sesi Pagi',
        'type' => 'Pertandingan',
        'is_match_session' => true,
        'order' => 1,
    ]);
    $sharedAthlete = (string) Str::uuid();
    $firstCategoryAthletes = collect(range(1, 10))
        ->map(fn (int $index): string => $index === 1 ? $sharedAthlete : (string) Str::uuid())
        ->all();
    $sharedCategoryAthletes = [$sharedAthlete, (string) Str::uuid()];
    $independentAthletes = collect(range(1, 4))->map(fn (): string => (string) Str::uuid())->all();
    $categoryAthletes = [$firstCategoryAthletes, $sharedCategoryAthletes, $independentAthletes];
    $categories = collect($categoryAthletes)->map(function (array $athleteIds, int $index) use ($event): EventMatchCategory {
        $category = EventMatchCategory::query()->create([
            'event_id' => $event->id,
            'name' => 'Embu Serentak '.($index + 1),
            'type' => 'embu',
            'gender' => 'male',
            'capacity' => 8,
            'order' => $index + 1,
            'is_active' => true,
        ]);
        $drawing = TournamentDrawing::query()->create([
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'status' => 'generated',
            'bracket_type' => 'embu_direct_final',
            'participant_count' => 2,
            'contingent_count' => 2,
            'generated_at' => now(),
        ]);

        foreach ($athleteIds as $athleteIndex => $athleteId) {
            TournamentMatch::query()->create([
                'tournament_drawing_id' => $drawing->id,
                'event_id' => $event->id,
                'event_match_category_id' => $category->id,
                'phase' => 'preliminary',
                'round_label' => 'Babak Penyisihan',
                'match_sequence' => $athleteIndex + 1,
                'bracket_position' => $athleteIndex + 1,
                'participant_label' => 'Tim '.($athleteIndex + 1),
                'status' => 'pending',
                'is_bye' => false,
                'metadata' => ['athlete_ids' => [$athleteId]],
            ]);
        }

        return $category;
    });

    app(TournamentScheduleGenerator::class)->schedule($event);

    $courtStartTimes = TournamentMatch::query()
        ->whereBelongsTo($event)
        ->orderBy('scheduled_start_at')
        ->get()
        ->groupBy('event_court_id')
        ->map(fn (Collection $courtMatches): string => $courtMatches->first()->scheduled_start_at->format('H:i'));
    $sharedCategoryStart = TournamentMatch::query()
        ->where('event_match_category_id', $categories[1]->id)
        ->min('scheduled_start_at');
    $independentCategoryStart = TournamentMatch::query()
        ->where('event_match_category_id', $categories[2]->id)
        ->min('scheduled_start_at');
    $scheduledSlots = TournamentMatch::query()
        ->whereBelongsTo($event)
        ->whereNotNull('scheduled_start_at')
        ->get()
        ->map(fn (TournamentMatch $match): string => $match->event_court_id.'|'.$match->scheduled_start_at->toDateTimeString());

    expect($courtStartTimes->keys()->sort()->values()->all())->toBe($courts->pluck('id')->sort()->values()->all())
        ->and($courtStartTimes->values()->unique()->all())->toBe(['08:00'])
        ->and(CarbonImmutable::parse($sharedCategoryStart)->format('H:i'))->toBe('08:40')
        ->and(CarbonImmutable::parse($independentCategoryStart)->format('H:i'))->toBe('08:00')
        ->and($scheduledSlots)->toHaveCount(16)
        ->and($scheduledSlots->unique())->toHaveCount(16);
});

test('independent pool blocks leave a match unscheduled when its athlete is busy on the other court', function () {
    $event = Event::query()->create([
        'name' => 'Event Jadwal Satu Slot',
        'slug' => 'event-jadwal-satu-slot',
        'venue' => 'GOR Kempo',
        'city' => 'Surabaya',
        'start_date' => '2026-11-07',
        'end_date' => '2026-11-07',
        'match_duration_minutes' => 10,
        'minimum_rest_minutes' => 10,
        'status' => 'open_registration',
        'is_active' => true,
    ]);
    foreach ([1, 2] as $number) {
        EventCourt::query()->create([
            'event_id' => $event->id,
            'name' => "Court {$number}",
            'order' => $number,
            'is_active' => true,
        ]);
    }
    Rundown::query()->create([
        'event_id' => $event->id,
        'date' => '2026-11-07 08:00:00',
        'end_time' => '2026-11-07 08:10:00',
        'name' => 'Sesi Pagi',
        'type' => 'Pertandingan',
        'is_match_session' => true,
        'order' => 1,
    ]);
    $category = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => 'Embu Multi Pool',
        'type' => 'embu',
        'gender' => 'male',
        'capacity' => 8,
        'order' => 1,
        'is_active' => true,
    ]);
    $drawing = TournamentDrawing::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'status' => 'generated',
        'bracket_type' => 'embu_direct_final',
        'participant_count' => 3,
        'contingent_count' => 3,
        'generated_at' => now(),
    ]);
    $sharedAthlete = (string) Str::uuid();
    foreach (['A' => $sharedAthlete, 'B' => $sharedAthlete, 'C' => (string) Str::uuid()] as $pool => $athleteId) {
        TournamentMatch::query()->create([
            'tournament_drawing_id' => $drawing->id,
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'phase' => 'preliminary',
            'pool' => $pool,
            'round_label' => 'Babak Penyisihan',
            'match_sequence' => ord($pool) - ord('A') + 1,
            'bracket_position' => ord($pool) - ord('A') + 1,
            'participant_label' => "Tim {$pool}",
            'status' => 'pending',
            'is_bye' => false,
            'metadata' => ['athlete_ids' => [$athleteId]],
        ]);
    }

    app(TournamentScheduleGenerator::class)->schedule($event);

    $scheduled = $category->tournamentMatches()->whereNotNull('scheduled_start_at')->get();

    expect($scheduled->whereIn('pool', ['A', 'B']))->toHaveCount(1)
        ->and($scheduled->where('pool', 'C'))->toHaveCount(1)
        ->and($scheduled->pluck('event_court_id')->unique())->toHaveCount(2);
});

test('all standard preliminaries precede all finals with the event rest interval after regeneration', function () {
    $event = Event::query()->create([
        'name' => 'Event Jadwal Semua Nomor Rapat',
        'slug' => 'event-jadwal-semua-nomor-rapat',
        'venue' => 'GOR Kempo',
        'city' => 'Surabaya',
        'start_date' => '2026-11-07',
        'end_date' => '2026-11-08',
        'match_duration_minutes' => 10,
        'minimum_rest_minutes' => 10,
        'status' => 'open_registration',
        'is_active' => true,
    ]);
    $court = EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => 'Court 1',
        'order' => 1,
        'is_active' => true,
    ]);
    Rundown::query()->create([
        'event_id' => $event->id,
        'date' => '2026-11-07 08:00:00',
        'end_time' => '2026-11-07 10:00:00',
        'name' => 'Sesi Pagi',
        'type' => 'Pertandingan',
        'is_match_session' => true,
        'order' => 1,
    ]);
    $embuCategory = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => 'Embu Berpasangan Putra',
        'type' => 'embu',
        'gender' => 'male',
        'capacity' => 8,
        'order' => 1,
        'is_active' => true,
    ]);
    $randoriCategory = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => 'Randori Putra 55 kg',
        'type' => 'randori',
        'gender' => 'male',
        'capacity' => 8,
        'order' => 2,
        'is_active' => true,
    ]);
    $embuDrawing = TournamentDrawing::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $embuCategory->id,
        'status' => 'generated',
        'bracket_type' => 'embu_direct_final',
        'participant_count' => 2,
        'contingent_count' => 2,
        'generated_at' => now(),
    ]);
    $randoriDrawing = TournamentDrawing::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $randoriCategory->id,
        'status' => 'generated',
        'bracket_type' => 'single_elimination',
        'participant_count' => 4,
        'contingent_count' => 4,
        'generated_at' => now(),
    ]);
    $embuAthletes = [(string) Str::uuid(), (string) Str::uuid()];
    $randoriAthletes = collect(range(1, 4))->map(fn (): string => (string) Str::uuid())->all();
    $createMatch = function (
        TournamentDrawing $drawing,
        EventMatchCategory $category,
        int $sequence,
        string $phase,
        array $athleteIds,
    ) use ($event): void {
        TournamentMatch::query()->create([
            'tournament_drawing_id' => $drawing->id,
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'phase' => $phase,
            'round_label' => $phase === 'final' ? 'Babak Final' : 'Babak Penyisihan',
            'match_sequence' => $sequence,
            'bracket_position' => $sequence,
            'red_label' => "Peserta Merah {$sequence}",
            'blue_label' => "Peserta Biru {$sequence}",
            'status' => 'pending',
            'is_bye' => false,
            'metadata' => ['athlete_ids' => $athleteIds],
        ]);
    };

    $createMatch($embuDrawing, $embuCategory, 1, 'preliminary', [$embuAthletes[0]]);
    $createMatch($embuDrawing, $embuCategory, 2, 'preliminary', [$embuAthletes[1]]);
    $createMatch($embuDrawing, $embuCategory, 3, 'final', $embuAthletes);
    $createMatch($randoriDrawing, $randoriCategory, 1, 'preliminary', array_slice($randoriAthletes, 0, 2));
    $createMatch($randoriDrawing, $randoriCategory, 2, 'preliminary', array_slice($randoriAthletes, 2, 2));
    $createMatch($randoriDrawing, $randoriCategory, 3, 'final', $randoriAthletes);

    app(TournamentScheduleGenerator::class)->schedule($event);
    app(TournamentScheduleGenerator::class)->schedule($event);

    $embuMatches = TournamentMatch::query()
        ->where('event_match_category_id', $embuCategory->id)
        ->orderBy('scheduled_start_at')
        ->get();
    $randoriMatches = TournamentMatch::query()
        ->where('event_match_category_id', $randoriCategory->id)
        ->orderBy('scheduled_start_at')
        ->get();

    expect($embuMatches->pluck('event_court_id')->unique()->all())->toBe([$court->id])
        ->and($embuMatches->map(fn (TournamentMatch $match): string => $match->scheduled_start_at->format('H:i'))->all())
        ->toBe(['08:00', '08:10', '08:50'])
        ->and($randoriMatches->pluck('event_court_id')->unique()->all())->toBe([$court->id])
        ->and($randoriMatches->map(fn (TournamentMatch $match): string => $match->scheduled_start_at->format('H:i'))->all())
        ->toBe(['08:20', '08:30', '09:00'])
        ->and($embuMatches->concat($randoriMatches)->every(
            fn (TournamentMatch $match): bool => $match->scheduled_start_at->diffInMinutes($match->scheduled_end_at) === 10.0,
        ))->toBeTrue();
});

test('next category starts in the remaining slot before continuing in the following session', function () {
    $event = Event::query()->create([
        'name' => 'Event Jadwal Lintas Sesi',
        'slug' => 'event-jadwal-lintas-sesi',
        'venue' => 'GOR Kempo',
        'city' => 'Surabaya',
        'start_date' => '2026-11-07',
        'end_date' => '2026-11-07',
        'match_duration_minutes' => 10,
        'minimum_rest_minutes' => 10,
        'status' => 'open_registration',
        'is_active' => true,
    ]);
    $court = EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => 'Court 1',
        'order' => 1,
        'is_active' => true,
    ]);
    $morningSession = Rundown::query()->create([
        'event_id' => $event->id,
        'date' => '2026-11-07 08:00:00',
        'end_time' => '2026-11-07 08:30:00',
        'name' => 'Sesi Pagi',
        'type' => 'Pertandingan',
        'is_match_session' => true,
        'order' => 1,
    ]);
    $afternoonSession = Rundown::query()->create([
        'event_id' => $event->id,
        'date' => '2026-11-07 09:00:00',
        'end_time' => '2026-11-07 10:00:00',
        'name' => 'Sesi Siang',
        'type' => 'Pertandingan',
        'is_match_session' => true,
        'order' => 2,
    ]);
    $categories = collect([2, 3])->map(function (int $matchCount, int $index) use ($event): array {
        $category = EventMatchCategory::query()->create([
            'event_id' => $event->id,
            'name' => 'Embu Nomor '.($index + 1),
            'type' => 'embu',
            'gender' => 'male',
            'capacity' => 8,
            'order' => $index + 1,
            'is_active' => true,
        ]);
        $drawing = TournamentDrawing::query()->create([
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'status' => 'generated',
            'bracket_type' => 'embu_direct_final',
            'participant_count' => $matchCount,
            'contingent_count' => $matchCount,
            'generated_at' => now(),
        ]);

        foreach (range(1, $matchCount) as $sequence) {
            TournamentMatch::query()->create([
                'tournament_drawing_id' => $drawing->id,
                'event_id' => $event->id,
                'event_match_category_id' => $category->id,
                'phase' => 'preliminary',
                'round_label' => 'Babak Penyisihan',
                'match_sequence' => $sequence,
                'bracket_position' => $sequence,
                'participant_label' => "Tim {$sequence}",
                'status' => 'pending',
                'is_bye' => false,
                'metadata' => ['athlete_ids' => [(string) Str::uuid()]],
            ]);
        }

        return ['category' => $category, 'drawing' => $drawing];
    });

    app(TournamentScheduleGenerator::class)->schedule($event);

    $firstCategoryMatches = $categories[0]['drawing']->matches()->orderBy('scheduled_start_at')->get();
    $nextCategoryMatches = $categories[1]['drawing']->matches()->orderBy('scheduled_start_at')->get();

    expect($firstCategoryMatches->map(
        fn (TournamentMatch $match): string => $match->scheduled_start_at->format('H:i'),
    )->all())->toBe(['08:00', '08:10'])
        ->and($nextCategoryMatches->pluck('event_court_id')->unique()->all())->toBe([$court->id])
        ->and($nextCategoryMatches->map(
            fn (TournamentMatch $match): string => $match->scheduled_start_at->format('H:i'),
        )->all())->toBe(['08:20', '09:00', '09:10'])
        ->and($nextCategoryMatches->pluck('rundown_id')->all())->toBe([
            $morningSession->id,
            $afternoonSession->id,
            $afternoonSession->id,
        ]);
});

test('multi-pool embu draws and schedules pool A completely before pool B and pool C without interleaving', function () {
    $event = Event::query()->create([
        'name' => 'Event Multi Pool Embu',
        'slug' => 'event-multi-pool-embu',
        'venue' => 'GOR Kempo',
        'city' => 'Surabaya',
        'start_date' => '2026-11-07',
        'end_date' => '2026-11-07',
        'match_duration_minutes' => 7,
        'minimum_rest_minutes' => 10,
        'status' => 'open_registration',
        'is_active' => true,
    ]);
    $court = EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => 'Court 1',
        'order' => 1,
        'is_active' => true,
    ]);
    Rundown::query()->create([
        'event_id' => $event->id,
        'date' => '2026-11-07 08:30:00',
        'end_time' => '2026-11-07 12:00:00',
        'name' => 'Sesi Pagi',
        'type' => 'Pertandingan',
        'is_match_session' => true,
        'order' => 1,
    ]);
    $category = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => 'Embu Tandoku Putra Kyu III',
        'type' => 'embu',
        'gender' => 'male',
        'capacity' => 15,
        'order' => 1,
        'is_active' => true,
    ]);

    // Create 12 participants (which triggers 3 pools: A, B, C)
    $owner = User::factory()->create();
    $contingent = Contingent::create([
        'event_id' => $event->id,
        'user_id' => $owner->id,
        'name' => 'Dojo Surabaya',
        'city' => 'Surabaya',
        'manager_name' => 'Sensei Test',
        'phone' => '08123456789',
    ]);
    $participants = collect(range(1, 12))->map(function (int $i) use ($event, $category, $contingent) {
        $athlete = Athlete::create([
            'contingent_id' => $contingent->id,
            'name' => "Kenshi {$i}",
            'gender' => 'male',
            'birth_date' => '2008-01-01',
        ]);
        $entry = AthleteMatchCategoryEntry::create([
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
            'event_match_category_id' => $category->id,
        ]);

        return [
            'entry_id' => $entry->id,
            'athlete_ids' => [$athlete->id],
            'contingent_id' => $contingent->id,
            'contingent_name' => "Dojo {$i}",
            'label' => "Kenshi {$i}",
        ];
    });

    $drawingGenerator = app(TournamentDrawingGenerator::class);
    $reflector = new ReflectionClass($drawingGenerator);
    $method = $reflector->getMethod('createEmbuNodes');
    $method->setAccessible(true);

    $drawing = TournamentDrawing::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'status' => 'generated',
        'bracket_type' => 'embu_3_pools',
        'participant_count' => 12,
        'contingent_count' => 12,
        'generated_at' => now(),
    ]);

    $method->invoke($drawingGenerator, $event, $category, $drawing, $participants);

    // Verify drawing nodes: all Pool A first, then Pool B, then Pool C
    $preliminaryMatches = $drawing->matches()->where('phase', 'preliminary')->orderBy('match_sequence')->get();
    $pools = $preliminaryMatches->pluck('pool')->all();

    expect($pools)->toBe(['A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C']);

    // Schedule and verify times are also sequential
    app(TournamentScheduleGenerator::class)->schedule($event);

    $scheduled = $drawing->matches()->where('phase', 'preliminary')->orderBy('scheduled_start_at')->get();
    $scheduledPools = $scheduled->pluck('pool')->all();

    expect($scheduledPools)->toBe(['A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C']);
});

test('earlier empty slots on finished courts are filled by randori without waiting for other court embu', function () {
    $event = Event::query()->create([
        'name' => 'Event Dual Court Dense',
        'slug' => 'event-dual-court-dense',
        'venue' => 'GOR Kempo',
        'city' => 'Surabaya',
        'start_date' => '2026-11-07',
        'end_date' => '2026-11-07',
        'match_duration_minutes' => 10,
        'minimum_rest_minutes' => 10,
        'status' => 'open_registration',
        'is_active' => true,
    ]);
    $court1 = EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => 'Court 1',
        'order' => 1,
        'is_active' => true,
    ]);
    $court2 = EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => 'Court 2',
        'order' => 2,
        'is_active' => true,
    ]);
    Rundown::query()->create([
        'event_id' => $event->id,
        'date' => '2026-11-07 08:00:00',
        'end_time' => '2026-11-07 10:00:00',
        'name' => 'Sesi Pagi',
        'type' => 'Pertandingan',
        'is_match_session' => true,
        'order' => 1,
    ]);

    // Embu category 1 on Court 1 (only 2 matches: 08:00, 08:10)
    $embuShort = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => 'Embu Pendek',
        'type' => 'embu',
        'gender' => 'male',
        'order' => 1,
        'is_active' => true,
    ]);
    $d1 = TournamentDrawing::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $embuShort->id,
        'status' => 'generated',
        'bracket_type' => 'embu_direct_final',
        'participant_count' => 2,
        'contingent_count' => 2,
    ]);
    foreach (range(1, 2) as $s) {
        TournamentMatch::query()->create([
            'tournament_drawing_id' => $d1->id,
            'event_id' => $event->id,
            'event_match_category_id' => $embuShort->id,
            'phase' => 'preliminary',
            'round_label' => 'Babak Final',
            'match_sequence' => $s,
            'bracket_position' => $s,
            'status' => 'pending',
            'is_bye' => false,
            'metadata' => ['athlete_ids' => [(string) Str::uuid()]],
        ]);
    }

    // Embu category 2 on Court 2 (longer, 5 matches: 08:00..08:40)
    $embuLong = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => 'Embu Panjang',
        'type' => 'embu',
        'gender' => 'male',
        'order' => 2,
        'is_active' => true,
    ]);
    $d2 = TournamentDrawing::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $embuLong->id,
        'status' => 'generated',
        'bracket_type' => 'embu_direct_final',
        'participant_count' => 5,
        'contingent_count' => 5,
    ]);
    foreach (range(1, 5) as $s) {
        TournamentMatch::query()->create([
            'tournament_drawing_id' => $d2->id,
            'event_id' => $event->id,
            'event_match_category_id' => $embuLong->id,
            'phase' => 'preliminary',
            'round_label' => 'Babak Final',
            'match_sequence' => $s,
            'bracket_position' => $s,
            'status' => 'pending',
            'is_bye' => false,
            'metadata' => ['athlete_ids' => [(string) Str::uuid()]],
        ]);
    }

    // Randori category with distinct athletes
    $randori = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => 'Randori A',
        'type' => 'randori',
        'gender' => 'male',
        'order' => 3,
        'is_active' => true,
    ]);
    $d3 = TournamentDrawing::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $randori->id,
        'status' => 'generated',
        'bracket_type' => 'single_elimination',
        'participant_count' => 2,
        'contingent_count' => 2,
    ]);
    foreach (range(1, 2) as $s) {
        TournamentMatch::query()->create([
            'tournament_drawing_id' => $d3->id,
            'event_id' => $event->id,
            'event_match_category_id' => $randori->id,
            'phase' => 'preliminary',
            'round_label' => 'Penyisihan',
            'match_sequence' => $s,
            'bracket_position' => $s,
            'status' => 'pending',
            'is_bye' => false,
            'metadata' => ['athlete_ids' => [(string) Str::uuid()]],
        ]);
    }

    app(TournamentScheduleGenerator::class)->schedule($event);

    // Court 1 should start Randori at 08:20 (right after its Embu finishes at 08:20),
    // WITHOUT waiting for Court 2's Embu to finish at 08:50!
    $randoriMatches = $d3->matches()->orderBy('scheduled_start_at')->get();

    expect($randoriMatches->first()->event_court_id)->toBe($court1->id)
        ->and($randoriMatches->first()->scheduled_start_at->format('H:i'))->toBe('08:20');
});

test('schedule generator protects ISHOMA break interval and ensures matches are never scheduled during ISHOMA', function () {
    $event = Event::query()->create([
        'name' => 'Event With ISHOMA Protection',
        'slug' => 'event-with-ishoma-protection',
        'venue' => 'GOR ISHOMA',
        'city' => 'Surabaya',
        'start_date' => '2026-11-07',
        'end_date' => '2026-11-07',
        'match_duration_minutes' => 15,
        'minimum_rest_minutes' => 10,
        'status' => 'open_registration',
        'is_active' => true,
    ]);

    $court = EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => 'Court 1',
        'order' => 1,
        'is_active' => true,
    ]);

    // Match session from 11:00 to 15:00
    $session = Rundown::query()->create([
        'event_id' => $event->id,
        'date' => '2026-11-07 11:00:00',
        'end_time' => '2026-11-07 15:00:00',
        'name' => 'Sesi Pertandingan',
        'type' => 'Pertandingan',
        'is_match_session' => true,
        'order' => 1,
    ]);

    // Explicit ISHOMA break from 12:00 to 13:00
    $ishoma = Rundown::query()->create([
        'event_id' => $event->id,
        'date' => '2026-11-07 12:00:00',
        'end_time' => '2026-11-07 13:00:00',
        'name' => 'ISHOMA',
        'type' => 'Istirahat',
        'is_match_session' => false,
        'order' => 2,
    ]);

    $category = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => 'Randori A',
        'type' => 'randori',
        'gender' => 'male',
        'capacity' => 16,
        'order' => 1,
        'is_active' => true,
    ]);

    $drawing = TournamentDrawing::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'status' => 'generated',
        'bracket_type' => 'single_elimination',
        'participant_count' => 8,
        'contingent_count' => 8,
        'generated_at' => now(),
    ]);

    // Create 8 matches to fill up slots
    foreach (range(1, 8) as $s) {
        TournamentMatch::query()->create([
            'tournament_drawing_id' => $drawing->id,
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'phase' => 'preliminary',
            'round_label' => 'Babak Penyisihan',
            'match_sequence' => $s,
            'bracket_position' => $s,
            'status' => 'pending',
            'is_bye' => false,
            'metadata' => [
                'athlete_ids' => [(string) Str::uuid(), (string) Str::uuid()],
            ],
        ]);
    }

    app(TournamentScheduleGenerator::class)->schedule($event);

    $matches = TournamentMatch::query()
        ->where('event_id', $event->id)
        ->whereNotNull('scheduled_start_at')
        ->orderBy('scheduled_start_at')
        ->get();

    expect($matches)->isNotEmpty();

    // Verify that NO match starts or runs inside 12:00 - 13:00
    foreach ($matches as $match) {
        $start = $match->scheduled_start_at->format('H:i');
        $end = $match->scheduled_end_at->format('H:i');

        // It must either finish at or before 12:00, or start at or after 13:00
        $isBeforeBreak = $end <= '12:00';
        $isAfterBreak = $start >= '13:00';

        expect($isBeforeBreak || $isAfterBreak)->toBeTrue("Match scheduled at {$start}-{$end} overlaps with ISHOMA 12:00-13:00");
    }
});
