<?php

namespace App\Http\Controllers\Admin\Registration;

use App\Enums\PaymentStatus;
use App\Enums\RegistrationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Registration\StoreAthleteMatchCategoryEntryRequest;
use App\Http\Requests\Admin\Registration\StoreRegistrationPaymentRequest;
use App\Http\Requests\Admin\Registration\StoreRegistrationRequest;
use App\Http\Requests\Admin\Registration\StoreRegistrationTeamTechniqueRequest;
use App\Models\Athlete;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\Contingent;
use App\Models\EmbuTeamTechnique;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\Registration;
use App\Models\TournamentMatch;
use App\Services\ParticipantEligibilityService;
use App\Services\Registration\MatchCategoriesReportService;
use App\Services\Registration\RegistrationEntryService;
use App\Services\Registration\RegistrationViewService;
use App\Services\Registration\RegistrationWorkbookService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RegistrationController extends Controller
{
    public function __construct(
        private readonly ParticipantEligibilityService $eligibility,
        private readonly RegistrationViewService $viewService,
        private readonly MatchCategoriesReportService $reportService,
        private readonly RegistrationEntryService $entryService
    ) {}

    /**
     * Display the contingent registrations index page.
     */
    public function registrasi(Request $request): Response|RedirectResponse
    {
        if ($this->viewService->isContingentPortalUser($request)) {
            return redirect()->route('kontingen.registrasi');
        }

        $result = $this->viewService->getRegistrasiPayload($request);

        if ($result instanceof RedirectResponse) {
            return $result;
        }

        return Inertia::render('Admin/Registration/Index', $result);
    }

    /**
     * Export contingent registrations as a native Excel XLSX workbook.
     */
    public function exportRegistrasi(
        Request $request,
        RegistrationWorkbookService $workbookService,
    ): HttpResponse {
        $events = $this->registrationEventsForRequest($request);
        $activeEvent = $events->firstWhere('id', $request->attributes->get('tenantEvent')?->id ?? $request->input('event_id'))
            ?? $events->firstWhere('is_active', true)
            ?? $events->first();
        abort_unless($activeEvent instanceof Event, 404, 'Event belum tersedia.');

        abort_unless(
            $request->user()?->hasAnyRole(['Super Admin', 'Admin'])
            || $this->canManageMatchEntries($request, $activeEvent)
            || $this->isViewerUser($request, $activeEvent),
            403
        );

        $export = $workbookService->exportRegistrasi($activeEvent, $request);

        return response($export['content'], 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$export['filename'].'"',
            'Content-Length' => (string) strlen($export['content']),
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }

    public function create(Request $request): Response
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        $ownedEventIds = Contingent::query()->where('user_id', $request->user()?->id)
            ->whereNotNull('event_id')->pluck('event_id');
        abort_unless($tenantEvent instanceof Event || $request->user()?->hasAnyRole(['Super Admin', 'Admin'])
            || $ownedEventIds->isNotEmpty(), 403);

        $isAdmin = $request->user()?->hasAnyRole(['Super Admin', 'Admin'])
            || ($tenantEvent instanceof Event && $this->canManageMatchEntries($request, $tenantEvent));

        $events = Event::query()
            ->when($tenantEvent instanceof Event, fn ($query) => $query->whereKey($tenantEvent))
            ->when(! $isAdmin && ! ($tenantEvent instanceof Event), fn ($query) => $query->whereIn('id', $ownedEventIds))
            ->orderByDesc('is_active')
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->get(['id', 'name', 'start_date', 'is_paid', 'fee_per_athlete', 'fee_per_contingent']);

        $contingents = Contingent::query()
            ->when($tenantEvent instanceof Event, fn ($query) => $query->whereBelongsTo($tenantEvent))
            ->when(! $isAdmin, fn ($query) => $query->where('user_id', $request->user()->id))
            ->with('event:id,name')
            ->withCount('athletes')
            ->orderBy('name')
            ->get(['id', 'event_id', 'source_contingent_id', 'user_id', 'name', 'city', 'manager_name', 'phone', 'email', 'address']);

        return Inertia::render('Admin/Registration/Create', [
            'events' => $events,
            'contingents' => $contingents,
            'selectedEventId' => $tenantEvent?->id ?? $events->firstWhere('id', $request->input('event_id'))?->id
                ?? $events->firstWhere('is_active', true)?->id ?? $events->first()?->id,
            'isAdmin' => $isAdmin,
        ]);
    }

    public function store(StoreRegistrationRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $event = Event::query()->findOrFail($validated['event_id']);
        $tenantEvent = $request->attributes->get('tenantEvent');
        abort_unless(! ($tenantEvent instanceof Event) || $tenantEvent->is($event), 404);
        abort_unless($this->canManageMatchEntries($request, $event) || $tenantEvent instanceof Event
            || $event->contingents()->where('user_id', $request->user()?->id)->exists()
            || (! empty($validated['contingent_id']) && Contingent::query()->whereKey($validated['contingent_id'])
                ->where('user_id', $request->user()?->id)->exists()), 403);

        $registration = DB::transaction(function () use ($validated, $event, $request, $tenantEvent): Registration {
            Event::query()->whereKey($event->id)->lockForUpdate()->firstOrFail();
            $contingent = ! empty($validated['contingent_id'])
                ? Contingent::query()->whereKey($validated['contingent_id'])->lockForUpdate()->first()
                : Contingent::create([
                    'event_id' => $event->id,
                    'user_id' => $request->user()->id,
                    'name' => $validated['name'],
                    'city' => $validated['city'],
                    'manager_name' => $validated['manager_name'],
                    'phone' => $validated['phone'],
                    'email' => $validated['email'],
                    'address' => $validated['address'],
                ]);

            if ($contingent === null) {
                throw ValidationException::withMessages(['contingent_id' => 'Kontingen tidak ditemukan.']);
            }

            if (! $request->user()?->hasAnyRole(['Super Admin', 'Admin']) && $contingent->user_id !== $request->user()?->id
                && ! $this->canManageMatchEntries($request, $event)) {
                abort(403);
            }

            if ($contingent->event_id !== $event->id) {
                if ($tenantEvent instanceof Event || ! $request->user()?->hasAnyRole(['Super Admin', 'Admin'])) {
                    throw ValidationException::withMessages(['contingent_id' => 'Kontingen tidak terdaftar pada event ini.']);
                }

                $source = $contingent;
                $sourceContingentId = $source->source_contingent_id ?? $source->id;
                $contingent = Contingent::query()
                    ->whereBelongsTo($event)
                    ->where('source_contingent_id', $sourceContingentId)
                    ->first();

                if ($contingent === null) {
                    $contingent = $source->replicate();
                    $contingent->event_id = $event->id;
                    $contingent->source_contingent_id = $sourceContingentId;
                    $contingent->save();

                    foreach ($source->athletes as $athlete) {
                        $copy = $athlete->replicate(['school_document_path', 'school_verified_at', 'school_verified_by', 'school_verification_hash']);
                        $copy->contingent_id = $contingent->id;
                        $copy->event_age_category_id = null;
                        $copy->save();
                    }
                    foreach ($source->officials as $official) {
                        $copy = $official->replicate();
                        $copy->contingent_id = $contingent->id;
                        $copy->save();
                    }
                }
            }

            if (Registration::query()->whereBelongsTo($event)->whereBelongsTo($contingent)->exists()) {
                throw ValidationException::withMessages(['contingent_id' => 'Kontingen ini sudah memiliki registrasi untuk event tersebut.']);
            }

            $isPaid = (bool) $event->is_paid;
            $amount = $isPaid ? (float) $event->fee_per_contingent : 0;
            $verificationCode = $isPaid ? Registration::nextVerificationCode($event->id) : null;

            return Registration::create([
                'event_id' => $event->id,
                'contingent_id' => $contingent->id,
                'registration_number' => 'REG-'.$event->start_date?->format('Y').'-'.Str::upper((string) Str::ulid()),
                'status' => RegistrationStatus::Pending,
                'total_amount' => $amount,
                'final_amount' => $amount + ($verificationCode ?? 0),
                'verification_code' => $verificationCode,
                'payment_status' => $isPaid ? PaymentStatus::Pending : PaymentStatus::Verified,
                'payment_amount' => 0,
                'payment_note' => $isPaid ? null : 'Event gratis; pembayaran tidak diperlukan.',
                'notes' => $validated['notes'] ?? null,
            ]);
        });

        return redirect()->route('admin.pendaftaran.registrasi.detail', ['registration' => $registration, 'step' => 2])
            ->with('success', 'Registrasi kontingen berhasil dibuat.');
    }

    public function destroy(Request $request, Registration $registration): RedirectResponse
    {
        $this->ensureTenantRegistration($request, $registration);
        $event = $registration->event;
        abort_unless($event instanceof Event && $this->canManageRegistration($request, $registration), 403);

        $isAdmin = $request->user()?->hasAnyRole(['Super Admin', 'Admin'])
            || $this->canManageMatchEntries($request, $event);

        if ($registration->status === RegistrationStatus::Verified && ! $isAdmin) {
            throw ValidationException::withMessages([
                'registration' => 'Registrasi yang sudah terverifikasi hanya dapat dihapus oleh Admin atau Penyelenggara Event.',
            ]);
        }

        $contingent = $registration->contingent;
        $contingentName = $contingent?->name ?? 'Kontingen';
        $regNumber = $registration->registration_number;

        DB::transaction(function () use ($registration, $event, $contingent, $contingentName): void {
            $athleteIds = $contingent ? $contingent->athletes()->pluck('id') : collect();

            if ($athleteIds->isNotEmpty()) {
                $hasActiveMatches = TournamentMatch::query()
                    ->where('event_id', $event->id)
                    ->where(function ($query) use ($athleteIds) {
                        $query->whereIn('red_entry_id', function ($sub) use ($athleteIds) {
                            $sub->select('id')->from('athlete_match_category_entries')->whereIn('athlete_id', $athleteIds);
                        })
                            ->orWhereIn('blue_entry_id', function ($sub) use ($athleteIds) {
                                $sub->select('id')->from('athlete_match_category_entries')->whereIn('athlete_id', $athleteIds);
                            })
                            ->orWhereIn('participant_entry_id', function ($sub) use ($athleteIds) {
                                $sub->select('id')->from('athlete_match_category_entries')->whereIn('athlete_id', $athleteIds);
                            });
                    })
                    ->whereIn('status', ['in_progress', 'completed'])
                    ->exists();

                if ($hasActiveMatches) {
                    throw ValidationException::withMessages([
                        'registration' => "Registrasi {$contingentName} tidak dapat dihapus karena sudah memiliki pertandingan yang sedang atau telah berlangsung.",
                    ]);
                }

                AthleteMatchCategoryEntry::query()
                    ->where('event_id', $event->id)
                    ->whereIn('athlete_id', $athleteIds)
                    ->delete();
            }

            EmbuTeamTechnique::query()
                ->where('event_id', $event->id)
                ->where('contingent_id', $registration->contingent_id)
                ->delete();

            if ($registration->payment_proof_path && Storage::exists($registration->payment_proof_path)) {
                Storage::delete($registration->payment_proof_path);
            }

            $registration->delete();
        });

        return back()->with('success', "Registrasi {$contingentName} ({$regNumber}) berhasil dihapus.");
    }

    /**
     * Display the registration detail / wizard review page.
     */
    public function detail(Request $request, Registration $registration): Response
    {
        $payload = $this->viewService->getDetailPayload($request, $registration);

        return Inertia::render('Admin/Registration/WizardDetail', $payload);
    }

    /**
     * Display the registration match categories overview page.
     */
    public function matchGroups(Request $request): Response|RedirectResponse
    {
        if ($this->viewService->isContingentPortalUser($request)) {
            return redirect()->route('kontingen.registrasi');
        }

        $result = $this->viewService->getMatchGroupsPayload($request);

        if ($result instanceof RedirectResponse) {
            return $result;
        }

        return Inertia::render('Admin/Registration/MatchGroups', $result);
    }

    /**
     * Display the registration match categories detailed breakdown report.
     */
    public function matchCategoriesReport(Request $request): Response|RedirectResponse
    {
        if ($this->viewService->isContingentPortalUser($request)) {
            return redirect()->route('kontingen.registrasi');
        }

        $result = $this->reportService->getMatchCategoriesReportPayload($request);

        if ($result instanceof RedirectResponse) {
            return $result;
        }

        return Inertia::render('Admin/Registration/MatchCategoriesReport', $result);
    }

    /**
     * Export match groups and athlete entries as a native Excel XLSX workbook.
     */
    public function exportMatchGroups(
        Request $request,
        RegistrationWorkbookService $workbookService,
    ): HttpResponse {
        $events = $this->registrationEventsForRequest($request);
        $event = $events->firstWhere('id', $request->attributes->get('tenantEvent')?->id ?? $request->query('event_id'))
            ?? $events->firstWhere('is_active', true)
            ?? $events->first();
        abort_unless($event instanceof Event, 404, 'Event belum tersedia.');

        $eventStaff = $this->canManageMatchEntries($request, $event);
        $isContingentOwner = $event->contingents()->where('user_id', $request->user()?->id)->exists();
        abort_unless($eventStaff || $isContingentOwner || $this->isViewerUser($request, $event), 403);

        $export = $workbookService->exportMatchGroups($event, $request);

        return response($export['content'], 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$export['filename'].'"',
            'Content-Length' => (string) strlen($export['content']),
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }

    /**
     * Display the athlete document verification list.
     */
    public function verifikasi(Request $request): Response
    {
        $payload = $this->viewService->getVerifikasiPayload($request);

        return Inertia::render('Admin/Registration/Verification', $payload);
    }

    /**
     * Export athlete verification list as a native Excel XLSX workbook.
     */
    public function exportVerifikasi(
        Request $request,
        RegistrationWorkbookService $workbookService,
    ): HttpResponse {
        $events = $this->registrationEventsForRequest($request);
        $activeEvent = $events->firstWhere('id', $request->attributes->get('tenantEvent')?->id ?? $request->input('event_id'))
            ?? $events->firstWhere('is_active', true)
            ?? $events->first();
        abort_unless($activeEvent instanceof Event, 404, 'Event belum tersedia.');

        abort_unless(
            $request->user()?->hasAnyRole(['Super Admin', 'Admin'])
            || $this->canManageMatchEntries($request, $activeEvent)
            || $this->isViewerUser($request, $activeEvent),
            403
        );

        $export = $workbookService->exportVerification($activeEvent, $request);

        return response($export['content'], 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$export['filename'].'"',
            'Content-Length' => (string) strlen($export['content']),
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }

    /**
     * Verify a registration document and payment.
     */
    public function verifyRegistration(Request $request, Registration $registration): RedirectResponse
    {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($this->canManageMatchEntries($request, $registration->event), 403);

        DB::transaction(function () use ($registration): void {
            $event = Event::query()->whereKey($registration->event_id)->lockForUpdate()->firstOrFail();
            $registration = Registration::query()->whereKey($registration)->lockForUpdate()->firstOrFail();
            $registration->setRelation('event', $event);
            $this->eligibility->validateRegistration($registration);
            $registration->update(['status' => RegistrationStatus::Verified]);
        }, 3);

        return redirect()->back()->with('success', "Registrasi {$registration->registration_number} berhasil disetujui & diverifikasi.");
    }

    /**
     * Reject a registration document or payment.
     */
    public function rejectRegistration(Request $request, Registration $registration): RedirectResponse
    {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($this->canManageMatchEntries($request, $registration->event), 403);

        $registration->update([
            'status' => RegistrationStatus::Rejected,
        ]);

        return redirect()->back()->with('success', "Registrasi {$registration->registration_number} ditandai sebagai ditolak.");
    }

    public function submitPayment(StoreRegistrationPaymentRequest $request, Registration $registration): RedirectResponse
    {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($this->canManageRegistration($request, $registration), 403);
        $this->ensureRegistrationEditable($request, $registration);

        if (! $registration->event?->is_paid) {
            throw ValidationException::withMessages([
                'payment_method_id' => 'Event gratis tidak memerlukan pembayaran.',
            ]);
        }

        $validated = $request->validated();
        $paymentMethod = $registration->event?->paymentMethods()
            ->whereKey($validated['payment_method_id'])
            ->first();

        if (! $paymentMethod) {
            throw ValidationException::withMessages([
                'payment_method_id' => 'Metode pembayaran tidak tersedia untuk event registrasi ini.',
            ]);
        }

        $paymentProofPath = $registration->payment_proof_path;

        if ($request->hasFile('payment_proof')) {
            $paymentProofPath = $request->file('payment_proof')->store('registration-payments');

            if ($registration->payment_proof_path) {
                Storage::delete($registration->payment_proof_path);
            }
        }

        $registration->update([
            'payment_method_id' => $paymentMethod->id,
            'payment_status' => PaymentStatus::Submitted,
            'payment_amount' => $validated['payment_amount'],
            'payment_reference' => $validated['payment_reference'] ?? null,
            'payment_proof_path' => $paymentProofPath,
            'payment_submitted_at' => now(),
            'payment_verified_at' => null,
            'payment_verified_by' => null,
            'payment_note' => $validated['payment_note'] ?? null,
        ]);

        return back()->with('success', "Pembayaran {$registration->registration_number} berhasil dicatat dan menunggu verifikasi.");
    }

    public function verifyPayment(Request $request, Registration $registration): RedirectResponse
    {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($this->canManageMatchEntries($request, $registration->event), 403);
        abort_unless($registration->event?->is_paid, 422);
        abort_unless($registration->payment_status === PaymentStatus::Submitted, 422);

        $registration->update([
            'payment_status' => PaymentStatus::Verified,
            'payment_verified_at' => now(),
            'payment_verified_by' => $request->user()?->id,
        ]);

        return back()->with('success', "Pembayaran {$registration->registration_number} telah diverifikasi.");
    }

    public function rejectPayment(Request $request, Registration $registration): RedirectResponse
    {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($this->canManageMatchEntries($request, $registration->event), 403);
        abort_unless($registration->event?->is_paid, 422);
        abort_unless($registration->payment_status === PaymentStatus::Submitted, 422);

        $validated = $request->validate([
            'payment_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $registration->update([
            'payment_status' => PaymentStatus::Rejected,
            'payment_verified_at' => now(),
            'payment_verified_by' => $request->user()?->id,
            'payment_note' => $validated['payment_note'] ?? $registration->payment_note,
        ]);

        return back()->with('success', "Pembayaran {$registration->registration_number} ditolak untuk diperbaiki.");
    }

    /**
     * Enroll an athlete into an event match category.
     */
    public function storeAthleteMatchCategoryEntry(StoreAthleteMatchCategoryEntryRequest $request, Athlete $athlete): RedirectResponse
    {
        return $this->addMatchCategoryForEvent($request, $this->eventForRequest($request), $athlete);
    }

    public function storeRegistrationAthleteMatchCategoryEntry(
        StoreAthleteMatchCategoryEntryRequest $request,
        Registration $registration,
        Athlete $athlete
    ): RedirectResponse {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($athlete->contingent_id === $registration->contingent_id, 404);
        abort_unless($this->canManageRegistration($request, $registration), 403);
        $this->ensureRegistrationEditable($request, $registration);

        return $this->addMatchCategoryForEvent($request, $registration->event, $athlete, true);
    }

    private function addMatchCategoryForEvent(
        StoreAthleteMatchCategoryEntryRequest $request,
        ?Event $activeEvent,
        Athlete $athlete,
        bool $allowContingentOwner = false,
    ): RedirectResponse {
        $isContingentOwner = $allowContingentOwner && $athlete->contingent?->user_id === $request->user()?->id;
        abort_unless($activeEvent instanceof Event && ($this->canManageMatchEntries($request, $activeEvent) || $isContingentOwner), 403);

        $this->entryService->addMatchCategory(
            $activeEvent,
            $athlete,
            $request->validated('event_match_category_id'),
            (int) ($request->validated('team_number') ?? 1)
        );

        return back()->with('success', "Nomor pertandingan berhasil ditambahkan untuk {$athlete->name}.");
    }

    /**
     * Remove an athlete's event match category entry.
     */
    public function destroyAthleteMatchCategoryEntry(Request $request, Athlete $athlete, AthleteMatchCategoryEntry $entry): RedirectResponse
    {
        $activeEvent = $this->eventForRequest($request);
        abort_unless(
            $activeEvent instanceof Event && $request->user()?->hasAnyRole(['Super Admin', 'Admin']),
            403,
            'Hanya Admin dan Super Admin sistem yang memiliki wewenang untuk menghapus nomor pertandingan.'
        );

        $this->entryService->destroyAthleteMatchCategoryEntry($activeEvent, $athlete, $entry);

        return back()->with('success', "Nomor pertandingan untuk {$athlete->name} berhasil dihapus.");
    }

    /**
     * Bulk store Entry by Number (mass category selection for a contingent).
     */
    public function storeEntryByNumber(Request $request, Registration $registration): RedirectResponse
    {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($this->canManageRegistration($request, $registration), 403);
        $this->ensureRegistrationEditable($request, $registration);

        $validated = $request->validate([
            'category_ids' => 'required|array|min:1',
            'category_ids.*' => 'required|uuid|exists:event_match_categories,id',
            'athlete_assignments' => 'nullable|array',
            'athlete_assignments.*' => 'nullable|uuid|exists:athletes,id',
        ]);

        $this->entryService->storeEntryByNumber(
            $registration,
            $validated['category_ids'],
            $validated['athlete_assignments'] ?? []
        );

        $categoryCount = count(collect($validated['category_ids'])->unique());

        return back()->with('success', "Entry by Number berhasil disimpan untuk kontingen {$registration->contingent?->name} ({$categoryCount} nomor pertandingan).");
    }

    public function destroyRegistrationAthleteMatchCategoryEntry(
        Request $request,
        Registration $registration,
        Athlete $athlete,
        AthleteMatchCategoryEntry $entry
    ): RedirectResponse {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($registration->event instanceof Event && $this->canManageRegistration($request, $registration), 403);
        $this->ensureRegistrationEditable($request, $registration);

        $this->entryService->destroyRegistrationAthleteMatchCategoryEntry($registration, $athlete, $entry);

        return back()->with('success', "Nomor pertandingan untuk {$athlete->name} berhasil dihapus.");
    }

    public function updateRegistrationAthleteTeam(
        Request $request,
        Registration $registration,
        Athlete $athlete,
        AthleteMatchCategoryEntry $entry
    ): RedirectResponse {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($registration->event instanceof Event && $this->canManageRegistration($request, $registration), 403);
        $this->ensureRegistrationEditable($request, $registration);

        $validated = $request->validate(['team_number' => ['required', 'integer', 'min:1', 'max:20']]);

        $this->entryService->updateRegistrationAthleteTeam(
            $registration,
            $athlete,
            $entry,
            (int) $validated['team_number']
        );

        return back()->with('success', 'Tim atlet berhasil diperbarui.');
    }

    public function storeRegistrationTeamTechnique(
        StoreRegistrationTeamTechniqueRequest $request,
        Registration $registration,
        EventMatchCategory $category,
        int $teamNumber
    ): RedirectResponse {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($registration->event instanceof Event && $this->canManageRegistration($request, $registration), 403);
        $this->ensureRegistrationEditable($request, $registration);

        $this->entryService->storeRegistrationTeamTechnique($registration, $category, $teamNumber, $request->validated());

        return back()->with('success', 'Teknik Embu berhasil ditambahkan.');
    }

    public function destroyRegistrationTeamTechnique(
        Request $request,
        Registration $registration,
        EventMatchCategory $category,
        int $teamNumber,
        string $teamTechnique
    ): RedirectResponse {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($registration->event instanceof Event && $this->canManageRegistration($request, $registration), 403);
        $this->ensureRegistrationEditable($request, $registration);

        $this->entryService->destroyRegistrationTeamTechnique($registration, $category, $teamNumber, $teamTechnique);

        return back()->with('success', 'Teknik Embu berhasil dihapus.');
    }

    public function downloadPaymentProof(Request $request, Registration $registration): mixed
    {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless($this->canManageRegistration($request, $registration), 403);
        abort_unless($registration->payment_proof_path && Storage::exists($registration->payment_proof_path), 404);

        return Storage::download($registration->payment_proof_path);
    }

    private function ensureTenantRegistration(Request $request, Registration $registration): void
    {
        abort_unless($request->user(), 403);

        if ($request->user()?->hasAnyRole(['Super Admin', 'Admin'])) {
            return;
        }

        $tenantEvent = $request->attributes->get('tenantEvent');
        abort_unless(! ($tenantEvent instanceof Event) || $registration->event_id === $tenantEvent->id, 404);
    }

    private function ensureRegistrationEditable(Request $request, Registration $registration): void
    {
        if ($registration->status === RegistrationStatus::Verified
            && ! $this->canManageMatchEntries($request, $registration->event)) {
            throw ValidationException::withMessages([
                'registration' => 'Registrasi sudah diverifikasi dan dikunci. Hubungi admin atau penyelenggara event jika data perlu diperbaiki.',
            ]);
        }
    }

    private function eventForRequest(Request $request): ?Event
    {
        $tenantEvent = $request->attributes->get('tenantEvent');

        $events = $this->registrationEventsForRequest($request);

        return $events->firstWhere('id', $tenantEvent?->id ?? $request->input('event_id'))
            ?? $events->firstWhere('is_active', true)
            ?? $events->first();
    }

    private function registrationEventsForRequest(Request $request): Collection
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        if ($tenantEvent instanceof Event) {
            return collect([$tenantEvent]);
        }

        $user = $request->user();
        if (! $user) {
            return collect();
        }

        return Event::query()
            ->when(! $user->hasAnyRole(['Super Admin', 'Admin', 'Pertandingan']), fn ($query) => $query->where(
                fn ($eventQuery) => $eventQuery->whereHas('users', fn ($usersQuery) => $usersQuery->whereKey($user->id))
                    ->orWhereHas('contingents', fn ($contingentsQuery) => $contingentsQuery->where('user_id', $user->id))
            ))
            ->orderByDesc('is_active')
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->get();
    }

    /**
     * @param  Collection<int, Event>  $events
     * @return Collection<int, array{id: string, name: string, city: ?string, date_label: string, status: string, status_label: string, is_active: bool, is_paid: bool, option_description: string}>
     */
    private function eventOptions(Collection $events): Collection
    {
        return $events->map(function (Event $event): array {
            $dateLabel = $event->start_date?->translatedFormat('d M Y').' – '.$event->end_date?->translatedFormat('d M Y');

            return [
                'id' => $event->id,
                'name' => $event->name,
                'city' => $event->city,
                'date_label' => $dateLabel,
                'status' => $event->status->value,
                'status_label' => $event->status->label(),
                'is_active' => (bool) $event->is_active,
                'is_paid' => (bool) $event->is_paid,
                'option_description' => implode(' · ', array_filter([
                    $event->status->label(),
                    $dateLabel,
                    $event->city,
                    $event->is_active ? 'Operasional' : 'Nonaktif operasional',
                ])),
            ];
        })->values();
    }

    private function isViewerUser(Request $request, ?Event $event): bool
    {
        $user = $request->user();
        if (! $user || ! $event instanceof Event) {
            return false;
        }

        return $user->hasRole('Viewer') || $event->accessRoleFor($user) === Event::AccessRoleViewer;
    }

    private function canManageMatchEntries(Request $request, ?Event $event): bool
    {
        $user = $request->user();

        if (! $user || ! $event instanceof Event) {
            return false;
        }

        if ($user->hasAnyRole(['Super Admin', 'Admin', 'Pertandingan'])) {
            return true;
        }

        return in_array($event->accessRoleFor($user), [
            Event::AccessRoleResponsible,
            Event::AccessRoleAdmin,
            Event::AccessRoleStaff,
        ], true);
    }

    private function canManageRegistration(Request $request, Registration $registration): bool
    {
        return $this->canManageMatchEntries($request, $registration->event)
            || $registration->contingent?->user_id === $request->user()?->id;
    }
}
