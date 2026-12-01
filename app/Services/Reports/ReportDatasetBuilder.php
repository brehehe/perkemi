<?php

namespace App\Services\Reports;

use App\Models\EmbuJudgeScore;
use App\Models\EmbuScore;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\RandoriScore;
use App\Models\TournamentMatch;
use App\Models\TournamentResult;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class ReportDatasetBuilder
{
    /** @var array<string, array{title: string, description: string, icon: string}> */
    public const Reports = [
        'champions' => ['title' => 'Hasil Juara', 'description' => 'Susunan juara resmi per nomor pertandingan dan kontingen.', 'icon' => 'fa-trophy'],
        'all-scores' => ['title' => 'Skor Menyeluruh', 'description' => 'Gabungan hasil akhir seluruh partai Embu dan Randori.', 'icon' => 'fa-chart-line'],
        'embu-recap' => ['title' => 'Rekap Embu', 'description' => 'Nilai akhir, durasi, denda, dan skor tengah setiap partai Embu.', 'icon' => 'fa-ranking-star'],
        'randori-recap' => ['title' => 'Rekap Randori', 'description' => 'Hasil AKA-SHIRO, pemenang, dan status pengesahan Randori.', 'icon' => 'fa-hand-fist'],
        'referee-scores' => ['title' => 'Penilaian Wasit', 'description' => 'Rincian nilai 10 aspek Embu yang dikirim setiap Wasit.', 'icon' => 'fa-user-shield'],
        'referee-analysis' => ['title' => 'Analisis Per Wasit', 'description' => 'Jumlah penilaian, rata-rata, rentang nilai, dan kelengkapan tanda tangan.', 'icon' => 'fa-chart-column'],
        'embu-summary' => ['title' => 'Rekapitulasi Embu', 'description' => 'Matriks lima nilai Juri, nilai tengah, denda waktu, dan nilai akhir.', 'icon' => 'fa-table-list'],
        'scoring-summary' => ['title' => 'Rekap Penilaian', 'description' => 'Ringkasan kelengkapan dan status seluruh sumber penilaian.', 'icon' => 'fa-clipboard-check'],
        'medal-standings' => ['title' => 'Klasemen Medali & Juara Umum', 'description' => 'Rekapitulasi perolehan medali dan penentuan peringkat Juara Umum (Sistem Medali / Sistem Poin).', 'icon' => 'fa-medal'],
        'category-recap' => ['title' => 'Rekap Per Nomor Pertandingan', 'description' => 'Rekapitulasi status bagan, jumlah peserta/tim, dan pemenang per nomor pertandingan.', 'icon' => 'fa-layer-group'],
    ];

    public function __construct(private ScoreReportFormatter $scoreFormatter) {}

    /** @return array<string, mixed> */
    public function build(Event $event, string $report, string $rankingMethod = 'medals'): array
    {
        $report = array_key_exists($report, self::Reports) ? $report : 'champions';

        return match ($report) {
            'all-scores' => $this->allScores($event, $report),
            'embu-recap' => $this->embuRecap($event, $report),
            'randori-recap' => $this->randoriRecap($event, $report),
            'referee-scores' => $this->refereeScores($event, $report),
            'referee-analysis' => $this->refereeAnalysis($event, $report),
            'embu-summary' => $this->embuSummary($event, $report),
            'scoring-summary' => $this->scoringSummary($event, $report),
            'medal-standings' => $this->medalStandings($event, $report, $rankingMethod),
            'category-recap' => $this->categoryRecap($event, $report),
            default => $this->champions($event, $report),
        };
    }

    /** @return array<string, mixed> */
    private function champions(Event $event, string $report): array
    {
        $categories = $event->matchCategories()
            ->where('is_active', true)
            ->with([
                'tournamentDrawing.matches',
                'athleteEntries.athlete.contingent:id,name,city',
            ])
            ->orderBy('order')
            ->orderBy('name')
            ->get();

        $allResults = TournamentResult::query()
            ->whereBelongsTo($event)
            ->with(['matchCategory:id,name,type', 'contingent:id,name,city', 'athlete:id,name,contingent_id'])
            ->orderBy('rank')
            ->get();

        $resultsByCategory = $allResults->groupBy(fn (TournamentResult $r) => $r->event_match_category_id ?: $r->match_category);

        $rows = $categories->map(function (EventMatchCategory $category) use ($resultsByCategory): array {
            $categoryResults = $resultsByCategory->get($category->id)
                ?? $resultsByCategory->get($category->name)
                ?? collect();

            $gold = $categoryResults->first(function (TournamentResult $res): bool {
                $val = $res->rank instanceof \BackedEnum ? (int) $res->rank->value : (int) $res->rank;

                return $val === 1;
            });
            $silver = $categoryResults->first(function (TournamentResult $res): bool {
                $val = $res->rank instanceof \BackedEnum ? (int) $res->rank->value : (int) $res->rank;

                return $val === 2;
            });
            $bronzes = $categoryResults->filter(function (TournamentResult $res): bool {
                $val = $res->rank instanceof \BackedEnum ? (int) $res->rank->value : (int) $res->rank;

                return $val === 3 || $val === 4;
            })->values();

            $bronze1 = $bronzes->get(0);
            $bronze2 = $bronzes->get(1);

            $isExhibition = $categoryResults->isNotEmpty()
                ? (bool) ($categoryResults->first()->is_exhibition ?? $category->is_exhibition)
                : (bool) $category->is_exhibition;

            $confirmedAt = $categoryResults->isNotEmpty()
                ? $categoryResults->max('updated_at')?->translatedFormat('d M Y, H:i')
                : 'Belum Dikonfirmasi';

            return [
                'category' => $category->name,
                'type' => ucfirst((string) $category->type),
                'champion_1' => $this->formatChampionCell($gold, $category),
                'champion_2' => $this->formatChampionCell($silver, $category),
                'champion_3_a' => $this->formatChampionCell($bronze1, $category),
                'champion_3_b' => $this->formatChampionCell($bronze2, $category),
                'classification' => $isExhibition ? 'Ekshibisi' : 'Non-ekshibisi',
                'confirmed_at' => $confirmedAt,
            ];
        })->values();

        // Kategori tambahan jika ada hasil tanpa kategori aktif di event
        $unmatchedCategories = $resultsByCategory->keys()->filter(function ($key) use ($categories): bool {
            return ! $categories->contains(fn ($c) => $c->id === $key || $c->name === $key);
        });

        foreach ($unmatchedCategories as $key) {
            $catResults = $resultsByCategory->get($key);
            if (! $catResults || $catResults->isEmpty()) {
                continue;
            }
            $first = $catResults->first();
            $gold = $catResults->first(fn ($r) => ((int) ($r->rank->value ?? $r->rank)) === 1);
            $silver = $catResults->first(fn ($r) => ((int) ($r->rank->value ?? $r->rank)) === 2);
            $bronzes = $catResults->filter(fn ($r) => in_array((int) ($r->rank->value ?? $r->rank), [3, 4], true))->values();
            $bronze1 = $bronzes->get(0);
            $bronze2 = $bronzes->get(1);

            $dummyCat = $first->matchCategory ?? new EventMatchCategory([
                'name' => $first->match_category ?: (string) $key,
                'type' => 'randori',
            ]);

            $rows->push([
                'category' => $dummyCat->name,
                'type' => ucfirst((string) ($dummyCat->type ?? 'Randori')),
                'champion_1' => $this->formatChampionCell($gold, $dummyCat),
                'champion_2' => $this->formatChampionCell($silver, $dummyCat),
                'champion_3_a' => $this->formatChampionCell($bronze1, $dummyCat),
                'champion_3_b' => $this->formatChampionCell($bronze2, $dummyCat),
                'classification' => $first->is_exhibition ? 'Ekshibisi' : 'Non-ekshibisi',
                'confirmed_at' => $catResults->max('updated_at')?->translatedFormat('d M Y, H:i') ?? 'Belum Dikonfirmasi',
            ]);
        }

        $confirmedCount = $rows->filter(fn (array $r): bool => $r['champion_1'] !== null)->count();
        $totalChampions = $allResults->count();
        $championContingents = $allResults->pluck('contingent_name')
            ->merge($allResults->pluck('contingent.name'))
            ->filter()
            ->unique()
            ->count();

        return $this->dataset(
            $report,
            [
                ['key' => 'category', 'label' => 'Nomor Pertandingan'],
                ['key' => 'type', 'label' => 'Jenis'],
                ['key' => 'champion_1', 'label' => 'Juara 1'],
                ['key' => 'champion_2', 'label' => 'Juara 2'],
                ['key' => 'champion_3_a', 'label' => 'Juara 3 Bersama'],
                ['key' => 'champion_3_b', 'label' => 'Juara 3 Bersama'],
                ['key' => 'classification', 'label' => 'Klasifikasi'],
                ['key' => 'confirmed_at', 'label' => 'Dikonfirmasi'],
            ],
            $rows,
            [
                ['label' => 'Total Nomor Pertandingan', 'value' => $rows->count()],
                ['label' => 'Nomor Sudah Dikonfirmasi', 'value' => $confirmedCount],
                ['label' => 'Total Posisi Juara', 'value' => $totalChampions],
                ['label' => 'Kontingen Peraih Juara', 'value' => $championContingents],
            ]
        );
    }

    /**
     * Format a champion cell containing athlete name(s) and contingent name.
     * Handles Tandoku (1 atlet), Pasangan (2 atlet), and Beregu (3+ atlet).
     *
     * @return array{athlete_label: string, contingent: string}|null
     */
    private function formatChampionCell(?TournamentResult $result, EventMatchCategory $category): ?array
    {
        if ($result === null) {
            return null;
        }

        $contingent = $result->contingent?->name ?: ($result->contingent_name ?: '-');
        $athleteLabel = $this->resolveParticipantAthleteLabel($result, $category);

        return [
            'athlete_label' => $athleteLabel,
            'contingent' => $contingent,
        ];
    }

    /**
     * Resolve the athlete name(s) for a tournament result.
     * Automatically formats:
     * - Tandoku / Randori: "Nama Atlet"
     * - Pasangan: "Atlet A & Atlet B"
     * - Beregu: "Atlet A, Atlet B, Atlet C, Atlet D"
     */
    private function resolveParticipantAthleteLabel(TournamentResult $result, EventMatchCategory $category): string
    {
        $isEmbu = $category->type === 'embu';
        $categoryNameLower = mb_strtolower($category->name);
        $isExplicitTandoku = str_contains($categoryNameLower, 'tandoku');
        $isPairOrTeam = $isEmbu && ! $isExplicitTandoku && (
            $category->max_athletes_per_team > 1 ||
            str_contains($categoryNameLower, 'pasangan') ||
            str_contains($categoryNameLower, 'berpasangan') ||
            str_contains($categoryNameLower, 'beregu')
        );

        // 1. Cek metadata match pada tournamentDrawing (sudah memiliki members array)
        if ($isPairOrTeam && $category->relationLoaded('tournamentDrawing') && $category->tournamentDrawing) {
            $matches = $category->tournamentDrawing->matches ?? collect();
            foreach ($matches as $match) {
                $meta = $match->metadata ?? [];
                if (empty($meta) || ($meta['placeholder'] ?? false)) {
                    continue;
                }

                $keyMatch = ($meta['key'] ?? null) === $result->participant_key;
                $entryMatch = ($meta['entry_id'] ?? null) === $result->participant_key;
                $athleteMatch = in_array($result->athlete_id, $meta['athlete_ids'] ?? [], true);
                $entriesMatch = in_array($result->participant_key, $meta['entry_ids'] ?? [], true);

                if (($keyMatch || $entryMatch || $athleteMatch || $entriesMatch) && ! empty($meta['members'])) {
                    $members = array_values(array_filter($meta['members']));
                    if (count($members) === 2) {
                        return "{$members[0]} & {$members[1]}";
                    }
                    if (count($members) > 2) {
                        return implode(', ', $members);
                    }
                    if (count($members) === 1) {
                        return $members[0];
                    }
                }
            }
        }

        // 2. Cek pendaftaran AthleteMatchCategoryEntry per nomor kategori dan team_number
        if ($isPairOrTeam && $category->relationLoaded('athleteEntries')) {
            $entries = $category->athleteEntries;
            $matchedEntry = $entries->first(function ($e) use ($result) {
                return $e->athlete_id === $result->athlete_id || $e->id === $result->participant_key;
            });

            if ($matchedEntry) {
                $contingentId = $matchedEntry->athlete?->contingent_id ?? $result->contingent_id;
                $teamNumber = $matchedEntry->team_number;

                $teamEntries = $entries->filter(function ($e) use ($contingentId, $teamNumber) {
                    $entryContingentId = $e->athlete?->contingent_id;
                    $sameContingent = $contingentId && $entryContingentId === $contingentId;
                    $sameTeam = $teamNumber !== null ? $e->team_number === $teamNumber : true;

                    return $sameContingent && $sameTeam;
                })->values();

                if ($teamEntries->isNotEmpty()) {
                    $names = $teamEntries->map(fn ($e) => $e->athlete?->name)->filter()->unique()->values()->all();
                    if (count($names) === 2) {
                        return "{$names[0]} & {$names[1]}";
                    }
                    if (count($names) > 2) {
                        return implode(', ', $names);
                    }
                    if (count($names) === 1) {
                        return $names[0];
                    }
                }
            }
        }

        // 3. Fallback nama atlet tunggal
        return $result->athlete?->name ?: ($result->participant_key ?: '-');
    }

    /** @return array<string, mixed> */
    private function allScores(Event $event, string $report): array
    {
        $embu = EmbuScore::query()->whereBelongsTo($event)->where('status', 'verified')->with($this->embuResultRelations())->orderBy('id')->get()->map(fn (EmbuScore $score): array => [
            'type' => 'Embu', 'category' => $score->tournamentMatch?->matchCategory?->name, 'match' => $this->matchLabel($score->tournamentMatch), 'participant' => $score->tournamentMatch?->participant_label, 'score' => (float) $score->final_score, 'winner' => '-', 'status' => 'Verified', 'updated_at' => $score->updated_at?->translatedFormat('d M Y, H:i:s'), 'print_url' => $this->embuPrintUrl($event, $score), '_sort' => $score->updated_at?->timestamp,
        ]);
        $randori = RandoriScore::query()->whereBelongsTo($event)->where('status', 'verified')->with($this->randoriRelations())->orderBy('id')->get()->map(function (RandoriScore $score) use ($event): array {
            $item = $this->scoreFormatter->randori($score, $event);

            return ['type' => 'Randori', 'category' => $item['category_name'], 'match' => 'Partai #'.$item['sequence'].' · '.$item['round_label'], 'participant' => $item['aka_label'].' vs '.$item['shiro_label'], 'score' => $item['aka_total'].' - '.$item['shiro_total'], 'winner' => $item['winner_label'], 'status' => 'Verified', 'updated_at' => $item['updated_at'], 'print_url' => $this->randoriPrintUrl($event, $score), '_sort' => $score->updated_at?->timestamp];
        });
        $rows = $embu->concat($randori)->sortByDesc('_sort')->map(fn (array $row): array => collect($row)->except('_sort')->all())->values();

        return $this->dataset($report, [['key' => 'type', 'label' => 'Jenis'], ['key' => 'category', 'label' => 'Nomor Pertandingan'], ['key' => 'match', 'label' => 'Partai'], ['key' => 'participant', 'label' => 'Peserta / Lawan'], ['key' => 'score', 'label' => 'Nilai'], ['key' => 'winner', 'label' => 'Pemenang'], ['key' => 'status', 'label' => 'Status'], ['key' => 'updated_at', 'label' => 'Diperbarui']], $rows, [['label' => 'Total hasil', 'value' => $rows->count()], ['label' => 'Hasil Embu', 'value' => $embu->count()], ['label' => 'Hasil Randori', 'value' => $randori->count()]]);
    }

    /** @return array<string, mixed> */
    private function embuRecap(Event $event, string $report): array
    {
        $rows = EmbuScore::query()->whereBelongsTo($event)->with($this->embuResultRelations())->latest('updated_at')->orderByDesc('id')->get()->map(fn (EmbuScore $score): array => [
            'category' => $score->tournamentMatch?->matchCategory?->name, 'match' => $this->matchLabel($score->tournamentMatch), 'participant' => $score->tournamentMatch?->participant_label, 'court' => $score->tournamentMatch?->court?->name, 'duration' => $this->durationLabel($score->duration_seconds), 'middle_score' => (float) $score->middle_score, 'penalty' => $score->effectiveTotalPenalty(), 'final_score' => (float) $score->final_score, 'status' => $score->is_disqualified ? 'Diskualifikasi' : $this->scoreStatusLabel($score->status), 'print_url' => $this->embuPrintUrl($event, $score),
        ]);

        return $this->dataset($report, [['key' => 'category', 'label' => 'Nomor Pertandingan'], ['key' => 'match', 'label' => 'Partai'], ['key' => 'participant', 'label' => 'Peserta'], ['key' => 'court', 'label' => 'Court'], ['key' => 'duration', 'label' => 'Durasi'], ['key' => 'middle_score', 'label' => 'Skor Tengah'], ['key' => 'penalty', 'label' => 'Total Denda'], ['key' => 'final_score', 'label' => 'Nilai Akhir'], ['key' => 'status', 'label' => 'Status']], $rows, [['label' => 'Partai tercatat', 'value' => $rows->count()], ['label' => 'Sudah diverifikasi', 'value' => $rows->where('status', 'Verified')->count()], ['label' => 'Kena denda', 'value' => $rows->where('penalty', '>', 0)->count()]]);
    }

    /** @return array<string, mixed> */
    private function randoriRecap(Event $event, string $report): array
    {
        $rows = RandoriScore::query()->whereBelongsTo($event)->with($this->randoriRelations())->latest('updated_at')->orderByDesc('id')->get()->map(function (RandoriScore $score) use ($event): array {
            $item = $this->scoreFormatter->randori($score, $event);

            return ['category' => $item['category_name'], 'match' => 'Partai #'.$item['sequence'].' · '.$item['round_label'], 'court' => $item['court'], 'aka' => $item['aka_label'], 'aka_score' => $item['aka_total'], 'shiro' => $item['shiro_label'], 'shiro_score' => $item['shiro_total'], 'winner' => $item['winner_label'], 'signatures' => $item['signed_count'].'/6', 'status' => $this->scoreStatusLabel($score->status), 'print_url' => $this->randoriPrintUrl($event, $score)];
        });

        return $this->dataset($report, [['key' => 'category', 'label' => 'Nomor Pertandingan'], ['key' => 'match', 'label' => 'Partai'], ['key' => 'court', 'label' => 'Court'], ['key' => 'aka', 'label' => 'AKA / Merah'], ['key' => 'aka_score', 'label' => 'Nilai AKA'], ['key' => 'shiro', 'label' => 'SHIRO / Putih'], ['key' => 'shiro_score', 'label' => 'Nilai SHIRO'], ['key' => 'winner', 'label' => 'Pemenang'], ['key' => 'signatures', 'label' => 'TTD'], ['key' => 'status', 'label' => 'Status']], $rows, [['label' => 'Partai tercatat', 'value' => $rows->count()], ['label' => 'Disahkan', 'value' => $rows->where('status', 'Verified')->count()], ['label' => 'TTD lengkap', 'value' => $rows->where('signatures', '6/6')->count()]]);
    }

    /** @return array<string, mixed> */
    private function refereeScores(Event $event, string $report): array
    {
        $rows = EmbuJudgeScore::query()->whereBelongsTo($event)->with($this->embuJudgeRelations())->latest('updated_at')->orderByDesc('id')->get()->map(function (EmbuJudgeScore $score) use ($event): array {
            $item = $this->scoreFormatter->embu($score, $event, includeTechniques: false);

            return ['score_id' => $score->id, 'status_value' => $score->status, 'can_submit' => $score->status === 'draft' && $score->completed_items === 10, 'category' => $item['category_name'], 'match' => 'Partai #'.$item['sequence'].' · '.$item['round_label'], 'participant' => $item['participant_details']['contingent_name'] ?: $item['participant'], 'athletes' => collect($item['participant_details']['athletes'])->pluck('name')->implode(', '), 'referee' => $item['referee_name'], 'position' => 'Juri '.$item['judge_number'].' · '.$item['role_label'], 'technique' => $item['technique_subtotal'], 'expression' => $item['expression_subtotal'], 'total' => $item['total_score'], 'signature' => $item['is_signed'] ? 'Tercatat' : 'Belum ada', 'status' => $item['status_label']];
        });

        return $this->dataset($report, [['key' => 'category', 'label' => 'Nomor Pertandingan'], ['key' => 'match', 'label' => 'Partai'], ['key' => 'participant', 'label' => 'Kontingen / Tim'], ['key' => 'athletes', 'label' => 'Atlet'], ['key' => 'referee', 'label' => 'Wasit'], ['key' => 'position', 'label' => 'Posisi'], ['key' => 'technique', 'label' => 'Teknik'], ['key' => 'expression', 'label' => 'Ekspresi'], ['key' => 'total', 'label' => 'Total'], ['key' => 'signature', 'label' => 'TTD'], ['key' => 'status', 'label' => 'Status']], $rows, [['label' => 'Total penilaian', 'value' => $rows->count()], ['label' => 'Wasit menilai', 'value' => $rows->pluck('referee')->unique()->count()], ['label' => 'TTD tercatat', 'value' => $rows->where('signature', 'Tercatat')->count()]]);
    }

    /** @return array<string, mixed> */
    private function refereeAnalysis(Event $event, string $report): array
    {
        $scores = EmbuJudgeScore::query()->whereBelongsTo($event)->with('referee:id,name,certification_level,region')->get();
        $rows = $scores->groupBy('referee_id')->map(function (Collection $refereeScores): array {
            $referee = $refereeScores->first()?->referee;
            $submitted = $refereeScores->where('status', 'submitted');

            return ['referee' => $referee?->name ?? 'Wasit tidak tersedia', 'certification' => $referee?->certification_level ?: '-', 'region' => $referee?->region ?: '-', 'total' => $refereeScores->count(), 'submitted' => $submitted->count(), 'drafts' => $refereeScores->count() - $submitted->count(), 'average' => round((float) $submitted->avg('total_score'), 2), 'minimum' => (float) ($submitted->min('total_score') ?? 0), 'maximum' => (float) ($submitted->max('total_score') ?? 0), 'signed' => $refereeScores->filter(fn (EmbuJudgeScore $score): bool => filled($score->signature))->count()];
        })->sortBy('referee')->values();

        return $this->dataset($report, [['key' => 'referee', 'label' => 'Wasit'], ['key' => 'certification', 'label' => 'Sertifikasi'], ['key' => 'region', 'label' => 'Daerah'], ['key' => 'total', 'label' => 'Total Nilai'], ['key' => 'submitted', 'label' => 'Terkirim'], ['key' => 'drafts', 'label' => 'Draft'], ['key' => 'average', 'label' => 'Rata-rata'], ['key' => 'minimum', 'label' => 'Minimum'], ['key' => 'maximum', 'label' => 'Maksimum'], ['key' => 'signed', 'label' => 'TTD']], $rows, [['label' => 'Wasit dianalisis', 'value' => $rows->count()], ['label' => 'Nilai terkirim', 'value' => $scores->where('status', 'submitted')->count()], ['label' => 'Rata-rata keseluruhan', 'value' => round((float) $scores->where('status', 'submitted')->avg('total_score'), 2)]]);
    }

    /** @return array<string, mixed> */
    private function embuSummary(Event $event, string $report): array
    {
        $rows = EmbuScore::query()->whereBelongsTo($event)->with($this->embuResultRelations())->latest('updated_at')->orderByDesc('id')->get()->map(function (EmbuScore $score): array {
            $judges = array_values($score->judge_scores ?? []);

            return ['category' => $score->tournamentMatch?->matchCategory?->name, 'match' => $this->matchLabel($score->tournamentMatch), 'participant' => $score->tournamentMatch?->participant_label, 'j1' => $judges[0] ?? 0, 'j2' => $judges[1] ?? 0, 'j3' => $judges[2] ?? 0, 'j4' => $judges[3] ?? 0, 'j5' => $judges[4] ?? 0, 'middle' => (float) $score->middle_score, 'penalty' => $score->effectiveTotalPenalty(), 'final' => (float) $score->final_score];
        });

        return $this->dataset($report, [['key' => 'category', 'label' => 'Nomor Pertandingan'], ['key' => 'match', 'label' => 'Partai'], ['key' => 'participant', 'label' => 'Peserta'], ['key' => 'j1', 'label' => 'Juri 1'], ['key' => 'j2', 'label' => 'Juri 2'], ['key' => 'j3', 'label' => 'Juri 3'], ['key' => 'j4', 'label' => 'Juri 4'], ['key' => 'j5', 'label' => 'Juri 5'], ['key' => 'middle', 'label' => 'Skor Tengah'], ['key' => 'penalty', 'label' => 'Total Denda'], ['key' => 'final', 'label' => 'Nilai Akhir']], $rows, [['label' => 'Partai direkap', 'value' => $rows->count()], ['label' => 'Nilai lengkap 5 Juri', 'value' => $rows->filter(fn (array $row): bool => collect(['j1', 'j2', 'j3', 'j4', 'j5'])->every(fn (string $key): bool => (float) $row[$key] > 0))->count()], ['label' => 'Kena denda', 'value' => $rows->where('penalty', '>', 0)->count()]]);
    }

    /** @return array<string, mixed> */
    private function scoringSummary(Event $event, string $report): array
    {
        $judgeScores = EmbuJudgeScore::query()->whereBelongsTo($event)->get(['status', 'signature']);
        $embuScoresByStatus = EmbuScore::query()->whereBelongsTo($event)
            ->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');
        $embuTotal = (int) $embuScoresByStatus->sum();
        $embuVerified = (int) $embuScoresByStatus->get('verified', 0);
        $randoriScores = RandoriScore::query()->whereBelongsTo($event)->get(['status', 'signatures', 'locked_at']);
        $rows = collect([
            ['source' => 'Penilaian Wasit Embu', 'total' => $judgeScores->count(), 'completed' => $judgeScores->where('status', 'submitted')->count(), 'drafts' => $judgeScores->where('status', '!=', 'submitted')->count(), 'signatures' => $judgeScores->filter(fn (EmbuJudgeScore $score): bool => filled($score->signature))->count(), 'notes' => 'Satu baris per Wasit/Juri'],
            ['source' => 'Hasil Akhir Embu', 'total' => $embuTotal, 'completed' => $embuVerified, 'drafts' => $embuTotal - $embuVerified, 'signatures' => '-', 'notes' => 'Skor tengah dikurangi denda waktu dan pelanggaran'],
            ['source' => 'Hasil Randori', 'total' => $randoriScores->count(), 'completed' => $randoriScores->where('status', 'verified')->count(), 'drafts' => $randoriScores->where('status', '!=', 'verified')->count(), 'signatures' => $randoriScores->filter(fn (RandoriScore $score): bool => collect($score->signatures)->filter()->count() === 6)->count(), 'notes' => $randoriScores->whereNotNull('locked_at')->count().' nilai terkunci'],
        ]);

        return $this->dataset($report, [['key' => 'source', 'label' => 'Sumber Penilaian'], ['key' => 'total', 'label' => 'Total'], ['key' => 'completed', 'label' => 'Selesai'], ['key' => 'drafts', 'label' => 'Draft'], ['key' => 'signatures', 'label' => 'TTD Lengkap'], ['key' => 'notes', 'label' => 'Keterangan']], $rows, [['label' => 'Seluruh rekaman', 'value' => $rows->sum('total')], ['label' => 'Selesai / resmi', 'value' => $rows->sum('completed')], ['label' => 'Masih draft', 'value' => $rows->sum('drafts')]]);
    }

    /**
     * @param  list<array{key: string, label: string}>  $columns
     * @param  Collection<int, array<string, mixed>>  $rows
     * @param  list<array{label: string, value: mixed}>  $summary
     * @return array<string, mixed>
     */
    private function dataset(string $report, array $columns, Collection $rows, array $summary): array
    {
        return ['key' => $report, ...self::Reports[$report], 'columns' => $columns, 'rows' => $rows->values()->all(), 'summary' => $summary];
    }

    /** @return list<string> */
    private function embuResultRelations(): array
    {
        return ['tournamentMatch:id,event_id,event_match_category_id,event_court_id,round_label,pool,match_sequence,participant_label', 'tournamentMatch.matchCategory:id,name,type', 'tournamentMatch.court:id,name'];
    }

    /** @return list<string> */
    private function embuJudgeRelations(): array
    {
        return ['referee:id,name,license_number,certification_level', 'court:id,name', 'tournamentMatch:id,event_id,event_match_category_id,event_court_id,participant_entry_id,round_label,pool,match_sequence,participant_label,scheduled_start_at,metadata', 'tournamentMatch.matchCategory:id,name,type'];
    }

    /** @return list<string> */
    private function randoriRelations(): array
    {
        return ['submitter:id,name', 'verifier:id,name', 'tournamentMatch:id,event_id,event_match_category_id,event_court_id,round_label,pool,match_sequence,red_label,blue_label,scheduled_start_at,metadata', 'tournamentMatch.matchCategory:id,name,type', 'tournamentMatch.court:id,name'];
    }

    private function matchLabel(mixed $match): string
    {
        return $match ? 'Partai #'.$match->match_sequence.' · '.$match->round_label : '-';
    }

    private function durationLabel(?int $seconds): string
    {
        return $seconds === null ? '-' : sprintf('%02d:%02d', intdiv($seconds, 60), $seconds % 60);
    }

    private function rankLabel(int $rank): string
    {
        return match ($rank) {
            1 => 'Juara 1 · Emas',
            2 => 'Juara 2 · Perak',
            3, 4 => 'Juara 3 Bersama · Perunggu',
            default => 'Peringkat '.$rank,
        };
    }

    private function scoreStatusLabel(string $status): string
    {
        return $status === 'verified' ? 'Verified' : str($status)->headline()->toString();
    }

    private function embuPrintUrl(Event $event, EmbuScore $score): string
    {
        return route('admin.laporan.print.embu', [
            'embuScore' => $score->id,
            'event_id' => $event->id,
        ], false);
    }

    private function randoriPrintUrl(Event $event, RandoriScore $score): string
    {
        return route('admin.laporan.print.randori', [
            'randoriScore' => $score->id,
            'event_id' => $event->id,
        ], false);
    }

    /** @return array<string, mixed> */
    public function medalStandings(Event $event, string $report, string $rankingMethod = 'medals'): array
    {
        $results = TournamentResult::query()
            ->whereBelongsTo($event)
            ->where('is_exhibition', false)
            ->get();

        $contingentStats = [];

        foreach ($results as $res) {
            $name = $res->contingent_name ?: ($res->contingent?->name ?? 'Independen');
            if (! isset($contingentStats[$name])) {
                $contingentStats[$name] = [
                    'contingent' => $name,
                    'gold' => 0,
                    'silver' => 0,
                    'bronze' => 0,
                    'total_medals' => 0,
                    'total_points' => 0,
                ];
            }

            $rankVal = $res->rank instanceof \BackedEnum ? (int) $res->rank->value : (int) $res->rank;
            if ($rankVal === 1) {
                $contingentStats[$name]['gold']++;
            } elseif ($rankVal === 2) {
                $contingentStats[$name]['silver']++;
            } elseif ($rankVal === 3 || $rankVal === 4) {
                $contingentStats[$name]['bronze']++;
            }
        }

        $goldMultiplier = max(1, (int) ($event->champion_gold_points ?? 5));
        $silverMultiplier = max(1, (int) ($event->champion_silver_points ?? 3));
        $bronzeMultiplier = max(1, (int) ($event->champion_bronze_points ?? 1));

        foreach ($contingentStats as &$item) {
            $item['total_medals'] = $item['gold'] + $item['silver'] + $item['bronze'];
            $item['total_points'] = ($item['gold'] * $goldMultiplier) + ($item['silver'] * $silverMultiplier) + ($item['bronze'] * $bronzeMultiplier);
        }
        unset($item);

        $collection = collect(array_values($contingentStats));

        if ($rankingMethod === 'points') {
            $sorted = $collection->sort(function ($a, $b) {
                if ($a['total_points'] !== $b['total_points']) {
                    return $b['total_points'] <=> $a['total_points'];
                }
                if ($a['gold'] !== $b['gold']) {
                    return $b['gold'] <=> $a['gold'];
                }
                if ($a['silver'] !== $b['silver']) {
                    return $b['silver'] <=> $a['silver'];
                }
                if ($a['bronze'] !== $b['bronze']) {
                    return $b['bronze'] <=> $a['bronze'];
                }

                return strnatcasecmp($a['contingent'], $b['contingent']);
            })->values();
        } else {
            $sorted = $collection->sort(function ($a, $b) {
                if ($a['gold'] !== $b['gold']) {
                    return $b['gold'] <=> $a['gold'];
                }
                if ($a['silver'] !== $b['silver']) {
                    return $b['silver'] <=> $a['silver'];
                }
                if ($a['bronze'] !== $b['bronze']) {
                    return $b['bronze'] <=> $a['bronze'];
                }
                if ($a['total_points'] !== $b['total_points']) {
                    return $b['total_points'] <=> $a['total_points'];
                }

                return strnatcasecmp($a['contingent'], $b['contingent']);
            })->values();
        }

        $rows = collect();
        $currentRank = 1;
        $previousItem = null;

        foreach ($sorted as $index => $item) {
            if ($previousItem !== null) {
                $isEqual = $rankingMethod === 'points'
                    ? ($item['total_points'] === $previousItem['total_points']
                        && $item['gold'] === $previousItem['gold']
                        && $item['silver'] === $previousItem['silver']
                        && $item['bronze'] === $previousItem['bronze'])
                    : ($item['gold'] === $previousItem['gold']
                        && $item['silver'] === $previousItem['silver']
                        && $item['bronze'] === $previousItem['bronze']
                        && $item['total_points'] === $previousItem['total_points']);

                if (! $isEqual) {
                    $currentRank = $index + 1;
                }
            } else {
                $currentRank = 1;
            }

            $previousItem = $item;

            $status = match ($currentRank) {
                1 => 'Juara Umum I (Piala Bergilir)',
                2 => 'Juara Umum II',
                3 => 'Juara Umum III',
                default => '-',
            };

            $rows->push([
                'rank' => $currentRank,
                'contingent' => $item['contingent'],
                'gold' => $item['gold'],
                'silver' => $item['silver'],
                'bronze' => $item['bronze'],
                'total_medals' => $item['total_medals'],
                'total_points' => $item['total_points'],
                'status' => $status,
            ]);
        }

        $methodLabel = $rankingMethod === 'points'
            ? "Metode Pembobotan Poin (Emas={$goldMultiplier}, Perak={$silverMultiplier}, Perunggu={$bronzeMultiplier})"
            : 'Standar PB Perkemi (Prioritas Emas > Perak > Perunggu)';

        $topChampions = $rows->where('rank', 1)->pluck('contingent')->all();
        $championLabel = match (count($topChampions)) {
            0 => 'Belum ada',
            1 => $topChampions[0],
            default => implode(' & ', $topChampions).' (Juara Bersama)',
        };

        return $this->dataset($report, [
            ['key' => 'rank', 'label' => 'Peringkat'],
            ['key' => 'contingent', 'label' => 'Kontingen / Daerah'],
            ['key' => 'gold', 'label' => 'Emas (1)'],
            ['key' => 'silver', 'label' => 'Perak (2)'],
            ['key' => 'bronze', 'label' => 'Perunggu (3)'],
            ['key' => 'total_medals', 'label' => 'Total Medali'],
            ['key' => 'total_points', 'label' => 'Total Poin'],
            // ['key' => 'status', 'label' => 'Status Juara Umum'],
        ], $rows, [
            ['label' => 'Metode Peringkat', 'value' => $methodLabel],
            ['label' => 'Total Kontingen Berperingkat', 'value' => $rows->count()],
            ['label' => 'Juara Umum Terpilih', 'value' => $championLabel],
        ]);
    }

    /** @return array<string, mixed> */
    private function categoryRecap(Event $event, string $report): array
    {
        $matchCounts = TournamentMatch::query()->whereBelongsTo($event)->where('is_bye', false)
            ->select('event_match_category_id')
            ->selectRaw('count(*) as matches_count')
            ->selectRaw('sum(case when status = ? then 1 else 0 end) as completed_count', ['completed'])
            ->selectRaw('max(case when status = ? then 1 else 0 end) as has_active_match', ['in_progress'])
            ->groupBy('event_match_category_id');

        $categories = $event->matchCategories()
            ->select('event_match_categories.*', 'match_counts.matches_count', 'match_counts.completed_count', 'match_counts.has_active_match')
            ->leftJoinSub($matchCounts, 'match_counts', 'event_match_categories.id', '=', 'match_counts.event_match_category_id')
            ->with([
                'ageCategory:id,name',
                'tournamentDrawing:id,event_match_category_id,bracket_type',
                'tournamentResults' => fn ($q) => $q->whereBelongsTo($event)->with('athlete:id,name', 'contingent:id,name')->orderBy('rank'),
            ])
            ->withCount('athleteEntries')
            ->orderBy('order')
            ->orderBy('name')
            ->orderBy('event_match_categories.id')
            ->get();

        $rows = $categories->map(function ($category): array {
            $drawing = $category->tournamentDrawing;
            $formatLabel = match ($drawing?->bracket_type) {
                'single_elimination' => 'Sistem Gugur',
                'double_elimination' => 'Double Elimination',
                'round_robin' => 'Setengah Kompetisi',
                'embu_direct_final' => '1 Pool + Final',
                'embu_2_pools' => '2 Pool (4 Finalis/Pool)',
                'embu_3_pools' => '3 Pool (3 Finalis/Pool)',
                'embu_4_pools' => '4 Pool (2 Finalis/Pool)',
                null => ($category->type === 'embu' ? 'Embu Penilaian' : 'Belum Diatur'),
                default => Str::headline($drawing->bracket_type),
            };

            $totalMatches = (int) $category->matches_count;
            $completedMatches = (int) $category->completed_count;

            $statusLabel = match (true) {
                $drawing === null => 'Belum Diundi',
                $totalMatches === 0 => 'Bagan Siap',
                $completedMatches === $totalMatches && $totalMatches > 0 => 'Selesai',
                $completedMatches > 0 || $category->has_active_match => "Sedang Berjalan ({$completedMatches}/{$totalMatches})",
                default => 'Belum Dimulai',
            };

            $gold = $category->tournamentResults->firstWhere('rank.value', 1);
            $silver = $category->tournamentResults->firstWhere('rank.value', 2);
            $bronzeList = $category->tournamentResults->filter(fn ($r) => in_array($r->rank?->value, [3, 4], true));

            $goldLabel = $gold
                ? ($gold->athlete?->name ?? $gold->participant_key ?? '-').' ('.($gold->contingent?->name ?? '-').')'
                : '-';
            $silverLabel = $silver
                ? ($silver->athlete?->name ?? $silver->participant_key ?? '-').' ('.($silver->contingent?->name ?? '-').')'
                : '-';
            $bronzeLabel = $bronzeList->isNotEmpty()
                ? $bronzeList->map(fn ($b) => ($b->athlete?->name ?? $b->participant_key ?? '-').' ('.($b->contingent?->name ?? '-').')')->implode(' / ')
                : '-';

            return [
                'code' => $category->code ?? '-',
                'category' => $category->name,
                'type' => ucfirst((string) $category->type),
                'age_category' => $category->ageCategory?->name ?? '-',
                'format' => $formatLabel,
                'entries_count' => $category->athlete_entries_count.($category->type === 'embu' ? ' tim/atlet' : ' atlet'),
                'matches_count' => $totalMatches.' partai',
                'status' => $statusLabel,
                'gold_winner' => $goldLabel,
                'silver_winner' => $silverLabel,
                'bronze_winner' => $bronzeLabel,
                'classification' => $category->is_exhibition ? 'Ekshibisi' : 'Resmi',
            ];
        });

        return $this->dataset($report, [
            ['key' => 'code', 'label' => 'Kode'],
            ['key' => 'category', 'label' => 'Nomor Pertandingan'],
            ['key' => 'type', 'label' => 'Jenis'],
            ['key' => 'age_category', 'label' => 'Kategori Usia'],
            ['key' => 'format', 'label' => 'Sistem / Format'],
            ['key' => 'entries_count', 'label' => 'Jumlah Peserta'],
            ['key' => 'matches_count', 'label' => 'Partai'],
            ['key' => 'status', 'label' => 'Status Pertandingan'],
            ['key' => 'gold_winner', 'label' => 'Juara 1 (Emas)'],
            ['key' => 'silver_winner', 'label' => 'Juara 2 (Perak)'],
            ['key' => 'bronze_winner', 'label' => 'Juara 3 (Perunggu)'],
            ['key' => 'classification', 'label' => 'Klasifikasi'],
        ], $rows, [
            ['label' => 'Total nomor pertandingan', 'value' => $rows->count()],
            ['label' => 'Nomor selesai', 'value' => $rows->where('status', 'Selesai')->count()],
            ['label' => 'Total peserta terdaftar', 'value' => $categories->sum('athlete_entries_count')],
        ]);
    }
}
