<?php

namespace App\Services\Admin;

use App\Enums\PaymentStatus;
use App\Enums\RegistrationStatus;
use App\Enums\TournamentRank;
use App\Models\Athlete;
use App\Models\Contingent;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\Registration;
use App\Models\Rundown;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use App\Models\TournamentResult;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class DashboardMetricsService
{
    /**
     * Clear all cached metrics for an event or globally.
     */
    public static function clearCache(?string $eventId = null): void
    {
        $ids = array_unique(array_filter([$eventId, 'global']));

        foreach ($ids as $id) {
            Cache::forget("dashboard:stats:{$id}");
            Cache::forget("dashboard:monthly:{$id}");
            Cache::forget("dashboard:status:{$id}");
            Cache::forget("dashboard:contingents:{$id}");
            Cache::forget("dashboard:medals:{$id}");
            Cache::forget("dashboard:distribution:{$id}");
            Cache::forget("dashboard:schedules:{$id}");
            Cache::forget("dashboard:activities:{$id}");
            Cache::forget("dashboard:operations:{$id}");
        }

        Cache::forget('dashboard:event-overview:global');
    }

    /**
     * Calculate core dashboard metrics.
     *
     * @return array{
     *     total_athletes: int,
     *     total_contingents: int,
     *     total_registrations: int,
     *     verified_count: int,
     *     pending_count: int,
     *     total_amount: float,
     *     verification_rate: float
     * }
     */
    public function getStats(?Event $event = null): array
    {
        $key = 'dashboard:stats:'.($event?->id ?? 'global');

        return Cache::remember($key, 60, function () use ($event): array {
            $totalAthletes = $this->scopeAthletesToEvent(Athlete::query(), $event)->count();
            $totalContingents = Contingent::query()
                ->when($event instanceof Event, fn (Builder $query) => $query->whereBelongsTo($event))
                ->count();

            $verifiedVal = RegistrationStatus::Verified->value;
            $pendingVal = RegistrationStatus::Pending->value;
            $verifiedPaymentVal = PaymentStatus::Verified->value;

            $regStats = Registration::query()
                ->when($event instanceof Event, fn (Builder $query) => $query->whereBelongsTo($event))
                ->selectRaw("
                COUNT(*) as total_registrations,
                SUM(CASE WHEN status = '{$verifiedVal}' THEN 1 ELSE 0 END) as verified_count,
                SUM(CASE WHEN status = '{$pendingVal}' THEN 1 ELSE 0 END) as pending_count,
                SUM(CASE WHEN payment_status = '{$verifiedPaymentVal}' THEN payment_amount ELSE 0 END) as total_amount
            ")
                ->first();

            $totalRegistrations = (int) ($regStats->total_registrations ?? 0);
            $verifiedCount = (int) ($regStats->verified_count ?? 0);
            $pendingCount = (int) ($regStats->pending_count ?? 0);
            $totalAmount = (float) ($regStats->total_amount ?? 0);

            $verificationRate = $totalRegistrations > 0
                ? round(($verifiedCount / $totalRegistrations) * 100, 1)
                : 0;

            return [
                'total_athletes' => $totalAthletes,
                'total_contingents' => $totalContingents,
                'total_registrations' => $totalRegistrations,
                'verified_count' => $verifiedCount,
                'pending_count' => $pendingCount,
                'total_amount' => $totalAmount,
                'verification_rate' => $verificationRate,
            ];
        });
    }

    /**
     * Get monthly athlete growth for the past 6 months.
     *
     * @return array{labels: list<string>, data: list<int>}
     */
    public function getMonthlyAthletes(?Event $event = null): array
    {
        $key = 'dashboard:monthly:'.($event?->id ?? 'global');

        return Cache::remember($key, 60, function () use ($event): array {
            $driver = DB::connection()->getDriverName();

            if ($driver === 'pgsql') {
                $data = $this->scopeAthletesToEvent(Athlete::selectRaw("TO_CHAR(created_at, 'Mon') as month_label, EXTRACT(MONTH FROM created_at) as month, EXTRACT(YEAR FROM created_at) as year, count(*) as total"), $event)
                    ->where('created_at', '>=', now()->subMonths(6))
                    ->groupByRaw("TO_CHAR(created_at, 'Mon'), EXTRACT(YEAR FROM created_at), EXTRACT(MONTH FROM created_at)")
                    ->orderByRaw('EXTRACT(YEAR FROM created_at), EXTRACT(MONTH FROM created_at)')
                    ->get();
            } elseif ($driver === 'sqlite') {
                $data = $this->scopeAthletesToEvent(Athlete::selectRaw("strftime('%m', created_at) as month, strftime('%Y', created_at) as year, count(*) as total"), $event)
                    ->where('created_at', '>=', now()->subMonths(6))
                    ->groupByRaw("strftime('%Y', created_at), strftime('%m', created_at)")
                    ->orderByRaw("strftime('%Y', created_at), strftime('%m', created_at)")
                    ->get()
                    ->map(function ($row) {
                        $row->month_label = date('M', mktime(0, 0, 0, (int) $row->month, 10));

                        return $row;
                    });
            } else {
                $data = $this->scopeAthletesToEvent(Athlete::selectRaw("DATE_FORMAT(created_at, '%b') as month_label, MONTH(created_at) as month, YEAR(created_at) as year, count(*) as total"), $event)
                    ->where('created_at', '>=', now()->subMonths(6))
                    ->groupByRaw("DATE_FORMAT(created_at, '%b'), YEAR(created_at), MONTH(created_at)")
                    ->orderByRaw('YEAR(created_at), MONTH(created_at)')
                    ->get();
            }

            $months = [];
            $counts = [];

            foreach ($data as $row) {
                $months[] = (string) $row->month_label;
                $counts[] = (int) $row->total;
            }

            // Fallback default months if data is empty
            if (empty($months)) {
                for ($i = 5; $i >= 0; $i--) {
                    $months[] = now()->subMonths($i)->translatedFormat('M');
                    $counts[] = 0;
                }
            }

            return ['labels' => $months, 'data' => $counts];
        });
    }

    /**
     * Get status breakdown of registrations.
     *
     * @return array<string, int>
     */
    public function getRegistrationStatusBreakdown(?Event $event = null): array
    {
        $key = 'dashboard:status:'.($event?->id ?? 'global');

        return Cache::remember($key, 60, function () use ($event): array {
            $breakdown = [
                RegistrationStatus::Verified->value => 0,
                RegistrationStatus::Pending->value => 0,
                RegistrationStatus::Rejected->value => 0,
            ];

            $data = Registration::query()
                ->when($event instanceof Event, fn (Builder $query) => $query->whereBelongsTo($event))
                ->selectRaw('status, count(*) as total')
                ->groupBy('status')
                ->get();

            foreach ($data as $row) {
                $statusKey = $row->status instanceof \BackedEnum ? $row->status->value : (string) $row->status;
                if (array_key_exists($statusKey, $breakdown)) {
                    $breakdown[$statusKey] = (int) $row->total;
                }
            }

            return $breakdown;
        });
    }

    /**
     * Get latest contingents with athlete count using selective projection.
     *
     * @return array<int, array{id: string, name: string, city: string, manager_name: string, athletes_count: int}>
     */
    public function getLatestContingents(?Event $event = null): array
    {
        $key = 'dashboard:contingents:'.($event?->id ?? 'global');

        return Cache::remember($key, 60, function () use ($event): array {
            return Contingent::query()
                ->when($event instanceof Event, fn (Builder $query) => $query->whereBelongsTo($event))
                ->select(['id', 'name', 'city', 'manager_name'])
                ->withCount('athletes')
                ->orderByDesc('athletes_count')
                ->latest('id')
                ->take(8)
                ->get()
                ->map(fn (Contingent $c) => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'city' => $c->city,
                    'manager_name' => $c->manager_name,
                    'athletes_count' => (int) $c->athletes_count,
                ])
                ->toArray();
        });
    }

    /**
     * Get latest registrations with eager-loaded contingent details.
     */
    public function getLatestRegistrations(?string $search, ?Event $event = null): LengthAwarePaginator
    {
        $driver = DB::connection()->getDriverName();
        $like = $driver === 'pgsql' ? 'ilike' : 'like';

        return Registration::query()
            ->when($event instanceof Event, fn (Builder $query) => $query->whereBelongsTo($event))
            ->select(['id', 'event_id', 'contingent_id', 'registration_number', 'status', 'final_amount', 'created_at'])
            ->with(['contingent:id,name,city', 'event:id,is_paid'])
            ->when($search, function ($query, $search) use ($like) {
                $query->where(function (Builder $query) use ($search, $like) {
                    $query->where('registration_number', $like, '%'.$search.'%')
                        ->orWhereHas('contingent', function (Builder $query) use ($search, $like) {
                            $query->where('name', $like, '%'.$search.'%')
                                ->orWhere('city', $like, '%'.$search.'%');
                        });
                });
            })
            ->latest()
            ->orderByDesc('id')
            ->paginate(5)
            ->through(function (Registration $reg) {
                return [
                    'id' => $reg->id,
                    'registration_number' => $reg->registration_number,
                    'status' => $reg->status instanceof \BackedEnum ? $reg->status->value : (string) $reg->status,
                    'final_amount' => (float) $reg->final_amount,
                    'is_paid' => (bool) $reg->event?->is_paid,
                    'created_at' => $reg->created_at ? $reg->created_at->format('d M Y') : '-',
                    'contingent' => $reg->contingent ? [
                        'id' => $reg->contingent->id,
                        'name' => $reg->contingent->name,
                        'city' => $reg->contingent->city,
                    ] : null,
                ];
            })
            ->withQueryString();
    }

    /**
     * Aggregate total gold, silver, bronze medals.
     *
     * @return array{gold: int, silver: int, bronze: int}
     */
    public function getMedalStats(?Event $event = null): array
    {
        $key = 'dashboard:medals:'.($event?->id ?? 'global');

        return Cache::remember($key, 60, function () use ($event): array {
            $goldVal = TournamentRank::Gold->value;
            $silverVal = TournamentRank::Silver->value;
            $bronzeVal = TournamentRank::Bronze->value;
            $runnerUpVal = TournamentRank::RunnerUp->value;

            $statsQuery = TournamentResult::selectRaw("
                SUM(CASE WHEN rank = {$goldVal} THEN 1 ELSE 0 END) as gold,
                SUM(CASE WHEN rank = {$silverVal} THEN 1 ELSE 0 END) as silver,
                SUM(CASE WHEN rank IN ({$bronzeVal}, {$runnerUpVal}) THEN 1 ELSE 0 END) as bronze
            ");

            if ($event instanceof Event) {
                $statsQuery->whereBelongsTo($event);
            }

            $stats = $statsQuery->first();

            return [
                'gold' => (int) ($stats->gold ?? 0),
                'silver' => (int) ($stats->silver ?? 0),
                'bronze' => (int) ($stats->bronze ?? 0),
            ];
        });
    }

    /**
     * Get medal distribution per contingent for leaderboard and bar chart.
     *
     * @return array{
     *     labels: list<string>,
     *     gold: list<int>,
     *     silver: list<int>,
     *     bronze: list<int>,
     *     contingents: list<array<string, mixed>>
     * }
     */
    public function getMedalDistribution(?Event $event = null): array
    {
        $key = 'dashboard:distribution:'.($event?->id ?? 'global').':'.($event?->champion_ranking_system ?? 'medals');

        return Cache::remember($key, 60, function () use ($event): array {
            $isPointsSystem = $event instanceof Event && ($event->champion_ranking_system ?? 'medals') === 'points';
            $goldMultiplier = $isPointsSystem ? max(1, (int) ($event->champion_gold_points ?? 5)) : 1;
            $silverMultiplier = $isPointsSystem ? max(1, (int) ($event->champion_silver_points ?? 3)) : 1;
            $bronzeMultiplier = $isPointsSystem ? max(1, (int) ($event->champion_bronze_points ?? 1)) : 1;

            $hasResults = TournamentResult::query()
                ->when($event instanceof Event, fn (Builder $query) => $query->whereBelongsTo($event))
                ->exists();

            if (! $hasResults) {
                return [
                    'labels' => [],
                    'gold' => [],
                    'silver' => [],
                    'bronze' => [],
                    'contingents' => [],
                    'ranking_system' => $isPointsSystem ? 'points' : 'medals',
                    'ranking_label' => $isPointsSystem
                        ? "Sistem Poin Berbobot (Emas: {$goldMultiplier}, Perak: {$silverMultiplier}, Perunggu: {$bronzeMultiplier})"
                        : 'Standar Medali (Emas > Perak > Perunggu)',
                    'points_weights' => [
                        'gold' => $goldMultiplier,
                        'silver' => $silverMultiplier,
                        'bronze' => $bronzeMultiplier,
                    ],
                ];
            }

            $goldVal = TournamentRank::Gold->value;
            $silverVal = TournamentRank::Silver->value;
            $bronzeVal = TournamentRank::Bronze->value;
            $runnerUpVal = TournamentRank::RunnerUp->value;

            $contingents = Contingent::query()
                ->when($event instanceof Event, fn (Builder $query) => $query->whereBelongsTo($event))
                ->whereHas('tournamentResults', function ($query) use ($event) {
                    if ($event instanceof Event) {
                        $query->whereBelongsTo($event);
                    }
                })
                ->select(['id', 'name'])
                ->withCount([
                    'tournamentResults as gold_count' => function ($query) use ($goldVal, $event) {
                        $query->where('rank', $goldVal);

                        if ($event instanceof Event) {
                            $query->whereBelongsTo($event);
                        }
                    },
                    'tournamentResults as silver_count' => function ($query) use ($silverVal, $event) {
                        $query->where('rank', $silverVal);

                        if ($event instanceof Event) {
                            $query->whereBelongsTo($event);
                        }
                    },
                    'tournamentResults as bronze_count' => function ($query) use ($bronzeVal, $runnerUpVal, $event) {
                        $query->whereIn('rank', [$bronzeVal, $runnerUpVal]);

                        if ($event instanceof Event) {
                            $query->whereBelongsTo($event);
                        }
                    },
                ])
                ->get()
                ->sort(function ($a, $b) use ($isPointsSystem, $goldMultiplier, $silverMultiplier, $bronzeMultiplier) {
                    if ($isPointsSystem) {
                        $aPoints = ((int) $a->gold_count * $goldMultiplier) + ((int) $a->silver_count * $silverMultiplier) + ((int) $a->bronze_count * $bronzeMultiplier);
                        $bPoints = ((int) $b->gold_count * $goldMultiplier) + ((int) $b->silver_count * $silverMultiplier) + ((int) $b->bronze_count * $bronzeMultiplier);
                        if ($aPoints !== $bPoints) {
                            return $bPoints <=> $aPoints;
                        }
                    }

                    if ((int) $a->gold_count !== (int) $b->gold_count) {
                        return (int) $b->gold_count <=> (int) $a->gold_count;
                    }

                    if ((int) $a->silver_count !== (int) $b->silver_count) {
                        return (int) $b->silver_count <=> (int) $a->silver_count;
                    }

                    if ((int) $a->bronze_count !== (int) $b->bronze_count) {
                        return (int) $b->bronze_count <=> (int) $a->bronze_count;
                    }

                    return strcmp($a->name, $b->name);
                })
                ->take(7)
                ->values();

            $labels = $contingents->pluck('name')->toArray();
            $goldData = $contingents->pluck('gold_count')->map(fn ($v) => (int) $v)->toArray();
            $silverData = $contingents->pluck('silver_count')->map(fn ($v) => (int) $v)->toArray();
            $bronzeData = $contingents->pluck('bronze_count')->map(fn ($v) => (int) $v)->toArray();

            $currentRank = 1;
            $previousCon = null;
            $contingentsList = [];

            foreach ($contingents as $index => $con) {
                $gold = (int) $con->gold_count;
                $silver = (int) $con->silver_count;
                $bronze = (int) $con->bronze_count;
                $totalPoints = ($gold * $goldMultiplier) + ($silver * $silverMultiplier) + ($bronze * $bronzeMultiplier);

                if ($previousCon !== null) {
                    $isEqual = $isPointsSystem
                        ? ($totalPoints === $previousCon['total_points'] && $gold === $previousCon['gold_count'] && $silver === $previousCon['silver_count'] && $bronze === $previousCon['bronze_count'])
                        : ($gold === $previousCon['gold_count'] && $silver === $previousCon['silver_count'] && $bronze === $previousCon['bronze_count'] && $totalPoints === $previousCon['total_points']);

                    if (! $isEqual) {
                        $currentRank = $index + 1;
                    }
                } else {
                    $currentRank = 1;
                }

                $conData = [
                    'id' => $con->id,
                    'rank' => $currentRank,
                    'name' => $con->name,
                    'gold_count' => $gold,
                    'silver_count' => $silver,
                    'bronze_count' => $bronze,
                    'total_score' => $gold + $silver + $bronze,
                    'total_points' => $totalPoints,
                ];

                $previousCon = $conData;
                $contingentsList[] = $conData;
            }

            return [
                'labels' => $labels,
                'gold' => $goldData,
                'silver' => $silverData,
                'bronze' => $bronzeData,
                'contingents' => $contingentsList,
                'ranking_system' => $isPointsSystem ? 'points' : 'medals',
                'ranking_label' => $isPointsSystem
                    ? "Sistem Poin Berbobot (Emas: {$goldMultiplier}, Perak: {$silverMultiplier}, Perunggu: {$bronzeMultiplier})"
                    : 'Standar Medali (Emas > Perak > Perunggu)',
                'points_weights' => [
                    'gold' => $goldMultiplier,
                    'silver' => $silverMultiplier,
                    'bronze' => $bronzeMultiplier,
                ],
            ];
        });
    }

    /**
     * Get scheduled rundown for today.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getTodaySchedules(?Event $event = null): array
    {
        $key = 'dashboard:schedules:'.($event?->id ?? 'global');

        return Cache::remember($key, 60, function () use ($event): array {
            return Rundown::query()
                ->when($event instanceof Event, fn (Builder $query) => $query->whereBelongsTo($event))
                ->select(['id', 'date', 'name', 'type', 'description', 'order'])
                ->whereBetween('date', [now()->startOfDay(), now()->endOfDay()])
                ->orderBy('order')
                ->take(6)
                ->get()
                ->map(fn (Rundown $r) => [
                    'id' => $r->id,
                    'time' => $r->date ? $r->date->format('H.i') : '08.00',
                    'name' => $r->name,
                    'type' => $r->type,
                    'description' => $r->description,
                ])
                ->toArray();
        });
    }

    /**
     * Get latest activities feed from registrations and tournament results.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getLatestActivities(?Event $event = null): array
    {
        $key = 'dashboard:activities:'.($event?->id ?? 'global');

        return Cache::remember($key, 60, function () use ($event): array {
            $activities = [];

            $registrations = Registration::query()
                ->when($event instanceof Event, fn (Builder $query) => $query->whereBelongsTo($event))
                ->select(['id', 'contingent_id', 'created_at'])
                ->with(['contingent:id,name,city'])
                ->latest()
                ->take(3)
                ->get();

            foreach ($registrations as $reg) {
                $activities[] = [
                    'icon' => 'fa-user-plus',
                    'color' => '#27ae60',
                    'bg' => 'rgba(39,174,96,.12)',
                    'title' => 'Registrasi Baru: '.($reg->contingent->name ?? 'Kontingen'),
                    'desc' => ($reg->contingent->city ?? '-').' · '.$reg->created_at->diffForHumans(),
                ];
            }

            $results = TournamentResult::query()
                ->when($event instanceof Event, fn (Builder $query) => $query->whereBelongsTo($event))
                ->select(['id', 'contingent_name', 'rank', 'created_at'])
                ->latest()
                ->take(3)
                ->get();

            foreach ($results as $res) {
                $rankVal = $res->rank instanceof \BackedEnum ? (int) $res->rank->value : (int) $res->rank;
                $rankName = match ($rankVal) {
                    1 => 'Emas (Juara 1)',
                    2 => 'Perak (Juara 2)',
                    3 => 'Perunggu (Juara 3)',
                    default => 'Peringkat '.$rankVal,
                };

                $activities[] = [
                    'icon' => 'fa-medal',
                    'color' => '#d4a843',
                    'bg' => 'rgba(212,168,67,.12)',
                    'title' => 'Hasil Pertandingan: '.$rankName,
                    'desc' => $res->contingent_name.' · '.$res->created_at->diffForHumans(),
                ];
            }

            return $activities;
        });
    }

    /**
     * Build the decision-focused operational summary for one event or all accessible events.
     *
     * @param  Collection<int, Event>  $events
     * @param  array<string, mixed>  $stats
     * @return array<string, mixed>
     */
    public function getOperationalSummary(?Event $event, Collection $events, array $stats): array
    {
        if (! $event instanceof Event) {
            $eventOverview = $this->getEventOperationalOverview($events);
            $focusEvent = collect($eventOverview)->firstWhere('attention_total', '>', 0);

            return [
                'mode' => 'global',
                'events' => $eventOverview,
                'focus' => $focusEvent ? [
                    'title' => $focusEvent['name'].' memerlukan perhatian',
                    'description' => $this->globalFocusDescription($focusEvent),
                    'action_label' => 'Buka dashboard event',
                    'action_url' => route('admin.dashboard', ['event_id' => $focusEvent['id']], absolute: false),
                    'tone' => 'warning',
                ] : [
                    'title' => 'Seluruh event dalam kondisi terkendali',
                    'description' => 'Tidak ada antrean verifikasi, drawing tertunda, atau partai tanpa jadwal pada event terdaftar.',
                    'action_label' => 'Kelola daftar event',
                    'action_url' => route('admin.master.event.index', absolute: false),
                    'tone' => 'ready',
                ],
            ];
        }

        $key = "dashboard:operations:{$event->id}";

        return Cache::remember($key, 60, function () use ($event, $stats): array {
            $totalCategories = EventMatchCategory::query()
                ->whereBelongsTo($event)
                ->where('is_active', true)
                ->whereNull('merged_into_id')
                ->count();

            $generatedCategories = TournamentDrawing::query()
                ->whereBelongsTo($event)
                ->whereIn('status', ['generated', 'published', 'in_progress', 'completed'])
                ->count();

            $matchStats = TournamentMatch::query()
                ->whereBelongsTo($event)
                ->where('is_bye', false)
                ->selectRaw('count(*) as total, count(case when scheduled_start_at is not null then 1 end) as scheduled')
                ->first();

            $totalMatches = (int) ($matchStats->total ?? 0);
            $scheduledMatches = (int) ($matchStats->scheduled ?? 0);
            $ungeneratedCategories = max(0, $totalCategories - $generatedCategories);
            $unscheduledMatches = max(0, $totalMatches - $scheduledMatches);
            $courtsCount = $event->courts()->where('is_active', true)->count();
            $sessionsCount = $event->rundowns()->where('is_match_session', true)->count();

            $focus = $this->eventFocus(
                $event,
                (int) ($stats['pending_count'] ?? 0),
                $ungeneratedCategories,
                $unscheduledMatches,
                $courtsCount,
                $sessionsCount,
            );

            return [
                'mode' => 'event',
                'focus' => $focus,
                'drawing' => [
                    'total_categories' => $totalCategories,
                    'generated_categories' => $generatedCategories,
                    'ungenerated_categories' => $ungeneratedCategories,
                ],
                'schedule' => [
                    'total_matches' => $totalMatches,
                    'scheduled_matches' => $scheduledMatches,
                    'unscheduled_matches' => $unscheduledMatches,
                    'courts_count' => $courtsCount,
                    'sessions_count' => $sessionsCount,
                ],
            ];
        });
    }

    /**
     * @param  Collection<int, Event>  $events
     * @return list<array<string, mixed>>
     */
    private function getEventOperationalOverview(Collection $events): array
    {
        return Cache::remember('dashboard:event-overview:global', 60, function () use ($events): array {
            $eventIds = $events->pluck('id')->values();

            if ($eventIds->isEmpty()) {
                return [];
            }

            $registrationStats = Registration::query()
                ->whereIn('event_id', $eventIds)
                ->selectRaw('event_id, count(*) as total, count(case when status = ? then 1 end) as pending', [RegistrationStatus::Pending->value])
                ->groupBy('event_id')
                ->get()
                ->keyBy('event_id');

            $categoryStats = EventMatchCategory::query()
                ->whereIn('event_id', $eventIds)
                ->where('is_active', true)
                ->whereNull('merged_into_id')
                ->selectRaw('event_id, count(*) as total')
                ->groupBy('event_id')
                ->get()
                ->keyBy('event_id');

            $drawingStats = TournamentDrawing::query()
                ->whereIn('event_id', $eventIds)
                ->whereIn('status', ['generated', 'published', 'in_progress', 'completed'])
                ->selectRaw('event_id, count(*) as generated')
                ->groupBy('event_id')
                ->get()
                ->keyBy('event_id');

            $matchStats = TournamentMatch::query()
                ->whereIn('event_id', $eventIds)
                ->where('is_bye', false)
                ->selectRaw('event_id, count(*) as total, count(case when scheduled_start_at is null then 1 end) as unscheduled')
                ->groupBy('event_id')
                ->get()
                ->keyBy('event_id');

            return $events->map(function (Event $event) use ($registrationStats, $categoryStats, $drawingStats, $matchStats): array {
                $registrations = $registrationStats->get($event->id);
                $categories = $categoryStats->get($event->id);
                $drawings = $drawingStats->get($event->id);
                $matches = $matchStats->get($event->id);
                $totalCategories = (int) ($categories->total ?? 0);
                $generatedCategories = (int) ($drawings->generated ?? 0);
                $pendingRegistrations = (int) ($registrations->pending ?? 0);
                $unscheduledMatches = (int) ($matches->unscheduled ?? 0);
                $ungeneratedCategories = max(0, $totalCategories - $generatedCategories);

                return [
                    'id' => $event->id,
                    'name' => $event->name,
                    'city' => $event->city,
                    'start_date' => $event->start_date?->format('Y-m-d'),
                    'end_date' => $event->end_date?->format('Y-m-d'),
                    'is_active' => (bool) $event->is_active,
                    'registrations_count' => (int) ($registrations->total ?? 0),
                    'pending_registrations' => $pendingRegistrations,
                    'total_categories' => $totalCategories,
                    'generated_categories' => $generatedCategories,
                    'ungenerated_categories' => $ungeneratedCategories,
                    'total_matches' => (int) ($matches->total ?? 0),
                    'unscheduled_matches' => $unscheduledMatches,
                    'attention_total' => $pendingRegistrations + $ungeneratedCategories + $unscheduledMatches,
                ];
            })
                ->sortByDesc('attention_total')
                ->values()
                ->all();
        });
    }

    /** @return array{title: string, description: string, action_label: string, action_url: string, tone: string} */
    private function eventFocus(Event $event, int $pendingRegistrations, int $ungeneratedCategories, int $unscheduledMatches, int $courtsCount, int $sessionsCount): array
    {
        if ($pendingRegistrations > 0) {
            return [
                'title' => number_format($pendingRegistrations, 0, ',', '.').' berkas menunggu verifikasi',
                'description' => 'Selesaikan pemeriksaan berkas agar komposisi peserta event tetap akurat.',
                'action_label' => 'Buka verifikasi berkas',
                'action_url' => route('admin.pendaftaran.verifikasi', ['event_id' => $event->id], absolute: false),
                'tone' => 'warning',
            ];
        }

        if ($ungeneratedCategories > 0) {
            return [
                'title' => number_format($ungeneratedCategories, 0, ',', '.').' kategori belum memiliki bagan',
                'description' => 'Periksa kelayakan kategori lalu bentuk bagan pertandingan.',
                'action_label' => 'Buka Drawing',
                'action_url' => route('admin.pertandingan.drawing', ['event_id' => $event->id], absolute: false),
                'tone' => 'warning',
            ];
        }

        if ($unscheduledMatches > 0) {
            return [
                'title' => number_format($unscheduledMatches, 0, ',', '.').' partai belum mendapat slot',
                'description' => 'Atur sesi dan lapangan sampai seluruh partai memiliki waktu pertandingan.',
                'action_label' => 'Selesaikan jadwal',
                'action_url' => route('admin.pertandingan.schedule', ['event_id' => $event->id], absolute: false),
                'tone' => 'critical',
            ];
        }

        if ($courtsCount === 0 || $sessionsCount === 0) {
            return [
                'title' => 'Perangkat jadwal belum lengkap',
                'description' => 'Tambahkan lapangan aktif dan sesi pertandingan pada pengaturan event.',
                'action_label' => 'Buka pengaturan event',
                'action_url' => route('admin.master.event.detail', ['event' => $event->id], absolute: false),
                'tone' => 'warning',
            ];
        }

        return [
            'title' => 'Operasional event dalam kondisi siap',
            'description' => 'Tidak ada antrean verifikasi, drawing tertunda, atau partai tanpa jadwal.',
            'action_label' => 'Tinjau jadwal',
            'action_url' => route('admin.pertandingan.schedule', ['event_id' => $event->id], absolute: false),
            'tone' => 'ready',
        ];
    }

    /** @param array<string, mixed> $event */
    private function globalFocusDescription(array $event): string
    {
        $issues = collect([
            $event['pending_registrations'] > 0 ? number_format($event['pending_registrations'], 0, ',', '.').' berkas belum diverifikasi' : null,
            $event['ungenerated_categories'] > 0 ? number_format($event['ungenerated_categories'], 0, ',', '.').' kategori belum memiliki bagan' : null,
            $event['unscheduled_matches'] > 0 ? number_format($event['unscheduled_matches'], 0, ',', '.').' partai belum terjadwal' : null,
        ])->filter()->values();

        return $issues->join(', ', ', dan ').'.';
    }

    private function scopeAthletesToEvent(Builder $query, ?Event $event): Builder
    {
        if ($event instanceof Event) {
            $query->whereHas('contingent', function (Builder $query) use ($event) {
                $query->whereBelongsTo($event);
            });
        }

        return $query;
    }
}
