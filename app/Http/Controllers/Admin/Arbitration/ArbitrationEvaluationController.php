<?php

namespace App\Http\Controllers\Admin\Arbitration;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Services\Referee\ArbitrationEventScope;
use App\Services\Referee\RefereeEvaluationService;
use App\Services\Reports\ReportWorkbook;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class ArbitrationEvaluationController extends Controller
{
    public function __construct(private ArbitrationEventScope $eventScope) {}

    public function index(Request $request, RefereeEvaluationService $evaluationService): Response
    {
        $event = $this->eventScope->resolve($request);
        abort_unless($event instanceof Event, 404, 'Event belum tersedia.');

        $search = $request->string('search')->trim()->toString();
        $certification = $request->string('certification')->trim()->toString();
        $status = $request->string('status')->trim()->toString();
        $status = in_array($status, ['all', 'flagged_only', 'normal_only'], true) ? $status : 'all';

        $data = $evaluationService->evaluate($event, [
            'search' => $search,
            'certification' => $certification,
            'status' => $status,
        ]);

        return Inertia::render('Admin/Arbitration/Evaluation', [
            'activeEvent' => $event->only(['id', 'name', 'city', 'venue']),
            'events' => fn () => $this->eventScope->options($request),
            'filters' => [
                'search' => $search,
                'certification' => $certification,
                'status' => $status,
            ],
            'summary' => $data['summary'],
            'referees' => $data['referees'],
            'ranking' => $data['ranking'] ?? [
                'podium' => [],
                'leaderboard' => [],
            ],
            'scoreDistribution' => $data['score_distribution'] ?? [],
            'contingentAnalysis' => $data['contingent_analysis'] ?? [],
            'arbitrationRecommendations' => $data['arbitration_recommendations'] ?? [
                'final_candidates' => [],
                'supervision_list' => [],
                'contingent_alerts' => [],
                'overall_statement' => '',
            ],
            'heatmap' => $data['heatmap'],
            'certificationOptions' => $data['certification_options'],
        ]);
    }

    public function export(
        Request $request,
        RefereeEvaluationService $evaluationService,
        ReportWorkbook $workbook,
    ): HttpResponse {
        $event = $this->eventScope->resolve($request);
        abort_unless($event instanceof Event, 404, 'Event belum tersedia.');

        $data = $evaluationService->evaluate($event, [
            'search' => $request->string('search')->trim()->toString(),
            'certification' => $request->string('certification')->trim()->toString(),
            'status' => $request->string('status')->trim()->toString(),
        ]);

        $title = 'Laporan Evaluasi & Analisis Perwasitan (Anti-Bias)';
        $subtitle = 'Kejuaraan: '.$event->name.' — Data Diekspor: '.now()->translatedFormat('d F Y, H:i').' WIB';

        $headers = [
            'No.',
            'Peringkat Wasit',
            'Indeks Kualitas (0-100)',
            'Predikat Wasit',
            'Nama Wasit / Juri',
            'Tingkatan Dan',
            'Nomor Lisensi',
            'Sertifikasi Wasit',
            'Asal Daerah Wasit',
            'Jumlah Partai Dinilai',
            'Rata-rata Skor (Mean)',
            'Standar Deviasi (Std Dev)',
            'Skor Minimum',
            'Skor Maksimum',
            'Rentang Skor',
            '% Skor Terbuang (Trimmed)',
            'Partai Kontingen Daerah Asal',
            'Deviasi Skor Daerah Asal (Δ)',
            'Status Objektivitas',
            'Evaluasi Konsistensi',
            'Analisis Bias Kedaerahan',
            'Rekomendasi Dewan Wasit',
        ];

        $rows = collect($data['referees'])->values()->map(function (array $ref, int $index): array {
            $narrative = $ref['narrative'] ?? [];

            return [
                $index + 1,
                $ref['rank'] ? '#'.$ref['rank'].' ('.$ref['rank_label'].')' : '—',
                $ref['quality_index'] ?? 0.0,
                $ref['grade'] ? $ref['grade'].' ('.$ref['grade_label'].')' : '—',
                $ref['name'],
                $ref['dan_grade'] ?: '—',
                $ref['license_number'] ?: '—',
                $ref['certification_level'],
                $ref['region'],
                $ref['matches_judged_count'],
                $ref['average_score'],
                $ref['std_dev'],
                $ref['min_score'],
                $ref['max_score'],
                $ref['score_range'],
                $ref['trimmed_rate'].'%',
                $ref['same_origin_count'],
                ($ref['regional_delta'] > 0 ? '+'.$ref['regional_delta'] : (string) $ref['regional_delta']),
                $ref['status_label'],
                $narrative['consistency'] ?? '—',
                $narrative['regional_bias'] ?? '—',
                $narrative['recommendation'] ?? '—',
            ];
        })->all();

        $contents = $workbook->build($title, $subtitle, $headers, $rows);

        return response($contents, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$workbook->filename('Evaluasi Wasit Anti-Bias', $event->name).'"',
        ]);
    }
}
