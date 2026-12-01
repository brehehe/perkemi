<?php

namespace App\Services\Registration;

use App\Enums\PaymentStatus;
use App\Enums\RegistrationStatus;
use App\Models\Athlete;
use App\Models\AthleteMatchCategoryEntry;
use App\Models\Contingent;
use App\Models\EmbuTeamTechnique;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\Kyu;
use App\Models\Official;
use App\Models\Registration;
use App\Models\Technique;
use App\Services\ParticipantEligibilityService;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class RegistrationViewService
{
    public function __construct(private ParticipantEligibilityService $eligibility) {}

    /**
     * Build page payload for the registration listing (Index).
     */
    public function getRegistrasiData(
        Request $request,
        ?Event $activeEvent,
        Collection $events,
        bool $eventStaff,
        bool $isViewer,
    ): array {
        $search = $request->string('search')->trim()->limit(100)->toString();
        $requestedStatus = $request->string('status', 'all')->toString();
        $status = in_array($requestedStatus, ['all', 'pending', 'verified', 'rejected'], true)
            ? $requestedStatus
            : 'all';
        $perPage = min(100, max(10, $request->integer('per_page', 25)));
        $isRegistrationOwner = ! $eventStaff
            && ! $isViewer
            && $activeEvent instanceof Event
            && $activeEvent->contingents()->where('user_id', $request->user()?->id)->exists();
        $canEditRegistrations = $eventStaff || $isRegistrationOwner;

        return [
            'registrationBoard' => Inertia::defer(
                fn (): array => $this->getRegistrationBoard(
                    $request,
                    $activeEvent,
                    $eventStaff,
                    $isViewer,
                    $search,
                    $status,
                    $perPage,
                ),
                'registration-board',
                rescue: true,
            ),
            'activeEvent' => $activeEvent?->only([
                'id',
                'name',
                'city',
                'start_date',
                'end_date',
                'is_active',
                'is_paid',
            ]),
            'eventOptions' => $this->eventOptions($events),
            'paymentMethods' => Inertia::optional(fn () => $activeEvent instanceof Event && $activeEvent->is_paid
                ? $activeEvent->paymentMethods()
                    ->where('payment_methods.is_active', true)
                    ->get(['payment_methods.id', 'name', 'type', 'provider', 'account_name', 'account_number'])
                : collect()),
            'canCreate' => $canEditRegistrations,
            'canEditRegistrations' => $canEditRegistrations,
            'canManageRegistrations' => $eventStaff,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'per_page' => $perPage,
                'event_id' => $activeEvent?->id,
            ],
        ];
    }

    /**
     * @return array{registrations: mixed, stats: array<string, int|float>}
     */
    private function getRegistrationBoard(
        Request $request,
        ?Event $activeEvent,
        bool $eventStaff,
        bool $isViewer,
        string $search,
        string $status,
        int $perPage,
    ): array {
        $scope = function ($query) use ($request, $activeEvent, $eventStaff, $isViewer): void {
            if (! $request->user()?->hasAnyRole(['Super Admin', 'Admin']) && ! $eventStaff && ! $isViewer) {
                $query->whereHas('contingent', fn ($contingentQuery) => $contingentQuery->where('user_id', $request->user()?->id));
            }

            if ($activeEvent instanceof Event) {
                $query->whereBelongsTo($activeEvent);
            } else {
                $query->whereRaw('1 = 0');
            }
        };

        $query = Registration::query()
            ->select([
                'id',
                'event_id',
                'contingent_id',
                'registration_number',
                'status',
                'total_amount',
                'final_amount',
                'payment_method_id',
                'payment_status',
                'payment_amount',
                'payment_reference',
                'payment_proof_path',
                'payment_note',
                'created_at',
            ])
            ->with([
                'contingent:id,name,city,manager_name,phone',
                'paymentMethod:id,name,type,provider,account_name,account_number',
            ])
            ->tap($scope)
            ->latest('created_at')
            ->latest('id');

        if ($search !== '') {
            $searchPattern = '%'.addcslashes($search, '\\%_').'%';
            $query->where(function ($searchQuery) use ($searchPattern): void {
                $searchQuery->whereLike('registration_number', $searchPattern, caseSensitive: false)
                    ->orWhereHas('contingent', function ($contingentQuery) use ($searchPattern): void {
                        $contingentQuery->whereLike('name', $searchPattern, caseSensitive: false)
                            ->orWhereLike('city', $searchPattern, caseSensitive: false)
                            ->orWhereLike('manager_name', $searchPattern, caseSensitive: false);
                    });
            });
        }

        if ($status !== 'all') {
            $query->where('status', $status);
        }

        $registrationStatsQuery = Registration::query()->tap($scope);
        $rawStats = $registrationStatsQuery
            ->selectRaw('
                COUNT(*) as total_registrations,
                COUNT(CASE WHEN status = ? THEN 1 END) as verified_count,
                COUNT(CASE WHEN status = ? THEN 1 END) as pending_count,
                COUNT(CASE WHEN status = ? THEN 1 END) as rejected_count,
                COUNT(CASE WHEN payment_status = ? THEN 1 END) as payment_review_count,
                COALESCE(SUM(CASE WHEN payment_status = ? THEN payment_amount ELSE 0 END), 0) as total_amount
            ', [
                RegistrationStatus::Verified->value,
                RegistrationStatus::Pending->value,
                RegistrationStatus::Rejected->value,
                PaymentStatus::Submitted->value,
                PaymentStatus::Verified->value,
            ])
            ->first();

        return [
            'registrations' => $query->paginate($perPage)->withQueryString(),
            'stats' => [
                'total_registrations' => (int) ($rawStats?->total_registrations ?? 0),
                'verified_count' => (int) ($rawStats?->verified_count ?? 0),
                'pending_count' => (int) ($rawStats?->pending_count ?? 0),
                'rejected_count' => (int) ($rawStats?->rejected_count ?? 0),
                'payment_review_count' => (int) ($rawStats?->payment_review_count ?? 0),
                'total_amount' => (float) ($rawStats?->total_amount ?? 0),
            ],
        ];
    }

    /**
     * Build page payload for the registration detail (WizardDetail).
     */
    public function getDetailData(
        Request $request,
        Registration $registration,
        bool $eventStaff,
        bool $registrationOwner,
    ): array {
        $event = $registration->event;

        $registration->load([
            'contingent:id,event_id,user_id,name,city,manager_name,phone,email,address',
            'event:id,name,city,start_date,is_paid,fee_per_athlete,fee_per_contingent,max_match_categories_per_athlete,allow_cross_age_group_embu,participant_rules',
            'paymentMethod:id,name,type,provider,account_name,account_number',
        ]);

        $admin = $request->user()?->hasAnyRole(['Super Admin', 'Admin']);
        $registrationLocked = $registration->status === RegistrationStatus::Verified && ! $eventStaff;
        $canManage = $eventStaff || ($registrationOwner && ! $registrationLocked);

        $sourceScope = fn ($query) => $query->where(function ($contingentQuery) use ($request, $event, $eventStaff): void {
            $contingentQuery->where('user_id', $request->user()->id);
            if ($eventStaff) {
                $contingentQuery->orWhere('event_id', $event->id);
            }
        });

        $resolvedAthletes = null;
        $athletesResolver = function () use ($registration, $event, &$resolvedAthletes) {
            if ($resolvedAthletes !== null) {
                return $resolvedAthletes;
            }

            $athletes = Athlete::query()
                ->whereBelongsTo($registration->contingent)
                ->with(['matchCategoryEntries' => fn ($query) => $query
                    ->whereBelongsTo($event)
                    ->select(['id', 'athlete_id', 'event_match_category_id', 'team_number', 'age_group_promotion'])])
                ->orderBy('name')
                ->get([
                    'id', 'contingent_id', 'event_age_category_id', 'name', 'nik', 'kenshi_number', 'gender',
                    'birth_place', 'birth_date', 'blood_type', 'dojo_name', 'kyu_dan', 'bpjs_number',
                    'bpjs_status', 'profile_photo_path', 'weight', 'school_name', 'school_level',
                    'school_entry_year', 'school_grade', 'school_document_path', 'school_verified_at',
                    'school_verified_by', 'school_verification_hash',
                ]);

            $athletes->each(function (Athlete $athlete) use ($event): void {
                $athlete->setAttribute('school_verification_valid', $this->eligibility->schoolVerified($event, $athlete));
                $athlete->setAttribute('eligibility_errors', array_values($this->eligibility->profileErrors($event, $athlete)));
                $athlete->setAttribute('expected_school_grade', $this->eligibility->expectedGrade($event, $athlete));
            });

            return $resolvedAthletes = $athletes;
        };

        $categoriesResolver = function () use ($event, $athletesResolver) {
            $categories = $event->matchCategories()
                ->where('is_active', true)
                ->whereNull('merged_into_id')
                ->with('ageCategory:id,name,min_age,max_age')
                ->orderBy('order')
                ->get(['id', 'name', 'type', 'gender', 'age_category_id', 'min_kyu', 'max_kyu', 'min_weight', 'max_weight', 'max_athletes_per_team']);

            if ($categories->count() <= 30) {
                $athletes = $athletesResolver();
                $eligibilityEnabled = $this->eligibility->enabled($event);
                $eventStartDate = $event->start_date ? CarbonImmutable::instance($event->start_date) : null;

                $athleteData = [];
                $athletesByAgeCat = [];
                $athletesWithoutAgeCat = [];

                foreach ($athletes as $athlete) {
                    $hasProfileErrors = $eligibilityEnabled && ! empty($athlete->eligibility_errors);
                    $age = ($eventStartDate && $athlete->birth_date)
                        ? (int) CarbonImmutable::instance($athlete->birth_date)->diffInYears($eventStartDate)
                        : null;

                    $d = [
                        'id' => $athlete->id,
                        'hasProfileErrors' => $hasProfileErrors,
                        'weight' => $athlete->weight !== null ? (float) $athlete->weight : null,
                        'event_age_category_id' => $athlete->event_age_category_id,
                        'birth_date' => $athlete->birth_date,
                        'age' => $age,
                    ];
                    $athleteData[$athlete->id] = $d;

                    if ($athlete->event_age_category_id) {
                        $athletesByAgeCat[$athlete->event_age_category_id][] = $d;
                    } else {
                        $athletesWithoutAgeCat[] = $d;
                    }
                }

                $categories->each(function (EventMatchCategory $category) use ($athleteData, $athletesByAgeCat, $athletesWithoutAgeCat, $eligibilityEnabled): void {
                    $minWeight = $category->min_weight !== null ? (float) $category->min_weight : null;
                    $maxWeight = $category->max_weight !== null ? (float) $category->max_weight : null;
                    $ageCategory = $category->ageCategory;
                    $ageCatId = $ageCategory?->id;
                    $minAge = $ageCategory?->min_age !== null ? (int) $ageCategory->min_age : null;
                    $maxAge = $ageCategory?->max_age !== null ? (int) $ageCategory->max_age : null;

                    $candidatePool = [];
                    if ($ageCatId !== null) {
                        if (isset($athletesByAgeCat[$ageCatId])) {
                            $candidatePool = $athletesByAgeCat[$ageCatId];
                        }
                        if (! $eligibilityEnabled && ($minAge !== null || $maxAge !== null) && ! empty($athletesWithoutAgeCat)) {
                            $candidatePool = array_merge($candidatePool, $athletesWithoutAgeCat);
                        }
                    } else {
                        $candidatePool = array_values($athleteData);
                    }

                    $eligibleIds = [];
                    foreach ($candidatePool as $d) {
                        if ($d['hasProfileErrors']) {
                            continue;
                        }
                        if ($minWeight !== null && ($d['weight'] === null || $d['weight'] < $minWeight)) {
                            continue;
                        }
                        if ($maxWeight !== null && ($d['weight'] === null || $d['weight'] > $maxWeight)) {
                            continue;
                        }
                        if ($ageCatId !== null && $d['event_age_category_id'] !== null) {
                            if ($d['event_age_category_id'] !== $ageCatId) {
                                continue;
                            }
                        } elseif (! $eligibilityEnabled && $ageCatId !== null && ($minAge !== null || $maxAge !== null)) {
                            if ($d['birth_date'] === null) {
                                continue;
                            }
                            if (($minAge !== null && $d['age'] < $minAge) || ($maxAge !== null && $d['age'] > $maxAge)) {
                                continue;
                            }
                        }
                        $eligibleIds[] = $d['id'];
                    }
                    $category->setAttribute('eligible_athlete_ids', $eligibleIds);
                });
            }

            return $categories;
        };

        $teamTechniquesResolver = function () use ($event, $registration) {
            return EmbuTeamTechnique::query()
                ->where('event_id', $event->id)
                ->where('contingent_id', $registration->contingent_id)
                ->with('technique:id,name')
                ->orderBy('order')
                ->get(['id', 'event_match_category_id', 'team_number', 'technique_id', 'order'])
                ->map(fn (EmbuTeamTechnique $t) => [
                    'id' => $t->id,
                    'event_match_category_id' => $t->event_match_category_id,
                    'team_number' => (int) $t->team_number,
                    'order' => (int) $t->order,
                    'technique' => $t->technique ? ['name' => $t->technique->name] : null,
                ]);
        };

        $techniquesResolver = fn () => Technique::query()
            ->where('is_active', true)
            ->orderBy('order')
            ->orderBy('name')
            ->get(['id', 'name', 'kyu_id']);

        $availableOfficialsResolver = function () use ($registration, $admin, $sourceScope) {
            return Official::query()
                ->where('contingent_id', '!=', $registration->contingent_id)
                ->when(! $admin, fn ($query) => $query->whereHas('contingent', $sourceScope))
                ->with('contingent:id,name')
                ->orderBy('name')
                ->limit(200)
                ->get(['id', 'contingent_id', 'name', 'role', 'phone']);
        };

        return [
            'registration' => $registration,
            'participantRequirements' => $this->eligibility->summary($event),
            'canVerifySchool' => $eventStaff,
            'athletes' => Inertia::defer($athletesResolver, 'registration-roster', rescue: true),
            'categories' => Inertia::defer($categoriesResolver, 'registration-roster', rescue: true),
            'teamTechniques' => Inertia::defer($teamTechniquesResolver, 'registration-roster', rescue: true),
            'techniques' => Inertia::defer($techniquesResolver, 'registration-roster', rescue: true),
            'officials' => fn () => $registration->contingent->officials()->orderBy('name')->get(['id', 'name', 'role', 'phone', 'gender']),
            'availableOfficials' => $canManage ? Inertia::defer($availableOfficialsResolver, 'registration-officials', rescue: true) : [],
            'kyus' => fn () => Kyu::query()->where('is_active', true)->orderBy('order')->pluck('name'),
            'ageCategories' => fn () => $event->ageCategories()->where('is_active', true)->orderBy('order')->get(['id', 'name', 'min_age', 'max_age']),
            'paymentMethods' => fn () => $event->paymentMethods()->where('payment_methods.is_active', true)->get(['payment_methods.id', 'name', 'type', 'provider', 'account_name', 'account_number']),
            'canManage' => $canManage,
            'registrationLocked' => $registrationLocked,
        ];
    }

    /**
     * Build page payload for Match Groups & Embu teams.
     */
    public function getMatchGroupsData(
        Request $request,
        Event $event,
        bool $eventStaff,
        Collection $events,
        bool $isViewer = false,
    ): array {
        $registrations = Registration::query()
            ->whereBelongsTo($event)
            ->when(! $eventStaff && ! $isViewer, fn ($query) => $query->whereHas('contingent',
                fn ($contingentQuery) => $contingentQuery->where('user_id', $request->user()?->id)))
            ->with('contingent:id,name,city')
            ->orderBy('registration_number')
            ->get(['id', 'event_id', 'contingent_id', 'registration_number', 'status']);

        $selectedId = $request->query('registration_id');
        $registration = $selectedId
            ? $registrations->firstWhere('id', $selectedId)
            : $registrations->first();

        if ($selectedId) {
            abort_unless($registration instanceof Registration, 404);
        }

        $athletesResolver = fn () => collect();
        $categoriesResolver = fn () => collect();
        $allCategoriesResolver = fn () => collect();
        $teamTechniquesResolver = fn () => collect();
        $ageCategories = collect();
        $contingentStats = [
            'athlete_count' => 0,
            'embu_count' => 0,
            'randori_count' => 0,
            'team_count' => 0,
        ];

        if ($registration instanceof Registration) {
            $registration->load([
                'event:id,name,max_match_categories_per_athlete',
                'contingent:id,name,city,manager_name',
            ]);

            $contingentId = $registration->contingent_id;

            $athleteCount = Athlete::where('contingent_id', $contingentId)->count();
            $catStats = AthleteMatchCategoryEntry::query()
                ->where('athlete_match_category_entries.event_id', $event->id)
                ->whereIn('athlete_id', Athlete::where('contingent_id', $contingentId)->select('id'))
                ->join('event_match_categories', 'athlete_match_category_entries.event_match_category_id', '=', 'event_match_categories.id')
                ->selectRaw("
                    count(distinct case when event_match_categories.type = 'embu' then event_match_categories.id end) as embu_count,
                    count(distinct case when event_match_categories.type = 'randori' then event_match_categories.id end) as randori_count,
                    count(distinct case when event_match_categories.type = 'embu' then concat(event_match_categories.id, ':', athlete_match_category_entries.team_number) end) as team_count
                ")
                ->first();

            $contingentStats = [
                'athlete_count' => $athleteCount,
                'embu_count' => (int) ($catStats->embu_count ?? 0),
                'randori_count' => (int) ($catStats->randori_count ?? 0),
                'team_count' => (int) ($catStats->team_count ?? 0),
            ];

            $athletesResolver = function () use ($registration, $event) {
                return Athlete::query()
                    ->whereBelongsTo($registration->contingent)
                    ->with(['matchCategoryEntries' => fn ($query) => $query
                        ->select(['id', 'athlete_id', 'event_id', 'event_match_category_id', 'team_number'])
                        ->whereBelongsTo($event)])
                    ->orderBy('name')
                    ->get(['id', 'event_age_category_id', 'name', 'nik', 'kenshi_number', 'kyu_dan', 'weight'])
                    ->map(fn (Athlete $a) => [
                        'id' => $a->id,
                        'event_age_category_id' => $a->event_age_category_id,
                        'name' => $a->name,
                        'nik' => $a->nik,
                        'kenshi_number' => $a->kenshi_number,
                        'kyu_dan' => $a->kyu_dan,
                        'weight' => $a->weight ? (float) $a->weight : null,
                        'match_category_entries' => $a->matchCategoryEntries->map(fn ($e) => [
                            'id' => $e->id,
                            'event_match_category_id' => $e->event_match_category_id,
                            'team_number' => (int) ($e->team_number ?? 1),
                        ])->values()->all(),
                    ]);
            };

            $categoriesResolver = function () use ($registration, $event) {
                $participatingCategoryIds = AthleteMatchCategoryEntry::query()
                    ->where('event_id', $event->id)
                    ->whereIn('athlete_id', Athlete::whereBelongsTo($registration->contingent)->select('id'))
                    ->pluck('event_match_category_id')
                    ->unique();

                return $event->matchCategories()
                    ->where('is_active', true)
                    ->whereNull('merged_into_id')
                    ->whereIn('id', $participatingCategoryIds)
                    ->with('ageCategory:id,name')
                    ->orderBy('order')
                    ->get(['id', 'name', 'type', 'gender', 'age_category_id', 'min_weight', 'max_weight', 'max_athletes_per_team'])
                    ->map(fn (EventMatchCategory $c) => [
                        'id' => $c->id,
                        'name' => $c->name,
                        'type' => $c->type,
                        'gender' => $c->gender,
                        'age_category_id' => $c->age_category_id,
                        'min_weight' => $c->min_weight ? (float) $c->min_weight : null,
                        'max_weight' => $c->max_weight ? (float) $c->max_weight : null,
                        'max_athletes_per_team' => (int) ($c->max_athletes_per_team ?? 1),
                        'ageCategory' => $c->ageCategory ? ['name' => $c->ageCategory->name] : null,
                    ]);
            };

            $allCategoriesResolver = fn () => $event->matchCategories()
                ->where('is_active', true)
                ->whereNull('merged_into_id')
                ->with('ageCategory:id,name')
                ->orderBy('order')
                ->get(['id', 'name', 'type', 'gender', 'age_category_id', 'min_weight', 'max_weight', 'max_athletes_per_team'])
                ->map(fn (EventMatchCategory $c) => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'type' => $c->type,
                    'gender' => $c->gender,
                    'age_category_id' => $c->age_category_id,
                    'min_weight' => $c->min_weight ? (float) $c->min_weight : null,
                    'max_weight' => $c->max_weight ? (float) $c->max_weight : null,
                    'max_athletes_per_team' => (int) ($c->max_athletes_per_team ?? 1),
                    'ageCategory' => $c->ageCategory ? ['name' => $c->ageCategory->name] : null,
                ]);

            $teamTechniquesResolver = function () use ($event, $registration) {
                return DB::table('embu_team_techniques')
                    ->join('techniques', 'embu_team_techniques.technique_id', '=', 'techniques.id')
                    ->where('embu_team_techniques.event_id', $event->id)
                    ->where('embu_team_techniques.contingent_id', $registration->contingent_id)
                    ->orderBy('embu_team_techniques.order')
                    ->select([
                        'embu_team_techniques.id',
                        'embu_team_techniques.event_match_category_id',
                        'embu_team_techniques.team_number',
                        'embu_team_techniques.technique_id',
                        'techniques.name as technique_name',
                    ])
                    ->get()
                    ->map(fn ($t) => [
                        'id' => $t->id,
                        'event_match_category_id' => $t->event_match_category_id,
                        'team_number' => (int) ($t->team_number ?? 1),
                        'technique_id' => $t->technique_id,
                        'technique' => [
                            'name' => $t->technique_name,
                        ],
                    ]);
            };

            $ageCategories = $event->ageCategories()
                ->where('is_active', true)
                ->orderBy('order')
                ->get(['id', 'name', 'min_age', 'max_age']);
        }

        return [
            'activeEvent' => $event->only(['id', 'name']),
            'eventOptions' => $this->eventOptions($events),
            'registrations' => $registrations,
            'registration' => $registration,
            'contingentStats' => $contingentStats,
            'athletes' => Inertia::defer($athletesResolver, 'matchData', rescue: true),
            'categories' => Inertia::defer($categoriesResolver, 'matchData', rescue: true),
            'allCategories' => Inertia::optional($allCategoriesResolver),
            'teamTechniques' => Inertia::defer($teamTechniquesResolver, 'matchData', rescue: true),
            'canManageRegistration' => $registration instanceof Registration
                && ($eventStaff || (! $isViewer && $registration->status !== RegistrationStatus::Verified)),
            'techniques' => Technique::query()->where('is_active', true)->orderBy('order')->orderBy('name')->get(['id', 'name', 'kyu_id']),
            'ageCategories' => $ageCategories,
        ];
    }

    /**
     * Build page payload for Athlete Verification.
     */
    public function getVerifikasiData(
        Request $request,
        ?Event $activeEvent,
        Collection $events,
        bool $eventStaff,
    ): array {
        $search = $request->input('search');
        $contingentId = $request->input('contingent_id');
        $requestedCategoryType = $request->string('category_type')->toString();
        $categoryType = in_array($requestedCategoryType, ['embu', 'randori'], true) ? $requestedCategoryType : '';

        $query = Athlete::query()
            ->select(['athletes.id', 'athletes.contingent_id', 'athletes.event_age_category_id', 'athletes.name', 'athletes.gender', 'athletes.kyu_dan', 'athletes.weight', 'athletes.height', 'athletes.birth_date', 'athletes.created_at'])
            ->with([
                'contingent:id,name,city',
                'matchCategoryEntries' => fn ($entryQuery) => $entryQuery
                    ->select(['id', 'athlete_id', 'event_id', 'event_match_category_id', 'team_number'])
                    ->when($activeEvent instanceof Event, fn ($eventQuery) => $eventQuery->whereBelongsTo($activeEvent))
                    ->with('matchCategory:id,name,type,order'),
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($activeEvent instanceof Event) {
            $query->whereHas('contingent', fn ($contingentQuery) => $contingentQuery->whereBelongsTo($activeEvent));
        } else {
            $query->whereRaw('1 = 0');
        }

        if ($search) {
            $query->where(function ($q) use ($search): void {
                $q->whereLike('name', "%{$search}%")
                    ->orWhereLike('kyu_dan', "%{$search}%");
            });
        }

        if ($contingentId) {
            $query->where('contingent_id', $contingentId);
        }

        if ($categoryType !== '') {
            $query->whereHas('matchCategoryEntries', fn ($entryQuery) => $entryQuery
                ->when($activeEvent instanceof Event, fn ($eventQuery) => $eventQuery->whereBelongsTo($activeEvent))
                ->whereHas('matchCategory', fn ($categoryQuery) => $categoryQuery->where('type', $categoryType)));
        }

        $athletes = $query->paginate(15)->withQueryString()->through(fn (Athlete $athlete) => [
            'id' => $athlete->id,
            'name' => $athlete->name,
            'gender' => $athlete->gender,
            'kyu_dan' => $athlete->kyu_dan,
            'weight' => $athlete->weight,
            'height' => $athlete->height,
            'birth_date' => $athlete->birth_date?->format('Y-m-d'),
            'contingent' => $athlete->contingent?->only(['id', 'name', 'city']),
            'match_categories' => $athlete->matchCategoryEntries
                ->sortBy([
                    fn (AthleteMatchCategoryEntry $left, AthleteMatchCategoryEntry $right): int => ($left->matchCategory?->order ?? PHP_INT_MAX) <=> ($right->matchCategory?->order ?? PHP_INT_MAX),
                    fn (AthleteMatchCategoryEntry $left, AthleteMatchCategoryEntry $right): int => strcmp($left->matchCategory?->name ?? '', $right->matchCategory?->name ?? ''),
                ])
                ->map(fn (AthleteMatchCategoryEntry $entry) => [
                    'id' => $entry->id,
                    'category_id' => $entry->event_match_category_id,
                    'name' => $entry->matchCategory?->name ?? 'Nomor pertandingan tidak tersedia',
                    'type' => $entry->matchCategory?->type,
                    'team_number' => $entry->team_number,
                ])->values(),
        ]);

        $contingentsQuery = Contingent::select(['id', 'name'])->orderBy('name');
        if ($activeEvent instanceof Event) {
            $contingentsQuery->whereBelongsTo($activeEvent);
        } else {
            $contingentsQuery->whereRaw('1 = 0');
        }
        $athleteStatsQuery = Athlete::query();
        if ($activeEvent instanceof Event) {
            $athleteStatsQuery->whereHas('contingent', fn ($contingentQuery) => $contingentQuery->whereBelongsTo($activeEvent));
        } else {
            $athleteStatsQuery->whereRaw('1 = 0');
        }

        $readyMatchQuery = (clone $athleteStatsQuery)->whereHas('matchCategoryEntries', fn ($entryQuery) => $entryQuery
            ->when($activeEvent instanceof Event, fn ($eventQuery) => $eventQuery->whereBelongsTo($activeEvent)));

        $matchCategoriesResolver = function () use ($activeEvent) {
            if (! ($activeEvent instanceof Event)) {
                return collect();
            }

            return $activeEvent->matchCategories()
                ->where('is_active', true)
                ->whereNull('merged_into_id')
                ->select(['id', 'event_id', 'age_category_id', 'name', 'type', 'gender', 'min_weight', 'max_weight', 'max_athletes_per_team', 'order'])
                ->with('ageCategory:id,name,min_age,max_age')
                ->withCount('athleteEntries')
                ->orderBy('order')
                ->orderBy('name')
                ->get()
                ->map(fn (EventMatchCategory $category) => [
                    'id' => $category->id,
                    'name' => $category->name,
                    'type' => ucfirst($category->type),
                    'gender' => $category->gender,
                    'min_weight' => $category->min_weight !== null ? (float) $category->min_weight : null,
                    'max_weight' => $category->max_weight !== null ? (float) $category->max_weight : null,
                    'max_athletes_per_team' => $category->max_athletes_per_team,
                    'participants_count' => (int) $category->athlete_entries_count,
                    'age_category_name' => $category->ageCategory?->name,
                ])->values();
        };

        return [
            'athletes' => $athletes,
            'contingents' => fn () => $contingentsQuery->get(),
            'stats' => function () use ($athleteStatsQuery, $readyMatchQuery): array {
                $total = $athleteStatsQuery->count();
                $assigned = $readyMatchQuery->count();

                return ['total_kenshi' => $total, 'assigned' => $assigned, 'unassigned' => $total - $assigned];
            },
            'filters' => [
                'search' => $search ?? '',
                'contingent_id' => $contingentId ?? '',
                'category_type' => $categoryType,
                'event_id' => $activeEvent?->id,
            ],
            'activeEvent' => $activeEvent?->only(['id', 'name']),
            'eventOptions' => $this->eventOptions($events),
            'matchCategories' => Inertia::optional(fn () => $eventStaff ? $matchCategoriesResolver() : collect()),
            'maxMatchCategoriesPerAthlete' => $activeEvent?->max_match_categories_per_athlete,
            'canManageMatchEntries' => $eventStaff,
            'canDeleteMatchCategory' => (bool) $request->user()?->hasAnyRole(['Super Admin', 'Admin']),
        ];
    }

    public function getRegistrasiPayload(Request $request): array|RedirectResponse
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        $events = $this->registrationEventsForRequest($request, summaryOnly: true);

        if ($events->isEmpty() && ! ($tenantEvent instanceof Event)) {
            if ($this->isContingentPortalUser($request)) {
                return redirect()->route('kontingen.portal');
            }
        }

        $activeEvent = $events->firstWhere('id', $tenantEvent?->id ?? $request->input('event_id'))
            ?? $events->firstWhere('is_active', true)
            ?? $events->first();

        $eventStaff = $this->canManageMatchEntries($request, $activeEvent);
        $isViewer = ! $eventStaff && $this->isViewerUser($request, $activeEvent);

        return $this->getRegistrasiData($request, $activeEvent, $events, $eventStaff, $isViewer);
    }

    public function getDetailPayload(Request $request, Registration $registration): array
    {
        $this->ensureTenantRegistration($request, $registration);
        abort_unless(! $request->filled('event_id') || $request->string('event_id')->toString() === $registration->event_id, 404);

        $eventStaff = $this->canManageMatchEntries($request, $registration->event);
        $registrationOwner = $registration->contingent?->user_id === $request->user()?->id;

        abort_unless($eventStaff || $registrationOwner || $this->isViewerUser($request, $registration->event), 403);

        return $this->getDetailData($request, $registration, $eventStaff, $registrationOwner);
    }

    public function getMatchGroupsPayload(Request $request): array
    {
        $events = $this->registrationEventsForRequest($request);
        $event = $events->firstWhere('id', $request->attributes->get('tenantEvent')?->id ?? $request->query('event_id'))
            ?? $events->firstWhere('is_active', true)
            ?? $events->first();

        if (! $event) {
            return [
                'event' => null,
                'events' => [],
                'registrations' => [],
                'selectedRegistration' => null,
                'groupedCategories' => [],
                'ageCategories' => [],
            ];
        }

        $eventStaff = $this->canManageMatchEntries($request, $event);
        $isContingentOwner = $event->contingents()->where('user_id', $request->user()?->id)->exists();
        $isViewer = $this->isViewerUser($request, $event);

        abort_unless($eventStaff || $isContingentOwner || $isViewer, 403);

        return $this->getMatchGroupsData($request, $event, $eventStaff, $events, $isViewer);
    }

    public function getVerifikasiPayload(Request $request): array
    {
        $events = $this->registrationEventsForRequest($request);
        $activeEvent = $events->firstWhere('id', $request->attributes->get('tenantEvent')?->id ?? $request->input('event_id'))
            ?? $events->firstWhere('is_active', true)
            ?? $events->first();

        $eventStaff = $this->canManageMatchEntries($request, $activeEvent);

        return $this->getVerifikasiData($request, $activeEvent, $events, $eventStaff);
    }

    public function registrationEventsForRequest(Request $request, bool $summaryOnly = false): Collection
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        if ($tenantEvent instanceof Event) {
            return collect([$tenantEvent]);
        }

        $user = $request->user();
        if (! $user) {
            return collect();
        }

        $query = Event::query()
            ->when(! $user->hasAnyRole(['Super Admin', 'Admin', 'Pertandingan']), fn ($query) => $query->where(
                fn ($eventQuery) => $eventQuery->whereHas('users', fn ($usersQuery) => $usersQuery->whereKey($user->id))
                    ->orWhereHas('contingents', fn ($contingentsQuery) => $contingentsQuery->where('user_id', $user->id))
            ))
            ->orderByDesc('is_active')
            ->orderByDesc('start_date')
            ->orderByDesc('id');

        if ($summaryOnly) {
            return $query->get([
                'id',
                'name',
                'city',
                'start_date',
                'end_date',
                'status',
                'is_active',
                'is_paid',
            ]);
        }

        return $query->get();
    }

    public function ensureTenantRegistration(Request $request, Registration $registration): void
    {
        abort_unless($request->user(), 403);

        if ($request->user()?->hasAnyRole(['Super Admin', 'Admin'])) {
            return;
        }

        $tenantEvent = $request->attributes->get('tenantEvent');
        abort_unless(! ($tenantEvent instanceof Event) || $registration->event_id === $tenantEvent->id, 404);
    }

    public function canManageMatchEntries(Request $request, ?Event $event): bool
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

    public function isViewerUser(Request $request, ?Event $event): bool
    {
        $user = $request->user();
        if (! $user || ! $event instanceof Event) {
            return false;
        }

        return $user->hasRole('Viewer') || $event->accessRoleFor($user) === Event::AccessRoleViewer;
    }

    public function isContingentPortalUser(Request $request): bool
    {
        $user = $request->user();

        return $user !== null
            && $user->hasAnyRole(['kontingen', 'Contingent'])
            && ! $user->hasAnyRole(['Super Admin', 'Admin']);
    }

    /**
     * Map events into lightweight select options.
     */
    public function eventOptions(Collection $events): Collection
    {
        return $events->map(function (Event $event): array {
            $dateLabel = $event->start_date?->translatedFormat('d M Y').' – '.$event->end_date?->translatedFormat('d M Y');

            return [
                'id' => $event->id,
                'name' => $event->name,
                'city' => $event->city,
                'date_label' => $dateLabel,
                'status' => $event->status->value,
                'is_active' => $event->is_active,
                'is_paid' => $event->is_paid,
            ];
        });
    }
}
