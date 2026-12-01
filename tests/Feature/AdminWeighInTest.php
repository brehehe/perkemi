<?php

use App\Enums\PaymentStatus;
use App\Enums\RegistrationStatus;
use App\Events\PaniteraMatchStateUpdated;
use App\Models\Athlete;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\Contingent;
use App\Models\Event;
use App\Models\EventCourt;
use App\Models\EventMatchCategory;
use App\Models\Registration;
use App\Models\Role;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use App\Models\User;
use App\Services\TournamentDrawingGenerator;
use App\Services\WeighInService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event as EventFacade;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    Role::firstOrCreate(['name' => 'Super Admin', 'guard_name' => 'web']);
    Role::firstOrCreate(['name' => 'Admin', 'guard_name' => 'web']);
});

function makeTestContingent(string $name = 'Kota Surabaya', string $city = 'Surabaya'): Contingent
{
    return Contingent::create([
        'user_id' => User::factory()->create()->id,
        'name' => $name,
        'city' => $city,
        'manager_name' => 'Manager '.$name,
        'phone' => '081234567890',
    ]);
}

test('admin can view weigh-in station with statistics and categories', function () {
    $admin = User::factory()->create();
    $admin->assignRole('Super Admin');

    $event = Event::create([
        'name' => 'Kejurda Kempo 2026',
        'slug' => 'kejurda-kempo-2026',
        'venue' => 'GOR Kertajaya',
        'city' => 'Surabaya',
        'start_date' => '2026-10-01',
        'end_date' => '2026-10-03',
        'is_active' => true,
    ]);

    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Randori Dewasa Putra 60-65 kg',
        'type' => 'randori',
        'gender' => 'male',
        'min_weight' => 60.0,
        'max_weight' => 65.0,
        'is_active' => true,
    ]);

    EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Randori Kosong Tanpa Peserta',
        'type' => 'randori',
        'gender' => 'male',
        'min_weight' => 50.0,
        'max_weight' => 55.0,
        'is_active' => true,
    ]);

    $contingent = makeTestContingent();
    $athlete = Athlete::create([
        'contingent_id' => $contingent->id,
        'name' => 'Kenshi Test',
        'gender' => 'male',
    ]);
    AthleteMatchCategoryEntry::create([
        'event_id' => $event->id,
        'athlete_id' => $athlete->id,
        'event_match_category_id' => $category->id,
    ]);

    $this->actingAs($admin)
        ->get(route('admin.pertandingan.weigh-in.index', ['event_id' => $event->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Tournament/WeighIn')
            ->where('event.id', $event->id)
            ->has('categories', 1)
            ->has('overallStats')
            ->where('overallStats.total', 1)
        );

    $secondCategory = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Randori Putra 65-70 kg',
        'type' => 'randori',
        'gender' => 'male',
        'is_active' => true,
    ]);
    for ($number = 1; $number <= 25; $number++) {
        $entrant = Athlete::create([
            'contingent_id' => $contingent->id,
            'name' => "Kenshi Putra {$number}",
            'gender' => 'male',
        ]);
        AthleteMatchCategoryEntry::create([
            'event_id' => $event->id,
            'athlete_id' => $entrant->id,
            'event_match_category_id' => $secondCategory->id,
        ]);
    }

    $this->get(route('admin.pertandingan.weigh-in.index', ['event_id' => $event->id, 'category_id' => 'all']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('selectedCategory', null)
            ->where('filters.category_id', 'all')
            ->has('entries', 25)
            ->where('entriesPagination.total', 26)
            ->where('entriesPagination.last_page', 2));

    $this->get(route('admin.pertandingan.weigh-in.index', ['event_id' => $event->id, 'category_id' => 'all', 'page' => 2]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('entriesPagination.current_page', 2)
            ->has('entries', 1));

    $entry = AthleteMatchCategoryEntry::query()->whereBelongsTo($category, 'matchCategory')->firstOrFail();
    $entry->update(['weigh_in_status' => 'failed']);
    $this->get(route('admin.pertandingan.weigh-in.index', ['event_id' => $event->id, 'status' => 'disqualified']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('entries', 1)
            ->where('entries.0.id', $entry->id));

    $this->get(route('admin.pertandingan.weigh-in.index', ['event_id' => $event->id, 'category_id' => fake()->uuid()]))
        ->assertNotFound();
});

test('operator can record weigh-in and status is evaluated correctly', function () {
    $admin = User::factory()->create();
    $admin->assignRole('Super Admin');

    $event = Event::create([
        'name' => 'Kejurda Kempo 2026',
        'slug' => 'kejurda-kempo-2026',
        'venue' => 'GOR Kertajaya',
        'city' => 'Surabaya',
        'start_date' => '2026-10-01',
        'end_date' => '2026-10-03',
        'is_active' => true,
    ]);

    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Randori Dewasa Putra 60-65 kg',
        'type' => 'randori',
        'gender' => 'male',
        'min_weight' => 60.0,
        'max_weight' => 65.0,
        'is_active' => true,
    ]);

    $contingent = makeTestContingent('Kota Surabaya', 'Surabaya');

    $athlete = Athlete::create([
        'name' => 'Budi Santoso',
        'gender' => 'male',
        'contingent_id' => $contingent->id,
        'weight' => 62.0,
    ]);

    $entry = AthleteMatchCategoryEntry::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'athlete_id' => $athlete->id,
        'weigh_in_status' => 'pending',
    ]);

    // 1. Valid weight: 63.5 kg -> passed
    $this->actingAs($admin)
        ->post(route('admin.pertandingan.weigh-in.update', $entry), [
            'actual_weight' => 63.5,
            'weigh_in_notes' => 'Pakaian tanding standar',
        ])
        ->assertRedirect();

    $entry->refresh();
    expect($entry->weigh_in_status)->toBe('passed')
        ->and((float) $entry->actual_weight)->toBe(63.5)
        ->and((float) $entry->athlete->fresh()->weight)->toBe(63.5);

    // 2. Overweight: 66.2 kg -> overweight
    $this->actingAs($admin)
        ->post(route('admin.pertandingan.weigh-in.update', $entry), [
            'actual_weight' => 66.2,
        ])
        ->assertRedirect();

    $entry->refresh();
    expect($entry->weigh_in_status)->toBe('overweight');

    // 3. Underweight: 58.5 kg -> underweight
    $this->actingAs($admin)
        ->post(route('admin.pertandingan.weigh-in.update', $entry), [
            'actual_weight' => 58.5,
        ])
        ->assertRedirect();

    $entry->refresh();
    expect($entry->weigh_in_status)->toBe('underweight');
});

test('weigh-in batch keeps changes within the selected event', function () {
    $admin = User::factory()->create();
    $admin->assignRole('Super Admin');

    $makeEntry = function (string $slug): AthleteMatchCategoryEntry {
        $event = Event::create([
            'name' => $slug,
            'slug' => $slug,
            'venue' => 'GOR Kertajaya',
            'city' => 'Surabaya',
            'start_date' => '2026-10-01',
            'end_date' => '2026-10-03',
        ]);
        $category = EventMatchCategory::create([
            'event_id' => $event->id,
            'name' => 'Randori 60–65 kg',
            'type' => 'randori',
            'gender' => 'male',
            'is_active' => true,
        ]);
        $athlete = Athlete::create([
            'name' => 'Atlet '.$slug,
            'gender' => 'male',
            'contingent_id' => makeTestContingent()->id,
        ]);

        return AthleteMatchCategoryEntry::create([
            'event_id' => $event->id,
            'event_match_category_id' => $category->id,
            'athlete_id' => $athlete->id,
        ]);
    };

    $entry = $makeEntry('timbang-utama');
    $other = $makeEntry('timbang-lain');
    $localItem = ['id' => $entry->id, 'actual_weight' => 62.0];
    $otherItem = ['id' => $other->id, 'actual_weight' => 63.0];
    $this->actingAs($admin);

    $this->post(route('admin.pertandingan.weigh-in.batch'), [
        'event_id' => $entry->event_id,
        'entries' => [$localItem, $otherItem],
    ])->assertNotFound();
    expect($entry->fresh()->actual_weight)->toBeNull()->and($other->fresh()->actual_weight)->toBeNull();

    $this->post(route('admin.pertandingan.weigh-in.update', $other), [
        'event_id' => $entry->event_id,
        'actual_weight' => 63.0,
    ])->assertNotFound();

    $this->get(route('admin.pertandingan.weigh-in.export', [
        'event_id' => $entry->event_id,
        'category_id' => $other->event_match_category_id,
    ]))->assertNotFound();

    $this->post(route('admin.pertandingan.weigh-in.batch'), [
        'event_id' => $entry->event_id,
        'entries' => [$localItem],
    ])->assertRedirect()->assertSessionHasNoErrors();
    expect((float) $entry->fresh()->actual_weight)->toBe(62.0)->and($other->fresh()->actual_weight)->toBeNull();
});

test('locked category prevents weigh-in modifications unless unlocked', function () {
    $admin = User::factory()->create();
    $admin->assignRole('Super Admin');

    $event = Event::create([
        'name' => 'Kejurda Kempo 2026',
        'slug' => 'kejurda-kempo-2026',
        'venue' => 'GOR Kertajaya',
        'city' => 'Surabaya',
        'start_date' => '2026-10-01',
        'end_date' => '2026-10-03',
        'is_active' => true,
    ]);

    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Randori Dewasa Putra 60-65 kg',
        'type' => 'randori',
        'gender' => 'male',
        'min_weight' => 60.0,
        'max_weight' => 65.0,
        'is_active' => true,
    ]);

    $contingent = makeTestContingent('Kota Surabaya', 'Surabaya');

    $athlete = Athlete::create([
        'name' => 'Budi Santoso',
        'gender' => 'male',
        'contingent_id' => $contingent->id,
    ]);

    $entry = AthleteMatchCategoryEntry::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'athlete_id' => $athlete->id,
        'weigh_in_status' => 'pending',
    ]);

    $staff = User::factory()->create();
    $event->users()->attach($staff, ['access_role' => Event::AccessRoleStaff]);
    $entry->update(['weigh_in_by' => $staff->id]);
    $entry->load('matchCategory');

    $this->actingAs($admin)
        ->post(route('admin.pertandingan.weigh-in.lock', $category))
        ->assertRedirect();

    expect($category->fresh()->weigh_in_locked_at)->not->toBeNull()
        ->and($entry->fresh()->weigh_in_by)->toBe($staff->id);
    expect(fn () => app(WeighInService::class)->recordWeighIn($entry, 62.0, null, $staff->id))
        ->toThrow(ValidationException::class);

    $this->actingAs($staff)
        ->get(route('admin.pertandingan.weigh-in.index', ['event_id' => $event->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('canManageWeighIn', true)
            ->where('isSuperOrAdmin', false));
    $this->post(route('admin.pertandingan.weigh-in.unlock', $category))->assertForbidden();
    $this->post(route('admin.pertandingan.weigh-in.update', $entry), [
        'actual_weight' => 62.0,
        'force_override' => true,
    ])->assertForbidden();

    // Attempt to update entry while locked -> throws validation error
    $this->actingAs($admin)
        ->post(route('admin.pertandingan.weigh-in.update', $entry), [
            'actual_weight' => 62.0,
        ])
        ->assertSessionHasErrors(['weigh_in']);

    // Unlock category
    $this->actingAs($admin)
        ->post(route('admin.pertandingan.weigh-in.unlock', $category))
        ->assertRedirect();

    $category->refresh();
    expect($category->weigh_in_locked_at)->toBeNull();

    // Now update succeeds
    $this->actingAs($admin)
        ->post(route('admin.pertandingan.weigh-in.update', $entry), [
            'actual_weight' => 62.0,
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    expect($entry->fresh()->weigh_in_status)->toBe('passed');
});

test('drawing generator includes pending weigh-in but excludes overweight/underweight', function () {
    $event = Event::create([
        'name' => 'Kejurda Drawing 2026',
        'slug' => 'kejurda-drawing-2026',
        'venue' => 'GOR Kertajaya',
        'city' => 'Surabaya',
        'start_date' => '2026-10-01',
        'end_date' => '2026-10-03',
        'is_active' => true,
    ]);

    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Randori Dewasa Putra 60-65 kg',
        'type' => 'randori',
        'gender' => 'male',
        'min_weight' => 60.0,
        'max_weight' => 65.0,
        'is_active' => true,
    ]);

    $contingentA = makeTestContingent('Kota Surabaya', 'Surabaya');
    $contingentB = makeTestContingent('Kota Malang', 'Malang');

    // Verified registrations
    Registration::create([
        'event_id' => $event->id,
        'contingent_id' => $contingentA->id,
        'registration_number' => 'REG-A-01',
        'status' => RegistrationStatus::Verified,
        'payment_status' => PaymentStatus::Verified,
    ]);
    Registration::create([
        'event_id' => $event->id,
        'contingent_id' => $contingentB->id,
        'registration_number' => 'REG-B-01',
        'status' => RegistrationStatus::Verified,
        'payment_status' => PaymentStatus::Verified,
    ]);

    $athlete1 = Athlete::create(['name' => 'Kenshi 1 (Pending)', 'gender' => 'male', 'contingent_id' => $contingentA->id]);
    $athlete2 = Athlete::create(['name' => 'Kenshi 2 (Passed)', 'gender' => 'male', 'contingent_id' => $contingentB->id]);
    $athlete3 = Athlete::create(['name' => 'Kenshi 3 (Overweight)', 'gender' => 'male', 'contingent_id' => $contingentA->id]);

    // Athlete 1: belum ditimbang (pending) -> Skenario 1: TETAP DIUNDI
    AthleteMatchCategoryEntry::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'athlete_id' => $athlete1->id,
        'weigh_in_status' => 'pending',
    ]);

    // Athlete 2: lolos timbang (passed) -> TETAP DIUNDI
    AthleteMatchCategoryEntry::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'athlete_id' => $athlete2->id,
        'weigh_in_status' => 'passed',
        'actual_weight' => 63.0,
    ]);

    // Athlete 3: gagal timbang (overweight) -> Skenario 2: DIBATALKAN DARI UNDIAN
    AthleteMatchCategoryEntry::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'athlete_id' => $athlete3->id,
        'weigh_in_status' => 'overweight',
        'actual_weight' => 68.0,
    ]);

    $generator = app(TournamentDrawingGenerator::class);
    $participants = $generator->participantsFor($event, $category);

    expect($participants)->toHaveCount(2)
        ->and($participants->pluck('label')->all())->toContain('Kenshi 1 (Pending)', 'Kenshi 2 (Passed)')
        ->and($participants->pluck('label')->all())->not->toContain('Kenshi 3 (Overweight)');
});

test('syncMatchDisqualifications flags bracket and applies WO when match is ready', function () {
    $event = Event::create([
        'name' => 'Kejurda Drawing 2026',
        'slug' => 'kejurda-drawing-2026',
        'venue' => 'GOR Kertajaya',
        'city' => 'Surabaya',
        'start_date' => '2026-10-01',
        'end_date' => '2026-10-03',
        'is_active' => true,
    ]);

    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Randori Dewasa Putra 60-65 kg',
        'type' => 'randori',
        'gender' => 'male',
        'min_weight' => 60.0,
        'max_weight' => 65.0,
        'is_active' => true,
    ]);

    $court = EventCourt::create([
        'event_id' => $event->id,
        'name' => 'Tatami WO',
        'court_number' => 1,
        'is_active' => true,
    ]);

    $contingentA = makeTestContingent('Surabaya', 'Surabaya');
    $contingentB = makeTestContingent('Malang', 'Malang');

    $redAthlete = Athlete::create(['name' => 'Kenshi Merah', 'gender' => 'male', 'contingent_id' => $contingentA->id]);
    $blueAthlete = Athlete::create(['name' => 'Kenshi Putih', 'gender' => 'male', 'contingent_id' => $contingentB->id]);

    $redEntry = AthleteMatchCategoryEntry::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'athlete_id' => $redAthlete->id,
        'weigh_in_status' => 'pending',
    ]);

    $blueEntry = AthleteMatchCategoryEntry::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'athlete_id' => $blueAthlete->id,
        'weigh_in_status' => 'passed',
        'actual_weight' => 62.0,
    ]);

    $drawing = TournamentDrawing::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'status' => 'published',
        'bracket_type' => 'single_elimination',
    ]);

    $match = TournamentMatch::create([
        'event_id' => $event->id,
        'event_court_id' => $court->id,
        'tournament_drawing_id' => $drawing->id,
        'event_match_category_id' => $category->id,
        'phase' => 'upper',
        'match_sequence' => 1,
        'round_number' => 1,
        'round_label' => 'Babak Penyisihan',
        'status' => 'ready',
        'timer_status' => 'paused',
        'timer_elapsed_seconds' => 12,
        'timer_elapsed_ms' => 12345,
        'timer_version' => 4,
        'red_entry_id' => $redEntry->id,
        'blue_entry_id' => $blueEntry->id,
        'red_label' => 'Kenshi Merah',
        'blue_label' => 'Kenshi Putih',
        'metadata' => [
            'red' => ['entry_id' => $redEntry->id, 'label' => 'Kenshi Merah'],
            'blue' => ['entry_id' => $blueEntry->id, 'label' => 'Kenshi Putih'],
        ],
    ]);

    $user = User::factory()->create();
    $user->assignRole('Super Admin');
    EventFacade::fake([PaniteraMatchStateUpdated::class]);
    app(WeighInService::class)->recordWeighIn($redEntry, 67.5, 'Overweight Hari-H', $user->id);

    $match->refresh();
    expect($match->status)->toBe('completed')
        ->and($match->metadata['red_weigh_in_disqualified'])->toBeTrue()
        ->and($match->metadata['result']['is_walkover'])->toBeTrue()
        ->and($match->metadata['result']['win_method'])->toBe('walkover_weigh_in')
        ->and($match->metadata['result']['winner_corner'])->toBe('blue')
        ->and($match->timer_status)->toBe('stopped')
        ->and($match->timer_elapsed_ms)->toBe(12345)
        ->and($match->timer_version)->toBe(5);

    EventFacade::assertDispatched(
        PaniteraMatchStateUpdated::class,
        fn (PaniteraMatchStateUpdated $broadcast): bool => $broadcast->matchId === $match->id
            && $broadcast->action === 'weigh_in_walkover'
            && $broadcast->timer['version'] === 5,
    );
});

test('admin can view berita acara export page', function () {
    $admin = User::factory()->create();
    $admin->assignRole('Super Admin');

    $event = Event::create([
        'name' => 'Kejurda Kempo 2026',
        'slug' => 'kejurda-kempo-2026',
        'venue' => 'GOR Kertajaya',
        'city' => 'Surabaya',
        'start_date' => '2026-10-01',
        'end_date' => '2026-10-03',
        'is_active' => true,
    ]);

    $this->actingAs($admin)
        ->get(route('admin.pertandingan.weigh-in.export', ['event_id' => $event->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Tournament/WeighInReport')
            ->where('event.id', $event->id)
            ->has('printed_at')
            ->has('stats')
        );
});
