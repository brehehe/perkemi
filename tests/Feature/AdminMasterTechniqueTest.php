<?php

use App\Models\Kyu;
use App\Models\Technique;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

test('technique search matches names and categories', function () {
    $user = User::factory()->create();
    $nameMatch = Technique::create(['name' => 'Juho Dasar', 'category' => 'Dasar', 'order' => 1]);
    $categoryMatch = Technique::create(['name' => 'Gyakute Gote', 'category' => 'Juho', 'order' => 2]);
    Technique::create(['name' => 'Tsuki', 'category' => 'Goho', 'order' => 3]);

    $this->actingAs($user)->get(route('admin.master.technique.index', ['search' => 'juho']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.search', 'juho')
            ->has('techniques.data', 2)
            ->where('techniques.data.0.id', $nameMatch->id)
            ->where('techniques.data.1.id', $categoryMatch->id));
});

test('admin can create and update a master technique', function () {
    $user = User::factory()->create();
    $kyu = Kyu::create(['name' => 'Kyu 1', 'order' => 1, 'is_active' => true]);

    $this->actingAs($user)->post('/admin/master/technique', [
        'kyu_id' => $kyu->id,
        'name' => 'Gyakute Gote',
        'category' => 'Juho',
        'order' => 1,
        'is_active' => true,
    ])->assertRedirect();

    $technique = Technique::query()->firstOrFail();

    $this->assertDatabaseHas('techniques', ['id' => $technique->id, 'name' => 'Gyakute Gote', 'kyu_id' => $kyu->id]);

    $this->actingAs($user)->put("/admin/master/technique/{$technique->id}", [
        'kyu_id' => $kyu->id,
        'name' => 'Gyakute Gote Dasar',
        'category' => 'Juho',
        'order' => 1,
        'is_active' => true,
    ])->assertRedirect();

    $this->assertDatabaseHas('techniques', ['id' => $technique->id, 'name' => 'Gyakute Gote Dasar']);
});
