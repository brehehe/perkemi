<?php

use App\Events\DashboardSummaryUpdated;
use App\Models\Contingent;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\Registration;
use App\Models\Role;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use App\Models\User;
use App\Services\Admin\DashboardMetricsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event as EventFacade;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

test('admin dashboard can be rendered with complete stats and props', function () {
    $user = User::factory()->create();
    $contingent = Contingent::create([
        'user_id' => $user->id,
        'name' => 'Dojo Garuda Sakti Surabaya',
        'city' => 'Kota Surabaya',
        'manager_name' => 'Sensei Budi Santoso',
        'phone' => '081234567890',
        'address' => 'Jl. Pemuda No. 45 Surabaya',
        'status' => 'verified',
    ]);

    Registration::create([
        'contingent_id' => $contingent->id,
        'registration_number' => 'REG-2026-0001',
        'status' => 'verified',
        'total_amount' => 1500000,
        'final_amount' => 1500000,
    ]);

    $response = $this->actingAs($user)->get('/admin/dashboard');

    $response->assertStatus(200);
    $response->assertInertia(fn (Assert $page) => $page
        ->component('Admin/Dashboard')
        ->missing('dashboardSummary')
        ->missing('dashboardDetail')
        ->missing('latestRegistrations')
        ->loadDeferredProps('dashboard-summary', fn (Assert $deferred) => $deferred
            ->has('dashboardSummary.stats')
            ->has('dashboardSummary.statusBreakdown')
            ->has('dashboardSummary.medalStats')
            ->where('dashboardSummary.operations.mode', 'global'))
        ->reloadOnly('dashboardDetail', fn (Assert $detail) => $detail
            ->has('dashboardDetail.latestContingents')
            ->has('dashboardDetail.medalDistribution')
            ->has('dashboardDetail.todaySchedules')
            ->has('dashboardDetail.latestActivities'))
        ->reloadOnly('latestRegistrations', fn (Assert $registrations) => $registrations
            ->has('latestRegistrations.data', 1))
    );
});

test('dashboard reports a failed deferred summary without failing the page response', function () {
    $user = User::factory()->create();
    $this->actingAs($user);
    $version = $this->get(route('admin.dashboard'))->inertiaPage()['version'];

    $this->mock(DashboardMetricsService::class)
        ->shouldReceive('getStats')
        ->once()
        ->andThrow(new RuntimeException('Summary unavailable'));

    $this->get(route('admin.dashboard'), [
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $version,
        'X-Inertia-Partial-Component' => 'Admin/Dashboard',
        'X-Inertia-Partial-Data' => 'dashboardSummary',
    ])
        ->assertOk()
        ->assertJsonPath('rescuedProps.0', 'dashboardSummary')
        ->assertJsonMissingPath('props.dashboardSummary');
});

test('admin dashboard can filter registrations by search term', function () {
    $user = User::factory()->create();
    $contingent = Contingent::create([
        'user_id' => $user->id,
        'name' => 'Dojo Rajawali Sidoarjo',
        'city' => 'Kabupaten Sidoarjo',
        'manager_name' => 'Sensei Dewi',
        'phone' => '081234567891',
        'address' => 'Jl. Pahlawan Sidoarjo',
        'status' => 'verified',
    ]);

    Registration::create([
        'contingent_id' => $contingent->id,
        'registration_number' => 'REG-SDA-099',
        'status' => 'pending',
        'total_amount' => 750000,
        'final_amount' => 750000,
    ]);

    $response = $this->actingAs($user)->get('/admin/dashboard?search=Rajawali');

    $response->assertStatus(200);
    $response->assertInertia(fn (Assert $page) => $page
        ->component('Admin/Dashboard')
        ->where('filters.search', 'Rajawali')
        ->missing('latestRegistrations')
        ->reloadOnly('latestRegistrations', fn (Assert $registrations) => $registrations
            ->has('latestRegistrations.data', 1)
            ->where('latestRegistrations.data.0.registration_number', 'REG-SDA-099'))
    );
});

test('dashboard registration pagination keeps a stable order when arrival times match', function () {
    $user = User::factory()->create();
    $contingent = Contingent::create([
        'user_id' => $user->id,
        'name' => 'Dojo Registrasi',
        'city' => 'Surabaya',
        'manager_name' => 'Pengurus Dojo',
        'phone' => '081234567890',
        'address' => 'Surabaya',
        'status' => 'verified',
    ]);
    $this->freezeSecond();
    $ids = collect(range(1, 6))->map(fn (int $number) => Registration::create([
        'contingent_id' => $contingent->id,
        'registration_number' => "REG-STABLE-{$number}",
        'status' => 'pending',
    ])->id)->sortDesc()->values();

    $this->actingAs($user);

    foreach ([1, 2] as $pageNumber) {
        $this->get(route('admin.dashboard', ['page' => $pageNumber]))
            ->assertInertia(fn (Assert $page) => $page
                ->reloadOnly('latestRegistrations', fn (Assert $registrations) => $registrations
                    ->where('latestRegistrations.current_page', $pageNumber)
                    ->where('latestRegistrations.total', 6)
                    ->where('latestRegistrations.data', fn ($rows) => collect($rows)->pluck('id')->all()
                        === $ids->forPage($pageNumber, 5)->values()->all())));
    }
});

test('dashboard event and global modes expose isolated operational priorities', function () {
    Role::firstOrCreate(['name' => 'Super Admin', 'guard_name' => 'web']);
    $admin = User::factory()->create();
    $admin->assignRole('Super Admin');
    $event = Event::create([
        'name' => 'Kejurnas Operasional',
        'slug' => 'kejurnas-operasional',
        'venue' => 'GOR Utama',
        'city' => 'Jakarta',
        'start_date' => '2026-11-01',
        'end_date' => '2026-11-03',
        'is_active' => true,
    ]);
    $otherEvent = Event::create([
        'name' => 'Kejurda Pembanding',
        'slug' => 'kejurda-pembanding',
        'venue' => 'GOR Pembanding',
        'city' => 'Bandung',
        'start_date' => '2026-12-01',
        'end_date' => '2026-12-03',
        'is_active' => true,
    ]);
    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Randori Putra 60 kg',
        'type' => 'randori',
        'gender' => 'male',
        'is_active' => true,
    ]);
    $drawing = TournamentDrawing::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'status' => 'generated',
    ]);
    TournamentMatch::create([
        'tournament_drawing_id' => $drawing->id,
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'phase' => 'final',
        'round_label' => 'Final',
        'match_sequence' => 1,
        'is_bye' => false,
    ]);

    $this->actingAs($admin)
        ->get(route('admin.dashboard', ['event_id' => $event->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('activeEvent.id', $event->id)
            ->loadDeferredProps('dashboard-summary', fn (Assert $deferred) => $deferred
                ->where('dashboardSummary.operations.mode', 'event')
                ->where('dashboardSummary.operations.schedule.unscheduled_matches', 1)
                ->where('dashboardSummary.operations.focus.action_url', '/admin/pertandingan/jadwal?event_id='.$event->id)));

    $this->actingAs($admin)
        ->get(route('admin.dashboard', ['event_id' => 'all']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('activeEvent', null)
            ->has('eventOptions', 2)
            ->loadDeferredProps('dashboard-summary', fn (Assert $deferred) => $deferred
                ->where('dashboardSummary.operations.mode', 'global')
                ->has('dashboardSummary.operations.events', 2)
                ->where('dashboardSummary.operations.events.0.id', $event->id)
                ->where('dashboardSummary.operations.events.0.unscheduled_matches', 1)
                ->where('dashboardSummary.operations.events.1.id', $otherEvent->id)));
});

test('event staff dashboard only lists assigned events and exposes a realtime channel', function () {
    Role::firstOrCreate(['name' => 'Arbitrase', 'guard_name' => 'web']);
    $user = User::factory()->create();
    $user->assignRole('Arbitrase');
    $assignedEvent = Event::create([
        'name' => 'Event Arbitrase',
        'slug' => 'event-arbitrase',
        'venue' => 'GOR Arbitrase',
        'city' => 'Surabaya',
        'start_date' => '2026-11-01',
        'end_date' => '2026-11-03',
        'is_active' => true,
    ]);
    $otherEvent = Event::create([
        'name' => 'Event Lain',
        'slug' => 'event-lain',
        'venue' => 'GOR Lain',
        'city' => 'Malang',
        'start_date' => '2026-12-01',
        'end_date' => '2026-12-03',
    ]);
    $assignedEvent->users()->attach($user, ['access_role' => Event::AccessRoleStaff]);

    $this->actingAs($user)
        ->get('/admin/dashboard?event_id='.$assignedEvent->id)
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Dashboard')
            ->where('activeEvent.id', $assignedEvent->id)
            ->has('eventOptions', 1)
            ->where('eventOptions.0.id', $assignedEvent->id)
            ->where('realtime.channel', "event.{$assignedEvent->id}.dashboard")
            ->where('realtime.event', '.dashboard.summary.updated'));

    $this->actingAs($user)
        ->get('/admin/dashboard?event_id='.$otherEvent->id)
        ->assertNotFound();
});

test('dashboard summary broadcasts a lightweight refresh signal after event data changes', function () {
    EventFacade::fake([DashboardSummaryUpdated::class]);
    $event = Event::create([
        'name' => 'Event Live',
        'slug' => 'event-live',
        'venue' => 'GOR Live',
        'city' => 'Surabaya',
        'start_date' => '2026-11-01',
        'end_date' => '2026-11-03',
    ]);
    $user = User::factory()->create();

    Contingent::create([
        'event_id' => $event->id,
        'user_id' => $user->id,
        'name' => 'Kontingen Live',
        'city' => 'Surabaya',
        'manager_name' => 'Manajer Live',
        'phone' => '081234567890',
    ]);

    EventFacade::assertDispatched(
        DashboardSummaryUpdated::class,
        fn (DashboardSummaryUpdated $updated): bool => $updated->eventId === $event->id,
    );
});

test('dashboard data changes invalidate event and global metric caches', function () {
    EventFacade::fake([DashboardSummaryUpdated::class]);
    $event = Event::create([
        'name' => 'Event Cache',
        'slug' => 'event-cache',
        'venue' => 'GOR Cache',
        'city' => 'Surabaya',
        'start_date' => '2026-11-01',
        'end_date' => '2026-11-03',
    ]);
    $user = User::factory()->create();

    Cache::put("dashboard:stats:{$event->id}", ['stale' => true], 60);
    Cache::put('dashboard:stats:global', ['stale' => true], 60);
    Cache::put("dashboard:operations:{$event->id}", ['stale' => true], 60);
    Cache::put('dashboard:event-overview:global', ['stale' => true], 60);

    Contingent::create([
        'event_id' => $event->id,
        'user_id' => $user->id,
        'name' => 'Kontingen Cache',
        'city' => 'Surabaya',
        'manager_name' => 'Manajer Cache',
        'phone' => '081234567890',
    ]);

    expect(Cache::has("dashboard:stats:{$event->id}"))->toBeFalse()
        ->and(Cache::has('dashboard:stats:global'))->toBeFalse()
        ->and(Cache::has("dashboard:operations:{$event->id}"))->toBeFalse()
        ->and(Cache::has('dashboard:event-overview:global'))->toBeFalse();
});

test('match timer updates do not invalidate dashboard caches', function () {
    EventFacade::fake([DashboardSummaryUpdated::class]);
    $event = Event::create([
        'name' => 'Event Timer',
        'slug' => 'event-timer',
        'venue' => 'GOR Timer',
        'city' => 'Surabaya',
        'start_date' => '2026-11-01',
        'end_date' => '2026-11-03',
    ]);
    $category = EventMatchCategory::create([
        'event_id' => $event->id,
        'name' => 'Randori Timer',
        'type' => 'randori',
        'gender' => 'male',
        'is_active' => true,
    ]);
    $drawing = TournamentDrawing::create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'status' => 'generated',
    ]);
    $match = TournamentMatch::create([
        'tournament_drawing_id' => $drawing->id,
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'phase' => 'final',
        'round_label' => 'Final',
        'match_sequence' => 1,
        'is_bye' => false,
    ]);

    Cache::put("dashboard:operations:{$event->id}", ['fresh' => true], 60);
    EventFacade::fake([DashboardSummaryUpdated::class]);

    $match->update(['timer_elapsed_seconds' => 15]);

    expect(Cache::has("dashboard:operations:{$event->id}"))->toBeTrue();
    EventFacade::assertNotDispatched(DashboardSummaryUpdated::class);
});

test('portal accounts are redirected from admin dashboard to their own dashboard', function () {
    Role::firstOrCreate(['name' => 'kontingen', 'guard_name' => 'web']);
    Role::firstOrCreate(['name' => 'Wasit', 'guard_name' => 'web']);

    $contingentUser = User::factory()->create();
    $contingentUser->assignRole('kontingen');
    $refereeUser = User::factory()->create();
    $refereeUser->assignRole('Wasit');

    $this->actingAs($contingentUser)
        ->get('/admin/dashboard')
        ->assertRedirect(route('kontingen.registrasi'));

    $this->actingAs($refereeUser)
        ->get('/admin/dashboard')
        ->assertRedirect(route('wasit.portal'));
});
