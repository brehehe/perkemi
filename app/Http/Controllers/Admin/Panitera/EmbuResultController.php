<?php

namespace App\Http\Controllers\Admin\Panitera;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Panitera\StoreEmbuScoreRequest;
use App\Models\EmbuScore;
use App\Models\EventMatchCategory;
use App\Models\TournamentMatch;
use App\Services\Panitera\ChampionResultService;
use App\Services\Panitera\EmbuResultService;
use App\Services\Panitera\EmbuScoreCalculator;
use App\Services\Panitera\EventContext;
use App\Services\Panitera\PaniteraCourtAccess;
use App\Services\Panitera\PaniteraTimerState;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EmbuResultController extends Controller
{
    public function index(
        Request $request,
        EventContext $eventContext,
        EmbuResultService $results,
        ChampionResultService $championsService,
        PaniteraCourtAccess $courtAccess,
    ): Response {
        $results->enableRequestCache();
        $championsService->withEmbuResults($results);

        $event = $eventContext->eventFor($request);
        $assignedCourtIds = $courtAccess->assignedCourtIds($request, $event);
        $categoryQuery = fn () => $event->matchCategories()
            ->where('type', 'embu')
            ->where('is_active', true)
            ->whereHas('tournamentDrawing')
            ->orderBy('order')
            ->orderBy('name')
            ->orderBy('id');
        $columns = ['id', 'event_id', 'name', 'type', 'gender', 'order', 'scoring_locked_at'];
        $requestedCategoryId = $request->string('category')->toString();
        $category = $requestedCategoryId === '' || Str::isUuid($requestedCategoryId)
            ? $categoryQuery()->when($requestedCategoryId !== '', fn ($query) => $query->whereKey($requestedCategoryId))->first($columns)
            : null;
        $canViewCategoryResults = $category !== null && $courtAccess->coversCategory($event, $category->id, $assignedCourtIds);
        $recapCategory = $canViewCategoryResults ? $category : null;

        $focusMatchId = $request->string('match_id')->toString();
        $canInputScore = $request->user()?->hasAnyRole(['Super Admin', 'Admin']) ?? false;
        $focusMatchId = $canInputScore && $recapCategory && ! $category->scoring_locked_at && Str::isUuid($focusMatchId) && TournamentMatch::query()
            ->whereBelongsTo($event)
            ->where('event_match_category_id', $category->id)
            ->whereKey($focusMatchId)
            ->exists()
                ? $focusMatchId
                : null;

        $finalRankings = fn () => once(fn () => $recapCategory ? $results->finalRankings($recapCategory) : collect());
        $generation = fn () => once(fn () => $recapCategory ? $championsService->generationData($recapCategory) : null);

        return Inertia::render('Admin/Panitera/EmbuResult', [
            'activeEvent' => $event->only(['id', 'name', 'city', 'venue', 'start_date', 'end_date', 'competition_mode']),
            'courts' => fn () => $event->courts()->where('is_active', true)
                ->when($assignedCourtIds !== null, fn ($query) => $query->whereIn('id', $assignedCourtIds))
                ->get(['id', 'name', 'location']),
            'categories' => fn () => $categoryQuery()
                ->with('tournamentDrawing:id,event_match_category_id,bracket_type,status,participant_count')
                ->get($columns)
                ->map(fn (EventMatchCategory $item): array => [
                    'id' => $item->id,
                    'name' => $item->name,
                    'is_locked' => (bool) $item->scoring_locked_at,
                    'gender' => $item->gender,
                    'format' => $item->tournamentDrawing?->bracket_type,
                    'drawing_status' => $item->tournamentDrawing?->status,
                    'participant_count' => (int) $item->tournamentDrawing?->participant_count,
                ])->values(),
            'selectedCategory' => $category?->id,
            'canViewCategoryResults' => $canViewCategoryResults,
            'isCategoryLocked' => (bool) $category?->scoring_locked_at,
            'focusMatchId' => $focusMatchId,
            'preliminaryRankings' => fn () => $recapCategory
                ? $results->preliminaryRankings($recapCategory)->map(fn ($rows) => $rows->values())->all()
                : [],
            'finalRankings' => fn () => $finalRankings(),
            'boundaryTies' => fn () => $recapCategory ? $results->boundaryTies($recapCategory) : collect(),
            'activeTies' => fn () => $recapCategory ? $results->activeTies($recapCategory) : collect(),
            'quotaPerPool' => fn () => $recapCategory ? $results->quotaPerPool($recapCategory) : null,
            'hasTopFourTie' => fn () => $recapCategory ? $results->hasTopFourTie($finalRankings()) : false,
            'champions' => fn () => $recapCategory ? $championsService->currentChampions($event, $recapCategory) : collect(),
            'generationReady' => fn () => (bool) ($generation()['ready'] ?? false),
            'generationMessage' => fn () => (string) ($generation()['message'] ?? ''),
            'generationCandidates' => fn () => collect($generation()['champions'] ?? [])->values(),
            'canManage' => $eventContext->canManage($request, $event),
            'canInputScore' => $canInputScore,
            'canOverrideScore' => $canInputScore,
        ]);
    }

    public function store(
        StoreEmbuScoreRequest $request,
        TournamentMatch $tournamentMatch,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        EmbuScoreCalculator $calculator,
        PaniteraTimerState $timerState,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $eventContext->ensureCanManage($request, $event);
        abort_unless($tournamentMatch->event_id === $event->id && $tournamentMatch->matchCategory?->type === 'embu', 404);
        $courtAccess->ensureMatchIsAccessible($request, $event, $tournamentMatch);
        $this->ensureCategoryIsUnlocked($tournamentMatch->matchCategory);

        $isFullAdmin = $request->user()?->hasAnyRole(['Super Admin', 'Admin']) ?? false;
        if (! $isFullAdmin && ! $request->boolean('return_to_match')) {
            abort(403, 'Hanya Admin atau Super Admin yang berwenang menginput atau mengubah nilai pada rekapitulasi Embu.');
        }

        $validated = $request->validated();
        $existingScore = EmbuScore::query()
            ->whereBelongsTo($tournamentMatch)
            ->where('tiebreak_round', $validated['tiebreak_round'])
            ->first();

        if ($existingScore && ! $isFullAdmin) {
            abort(403, 'Hanya Super Admin dan Admin yang berwenang mengubah nilai yang sudah ada.');
        }
        $tournamentMatch->loadMissing(['matchCategory.ageCategory']);
        $calculated = $calculator->calculate(
            $validated['judge_scores'],
            $validated['duration_seconds'] ?? null,
            $tournamentMatch->matchCategory->name,
            array_key_exists('penalty_override', $validated) && $validated['penalty_override'] !== null
                ? (float) $validated['penalty_override']
                : null,
            (float) ($existingScore?->violation_penalty ?? 0),
            event: $event,
            minAge: $tournamentMatch->matchCategory?->ageCategory?->min_age,
        );

        EmbuScore::updateOrCreate(
            [
                'tournament_match_id' => $tournamentMatch->id,
                'tiebreak_round' => $validated['tiebreak_round'],
            ],
            [
                'event_id' => $event->id,
                'judge_scores' => array_map('floatval', $validated['judge_scores']),
                'duration_seconds' => $validated['duration_seconds'] ?? null,
                ...$calculated,
                'status' => 'verified',
                'submitted_by' => $request->user()->id,
                'verified_by' => $request->user()->id,
                'verified_at' => now(),
                'notes' => $validated['notes'] ?? null,
            ],
        );
        $runningMilliseconds = $tournamentMatch->timer_started_at_ms
            ? max(0, now()->getTimestampMs() - $tournamentMatch->timer_started_at_ms)
            : ($tournamentMatch->timer_started_at
                ? (int) floor($tournamentMatch->timer_started_at->diffInMilliseconds(now()))
                : 0);
        $elapsedMilliseconds = max(0, (int) $tournamentMatch->timer_elapsed_ms);

        if ($elapsedMilliseconds === 0 && $tournamentMatch->timer_elapsed_seconds > 0) {
            $elapsedMilliseconds = $tournamentMatch->timer_elapsed_seconds * 1000;
        }

        $elapsedMilliseconds += $runningMilliseconds;
        $metadata = $tournamentMatch->metadata ?? [];
        $judgeCount = count($validated['judge_scores']);
        $metadata['panitera'] = [
            ...($metadata['panitera'] ?? []),
            'result_judge_count' => $judgeCount,
            'result_judge_numbers' => range(1, $judgeCount),
        ];

        if (isset($validated['judge_technique_scores']) && is_array($validated['judge_technique_scores'])) {
            $techScores = array_map('floatval', $validated['judge_technique_scores']);
            $metadata['panitera']['judge_technique_scores'] = $techScores;

            $existingJudgeScores = $tournamentMatch->embuJudgeScores()
                ->where('tiebreak_round', $validated['tiebreak_round'])
                ->orderBy('judge_number')
                ->get();

            foreach ($existingJudgeScores as $idx => $js) {
                if (isset($techScores[$idx])) {
                    $js->update(['technique_subtotal' => $techScores[$idx]]);
                }
            }
        }

        $tournamentMatch->update([
            'status' => 'completed',
            'call_status' => 'completed',
            'timer_status' => 'stopped',
            'timer_started_at' => null,
            'timer_started_at_ms' => null,
            'timer_elapsed_seconds' => (int) floor($elapsedMilliseconds / 1000),
            'timer_elapsed_ms' => $elapsedMilliseconds,
            'timer_version' => max(0, (int) $tournamentMatch->timer_version) + 1,
            'metadata' => $metadata,
        ]);
        $timerState->broadcastUpdate($tournamentMatch, 'save_result');

        $redirect = $request->boolean('return_to_match')
            ? redirect()->route('admin.panitera.matches.show', [
                'tournamentMatch' => $tournamentMatch,
                'event_id' => $event->id,
            ])
            : back();

        return $redirect->with('success', 'Nilai Embu berhasil diverifikasi dan disimpan.');
    }

    public function advanceFinalists(
        Request $request,
        EventMatchCategory $matchCategory,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        EmbuResultService $results,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $eventContext->ensureCanManage($request, $event);
        abort_unless($matchCategory->event_id === $event->id && $matchCategory->type === 'embu', 404);
        $courtAccess->ensureCategoryIsAccessible($request, $event, $matchCategory->id);

        $validated = $request->validate(['pool' => ['nullable', 'string', 'max:10']]);
        if ($event->isFestivalMode()) {
            throw ValidationException::withMessages(['category' => 'Hasil Embu Festival diselesaikan pada pool masing-masing.']);
        }

        $updated = $results->advanceFinalists($matchCategory, $validated['pool'] ?? null);

        return back()->with('success', $updated > 0
            ? "{$updated} finalis berhasil disimpan ke Pool Final."
            : 'Tidak ada slot finalis tambahan yang perlu diisi.');
    }

    public function confirmChampions(
        Request $request,
        EventMatchCategory $matchCategory,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        EmbuResultService $results,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $eventContext->ensureCanManage($request, $event);
        abort_unless($matchCategory->event_id === $event->id && $matchCategory->type === 'embu', 404);
        $courtAccess->ensureCategoryIsAccessible($request, $event, $matchCategory->id);

        $this->ensureCategoryIsUnlocked($matchCategory);
        $results->confirmChampions($event, $matchCategory);

        return back()->with('success', 'Juara Embu berhasil dikunci: emas, perak, dan dua perunggu bersama.');
    }

    public function resolveManualTiebreak(
        Request $request,
        TournamentMatch $tournamentMatch,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        EmbuResultService $results,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $eventContext->ensureCanManage($request, $event);
        abort_unless($tournamentMatch->event_id === $event->id && $tournamentMatch->matchCategory?->type === 'embu', 404);
        $courtAccess->ensureCategoryIsAccessible($request, $event, $tournamentMatch->event_match_category_id);

        $tiedMatchId = $request->string('tied_match_id')->toString();
        $this->ensureCategoryIsUnlocked($tournamentMatch->matchCategory);
        $tiedMatch = $tiedMatchId ? TournamentMatch::find($tiedMatchId) : null;

        $results->setManualTiebreakWinner($tournamentMatch, $tiedMatch);

        return back()->with('success', "Keputusan manual panitera (Skenario E) berhasil ditetapkan: {$tournamentMatch->participant_label} diputuskan unggul.");
    }

    public function resolveTiebreakRanks(
        Request $request,
        EventMatchCategory $matchCategory,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        EmbuResultService $results,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $eventContext->ensureCanManage($request, $event);
        abort_unless($matchCategory->event_id === $event->id && $matchCategory->type === 'embu', 404);
        $courtAccess->ensureCategoryIsAccessible($request, $event, $matchCategory->id);

        $request->validate([
            'ranks' => ['required', 'array', 'min:1'],
        ]);

        $this->ensureCategoryIsUnlocked($matchCategory);
        $results->resolveTiebreakRanks($matchCategory, $request->input('ranks'));

        return back()->with('success', 'Keputusan penetapan urutan tie-break berhasil disimpan.');
    }

    public function requestTiebreak(
        Request $request,
        EventMatchCategory $matchCategory,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        EmbuResultService $results,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $eventContext->ensureCanManage($request, $event);
        abort_unless($matchCategory->event_id === $event->id && $matchCategory->type === 'embu', 404);
        $courtAccess->ensureCategoryIsAccessible($request, $event, $matchCategory->id);

        $validated = $request->validate([
            'match_ids' => ['required', 'array', 'min:2'],
            'match_ids.*' => ['required', 'string'],
            'action' => ['nullable', 'string', 'in:request,cancel'],
        ]);

        $action = $validated['action'] ?? 'request';
        $this->ensureCategoryIsUnlocked($matchCategory);
        $results->setTiebreakRequested($matchCategory, $validated['match_ids'], $action === 'request');

        $msg = $action === 'request'
            ? 'Permintaan penentuan urutan tie-break berhasil dikirim ke panel Wasit Utama.'
            : 'Permintaan tie-break ke Wasit Utama telah dibatalkan.';

        return back()->with('success', $msg);
    }

    private function ensureCategoryIsUnlocked(EventMatchCategory $category): void
    {
        if ($category->scoring_locked_at) {
            throw ValidationException::withMessages(['category' => 'Buka kunci nomor pertandingan sebelum melanjutkan.']);
        }
    }
}
