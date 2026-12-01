<?php

namespace App\Http\Controllers\Admin\Arbitration;

use App\Actions\Admin\Tournament\GenerateRefereeCourtPanelsAction;
use App\Actions\Admin\Tournament\SwapOrMoveRefereeAction;
use App\Enums\RefereeCourtRole;
use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventCourt;
use App\Models\EventCourtAssignment;
use App\Models\EventMatchCategory;
use App\Models\FieldCoordinator;
use App\Models\Referee;
use App\Models\RefereeAttendance;
use App\Models\RefereeCourtAssignmentHistory;
use App\Models\RefereeCourtAttendance;
use App\Services\Panitera\CourtCoordinatorData;
use App\Services\Panitera\EventContext;
use App\Services\Panitera\PaniteraCourtAccess;
use App\Services\Referee\RefereeCheckInCodeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CourtCoordinatorController extends Controller
{
    public function index(
        Request $request,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        CourtCoordinatorData $courtData,
    ): Response {
        $event = $eventContext->eventFor($request);
        $user = $request->user();

        $isSupervisor = $user?->hasAnyRole(['Super Admin', 'Admin', 'Pertandingan', 'Arbitrase']) ?? false;
        $isPanitera = $user?->hasRole('Panitera') ?? false;

        $paniteraAssignedCourtIds = $isPanitera ? $courtAccess->assignedCourtIds($request, $event) : null;

        // Resolve FieldCoordinator identity for user
        $fieldCoordinator = null;
        if ($user) {
            $fieldCoordinator = FieldCoordinator::query()
                ->where('is_active', true)
                ->where(function ($q) use ($user): void {
                    $q->whereRaw('LOWER(email) = ?', [mb_strtolower($user->email)])
                        ->orWhere('coordinator_number', $user->nik_perkemi);
                })
                ->first();
        }

        // Check if assigned as coordinator to any court in this event
        $assignedCourtId = null;
        if ($fieldCoordinator) {
            $assignedCourtId = EventCourtAssignment::query()
                ->whereIn('event_court_id', $event->courts()->select('id'))
                ->where('staff_type', 'field_coordinator')
                ->where('staff_id', $fieldCoordinator->id)
                ->where('role', 'court_coordinator')
                ->value('event_court_id');
        } elseif ($isPanitera && $paniteraAssignedCourtIds !== null && $paniteraAssignedCourtIds->isNotEmpty()) {
            $assignedCourtId = $paniteraAssignedCourtIds->first();
        }

        $restrictedCourtIds = $isPanitera && $paniteraAssignedCourtIds !== null
            ? $paniteraAssignedCourtIds->all()
            : ($isSupervisor || $isPanitera ? null : array_filter([$assignedCourtId]));
        $visibleCourts = $event->courts()
            ->where('is_active', true)
            ->when($restrictedCourtIds !== null, fn ($query) => $query->whereKey($restrictedCourtIds))
            ->orderBy('order')
            ->orderBy('id')
            ->with(['assignments' => fn ($query) => $query
                ->where('staff_type', 'field_coordinator')
                ->where('role', 'court_coordinator')
                ->select(['id', 'event_court_id', 'staff_id', 'role'])])
            ->get(['id', 'event_id', 'name', 'location', 'access_code', 'is_active']);

        $canSwitchCourt = $isSupervisor
            || ($isPanitera && ($paniteraAssignedCourtIds === null || $visibleCourts->count() > 1));
        $requestedCourtId = $request->string('court_id')->toString();
        $selectedCourt = ($isSupervisor || $isPanitera)
            ? ($visibleCourts->firstWhere('id', $requestedCourtId)
                ?? $visibleCourts->firstWhere('id', $assignedCourtId)
                ?? $visibleCourts->first())
            : $visibleCourts->firstWhere('id', $assignedCourtId);
        $selectedCourtId = $selectedCourt?->id;

        $coordinatorMap = null;
        $coordinators = function () use ($visibleCourts, &$coordinatorMap): Collection {
            return $coordinatorMap ??= FieldCoordinator::query()
                ->whereKey($visibleCourts->flatMap(fn (EventCourt $court) => $court->assignments->pluck('staff_id'))->unique()->values()->all())
                ->get(['id', 'name', 'coordinator_number', 'region', 'phone'])
                ->keyBy('id');
        };
        $rosterData = null;
        $roster = function () use ($selectedCourt, $courtData, &$rosterData): array {
            return $rosterData ??= $selectedCourt
                ? $courtData->roster($selectedCourt)
                : ['panel' => [], 'reserves' => [], 'has_panel' => false, 'panel_ready' => false];
        };

        $baseUrl = $request->is('admin/panitera*') ? '/admin/panitera' : '/admin/koordinator-court';

        return Inertia::render('Admin/Arbitration/CourtCoordinator', [
            'baseUrl' => $baseUrl,
            'activeEvent' => [
                'id' => $event->id,
                'name' => $event->name,
                'city' => $event->city,
                'venue' => $event->venue,
                'start_date' => $event->start_date?->translatedFormat('d M Y'),
                'end_date' => $event->end_date?->translatedFormat('d M Y'),
            ],
            'events' => fn () => $eventContext->accessibleEvents($request),
            'isSupervisor' => $isSupervisor,
            'isPanitera' => $isPanitera,
            'canSwitchCourt' => $canSwitchCourt,
            'isAssigned' => $selectedCourt !== null,
            'assignedCourtId' => $assignedCourtId,
            'selectedCourtId' => $selectedCourtId,
            'selectedCourt' => function () use ($selectedCourt, $roster, $coordinators): ?array {
                if (! $selectedCourt) {
                    return null;
                }

                $coordinator = $coordinators()->get($selectedCourt->assignments->first()?->staff_id);
                $status = $roster();

                return [
                    'id' => $selectedCourt->id,
                    'name' => $selectedCourt->name,
                    'location' => $selectedCourt->location,
                    'access_code' => $selectedCourt->access_code,
                    'has_panel' => $status['has_panel'],
                    'panel_ready' => $status['panel_ready'],
                    'coordinator' => $coordinator?->only(['name', 'coordinator_number', 'region']),
                ];
            },
            'courts' => fn () => $visibleCourts->map(fn (EventCourt $court): array => [
                'id' => $court->id,
                'name' => $court->name,
                'location' => $court->location,
                'is_active' => (bool) $court->is_active,
                'coordinator' => $coordinators()->get($court->assignments->first()?->staff_id)
                    ?->only(['id', 'name', 'coordinator_number', 'region', 'phone']),
            ]),
            'panel' => fn () => $roster()['panel'],
            'reserves' => fn () => $roster()['reserves'],
            'categories' => fn () => $selectedCourt ? $courtData->categories($selectedCourt) : [],
        ]);
    }

    public function categoryMatches(
        Request $request,
        EventCourt $eventCourt,
        EventMatchCategory $matchCategory,
        EventContext $eventContext,
        CourtCoordinatorData $courtData,
    ): JsonResponse {
        $event = $eventContext->eventFor($request);
        $this->ensureCanOperateCourt($request, $event, $eventCourt);
        abort_unless($eventCourt->is_active && $matchCategory->event_id === $event->id, 404);

        $page = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:100000']]);
        $matches = $courtData->matches($eventCourt, $matchCategory, (int) ($page['page'] ?? 1));

        return response()->json([
            'data' => $matches->items(),
            'current_page' => $matches->currentPage(),
            'has_more' => $matches->hasMorePages(),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function checkInCodes(
        Request $request,
        EventCourt $eventCourt,
        EventContext $eventContext,
        RefereeCheckInCodeService $refereeCodeService,
    ): JsonResponse {
        $event = $eventContext->eventFor($request);
        $this->ensureCanOperateCourt($request, $event, $eventCourt);
        abort_unless($eventCourt->is_active, 404);

        $codes = $refereeCodeService->issueCourtRoleCheckIns($event, $eventCourt, array_keys(CourtCoordinatorData::ActiveRoles));

        return response()->json(['codes' => $codes])->header('Cache-Control', 'private, no-store');
    }

    public function generatePanel(
        Request $request,
        EventCourt $eventCourt,
        EventContext $eventContext,
        GenerateRefereeCourtPanelsAction $generator,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $this->ensureCanOperateCourt($request, $event, $eventCourt);

        DB::transaction(function () use ($event, $eventCourt, $request, $generator): void {
            // Check present referees
            $presentRefereeIds = RefereeAttendance::query()
                ->whereBelongsTo($event)
                ->whereDate('attendance_date', now()->toDateString())
                ->where('is_present', true)
                ->pluck('referee_id');

            if ($presentRefereeIds->count() < 5) {
                throw ValidationException::withMessages([
                    'panel' => 'Dibutuhkan minimal 5 wasit yang hadir untuk membentuk panel court ini.',
                ]);
            }

            // Exclude referees actively serving in other courts (whether chief, assistant, or reserve)
            $otherCourtRefereeIds = EventCourtAssignment::query()
                ->where('event_court_id', '!=', $eventCourt->id)
                ->whereIn('event_court_id', $event->courts()->select('id'))
                ->where('staff_type', 'referee')
                ->pluck('staff_id')
                ->unique();

            $availableReferees = Referee::query()
                ->whereIn('id', $presentRefereeIds)
                ->whereNotIn('id', $otherCourtRefereeIds)
                ->where('is_active', true)
                ->get();

            if ($availableReferees->count() < 5) {
                // If not enough unique, use all present referees
                $availableReferees = Referee::query()
                    ->whereIn('id', $presentRefereeIds)
                    ->where('is_active', true)
                    ->get();
            }

            // Select 5-referee panel using anti-bias rules
            $panel = $generator->selectMatchPanel($availableReferees);

            $occurredAt = now();
            $batchId = (string) Str::uuid();

            // Clear old assignments for this court
            $oldAssignments = EventCourtAssignment::query()
                ->where('event_court_id', $eventCourt->id)
                ->where('staff_type', 'referee')
                ->get();

            if ($oldAssignments->isNotEmpty()) {
                foreach ($oldAssignments as $assignment) {
                    RefereeCourtAssignmentHistory::query()->create([
                        'event_id' => $event->id,
                        'event_court_id' => $eventCourt->id,
                        'referee_id' => $assignment->staff_id,
                        'changed_by_user_id' => $request->user()?->id,
                        'batch_id' => $batchId,
                        'action' => RefereeCourtAssignmentHistory::ActionRemoved,
                        'role' => $assignment->role,
                        'occurred_at' => $occurredAt,
                    ]);
                }

                EventCourtAssignment::query()
                    ->whereKey($oldAssignments->modelKeys())
                    ->delete();
            }

            RefereeCourtAttendance::query()
                ->whereBelongsTo($event)
                ->where('event_court_id', $eventCourt->id)
                ->whereDate('attendance_date', now()->toDateString())
                ->delete();

            $newAssignments = collect();

            // Chief
            $newAssignments->push(EventCourtAssignment::query()->create([
                'event_court_id' => $eventCourt->id,
                'staff_type' => 'referee',
                'staff_id' => $panel['chief']->id,
                'role' => RefereeCourtRole::Chief->value,
            ]));

            // 4 Assistants
            $assistantRoles = [
                RefereeCourtRole::RegionalOne->value,
                RefereeCourtRole::RegionalTwo->value,
                RefereeCourtRole::AssistantOne->value,
                RefereeCourtRole::AssistantTwo->value,
            ];

            foreach ($panel['assistants'] as $index => $assistant) {
                $role = $assistantRoles[$index] ?? RefereeCourtRole::AssistantTwo->value;
                $newAssignments->push(EventCourtAssignment::query()->create([
                    'event_court_id' => $eventCourt->id,
                    'staff_type' => 'referee',
                    'staff_id' => $assistant->id,
                    'role' => $role,
                ]));
            }

            // Reserves (maksimal 2 personil cadangan per court agar tidak menumpuk seluruh wasit ke satu court)
            $selectedReserves = $panel['reserves']->take(2);
            foreach ($selectedReserves as $reserve) {
                $newAssignments->push(EventCourtAssignment::query()->create([
                    'event_court_id' => $eventCourt->id,
                    'staff_type' => 'referee',
                    'staff_id' => $reserve->id,
                    'role' => 'reserve',
                ]));
            }

            // Record history
            foreach ($newAssignments as $assignment) {
                RefereeCourtAssignmentHistory::query()->create([
                    'event_id' => $event->id,
                    'event_court_id' => $eventCourt->id,
                    'referee_id' => $assignment->staff_id,
                    'changed_by_user_id' => $request->user()?->id,
                    'batch_id' => $batchId,
                    'action' => RefereeCourtAssignmentHistory::ActionAssigned,
                    'role' => $assignment->role,
                    'occurred_at' => $occurredAt,
                ]);
            }
        });

        return back()->with('success', "Roster 5 Wasit untuk {$eventCourt->name} berhasil digenerate seimbang.");
    }

    public function rotatePanel(
        Request $request,
        EventCourt $eventCourt,
        EventContext $eventContext,
        GenerateRefereeCourtPanelsAction $generator,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $this->ensureCanOperateCourt($request, $event, $eventCourt);

        $generator->rotateCourtPanel($eventCourt, $request->user()?->id);

        return back()->with('success', "Susunan wasit {$eventCourt->name} berhasil dirotasi untuk nomor tanding berikutnya.");
    }

    public function swapReferees(
        Request $request,
        EventCourt $eventCourt,
        EventContext $eventContext,
        SwapOrMoveRefereeAction $swapAction,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $allowedCourtIds = $this->ensureCanOperateCourt($request, $event, $eventCourt);

        $validated = $request->validate([
            'source_referee_id' => ['required', 'uuid', 'exists:referees,id'],
            'target_referee_id' => ['nullable', 'uuid', 'exists:referees,id', 'different:source_referee_id'],
            'target_role' => ['nullable', 'string', 'in:chief,regional_1,regional_2,assistant_1,assistant_2,assistant_3,assistant_4,reserve'],
        ]);

        if (empty($validated['target_referee_id']) && empty($validated['target_role'])) {
            throw ValidationException::withMessages([
                'swap' => 'Tentukan wasit target atau posisi target untuk pertukaran.',
            ]);
        }

        $sourceReferee = Referee::query()->findOrFail($validated['source_referee_id']);
        $targetReferee = ! empty($validated['target_referee_id'])
            ? Referee::query()->findOrFail($validated['target_referee_id'])
            : null;

        $message = $swapAction->execute(
            event: $event,
            sourceReferee: $sourceReferee,
            targetReferee: $targetReferee,
            targetCourt: $eventCourt,
            targetRole: $validated['target_role'] ?? null,
            changedByUserId: $request->user()?->id,
            allowedCourtIds: $allowedCourtIds,
        );

        return back()->with('success', $message);
    }

    public function resetDutyCount(
        Request $request,
        EventCourt $eventCourt,
        EventContext $eventContext,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $this->ensureCanOperateCourt($request, $event, $eventCourt);

        $scope = $request->validate(['scope' => ['sometimes', 'required', 'in:court,all']])['scope'] ?? 'court';
        abort_if($scope === 'all' && ! $request->user()?->hasAnyRole(['Super Admin', 'Admin', 'Pertandingan', 'Arbitrase']), 403);

        DB::transaction(function () use ($event, $eventCourt, $scope): void {
            $query = RefereeCourtAssignmentHistory::query()
                ->where('event_id', $event->id)
                ->where('action', RefereeCourtAssignmentHistory::ActionAssigned);

            if ($scope === 'court') {
                $query->where('event_court_id', $eventCourt->id);
            }

            // Soft delete seluruh record jam terbang terkait
            $query->delete();
        });

        $targetLabel = $scope === 'all' ? "seluruh Court di {$event->name}" : $eventCourt->name;

        return back()->with('success', "Jam terbang wasit untuk {$targetLabel} berhasil direset ke 0x (disimpan aman dalam arsip soft delete).");
    }

    public function resetPanel(
        Request $request,
        EventCourt $eventCourt,
        EventContext $eventContext,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $this->ensureCanOperateCourt($request, $event, $eventCourt);

        DB::transaction(function () use ($event, $eventCourt, $request): void {
            $assignments = EventCourtAssignment::query()
                ->where('event_court_id', $eventCourt->id)
                ->where('staff_type', 'referee')
                ->lockForUpdate()
                ->get();

            if ($assignments->isEmpty()) {
                return;
            }

            $batchId = (string) Str::uuid();
            $occurredAt = now();

            foreach ($assignments as $assignment) {
                RefereeCourtAssignmentHistory::query()->create([
                    'event_id' => $event->id,
                    'event_court_id' => $eventCourt->id,
                    'referee_id' => $assignment->staff_id,
                    'changed_by_user_id' => $request->user()?->id,
                    'batch_id' => $batchId,
                    'action' => RefereeCourtAssignmentHistory::ActionReset,
                    'role' => $assignment->role,
                    'occurred_at' => $occurredAt,
                ]);
            }

            RefereeCourtAttendance::query()
                ->whereBelongsTo($event)
                ->where('event_court_id', $eventCourt->id)
                ->whereDate('attendance_date', now()->toDateString())
                ->delete();

            EventCourtAssignment::query()
                ->whereKey($assignments->modelKeys())
                ->delete();
        });

        return back()->with('success', "Penugasan wasit pada {$eventCourt->name} berhasil direset. Riwayat tugas dan seluruh nilai pertandingan tetap aman.");
    }

    public function resetToReserve(
        Request $request,
        EventCourt $eventCourt,
        EventContext $eventContext,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $this->ensureCanOperateCourt($request, $event, $eventCourt);

        DB::transaction(function () use ($event, $eventCourt, $request): void {
            $assignments = EventCourtAssignment::query()
                ->where('event_court_id', $eventCourt->id)
                ->where('staff_type', 'referee')
                ->where('role', '!=', 'reserve')
                ->lockForUpdate()
                ->get();

            if ($assignments->isEmpty()) {
                return;
            }

            $batchId = (string) Str::uuid();
            $occurredAt = now();

            foreach ($assignments as $assignment) {
                RefereeCourtAssignmentHistory::query()->create([
                    'event_id' => $event->id,
                    'event_court_id' => $eventCourt->id,
                    'referee_id' => $assignment->staff_id,
                    'changed_by_user_id' => $request->user()?->id,
                    'batch_id' => $batchId,
                    'action' => RefereeCourtAssignmentHistory::ActionReset,
                    'role' => $assignment->role,
                    'occurred_at' => $occurredAt,
                ]);
            }

            RefereeCourtAttendance::query()
                ->whereBelongsTo($event)
                ->where('event_court_id', $eventCourt->id)
                ->whereIn('referee_id', $assignments->pluck('staff_id')->all())
                ->whereDate('attendance_date', now()->toDateString())
                ->delete();

            EventCourtAssignment::query()
                ->whereKey($assignments->modelKeys())
                ->update(['role' => 'reserve']);
        });

        return back()->with('success', "Seluruh wasit pada {$eventCourt->name} telah dipindahkan ke pool cadangan. Silakan pilih ulang susunan 5 wasit tatami.");
    }

    /** @return list<string>|null */
    private function ensureCanOperateCourt(Request $request, Event $event, EventCourt $court): ?array
    {
        abort_unless($court->event_id === $event->id, 404);

        $user = $request->user();
        if ($user?->hasAnyRole(['Super Admin', 'Admin', 'Pertandingan', 'Arbitrase'])) {
            return null;
        }

        if ($user?->hasRole('Panitera')) {
            $courtAccess = app(PaniteraCourtAccess::class);
            $assignedCourtIds = $courtAccess->assignedCourtIds($request, $event);
            if ($assignedCourtIds === null || $assignedCourtIds->contains($court->id)) {
                return $assignedCourtIds?->values()->all();
            }

            abort(403, 'Anda hanya dapat mengelola court yang ditugaskan kepada Anda.');
        }

        // Check if assigned coordinator
        $coordinator = FieldCoordinator::query()
            ->where('is_active', true)
            ->where(function ($q) use ($user): void {
                $q->whereRaw('LOWER(email) = ?', [mb_strtolower($user->email)])
                    ->orWhere('coordinator_number', $user->nik_perkemi);
            })
            ->first();

        abort_unless($coordinator, 403, 'Akun Anda tidak memiliki hak akses sebagai Koordinator Court.');

        $isAssigned = EventCourtAssignment::query()
            ->where('event_court_id', $court->id)
            ->where('staff_type', 'field_coordinator')
            ->where('staff_id', $coordinator->id)
            ->where('role', 'court_coordinator')
            ->exists();

        abort_unless($isAssigned, 403, 'Anda hanya dapat mengelola court yang ditugaskan kepada Anda.');

        return [$court->id];
    }
}
