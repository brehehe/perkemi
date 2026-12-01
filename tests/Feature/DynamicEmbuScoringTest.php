<?php

use App\Enums\RefereeCourtRole;
use App\Models\Event;
use App\Models\EventCourt;
use App\Models\EventMatchCategory;
use App\Models\Referee;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use App\Models\User;
use App\Services\Panitera\EmbuScoreCalculator;
use App\Services\Referee\EmbuRefereeScoreService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('embu score calculator sums all 3 scores for festival 3-judge panel', function () {
    $calculator = new EmbuScoreCalculator;

    // 3 judges: 85.0, 86.0, 84.0 -> Total = 85 + 86 + 84 = 255.0 (duration 80s, within 60-90s for Usia Dini)
    $result = $calculator->calculate([85.0, 86.0, 84.0], 80, 'Embu Usia Dini');

    expect($result['middle_score'])->toBe(255.0)
        ->and($result['final_score'])->toBe(255.0)
        ->and($result['is_disqualified'])->toBeFalse();

    // 5 judges: 80, 85, 86, 84, 90 -> Drops 80 & 90 -> Total = 85 + 86 + 84 = 255.0
    $result5 = $calculator->calculate([80.0, 85.0, 86.0, 84.0, 90.0], 120, 'Embu Standar');

    expect($result5['middle_score'])->toBe(255.0)
        ->and($result5['final_score'])->toBe(255.0);
});

test('embu referee score service resolves submitted status for 4-composition match with 8 aspects', function () {
    $event = Event::create([
        'name' => 'Festival Event Embu Dynamic',
        'slug' => 'festival-event-embu-dynamic',
        'tenant_subdomain' => 'festival-event-embu-dynamic',
        'venue' => 'Maspion Square',
        'city' => 'Surabaya',
        'start_date' => '2026-12-20',
        'end_date' => '2026-12-21',
        'competition_mode' => Event::CompetitionModeFestival,
    ]);

    $court = EventCourt::create([
        'event_id' => $event->id,
        'name' => 'Court A',
        'order' => 1,
    ]);

    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Embu Tandoku Usia Dini (4 Komposisi)',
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
    ]);

    $match = TournamentMatch::create([
        'tournament_drawing_id' => $drawing->id,
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'event_court_id' => $court->id,
        'phase' => 'pool_stage',
        'round_label' => 'Pool A - Giliran 1',
        'pool' => 'Pool A',
        'match_sequence' => 1,
        'metadata' => [
            'embu_composition_count' => 4,
        ],
    ]);

    $user = User::factory()->create();
    $referee = Referee::create([
        'name' => 'Sensei Wasit 1',
        'user_id' => $user->id,
        'license_number' => 'REF-001-FEST',
        'dan_grade' => 'Dan 3',
    ]);

    $scoreService = app(EmbuRefereeScoreService::class);

    // Provide 4 technique aspects + 4 expression aspects = 8 aspects
    $aspectScores = [
        'goho_attack' => 8,
        'goho_defense' => 8,
        'goho_counter' => 9,
        'juho_escape' => 8,
        // Juho lock and ground left null because this is 4-composition match
        'juho_lock_throw' => null,
        'juho_ground' => null,
        // 4 Expression aspects
        'expression_sequence' => 8,
        'expression_stance' => 9,
        'expression_spirit' => 9,
        'expression_breath_zanshin' => 8,
    ];

    $judgeScore = $scoreService->save(
        match: $match,
        court: $court,
        referee: $referee,
        user: $user,
        role: RefereeCourtRole::Chief,
        aspectScores: $aspectScores,
        violationPenalties: null,
        signature: 'data:image/png;base64,mockSign',
        notes: null,
        status: 'submitted'
    );

    expect($judgeScore->status)->toBe('submitted')
        ->and((float) $judgeScore->technique_subtotal)->toBe(33.0) // 8 + 8 + 9 + 8 = 33
        ->and((float) $judgeScore->expression_subtotal)->toBe(34.0) // 8 + 9 + 9 + 8 = 34
        ->and((float) $judgeScore->total_score)->toBe(67.0) // 33 + 34 = 67
        ->and($judgeScore->completed_items)->toBe(8);
});
