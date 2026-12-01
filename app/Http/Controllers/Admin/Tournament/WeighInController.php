<?php

namespace App\Http\Controllers\Admin\Tournament;

use App\Http\Controllers\Controller;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\EventMatchCategory;
use App\Models\TournamentMatch;
use App\Services\Panitera\EventContext;
use App\Services\WeighInService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class WeighInController extends Controller
{
    /**
     * Tampilkan halaman Stasiun Penimbangan Badan Hari-H.
     */
    public function index(Request $request, EventContext $eventContext, WeighInService $weighInService): Response
    {
        $event = $eventContext->eventFor($request);

        $categories = $event->matchCategories()
            ->select(['id', 'event_id', 'name', 'gender', 'type', 'min_weight', 'max_weight', 'weigh_in_locked_at'])
            ->where('type', 'randori')
            ->where('is_active', true)
            ->whereHas('athleteEntries')
            ->orderBy('name')
            ->get();

        $selectedCategoryId = $request->string('category_id')->toString() ?: $categories->first()?->id;
        $selectedCategory = $selectedCategoryId && $selectedCategoryId !== 'all' ? $categories->firstWhere('id', $selectedCategoryId) : null;
        abort_if($selectedCategoryId && $selectedCategoryId !== 'all' && $selectedCategory === null, 404);

        $entriesQuery = AthleteMatchCategoryEntry::query()
            ->select([
                'athlete_match_category_entries.id',
                'athlete_match_category_entries.athlete_id',
                'athlete_match_category_entries.event_id',
                'athlete_match_category_entries.event_match_category_id',
                'athlete_match_category_entries.actual_weight',
                'athlete_match_category_entries.weigh_in_status',
                'athlete_match_category_entries.weigh_in_notes',
                'athlete_match_category_entries.weigh_in_at',
                'athlete_match_category_entries.weigh_in_locked_at',
                'athlete_match_category_entries.weigh_in_by',
            ])
            ->whereBelongsTo($event)
            ->with([
                'athlete:id,contingent_id,name,gender,kyu_dan,weight',
                'athlete.contingent:id,name,city',
                'matchCategory:id,name,min_weight,max_weight,weigh_in_locked_at',
                'weighedBy:id,name',
            ]);

        if ($selectedCategory) {
            $entriesQuery->where('event_match_category_id', $selectedCategory->id);
        } else {
            $entriesQuery->whereIn('event_match_category_id', $categories->pluck('id'));
        }

        if ($search = $request->string('search')->trim()->toString()) {
            $entriesQuery->where(function ($query) use ($search): void {
                $query->whereHas('athlete', fn ($aq) => $aq->whereLike('name', "%{$search}%"))
                    ->orWhereHas('athlete.contingent', fn ($cq) => $cq->whereLike('name', "%{$search}%"));
            });
        }

        if ($statusFilter = $request->string('status')->trim()->toString()) {
            if ($statusFilter === 'pending') {
                $entriesQuery->where(fn ($q) => $q->whereNull('weigh_in_status')->orWhere('weigh_in_status', 'pending'));
            } elseif ($statusFilter === 'disqualified') {
                $entriesQuery->whereIn('weigh_in_status', ['disqualified', 'failed']);
            } else {
                $entriesQuery->where('weigh_in_status', $statusFilter);
            }
        }

        $entries = $entriesQuery->orderBy('event_match_category_id')->orderBy('id')->paginate(25)->withQueryString()->through(function (AthleteMatchCategoryEntry $entry): array {
            return [
                'id' => $entry->id,
                'athlete_id' => $entry->athlete_id,
                'name' => $entry->athlete?->name ?? 'Kenshi',
                'gender' => $entry->athlete?->gender,
                'contingent_id' => $entry->athlete?->contingent_id,
                'contingent_name' => $entry->athlete?->contingent?->name ?? 'Kontingen',
                'contingent_city' => $entry->athlete?->contingent?->city,
                'kyu_dan' => $entry->athlete?->kyu_dan ?? $entry->athlete?->belt_grade ?? 'Kyu/Dan',
                'category_id' => $entry->event_match_category_id,
                'category_name' => $entry->matchCategory?->name ?? 'Randori',
                'min_weight' => $entry->matchCategory?->min_weight ? (float) $entry->matchCategory->min_weight : null,
                'max_weight' => $entry->matchCategory?->max_weight ? (float) $entry->matchCategory->max_weight : null,
                'initial_weight' => $entry->athlete?->weight ? (float) $entry->athlete->weight : null,
                'actual_weight' => $entry->actual_weight !== null ? (float) $entry->actual_weight : null,
                'weigh_in_status' => $entry->weigh_in_status ?? 'pending',
                'weigh_in_notes' => $entry->weigh_in_notes,
                'weigh_in_at' => $entry->weigh_in_at?->format('H:i d/m/Y'),
                'weigh_in_locked_at' => $entry->weigh_in_locked_at?->format('H:i d/m/Y'),
                'is_locked' => (bool) ($entry->weigh_in_locked_at || $entry->matchCategory?->weigh_in_locked_at),
                'weighed_by_name' => $entry->weighedBy?->name,
            ];
        });

        $activeEventData = [
            'id' => $event->id,
            'name' => $event->name,
            'city' => $event->city,
            'venue' => $event->venue,
            'start_date' => $event->start_date?->format('Y-m-d'),
            'end_date' => $event->end_date?->format('Y-m-d'),
            'status' => $event->status?->value ?? (string) $event->status,
            'is_active' => (bool) $event->is_active,
        ];

        return Inertia::render('Admin/Tournament/WeighIn', [
            'activeEvent' => $activeEventData,
            'event' => $activeEventData,
            'events' => fn () => $eventContext->accessibleEvents($request),
            'categories' => $categories->map(fn (EventMatchCategory $cat) => [
                'id' => $cat->id,
                'name' => $cat->name,
                'gender' => $cat->gender,
                'min_weight' => $cat->min_weight ? (float) $cat->min_weight : null,
                'max_weight' => $cat->max_weight ? (float) $cat->max_weight : null,
                'weigh_in_locked_at' => $cat->weigh_in_locked_at?->format('H:i d/m/Y'),
                'is_locked' => (bool) $cat->weigh_in_locked_at,
            ]),
            'selectedCategory' => $selectedCategory ? [
                'id' => $selectedCategory->id,
                'name' => $selectedCategory->name,
                'gender' => $selectedCategory->gender,
                'min_weight' => $selectedCategory->min_weight ? (float) $selectedCategory->min_weight : null,
                'max_weight' => $selectedCategory->max_weight ? (float) $selectedCategory->max_weight : null,
                'weigh_in_locked_at' => $selectedCategory->weigh_in_locked_at?->format('H:i d/m/Y'),
                'is_locked' => (bool) $selectedCategory->weigh_in_locked_at,
            ] : null,
            'entries' => $entries->items(),
            'entriesPagination' => [
                'current_page' => $entries->currentPage(),
                'last_page' => $entries->lastPage(),
                'total' => $entries->total(),
                'from' => $entries->firstItem(),
                'to' => $entries->lastItem(),
            ],
            'categoryStats' => fn () => $selectedCategory ? $weighInService->statistics($event, $selectedCategory) : null,
            'overallStats' => fn () => $weighInService->statistics($event),
            'filters' => [
                'event_id' => $event->id,
                'category_id' => $selectedCategoryId,
                'search' => $request->string('search')->toString(),
                'status' => $request->string('status')->toString(),
            ],
            'canManageWeighIn' => $eventContext->canManage($request, $event),
            'isSuperOrAdmin' => $this->canUnlock($request),
        ]);
    }

    /**
     * Simpan / Perbarui hasil timbang badan atlet.
     */
    public function update(Request $request, AthleteMatchCategoryEntry $entry, WeighInService $weighInService, EventContext $eventContext): RedirectResponse
    {
        $this->ensureWeighInScope($request, $eventContext, $entry->event_id);
        abort_unless($entry->matchCategory?->type === 'randori' && $entry->matchCategory->event_id === $entry->event_id, 404);

        $validated = $request->validate([
            'actual_weight' => ['required', 'numeric', 'min:20', 'max:200'],
            'weigh_in_notes' => ['nullable', 'string', 'max:500'],
            'force_override' => ['nullable', 'boolean'],
        ]);

        $forceOverride = (bool) ($validated['force_override'] ?? false);
        abort_if($forceOverride && ! $this->canUnlock($request), 403);

        $weighInService->recordWeighIn(
            $entry,
            (float) $validated['actual_weight'],
            $validated['weigh_in_notes'] ?? null,
            (string) $request->user()?->id,
            $forceOverride,
        );

        return back()->with('success', 'Data timbang badan kenshi berhasil disimpan.');
    }

    /**
     * Simpan sekaligus hasil timbang badan atlet (Batch Save).
     */
    public function batchUpdate(Request $request, WeighInService $weighInService, EventContext $eventContext): RedirectResponse
    {
        $validated = $request->validate([
            'entries' => ['required', 'array', 'min:1'],
            'entries.*.id' => ['required', 'uuid', 'distinct'],
            'entries.*.actual_weight' => ['required', 'numeric', 'min:20', 'max:200'],
            'entries.*.weigh_in_notes' => ['nullable', 'string', 'max:500'],
            'entries.*.force_override' => ['nullable', 'boolean'],
        ]);

        $items = collect($validated['entries']);
        $firstEntry = AthleteMatchCategoryEntry::query()->findOrFail($items->first()['id']);
        $this->ensureWeighInScope($request, $eventContext, $firstEntry->event_id);

        $entryModels = AthleteMatchCategoryEntry::query()
            ->where('event_id', $firstEntry->event_id)
            ->whereHas('matchCategory', fn ($query) => $query
                ->where('event_id', $firstEntry->event_id)
                ->where('type', 'randori'))
            ->whereKey($items->pluck('id')->all())
            ->get()
            ->keyBy('id');

        abort_unless($entryModels->count() === $items->count(), 404);
        abort_if(! $this->canUnlock($request) && $items->contains(
            fn (array $item): bool => (bool) ($item['force_override'] ?? false)
        ), 403);

        $userId = (string) $request->user()?->id;
        DB::transaction(function () use ($items, $entryModels, $weighInService, $userId): void {
            EventMatchCategory::query()
                ->whereKey($entryModels->pluck('event_match_category_id')->unique()->all())
                ->orderBy('id')
                ->lockForUpdate()
                ->get(['id']);

            foreach ($items as $item) {
                $weighInService->recordWeighIn(
                    $entryModels->get($item['id']),
                    (float) $item['actual_weight'],
                    $item['weigh_in_notes'] ?? null,
                    $userId,
                    (bool) ($item['force_override'] ?? false),
                );
            }
        });

        $savedCount = $items->count();

        return back()->with('success', "{$savedCount} data timbang badan kenshi berhasil disimpan sekaligus.");
    }

    /**
     * Kunci sesi penimbangan nomor pertandingan.
     */
    public function lock(Request $request, EventMatchCategory $matchCategory, WeighInService $weighInService, EventContext $eventContext): RedirectResponse
    {
        $this->ensureWeighInScope($request, $eventContext, $matchCategory->event_id);
        abort_unless($matchCategory->type === 'randori', 404);

        $weighInService->lockCategory($matchCategory, (string) $request->user()?->id);

        return back()->with('success', "Sesi penimbangan kategori {$matchCategory->name} berhasil dikunci.");
    }

    /**
     * Buka kunci sesi penimbangan nomor pertandingan.
     */
    public function unlock(Request $request, EventMatchCategory $matchCategory, WeighInService $weighInService, EventContext $eventContext): RedirectResponse
    {
        $this->ensureWeighInScope($request, $eventContext, $matchCategory->event_id);
        abort_unless($matchCategory->type === 'randori', 404);

        abort_unless(
            $this->canUnlock($request),
            403,
            'Hanya Super Admin, Admin, atau Koordinator Pertandingan yang berhak membuka kunci penimbangan.'
        );

        $weighInService->unlockCategory($matchCategory);

        return back()->with('success', "Kunci penimbangan kategori {$matchCategory->name} berhasil dibuka.");
    }

    /**
     * Terapkan WO manual pada partai pertandingan akibat gagal timbang.
     */
    public function walkover(Request $request, TournamentMatch $tournamentMatch, WeighInService $weighInService, EventContext $eventContext): RedirectResponse
    {
        $this->ensureWeighInScope($request, $eventContext, $tournamentMatch->event_id);

        $validated = $request->validate([
            'corner' => ['required', 'in:red,blue'],
        ]);

        $weighInService->applyWeighInWalkover($tournamentMatch, $validated['corner']);

        return back()->with('success', 'Walkover (WO) diskualifikasi timbang badan berhasil diproses.');
    }

    /**
     * Cetak Berita Acara Penimbangan Badan Resmi.
     */
    public function export(
        Request $request,
        EventContext $eventContext,
        WeighInService $weighInService,
        ?EventMatchCategory $matchCategory = null
    ): Response {
        $event = $eventContext->eventFor($request);

        $categoryId = $request->string('category_id')->toString();
        $category = $matchCategory;

        if ($category === null && $categoryId !== '' && $categoryId !== 'all') {
            $category = $event->matchCategories()->where('type', 'randori')->whereKey($categoryId)->firstOrFail();
        }

        abort_if($category && ($category->event_id !== $event->id || $category->type !== 'randori'), 404);

        $entriesQuery = AthleteMatchCategoryEntry::query()
            ->select([
                'athlete_match_category_entries.id',
                'athlete_match_category_entries.athlete_id',
                'athlete_match_category_entries.event_id',
                'athlete_match_category_entries.event_match_category_id',
                'athlete_match_category_entries.actual_weight',
                'athlete_match_category_entries.weigh_in_status',
                'athlete_match_category_entries.weigh_in_notes',
                'athlete_match_category_entries.weigh_in_at',
                'athlete_match_category_entries.weigh_in_locked_at',
                'athlete_match_category_entries.weigh_in_by',
            ])
            ->whereBelongsTo($event)
            ->with([
                'athlete:id,contingent_id,name,gender,kyu_dan,weight',
                'athlete.contingent:id,name,city',
                'matchCategory:id,name,min_weight,max_weight,weigh_in_locked_at',
                'weighedBy:id,name',
            ]);

        if ($category) {
            $entriesQuery->where('event_match_category_id', $category->id);
        } else {
            $entriesQuery->whereHas('matchCategory', fn ($q) => $q->where('type', 'randori'));
        }

        $entries = $entriesQuery->orderBy('event_match_category_id')->get()->map(function (AthleteMatchCategoryEntry $entry): array {
            return [
                'id' => $entry->id,
                'name' => $entry->athlete?->name ?? 'Kenshi',
                'gender' => $entry->athlete?->gender,
                'contingent_name' => $entry->athlete?->contingent?->name ?? 'Kontingen',
                'kyu_dan' => $entry->athlete?->kyu_dan ?? $entry->athlete?->belt_grade ?? 'Kyu/Dan',
                'category_name' => $entry->matchCategory?->name ?? 'Randori',
                'min_weight' => $entry->matchCategory?->min_weight ? (float) $entry->matchCategory->min_weight : null,
                'max_weight' => $entry->matchCategory?->max_weight ? (float) $entry->matchCategory->max_weight : null,
                'actual_weight' => $entry->actual_weight !== null ? (float) $entry->actual_weight : null,
                'weigh_in_status' => $entry->weigh_in_status ?? 'pending',
                'weigh_in_notes' => $entry->weigh_in_notes,
                'weigh_in_at' => $entry->weigh_in_at?->format('H:i d/m/Y'),
                'weighed_by_name' => $entry->weighedBy?->name ?? 'Petugas Timbang',
            ];
        });

        $stats = $category ? $weighInService->statistics($event, $category) : $weighInService->statistics($event);

        $eventReportData = [
            'id' => $event->id,
            'name' => $event->name,
            'city' => $event->city,
            'date_label' => $event->start_date?->translatedFormat('d F Y').' – '.$event->end_date?->translatedFormat('d F Y'),
        ];

        return Inertia::render('Admin/Tournament/WeighInReport', [
            'activeEvent' => $eventReportData,
            'event' => $eventReportData,
            'category' => $category ? [
                'id' => $category->id,
                'name' => $category->name,
                'min_weight' => $category->min_weight ? (float) $category->min_weight : null,
                'max_weight' => $category->max_weight ? (float) $category->max_weight : null,
            ] : null,
            'entries' => $entries,
            'stats' => $stats,
            'printed_at' => now()->translatedFormat('d F Y H:i:s'),
            'printed_by' => $request->user()?->name ?? 'Panitia Pelaksana',
        ]);
    }

    private function ensureWeighInScope(Request $request, EventContext $eventContext, string $targetEventId): void
    {
        if ($request->input('event_id') === null) {
            $request->merge(['event_id' => $targetEventId]);
        }

        $event = $eventContext->eventFor($request);
        abort_unless($event->id === $targetEventId, 404);
        $eventContext->ensureCanManage($request, $event);
    }

    private function canUnlock(Request $request): bool
    {
        return (bool) $request->user()?->hasAnyRole(['Super Admin', 'Admin', 'Pertandingan']);
    }
}
