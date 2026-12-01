<?php

namespace App\Services;

use App\Enums\RefereeCourtRole;
use App\Models\EmbuScore;
use App\Models\Event;
use App\Models\EventCourt;
use App\Models\EventCourtAssignment;
use App\Models\RefereeAttendance;
use App\Models\TournamentMatch;
use App\Services\Panitera\EmbuResultService;
use App\Services\Panitera\EmbuScoreCalculator;
use App\Services\Panitera\PaniteraTimerState;
use App\Services\Panitera\RandoriScoreCalculator;
use App\Services\Panitera\RandoriScoreDraftStore;
use App\Services\Var\VarReviewService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Str;

class CourtMonitorDataService
{
    public function __construct(
        private readonly EmbuParticipantDetails $participantDetails,
        private readonly PaniteraTimerState $timerState,
        private readonly EmbuScoreCalculator $calculator,
        private readonly RandoriScoreDraftStore $randoriDrafts,
        private readonly RandoriScoreCalculator $randoriCalculator,
    ) {}

    /** @return array<string, mixed> */
    public function monitorData(Event $event, EventCourt $court, ?string $targetMatchId = null): array
    {
        $relations = [
            'matchCategory:id,name,type',
            'activeVarReview',
            ...$this->cornerRelations(),
        ];
        $baseQuery = fn () => TournamentMatch::query()
            ->whereBelongsTo($event)
            ->whereBelongsTo($court, 'court')
            ->where('is_bye', false);

        $targetMatch = null;
        if ($targetMatchId && Str::isUuid($targetMatchId)) {
            $targetMatch = TournamentMatch::query()
                ->whereBelongsTo($event)
                ->whereBelongsTo($court, 'court')
                ->whereKey($targetMatchId)
                ->first();
        }

        $activeMatch = $targetMatch ?? $baseQuery()
            ->whereIn('status', ['ready', 'in_progress'])
            ->orderByRaw("CASE WHEN status = 'in_progress' THEN 0 ELSE 1 END")
            ->orderByDesc('called_at')
            ->orderBy('match_sequence')
            ->orderBy('id')
            ->first();

        $lastCompletedMatch = $baseQuery()
            ->where('status', 'completed')
            ->latest('updated_at')
            ->orderByDesc('id')
            ->first();

        if ($activeMatch && $lastCompletedMatch?->is($activeMatch)) {
            $lastCompletedMatch = $activeMatch;
        }
        $snapshotMatches = (new Collection(array_filter([$activeMatch, $lastCompletedMatch])))->unique('id');
        $snapshotMatches->load($relations);
        $snapshotMatches->each(fn (TournamentMatch $match) => $match->setRelation('event', $event)->setRelation('court', $court));
        $snapshotMatches->filter(fn (TournamentMatch $match) => $match->matchCategory?->type === 'embu')
            ->load(['embuScores', 'embuJudgeScores.referee:id,name']);
        $snapshotMatches->filter(fn (TournamentMatch $match) => $match->matchCategory?->type === 'randori')
            ->load('randoriScore');

        $queue = $baseQuery()
            ->when($activeMatch, fn ($query) => $query->whereKeyNot($activeMatch->id))
            ->whereIn('status', ['pending', 'ready'])
            ->with('matchCategory:id,name,type')
            ->orderByRaw('scheduled_start_at IS NULL')
            ->orderBy('scheduled_start_at')
            ->orderBy('match_sequence')
            ->orderBy('id')
            ->limit(10)
            ->get(['id', 'event_match_category_id', 'round_label', 'match_sequence', 'scheduled_start_at', 'metadata'])
            ->reject(fn (TournamentMatch $match): bool => (bool) ($match->metadata['placeholder'] ?? false))
            ->take(3)
            ->map(fn (TournamentMatch $match): array => $this->queueMatchData($match))
            ->values();

        $serverNow = now();

        $categoryRecap = $this->categoryRecapData($event, $court, $activeMatch, $lastCompletedMatch);
        $activeCategoryId = $categoryRecap['id'] ?? null;

        $courtCounts = $baseQuery()
            ->select('event_match_category_id')
            ->selectRaw('count(*) as total_matches, sum(case when status = ? then 1 else 0 end) as completed_matches', ['completed'])
            ->groupBy('event_match_category_id')
            ->with('matchCategory:id,name,type,gender,scoring_locked_at')
            ->get();
        $categoriesOnCourt = $courtCounts
            ->filter(fn (TournamentMatch $m) => $m->matchCategory !== null)
            ->map(function (TournamentMatch $counts) use ($activeCategoryId): array {
                $cat = $counts->matchCategory;

                return [
                    'id' => $cat?->id,
                    'name' => $cat?->name,
                    'type' => $cat?->type,
                    'gender' => $cat?->gender,
                    'is_locked' => (bool) $cat?->scoring_locked_at,
                    'total_matches' => (int) $counts->total_matches,
                    'completed_matches' => (int) $counts->completed_matches,
                    'is_active' => $cat?->id === $activeCategoryId,
                ];
            })
            ->values()
            ->all();

        $embuTies = [];
        if (($categoryRecap['type'] ?? null) === 'embu') {
            $activeCat = $event->matchCategories()->find($activeCategoryId);
            if ($activeCat) {
                $embuTies = app(EmbuResultService::class)->activeTies($activeCat)->all();
            }
        }

        $activeData = $activeMatch ? $this->matchData($event, $activeMatch) : null;

        return [
            'server_now' => $serverNow->toIso8601String(),
            'server_now_ms' => $serverNow->getTimestampMs(),
            'court_status' => $court->is_active ? 'active' : 'inactive',
            'is_var_enabled' => (bool) $court->is_var_enabled,
            'active_match' => $activeData,
            'last_result' => $lastCompletedMatch === $activeMatch
                ? $activeData
                : ($lastCompletedMatch ? $this->matchData($event, $lastCompletedMatch) : null),
            'queue' => $queue,
            'staff' => $this->staffData($event, $court),
            'progress' => [
                'total' => (int) $courtCounts->sum('total_matches'),
                'completed' => (int) $courtCounts->sum('completed_matches'),
            ],
            'category_recap' => $categoryRecap,
            'categories_on_court' => $categoriesOnCourt,
            'embu_ties' => $embuTies,
        ];
    }

    /** @return list<string> */
    private function cornerRelations(): array
    {
        return [
            'redEntry:id,athlete_id',
            'redEntry.athlete:id,contingent_id,name,profile_photo_path',
            'redEntry.athlete.contingent:id,name',
            'blueEntry:id,athlete_id',
            'blueEntry.athlete:id,contingent_id,name,profile_photo_path',
            'blueEntry.athlete.contingent:id,name',
        ];
    }

    /** @return array<string, mixed>|null */
    public function categoryRecapData(
        Event $event,
        EventCourt $court,
        ?TournamentMatch $activeMatch,
        ?TournamentMatch $lastCompletedMatch,
    ): ?array {
        $activeCategoryId = $activeMatch?->event_match_category_id
            ?? $lastCompletedMatch?->event_match_category_id;

        if (! $activeCategoryId) {
            $firstCourtMatch = TournamentMatch::query()
                ->whereBelongsTo($event)
                ->whereBelongsTo($court, 'court')
                ->where('is_bye', false)
                ->orderByRaw('scheduled_start_at IS NULL')
                ->orderBy('scheduled_start_at')
                ->orderBy('match_sequence')
                ->orderBy('id')
                ->value('event_match_category_id');
            $activeCategoryId = $firstCourtMatch;
        }

        if (! $activeCategoryId) {
            return null;
        }

        $category = $event->matchCategories()
            ->with(['tournamentDrawing:id,event_match_category_id,bracket_type,status', 'ageCategory:id,min_age'])
            ->where('id', $activeCategoryId)
            ->first();

        if (! $category) {
            return null;
        }

        if ($category->type === 'randori') {
            $matches = TournamentMatch::query()
                ->whereBelongsTo($event)
                ->where('event_match_category_id', $category->id)
                ->with([
                    'randoriScore',
                    'court:id,name',
                    ...$this->cornerRelations(),
                ])
                ->orderBy('match_sequence')
                ->get();
        } else {
            $matchesQuery = TournamentMatch::query()
                ->whereBelongsTo($event)
                ->where('event_match_category_id', $category->id)
                ->where('is_bye', false)
                ->with([
                    'embuScores',
                    'embuJudgeScores.referee:id,name',
                    'court:id,name',
                    ...$this->cornerRelations(),
                ])
                ->orderBy('match_sequence');

            $matches = (clone $matchesQuery)->whereBelongsTo($court, 'court')->get();

            if ($matches->isEmpty()) {
                $matches = $matchesQuery->get();
            }

            $matches->each(fn (TournamentMatch $match) => $match->setRelation('matchCategory', $category));
        }

        $totalMatches = $matches->count();
        $completedMatches = $matches->where('status', 'completed')->count();

        // Calculate temporary rank for embu completed matches
        $completedEmbu = $category->type === 'embu'
            ? $matches->filter(fn (TournamentMatch $m) => $m->status === 'completed' && $m->embuScores->isNotEmpty())
            : collect();
        $sortedEmbu = $completedEmbu->sortByDesc(function (TournamentMatch $m) {
            $score = $m->embuScores->first();
            if ($score?->is_disqualified) {
                return -999999;
            }

            return (float) ($score?->final_score ?? 0);
        })->values();

        $ranksByMatchId = [];
        $rankCounter = 1;
        foreach ($sortedEmbu as $m) {
            $score = $m->embuScores->first();
            if ($score?->is_disqualified) {
                $ranksByMatchId[$m->id] = 'DQ';
            } else {
                $ranksByMatchId[$m->id] = $rankCounter++;
            }
        }

        $matchRows = $matches->map(function (TournamentMatch $match) use ($event, $category, $activeMatch, $ranksByMatchId): array {
            $embuScore = $category->type === 'embu' ? $match->embuScores->first() : null;
            $randoriScore = $category->type === 'randori' ? $match->randoriScore : null;
            $isActive = $activeMatch && $match->id === $activeMatch->id;
            $athletes = [];

            $embuResult = null;
            if ($category->type === 'embu') {
                $participantData = $this->participantDetails->forMatch($event, $match, includeTechniques: false);
                $athletes = collect($participantData['athletes'] ?? [])->pluck('name')->all();

                $judgeScores = $match->relationLoaded('embuJudgeScores')
                    ? $match->embuJudgeScores->where('tiebreak_round', 0)->sortBy('judge_number')->keyBy('judge_number')
                    : collect();

                $liveJudgeScores = [];
                $liveJudgeScoreValues = [];
                for ($j = 1; $j <= 5; $j++) {
                    $js = $judgeScores->get($j);
                    $val = $js && (float) $js->total_score > 0 ? (float) $js->total_score : null;
                    if ($val !== null) {
                        $liveJudgeScoreValues[] = $val;
                    }
                    $liveJudgeScores[] = [
                        'judge_number' => $j,
                        'referee_name' => $js?->referee?->name ?? 'Juri '.$j,
                        'score' => $val,
                        'completed_items' => $js ? (int) $js->completed_items : 0,
                        'technique_subtotal' => $js ? (float) $js->technique_subtotal : 0,
                        'expression_subtotal' => $js ? (float) $js->expression_subtotal : 0,
                        'status' => $js?->status ?? 'waiting',
                        'is_submitted' => $js?->status === 'submitted',
                    ];
                }

                if ($embuScore && $embuScore->status === 'verified') {
                    $embuResult = [
                        'final_score' => (float) $embuScore->final_score,
                        'judge_scores' => is_array($embuScore->judge_scores) && ! empty($embuScore->judge_scores)
                            ? $embuScore->judge_scores
                            : $liveJudgeScoreValues,
                        'live_judges' => $liveJudgeScores,
                        'time_penalty' => (float) $embuScore->time_penalty,
                        'violation_penalty' => (float) $embuScore->violation_penalty,
                        'total_penalty' => $embuScore->effectiveTotalPenalty(),
                        'duration_seconds' => (int) $embuScore->duration_seconds,
                        'is_disqualified' => (bool) $embuScore->is_disqualified,
                        'disqualification_reason' => $embuScore->disqualification_reason,
                        'status' => 'verified',
                        'is_live' => false,
                    ];
                } elseif ($embuScore || ! empty($liveJudgeScoreValues)) {
                    $finalScore = null;
                    if ($embuScore && (float) $embuScore->final_score > 0) {
                        $finalScore = (float) $embuScore->final_score;
                    } elseif (count($liveJudgeScoreValues) >= 3) {
                        $tentative = $this->calculator->calculate(
                            $liveJudgeScoreValues,
                            $embuScore?->duration_seconds,
                            (string) $category->name,
                            event: $event,
                            minAge: $category->ageCategory?->min_age,
                        );
                        $finalScore = (float) $tentative['final_score'];
                    }

                    $embuResult = [
                        'final_score' => $finalScore,
                        'judge_scores' => ! empty($embuScore?->judge_scores) ? $embuScore->judge_scores : $liveJudgeScoreValues,
                        'live_judges' => $liveJudgeScores,
                        'time_penalty' => (float) ($embuScore?->time_penalty ?? 0),
                        'violation_penalty' => (float) ($embuScore?->violation_penalty ?? 0),
                        'total_penalty' => $embuScore ? $embuScore->effectiveTotalPenalty() : 0.0,
                        'duration_seconds' => $embuScore?->duration_seconds,
                        'is_disqualified' => (bool) ($embuScore?->is_disqualified ?? false),
                        'disqualification_reason' => $embuScore?->disqualification_reason,
                        'status' => $embuScore?->status ?? 'scoring',
                        'is_live' => true,
                    ];
                }
            }

            $randoriResult = null;
            if ($category->type === 'randori') {
                if ($randoriScore) {
                    $randoriResult = [
                        'aka_label' => $match->red_label,
                        'shiro_label' => $match->blue_label,
                        'aka_total' => (int) $randoriScore->aka_total,
                        'shiro_total' => (int) $randoriScore->shiro_total,
                        'winner_corner' => $randoriScore->winner_corner,
                        'status' => $randoriScore->status,
                        'is_live' => $randoriScore->status !== 'completed',
                    ];
                } elseif ($isActive || $match->status === 'in_progress') {
                    $randoriDraft = $this->randoriDrafts->get($match);
                    if ($randoriDraft && (($randoriDraft['aka']['total'] ?? 0) > 0 || ($randoriDraft['shiro']['total'] ?? 0) > 0)) {
                        $randoriResult = [
                            'aka_label' => $match->red_label,
                            'shiro_label' => $match->blue_label,
                            'aka_total' => (int) ($randoriDraft['aka']['total'] ?? 0),
                            'shiro_total' => (int) ($randoriDraft['shiro']['total'] ?? 0),
                            'winner_corner' => $randoriDraft['decision_override']['winner_corner'] ?? null,
                            'status' => 'in_progress',
                            'is_live' => true,
                        ];
                    }
                }
            }

            return [
                'id' => $match->id,
                'phase' => $match->phase,
                'bracket_position' => (int) ($match->bracket_position ?? 1),
                'next_match_id' => $match->next_match_id,
                'sequence' => $match->match_sequence,
                'round_label' => $match->round_label,
                'participant_label' => $match->participant_label ?: implode(' vs ', array_filter([$match->red_label, $match->blue_label])),
                'aka_label' => $match->red_label,
                'shiro_label' => $match->blue_label,
                'aka_photo_url' => data_get($match->metadata, 'red.photo_url')
                    ?? (filled($match->redEntry?->athlete?->profile_photo_path) ? route('athletes.photo', $match->redEntry->athlete->id) : null),
                'shiro_photo_url' => data_get($match->metadata, 'blue.photo_url')
                    ?? (filled($match->blueEntry?->athlete?->profile_photo_path) ? route('athletes.photo', $match->blueEntry->athlete->id) : null),
                'aka_contingent' => $match->metadata['red']['contingent_name'] ?? $match->redEntry?->athlete?->contingent?->name,
                'shiro_contingent' => $match->metadata['blue']['contingent_name'] ?? $match->blueEntry?->athlete?->contingent?->name,
                'red_contingent' => $match->metadata['red']['contingent_name'] ?? $match->redEntry?->athlete?->contingent?->name,
                'blue_contingent' => $match->metadata['blue']['contingent_name'] ?? $match->blueEntry?->athlete?->contingent?->name,
                'metadata' => $match->metadata,
                'court' => $match->court?->name,
                'court_id' => $match->event_court_id,
                'is_bye' => (bool) $match->is_bye,
                'is_ready' => ! ($match->metadata['placeholder'] ?? false),
                'athletes' => $athletes,
                'status' => $match->status,
                'status_label' => $this->statusLabel($match->status),
                'call_status' => $match->call_status,
                'call_status_label' => $this->callStatusLabel($match->call_status),
                'is_active' => $isActive,
                'is_completed' => $match->status === 'completed',
                'rank' => $ranksByMatchId[$match->id] ?? null,
                'scheduled_at' => $match->scheduled_start_at?->translatedFormat('H:i'),
                'embu_result' => $embuResult,
                'randori_result' => $randoriResult,
                'score' => $randoriResult,
            ];
        })->values()->all();

        return [
            'id' => $category->id,
            'name' => $category->name,
            'type' => $category->type,
            'gender' => $category->gender,
            'format' => $category->tournamentDrawing?->bracket_type,
            'is_locked' => (bool) $category->scoring_locked_at,
            'locked_at' => $category->scoring_locked_at?->translatedFormat('d M Y, H:i'),
            'total_matches' => $totalMatches,
            'completed_matches' => $completedMatches,
            'matches' => $matchRows,
        ];
    }

    /** @return array<string, mixed> */
    public function matchData(Event $event, TournamentMatch $match): array
    {
        $type = $match->matchCategory?->type;
        $embuScore = null;
        if ($type === 'embu') {
            $embuScore = $match->relationLoaded('embuScores')
                ? ($match->embuScores->firstWhere('tiebreak_round', 0) ?? $match->embuScores->first())
                : $match->embuScores()->where('tiebreak_round', 0)->first();
        }
        $randoriScore = $type === 'randori' ? $match->randoriScore : null;

        $isResultSaved = $type === 'embu'
            ? ($embuScore !== null && $embuScore->status === 'verified')
            : ($randoriScore !== null && (bool) ($randoriScore->is_verified ?? false));

        $redContingent = data_get($match->metadata, 'red.contingent_name')
            ?? data_get($match->metadata, 'red.contingent')
            ?? $match->redEntry?->athlete?->contingent?->name
            ?? null;
        $blueContingent = data_get($match->metadata, 'blue.contingent_name')
            ?? data_get($match->metadata, 'blue.contingent')
            ?? $match->blueEntry?->athlete?->contingent?->name
            ?? null;

        $akaPhotoUrl = data_get($match->metadata, 'red.photo_url')
            ?? (filled($match->redEntry?->athlete?->profile_photo_path) ? route('athletes.photo', $match->redEntry->athlete->id) : null);
        $shiroPhotoUrl = data_get($match->metadata, 'blue.photo_url')
            ?? (filled($match->blueEntry?->athlete?->profile_photo_path) ? route('athletes.photo', $match->blueEntry->athlete->id) : null);

        $rawJudges = $type === 'embu' && $match->relationLoaded('embuJudgeScores')
            ? $match->embuJudgeScores
                ->where('tiebreak_round', 0)
                ->sortBy('judge_number')
                ->map(fn ($score): array => [
                    'judge_number' => (int) $score->judge_number,
                    'role' => $score->role,
                    'referee_name' => $score->referee?->name ?? 'Juri '.$score->judge_number,
                    'technique_subtotal' => (float) $score->technique_subtotal,
                    'expression_subtotal' => (float) $score->expression_subtotal,
                    'total_score' => (float) $score->total_score,
                    'completed_items' => (int) $score->completed_items,
                    'status' => $score->status,
                    'is_signed' => filled($score->signature) || filled($score->signed_at),
                ])
                ->values()
                ->all()
            : [];

        $resultData = null;
        if ($type === 'embu') {
            $resultData = $this->embuResultData($embuScore) ?? $this->liveEmbuResultData($match);
        } elseif ($type === 'randori') {
            if ($randoriScore) {
                $resultData = [
                    'aka_total' => (int) $randoriScore->aka_total,
                    'shiro_total' => (int) $randoriScore->shiro_total,
                    'aka_breakdown' => $randoriScore->aka_breakdown ?? [],
                    'shiro_breakdown' => $randoriScore->shiro_breakdown ?? [],
                    'winner_corner' => $randoriScore->winner_corner,
                    'verified_at' => $randoriScore->verified_at?->translatedFormat('d M Y, H:i'),
                    'status' => $randoriScore->status,
                    'is_live' => $randoriScore->status !== 'verified',
                ];
            } else {
                $draft = $this->randoriDrafts->get($match);
                $akaTotal = $this->randoriCalculator->total($draft['aka'] ?? []);
                $shiroTotal = $this->randoriCalculator->total($draft['shiro'] ?? []);

                $resultData = [
                    'aka_total' => $akaTotal,
                    'shiro_total' => $shiroTotal,
                    'aka_breakdown' => $draft['aka'] ?? [],
                    'shiro_breakdown' => $draft['shiro'] ?? [],
                    'winner_corner' => $draft['decision_override']['winner_corner'] ?? ($akaTotal > $shiroTotal ? 'aka' : ($shiroTotal > $akaTotal ? 'shiro' : null)),
                    'verified_at' => null,
                    'status' => 'draft',
                    'is_live' => true,
                ];
            }
        }

        $enrichedJudges = $rawJudges;
        $embuParams = null;
        if ($type === 'embu' && ! empty($rawJudges)) {
            $finalScoreVal = isset($resultData['final_score']) ? (float) $resultData['final_score'] : null;
            $paramsCalc = $this->calculator->calculateTrimmingAndParameters($rawJudges, $finalScoreVal);
            $enrichedJudges = $paramsCalc['judges'];
            $embuParams = [
                'trimmed_min_judge' => $paramsCalc['trimmed_min_judge'],
                'trimmed_max_judge' => $paramsCalc['trimmed_max_judge'],
                'middle_judge_numbers' => $paramsCalc['middle_judge_numbers'],
                'middle_judges_label' => $paramsCalc['middle_judges_label'],
                'param1_score' => $paramsCalc['param1_score'],
                'param2_technique' => $paramsCalc['param2_technique'],
                'param3_chief_total' => $paramsCalc['param3_chief_total'],
                'param4_chief_technique' => $paramsCalc['param4_chief_technique'],
            ];
        }

        return [
            'id' => $match->id,
            'category_name' => $match->matchCategory?->name,
            'category_type' => $type,
            'round_label' => $match->round_label,
            'sequence' => $match->match_sequence,
            'pool' => $match->pool,
            'participant_label' => $match->participant_label,
            'participant' => $type === 'embu' ? $this->participantDetails->forMatch($event, $match) : null,
            'aka_label' => $match->red_label,
            'shiro_label' => $match->blue_label,
            'aka_photo_url' => $akaPhotoUrl,
            'shiro_photo_url' => $shiroPhotoUrl,
            'aka_contingent' => $redContingent,
            'shiro_contingent' => $blueContingent,
            'red_contingent' => $redContingent,
            'blue_contingent' => $blueContingent,
            'status' => $match->status,
            'status_label' => $this->statusLabel($match->status),
            'call_status' => $match->call_status,
            'call_status_label' => $this->callStatusLabel($match->call_status),
            'scheduled_at' => $match->scheduled_start_at?->translatedFormat('d M Y, H:i'),
            'is_result_saved' => $isResultSaved,
            'timer' => $this->timerState->timer($match),
            'result' => $resultData,
            'aka_total' => $resultData['aka_total'] ?? 0,
            'shiro_total' => $resultData['shiro_total'] ?? 0,
            'aka_breakdown' => $resultData['aka_breakdown'] ?? [],
            'shiro_breakdown' => $resultData['shiro_breakdown'] ?? [],
            'embu_parameters' => $embuParams,
            'judge_scores' => $enrichedJudges,
            'var_stream_url' => data_get($match->metadata, 'var_stream_url')
                ?? $match->court?->var_url
                ?? 'https://var.smart-perkemi.id/kempo/demo/live_stream.html',
            'var_review' => [
                'is_under_review' => (bool) data_get($match->metadata, 'under_var_review', false),
                'reason' => data_get($match->metadata, 'var_review_reason'),
                'corner' => data_get($match->metadata, 'var_review_corner'),
                'last_verdict' => data_get($match->metadata, 'last_var_verdict'),
                'active_review' => ($activeReview = $match->activeVarReview) ? app(VarReviewService::class)->formatReview($activeReview) : null,
            ],
        ];
    }

    /** @return array<string, mixed> */
    public function queueMatchData(TournamentMatch $match): array
    {
        return [
            'id' => $match->id,
            'category_name' => $match->matchCategory?->name,
            'category_type' => $match->matchCategory?->type,
            'round_label' => $match->round_label,
            'sequence' => $match->match_sequence,
            'scheduled_at' => $match->scheduled_start_at?->translatedFormat('H:i'),
        ];
    }

    /** @return array<string, mixed>|null */
    public function embuResultData(?EmbuScore $score): ?array
    {
        if (! $score) {
            return null;
        }

        $isVerified = $score->status === 'verified';

        return [
            'status' => $score->status,
            'is_saved' => $isVerified,
            'is_verified' => $isVerified,
            'judge_scores' => $score->judge_scores,
            'time_penalty' => (float) $score->time_penalty,
            'violation_penalty' => (float) $score->violation_penalty,
            'total_penalty' => $score->effectiveTotalPenalty(),
            'is_disqualified' => (bool) $score->is_disqualified,
            'disqualification_reason' => $score->disqualification_reason,
            'final_score' => (float) $score->final_score,
            'duration_seconds' => $score->duration_seconds,
            'verified_at' => $score->verified_at?->translatedFormat('d M Y, H:i'),
            'is_live' => ! $isVerified,
        ];
    }

    /** @return array<string, mixed>|null */
    public function liveEmbuResultData(TournamentMatch $match): ?array
    {
        if (! $match->relationLoaded('embuJudgeScores') || $match->embuJudgeScores->isEmpty()) {
            return null;
        }

        $judgeScores = $match->embuJudgeScores
            ->where('tiebreak_round', 0)
            ->sortBy('judge_number');

        $totals = [];
        foreach (range(1, 5) as $j) {
            $js = $judgeScores->firstWhere('judge_number', $j);
            $totals[] = $js && (float) $js->total_score > 0 ? (float) $js->total_score : 0.0;
        }

        $nonZero = array_filter($totals, fn ($v) => $v > 0);
        if (empty($nonZero)) {
            return null;
        }

        $match->loadMissing(['event', 'matchCategory.ageCategory']);
        $calc = $this->calculator->calculate(
            $totals,
            null,
            (string) $match->matchCategory?->name,
            event: $match->event,
            minAge: $match->matchCategory?->ageCategory?->min_age,
        );

        return [
            'status' => 'draft',
            'is_saved' => false,
            'is_verified' => false,
            'judge_scores' => $totals,
            'time_penalty' => 0.0,
            'violation_penalty' => 0.0,
            'total_penalty' => 0.0,
            'is_disqualified' => false,
            'disqualification_reason' => null,
            'final_score' => count($nonZero) >= 3 ? (float) $calc['final_score'] : null,
            'duration_seconds' => null,
            'verified_at' => null,
            'is_live' => true,
        ];
    }

    /** @return array<int, array<string, mixed>> */
    public function staffData(Event $event, EventCourt $court): array
    {
        $activeRoles = [
            RefereeCourtRole::Chief->value,
            RefereeCourtRole::RegionalOne->value,
            RefereeCourtRole::RegionalTwo->value,
            RefereeCourtRole::AssistantOne->value,
            RefereeCourtRole::AssistantTwo->value,
        ];

        $assignments = $court->assignments()
            ->where('staff_type', 'referee')
            ->whereIn('role', $activeRoles)
            ->get(['id', 'staff_id', 'role'])
            ->sortBy(fn (EventCourtAssignment $assignment): int => RefereeCourtRole::tryFrom($assignment->role)?->judgeNumber() ?? 99)
            ->take(5);

        if ($assignments->isEmpty()) {
            return [];
        }

        $assignedIds = $assignments->pluck('staff_id');
        $date = now()->toDateString();
        $eventPresentReferees = RefereeAttendance::query()
            ->whereBelongsTo($event)
            ->whereDate('attendance_date', $date)
            ->where('is_present', true)
            ->select('referee_id');
        $presentRefereeIds = $court->refereeAttendances()
            ->where('event_id', $event->id)
            ->whereDate('attendance_date', $date)
            ->whereIn('referee_id', $assignedIds)
            ->whereIn('referee_id', $eventPresentReferees)
            ->pluck('referee_id');
        $referees = $event->referees()->whereKey($assignedIds)
            ->get(['referees.id', 'name', 'profile_photo_path', 'certification_level', 'dan_grade', 'region'])
            ->keyBy('id');

        return $assignments
            ->map(function (EventCourtAssignment $assignment) use ($presentRefereeIds, $referees): array {
                $referee = $referees->get($assignment->staff_id);
                $role = RefereeCourtRole::tryFrom($assignment->role);

                return [
                    'id' => $assignment->id,
                    'type' => 'referee',
                    'type_label' => 'Wasit / Juri',
                    'judge_number' => $role?->judgeNumber(),
                    'name' => $referee?->name ?? 'Wasit tidak tersedia',
                    'role' => $role?->label() ?? 'Wasit / Juri',
                    'certification' => $referee?->certification_level ?: $referee?->dan_grade,
                    'region' => $referee?->region,
                    'photo_url' => $referee?->profilePhotoUrl(),
                    'is_present' => $presentRefereeIds->contains($assignment->staff_id),
                ];
            })
            ->values()
            ->all();
    }

    public function statusLabel(string $status): string
    {
        return match ($status) {
            'ready' => 'Siap Dipanggil',
            'in_progress' => 'Sedang Berlangsung',
            'completed' => 'Selesai',
            default => 'Menunggu',
        };
    }

    public function callStatusLabel(string $status): string
    {
        return match ($status) {
            'officials_called' => 'Ofisial Dipanggil',
            'participants_called' => 'Peserta Dipanggil',
            'completed' => 'Selesai',
            default => 'Belum Dipanggil',
        };
    }
}
