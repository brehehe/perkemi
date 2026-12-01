<?php

namespace App\Http\Controllers\Admin\Master;

use App\Enums\ContingentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Master\StoreContingentRequest;
use App\Http\Requests\Admin\Master\UpdateContingentRequest;
use App\Models\Athlete;
use App\Models\Contingent;
use App\Models\Event;
use App\Models\Official;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ContingentController extends Controller
{
    /**
     * Display a listing of contingents.
     */
    public function index(Request $request): Response
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        $isFullAdmin = $request->user()?->hasAnyRole(['Super Admin', 'Admin']) ?? true;

        $search = $request->input('search');
        $status = $request->input('status', 'all');
        $eventId = $request->string('event_id', 'all')->toString() ?: 'all';
        $scopedToTenant = ! $isFullAdmin && $tenantEvent instanceof Event;

        if ($scopedToTenant) {
            abort_unless($eventId === 'all' || $eventId === $tenantEvent->id, 404);
            $eventId = $tenantEvent->id;
        }

        $scopedEventId = $eventId === 'all' ? null : $eventId;

        $query = Contingent::query()
            ->with([
                'event:id,name,city,slug',
                'user:id,name,email',
                'athletes:id,contingent_id,name,gender,kyu_dan,weight,height',
                'officials:id,contingent_id,name,role,gender,phone,email',
            ])
            ->withCount(['athletes', 'officials', 'registrations'])
            ->when($scopedEventId, fn ($query) => $query->where('event_id', $scopedEventId))
            ->latest()
            ->orderByDesc('id');

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->whereLike('name', "%{$search}%")
                    ->orWhereLike('city', "%{$search}%")
                    ->orWhereLike('manager_name', "%{$search}%")
                    ->orWhereLike('phone', "%{$search}%");
            });
        }

        if ($status && $status !== 'all') {
            $query->where('status', $status);
        }

        $contingents = $query->paginate(15)->withQueryString();

        $contingentStatsQuery = Contingent::query()
            ->when($scopedEventId, fn ($query) => $query->where('event_id', $scopedEventId));
        $eventOptions = Event::query()
            ->when($scopedToTenant, fn ($query) => $query->whereKey($tenantEvent))
            ->orderByDesc('is_active')
            ->orderBy('name');
        $userOptions = User::query()
            ->when($scopedToTenant, fn ($query) => $query->where(fn ($users) => $users
                ->whereKey($request->user()->id)
                ->orWhereIn('id', $tenantEvent->users()->select('users.id')->reorder()->toBase())
                ->orWhereHas('contingents', fn ($contingent) => $contingent->whereBelongsTo($tenantEvent))))
            ->orderBy('name');

        return Inertia::render('Admin/Master/Contingent/Index', [
            'contingents' => $contingents,
            'stats' => fn (): array => [
                'total_contingents' => (clone $contingentStatsQuery)->count(),
                'verified_contingents' => (clone $contingentStatsQuery)->where('status', ContingentStatus::Verified)->count(),
                'pending_contingents' => (clone $contingentStatsQuery)->where('status', ContingentStatus::Pending)->count(),
                'total_athletes' => Athlete::query()->when($scopedEventId, fn ($query) => $query->whereHas('contingent', fn ($contingent) => $contingent->where('event_id', $scopedEventId)))->count(),
                'total_officials' => Official::query()->when($scopedEventId, fn ($query) => $query->whereHas('contingent', fn ($contingent) => $contingent->where('event_id', $scopedEventId)))->count(),
            ],
            'activeEvent' => fn () => $scopedEventId
                ? (clone $eventOptions)->whereKey($scopedEventId)->first(['id', 'name', 'city'])
                : ($tenantEvent instanceof Event ? $tenantEvent->only(['id', 'name', 'city']) : null),
            'events' => fn () => (clone $eventOptions)->get(['id', 'name', 'city']),
            'users' => fn () => $userOptions->get(['id', 'name', 'email']),
            'canSelectAllEvents' => ! $scopedToTenant,
            'filters' => [
                'search' => $search ?? '',
                'status' => $status,
                'event_id' => $eventId,
            ],
        ]);
    }

    /**
     * Store a newly created contingent.
     */
    public function store(StoreContingentRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $tenantEvent = $request->attributes->get('tenantEvent');

        if (empty($validated['event_id'])) {
            if ($request->filled('event_id')) {
                $validated['event_id'] = $request->input('event_id');
            } elseif ($tenantEvent instanceof Event) {
                $validated['event_id'] = $tenantEvent->id;
            } else {
                $activeEvent = Event::where('is_active', true)->first();
                if ($activeEvent) {
                    $validated['event_id'] = $activeEvent->id;
                }
            }
        }

        if (empty($validated['user_id']) && $request->user()) {
            $validated['user_id'] = $request->user()->id;
        }

        if (empty($validated['status'])) {
            $validated['status'] = ContingentStatus::Pending;
        }

        Contingent::create($validated);

        return redirect()->back()->with('success', 'Kontingen berhasil ditambahkan.');
    }

    /**
     * Update the specified contingent.
     */
    public function update(UpdateContingentRequest $request, Contingent $contingent): RedirectResponse
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        $isFullAdmin = $request->user()?->hasAnyRole(['Super Admin', 'Admin']) ?? false;

        if (! $isFullAdmin && $tenantEvent instanceof Event) {
            abort_unless($contingent->event_id === $tenantEvent->id, 404);
        }

        $validated = $request->validated();

        if (empty($validated['user_id'])) {
            unset($validated['user_id']);
        }

        $contingent->update($validated);

        return redirect()->back()->with('success', 'Data kontingen berhasil diperbarui.');
    }

    /**
     * Verify the specified contingent.
     */
    public function verify(Request $request, Contingent $contingent): RedirectResponse
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        $isFullAdmin = $request->user()?->hasAnyRole(['Super Admin', 'Admin']) ?? false;

        if (! $isFullAdmin && $tenantEvent instanceof Event) {
            abort_unless($contingent->event_id === $tenantEvent->id, 404);
        }

        $contingent->update([
            'status' => ContingentStatus::Verified,
        ]);

        return redirect()->back()->with('success', "Kontingen {$contingent->name} berhasil diverifikasi.");
    }

    /**
     * Remove the specified contingent from storage.
     */
    public function destroy(Request $request, Contingent $contingent): RedirectResponse
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        $isFullAdmin = $request->user()?->hasAnyRole(['Super Admin', 'Admin']) ?? false;

        if (! $isFullAdmin && $tenantEvent instanceof Event) {
            abort_unless($contingent->event_id === $tenantEvent->id, 404);
        }

        $contingent->delete();

        return redirect()->back()->with('success', 'Kontingen berhasil dihapus.');
    }
}
