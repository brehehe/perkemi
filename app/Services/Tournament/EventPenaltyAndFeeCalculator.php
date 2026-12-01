<?php

namespace App\Services\Tournament;

use App\Models\Event;
use Illuminate\Support\Str;

class EventPenaltyAndFeeCalculator
{
    /**
     * Calculate Embu time penalty points dynamically based on event rules.
     *
     * @return array{
     *     penalty_points: int,
     *     status: string,
     *     target_min_seconds: int,
     *     target_max_seconds: int,
     *     duration_seconds: int|null,
     *     duration_formatted: string,
     *     is_disqualified: bool,
     *     rule_name: string,
     *     message: string
     * }
     */
    public function calculateEmbuTimePenalty(
        Event $event,
        string $categoryName,
        ?int $durationSeconds,
        ?int $minAge = null
    ): array {
        if ($durationSeconds === null || $durationSeconds <= 0) {
            return [
                'penalty_points' => 0,
                'status' => 'not_recorded',
                'target_min_seconds' => 60,
                'target_max_seconds' => 90,
                'duration_seconds' => null,
                'duration_formatted' => '0:00',
                'is_disqualified' => false,
                'rule_name' => 'Belum ada catatan durasi',
                'message' => 'Durasi penampilan belum dicatat.',
            ];
        }

        $timeRules = $event->getTimeRules();
        $catLower = Str::lower($categoryName);
        $isTandoku = Str::contains($catLower, ['tandoku', 'tunggal']);

        // Determine rule group
        if ($isTandoku) {
            $rule = $timeRules['tandoku'];
        } else {
            // Check if Pemula (6-12 tahun)
            $isPemula = ($minAge !== null && $minAge <= 12)
                || Str::contains($catLower, ['pemula', 'pra remaja', 'usia dini', '6-8', '6 - 8', '9-12', '9 - 12', '6–12']);

            $rule = $isPemula
                ? $timeRules['pasangan_beregu_pemula']
                : $timeRules['pasangan_beregu_dewasa'];
        }

        $targetMin = (int) $rule['min_seconds'];
        $targetMax = (int) $rule['max_seconds'];
        $excessivePenalty = (int) ($rule['excessive_penalty_points'] ?? 15);
        $deductions = $rule['deductions'] ?? [];

        $minFormatted = $this->formatSeconds($targetMin);
        $maxFormatted = $this->formatSeconds($targetMax);
        $durFormatted = $this->formatSeconds($durationSeconds);

        // Check disqualification (> 3 minutes / 180s)
        if ($durationSeconds > 180) {
            return [
                'penalty_points' => $excessivePenalty,
                'status' => 'disqualified',
                'target_min_seconds' => $targetMin,
                'target_max_seconds' => $targetMax,
                'duration_seconds' => $durationSeconds,
                'duration_formatted' => $durFormatted,
                'is_disqualified' => true,
                'rule_name' => $rule['name'],
                'message' => "Durasi ({$durFormatted}) melebihi batas maksimum 3 menit. Diskualifikasi.",
            ];
        }

        // Within target range
        if ($durationSeconds >= $targetMin && $durationSeconds <= $targetMax) {
            return [
                'penalty_points' => 0,
                'status' => 'valid',
                'target_min_seconds' => $targetMin,
                'target_max_seconds' => $targetMax,
                'duration_seconds' => $durationSeconds,
                'duration_formatted' => $durFormatted,
                'is_disqualified' => false,
                'rule_name' => $rule['name'],
                'message' => "Waktu penampilan ({$durFormatted}) sesuai target ({$minFormatted} - {$maxFormatted}). Tanpa pengurangan nilai.",
            ];
        }

        // Check configured deduction bands
        foreach ($deductions as $band) {
            $bMin = (int) $band['min_seconds'];
            $bMax = (int) $band['max_seconds'];
            if ($durationSeconds >= $bMin && $durationSeconds <= $bMax) {
                $pts = (int) $band['penalty_points'];
                $isUnder = $durationSeconds < $targetMin;
                $status = $isUnder ? 'under_time' : 'over_time';
                $direction = $isUnder ? 'kurang dari' : 'melebihi';

                return [
                    'penalty_points' => $pts,
                    'status' => $status,
                    'target_min_seconds' => $targetMin,
                    'target_max_seconds' => $targetMax,
                    'duration_seconds' => $durationSeconds,
                    'duration_formatted' => $durFormatted,
                    'is_disqualified' => false,
                    'rule_name' => $rule['name'],
                    'message' => "Durasi ({$durFormatted}) {$direction} target ({$minFormatted} - {$maxFormatted}). Pengurangan {$pts} poin.",
                ];
            }
        }

        // If outside all deduction bands
        $isUnder = $durationSeconds < $targetMin;
        $status = $isUnder ? 'excessive_under' : 'excessive_over';
        $direction = $isUnder ? 'jauh di bawah' : 'jauh melebihi';

        return [
            'penalty_points' => $excessivePenalty,
            'status' => $status,
            'target_min_seconds' => $targetMin,
            'target_max_seconds' => $targetMax,
            'duration_seconds' => $durationSeconds,
            'duration_formatted' => $durFormatted,
            'is_disqualified' => false,
            'rule_name' => $rule['name'],
            'message' => "Durasi ({$durFormatted}) {$direction} target ({$minFormatted} - {$maxFormatted}). Pengurangan batas maksimum {$excessivePenalty} poin.",
        ];
    }

    /**
     * Calculate comprehensive contingent invoice including registration, BPJS, protests and fines.
     *
     * @return array<string, mixed>
     */
    public function calculateContingentInvoice(
        Event $event,
        int $athleteCount,
        int $protestCount = 0,
        int $lateAthleteCount = 0
    ): array {
        $penalties = $event->getPenaltiesAndFines();

        $feePerContingent = (float) $event->fee_per_contingent;
        $feePerAthlete = (float) $event->fee_per_athlete;
        $bpjsFeePerPerson = (float) ($penalties['bpjs_insurance_fee'] ?? 8400);
        $protestFeePerCase = (float) ($penalties['protest_review_fee'] ?? 500000);
        $latePenaltyPerPerson = (float) ($penalties['late_registration_penalty'] ?? 0);

        $athleteFeesTotal = $athleteCount * $feePerAthlete;
        $bpjsFeesTotal = $athleteCount * $bpjsFeePerPerson;
        $protestFeesTotal = $protestCount * $protestFeePerCase;
        $lateFeesTotal = $lateAthleteCount * $latePenaltyPerPerson;

        $totalPerAthlete = $feePerAthlete + $bpjsFeePerPerson;
        $registrationSubtotal = $feePerContingent + $athleteFeesTotal + $bpjsFeesTotal;
        $penaltiesSubtotal = $protestFeesTotal + $lateFeesTotal;
        $grandTotal = $registrationSubtotal + $penaltiesSubtotal;

        return [
            'fee_per_contingent' => $feePerContingent,
            'fee_per_athlete' => $feePerAthlete,
            'athlete_count' => $athleteCount,
            'athlete_fees_total' => $athleteFeesTotal,
            'bpjs_fee_per_person' => $bpjsFeePerPerson,
            'bpjs_fees_total' => $bpjsFeesTotal,
            'total_per_athlete' => $totalPerAthlete,
            'protest_review_fee_per_case' => $protestFeePerCase,
            'protest_count' => $protestCount,
            'protest_fees_total' => $protestFeesTotal,
            'late_penalty_per_person' => $latePenaltyPerPerson,
            'late_athlete_count' => $lateAthleteCount,
            'late_fees_total' => $lateFeesTotal,
            'registration_subtotal' => $registrationSubtotal,
            'penalties_subtotal' => $penaltiesSubtotal,
            'grand_total' => $grandTotal,
        ];
    }

    /**
     * Get human-readable summary of rules, time assessment and penalties.
     *
     * @return array<string, mixed>
     */
    public function getRulesSummary(Event $event): array
    {
        $timeRules = $event->getTimeRules();
        $penalties = $event->getPenaltiesAndFines();

        return [
            'time_rules' => [
                'tandoku' => "{$timeRules['tandoku']['name']}: {$this->formatSeconds($timeRules['tandoku']['min_seconds'])} - {$this->formatSeconds($timeRules['tandoku']['max_seconds'])}",
                'pasangan_pemula' => "{$timeRules['pasangan_beregu_pemula']['name']}: {$this->formatSeconds($timeRules['pasangan_beregu_pemula']['min_seconds'])} - {$this->formatSeconds($timeRules['pasangan_beregu_pemula']['max_seconds'])}",
                'pasangan_dewasa' => "{$timeRules['pasangan_beregu_dewasa']['name']}: {$this->formatSeconds($timeRules['pasangan_beregu_dewasa']['min_seconds'])} - {$this->formatSeconds($timeRules['pasangan_beregu_dewasa']['max_seconds'])}",
                'randori' => "Randori: {$timeRules['randori_duration_minutes']} menit bersih",
            ],
            'penalties' => [
                'protest_fee' => 'Biaya permohonan peninjauan (protes wasit): Rp '.number_format((float) ($penalties['protest_review_fee'] ?? 500000), 0, ',', '.'),
                'illegal_technique' => 'Pengurangan nilai teknik di luar daftar kurikulum (Embu Tandoku): -'.(int) ($penalties['illegal_technique_penalty'] ?? 15).' poin',
                'waza_out_of_grade' => 'Pengurangan nilai waza di luar tingkatan (Embu Pasangan Remaja/Dewasa): -'.(int) ($penalties['waza_out_of_grade_penalty'] ?? 10).' poin',
                'bpjs_fee' => 'Iuran asuransi wajib BPJS Ketenagakerjaan: Rp '.number_format((float) ($penalties['bpjs_insurance_fee'] ?? 8400), 0, ',', '.').' per atlet',
                'max_categories' => 'Maksimal '.(int) ($penalties['max_categories_per_athlete'] ?? 3).' nomor pertandingan per atlet',
                'kejurprov_alumni' => 'Kenshi riwayat kejuaraan provinsi wajib tampil di nomor minimal '.(int) ($penalties['kejurprov_alumni_min_compositions'] ?? 6).' Komposisi',
            ],
        ];
    }

    private function formatSeconds(int $seconds): string
    {
        $m = intdiv($seconds, 60);
        $s = $seconds % 60;

        return sprintf('%d:%02d', $m, $s);
    }
}
