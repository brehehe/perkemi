<?php

namespace App\Http\Controllers\Admin\Report;

use App\Http\Controllers\Controller;
use App\Models\EmbuScore;
use App\Models\Event;
use App\Models\RandoriScore;
use App\Models\TournamentMatchVarReview;
use App\Models\TournamentResult;
use App\Services\Admin\DashboardEventAccessService;
use App\Services\Admin\DashboardMetricsService;
use App\Services\Reports\ReportDatasetBuilder;
use App\Services\Reports\ReportWorkbook;
use App\Services\Reports\ScoreReportFormatter;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\View\View;
use Inertia\Inertia;
use Inertia\Response;

class ReportController extends Controller
{
    public function __construct(
        protected DashboardMetricsService $metricsService,
        private DashboardEventAccessService $eventAccess,
    ) {}

    /**
     * Display the unified reports and results workspace.
     */
    public function index(Request $request, ReportDatasetBuilder $datasetBuilder): Response
    {
        $activeEvent = $this->eventForRequest($request);
        abort_unless($activeEvent instanceof Event, 404, 'Event belum tersedia.');

        $report = $request->string('report')->toString();
        $report = array_key_exists($report, ReportDatasetBuilder::Reports) ? $report : 'champions';
        $rankingMethod = $request->string('ranking_method', 'medals')->toString() === 'points' ? 'points' : 'medals';
        $search = mb_substr(trim($request->string('search')->toString()), 0, 100);
        $perPage = $request->integer('per_page', 10);
        $perPage = in_array($perPage, [10, 25, 50, 100], true) ? $perPage : 10;
        $page = max(1, $request->integer('page', 1));

        return Inertia::render('Admin/Report/Index', [
            'activeEvent' => $activeEvent->only(['id', 'name', 'city', 'start_date', 'end_date', 'status']),
            'canSubmitRefereeScores' => $report === 'referee-scores'
                && $this->canSubmitRefereeScores($request, $activeEvent),
            'events' => fn () => $this->eventOptions($request),
            'rankingMethod' => $rankingMethod,
            'reportOptions' => fn () => collect(ReportDatasetBuilder::Reports)
                ->map(fn (array $definition, string $key): array => ['value' => $key, ...$definition])
                ->values(),
            'filters' => ['search' => $search, 'per_page' => $perPage],
            'dataset' => fn () => $this->screenDataset($datasetBuilder->build($activeEvent, $report, $rankingMethod), $search, $perPage, $page),
        ]);
    }

    /** @param array<string, mixed> $dataset @return array<string, mixed> */
    private function screenDataset(array $dataset, string $search, int $perPage, int $page): array
    {
        $rows = collect($dataset['rows']);
        $filtered = $this->matchingReportRows($dataset, $search);

        $total = $filtered->count();
        $lastPage = max(1, (int) ceil($total / $perPage));
        $page = min($page, $lastPage);
        $firstRow = ($page - 1) * $perPage;
        $dataset['rows'] = $filtered->slice($firstRow, $perPage)->values();
        $dataset['has_detail_print'] = $rows->contains(fn (array $row): bool => filled($row['print_url'] ?? null));
        $dataset['eligible_drafts'] = $rows->where('can_submit', true)->count();
        $dataset['pagination'] = [
            'current_page' => $page,
            'last_page' => $lastPage,
            'total' => $total,
            'unfiltered_total' => $rows->count(),
            'from' => $total === 0 ? 0 : $firstRow + 1,
            'to' => min($firstRow + $perPage, $total),
        ];

        return $dataset;
    }

    /** @param array<string, mixed> $dataset */
    private function matchingReportRows(array $dataset, string $search): Collection
    {
        $rows = collect($dataset['rows']);
        $keys = array_column($dataset['columns'], 'key');

        return $search === '' ? $rows : $rows->filter(
            fn (array $row): bool => collect(Arr::dot(Arr::only($row, $keys)))
                ->contains(fn ($value): bool => is_scalar($value) && mb_stripos((string) $value, $search) !== false),
        );
    }

    /**
     * Export the selected report as a native XLSX workbook.
     */
    public function export(
        Request $request,
        ReportDatasetBuilder $datasetBuilder,
        ReportWorkbook $workbook,
    ): HttpResponse {
        $activeEvent = $this->eventForRequest($request);
        abort_unless($activeEvent instanceof Event, 404, 'Event belum tersedia.');

        $report = $request->string('report')->toString();
        $report = array_key_exists($report, ReportDatasetBuilder::Reports) ? $report : 'champions';
        $rankingMethod = $request->string('ranking_method', 'medals')->toString();
        $dataset = $datasetBuilder->build($activeEvent, $report, $rankingMethod);
        $columns = collect($dataset['columns']);
        $rows = collect($dataset['rows'])
            ->map(fn (array $row): array => $columns
                ->map(fn (array $column): int|float|string|null => $this->exportValue($row[$column['key']] ?? null))
                ->all())
            ->all();
        $contents = $workbook->build(
            $dataset['title'],
            $activeEvent->name.' · Diekspor '.now()->translatedFormat('d M Y, H:i'),
            $columns->pluck('label')->all(),
            $rows,
        );

        return response($contents, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$workbook->filename($dataset['title'], $activeEvent->name).'"',
            'Content-Length' => (string) strlen($contents),
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }

    /**
     * Generate and download or stream official PDF report.
     */
    public function pdf(
        Request $request,
        ReportDatasetBuilder $datasetBuilder,
    ): HttpResponse {
        $activeEvent = $this->eventForRequest($request);
        abort_unless($activeEvent instanceof Event, 404, 'Event belum tersedia.');

        $report = $request->string('report')->toString();
        $report = array_key_exists($report, ReportDatasetBuilder::Reports) ? $report : 'champions';
        $rankingMethod = $request->string('ranking_method', 'medals')->toString();
        $dataset = $datasetBuilder->build($activeEvent, $report, $rankingMethod);

        if ($request->boolean('preview')) {
            $search = mb_substr(trim($request->string('search')->toString()), 0, 100);
            $dataset['rows'] = $this->matchingReportRows($dataset, $search)->values();
        }

        $viewData = [
            'event' => $activeEvent,
            'dataset' => $dataset,
            'printedAt' => now()->translatedFormat('d F Y, H:i'),
            'documentNumber' => 'LAP/PERKEMI/'.now()->year.'/'.strtoupper(substr($activeEvent->id, 0, 8)),
        ];

        if ($request->boolean('preview')) {
            return response(view('reports.general-report-pdf', $viewData)->render(), 200, [
                'Content-Type' => 'text/html; charset=UTF-8',
            ]);
        }

        $pdf = Pdf::loadView('reports.general-report-pdf', $viewData)
            ->setPaper('a4', 'landscape');

        $safeEvent = Str::slug($activeEvent->name, '_');
        $safeTitle = Str::slug($dataset['title'], '_');
        $filename = "Laporan_{$safeTitle}_{$safeEvent}_".now()->format('Ymd_His').'.pdf';

        if ($request->boolean('stream')) {
            return $pdf->stream($filename);
        }

        return $pdf->download($filename);
    }

    /**
     * Display the official Berita Acara Pertandingan for A4 printing and PDF archival.
     */
    public function printBeritaAcara(
        Request $request,
        ReportDatasetBuilder $datasetBuilder,
    ): View {
        $activeEvent = $this->eventForRequest($request);
        abort_unless($activeEvent instanceof Event, 404, 'Event belum tersedia.');

        $standings = $datasetBuilder->medalStandings($activeEvent, 'medal-standings', 'medals')['rows'];

        $totalCourts = $activeEvent->courts()->count();
        $totalContingents = $activeEvent->contingents()->count();
        $athletes = $activeEvent->athletes();
        $totalAthletes = $athletes->count();
        $athletesMale = (clone $athletes)->where('gender', 'male')->count();
        $athletesFemale = (clone $athletes)->where('gender', 'female')->count();

        $categories = $activeEvent->matchCategories();
        $totalCategories = $categories->count();
        $embuCategories = (clone $categories)->where('type', 'embu')->count();
        $randoriCategories = (clone $categories)->where('type', 'randori')->count();

        $totalMatches = $activeEvent->tournamentMatches()->where('is_bye', false)->count();
        $completedMatches = $activeEvent->tournamentMatches()->where('status', 'completed')->count();

        $varReviewsCount = TournamentMatchVarReview::query()->whereBelongsTo($activeEvent)->count();

        return view('reports.berita-acara', [
            'event' => $activeEvent,
            'standings' => $standings,
            'stats' => [
                'total_courts' => $totalCourts ?: 1,
                'total_contingents' => $totalContingents,
                'total_athletes' => $totalAthletes,
                'athletes_male' => $athletesMale,
                'athletes_female' => $athletesFemale,
                'total_categories' => $totalCategories,
                'embu_categories' => $embuCategories,
                'randori_categories' => $randoriCategories,
                'total_matches' => $totalMatches,
                'completed_matches' => $completedMatches,
                'var_reviews_count' => $varReviewsCount,
            ],
            'documentNumber' => 'BA/PERKEMI/'.now()->year.'/'.strtoupper(substr($activeEvent->id, 0, 8)),
            'printedAt' => now()->translatedFormat('d F Y, H:i'),
        ]);
    }

    /**
     * Display medal tally and tournament standings.
     */
    public function medals(Request $request): Response
    {
        $activeEvent = $this->eventForRequest($request);
        $systemParam = $request->string('system')->toString();
        if ($activeEvent instanceof Event && in_array($systemParam, ['medals', 'points'], true)) {
            $activeEvent->champion_ranking_system = $systemParam;
        }

        $medalStats = $this->metricsService->getMedalStats($activeEvent);
        $distribution = $this->metricsService->getMedalDistribution($activeEvent);

        return Inertia::render('Admin/Report/Medals', [
            'activeEvent' => $activeEvent,
            'events' => $this->eventOptions($request),
            'medalStats' => $medalStats,
            'standings' => $distribution['contingents'],
            'rankingSystem' => $distribution['ranking_system'] ?? ($activeEvent?->champion_ranking_system ?? 'medals'),
            'rankingLabel' => $distribution['ranking_label'] ?? (($activeEvent?->champion_ranking_system ?? 'medals') === 'points' ? 'Sistem Poin Berbobot' : 'Standar Medali'),
            'pointsWeights' => $distribution['points_weights'] ?? null,
        ]);
    }

    /**
     * Display one complete Embu result with every available judge signature.
     */
    public function printEmbu(
        Request $request,
        EmbuScore $embuScore,
        ScoreReportFormatter $scoreFormatter,
    ): View {
        $activeEvent = $this->eventForRequest($request, $embuScore->event_id);
        abort_unless($activeEvent instanceof Event && $embuScore->event_id === $activeEvent->id, 404);

        $embuScore->load([
            'submitter:id,name',
            'verifier:id,name',
            'tournamentMatch:id,event_id,event_match_category_id,event_court_id,participant_entry_id,round_label,pool,match_sequence,participant_label,scheduled_start_at,metadata',
            'tournamentMatch.matchCategory:id,name,type',
            'tournamentMatch.court:id,name',
            'tournamentMatch.embuJudgeScores' => fn ($query) => $query
                ->with([
                    'referee:id,name,license_number,certification_level',
                    'court:id,name',
                ])
                ->orderBy('judge_number'),
        ]);
        $match = $embuScore->tournamentMatch;
        abort_unless($match, 404);

        return view('reports.embu-result-detail', [
            'event' => $activeEvent,
            'score' => $scoreFormatter->embuResult($embuScore, $activeEvent),
        ]);
    }

    /**
     * Display one Randori result with all six approval signatures.
     */
    public function printRandori(
        Request $request,
        RandoriScore $randoriScore,
        ScoreReportFormatter $scoreFormatter,
    ): View {
        $activeEvent = $this->eventForRequest($request, $randoriScore->event_id);
        abort_unless($activeEvent instanceof Event && $randoriScore->event_id === $activeEvent->id, 404);

        $randoriScore->load([
            'submitter:id,name',
            'verifier:id,name',
            'tournamentMatch:id,event_id,event_match_category_id,event_court_id,round_label,pool,match_sequence,red_label,blue_label,scheduled_start_at,metadata',
            'tournamentMatch.matchCategory:id,name,type',
            'tournamentMatch.court:id,name',
        ]);

        return view('reports.score-detail', [
            'event' => $activeEvent,
            'type' => 'randori',
            'score' => $scoreFormatter->randori($randoriScore, $activeEvent),
        ]);
    }

    /**
     * Display Embu & Randori tournament recapitulation.
     */
    public function recap(Request $request): Response
    {
        $activeEvent = $this->eventForRequest($request);
        abort_unless($activeEvent instanceof Event, 404, 'Event belum tersedia.');
        $requestedType = $request->string('type', 'all')->toString();
        $matchType = in_array($requestedType, ['embu', 'randori'], true) ? $requestedType : 'all';

        $recaps = fn () => TournamentResult::query()
            ->whereBelongsTo($activeEvent)
            ->with(['contingent:id,name', 'athlete:id,name,kyu_dan'])
            ->when($matchType !== 'all', fn ($query) => $query->where(function ($results) use ($activeEvent, $matchType): void {
                $results->whereHas('matchCategory', fn ($category) => $category->whereBelongsTo($activeEvent)->where('type', $matchType))
                    ->orWhere(fn ($legacy) => $legacy->whereNull('event_match_category_id')
                        ->whereIn('match_category', $activeEvent->matchCategories()->where('type', $matchType)->select('name')));
            }))
            ->latest()
            ->orderByDesc('id')
            ->paginate(15, ['id', 'event_match_category_id', 'match_category', 'athlete_id', 'contingent_id', 'contingent_name', 'rank', 'created_at'])
            ->withQueryString();

        return Inertia::render('Admin/Report/Recap', [
            'activeEvent' => $activeEvent->only(['id', 'name', 'city']),
            'recaps' => $recaps,
            'filters' => [
                'type' => $matchType,
            ],
        ]);
    }

    private function eventForRequest(Request $request, ?string $fallbackEventId = null): ?Event
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        $requestedEventId = $this->requestedEventId($request);
        $isFullAdmin = $request->user()?->hasAnyRole(['Super Admin', 'Admin']);

        if ($tenantEvent instanceof Event && ! $isFullAdmin) {
            abort_if($requestedEventId !== null && $requestedEventId !== $tenantEvent->id, 404);

            return $tenantEvent;
        }

        $events = $this->eventAccess->queryFor($request->user());

        if ($requestedEventId !== null) {
            return (clone $events)->findOrFail($requestedEventId);
        }

        if ($tenantEvent instanceof Event) {
            return $tenantEvent;
        }

        if ($fallbackEventId !== null) {
            return (clone $events)->findOrFail($fallbackEventId);
        }

        return (clone $events)->where('is_active', true)->orderByDesc('start_date')->orderByDesc('id')->first()
            ?? $events->orderByDesc('start_date')->orderByDesc('id')->first();
    }

    private function canSubmitRefereeScores(Request $request, Event $event): bool
    {
        $user = $request->user();
        if ($user?->hasAnyRole(['Super Admin', 'Admin', 'Arbitrase', 'Panitera'])) {
            return true;
        }

        return $user !== null && in_array(
            $event->accessRoleFor($user),
            [Event::AccessRoleResponsible, Event::AccessRoleAdmin],
            true,
        );
    }

    private function requestedEventId(Request $request): ?string
    {
        $eventId = $request->input('event_id');
        abort_unless($eventId === null || is_string($eventId), 404, 'Event tidak ditemukan.');

        $eventId = trim((string) $eventId);
        if ($eventId === '' || $eventId === 'all') {
            return null;
        }

        abort_unless(Str::isUuid($eventId), 404, 'Event tidak ditemukan.');

        return $eventId;
    }

    /** @return list<array<string, mixed>> */
    private function eventOptions(Request $request): array
    {
        $tenantEvent = $request->attributes->get('tenantEvent');
        $isFullAdmin = $request->user()?->hasAnyRole(['Super Admin', 'Admin']);

        $events = ! $isFullAdmin && $tenantEvent instanceof Event
            ? Event::query()->whereKey($tenantEvent)
            : $this->eventAccess->queryFor($request->user());

        return $events
            ->orderByDesc('is_active')
            ->orderByDesc('start_date')
            ->get(['id', 'name', 'city', 'start_date', 'end_date', 'status', 'is_active'])
            ->map(fn (Event $event): array => [
                'id' => $event->id,
                'name' => $event->name,
                'city' => $event->city,
                'start_date' => $event->start_date?->format('Y-m-d'),
                'end_date' => $event->end_date?->format('Y-m-d'),
                'status' => $event->status,
                'is_active' => $event->is_active,
            ])
            ->values()
            ->all();
    }

    private function exportValue(mixed $value): int|float|string|null
    {
        if (is_array($value) && isset($value['athlete_label'])) {
            $contingent = ! empty($value['contingent']) && $value['contingent'] !== '-'
                ? ' ('.$value['contingent'].')'
                : '';

            return $value['athlete_label'].$contingent;
        }

        if (is_int($value) || is_float($value) || is_string($value) || $value === null) {
            return $value;
        }

        if (is_bool($value)) {
            return $value ? 'Ya' : 'Tidak';
        }

        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '';
    }
}
