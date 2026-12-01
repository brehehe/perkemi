<?php

use App\Models\Event;
use App\Models\User;
use App\Services\ParticipantEligibilityService;
use Database\Seeders\PialaKoniSurabaya2026Seeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('piala koni surabaya 2026 seeder sets up complete festival event idempotently', function () {
    $this->seed(PialaKoniSurabaya2026Seeder::class);

    $event = Event::where('slug', 'piala-koni-surabaya-2026')->first();

    expect($event)->not->toBeNull()
        ->and($event->competition_mode)->toBe(Event::CompetitionModeFestival)
        ->and($event->isFestivalMode())->toBeTrue()
        ->and($event->venue)->toContain('Maspion Square')
        ->and((float) $event->fee_per_contingent)->toBe(300000.0)
        ->and((float) $event->fee_per_athlete)->toBe(250000.0)
        ->and($event->festival_config['fees']['bpjs_insurance'])->toBe(8400)
        ->and($event->isDirectCourtAwarding())->toBeTrue();

    // Check Courts
    $courts = $event->courts()->orderBy('order')->get();
    expect($courts->count())->toBe(2)
        ->and($courts[0]->name)->toBe('Court A (Matras 1)')
        ->and($courts[1]->name)->toBe('Court B (Matras 2)');

    // Check Age Categories
    $ageCategories = $event->ageCategories()->get();
    expect($ageCategories->count())->toBe(7);

    // Check Match Categories and Dynamic Composition Count
    $matchCategories = $event->matchCategories()->get();
    expect($matchCategories->count())->toBe(648);

    $embuCategories = $matchCategories->where('type', 'embu');
    $randoriCategories = $matchCategories->where('type', 'randori');

    expect($embuCategories->count())->toBe(606)
        ->and($randoriCategories->count())->toBe(42);

    // Check that embu categories have valid dynamic composition count (4, 5, or 6)
    $compositionCounts = $embuCategories->pluck('embu_composition_count')->unique()->values()->all();
    sort($compositionCounts);
    expect($compositionCounts)->toBe([4, 5, 6]);

    // Check that randori categories have null composition count and min/max weight
    foreach ($randoriCategories as $randori) {
        expect($randori->embu_composition_count)->toBeNull()
            ->and($randori->min_weight)->not->toBeNull();
    }

    // Check Rundown
    $rundowns = $event->rundowns()->get();
    expect($rundowns->count())->toBe(11);

    // Check Responsible User
    $responsibleUser = User::where('email', 'penanggungjawab.koni2026@smart-perkemi.id')->first();
    expect($responsibleUser)->not->toBeNull()
        ->and($event->isResponsibleUser($responsibleUser))->toBeTrue();

    // Test Idempotency (running seeder second time without duplication or errors)
    $this->seed(PialaKoniSurabaya2026Seeder::class);

    expect(Event::where('slug', 'piala-koni-surabaya-2026')->count())->toBe(1)
        ->and($event->courts()->count())->toBe(2)
        ->and($event->rundowns()->count())->toBe(11);

    // Verify public landing page renders without error 500
    $response = $this->get('/event/piala-koni-surabaya-2026');
    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('Public/Event/Show')
        ->where('event.slug', 'piala-koni-surabaya-2026')
        ->where('event.name', 'Kejuaraan Shorinji Kempo Festival Piala KONI Kota Surabaya 2026')
        ->has('ageCategories', 7)
        ->has('courts', 2)
        ->has('rundowns', 11)
    );
});

test('participant eligibility service handles festival and partial rules safely without undefined key errors', function () {
    $service = app(ParticipantEligibilityService::class);

    $event = new Event([
        'name' => 'Festival Event Partial Rules',
        'participant_rules' => [
            'enabled' => true,
            'allow_cross_age_group_embu' => true,
            'max_categories_per_athlete' => 2,
            'bpjs_insurance_fee' => 8400,
        ],
    ]);

    $summary = $service->summary($event);

    expect($summary)->toBeArray()
        ->and($summary)->toContain('Maksimal 2 nomor pertandingan per atlet.')
        ->and($summary)->toContain('Diperbolehkan bermain lintas kelompok usia untuk kategori Embu beregu/pasangan (mengikuti kelompok usia tertua).')
        ->and($summary)->toContain('Iuran asuransi BPJS Ketenagakerjaan: Rp 8.400 per atlet.');
});
