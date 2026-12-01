<?php

namespace App\Http\Controllers\Admin\Registration;

use App\Enums\RegistrationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Registration\SaveWizardOfficialRequest;
use App\Http\Requests\Admin\Registration\UpdateWizardContingentRequest;
use App\Models\Athlete;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\Contingent;
use App\Models\Event;
use App\Models\Official;
use App\Models\Registration;
use App\Services\ParticipantEligibilityService;
use App\Services\Registration\RegistrationWizardService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class RegistrationWizardController extends Controller
{
    public function __construct(
        private readonly RegistrationWizardService $wizardService,
        private readonly ParticipantEligibilityService $eligibility
    ) {}

    public function updateContingent(UpdateWizardContingentRequest $request, Registration $registration): RedirectResponse
    {
        $this->authorizeRegistrationMutation($request, $registration);
        $this->wizardService->updateContingent($registration, $request->validated());

        return back()->with('success', 'Data kontingen tersimpan.');
    }

    public function saveOfficial(SaveWizardOfficialRequest $request, Registration $registration, ?Official $official = null): RedirectResponse
    {
        $this->authorizeRegistrationMutation($request, $registration);
        $this->wizardService->saveOfficial($registration, $request->validated(), $official);

        return back()->with('success', 'Official pendamping tersimpan.');
    }

    public function deleteOfficial(Request $request, Registration $registration, Official $official): RedirectResponse
    {
        $this->authorizeRegistrationMutation($request, $registration);
        $this->wizardService->deleteOfficial($registration, $official);

        return back()->with('success', 'Official pendamping dihapus.');
    }

    public function copyOfficial(Request $request, Registration $registration): RedirectResponse
    {
        $this->authorizeRegistrationMutation($request, $registration);
        $data = $request->validate(['official_id' => ['required', 'uuid', 'exists:officials,id']]);
        $source = Official::query()->with('contingent')->findOrFail($data['official_id']);
        $this->authorizeSource($request, $registration, $source->contingent);

        $this->wizardService->copyOfficial($registration, $data['official_id']);

        return back()->with('success', 'Official dari master berhasil diambil.');
    }

    public function copyAthlete(Request $request, Registration $registration): RedirectResponse
    {
        $this->authorizeRegistrationMutation($request, $registration);
        $data = $request->validate(['athlete_id' => ['required', 'uuid', 'exists:athletes,id']]);
        $source = Athlete::query()->with('contingent')->findOrFail($data['athlete_id']);
        $this->authorizeSource($request, $registration, $source->contingent);

        $this->wizardService->copyAthlete($registration, $data['athlete_id'], $request->user());

        return back()->with('success', 'Atlet dari master berhasil diambil. Pilih nomor pertandingannya pada data atlet.');
    }

    public function athletePhoto(Request $request, Registration $registration, Athlete $athlete): mixed
    {
        $this->authorizeRegistration($request, $registration);
        abort_unless($athlete->contingent_id === $registration->contingent_id
            && $athlete->profile_photo_path && Storage::exists($athlete->profile_photo_path), 404);

        return Storage::response($athlete->profile_photo_path);
    }

    public function saveAthlete(Request $request, Registration $registration, ?Athlete $athlete = null): RedirectResponse
    {
        $this->authorizeRegistrationMutation($request, $registration);

        $data = $request->validate([
            ...$this->eligibility->schoolInputRules(),
            'school_document' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
            'name' => ['required', 'string', 'max:255'],
            'nik' => ['nullable', 'digits:16'],
            'kenshi_number' => ['nullable', 'string', 'max:50'],
            'gender' => ['required', Rule::in(['male', 'female', 'putra', 'putri', 'L', 'P'])],
            'birth_place' => ['nullable', 'string', 'max:255'],
            'birth_date' => ['required', 'date', 'before:today'],
            'event_age_category_id' => ['required', 'uuid', 'exists:event_age_categories,id'],
            'blood_type' => ['nullable', Rule::in(['A', 'B', 'AB', 'O'])],
            'dojo_name' => ['nullable', 'string', 'max:255'],
            'kyu_dan' => ['required', 'string', 'max:50'],
            'bpjs_number' => ['nullable', 'string', 'max:40'],
            'bpjs_status' => ['nullable', Rule::in(['active', 'inactive', 'none'])],
            'weight' => ['nullable', 'numeric', 'min:20', 'max:200'],
            'photo' => ['nullable', 'image', 'max:5120'],
            'category_ids' => ['array', 'max:20'],
            'category_ids.*' => ['uuid', 'distinct'],
            'promoted_category_ids' => ['array'],
            'promoted_category_ids.*' => ['uuid', 'distinct'],
            'joined_age_category_id' => ['nullable', 'uuid', 'exists:event_age_categories,id'],
        ]);

        $this->wizardService->saveAthlete(
            $registration,
            $data,
            $athlete,
            $request->file('photo'),
            $request->file('school_document'),
            $request->user()
        );

        return back()->with('success', 'Data dan nomor pertandingan atlet tersimpan.');
    }

    public function schoolDocument(Request $request, Registration $registration, Athlete $athlete): mixed
    {
        $this->authorizeRegistration($request, $registration);
        abort_unless($athlete->contingent_id === $registration->contingent_id, 404);
        abort_unless($athlete->school_document_path && Storage::disk('local')->exists($athlete->school_document_path), 404);

        return Storage::disk('local')->response(
            $athlete->school_document_path,
            null,
            ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']
        );
    }

    public function verifySchool(Request $request, Registration $registration, Athlete $athlete): RedirectResponse
    {
        $this->authorizeRegistration($request, $registration);
        $user = $request->user();
        abort_unless($user->hasAnyRole(['Super Admin', 'Admin']) || in_array($registration->event->accessRoleFor($user), [
            Event::AccessRoleResponsible, Event::AccessRoleAdmin, Event::AccessRoleStaff,
        ], true), 403);
        $request->validate(['confirmed' => ['accepted']]);

        $this->wizardService->verifySchool($registration, $athlete, $user);

        return back()->with('success', 'Data sekolah dan kelas atlet telah diverifikasi.');
    }

    public function updateTeam(Request $request, Registration $registration, AthleteMatchCategoryEntry $entry): RedirectResponse
    {
        $this->authorizeRegistrationMutation($request, $registration);
        $validated = $request->validate([
            'team_number' => ['required', 'integer', 'min:1', 'max:20'],
            'swap_entry_id' => ['nullable', 'uuid'],
        ]);

        $this->wizardService->updateTeam(
            $registration,
            $entry,
            (int) $validated['team_number'],
            $validated['swap_entry_id'] ?? null
        );

        return back()->with('success', 'Susunan tim diperbarui.');
    }

    public function recalculate(Request $request, Registration $registration): RedirectResponse
    {
        $this->authorizeRegistrationMutation($request, $registration);
        $this->wizardService->recalculate($registration);

        return back()->with('success', 'Ringkasan biaya diperbarui.');
    }

    private function authorizeRegistration(Request $request, Registration $registration): void
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        abort_unless($request->user() && (! $tenantEvent || $tenantEvent->id === $registration->event_id), 404);
        $user = $request->user();
        abort_unless($this->canManageEvent($request, $registration) || $registration->contingent?->user_id === $user->id, 403);
    }

    private function authorizeRegistrationMutation(Request $request, Registration $registration): void
    {
        $this->authorizeRegistration($request, $registration);

        if ($registration->status === RegistrationStatus::Verified && ! $this->canManageEvent($request, $registration)) {
            throw ValidationException::withMessages([
                'registration' => 'Registrasi sudah diverifikasi dan dikunci. Hubungi admin atau penyelenggara event jika data perlu diperbaiki.',
            ]);
        }
    }

    private function canManageEvent(Request $request, Registration $registration): bool
    {
        $user = $request->user();

        return (bool) ($user && ($user->hasAnyRole(['Super Admin', 'Admin'])
            || in_array($registration->event?->accessRoleFor($user), [
                Event::AccessRoleResponsible,
                Event::AccessRoleAdmin,
                Event::AccessRoleStaff,
            ], true)));
    }

    private function authorizeSource(Request $request, Registration $registration, ?Contingent $source): void
    {
        abort_unless($source !== null, 404);
        $user = $request->user();
        abort_unless($user->hasAnyRole(['Super Admin', 'Admin']) || $source->user_id === $user->id
            || ($source->event_id === $registration->event_id && in_array($registration->event->accessRoleFor($user), [
                Event::AccessRoleResponsible,
                Event::AccessRoleAdmin,
                Event::AccessRoleStaff,
            ], true)), 403);
    }
}
