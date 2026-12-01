<?php

use App\Models\Athlete;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\Contingent;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\Registration;
use App\Models\Rundown;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use App\Models\User;
use App\Services\Tournament\FestivalDrawingService;
use App\Services\TournamentDrawingGenerator;
use App\Services\TournamentScheduleGenerator;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('festival drawing service creates correct embu matches per pool', function () {
    $event = Event::create([
        'name' => 'Festival Event Embu',
        'slug' => 'festival-event-embu',
        'tenant_subdomain' => 'festival-event-embu',
        'venue' => 'Maspion Square',
        'city' => 'Surabaya',
        'start_date' => '2026-12-20',
        'end_date' => '2026-12-21',
        'competition_mode' => Event::CompetitionModeFestival,
    ]);

    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Embu Tandoku Usia Dini Kyu VII',
        'type' => 'embu',
        'gender' => 'male',
        'capacity' => 16,
        'embu_composition_count' => 4,
    ]);

    $drawing = TournamentDrawing::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'status' => 'generated',
        'bracket_type' => 'festival_pools',
        'participant_count' => 7,
        'contingent_count' => 2,
    ]);

    $participants = collect(range(1, 7))->map(fn (int $i) => [
        'key' => "entry-{$i}",
        'entry_id' => null,
        'athlete_ids' => ["ath-{$i}"],
        'contingent_id' => $i <= 4 ? 'c1' : 'c2',
        'label' => "Atlet {$i}",
    ]);

    $service = new FestivalDrawingService;
    $sequence = 1;
    $result = $service->generateFestivalNodes($event, $category, $drawing, $participants, $sequence);

    expect($result['pool_count'])->toBe(2)
        ->and($result['pools'])->toBe(['Pool A', 'Pool B'])
        ->and($result['matches_count'])->toBe(7);

    $matches = TournamentMatch::where('tournament_drawing_id', $drawing->id)->get();
    expect($matches->count())->toBe(7);

    $poolAMatches = $matches->where('pool', 'Pool A');
    $poolBMatches = $matches->where('pool', 'Pool B');

    expect($poolAMatches->count())->toBe(4)
        ->and($poolBMatches->count())->toBe(3);

    // Each match in Embu pool is pool_stage with correct metadata
    foreach ($matches as $match) {
        expect($match->phase)->toBe('pool_stage')
            ->and($match->metadata['embu_composition_count'])->toBe(4)
            ->and($match->metadata['direct_court_awarding'])->toBeTrue();
    }
});

test('festival drawing service creates correct randori mini-bracket with next_match linkage', function () {
    $event = Event::create([
        'name' => 'Festival Event Randori',
        'slug' => 'festival-event-randori',
        'tenant_subdomain' => 'festival-event-randori',
        'venue' => 'Maspion Square',
        'city' => 'Surabaya',
        'start_date' => '2026-12-20',
        'end_date' => '2026-12-21',
        'competition_mode' => Event::CompetitionModeFestival,
    ]);

    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Randori Remaja Putra 45kg',
        'type' => 'randori',
        'gender' => 'male',
        'capacity' => 16,
    ]);

    $drawing = TournamentDrawing::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'status' => 'generated',
        'bracket_type' => 'festival_pools',
        'participant_count' => 4,
        'contingent_count' => 2,
    ]);

    $participants = collect(range(1, 4))->map(fn (int $i) => [
        'key' => "entry-{$i}",
        'entry_id' => null,
        'athlete_ids' => ["ath-{$i}"],
        'contingent_id' => $i <= 2 ? 'c1' : 'c2',
        'label' => "Kenshi {$i}",
    ]);

    $service = new FestivalDrawingService;
    $sequence = 1;
    $result = $service->generateFestivalNodes($event, $category, $drawing, $participants, $sequence);

    expect($result['pool_count'])->toBe(1)
        ->and($result['pools'])->toBe(['Pool A'])
        ->and($result['matches_count'])->toBe(3); // 2 Semifinals + 1 Final

    $matches = TournamentMatch::where('tournament_drawing_id', $drawing->id)->orderBy('match_sequence')->get();
    expect($matches->count())->toBe(3);

    $semi1 = $matches->where('round_label', 'Pool A - Semifinal 1')->first();
    $semi2 = $matches->where('round_label', 'Pool A - Semifinal 2')->first();
    $final = $matches->where('round_label', 'Pool A - Final')->first();

    expect($semi1)->not->toBeNull()
        ->and($semi2)->not->toBeNull()
        ->and($final)->not->toBeNull()
        ->and($semi1->next_match_id)->toBe($final->id)
        ->and($semi2->next_match_id)->toBe($final->id)
        ->and($final->phase)->toBe('final');
});

test('tournament drawing generator generates festival pools when event is in festival mode', function () {
    $event = Event::create([
        'name' => 'Piala KONI Surabaya 2026',
        'slug' => 'piala-koni-surabaya-2026',
        'tenant_subdomain' => 'piala-koni-surabaya-2026',
        'venue' => 'Maspion Square',
        'city' => 'Surabaya',
        'start_date' => '2026-12-20',
        'end_date' => '2026-12-21',
        'competition_mode' => Event::CompetitionModeFestival,
    ]);

    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Embu Tandoku Usia Dini Kyu VII',
        'type' => 'embu',
        'gender' => 'male',
        'capacity' => 16,
        'embu_composition_count' => 4,
        'is_active' => true,
    ]);

    $user = User::factory()->create();
    $contingent = Contingent::create([
        'event_id' => $event->id,
        'user_id' => $user->id,
        'name' => 'Dojo Maspion Surabaya',
        'city' => 'Surabaya',
        'manager_name' => 'Sensei Budi',
        'phone' => '08123456789',
        'status' => 'verified',
    ]);

    Registration::create([
        'event_id' => $event->id,
        'contingent_id' => $contingent->id,
        'status' => 'verified',
        'payment_status' => 'verified',
        'registration_number' => 'REG-FEST-001',
    ]);

    // Create 5 athletes registered in this category
    for ($i = 1; $i <= 5; $i++) {
        $athlete = Athlete::create([
            'contingent_id' => $contingent->id,
            'name' => "Kenshi Festival {$i}",
            'gender' => 'male',
            'birth_date' => '2018-05-10',
        ]);

        AthleteMatchCategoryEntry::create([
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
            'event_match_category_id' => $category->id,
            'team_number' => $i,
        ]);
    }

    $generator = app(TournamentDrawingGenerator::class);
    $result = $generator->generate($event, $category);

    expect($result['generated'])->toBe(1);

    $drawing = TournamentDrawing::where('event_id', $event->id)
        ->where('event_match_category_id', $category->id)
        ->first();

    expect($drawing)->not->toBeNull()
        ->and($drawing->bracket_type)->toBe('festival_pools')
        ->and($drawing->participant_count)->toBe(5);

    $matches = TournamentMatch::where('tournament_drawing_id', $drawing->id)->get();
    // 5 participants divided into Pool A (3) and Pool B (2) = 5 matches
    expect($matches->count())->toBe(5)
        ->and($matches->where('pool', 'Pool A')->count())->toBe(3)
        ->and($matches->where('pool', 'Pool B')->count())->toBe(2);
});

test('Festival scheduling finishes the early rounds at all courts before opening pool finals', function (bool $hasCapacity) {
    $event = Event::create([
        'name' => 'Festival Jadwal Pool',
        'slug' => 'festival-jadwal-pool',
        'venue' => 'Maspion Square',
        'city' => 'Surabaya',
        'start_date' => '2026-12-20',
        'end_date' => '2026-12-21',
        'competition_mode' => Event::CompetitionModeFestival,
        'match_duration_minutes' => 10,
        'minimum_rest_minutes' => 15,
    ]);
    foreach ([1, 2] as $order) {
        $event->courts()->create(['name' => 'Court '.$order, 'order' => $order, 'is_active' => true]);
    }
    Rundown::create([
        'event_id' => $event->id,
        'date' => '2026-12-20 08:00:00',
        'end_time' => $hasCapacity ? '2026-12-20 10:00:00' : '2026-12-20 08:30:00',
        'name' => 'Sesi Festival',
        'type' => 'Pertandingan',
        'is_match_session' => true,
        'order' => 1,
    ]);

    foreach (['embu' => 4, 'randori' => 7] as $type => $count) {
        $category = $event->matchCategories()->create([
            'name' => 'Festival '.$type, 'type' => $type, 'gender' => 'male', 'capacity' => 16,
        ]);
        $drawing = $event->tournamentDrawings()->create([
            'event_match_category_id' => $category->id,
            'status' => 'generated',
            'bracket_type' => 'festival_pools',
            'participant_count' => $count,
            'contingent_count' => $count,
        ]);
        $participants = collect(range(1, $count))->map(fn (int $index): array => [
            'entry_id' => null,
            'contingent_id' => 'dojo-'.$index,
            'athlete_ids' => ["{$type}-{$index}"],
            'label' => "Peserta {$index}",
        ]);
        $sequence = 1;
        app(FestivalDrawingService::class)->generateFestivalNodes($event, $category, $drawing, $participants, $sequence);
    }

    app(TournamentScheduleGenerator::class)->schedule($event);

    $matches = $event->tournamentMatches()->get();
    $early = $matches->where('phase', '!=', 'final');
    $finals = $matches->where('phase', 'final');
    expect($finals->pluck('pool')->sort()->values()->all())->toBe(['Pool A', 'Pool B']);
    if (! $hasCapacity) {
        expect($early->whereNull('scheduled_start_at'))->not->toBeEmpty()
            ->and($finals->whereNotNull('scheduled_start_at'))->toBeEmpty();

        return;
    }

    $lastEarlyEnd = $early->max('scheduled_end_at');
    $firstFinalStart = $finals->min('scheduled_start_at');
    expect($early->whereNull('scheduled_start_at'))->toBeEmpty()
        ->and($finals->whereNull('scheduled_start_at'))->toBeEmpty()
        ->and($early->pluck('event_court_id')->unique())->toHaveCount(2)
        ->and($firstFinalStart->greaterThanOrEqualTo($lastEarlyEnd->copy()->addMinutes(15)))->toBeTrue();
})->with([
    'two courts have room' => true,
    'one early block cannot fit' => false,
]);
