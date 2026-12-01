<?php

use App\Enums\TournamentRank;
use App\Models\Athlete;
use App\Models\Contingent;
use App\Models\EmbuJudgeScore;
use App\Models\EmbuScore;
use App\Models\Event;
use App\Models\EventCourt;
use App\Models\EventMatchCategory;
use App\Models\RandoriScore;
use App\Models\Referee;
use App\Models\Role;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use App\Models\TournamentResult;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

test('the report hub exposes every requested report for the selected event', function (string $report): void {
    $user = User::factory()->create();
    $event = reportEvent('hub');

    $this->actingAs($user)
        ->get(route('admin.laporan.index', ['event_id' => $event->id, 'report' => $report]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Report/Index')
            ->where('activeEvent.id', $event->id)
            ->where('dataset.key', $report)
            ->has('reportOptions', 10)
            ->has('dataset.columns')
            ->has('dataset.summary'));
})->with([
    'hasil juara' => 'champions',
    'skor menyeluruh' => 'all-scores',
    'rekap embu' => 'embu-recap',
    'rekap randori' => 'randori-recap',
    'penilaian wasit' => 'referee-scores',
    'analisis per wasit' => 'referee-analysis',
    'rekapitulasi embu' => 'embu-summary',
    'rekap penilaian' => 'scoring-summary',
    'klasemen medali' => 'medal-standings',
    'rekap per nomor pertandingan' => 'category-recap',
]);

test('report navigation bounds rows without truncating the print dataset', function (): void {
    $event = reportEvent('paged');
    $court = EventCourt::query()->create(['event_id' => $event->id, 'name' => 'Court Laporan', 'order' => 1, 'is_active' => true]);
    foreach (range(1, 12) as $number) {
        reportMatch($event, $court, $number === 12 ? 'randori' : 'embu', $number);
    }
    $params = ['event_id' => $event->id, 'report' => 'category-recap'];
    $full = $this->actingAs(User::factory()->create())->get(route('admin.laporan.index', $params))->assertOk();
    $full->assertInertia(fn (Assert $page) => $page
        ->has('dataset.rows', 10)
        ->where('dataset.pagination.total', 12)
        ->where('dataset.summary.0.value', 12));

    $headers = [
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $full->inertiaPage()['version'],
        'X-Inertia-Partial-Component' => 'Admin/Report/Index',
        'X-Inertia-Partial-Data' => 'dataset,filters,rankingMethod,canSubmitRefereeScores',
    ];
    $this->get(route('admin.laporan.index', $params + ['page' => 2]), $headers)->assertOk()
        ->assertJsonCount(2, 'props.dataset.rows')
        ->assertJsonPath('props.dataset.pagination.from', 11)
        ->assertJsonMissingPaths(['props.events', 'props.reportOptions']);
    $this->get(route('admin.laporan.index', $params + ['search' => 'RANDORI', 'page' => 9]), $headers)->assertOk()
        ->assertJsonCount(1, 'props.dataset.rows')
        ->assertJsonPath('props.dataset.pagination.current_page', 1)
        ->assertJsonPath('props.dataset.rows.0.category', 'Randori Laporan 12');

    $this->get(route('admin.laporan.pdf', $params + ['preview' => 1, 'page' => 1]))
        ->assertOk()->assertSee('Randori Laporan 12');
    $this->get(route('admin.laporan.pdf', $params + ['preview' => 1, 'search' => 'RANDORI']))
        ->assertOk()->assertSee('Randori Laporan 12')->assertDontSee('Embu Laporan 1');
});

test('Berita Acara filters podium records by discipline for current and legacy categories', function (): void {
    $event = reportEvent('berita-type');
    $court = EventCourt::query()->create(['event_id' => $event->id, 'name' => 'Court Laporan', 'order' => 1, 'is_active' => true]);
    $embu = reportMatch($event, $court, 'embu', 1);
    $randori = reportMatch($event, $court, 'randori', 2);
    TournamentResult::query()->create([
        'event_id' => $event->id, 'event_match_category_id' => $embu->event_match_category_id,
        'match_category' => 'Embu Laporan 1', 'contingent_name' => 'Tim Embu', 'rank' => TournamentRank::from(1),
    ]);
    TournamentResult::query()->create([
        'event_id' => $event->id, 'match_category' => 'Randori Laporan 2',
        'contingent_name' => 'Tim Randori', 'rank' => TournamentRank::from(1),
    ]);

    $this->actingAs(User::factory()->create())->get(route('admin.laporan.rekap-embu', ['event_id' => $event->id, 'type' => 'randori']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.type', 'randori')
            ->where('recaps.total', 1)
            ->where('recaps.data.0.match_category', $randori->matchCategory->name));
});

test('the report hub keeps the explicitly selected event', function (): void {
    $user = User::factory()->create();
    reportEvent('other');
    $selectedEvent = reportEvent('selected');

    $this->actingAs($user)
        ->get(route('admin.laporan.index', ['event_id' => $selectedEvent->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('activeEvent.id', $selectedEvent->id)
            ->has('events', 2));
});

test('report reads and downloads respect the assigned event on the central host', function (): void {
    $visible = reportEvent('visible');
    $hidden = reportEvent('hidden');
    Role::firstOrCreate(['name' => 'Viewer', 'guard_name' => 'web']);
    $user = User::factory()->create()->assignRole('Viewer');
    $visible->users()->attach($user, ['access_role' => Event::AccessRoleViewer]);

    $this->actingAs($user)->get(route('admin.laporan.index', ['event_id' => $visible->id]))
        ->assertInertia(fn (Assert $page) => $page->has('events', 1)->where('events.0.id', $visible->id));
    foreach (['index', 'export', 'pdf', 'rekap-embu'] as $route) {
        $this->get(route("admin.laporan.{$route}", ['event_id' => $hidden->id]))->assertNotFound();
    }
});

test('the report hub resolves the all event option to the active event', function (): void {
    $user = User::factory()->create();
    reportEvent('archived');
    $activeEvent = reportEvent('selected');

    $this->actingAs($user)
        ->get(route('admin.laporan.index', ['event_id' => 'all', 'report' => 'scoring-summary']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Report/Index')
            ->where('activeEvent.id', $activeEvent->id)
            ->where('dataset.key', 'scoring-summary'));
});

test('the report hub rejects an invalid event identifier without a database error', function (): void {
    $user = User::factory()->create();
    reportEvent('selected');

    $this->actingAs($user)
        ->get(route('admin.laporan.index', ['event_id' => 'not-a-uuid']))
        ->assertNotFound();
});

test('the selected report can be exported as a native Excel workbook', function (): void {
    $user = User::factory()->create();
    $event = reportEvent('export');

    $response = $this->actingAs($user)
        ->get(route('admin.laporan.export', [
            'event_id' => $event->id,
            'report' => 'scoring-summary',
        ]));

    $response->assertOk()
        ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    expect($response->headers->get('cache-control'))->toContain('no-store')
        ->and(substr($response->getContent(), 0, 2))->toBe('PK');
});

test('the selected report can be generated as a native PDF document', function (): void {
    $user = User::factory()->create();
    $event = reportEvent('pdf');

    $response = $this->actingAs($user)
        ->get(route('admin.laporan.pdf', [
            'event_id' => $event->id,
            'report' => 'scoring-summary',
        ]));

    $response->assertOk()
        ->assertHeader('content-type', 'application/pdf');

    expect($response->headers->get('content-disposition'))->toContain('attachment; filename=')
        ->and(substr($response->getContent(), 0, 4))->toBe('%PDF');
});

test('the selected report can be previewed as html for PDF verification', function (): void {
    $user = User::factory()->create();
    $event = reportEvent('pdf-preview');

    $response = $this->actingAs($user)
        ->get(route('admin.laporan.pdf', [
            'event_id' => $event->id,
            'report' => 'scoring-summary',
            'preview' => 1,
        ]));

    $response->assertOk()
        ->assertHeader('content-type', 'text/html; charset=UTF-8')
        ->assertSee('PERSAUDARAAN BELADIRI SHORINJI KEMPO INDONESIA');
});

test('the category recap report can be exported as Excel workbook', function (): void {
    $user = User::factory()->create();
    $event = reportEvent('export-category-recap');

    $response = $this->actingAs($user)
        ->get(route('admin.laporan.export', [
            'event_id' => $event->id,
            'report' => 'category-recap',
        ]));

    $response->assertOk()
        ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    expect(substr($response->getContent(), 0, 2))->toBe('PK');
});

test('the all scores report only shows verified results with a detail print action', function (): void {
    $user = User::factory()->create();
    $event = reportEvent('verified-scores');
    $court = EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => 'Court Laporan',
        'order' => 1,
        'is_active' => true,
    ]);
    $verifiedEmbuMatch = reportMatch($event, $court, 'embu', 1);
    $draftEmbuMatch = reportMatch($event, $court, 'embu', 2);
    $verifiedRandoriMatch = reportMatch($event, $court, 'randori', 3);
    $draftRandoriMatch = reportMatch($event, $court, 'randori', 4);

    $verifiedEmbu = EmbuScore::factory()->create([
        'event_id' => $event->id,
        'tournament_match_id' => $verifiedEmbuMatch->id,
        'status' => 'verified',
        'updated_at' => now()->subMinutes(2),
    ]);
    EmbuScore::factory()->create([
        'event_id' => $event->id,
        'tournament_match_id' => $draftEmbuMatch->id,
        'status' => 'draft',
        'updated_at' => now(),
    ]);
    $verifiedRandori = RandoriScore::factory()->create([
        'event_id' => $event->id,
        'tournament_match_id' => $verifiedRandoriMatch->id,
        'status' => 'verified',
        'updated_at' => now()->subMinute(),
    ]);
    RandoriScore::factory()->create([
        'event_id' => $event->id,
        'tournament_match_id' => $draftRandoriMatch->id,
        'status' => 'draft',
        'updated_at' => now(),
    ]);

    $this->actingAs($user)
        ->get(route('admin.laporan.index', ['event_id' => $event->id, 'report' => 'all-scores']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('dataset.rows', 2)
            ->where('dataset.rows.0.type', 'Randori')
            ->where('dataset.rows.0.status', 'Verified')
            ->where('dataset.rows.0.print_url', route('admin.laporan.print.randori', ['randoriScore' => $verifiedRandori, 'event_id' => $event->id], false))
            ->where('dataset.rows.1.type', 'Embu')
            ->where('dataset.rows.1.status', 'Verified')
            ->where('dataset.rows.1.print_url', route('admin.laporan.print.embu', ['embuScore' => $verifiedEmbu, 'event_id' => $event->id], false)));
});

test('individual Embu and Randori report prints include their recorded signatures', function (): void {
    $user = User::factory()->create();
    $event = reportEvent('detail-print');
    $court = EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => 'Court Cetak',
        'order' => 1,
        'is_active' => true,
    ]);
    $embuMatch = reportMatch($event, $court, 'embu', 1);
    $randoriMatch = reportMatch($event, $court, 'randori', 2);
    $referee = Referee::query()->create([
        'name' => 'Wasit Cetak Embu',
        'gender' => 'male',
        'is_active' => true,
    ]);
    $signature = 'data:image/png;base64,'.base64_encode('report-signature');
    $embuScore = EmbuScore::factory()->create([
        'event_id' => $event->id,
        'tournament_match_id' => $embuMatch->id,
        'verified_by' => $user->id,
    ]);
    EmbuJudgeScore::factory()->create([
        'event_id' => $event->id,
        'tournament_match_id' => $embuMatch->id,
        'event_court_id' => $court->id,
        'referee_id' => $referee->id,
        'user_id' => $user->id,
        'signature' => $signature,
    ]);
    $randoriScore = RandoriScore::factory()->create([
        'event_id' => $event->id,
        'tournament_match_id' => $randoriMatch->id,
        'verified_by' => $user->id,
        'signatures' => array_fill_keys(RandoriScore::SignatureKeys, $signature),
        'signature_names' => collect(RandoriScore::SignatureKeys)
            ->mapWithKeys(fn (string $key): array => [$key => str($key)->headline()->toString()])
            ->all(),
    ]);

    $this->actingAs($user)
        ->get(route('admin.laporan.index', ['event_id' => $event->id, 'report' => 'embu-recap']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('dataset.rows.0.status', 'Verified')
            ->where('dataset.rows.0.print_url', route('admin.laporan.print.embu', ['embuScore' => $embuScore, 'event_id' => $event->id], false)));

    $this->actingAs($user)
        ->get(route('admin.laporan.index', ['event_id' => $event->id, 'report' => 'randori-recap']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('dataset.rows.0.status', 'Verified')
            ->where('dataset.rows.0.print_url', route('admin.laporan.print.randori', ['randoriScore' => $randoriScore, 'event_id' => $event->id], false)));

    $this->actingAs($user)
        ->get(route('admin.laporan.print.embu', ['embuScore' => $embuScore, 'event_id' => $event->id]))
        ->assertOk()
        ->assertSee('Rekap Resmi Embu')
        ->assertSee('Wasit Cetak Embu')
        ->assertSee('Rincian 10 Aspek Penilaian Embu')
        ->assertSee('Serangan (Kougeki)')
        ->assertSee('Bertahan (Bougyo)')
        ->assertSee($signature, false);

    $this->actingAs($user)
        ->get(route('admin.laporan.print.randori', ['randoriScore' => $randoriScore, 'event_id' => $event->id]))
        ->assertOk()
        ->assertSee('Pengesahan 6 Pihak')
        ->assertSee($signature, false);

    $this->actingAs($user)
        ->get(route('admin.laporan.print.embu', ['embuScore' => $embuScore, 'event_id' => 'all']))
        ->assertOk();

    $this->actingAs($user)
        ->get(route('admin.laporan.print.randori', ['randoriScore' => $randoriScore, 'event_id' => 'all']))
        ->assertOk();

    $otherEvent = reportEvent('other-print-event');

    $this->actingAs($user)
        ->get(route('admin.laporan.print.embu', ['embuScore' => $embuScore, 'event_id' => $otherEvent->id]))
        ->assertNotFound();
});

test('official berita acara report renders successfully with signature areas and standings', function (): void {
    $user = User::factory()->create();
    $event = reportEvent('berita-acara-test');

    $response = $this->actingAs($user)
        ->get(route('admin.laporan.berita-acara', ['event_id' => $event->id, 'ranking_method' => 'points']));

    $response->assertOk()
        ->assertSee('BERITA ACARA RESMI PENYELENGGARAAN PERTANDINGAN')
        ->assertSee('PERSAUDARAAN SHORINJI KEMPO INDONESIA')
        ->assertSee($event->name)
        ->assertSee('Technical Delegate')
        ->assertSee('Ketua Dewan Wasit')
        ->assertSee('Ketua Panitia Pelaksana');
});

test('the medal standings page allows switching between medal standard and weighted points ranking', function (): void {
    $user = User::factory()->create();
    $event = reportEvent('medal-rank-test');

    $this->actingAs($user)
        ->get(route('admin.laporan.hasil', ['event_id' => $event->id, 'system' => 'points']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Report/Medals')
            ->where('activeEvent.id', $event->id)
            ->where('rankingSystem', 'points'));

    $this->actingAs($user)
        ->get(route('admin.laporan.hasil', ['event_id' => $event->id, 'system' => 'medals']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Report/Medals')
            ->where('activeEvent.id', $event->id)
            ->where('rankingSystem', 'medals'));
});

function reportEvent(string $suffix): Event
{
    return Event::query()->create([
        'name' => 'Event Laporan '.str($suffix)->headline(),
        'slug' => 'event-laporan-'.$suffix,
        'venue' => 'GOR Laporan',
        'city' => 'Surabaya',
        'start_date' => '2026-11-07',
        'end_date' => '2026-11-09',
        'is_active' => $suffix === 'selected',
    ]);
}

function reportMatch(Event $event, EventCourt $court, string $type, int $sequence): TournamentMatch
{
    $category = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => ucfirst($type).' Laporan '.$sequence,
        'type' => $type,
        'gender' => 'male',
        'capacity' => 8,
        'max_athletes_per_team' => $type === 'embu' ? 2 : 1,
        'order' => $sequence,
        'is_active' => true,
    ]);
    $drawing = TournamentDrawing::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'status' => 'published',
        'participant_count' => 2,
        'contingent_count' => 2,
    ]);

    return TournamentMatch::factory()->create([
        'tournament_drawing_id' => $drawing->id,
        'event_id' => $event->id,
        'event_match_category_id' => $category->id,
        'event_court_id' => $court->id,
        'match_sequence' => $sequence,
        'participant_label' => 'Tim Laporan '.$sequence,
        'red_label' => 'Atlet AKA '.$sequence,
        'blue_label' => 'Atlet SHIRO '.$sequence,
        'scheduled_start_at' => '2026-11-07 09:00:00',
    ]);
}

test('the champions report is structured per match category with Juara 1, 2, and 3 Bersama columns and formatted pairings', function (): void {
    $user = User::factory()->create();
    $event = reportEvent('champions-per-category');

    $contingentA = Contingent::create([
        'user_id' => User::factory()->create()->id,
        'event_id' => $event->id,
        'name' => 'Kontingen Pasuruan',
        'city' => 'Pasuruan',
        'manager_name' => 'Manager Pasuruan',
        'phone' => '081234567890',
    ]);
    $contingentB = Contingent::create([
        'user_id' => User::factory()->create()->id,
        'event_id' => $event->id,
        'name' => 'Kontingen Malang',
        'city' => 'Malang',
        'manager_name' => 'Manager Malang',
        'phone' => '081234567891',
    ]);

    $categoryRandori = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => 'Randori Putra 55 kg',
        'type' => 'randori',
        'gender' => 'male',
        'order' => 1,
        'is_active' => true,
    ]);

    $categoryEmbu = EventMatchCategory::query()->create([
        'event_id' => $event->id,
        'name' => 'Embu Berpasangan Putra Kyu I',
        'type' => 'embu',
        'gender' => 'male',
        'max_athletes_per_team' => 2,
        'order' => 2,
        'is_active' => true,
    ]);

    $athRandori1 = Athlete::create(['name' => 'Budi Santoso', 'gender' => 'male', 'contingent_id' => $contingentA->id]);
    $athRandori2 = Athlete::create(['name' => 'Rahmat Hidayat', 'gender' => 'male', 'contingent_id' => $contingentB->id]);

    $athEmbu1A = Athlete::create(['name' => 'Kenshi Pasangan 1A', 'gender' => 'male', 'contingent_id' => $contingentA->id]);
    $athEmbu1B = Athlete::create(['name' => 'Kenshi Pasangan 1B', 'gender' => 'male', 'contingent_id' => $contingentA->id]);

    // Embu Drawing with metadata members
    $drawingEmbu = TournamentDrawing::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $categoryEmbu->id,
        'status' => 'published',
        'participant_count' => 2,
        'contingent_count' => 2,
    ]);

    $court = EventCourt::query()->create([
        'event_id' => $event->id,
        'name' => 'Court Embu',
        'order' => 1,
        'is_active' => true,
    ]);

    TournamentMatch::factory()->create([
        'tournament_drawing_id' => $drawingEmbu->id,
        'event_id' => $event->id,
        'event_match_category_id' => $categoryEmbu->id,
        'event_court_id' => $court->id,
        'match_sequence' => 1,
        'participant_label' => 'Kontingen Pasuruan · Tim 1',
        'metadata' => [
            'key' => "{$categoryEmbu->id}:{$contingentA->id}:1",
            'entry_id' => 'entry-embu-1',
            'athlete_ids' => [$athEmbu1A->id, $athEmbu1B->id],
            'contingent_id' => $contingentA->id,
            'contingent_name' => $contingentA->name,
            'members' => [$athEmbu1A->name, $athEmbu1B->name],
            'team_number' => 1,
        ],
    ]);

    // Create TournamentResults
    TournamentResult::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $categoryRandori->id,
        'athlete_id' => $athRandori1->id,
        'contingent_id' => $contingentA->id,
        'contingent_name' => $contingentA->name,
        'rank' => TournamentRank::Gold,
        'match_category' => $categoryRandori->name,
        'is_exhibition' => false,
    ]);

    TournamentResult::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $categoryRandori->id,
        'athlete_id' => $athRandori2->id,
        'contingent_id' => $contingentB->id,
        'contingent_name' => $contingentB->name,
        'rank' => TournamentRank::Silver,
        'match_category' => $categoryRandori->name,
        'is_exhibition' => false,
    ]);

    TournamentResult::query()->create([
        'event_id' => $event->id,
        'event_match_category_id' => $categoryEmbu->id,
        'participant_key' => "{$categoryEmbu->id}:{$contingentA->id}:1",
        'athlete_id' => $athEmbu1A->id,
        'contingent_id' => $contingentA->id,
        'contingent_name' => $contingentA->name,
        'rank' => TournamentRank::Gold,
        'match_category' => $categoryEmbu->name,
        'is_exhibition' => false,
    ]);

    $this->actingAs($user)
        ->get(route('admin.laporan.index', ['event_id' => $event->id, 'report' => 'champions']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Report/Index')
            ->where('dataset.key', 'champions')
            ->has('dataset.columns', 8)
            ->where('dataset.columns.0.key', 'category')
            ->where('dataset.columns.1.key', 'type')
            ->where('dataset.columns.2.key', 'champion_1')
            ->where('dataset.columns.3.key', 'champion_2')
            ->where('dataset.columns.4.key', 'champion_3_a')
            ->where('dataset.columns.5.key', 'champion_3_b')
            ->where('dataset.columns.6.key', 'classification')
            ->where('dataset.columns.7.key', 'confirmed_at')
            ->has('dataset.rows', 2)
            // Randori Row
            ->where('dataset.rows.0.category', 'Randori Putra 55 kg')
            ->where('dataset.rows.0.type', 'Randori')
            ->where('dataset.rows.0.champion_1.athlete_label', 'Budi Santoso')
            ->where('dataset.rows.0.champion_1.contingent', 'Kontingen Pasuruan')
            ->where('dataset.rows.0.champion_2.athlete_label', 'Rahmat Hidayat')
            ->where('dataset.rows.0.champion_2.contingent', 'Kontingen Malang')
            ->where('dataset.rows.0.champion_3_a', null)
            ->where('dataset.rows.0.champion_3_b', null)
            // Embu Row (paired athletes)
            ->where('dataset.rows.1.category', 'Embu Berpasangan Putra Kyu I')
            ->where('dataset.rows.1.type', 'Embu')
            ->where('dataset.rows.1.champion_1.athlete_label', 'Kenshi Pasangan 1A & Kenshi Pasangan 1B')
            ->where('dataset.rows.1.champion_1.contingent', 'Kontingen Pasuruan')
        );

    // Test Excel export for champions report
    $exportResponse = $this->actingAs($user)
        ->get(route('admin.laporan.export', ['event_id' => $event->id, 'report' => 'champions']));

    $exportResponse->assertOk()
        ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
});

test('medal standings assigns equal rank for contingents with identical medals and points and skips next rank', function (): void {
    $user = User::factory()->create();
    $event = reportEvent('medal-standings-tie');

    $contingentA = Contingent::create([
        'user_id' => User::factory()->create()->id,
        'event_id' => $event->id,
        'name' => 'Surabaya',
        'city' => 'Surabaya',
        'manager_name' => 'Manager Surabaya',
        'phone' => '081234567890',
    ]);
    $contingentB = Contingent::create([
        'user_id' => User::factory()->create()->id,
        'event_id' => $event->id,
        'name' => 'Kota Malang',
        'city' => 'Malang',
        'manager_name' => 'Manager Malang',
        'phone' => '081234567891',
    ]);
    $contingentC = Contingent::create([
        'user_id' => User::factory()->create()->id,
        'event_id' => $event->id,
        'name' => 'Kabupaten Jombang',
        'city' => 'Jombang',
        'manager_name' => 'Manager Jombang',
        'phone' => '081234567892',
    ]);

    // Contingent A: 1 Gold, 1 Silver
    TournamentResult::query()->create([
        'event_id' => $event->id,
        'contingent_id' => $contingentA->id,
        'contingent_name' => $contingentA->name,
        'rank' => TournamentRank::Gold,
        'match_category' => 'Category 1',
        'is_exhibition' => false,
    ]);
    TournamentResult::query()->create([
        'event_id' => $event->id,
        'contingent_id' => $contingentA->id,
        'contingent_name' => $contingentA->name,
        'rank' => TournamentRank::Silver,
        'match_category' => 'Category 2',
        'is_exhibition' => false,
    ]);

    // Contingent B: 1 Gold, 1 Silver (Tied with A!)
    TournamentResult::query()->create([
        'event_id' => $event->id,
        'contingent_id' => $contingentB->id,
        'contingent_name' => $contingentB->name,
        'rank' => TournamentRank::Gold,
        'match_category' => 'Category 3',
        'is_exhibition' => false,
    ]);
    TournamentResult::query()->create([
        'event_id' => $event->id,
        'contingent_id' => $contingentB->id,
        'contingent_name' => $contingentB->name,
        'rank' => TournamentRank::Silver,
        'match_category' => 'Category 4',
        'is_exhibition' => false,
    ]);

    // Contingent C: 0 Gold, 1 Silver
    TournamentResult::query()->create([
        'event_id' => $event->id,
        'contingent_id' => $contingentC->id,
        'contingent_name' => $contingentC->name,
        'rank' => TournamentRank::Silver,
        'match_category' => 'Category 5',
        'is_exhibition' => false,
    ]);

    $this->actingAs($user)
        ->get(route('admin.laporan.index', ['event_id' => $event->id, 'report' => 'medal-standings']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Report/Index')
            ->where('dataset.key', 'medal-standings')
            ->has('dataset.rows', 3)
            ->where('dataset.rows.0.rank', 1)
            ->where('dataset.rows.1.rank', 1)
            ->where('dataset.rows.2.rank', 3)
        );
});
