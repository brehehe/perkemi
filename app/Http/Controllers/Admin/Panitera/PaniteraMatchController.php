<?php

namespace App\Http\Controllers\Admin\Panitera;

use App\Enums\RefereeCourtRole;
use App\Http\Controllers\Controller;
use App\Models\EmbuScore;
use App\Models\Event;
use App\Models\TournamentMatch;
use App\Services\EmbuParticipantDetails;
use App\Services\Panitera\EmbuPenaltyCatalog;
use App\Services\Panitera\EmbuPenaltyState;
use App\Services\Panitera\EmbuResultService;
use App\Services\Panitera\EmbuScoreCalculator;
use App\Services\Panitera\EventContext;
use App\Services\Panitera\PaniteraCourtAccess;
use App\Services\Panitera\PaniteraTimerState;
use App\Services\Panitera\RandoriScoreDraftStore;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class PaniteraMatchController extends Controller
{
    public function __construct(private readonly PaniteraTimerState $timerState) {}

    public function show(
        Request $request,
        TournamentMatch $tournamentMatch,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        RandoriScoreDraftStore $randoriDrafts,
        EmbuPenaltyCatalog $penaltyCatalog,
        EmbuPenaltyState $penaltyState,
        EmbuParticipantDetails $participantDetails,
    ): Response {
        $event = $eventContext->eventFor($request);
        abort_unless($tournamentMatch->event_id === $event->id, 404);
        $courtAccess->ensureMatchIsAccessible($request, $event, $tournamentMatch);
        $assignedCourtIds = $courtAccess->assignedCourtIds($request, $event);
        $tournamentMatch->load([
            'matchCategory:id,name,type,embu_composition_count,scoring_locked_at,scoring_locked_by',
            'court:id,name,location',
        ]);
        $isEmbu = $tournamentMatch->matchCategory?->type === 'embu';
        $canManage = $eventContext->canManage($request, $event);
        $coversCategory = fn () => once(fn () => $courtAccess->coversCategory(
            $event, $tournamentMatch->event_match_category_id, $assignedCourtIds,
        ));
        $embuData = fn () => once(fn () => $isEmbu
            ? $this->embuData($event, $tournamentMatch, $penaltyCatalog, $penaltyState)
            : ['judges' => [], 'parameters' => null, 'score' => null]);
        $embuResults = app(EmbuResultService::class)->enableRequestCache();
        $serverNow = now();

        return Inertia::render('Admin/Panitera/MatchDetail', [
            'activeEvent' => $event->only(['id', 'name', 'city', 'venue', 'start_date', 'end_date', 'tts_announcer_enabled', 'competition_mode']),
            'events' => fn () => $eventContext->accessibleEvents($request),
            'match' => fn () => $this->matchData($event, $tournamentMatch, $randoriDrafts, $penaltyCatalog, $penaltyState, $embuData()),
            'participant' => fn () => $isEmbu ? $participantDetails->forMatch($event, $tournamentMatch) : null,
            'judgeProgress' => fn () => $embuData()['judges'],
            'embuTies' => fn () => $isEmbu && $canManage && ! $tournamentMatch->matchCategory?->scoring_locked_at && $coversCategory()
                ? $embuResults->activeTies($tournamentMatch->matchCategory)->values()->all()
                : [],
            'nextMatch' => fn () => $this->nextMatchData($event, $tournamentMatch),
            'categorySummary' => fn () => $this->categorySummary($event, $tournamentMatch, $assignedCourtIds, $coversCategory(), $embuResults),
            'canManage' => $canManage,
            'serverNowMs' => $serverNow->getTimestampMs(),
            'timerStateUrl' => route('admin.panitera.matches.timer', ['tournamentMatch' => $tournamentMatch, 'event_id' => $event->id]),
        ]);
    }

    /** @return array{judges: Collection, parameters: array<string, mixed>, score: EmbuScore|null} */
    private function embuData(Event $event, TournamentMatch $tournamentMatch, EmbuPenaltyCatalog $penaltyCatalog, EmbuPenaltyState $penaltyState): array
    {
        $panelSize = $event->embuScoringPanelSize();
        $tournamentMatch->load([
            'embuJudgeScores' => fn ($query) => $query
                ->where('tiebreak_round', 0)
                ->whereBetween('judge_number', [1, $panelSize])
                ->with('referee:id,name'),
            'court.assignments' => fn ($query) => $query->where('staff_type', 'referee'),
            'court.refereeAttendances' => fn ($query) => $query
                ->whereBelongsTo($event)
                ->whereDate('attendance_date', now()->toDateString())
                ->select(['event_court_id', 'referee_id']),
        ]);
        $refereeAssignments = $tournamentMatch->court?->assignments->keyBy('role') ?? collect();
        $refereeNames = $refereeAssignments->isEmpty() ? collect() : $event->referees()
            ->whereKey($refereeAssignments->pluck('staff_id')->all())
            ->pluck('referees.name', 'referees.id');
        $activeRefereeIds = $tournamentMatch->court?->refereeAttendances->pluck('referee_id')->all() ?? [];
        $embuScore = $tournamentMatch->embuScores()->first([
            'id',
            'tournament_match_id',
            'judge_scores',
            'time_penalty',
            'violation_penalty',
            'violation_penalties',
            'is_disqualified',
            'disqualification_reason',
            'middle_score',
            'final_score',
            'duration_seconds',
            'status',
            'verified_at',
        ]);
        $judgeScores = $tournamentMatch->embuJudgeScores
            ->where('tiebreak_round', 0)
            ->keyBy('judge_number');
        $sharedPenaltyState = $penaltyState->resolve(
            $tournamentMatch,
            $judgeScores->get(RefereeCourtRole::Chief->judgeNumber()),
        );
        $judgeProgress = collect(RefereeCourtRole::cases())
            ->take($panelSize)
            ->map(function (RefereeCourtRole $role) use ($activeRefereeIds, $judgeScores, $refereeAssignments, $refereeNames, $penaltyCatalog, $sharedPenaltyState, $tournamentMatch): array {
                $assignment = $refereeAssignments->get($role->value);
                $score = $judgeScores->get($role->judgeNumber());

                return [
                    'judge_number' => $role->judgeNumber(),
                    'role' => $role->label(),
                    'referee_id' => $assignment?->staff_id,
                    'referee_name' => $assignment
                        ? $refereeNames->get($assignment->staff_id, 'Wasit tidak tersedia')
                        : 'Belum ditugaskan',
                    'is_active' => $assignment
                        ? in_array($assignment->staff_id, $activeRefereeIds, true)
                        : false,
                    'completed_items' => $score?->completed_items ?? 0,
                    'technique_subtotal' => $score ? (float) $score->technique_subtotal : 0,
                    'expression_subtotal' => $score ? (float) $score->expression_subtotal : 0,
                    'total_score' => $score ? (float) $score->total_score : 0,
                    'violation_penalty' => $role === RefereeCourtRole::Chief ? $sharedPenaltyState['points'] : 0,
                    'penalty_summaries' => $role === RefereeCourtRole::Chief
                        ? $penaltyCatalog->summaries($sharedPenaltyState['values'], (string) $tournamentMatch->matchCategory?->name)
                        : [],
                    'status' => $score?->status ?? 'waiting',
                    'is_signed' => filled($score?->signature) || $score?->signed_at !== null,
                    'notes' => $score?->notes,
                    'updated_at' => $score?->updated_at?->translatedFormat('H:i:s'),
                ];
            })
            ->values();

        $params = app(EmbuScoreCalculator::class)->calculateTrimmingAndParameters(
            $judgeProgress->all(),
            $embuScore?->final_score !== null ? (float) $embuScore->final_score : null,
        );
        $judges = collect($params['judges']);
        unset($params['judges']);

        return ['judges' => $judges, 'parameters' => $params, 'score' => $embuScore];
    }

    /** @return array<string, mixed> */
    private function categorySummary(
        Event $event,
        TournamentMatch $tournamentMatch,
        ?Collection $assignedCourtIds,
        bool $coversCategory,
        EmbuResultService $embuResults,
    ): array {
        $currentCategoryRemainingMatches = TournamentMatch::query()
            ->whereBelongsTo($event)
            ->where('event_match_category_id', $tournamentMatch->event_match_category_id)
            ->where('is_bye', false)
            ->where('id', '!=', $tournamentMatch->id)
            ->where('status', '!=', 'completed')
            ->when($assignedCourtIds !== null, fn ($query) => $query->whereIn('event_court_id', $assignedCourtIds))
            ->count();

        $pendingFinalistPools = $coversCategory && ! $event->isFestivalMode() && $tournamentMatch->matchCategory?->type === 'embu'
            ? $embuResults->pendingFinalistPools($tournamentMatch->matchCategory)
            : collect();
        $currentPool = $tournamentMatch->pool ?: 'A';
        $canSavePoolFinalists = false;
        if ($tournamentMatch->phase === 'preliminary' && $pendingFinalistPools->contains($currentPool)) {
            $poolRankings = $embuResults->preliminaryRankings($tournamentMatch->matchCategory)->get($currentPool, collect());
            $poolTies = $embuResults->boundaryTies($tournamentMatch->matchCategory)->where('pool', $currentPool);
            $canSavePoolFinalists = $poolRankings->isNotEmpty() && $poolTies->isEmpty()
                && $poolRankings->every(fn (array $row): bool => data_get($row, 'score.status') === 'verified');
        }

        return [
            'id' => $tournamentMatch->event_match_category_id,
            'can_manage_category' => $coversCategory,
            'name' => $tournamentMatch->matchCategory?->name,
            'is_locked' => (bool) $tournamentMatch->matchCategory?->scoring_locked_at,
            'locked_at' => $tournamentMatch->matchCategory?->scoring_locked_at?->translatedFormat('d M Y, H:i'),
            'remaining_matches' => $currentCategoryRemainingMatches,
            'pending_finalist_pools' => $pendingFinalistPools,
            'can_save_pool_finalists' => $canSavePoolFinalists,
            'is_last_match_in_category' => $coversCategory && $currentCategoryRemainingMatches === 0,
        ];
    }

    /** @return array<string, mixed>|null */
    private function nextMatchData(Event $event, TournamentMatch $tournamentMatch): ?array
    {
        if ($tournamentMatch->event_court_id === null) {
            return null;
        }

        $nextMatch = TournamentMatch::query()
            ->whereBelongsTo($event)
            ->where('event_court_id', $tournamentMatch->event_court_id)
            ->whereKeyNot($tournamentMatch->id)
            ->where('is_bye', false)
            ->whereIn('status', ['pending', 'ready', 'in_progress'])
            ->when(
                $tournamentMatch->scheduled_start_at,
                fn ($query, $scheduledStartAt) => $query->where(function ($scheduled) use ($scheduledStartAt, $tournamentMatch): void {
                    $scheduled->where('scheduled_start_at', '>', $scheduledStartAt)
                        ->orWhere(function ($sameSlot) use ($scheduledStartAt, $tournamentMatch): void {
                            $sameSlot->where('scheduled_start_at', $scheduledStartAt)
                                ->where('id', '>', $tournamentMatch->id);
                        });
                }),
            )
            ->where(fn ($query) => $query->whereNull('metadata->placeholder')->orWhere('metadata->placeholder', false))
            ->with('matchCategory:id,name,type')
            ->orderByRaw('scheduled_start_at IS NULL')
            ->orderBy('scheduled_start_at')
            ->orderBy('match_sequence')
            ->orderBy('id')
            ->first(['id', 'event_match_category_id', 'round_label', 'match_sequence', 'scheduled_start_at']);

        return $nextMatch ? [
            'id' => $nextMatch->id,
            'category_id' => $nextMatch->event_match_category_id,
            'category_name' => $nextMatch->matchCategory?->name,
            'category_type' => $nextMatch->matchCategory?->type,
            'round_label' => $nextMatch->round_label,
            'sequence' => $nextMatch->match_sequence,
            'scheduled_at' => $nextMatch->scheduled_start_at?->translatedFormat('d M Y, H:i'),
            'is_category_change' => $nextMatch->event_match_category_id !== $tournamentMatch->event_match_category_id,
            'previous_category_name' => $tournamentMatch->matchCategory?->name,
        ] : null;
    }

    /** @return array<string, mixed> */
    private function matchData(
        Event $event,
        TournamentMatch $match,
        RandoriScoreDraftStore $randoriDrafts,
        EmbuPenaltyCatalog $penaltyCatalog,
        EmbuPenaltyState $penaltyState,
        array $embuData,
    ): array {
        $type = $match->matchCategory?->type;
        $embuScore = $embuData['score'];
        $randoriScore = $type === 'randori'
            ? $match->randoriScore()->first([
                'id',
                'tournament_match_id',
                'aka_breakdown',
                'shiro_breakdown',
                'aka_total',
                'shiro_total',
                'winner_corner',
                'status',
                'locked_at',
                'signatures',
                'signature_names',
                'notes',
                'verified_at',
            ])
            : null;
        $panelSize = $event->embuScoringPanelSize();
        $requiredAspects = $type === 'embu' ? $match->embuScoringAspectCount() : 0;
        $judgeScores = $type === 'embu' ? $match->embuJudgeScores : collect();
        $sharedPenaltyState = $penaltyState->resolve(
            $match,
            $judgeScores->firstWhere('judge_number', RefereeCourtRole::Chief->judgeNumber()),
        );
        $completedJudges = $judgeScores
            ->filter(fn ($score): bool => $score->completed_items >= $requiredAspects)
            ->count();
        $signedJudges = $judgeScores
            ->filter(fn ($score): bool => $score->completed_items >= $requiredAspects && $score->signed_at !== null)
            ->count();
        $isEmbuFinished = (bool) data_get($match->metadata, 'panitera.finished_at');

        return [
            'id' => $match->id,
            'category_id' => $match->event_match_category_id,
            'category_name' => $match->matchCategory?->name,
            'category_type' => $type,
            'category_is_locked' => (bool) $match->matchCategory?->scoring_locked_at,
            'category_locked_at' => $match->matchCategory?->scoring_locked_at?->translatedFormat('d M Y, H:i'),
            'phase' => $match->phase,
            'round_label' => $match->round_label,
            'pool' => $match->pool,
            'scoring_panel' => $match->scoringPanelKey(),
            'sequence' => $match->match_sequence,
            'court_id' => $match->event_court_id,
            'court' => $match->court?->name,
            'court_location' => $match->court?->location,
            'scheduled_at' => $match->scheduled_start_at?->translatedFormat('d M Y, H:i'),
            'scheduled_end_at' => $match->scheduled_end_at?->translatedFormat('H:i'),
            'participant_label' => $match->participant_label,
            'aka_label' => $match->red_label,
            'shiro_label' => $match->blue_label,
            'status' => $match->status,
            'status_label' => data_get($match->metadata, 'panitera.finished_at')
                ? 'Menunggu Verifikasi Hasil'
                : $this->statusLabel($match->status),
            'call_status' => $match->call_status,
            'call_status_label' => $this->callStatusLabel($match->call_status),
            'called_at' => $match->called_at?->translatedFormat('d M Y, H:i:s'),
            'timer' => [
                ...$this->timerState->timer($match),
                'penalty_category' => Str::contains(Str::lower((string) $match->matchCategory?->name), ['tandoku', 'tunggal'])
                    ? 'Tandoku / Tunggal'
                    : 'Pasangan / Beregu',
            ],
            'is_placeholder' => (bool) ($match->metadata['placeholder'] ?? false),
            'embu_verification' => $type === 'embu' ? [
                'completed_judges' => $completedJudges,
                'signed_judges' => $signedJudges,
                'required_judges' => $panelSize,
                'required_aspects' => $requiredAspects,
                'minimum_judges' => 1,
                'can_save' => $isEmbuFinished && $completedJudges >= 1 && $embuScore?->status !== 'verified',
                'is_saved' => $embuScore?->status === 'verified',
                'reopen_url' => route('admin.panitera.matches.embu-result.destroy', [
                    'tournamentMatch' => $match,
                    'event_id' => $match->event_id,
                ], false),
            ] : null,
            'embu_penalties' => $type === 'embu' ? [
                'options' => $penaltyCatalog->options((string) $match->matchCategory?->name),
                'values' => $sharedPenaltyState['values'],
                'points' => $sharedPenaltyState['points'],
                'source' => $sharedPenaltyState['source'],
                'source_label' => match ($sharedPenaltyState['source']) {
                    EmbuPenaltyState::SourcePanitera => 'Panitera',
                    EmbuPenaltyState::SourceChiefReferee => 'Wasit Utama',
                    default => 'Belum diisi',
                },
                'updated_at' => $sharedPenaltyState['updated_at'],
                'can_edit' => $match->status !== 'completed' && $embuScore?->status !== 'verified',
                'update_url' => route('admin.panitera.matches.embu-penalties.update', [
                    'tournamentMatch' => $match,
                    'event_id' => $match->event_id,
                ], false),
            ] : null,
            'randori_draft' => $type === 'randori'
                ? $randoriDrafts->get($match, $randoriScore)
                : null,
            'result' => $type === 'embu'
                ? ($embuScore ? [
                    'judge_scores' => $embuScore->judge_scores,
                    'judge_numbers' => data_get($match->metadata, 'panitera.result_judge_numbers')
                        ?: range(1, count($embuScore->judge_scores)),
                    'time_penalty' => (float) $embuScore->time_penalty,
                    'violation_penalty' => (float) $embuScore->violation_penalty,
                    'total_penalty' => $embuScore->effectiveTotalPenalty(),
                    'penalty_summaries' => $penaltyCatalog->summaries(
                        $embuScore->violation_penalties ?? [],
                        (string) $match->matchCategory?->name,
                    ),
                    'penalty_recorded_by' => $sharedPenaltyState['source'] === EmbuPenaltyState::SourcePanitera
                        ? 'Panitera'
                        : $judgeScores->firstWhere('judge_number', 1)?->referee?->name,
                    'is_disqualified' => (bool) $embuScore->is_disqualified,
                    'disqualification_reason' => $embuScore->disqualification_reason,
                    'middle_score' => (float) $embuScore->middle_score,
                    'final_score' => (float) $embuScore->final_score,
                    'duration_seconds' => $embuScore->duration_seconds,
                    'status' => $embuScore->status,
                    'verified_at' => $embuScore->verified_at?->translatedFormat('d M Y, H:i'),
                    'embu_parameters' => $embuData['parameters'],
                ] : null)
                : ($randoriScore ? [
                    'aka_breakdown' => $randoriScore->aka_breakdown,
                    'shiro_breakdown' => $randoriScore->shiro_breakdown,
                    'aka_total' => $randoriScore->aka_total,
                    'shiro_total' => $randoriScore->shiro_total,
                    'winner_corner' => $randoriScore->winner_corner,
                    'status' => $randoriScore->status,
                    'is_locked' => $randoriScore->locked_at !== null,
                    'locked_at' => $randoriScore->locked_at?->translatedFormat('d M Y, H:i'),
                    'signatures' => $randoriScore->signatures,
                    'signature_names' => $randoriScore->signature_names,
                    'notes' => $randoriScore->notes,
                    'verified_at' => $randoriScore->verified_at?->translatedFormat('d M Y, H:i'),
                    'decision_override' => data_get($match->metadata, 'result.decision_override'),
                    'win_method' => data_get($match->metadata, 'result.win_method'),
                ] : null),
        ];
    }

    private function statusLabel(string $status): string
    {
        return match ($status) {
            'ready' => 'Siap Dipanggil',
            'in_progress' => 'Sedang Berlangsung',
            'completed' => 'Selesai',
            default => 'Menunggu',
        };
    }

    private function callStatusLabel(string $status): string
    {
        return match ($status) {
            'officials_called' => 'Ofisial Dipanggil',
            'participants_called' => 'Peserta Dipanggil',
            'completed' => 'Selesai',
            default => 'Belum Dipanggil',
        };
    }
}
