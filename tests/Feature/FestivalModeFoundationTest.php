<?php

use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\TournamentResult;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('event defaults to standard competition mode and helpers reflect it', function () {
    $event = Event::create([
        'name' => 'Kejurda Reguler 2026',
        'slug' => 'kejurda-reguler-2026',
        'tenant_subdomain' => 'kejurda-reguler-2026',
        'venue' => 'GOR Kertajaya',
        'city' => 'Surabaya',
        'start_date' => '2026-10-01',
        'end_date' => '2026-10-03',
    ]);

    expect($event->competition_mode)->toBe('standard')
        ->and($event->isStandardMode())->toBeTrue()
        ->and($event->isFestivalMode())->toBeFalse()
        ->and($event->getFestivalPoolCapacity())->toBe(4)
        ->and($event->isDirectCourtAwarding())->toBeFalse()
        ->and($event->getFestivalJudgeCount())->toBe(3);
});

test('event supports festival mode with json festival_config', function () {
    $event = Event::create([
        'name' => 'Piala KONI Surabaya 2026',
        'slug' => 'piala-koni-surabaya-2026',
        'tenant_subdomain' => 'piala-koni-surabaya-2026',
        'venue' => 'Maspion Square',
        'city' => 'Surabaya',
        'start_date' => '2026-12-20',
        'end_date' => '2026-12-21',
        'competition_mode' => Event::CompetitionModeFestival,
        'festival_config' => [
            'pool_rules' => [
                'target_capacity' => 4,
            ],
            'awarding' => [
                'direct_court_awarding' => true,
            ],
            'embu_scoring' => [
                'default_panel_size' => 3,
            ],
        ],
    ]);

    expect($event->competition_mode)->toBe(Event::CompetitionModeFestival)
        ->and($event->isFestivalMode())->toBeTrue()
        ->and($event->isStandardMode())->toBeFalse()
        ->and($event->getFestivalPoolCapacity())->toBe(4)
        ->and($event->isDirectCourtAwarding())->toBeTrue()
        ->and($event->getFestivalJudgeCount())->toBe(3);
});

test('event match category stores dynamic composition count and pool capacity', function () {
    $event = Event::create([
        'name' => 'Festival Event 2026',
        'slug' => 'festival-event-2026',
        'tenant_subdomain' => 'festival-event-2026',
        'venue' => 'Maspion Square',
        'city' => 'Surabaya',
        'start_date' => '2026-12-20',
        'end_date' => '2026-12-21',
        'competition_mode' => Event::CompetitionModeFestival,
        'festival_config' => [
            'pool_rules' => ['target_capacity' => 4],
        ],
    ]);

    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Embu Tandoku Usia Dini Kyu VII',
        'type' => 'embu',
        'gender' => 'male',
        'capacity' => 16,
        'embu_composition_count' => 4,
        'max_pool_capacity' => 4,
    ]);

    expect($category->embu_composition_count)->toBe(4)
        ->and($category->max_pool_capacity)->toBe(4)
        ->and($category->getEffectiveEmbuCompositionCount())->toBe(4)
        ->and($category->getEffectivePoolCapacity())->toBe(4);

    $defaultCategory = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Embu Standar',
        'type' => 'embu',
        'gender' => 'male',
    ]);

    expect($defaultCategory->getEffectiveEmbuCompositionCount())->toBe(6)
        ->and($defaultCategory->getEffectivePoolCapacity())->toBe(4);
});

test('tournament result can record and persist pool value', function () {
    $event = Event::create([
        'name' => 'Festival Result Event 2026',
        'slug' => 'festival-result-event-2026',
        'tenant_subdomain' => 'festival-result-event-2026',
        'venue' => 'Maspion Square',
        'city' => 'Surabaya',
        'start_date' => '2026-12-20',
        'end_date' => '2026-12-21',
    ]);

    $result = TournamentResult::create([
        'event_id' => $event->id,
        'rank' => '1',
        'pool' => 'Pool A',
        'contingent_name' => 'Dojo Surabaya',
        'match_category' => 'Embu Tandoku Usia Dini',
    ]);

    expect($result->pool)->toBe('Pool A')
        ->and(TournamentResult::where('pool', 'Pool A')->first()->id)->toBe($result->id);
});
