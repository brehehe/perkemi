<?php

namespace App\Http\Controllers\Admin\Panitera;

use App\Events\RandoriScoreStateUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Panitera\StoreRandoriScoreRequest;
use App\Http\Requests\Admin\Panitera\UpdateRandoriScoreDraftRequest;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\TournamentMatch;
use App\Services\Panitera\ChampionResultService;
use App\Services\Panitera\EventContext;
use App\Services\Panitera\PaniteraCourtAccess;
use App\Services\Panitera\RandoriResultService;
use App\Services\Panitera\RandoriScoreDraftStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RandoriResultController extends Controller
{
    public function index(
        Request $request,
        EventContext $eventContext,
        ChampionResultService $championsService,
        PaniteraCourtAccess $courtAccess,
    ): Response {
        $event = $eventContext->eventFor($request);
        $assignedCourtIds = $courtAccess->assignedCourtIds($request, $event);
        $categoryQuery = fn () => $event->matchCategories()
            ->where('type', 'randori')
            ->where('is_active', true)
            ->whereHas('tournamentDrawing')
            ->orderBy('order')
            ->orderBy('name')
            ->orderBy('id');
        $drawingColumns = 'tournamentDrawing:id,event_id,event_match_category_id,bracket_type,status,participant_count,contingent_count';
        $columns = ['id', 'event_id', 'name', 'type', 'gender', 'scoring_locked_at'];
        $requestedCategoryId = $request->string('category')->toString();
        $category = $requestedCategoryId === '' || Str::isUuid($requestedCategoryId)
            ? $categoryQuery()->when($requestedCategoryId !== '', fn ($query) => $query->whereKey($requestedCategoryId))
                ->with($drawingColumns)->first($columns)
            : null;
        $canView = $category?->tournamentDrawing !== null && $courtAccess->coversCategory($event, $category->id, $assignedCourtIds);
        $matchModels = fn () => once(fn () => $canView ? $this->recapMatches($event, $category) : collect());

        return Inertia::render('Admin/Panitera/RandoriResult', [
            'activeEvent' => $event->only(['id', 'name', 'city', 'venue', 'start_date', 'end_date']),
            'courts' => fn () => $event->courts()->where('is_active', true)
                ->when($assignedCourtIds !== null, fn ($query) => $query->whereIn('id', $assignedCourtIds))
                ->get(['id', 'name', 'location']),
            'categories' => fn () => $categoryQuery()->with($drawingColumns)->get($columns)
                ->map(fn (EventMatchCategory $item): array => $this->categoryData($item))->values(),
            'selectedCategory' => $category?->id,
            'categoryDetails' => $category ? $this->categoryData($category) : null,
            'canViewCategoryResults' => $canView,
            'matches' => fn () => $this->matchRows($matchModels()),
            'championship' => fn () => $canView ? $this->championship($event, $category, $matchModels(), $championsService) : null,
            'canManage' => $eventContext->canManage($request, $event),
        ]);
    }

    /** @return array<string, mixed> */
    private function categoryData(EventMatchCategory $category): array
    {
        return [
            'id' => $category->id,
            'name' => $category->name,
            'gender' => $category->gender,
            'format' => $category->tournamentDrawing?->bracket_type,
            'drawing_status' => $category->tournamentDrawing?->status,
            'participant_count' => (int) $category->tournamentDrawing?->participant_count,
            'is_locked' => (bool) $category->scoring_locked_at,
        ];
    }

    /** @return Collection<int, TournamentMatch> */
    private function recapMatches(Event $event, EventMatchCategory $category): Collection
    {
        return $category->tournamentDrawing->matches()
            ->whereBelongsTo($event)
            ->where('event_match_category_id', $category->id)
            ->with(['randoriScore' => fn ($query) => $query->whereBelongsTo($event)->select([
                'tournament_match_id', 'aka_breakdown', 'shiro_breakdown', 'aka_total', 'shiro_total',
                'winner_corner', 'locked_at', 'verified_at', 'notes',
            ])])
            ->orderBy('id')
            ->get([
                'id', 'tournament_drawing_id', 'event_court_id', 'phase', 'round_label', 'match_sequence',
                'bracket_position', 'next_match_id', 'red_entry_id', 'blue_entry_id', 'red_label',
                'blue_label', 'scheduled_start_at', 'status', 'is_bye', 'metadata',
            ]);
    }

    /** @param Collection<int, TournamentMatch> $matches */
    private function matchRows(Collection $matches): Collection
    {
        if ($matches->isEmpty()) {
            return $matches;
        }

        $matches->loadMissing('court:id,name');
        foreach (['red', 'blue'] as $corner) {
            $matches->filter(fn (TournamentMatch $match): bool => ! isset($match->metadata[$corner]['contingent_name']))
                ->loadMissing(["{$corner}Entry:id,athlete_id", "{$corner}Entry.athlete:id,contingent_id", "{$corner}Entry.athlete.contingent:id,name"]);
        }

        return $matches->map(fn (TournamentMatch $match): array => [
            'id' => $match->id,
            'phase' => $match->phase,
            'round_label' => $match->round_label,
            'sequence' => $match->match_sequence,
            'court_id' => $match->event_court_id,
            'bracket_position' => (int) ($match->bracket_position ?? 1),
            'next_match_id' => $match->next_match_id,
            'aka_label' => $match->red_label,
            'shiro_label' => $match->blue_label,
            'aka_contingent' => $match->metadata['red']['contingent_name'] ?? $match->redEntry?->athlete?->contingent?->name,
            'shiro_contingent' => $match->metadata['blue']['contingent_name'] ?? $match->blueEntry?->athlete?->contingent?->name,
            'red_contingent' => $match->metadata['red']['contingent_name'] ?? $match->redEntry?->athlete?->contingent?->name,
            'blue_contingent' => $match->metadata['blue']['contingent_name'] ?? $match->blueEntry?->athlete?->contingent?->name,
            'metadata' => Arr::only($match->metadata ?? [], ['red', 'blue', 'gf2_status', 'notes']),
            'court' => $match->court?->name,
            'scheduled_at' => $match->scheduled_start_at?->translatedFormat('d M Y, H:i'),
            'status' => $match->status,
            'is_bye' => (bool) $match->is_bye,
            'is_ready' => ! ($match->metadata['placeholder'] ?? false),
            'score' => $match->randoriScore ? [
                'aka_breakdown' => $match->randoriScore->aka_breakdown,
                'shiro_breakdown' => $match->randoriScore->shiro_breakdown,
                'aka_total' => $match->randoriScore->aka_total,
                'shiro_total' => $match->randoriScore->shiro_total,
                'winner_corner' => $match->randoriScore->winner_corner,
                'is_locked' => $match->randoriScore->locked_at !== null,
                'locked_at' => $match->randoriScore->locked_at?->translatedFormat('d M Y, H:i'),
                'verified_at' => $match->randoriScore->verified_at?->translatedFormat('d M Y, H:i'),
                'notes' => $match->randoriScore->notes,
                'decision_override' => data_get($match->metadata, 'result.decision_override'),
                'win_method' => data_get($match->metadata, 'result.win_method'),
            ] : null,
        ])->values();
    }

    /** @param Collection<int, TournamentMatch> $matches @return array<string, mixed> */
    private function championship(Event $event, EventMatchCategory $category, Collection $matches, ChampionResultService $service): array
    {
        $category->tournamentDrawing->setRelation('matches', $matches);
        $generation = $service->generationData($category);
        $current = $service->currentChampions($event, $category);

        return [
            'required_count' => min(4, (int) $category->tournamentDrawing->participant_count),
            'is_confirmed' => $current->isNotEmpty(),
            'current_champions' => $current->values(),
            'generation_ready' => (bool) ($generation['ready'] ?? false),
            'generation_message' => (string) ($generation['message'] ?? ''),
            'candidates' => collect($generation['champions'] ?? [])->values(),
        ];
    }

    public function store(
        StoreRandoriScoreRequest $request,
        TournamentMatch $tournamentMatch,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        RandoriResultService $results,
        RandoriScoreDraftStore $drafts,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        $eventContext->ensureCanManage($request, $event);
        abort_unless($tournamentMatch->event_id === $event->id && $tournamentMatch->matchCategory?->type === 'randori', 404);
        $courtAccess->ensureMatchIsAccessible($request, $event, $tournamentMatch);
        abort_if(
            (bool) $tournamentMatch->matchCategory?->scoring_locked_at,
            422,
            'Nomor pertandingan telah dikunci dan tidak dapat diubah.',
        );
        abort_if($tournamentMatch->metadata['placeholder'] ?? false, 422, 'Peserta pertandingan belum lengkap.');

        $validated = $request->validated();
        $score = $results->record(
            $tournamentMatch,
            $validated['aka'],
            $validated['shiro'],
            $validated['signatures'],
            $validated['signature_names'] ?? null,
            $validated['notes'] ?? null,
            $request->user()->id,
            $validated['decision_override'] ?? null,
        );
        $state = $drafts->replaceFromScore($tournamentMatch, $score, $request->user()->id);
        $this->broadcastState(
            $tournamentMatch,
            'result_saved',
            $state,
            $validated['sync_client_id'] ?? null,
        );

        if ($request->filled('redirect_to')) {
            $redirect = redirect($request->input('redirect_to'));
        } else {
            $redirect = $request->boolean('return_to_match')
                ? redirect()->route('admin.panitera.matches.show', [
                    'tournamentMatch' => $tournamentMatch,
                    'event_id' => $event->id,
                ])
                : back();
        }

        return $redirect->with('success', 'Hasil Randori berhasil disimpan dan bagan berikutnya diperbarui. Kunci nilai setelah seluruh hasil dipastikan benar.');
    }

    public function lock(
        Request $request,
        TournamentMatch $tournamentMatch,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        RandoriResultService $results,
        RandoriScoreDraftStore $drafts,
    ): RedirectResponse {
        $request->validate([
            'event_id' => ['required', 'uuid'],
            'sync_client_id' => ['nullable', 'string', 'max:100'],
        ]);

        $event = $eventContext->eventFor($request);
        $eventContext->ensureCanManage($request, $event);
        abort_unless($tournamentMatch->event_id === $event->id && $tournamentMatch->matchCategory?->type === 'randori', 404);
        $courtAccess->ensureMatchIsAccessible($request, $event, $tournamentMatch);
        abort_if(
            (bool) $tournamentMatch->matchCategory?->scoring_locked_at,
            422,
            'Nomor pertandingan telah dikunci dan tidak dapat diubah.',
        );

        $score = $results->lock($tournamentMatch, $request->user()->id);
        $state = $drafts->replaceFromScore($tournamentMatch, $score, $request->user()->id);
        $this->broadcastState(
            $tournamentMatch,
            'result_locked',
            $state,
            $request->string('sync_client_id')->toString() ?: null,
        );

        if ($request->filled('redirect_to')) {
            return redirect($request->input('redirect_to'))
                ->with('success', 'Nilai Randori berhasil dikunci dan tidak dapat diubah lagi.');
        }

        return redirect()->route('admin.panitera.matches.show', [
            'tournamentMatch' => $tournamentMatch,
            'event_id' => $event->id,
        ])->with('success', 'Nilai Randori berhasil dikunci dan tidak dapat diubah lagi.');
    }

    public function updateDraft(
        UpdateRandoriScoreDraftRequest $request,
        TournamentMatch $tournamentMatch,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        RandoriScoreDraftStore $drafts,
    ): JsonResponse {
        $event = $eventContext->eventFor($request);
        $eventContext->ensureCanManage($request, $event);
        abort_unless($tournamentMatch->event_id === $event->id && $tournamentMatch->matchCategory?->type === 'randori', 404);
        $courtAccess->ensureMatchIsAccessible($request, $event, $tournamentMatch);
        abort_if(
            (bool) $tournamentMatch->matchCategory?->scoring_locked_at,
            422,
            'Nomor pertandingan telah dikunci dan tidak dapat diubah.',
        );
        abort_if($tournamentMatch->metadata['placeholder'] ?? false, 422, 'Peserta pertandingan belum lengkap.');

        if ($tournamentMatch->randoriScore?->locked_at) {
            throw ValidationException::withMessages([
                'result' => 'Nilai Randori sudah dikunci dan draft tidak dapat diubah lagi.',
            ]);
        }

        $validated = $request->validated();
        $state = $drafts->put($tournamentMatch, $validated['changes'], $request->user()->id);

        if ($state['changes'] !== []) {
            $this->broadcastState(
                $tournamentMatch,
                'draft_updated',
                $state,
                $validated['client_id'],
            );
        }

        return response()->json([
            'version' => $state['state']['version'],
            'updated_at' => $state['state']['updated_at'],
            'changed' => $state['changes'] !== [],
        ]);
    }

    /** @param array{state: array<string, mixed>, changes: array<string, mixed>} $state */
    private function broadcastState(
        TournamentMatch $match,
        string $action,
        array $state,
        ?string $clientId,
    ): void {
        try {
            RandoriScoreStateUpdated::dispatch(
                eventId: $match->event_id,
                matchId: $match->id,
                courtId: $match->event_court_id,
                action: $action,
                version: $state['state']['version'],
                changes: $state['changes'],
                clientId: $clientId,
                updatedAt: (string) $state['state']['updated_at'],
            );
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
