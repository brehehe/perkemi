<?php

namespace App\Models;

use App\Enums\EventStatus;
use App\Enums\RegistrationStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;

class Event extends Model
{
    use HasFactory, HasUuids, SoftDeletes;

    public const AccessRoleResponsible = 'responsible';

    public const AccessRoleAdmin = 'admin';

    public const AccessRoleStaff = 'staff';

    public const AccessRoleViewer = 'viewer';

    public const CompetitionModeStandard = 'standard';

    public const CompetitionModeFestival = 'festival';

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'competition_mode' => self::CompetitionModeStandard,
    ];

    protected static function booted(): void
    {
        static::updated(function (Event $event): void {
            if ($event->wasChanged('participant_rules') && ($event->participant_rules['enabled'] ?? false)) {
                $event->registrations()->where('status', RegistrationStatus::Verified)
                    ->update(['status' => RegistrationStatus::Pending]);
            }
        });
    }

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'slug',
        'tenant_subdomain',
        'edition',
        'description',
        'venue',
        'city',
        'province',
        'start_date',
        'end_date',
        'registration_start',
        'registration_end',
        'is_paid',
        'fee_per_athlete',
        'fee_per_contingent',
        'max_match_categories_per_athlete',
        'allow_cross_age_group_embu',
        'match_duration_minutes',
        'minimum_rest_minutes',
        'minimum_entries_per_category',
        'minimum_contingents_per_category',
        'status',
        'is_active',
        'is_training_mode',
        'organizer',
        'contact_person',
        'contact_phone',
        'rules_doc',
        'cover_image_path',
        'participant_rules',
        'competition_mode',
        'festival_config',
        'tts_announcer_enabled',
        'champion_ranking_system',
        'champion_gold_points',
        'champion_silver_points',
        'champion_bronze_points',
    ];

    /**
     * The attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'participant_rules' => 'array',
            'festival_config' => 'array',
            'status' => EventStatus::class,
            'start_date' => 'date',
            'end_date' => 'date',
            'registration_start' => 'date',
            'registration_end' => 'date',
            'is_paid' => 'boolean',
            'fee_per_athlete' => 'decimal:2',
            'fee_per_contingent' => 'decimal:2',
            'max_match_categories_per_athlete' => 'integer',
            'allow_cross_age_group_embu' => 'boolean',
            'match_duration_minutes' => 'integer',
            'minimum_rest_minutes' => 'integer',
            'minimum_entries_per_category' => 'integer',
            'minimum_contingents_per_category' => 'integer',
            'is_active' => 'boolean',
            'is_training_mode' => 'boolean',
            'tts_announcer_enabled' => 'boolean',
            'champion_gold_points' => 'integer',
            'champion_silver_points' => 'integer',
            'champion_bronze_points' => 'integer',
            'deleted_at' => 'datetime',
        ];
    }

    /**
     * Scope a query to only include active events.
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    /**
     * Scope a query to only include events with open registration.
     */
    public function scopeOpenRegistration(Builder $query): Builder
    {
        return $query->where('status', EventStatus::OpenRegistration);
    }

    /**
     * Scope a query to only include ongoing events.
     */
    public function scopeOngoing(Builder $query): Builder
    {
        return $query->where('status', EventStatus::Ongoing);
    }

    /**
     * Scope a query to only include completed events.
     */
    public function scopeCompleted(Builder $query): Builder
    {
        return $query->where('status', EventStatus::Completed);
    }

    /**
     * Make this event available in operational menus.
     */
    public function makeActive(): self
    {
        $this->update(['is_active' => true]);

        return $this;
    }

    /**
     * Get the contingents registered for this event.
     */
    public function contingents(): HasMany
    {
        return $this->hasMany(Contingent::class);
    }

    /**
     * Get the registrations for this event.
     */
    public function registrations(): HasMany
    {
        return $this->hasMany(Registration::class);
    }

    /**
     * Get the tournament results for this event.
     */
    public function tournamentResults(): HasMany
    {
        return $this->hasMany(TournamentResult::class);
    }

    /**
     * Get the rundowns / schedule for this event.
     */
    public function rundowns(): HasMany
    {
        return $this->hasMany(Rundown::class);
    }

    /**
     * Get the age categories configured for this event.
     */
    public function ageCategories(): HasMany
    {
        return $this->hasMany(EventAgeCategory::class)->orderBy('order')->orderBy('min_age');
    }

    /**
     * Get the courts / tatamis configured for this event.
     */
    public function courts(): HasMany
    {
        return $this->hasMany(EventCourt::class)->orderBy('order');
    }

    /**
     * Get the match categories configured for this event.
     */
    public function matchCategories(): HasMany
    {
        return $this->hasMany(EventMatchCategory::class)->orderBy('order')->orderBy('name');
    }

    public function tournamentDrawings(): HasMany
    {
        return $this->hasMany(TournamentDrawing::class);
    }

    public function tournamentMatches(): HasMany
    {
        return $this->hasMany(TournamentMatch::class);
    }

    public function embuScores(): HasMany
    {
        return $this->hasMany(EmbuScore::class);
    }

    public function embuJudgeScores(): HasMany
    {
        return $this->hasMany(EmbuJudgeScore::class);
    }

    public function randoriScores(): HasMany
    {
        return $this->hasMany(RandoriScore::class);
    }

    public function refereeAttendances(): HasMany
    {
        return $this->hasMany(RefereeAttendance::class);
    }

    public function refereeCourtAttendances(): HasMany
    {
        return $this->hasMany(RefereeCourtAttendance::class);
    }

    /**
     * Get payment methods accepted for registration in this event.
     */
    public function paymentMethods(): BelongsToMany
    {
        return $this->belongsToMany(PaymentMethod::class)->withTimestamps()->orderBy('order');
    }

    /**
     * Get referees assigned to this event.
     */
    public function referees(): BelongsToMany
    {
        return $this->belongsToMany(Referee::class)->withPivot('role')->withTimestamps()->orderBy('name');
    }

    /**
     * Get clerks assigned to this event.
     */
    public function clerks(): BelongsToMany
    {
        return $this->belongsToMany(Clerk::class)->withPivot('role')->withTimestamps()->orderBy('name');
    }

    public function fieldCoordinators(): BelongsToMany
    {
        return $this->belongsToMany(FieldCoordinator::class)->withPivot('assignment_area')->withTimestamps()->orderBy('name');
    }

    public function arbitrators(): BelongsToMany
    {
        return $this->belongsToMany(Arbitrator::class, 'event_arbitrator')->withPivot('role')->withTimestamps()->orderBy('name');
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withPivot('access_role')->withTimestamps()->orderBy('name');
    }

    public function responsibleUsers(): BelongsToMany
    {
        return $this->users()->wherePivot('access_role', self::AccessRoleResponsible);
    }

    public function accessRoleFor(User $user): ?string
    {
        return $this->users()
            ->whereKey($user->id)
            ->value('event_user.access_role');
    }

    public function isResponsibleUser(User $user): bool
    {
        return $this->accessRoleFor($user) === self::AccessRoleResponsible;
    }

    public function isViewerUser(User $user): bool
    {
        return $this->accessRoleFor($user) === self::AccessRoleViewer;
    }

    public function coverImageUrl(): ?string
    {
        return $this->cover_image_path
            ? Storage::disk('public')->url($this->cover_image_path)
            : null;
    }

    /**
     * Get all athletes through contingents.
     */
    public function athletes(): HasManyThrough
    {
        return $this->hasManyThrough(Athlete::class, Contingent::class);
    }

    public function isFestivalMode(): bool
    {
        return ($this->competition_mode ?? self::CompetitionModeStandard) === self::CompetitionModeFestival;
    }

    public function isStandardMode(): bool
    {
        return ! $this->isFestivalMode();
    }

    public function getFestivalPoolCapacity(): int
    {
        return (int) ($this->festival_config['pool_rules']['target_capacity'] ?? 4);
    }

    public function isDirectCourtAwarding(): bool
    {
        if (! $this->isFestivalMode()) {
            return false;
        }

        return (bool) ($this->festival_config['awarding']['direct_court_awarding'] ?? true);
    }

    public function getFestivalJudgeCount(): int
    {
        return (int) ($this->festival_config['embu_scoring']['default_panel_size'] ?? 3);
    }

    public function embuScoringPanelSize(): int
    {
        return $this->isFestivalMode() && $this->getFestivalJudgeCount() === 3 ? 3 : 5;
    }

    /**
     * Get festival & standard time rules with official defaults.
     *
     * @return array<string, mixed>
     */
    public function getTimeRules(): array
    {
        $default = [
            'tandoku' => [
                'name' => 'Embu Tandoku (Semua Usia)',
                'min_seconds' => 60,
                'max_seconds' => 90,
                'deductions' => [
                    ['tier' => 'under_2', 'label' => 'Lebih Pendek Tingkat 2', 'min_seconds' => 40, 'max_seconds' => 49, 'penalty_points' => 10],
                    ['tier' => 'under_1', 'label' => 'Lebih Pendek Tingkat 1', 'min_seconds' => 50, 'max_seconds' => 59, 'penalty_points' => 5],
                    ['tier' => 'over_1', 'label' => 'Lebih Lama Tingkat 1', 'min_seconds' => 91, 'max_seconds' => 100, 'penalty_points' => 5],
                    ['tier' => 'over_2', 'label' => 'Lebih Lama Tingkat 2', 'min_seconds' => 101, 'max_seconds' => 110, 'penalty_points' => 10],
                ],
                'excessive_penalty_points' => 15,
            ],
            'pasangan_beregu_pemula' => [
                'name' => 'Embu Pasangan & Beregu Pemula (6–12 Tahun)',
                'min_age' => 6,
                'max_age' => 12,
                'min_seconds' => 60,
                'max_seconds' => 90,
                'deductions' => [
                    ['tier' => 'under_2', 'label' => 'Lebih Pendek Tingkat 2', 'min_seconds' => 40, 'max_seconds' => 49, 'penalty_points' => 10],
                    ['tier' => 'under_1', 'label' => 'Lebih Pendek Tingkat 1', 'min_seconds' => 50, 'max_seconds' => 59, 'penalty_points' => 5],
                    ['tier' => 'over_1', 'label' => 'Lebih Lama Tingkat 1', 'min_seconds' => 91, 'max_seconds' => 100, 'penalty_points' => 5],
                    ['tier' => 'over_2', 'label' => 'Lebih Lama Tingkat 2', 'min_seconds' => 101, 'max_seconds' => 110, 'penalty_points' => 10],
                ],
                'excessive_penalty_points' => 15,
            ],
            'pasangan_beregu_dewasa' => [
                'name' => 'Embu Pasangan & Beregu Remaja s/d Dewasa (13–35 Tahun)',
                'min_age' => 13,
                'max_age' => 35,
                'min_seconds' => 90,
                'max_seconds' => 120,
                'deductions' => [
                    ['tier' => 'under_2', 'label' => 'Lebih Pendek Tingkat 2', 'min_seconds' => 70, 'max_seconds' => 79, 'penalty_points' => 10],
                    ['tier' => 'under_1', 'label' => 'Lebih Pendek Tingkat 1', 'min_seconds' => 80, 'max_seconds' => 89, 'penalty_points' => 5],
                    ['tier' => 'over_1', 'label' => 'Lebih Lama Tingkat 1', 'min_seconds' => 121, 'max_seconds' => 130, 'penalty_points' => 5],
                    ['tier' => 'over_2', 'label' => 'Lebih Lama Tingkat 2', 'min_seconds' => 131, 'max_seconds' => 140, 'penalty_points' => 10],
                ],
                'excessive_penalty_points' => 15,
            ],
            'randori_duration_minutes' => 2,
        ];

        $custom = $this->festival_config['time_rules'] ?? [];
        foreach (['tandoku', 'pasangan_beregu_pemula', 'pasangan_beregu_dewasa'] as $catKey) {
            if (isset($custom[$catKey]) && is_array($custom[$catKey])) {
                $default[$catKey] = array_merge($default[$catKey], $custom[$catKey]);
                if (isset($custom[$catKey]['deductions']) && is_array($custom[$catKey]['deductions'])) {
                    $default[$catKey]['deductions'] = $custom[$catKey]['deductions'];
                }
            }
        }
        if (isset($custom['randori_duration_minutes'])) {
            $default['randori_duration_minutes'] = $custom['randori_duration_minutes'];
        }

        return $default;
    }

    /**
     * Get penalties, fines, and administrative fees with official defaults.
     *
     * @return array<string, mixed>
     */
    public function getPenaltiesAndFines(): array
    {
        $default = [
            'protest_review_fee' => 500000,
            'illegal_technique_penalty' => 15,
            'waza_out_of_grade_penalty' => 10,
            'bpjs_insurance_fee' => 8400,
            'max_categories_per_athlete' => 3,
            'kejurprov_alumni_min_compositions' => 6,
            'late_registration_penalty' => 0,
        ];

        return array_replace_recursive($default, $this->festival_config['penalties_and_fines'] ?? []);
    }
}
