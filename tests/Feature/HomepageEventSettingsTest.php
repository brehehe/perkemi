<?php

use App\Enums\EventStatus;
use App\Models\Event;
use App\Models\Role;
use App\Models\SiteSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

function homepageEvent(array $attributes = []): Event
{
    return Event::query()->create(array_merge([
        'name' => 'POPDA Jatim 2026',
        'slug' => 'popda-jatim-2026',
        'venue' => 'SMKN 1 Geneng',
        'city' => 'Ngawi',
        'start_date' => '2026-11-06',
        'end_date' => '2026-11-09',
        'status' => EventStatus::OpenRegistration,
        'is_active' => true,
        'is_paid' => false,
    ], $attributes));
}

test('default homepage mode keeps the existing landing page', function () {
    SiteSetting::query()->create(['home_landing_mode' => SiteSetting::HomeDefault]);
    homepageEvent(['slug' => 'today', 'start_date' => today(), 'end_date' => today()]);
    homepageEvent(['slug' => 'future', 'start_date' => today()->addDay(), 'end_date' => today()->addDays(2)]);
    homepageEvent(['slug' => 'past', 'start_date' => today()->subDays(2), 'end_date' => today()->subDay()]);
    homepageEvent(['slug' => 'draft', 'status' => EventStatus::Draft]);

    $this->get('/?status=ongoing')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('Welcome')
        ->where('statusCounts', ['all' => 3, 'upcoming' => 1, 'ongoing' => 1, 'completed' => 1])
        ->has('events.data', 1)
        ->where('events.data.0.slug', 'today'));
});

test('featured event mode renders the selected event landing at the homepage', function () {
    $event = homepageEvent();
    SiteSetting::query()->create([
        'home_landing_mode' => SiteSetting::HomeFeaturedEvent,
        'featured_event_id' => $event->id,
    ]);

    $this->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('Public/Event/Show')
        ->where('event.id', $event->id)
        ->where('event.is_paid', false)
        ->where('isHomepage', true));
});

test('admin can choose the homepage event mode', function () {
    $role = Role::query()->create(['name' => 'Super Admin', 'guard_name' => 'web']);
    $admin = User::factory()->create();
    $admin->assignRole($role);
    $event = homepageEvent();

    $this->actingAs($admin)->put('/admin/master/event/homepage-settings', [
        'home_landing_mode' => SiteSetting::HomeFeaturedEvent,
        'featured_event_id' => $event->id,
    ])->assertRedirect();

    $this->assertDatabaseHas('site_settings', [
        'id' => 1,
        'home_landing_mode' => SiteSetting::HomeFeaturedEvent,
        'featured_event_id' => $event->id,
    ]);
});
