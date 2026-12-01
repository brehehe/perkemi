<?php

use App\Models\Event;
use App\Models\Role;
use App\Models\User;
use App\Services\Panitera\EmbuScoreCalculator;
use App\Services\Tournament\EventPenaltyAndFeeCalculator;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('event model returns official default time rules and penalties', function () {
    $event = new Event([
        'name' => 'Event Default Rules',
        'fee_per_contingent' => 300000,
        'fee_per_athlete' => 250000,
    ]);

    $timeRules = $event->getTimeRules();
    expect($timeRules)->toHaveKeys(['tandoku', 'pasangan_beregu_pemula', 'pasangan_beregu_dewasa', 'randori_duration_minutes'])
        ->and($timeRules['tandoku']['min_seconds'])->toBe(60)
        ->and($timeRules['tandoku']['max_seconds'])->toBe(90)
        ->and($timeRules['pasangan_beregu_pemula']['min_seconds'])->toBe(60)
        ->and($timeRules['pasangan_beregu_pemula']['max_seconds'])->toBe(90)
        ->and($timeRules['pasangan_beregu_dewasa']['min_seconds'])->toBe(90)
        ->and($timeRules['pasangan_beregu_dewasa']['max_seconds'])->toBe(120)
        ->and($timeRules['randori_duration_minutes'])->toBe(2);

    $penalties = $event->getPenaltiesAndFines();
    expect($penalties)->toHaveKeys(['protest_review_fee', 'illegal_technique_penalty', 'waza_out_of_grade_penalty', 'bpjs_insurance_fee', 'max_categories_per_athlete'])
        ->and($penalties['protest_review_fee'])->toBe(500000)
        ->and($penalties['illegal_technique_penalty'])->toBe(15)
        ->and($penalties['waza_out_of_grade_penalty'])->toBe(10)
        ->and($penalties['bpjs_insurance_fee'])->toBe(8400)
        ->and($penalties['max_categories_per_athlete'])->toBe(3);
});

test('penalty and fee calculator computes accurate time deductions for tandoku and pasangan', function () {
    $event = new Event(['name' => 'Test Event']);
    $calc = app(EventPenaltyAndFeeCalculator::class);

    // Tandoku (Target: 60 - 90s)
    // 1. Within target: 75s => 0 points
    $res = $calc->calculateEmbuTimePenalty($event, 'Embu tandoku Putra Kyu VIII', 75);
    expect($res['penalty_points'])->toBe(0)
        ->and($res['status'])->toBe('valid');

    // 2. 55s => -5 points (under time band 50-59s)
    $res = $calc->calculateEmbuTimePenalty($event, 'Embu tandoku Putra Kyu VIII', 55);
    expect($res['penalty_points'])->toBe(5)
        ->and($res['status'])->toBe('under_time');

    // 3. 45s => -10 points (under time band 40-49s)
    $res = $calc->calculateEmbuTimePenalty($event, 'Embu tandoku Putra Kyu VIII', 45);
    expect($res['penalty_points'])->toBe(10)
        ->and($res['status'])->toBe('under_time');

    // 4. 95s => -5 points (over time band 91-100s)
    $res = $calc->calculateEmbuTimePenalty($event, 'Embu tandoku Putra Kyu VIII', 95);
    expect($res['penalty_points'])->toBe(5)
        ->and($res['status'])->toBe('over_time');

    // 5. 105s => -10 points (over time band 101-110s)
    $res = $calc->calculateEmbuTimePenalty($event, 'Embu tandoku Putra Kyu VIII', 105);
    expect($res['penalty_points'])->toBe(10)
        ->and($res['status'])->toBe('over_time');

    // 6. > 180s => Disqualified
    $res = $calc->calculateEmbuTimePenalty($event, 'Embu tandoku Putra Kyu VIII', 190);
    expect($res['is_disqualified'])->toBeTrue()
        ->and($res['status'])->toBe('disqualified');

    // Pasangan Dewasa (Target: 90 - 120s)
    $res = $calc->calculateEmbuTimePenalty($event, 'Embu pasangan campuran Dewasa Kyu I', 105, 18);
    expect($res['penalty_points'])->toBe(0)
        ->and($res['status'])->toBe('valid');

    $res = $calc->calculateEmbuTimePenalty($event, 'Embu pasangan campuran Dewasa Kyu I', 85, 18);
    expect($res['penalty_points'])->toBe(5);

    $res = $calc->calculateEmbuTimePenalty($event, 'Embu pasangan campuran Dewasa Kyu I', 75, 18);
    expect($res['penalty_points'])->toBe(10);
});

test('penalty and fee calculator computes accurate contingent invoices', function () {
    $event = new Event([
        'fee_per_contingent' => 300000,
        'fee_per_athlete' => 250000,
    ]);
    $calc = app(EventPenaltyAndFeeCalculator::class);

    // 10 athletes, 1 protest, 0 late
    $invoice = $calc->calculateContingentInvoice($event, athleteCount: 10, protestCount: 1);

    expect($invoice['fee_per_contingent'])->toBe(300000.0)
        ->and($invoice['athlete_fees_total'])->toBe(2500000.0)
        ->and($invoice['bpjs_fees_total'])->toBe(84000.0) // 10 * 8400
        ->and($invoice['protest_fees_total'])->toBe(500000.0) // 1 * 500000
        ->and($invoice['total_per_athlete'])->toBe(258400.0) // 250k + 8.4k
        ->and($invoice['registration_subtotal'])->toBe(2884000.0) // 300k + 2.5m + 84k
        ->and($invoice['grand_total'])->toBe(3384000.0); // 2884000 + 500000
});

test('admin can update and reset custom festival rules via endpoint', function () {
    Role::firstOrCreate(['name' => 'Super Admin', 'guard_name' => 'web']);
    $admin = User::factory()->create();
    $admin->assignRole('Super Admin');

    $event = Event::create([
        'name' => 'Event Kustom Aturan',
        'slug' => 'event-kustom-aturan',
        'venue' => 'GOR Kertajaya',
        'city' => 'Surabaya',
        'start_date' => '2026-12-20',
        'end_date' => '2026-12-21',
        'status' => 'open_registration',
        'is_active' => true,
    ]);

    // Update with custom rules
    $customPayload = [
        'time_rules' => [
            'tandoku' => ['min_seconds' => 50, 'max_seconds' => 80],
            'randori_duration_minutes' => 3,
        ],
        'penalties_and_fines' => [
            'protest_review_fee' => 750000,
            'illegal_technique_penalty' => 20,
        ],
    ];

    $this->actingAs($admin)
        ->put("/admin/master/event/{$event->id}/festival-rules", $customPayload)
        ->assertRedirect()
        ->assertSessionHas('success');

    $event->refresh();
    expect($event->getTimeRules()['tandoku']['min_seconds'])->toBe(50)
        ->and($event->getTimeRules()['tandoku']['max_seconds'])->toBe(80)
        ->and($event->getTimeRules()['randori_duration_minutes'])->toBe(3)
        ->and($event->getPenaltiesAndFines()['protest_review_fee'])->toBe(750000)
        ->and($event->getPenaltiesAndFines()['illegal_technique_penalty'])->toBe(20)
        // Default fallbacks preserved for unchanged keys
        ->and($event->getPenaltiesAndFines()['bpjs_insurance_fee'])->toBe(8400);

    // Reset to default
    $this->actingAs($admin)
        ->put("/admin/master/event/{$event->id}/festival-rules", ['reset_to_default' => true])
        ->assertRedirect()
        ->assertSessionHas('success');

    $event->refresh();
    expect($event->getTimeRules()['tandoku']['min_seconds'])->toBe(60)
        ->and($event->getTimeRules()['tandoku']['max_seconds'])->toBe(90)
        ->and($event->getPenaltiesAndFines()['protest_review_fee'])->toBe(500000);
});

test('embu score calculator integrates dynamically with event time rules', function () {
    $event = new Event([
        'festival_config' => [
            'time_rules' => [
                'tandoku' => [
                    'name' => 'Custom Tandoku',
                    'min_seconds' => 70,
                    'max_seconds' => 100,
                    'deductions' => [
                        ['min_seconds' => 50, 'max_seconds' => 69, 'penalty_points' => 8],
                    ],
                ],
                'pasangan_beregu_pemula' => [
                    'name' => 'Custom Pasangan Pemula',
                    'min_seconds' => 60,
                    'max_seconds' => 90,
                    'deductions' => [
                        ['min_seconds' => 40, 'max_seconds' => 49, 'penalty_points' => 12],
                        ['min_seconds' => 50, 'max_seconds' => 59, 'penalty_points' => 6],
                    ],
                ],
            ],
        ],
    ]);

    $calc = app(EmbuScoreCalculator::class);

    // In custom event, 65s triggers -8 pts deduction for tandoku
    $res = $calc->calculate([80, 81, 82, 80, 79], 65, 'Embu tandoku Putra', null, 0, $event);
    expect($res['time_penalty'])->toBe(8.0);

    // Pasangan Pemula (age 8) with 45s triggers custom -12 pts deduction
    $resPemula = $calc->calculate([80, 81, 82, 80, 79], 45, 'Embu pasangan Putra Kyu IV', null, 0, $event, 8);
    expect($resPemula['time_penalty'])->toBe(12.0)
        ->and($resPemula['final_score'])->toBe(round(241 - 12, 2)); // middle sum (80+81+80) = 241 - 12 = 229

    // Pasangan Dewasa (age 20) with 85s triggers default -5 pts deduction
    $resDewasa = $calc->calculate([80, 81, 82, 80, 79], 85, 'Embu pasangan Putra Dewasa', null, 0, $event, 20);
    expect($resDewasa['time_penalty'])->toBe(5.0);
});
