<?php

use App\Models\Arbitrator;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\Contingent;
use App\Models\EmbuTeamTechnique;
use App\Models\Event;
use App\Models\Official;
use App\Models\Registration;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('seed koni dummy command can run on event, seed full dummy data, and cleanly reset', function () {
    $event = Event::create([
        'name' => 'Kejuaraan Shorinji Kempo Festival Test',
        'slug' => 'piala-koni-surabaya-test',
        'venue' => 'Maspion Square Surabaya',
        'city' => 'Kota Surabaya',
        'start_date' => '2026-12-20',
        'end_date' => '2026-12-21',
        'status' => 'open_registration',
        'is_active' => true,
    ]);

    $event->courts()->create(['name' => 'Court A (Matras 1)', 'order' => 1, 'is_active' => true]);
    $event->courts()->create(['name' => 'Court B (Matras 2)', 'order' => 2, 'is_active' => true]);

    $ageCat = $event->ageCategories()->create([
        'name' => '6 - 8 Tahun',
        'min_age' => 6,
        'max_age' => 8,
        'order' => 1,
        'is_active' => true,
    ]);

    $event->matchCategories()->create([
        'name' => 'Embu Tandoku Kyu 8 4 Komposisi',
        'type' => 'embu',
        'gender' => 'male',
        'age_category_id' => $ageCat->id,
        'max_athletes_per_team' => 1,
        'embu_composition_count' => 4,
        'order' => 1,
        'is_active' => true,
    ]);

    $this->artisan('perkemi:seed-koni-dummy', ['--event' => $event->slug])
        ->assertSuccessful();

    expect(Contingent::where('event_id', $event->id)->where('name', 'like', '[DUMMY KONI]%')->count())
        ->toBe(12)
        ->and(EmbuTeamTechnique::where('event_id', $event->id)->count())
        ->toBe(12 * 4) // 12 contingents * 4 compositions
        ->and(Registration::where('event_id', $event->id)->count())
        ->toBe(12)
        ->and(Official::whereHas('contingent', fn ($q) => $q->where('event_id', $event->id))->count())
        ->toBe(24)
        ->and(
            AthleteMatchCategoryEntry::where('event_id', $event->id)
                ->selectRaw('athlete_id, count(*) as total')
                ->groupBy('athlete_id')
                ->get()
                ->max('total')
        )
        ->toBeLessThanOrEqual(3);

    // Test Reset
    $this->artisan('perkemi:seed-koni-dummy', ['--reset' => true, '--event' => $event->slug])
        ->assertSuccessful();

    expect(Contingent::where('event_id', $event->id)->count())->toBe(0)
        ->and(EmbuTeamTechnique::where('event_id', $event->id)->count())->toBe(0)
        ->and(Registration::where('event_id', $event->id)->count())->toBe(0)
        ->and(Arbitrator::where('license_number', 'like', 'KONI-ARB-%')->count())->toBe(0);
});
