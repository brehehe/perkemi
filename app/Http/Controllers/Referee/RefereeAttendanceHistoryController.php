<?php

namespace App\Http\Controllers\Referee;

use App\Enums\RefereeCourtRole;
use App\Http\Controllers\Controller;
use App\Models\EventCourtAssignment;
use App\Models\RefereeAttendance;
use App\Models\RefereeCourtAttendance;
use App\Services\Panitera\EventContext;
use App\Services\Referee\RefereeIdentity;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Inertia\Inertia;
use Inertia\Response;

class RefereeAttendanceHistoryController extends Controller
{
    public function __invoke(
        Request $request,
        EventContext $eventContext,
        RefereeIdentity $refereeIdentity,
    ): Response {
        $event = $eventContext->eventFor($request);
        $user = $request->user();
        abort_unless($user && $user->hasRole('Wasit'), 403);

        $referee = $refereeIdentity->forEvent($user, $event);
        abort_unless($referee, 403, 'Akun login belum ditautkan ke master Wasit pada event ini.');

        $assignments = fn () => once(fn () => EventCourtAssignment::query()
            ->whereHas('court', fn ($query) => $query->whereBelongsTo($event)->where('is_active', true))
            ->where('staff_type', 'referee')
            ->where('staff_id', $referee->id)
            ->with('court:id,name,location')
            ->get(['event_court_id', 'role']));

        $eventQuery = RefereeAttendance::query()->whereBelongsTo($event)->whereBelongsTo($referee);
        $courtQuery = RefereeCourtAttendance::query()->whereBelongsTo($event)->whereBelongsTo($referee);
        $eventAttendances = fn () => once(fn () => (clone $eventQuery)
            ->orderByDesc('attendance_date')
            ->orderByDesc('checked_in_at')
            ->orderByDesc('id')
            ->paginate(15, ['id', 'attendance_date', 'is_present', 'checked_in_at', 'notes'], 'event_page')
            ->through(fn (RefereeAttendance $att): array => [
                'id' => $att->id,
                'date' => $att->attendance_date?->translatedFormat('l, d F Y') ?? '—',
                'raw_date' => $att->attendance_date?->toDateString(),
                'is_present' => (bool) $att->is_present,
                'checked_in_at' => $att->checked_in_at?->translatedFormat('H:i:s') ?? ($att->is_present ? 'Tercatat' : '—'),
                'notes' => $att->notes,
                'status_label' => $att->is_present ? 'Hadir' : 'Tidak Hadir',
            ]));

        $courtAttendances = fn () => once(fn () => (clone $courtQuery)
            ->with('court:id,name,location')
            ->orderByDesc('attendance_date')
            ->orderByDesc('checked_in_at')
            ->orderByDesc('id')
            ->paginate(15, ['id', 'event_court_id', 'attendance_date', 'checked_in_at'], 'court_page')
            ->through(fn (RefereeCourtAttendance $cAtt): array => [
                'id' => $cAtt->id,
                'court_id' => $cAtt->event_court_id,
                'court_name' => $cAtt->court?->name ?? 'Court',
                'court_location' => $cAtt->court?->location ?? '—',
                'date' => $cAtt->attendance_date?->translatedFormat('l, d F Y') ?? '—',
                'raw_date' => $cAtt->attendance_date?->toDateString(),
                'checked_in_at' => $cAtt->checked_in_at?->translatedFormat('H:i:s') ?? '—',
            ]));

        $today = fn () => once(fn () => (clone $eventQuery)
            ->whereDate('attendance_date', now()->toDateString())->first(['is_present', 'checked_in_at']));

        $assignmentData = fn () => $assignments()->map(fn (EventCourtAssignment $assignment): array => [
            'court_id' => $assignment->event_court_id,
            'court_name' => $assignment->court?->name,
            'court_location' => $assignment->court?->location,
            'role' => $assignment->role,
            'role_label' => RefereeCourtRole::tryFrom($assignment->role)?->label() ?? $assignment->role,
        ])->values();

        return Inertia::render('Referee/AttendanceHistory', [
            'activeEvent' => $event->only(['id', 'name', 'slug', 'city', 'venue', 'start_date', 'end_date']),
            'events' => fn () => $eventContext->accessibleEvents($request),
            'referee' => [
                'id' => $referee->id,
                'name' => $referee->name,
                'license_number' => $referee->license_number,
                'certification_level' => $referee->certification_level,
                'dan_grade' => $referee->dan_grade,
                'region' => $referee->region,
            ],
            'summary' => fn () => [
                'total_event_present' => (clone $eventQuery)->where('is_present', true)->count(),
                'total_court_checkins' => $courtAttendances()->total(),
                'today_present' => (bool) $today()?->is_present,
                'today_checked_in_at' => $today()?->checked_in_at?->translatedFormat('H:i'),
                'assigned_courts_count' => $assignments()->count(),
            ],
            'eventAttendances' => fn () => $eventAttendances()->items(),
            'courtAttendances' => fn () => $courtAttendances()->items(),
            'eventPagination' => fn () => $this->pagination($eventAttendances()),
            'courtPagination' => fn () => $this->pagination($courtAttendances()),
            'assignments' => $assignmentData,
        ]);
    }

    /** @return array{current_page: int, last_page: int, total: int, from: int|null, to: int|null} */
    private function pagination(LengthAwarePaginator $page): array
    {
        return [
            'current_page' => $page->currentPage(),
            'last_page' => $page->lastPage(),
            'total' => $page->total(),
            'from' => $page->firstItem(),
            'to' => $page->lastItem(),
        ];
    }
}
