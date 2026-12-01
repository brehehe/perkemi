import React, { useState, useMemo } from 'react';
import { useForm } from '@inertiajs/react';
import { Input, Button } from '@/Components/UI';
import { motion } from 'framer-motion';

export default function FestivalRulesTab({ event }) {
    const defaultTimeRules = {
        tandoku: {
            name: 'Embu Tandoku (Semua Usia)',
            subtitle: 'Semua Kategori 6 Komposisi (PP Pasal 12)',
            min_seconds: 60,
            max_seconds: 90,
            deductions: [
                { tier: 'under_2', label: 'Lebih Pendek Tingkat 2', min_seconds: 40, max_seconds: 49, penalty_points: 10 },
                { tier: 'under_1', label: 'Lebih Pendek Tingkat 1', min_seconds: 50, max_seconds: 59, penalty_points: 5 },
                { tier: 'over_1', label: 'Lebih Lama Tingkat 1', min_seconds: 91, max_seconds: 100, penalty_points: 5 },
                { tier: 'over_2', label: 'Lebih Lama Tingkat 2', min_seconds: 101, max_seconds: 110, penalty_points: 10 },
            ],
            excessive_penalty_points: 15,
        },
        pasangan_beregu_pemula: {
            name: 'Embu Pasangan & Beregu Pemula (6–12 Tahun)',
            subtitle: 'Kategori Usia Dini & Pra Remaja 6 Komposisi (PP Pasal 12)',
            min_seconds: 60,
            max_seconds: 90,
            deductions: [
                { tier: 'under_2', label: 'Lebih Pendek Tingkat 2', min_seconds: 40, max_seconds: 49, penalty_points: 10 },
                { tier: 'under_1', label: 'Lebih Pendek Tingkat 1', min_seconds: 50, max_seconds: 59, penalty_points: 5 },
                { tier: 'over_1', label: 'Lebih Lama Tingkat 1', min_seconds: 91, max_seconds: 100, penalty_points: 5 },
                { tier: 'over_2', label: 'Lebih Lama Tingkat 2', min_seconds: 101, max_seconds: 110, penalty_points: 10 },
            ],
            excessive_penalty_points: 15,
        },
        pasangan_beregu_dewasa: {
            name: 'Embu Pasangan & Beregu Remaja s/d Dewasa (13–35 Tahun)',
            subtitle: 'Kategori 13–17 Tahun & 18–35 Tahun 6 Komposisi (PP Pasal 12)',
            min_seconds: 90,
            max_seconds: 120,
            deductions: [
                { tier: 'under_2', label: 'Lebih Pendek Tingkat 2', min_seconds: 70, max_seconds: 79, penalty_points: 10 },
                { tier: 'under_1', label: 'Lebih Pendek Tingkat 1', min_seconds: 80, max_seconds: 89, penalty_points: 5 },
                { tier: 'over_1', label: 'Lebih Lama Tingkat 1', min_seconds: 121, max_seconds: 130, penalty_points: 5 },
                { tier: 'over_2', label: 'Lebih Lama Tingkat 2', min_seconds: 131, max_seconds: 140, penalty_points: 10 },
            ],
            excessive_penalty_points: 15,
        },
        randori_duration_minutes: 2,
    };

    const defaultPenalties = {
        protest_review_fee: 500000,
        illegal_technique_penalty: 15,
        waza_out_of_grade_penalty: 10,
        bpjs_insurance_fee: 8400,
        max_categories_per_athlete: 3,
        kejurprov_alumni_min_compositions: 6,
        late_registration_penalty: 0,
    };

    const currentRules = event.time_rules || defaultTimeRules;
    const currentPenalties = event.penalties_and_fines || defaultPenalties;

    const form = useForm({
        time_rules: {
            tandoku: {
                name: currentRules.tandoku?.name ?? defaultTimeRules.tandoku.name,
                min_seconds: currentRules.tandoku?.min_seconds ?? 60,
                max_seconds: currentRules.tandoku?.max_seconds ?? 90,
                deductions: currentRules.tandoku?.deductions ?? defaultTimeRules.tandoku.deductions,
                excessive_penalty_points: currentRules.tandoku?.excessive_penalty_points ?? 15,
            },
            pasangan_beregu_pemula: {
                name: currentRules.pasangan_beregu_pemula?.name ?? defaultTimeRules.pasangan_beregu_pemula.name,
                min_seconds: currentRules.pasangan_beregu_pemula?.min_seconds ?? 60,
                max_seconds: currentRules.pasangan_beregu_pemula?.max_seconds ?? 90,
                deductions: currentRules.pasangan_beregu_pemula?.deductions ?? defaultTimeRules.pasangan_beregu_pemula.deductions,
                excessive_penalty_points: currentRules.pasangan_beregu_pemula?.excessive_penalty_points ?? 15,
            },
            pasangan_beregu_dewasa: {
                name: currentRules.pasangan_beregu_dewasa?.name ?? defaultTimeRules.pasangan_beregu_dewasa.name,
                min_seconds: currentRules.pasangan_beregu_dewasa?.min_seconds ?? 90,
                max_seconds: currentRules.pasangan_beregu_dewasa?.max_seconds ?? 120,
                deductions: currentRules.pasangan_beregu_dewasa?.deductions ?? defaultTimeRules.pasangan_beregu_dewasa.deductions,
                excessive_penalty_points: currentRules.pasangan_beregu_dewasa?.excessive_penalty_points ?? 15,
            },
            randori_duration_minutes: currentRules.randori_duration_minutes ?? 2,
        },
        penalties_and_fines: {
            protest_review_fee: currentPenalties.protest_review_fee ?? 500000,
            illegal_technique_penalty: currentPenalties.illegal_technique_penalty ?? 15,
            waza_out_of_grade_penalty: currentPenalties.waza_out_of_grade_penalty ?? 10,
            bpjs_insurance_fee: currentPenalties.bpjs_insurance_fee ?? 8400,
            max_categories_per_athlete: currentPenalties.max_categories_per_athlete ?? 3,
            kejurprov_alumni_min_compositions: currentPenalties.kejurprov_alumni_min_compositions ?? 6,
            late_registration_penalty: currentPenalties.late_registration_penalty ?? 0,
        },
    });

    const resetForm = useForm({ reset_to_default: true });

    // Category view selector
    const [selectedCategoryKey, setSelectedCategoryKey] = useState('tandoku');
    const [viewAllTables, setViewAllTables] = useState(false);

    // Interactive Simulator States
    const [simCategory, setSimCategory] = useState('tandoku');
    const [simMinutes, setSimMinutes] = useState(1);
    const [simSeconds, setSimSeconds] = useState(25);

    const [simAthletes, setSimAthletes] = useState(12);
    const [simProtests, setSimProtests] = useState(0);

    const formatIDR = (val) => 'Rp ' + (Number(val) || 0).toLocaleString('id-ID');
    const formatTime = (secs) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    const formatDurationText = (sec) => {
        const sNum = Number(sec) || 0;
        if (sNum < 60) return `${sNum} detik`;
        const m = Math.floor(sNum / 60);
        const s = sNum % 60;
        if (s === 0) return `${m} menit`;
        return `${m} menit ${s} detik`;
    };

    const formatRangeText = (minSec, maxSec) => {
        return `${formatDurationText(minSec)} - ${formatDurationText(maxSec)}`;
    };

    // Auto-recalculate 4 standard deduction tiers when user updates target min & max
    const handleRecalculateTiers = (catKey) => {
        const cat = form.data.time_rules[catKey];
        const minS = Number(cat.min_seconds) || 60;
        const maxS = Number(cat.max_seconds) || 90;

        const newDeductions = [
            {
                tier: 'under_2',
                label: 'Lebih Pendek Tingkat 2',
                min_seconds: Math.max(0, minS - 20),
                max_seconds: Math.max(0, minS - 11),
                penalty_points: 10,
            },
            {
                tier: 'under_1',
                label: 'Lebih Pendek Tingkat 1',
                min_seconds: Math.max(0, minS - 10),
                max_seconds: Math.max(0, minS - 1),
                penalty_points: 5,
            },
            {
                tier: 'over_1',
                label: 'Lebih Lama Tingkat 1',
                min_seconds: maxS + 1,
                max_seconds: maxS + 10,
                penalty_points: 5,
            },
            {
                tier: 'over_2',
                label: 'Lebih Lama Tingkat 2',
                min_seconds: maxS + 11,
                max_seconds: maxS + 20,
                penalty_points: 10,
            },
        ];

        form.setData('time_rules', {
            ...form.data.time_rules,
            [catKey]: {
                ...cat,
                deductions: newDeductions,
            },
        });
    };

    // Update specific deduction band in form
    const handleDeductionChange = (catKey, index, field, value) => {
        const cat = form.data.time_rules[catKey];
        const currentDeductions = [...(cat.deductions || [])];
        if (currentDeductions[index]) {
            currentDeductions[index] = {
                ...currentDeductions[index],
                [field]: Number(value),
            };
            form.setData('time_rules', {
                ...form.data.time_rules,
                [catKey]: {
                    ...cat,
                    deductions: currentDeductions,
                },
            });
        }
    };

    // Calculate simulation time penalty live
    const simResult = useMemo(() => {
        const dur = (Number(simMinutes) || 0) * 60 + (Number(simSeconds) || 0);
        let ruleTarget = form.data.time_rules.tandoku;
        if (simCategory === 'pasangan_pemula') {
            ruleTarget = form.data.time_rules.pasangan_beregu_pemula;
        } else if (simCategory === 'pasangan_dewasa') {
            ruleTarget = form.data.time_rules.pasangan_beregu_dewasa;
        }

        const tMin = Number(ruleTarget.min_seconds) || 60;
        const tMax = Number(ruleTarget.max_seconds) || 90;
        const deductions = ruleTarget.deductions || [];

        if (dur > 180) {
            return {
                points: 15,
                status: 'disqualified',
                label: 'Diskualifikasi',
                color: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300',
                desc: 'Durasi melebihi batas toleransi 3 menit (180 detik). Dikenakan sanksi diskualifikasi sesuai Pasal 12.',
                activeTier: 'disqualified',
            };
        }

        if (dur >= tMin && dur <= tMax) {
            return {
                points: 0,
                status: 'valid',
                label: 'Sesuai Target (0 Poin)',
                color: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300',
                desc: `Waktu penampilan (${formatTime(dur)}) berada dalam rentang target (${formatDurationText(tMin)} s/d ${formatDurationText(tMax)}). Tanpa pengurangan nilai.`,
                activeTier: 'target',
            };
        }

        // Check configured deduction bands
        for (let i = 0; i < deductions.length; i++) {
            const band = deductions[i];
            const bMin = Number(band.min_seconds);
            const bMax = Number(band.max_seconds);
            if (dur >= bMin && dur <= bMax) {
                const pts = Number(band.penalty_points);
                const isUnder = dur < tMin;
                return {
                    points: pts,
                    status: isUnder ? 'under' : 'over',
                    label: `Pengurangan -${pts} Poin`,
                    color: pts >= 10
                        ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300',
                    desc: `Waktu penampilan (${formatTime(dur)}) ${isUnder ? 'kurang dari' : 'melebihi'} target (${formatDurationText(tMin)} - ${formatDurationText(tMax)}). Dikenakan pengurangan ${pts} poin secara otomatis.`,
                    activeTier: band.tier || `tier_${i}`,
                };
            }
        }

        // Outside all bands (excessive)
        const isUnder = dur < tMin;
        return {
            points: 15,
            status: 'excessive',
            label: 'Pengurangan -15 Poin (Batas Maksimum)',
            color: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300',
            desc: `Waktu penampilan (${formatTime(dur)}) ${isUnder ? 'jauh di bawah' : 'jauh melebihi'} batas toleransi. Dikenakan pengurangan batas maksimum 15 poin.`,
            activeTier: 'excessive',
        };
    }, [simCategory, simMinutes, simSeconds, form.data.time_rules]);

    // Calculate simulation invoice live
    const simInvoice = useMemo(() => {
        const count = Math.max(0, Number(simAthletes) || 0);
        const protests = Math.max(0, Number(simProtests) || 0);

        const feeContingent = Number(event.fee_per_contingent) || 300000;
        const feeAthlete = Number(event.fee_per_athlete) || 250000;
        const feeBpjs = Number(form.data.penalties_and_fines.bpjs_insurance_fee) || 8400;
        const feeProtest = Number(form.data.penalties_and_fines.protest_review_fee) || 500000;

        const athleteTotal = count * feeAthlete;
        const bpjsTotal = count * feeBpjs;
        const protestTotal = protests * feeProtest;

        return {
            feeContingent,
            feeAthlete,
            feeBpjs,
            feeProtest,
            athleteTotal,
            bpjsTotal,
            protestTotal,
            subtotalAthlete: feeAthlete + feeBpjs,
            grandTotal: feeContingent + athleteTotal + bpjsTotal + protestTotal,
        };
    }, [simAthletes, simProtests, event.fee_per_contingent, event.fee_per_athlete, form.data.penalties_and_fines]);

    const handleSubmit = (e) => {
        e.preventDefault();
        form.put(`/admin/master/event/${event.id}/festival-rules`, {
            preserveScroll: true,
        });
    };

    const handleReset = () => {
        if (confirm('Kembalikan semua aturan penilaian waktu dan denda ke nilai standar default PP Piala KONI 2026?')) {
            resetForm.put(`/admin/master/event/${event.id}/festival-rules`, {
                preserveScroll: true,
                onSuccess: () => {
                    form.setData({
                        time_rules: defaultTimeRules,
                        penalties_and_fines: defaultPenalties,
                    });
                },
            });
        }
    };

    // Category metadata configuration
    const categoriesList = [
        {
            key: 'tandoku',
            name: 'Embu Tandoku (Semua Kategori Usia)',
            tag: 'Semua Usia / Komposisi 4, 5, 6',
            icon: 'fa-user-ninja',
            docRef: 'PP Pasal 12 Huruf A',
            defaultLabel: '1 menit - 1 menit 30 detik',
        },
        {
            key: 'pasangan_beregu_pemula',
            name: 'Embu Berpasangan & Beregu 6–12 Tahun',
            tag: 'Usia Dini & Pra Remaja',
            icon: 'fa-user-group',
            docRef: 'PP Pasal 12 Huruf B',
            defaultLabel: '1 menit - 1 menit 30 detik',
        },
        {
            key: 'pasangan_beregu_dewasa',
            name: 'Embu Berpasangan & Beregu 13–17 & 18–35 Tahun',
            tag: 'Remaja & Dewasa',
            icon: 'fa-people-group',
            docRef: 'PP Pasal 12 Huruf C',
            defaultLabel: '1 menit 30 detik - 2 menit',
        },
    ];

    // Helper to render official deduction table for a category
    const renderCategoryTable = (catMeta) => {
        const catKey = catMeta.key;
        const catData = form.data.time_rules[catKey] || defaultTimeRules[catKey];
        const targetMin = Number(catData.min_seconds) || 60;
        const targetMax = Number(catData.max_seconds) || 90;
        const deductions = catData.deductions || [];

        const under2 = deductions.find((d) => d.tier === 'under_2') || deductions[0] || { min_seconds: 40, max_seconds: 49, penalty_points: 10 };
        const under1 = deductions.find((d) => d.tier === 'under_1') || deductions[1] || { min_seconds: 50, max_seconds: 59, penalty_points: 5 };
        const over1 = deductions.find((d) => d.tier === 'over_1') || deductions[2] || { min_seconds: 91, max_seconds: 100, penalty_points: 5 };
        const over2 = deductions.find((d) => d.tier === 'over_2') || deductions[3] || { min_seconds: 101, max_seconds: 110, penalty_points: 10 };

        return (
            <div key={catKey} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                {/* Header Kategori */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
                            <i className={`fa-solid ${catMeta.icon} text-lg`} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h5 className="text-base font-bold text-slate-900 dark:text-white">
                                    {catMeta.name}
                                </h5>
                                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                                    {catMeta.docRef}
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {catMeta.tag} • Jangka Waktu Standar: <strong className="text-slate-700 dark:text-slate-300">{formatRangeText(targetMin, targetMax)}</strong>
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleRecalculateTiers(catKey)}
                        className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        title="Hitung ulang otomatis rentang toleransi -5 dan -10 poin berdasarkan Target Min & Max"
                    >
                        <i className="fa-solid fa-wand-magic-sparkles text-amber-500 text-[11px]" />
                        <span>Hitung Ulang Toleransi Default PP</span>
                    </button>
                </div>

                {/* Target Standar Quick Inputs */}
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-slate-50/70 p-3.5 border border-slate-200/70 dark:bg-slate-950/40 dark:border-slate-800/80">
                    <div>
                        <Input
                            label="Target Waktu Minimal (Detik)"
                            type="number"
                            min="30"
                            max="180"
                            required
                            value={targetMin}
                            onChange={(e) =>
                                form.setData('time_rules', {
                                    ...form.data.time_rules,
                                    [catKey]: {
                                        ...catData,
                                        min_seconds: Number(e.target.value),
                                    },
                                })
                            }
                            helperText={`Format: ${formatDurationText(targetMin)} (Batas awal waktu aman tanpa denda)`}
                        />
                    </div>
                    <div>
                        <Input
                            label="Target Waktu Maksimal (Detik)"
                            type="number"
                            min="30"
                            max="180"
                            required
                            value={targetMax}
                            onChange={(e) =>
                                form.setData('time_rules', {
                                    ...form.data.time_rules,
                                    [catKey]: {
                                        ...catData,
                                        max_seconds: Number(e.target.value),
                                    },
                                })
                            }
                            helperText={`Format: ${formatDurationText(targetMax)} (Batas akhir waktu aman tanpa denda)`}
                        />
                    </div>
                </div>

                {/* TABEL RESMI RINCIAN PEMBAGIAN WAKTU & DENDA (Sesuai PP Piala KONI 2026) */}
                <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 shadow-2xs dark:border-slate-800">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="border-b border-slate-200 bg-slate-100/80 font-bold text-slate-700 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-300">
                                    <th className="py-3 px-4 w-[24%]">Status Durasi Penampilan</th>
                                    <th className="py-3 px-4 w-[28%]">Waktu Komposisi Embu (Resmi)</th>
                                    <th className="py-3 px-4 w-[20%] text-center">Jumlah Poin Dikurangi</th>
                                    <th className="py-3 px-4 w-[28%]">Pengaturan Rentang Kustom (Detik)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                                {/* Row 1: Lebih Pendek Tier 2 */}
                                <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                                    <td className="py-3 px-4">
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-2 w-2 rounded-full bg-rose-500" />
                                            <span className="font-semibold text-rose-700 dark:text-rose-400">
                                                Lebih Pendek (Tingkat 2)
                                            </span>
                                        </div>
                                    </td>
                                    <td className="py-3 px-4 font-mono text-slate-800 dark:text-slate-200">
                                        {formatRangeText(under2.min_seconds, under2.max_seconds)}
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                        <span className="inline-flex items-center rounded-md bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                                            -{under2.penalty_points} Poin
                                        </span>
                                    </td>
                                    <td className="py-3 px-4">
                                        <div className="flex items-center gap-1.5">
                                            <input
                                                type="number"
                                                min="10"
                                                max="180"
                                                value={under2.min_seconds}
                                                onChange={(e) => handleDeductionChange(catKey, 0, 'min_seconds', e.target.value)}
                                                className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                            />
                                            <span className="text-slate-400">-</span>
                                            <input
                                                type="number"
                                                min="10"
                                                max="180"
                                                value={under2.max_seconds}
                                                onChange={(e) => handleDeductionChange(catKey, 0, 'max_seconds', e.target.value)}
                                                className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                            />
                                            <span className="text-slate-400 text-[11px]">detik</span>
                                        </div>
                                    </td>
                                </tr>

                                {/* Row 2: Lebih Pendek Tier 1 */}
                                <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                                    <td className="py-3 px-4">
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-2 w-2 rounded-full bg-amber-500" />
                                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                                                Lebih Pendek (Tingkat 1)
                                            </span>
                                        </div>
                                    </td>
                                    <td className="py-3 px-4 font-mono text-slate-800 dark:text-slate-200">
                                        {formatRangeText(under1.min_seconds, under1.max_seconds)}
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                        <span className="inline-flex items-center rounded-md bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                            -{under1.penalty_points} Poin
                                        </span>
                                    </td>
                                    <td className="py-3 px-4">
                                        <div className="flex items-center gap-1.5">
                                            <input
                                                type="number"
                                                min="10"
                                                max="180"
                                                value={under1.min_seconds}
                                                onChange={(e) => handleDeductionChange(catKey, 1, 'min_seconds', e.target.value)}
                                                className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                            />
                                            <span className="text-slate-400">-</span>
                                            <input
                                                type="number"
                                                min="10"
                                                max="180"
                                                value={under1.max_seconds}
                                                onChange={(e) => handleDeductionChange(catKey, 1, 'max_seconds', e.target.value)}
                                                className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                            />
                                            <span className="text-slate-400 text-[11px]">detik</span>
                                        </div>
                                    </td>
                                </tr>

                                {/* Row 3: TARGET RESMI (HIGHLIGHT EMERALD) */}
                                <tr className="bg-emerald-50/70 border-y-2 border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-800">
                                    <td className="py-3 px-4 font-bold text-emerald-900 dark:text-emerald-200">
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-600 animate-pulse" />
                                            <span>Jangka Waktu yang Ditentukan (Target)</span>
                                        </div>
                                    </td>
                                    <td className="py-3 px-4 font-mono font-bold text-emerald-900 dark:text-emerald-100">
                                        {formatRangeText(targetMin, targetMax)}
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                        <span className="inline-flex items-center rounded-md bg-emerald-600 px-3 py-1 text-xs font-black text-white shadow-2xs">
                                            0 Poin (Aman)
                                        </span>
                                    </td>
                                    <td className="py-3 px-4 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                                        {targetMin}s s/d {targetMax}s (Bebas Denda)
                                    </td>
                                </tr>

                                {/* Row 4: Lebih Lama Tier 1 */}
                                <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                                    <td className="py-3 px-4">
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-2 w-2 rounded-full bg-amber-500" />
                                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                                                Lebih Lama (Tingkat 1)
                                            </span>
                                        </div>
                                    </td>
                                    <td className="py-3 px-4 font-mono text-slate-800 dark:text-slate-200">
                                        {formatRangeText(over1.min_seconds, over1.max_seconds)}
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                        <span className="inline-flex items-center rounded-md bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                            -{over1.penalty_points} Poin
                                        </span>
                                    </td>
                                    <td className="py-3 px-4">
                                        <div className="flex items-center gap-1.5">
                                            <input
                                                type="number"
                                                min="10"
                                                max="180"
                                                value={over1.min_seconds}
                                                onChange={(e) => handleDeductionChange(catKey, 2, 'min_seconds', e.target.value)}
                                                className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                            />
                                            <span className="text-slate-400">-</span>
                                            <input
                                                type="number"
                                                min="10"
                                                max="180"
                                                value={over1.max_seconds}
                                                onChange={(e) => handleDeductionChange(catKey, 2, 'max_seconds', e.target.value)}
                                                className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                            />
                                            <span className="text-slate-400 text-[11px]">detik</span>
                                        </div>
                                    </td>
                                </tr>

                                {/* Row 5: Lebih Lama Tier 2 */}
                                <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                                    <td className="py-3 px-4">
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-2 w-2 rounded-full bg-rose-500" />
                                            <span className="font-semibold text-rose-700 dark:text-rose-400">
                                                Lebih Lama (Tingkat 2)
                                            </span>
                                        </div>
                                    </td>
                                    <td className="py-3 px-4 font-mono text-slate-800 dark:text-slate-200">
                                        {formatRangeText(over2.min_seconds, over2.max_seconds)}
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                        <span className="inline-flex items-center rounded-md bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                                            -{over2.penalty_points} Poin
                                        </span>
                                    </td>
                                    <td className="py-3 px-4">
                                        <div className="flex items-center gap-1.5">
                                            <input
                                                type="number"
                                                min="10"
                                                max="180"
                                                value={over2.min_seconds}
                                                onChange={(e) => handleDeductionChange(catKey, 3, 'min_seconds', e.target.value)}
                                                className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                            />
                                            <span className="text-slate-400">-</span>
                                            <input
                                                type="number"
                                                min="10"
                                                max="180"
                                                value={over2.max_seconds}
                                                onChange={(e) => handleDeductionChange(catKey, 3, 'max_seconds', e.target.value)}
                                                className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                            />
                                            <span className="text-slate-400 text-[11px]">detik</span>
                                        </div>
                                    </td>
                                </tr>

                                {/* Row 6: Batas Ekstrem / Diskualifikasi */}
                                <tr className="bg-slate-50/50 dark:bg-slate-900/50 text-slate-500">
                                    <td className="py-2.5 px-4">
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-2 w-2 rounded-full bg-slate-400" />
                                            <span>Di Luar Batas Toleransi / &gt; 3 Menit</span>
                                        </div>
                                    </td>
                                    <td className="py-2.5 px-4 font-mono text-[11px]">
                                        &lt; {formatDurationText(under2.min_seconds)} atau &gt; {formatDurationText(over2.max_seconds)}
                                    </td>
                                    <td className="py-2.5 px-4 text-center">
                                        <span className="inline-flex items-center rounded-md bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                            -15 Poin / Diskualifikasi
                                        </span>
                                    </td>
                                    <td className="py-2.5 px-4 text-[11px] text-slate-500">
                                        Pasal 12 Ayat 4 (Durasi &gt; 3 menit otomatis diskualifikasi)
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-6">
            {/* Header Banner */}
            <section className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50/40 p-5 md:p-6 shadow-xs dark:border-amber-900/40 dark:from-amber-950/30 dark:via-slate-900 dark:to-amber-950/20">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="rounded-md bg-amber-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                                PP Piala KONI 2026
                            </span>
                            <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                                Pasal 12, 15 & 16
                            </span>
                        </div>
                        <h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                            Pengaturan Kustom Waktu & Biaya/Denda Pertandingan
                        </h3>
                        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            Setiap event memiliki nilai default resmi berdasarkan Peraturan Pelaksana, namun panitia dapat menyesuaikan durasi target waktu, toleransi pengurangan poin, denda protes, serta premi BPJS secara modular.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleReset}
                            disabled={resetForm.processing}
                            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                            <i className="fa-solid fa-rotate-left mr-1.5" />
                            Reset ke Nilai Default PP
                        </button>
                    </div>
                </div>
            </section>

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* 1. Pengaturan Penilaian Waktu (Pasal 12) */}
                <div className="space-y-4">
                    {/* Live System Integration Reassurance Card */}
                    {/* <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50/50 p-4 shadow-xs dark:border-emerald-800/60 dark:from-emerald-950/40 dark:via-slate-900 dark:to-emerald-950/30">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
                            <i className="fa-solid fa-bolt-lightning text-base" />
                        </div>
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                                    Otomatis Terhubung Langsung ke Sistem Pencatatan Waktu & Penilaian Embu
                                </h4>
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/10 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-ping" />
                                    Live Sync Aktif
                                </span>
                            </div>
                            <p className="text-xs leading-relaxed text-emerald-800/90 dark:text-emerald-300/90">
                                Setiap kali Anda mengubah rentang detik atau besaran poin di bawah ini, <strong>sistem pertandingan di meja Panitera, Wasit Juri, dan Layar Monitor Tatami secara otomatis menerapkan rumus kalkulasi tersebut saat pertandingan berlangsung</strong>. Operator pencatat waktu tidak perlu menghitung manual—nilai akhir atlet langsung terpotong akurat sesuai kategori usianya.
                            </p>
                        </div>
                    </div> */}

                    {/* Section Header & View Switcher */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                        <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <i className="fa-solid fa-stopwatch text-amber-500" />
                                1. Rincian Pembagian Waktu & Denda Embu (Pasal 12)
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Format tabel resmi sesuai lampiran Peraturan Pelaksana Shorinji Kempo Festival.
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setViewAllTables(!viewAllTables)}
                                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${viewAllTables
                                        ? 'border-amber-600 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                    }`}
                            >
                                <i className={`fa-solid ${viewAllTables ? 'fa-table-cells' : 'fa-list'} mr-1.5`} />
                                {viewAllTables ? 'Mode Tab Per Kategori' : 'Tampilkan Semua Tabel Sekaligus'}
                            </button>
                        </div>
                    </div>

                    {/* Category Selector Tabs (if not viewing all) */}
                    {!viewAllTables && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {categoriesList.map((cat) => {
                                const isSelected = selectedCategoryKey === cat.key;
                                return (
                                    <button
                                        key={cat.key}
                                        type="button"
                                        onClick={() => setSelectedCategoryKey(cat.key)}
                                        className={`rounded-xl border p-3 text-left transition-all ${isSelected
                                                ? 'border-amber-600 bg-amber-50/70 shadow-xs dark:border-amber-500 dark:bg-amber-950/40'
                                                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                                            }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${isSelected ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                                }`}>
                                                <i className={`fa-solid ${cat.icon} text-xs`} />
                                            </span>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                                                {cat.docRef}
                                            </span>
                                        </div>
                                        <p className="mt-2 text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                                            {cat.name}
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                            Target: {cat.defaultLabel}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Render Category Table(s) */}
                    {viewAllTables ? (
                        <div className="space-y-5">
                            {categoriesList.map((cat) => renderCategoryTable(cat))}
                        </div>
                    ) : (
                        renderCategoryTable(
                            categoriesList.find((c) => c.key === selectedCategoryKey) || categoriesList[0]
                        )
                    )}
                </div>

                {/* 2. Denda & Biaya Administrasi */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
                            <i className="fa-solid fa-file-invoice-dollar text-base" />
                        </div>
                        <div>
                            <h4 className="text-base font-bold text-slate-900 dark:text-white">
                                2. Denda, Sanksi & Biaya Administrasi Resmi (Pasal 7, 12, 15, 16)
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Biaya jaminan protes peninjauan, premi BPJS wajib atlet, serta penalti waza di luar tingkatan.
                            </p>
                        </div>
                    </div>

                    <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        <div className="space-y-1">
                            <Input
                                label="Biaya Peninjauan / Protes Wasit (Pasal 15)"
                                type="number"
                                min="0"
                                step="10000"
                                required
                                value={form.data.penalties_and_fines.protest_review_fee}
                                onChange={(e) =>
                                    form.setData('penalties_and_fines', {
                                        ...form.data.penalties_and_fines,
                                        protest_review_fee: Number(e.target.value),
                                    })
                                }
                                iconLeft={<span className="text-xs font-bold text-gray-400">Rp</span>}
                                helperText="Default PP: Rp 500.000 per permohonan tertulis ke Panitera."
                            />
                            <p className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                {formatIDR(form.data.penalties_and_fines.protest_review_fee)}
                            </p>
                        </div>

                        <div className="space-y-1">
                            <Input
                                label="Iuran Asuransi BPJS Atlet (Pasal 16)"
                                type="number"
                                min="0"
                                step="100"
                                required
                                value={form.data.penalties_and_fines.bpjs_insurance_fee}
                                onChange={(e) =>
                                    form.setData('penalties_and_fines', {
                                        ...form.data.penalties_and_fines,
                                        bpjs_insurance_fee: Number(e.target.value),
                                    })
                                }
                                iconLeft={<span className="text-xs font-bold text-gray-400">Rp</span>}
                                helperText="Default PP: Rp 8.400 per atlet (dibayarkan kontingen)."
                            />
                            <p className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                {formatIDR(form.data.penalties_and_fines.bpjs_insurance_fee)} / atlet
                            </p>
                        </div>

                        <div className="space-y-1">
                            <Input
                                label="Denda Keterlambatan Administrasi / Timbang"
                                type="number"
                                min="0"
                                step="1000"
                                value={form.data.penalties_and_fines.late_registration_penalty}
                                onChange={(e) =>
                                    form.setData('penalties_and_fines', {
                                        ...form.data.penalties_and_fines,
                                        late_registration_penalty: Number(e.target.value),
                                    })
                                }
                                iconLeft={<span className="text-xs font-bold text-gray-400">Rp</span>}
                                helperText="Default: Rp 0 (opsional jika panitia menerapkan denda)."
                            />
                        </div>

                        <div className="space-y-1">
                            <Input
                                label="Sanksi Waza Luar Kurikulum Tandoku (Pasal 12)"
                                type="number"
                                min="0"
                                max="50"
                                required
                                value={form.data.penalties_and_fines.illegal_technique_penalty}
                                onChange={(e) =>
                                    form.setData('penalties_and_fines', {
                                        ...form.data.penalties_and_fines,
                                        illegal_technique_penalty: Number(e.target.value),
                                    })
                                }
                                iconRight={<span className="text-xs font-bold text-gray-400">Poin</span>}
                                helperText="Default PP: -15 poin jika kenshi memainkan teknik di luar daftar."
                            />
                        </div>

                        <div className="space-y-1">
                            <Input
                                label="Sanksi Waza Luar Tingkatan Pasangan (Pasal 12)"
                                type="number"
                                min="0"
                                max="50"
                                required
                                value={form.data.penalties_and_fines.waza_out_of_grade_penalty}
                                onChange={(e) =>
                                    form.setData('penalties_and_fines', {
                                        ...form.data.penalties_and_fines,
                                        waza_out_of_grade_penalty: Number(e.target.value),
                                    })
                                }
                                iconRight={<span className="text-xs font-bold text-gray-400">Poin</span>}
                                helperText="Default PP: -10 poin untuk kenshi remaja & dewasa."
                            />
                        </div>

                        <div className="space-y-1">
                            <Input
                                label="Maksimal Nomor Diikuti per Atlet (Pasal 7)"
                                type="number"
                                min="1"
                                max="10"
                                required
                                value={form.data.penalties_and_fines.max_categories_per_athlete}
                                onChange={(e) =>
                                    form.setData('penalties_and_fines', {
                                        ...form.data.penalties_and_fines,
                                        max_categories_per_athlete: Number(e.target.value),
                                    })
                                }
                                iconRight={<span className="text-xs font-bold text-gray-400">Nomor</span>}
                                helperText="Default PP: Maksimal 3 nomor tanding per kenshi."
                            />
                        </div>
                    </div>

                    <div className="mt-5 flex justify-end">
                        <Button
                            type="submit"
                            loading={form.processing}
                            className="bg-gradient-to-r from-[#c0392b] to-[#96281b] text-white shadow-sm"
                            iconLeft={<i className="fa-solid fa-floppy-disk" />}
                        >
                            Simpan Perubahan Aturan & Denda
                        </Button>
                    </div>
                </div>
            </form>

            {/* 3. Simulator Interaktif (Live Testing & Kalkulator Biaya) */}
            <div className="grid gap-6 lg:grid-cols-2">
                {/* Simulator 1: Uji Penalti Waktu */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                                <i className="fa-solid fa-calculator text-xs" />
                            </span>
                            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                                Simulator Penilaian Durasi Waktu
                            </h4>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500">Live Test</span>
                    </div>

                    <div className="mt-4 space-y-4">
                        <div>
                            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Pilih Kategori Embu yang Diuji
                            </label>
                            <div className="mt-1.5 grid grid-cols-3 gap-2 text-xs">
                                {[
                                    ['tandoku', 'Tandoku (Semua)'],
                                    ['pasangan_pemula', 'Pasangan (6–12 Th)'],
                                    ['pasangan_dewasa', 'Pasangan (13–35 Th)'],
                                ].map(([val, label]) => (
                                    <button
                                        key={val}
                                        type="button"
                                        onClick={() => setSimCategory(val)}
                                        className={`rounded-lg border px-2.5 py-1.5 text-center font-semibold transition ${simCategory === val
                                                ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                            }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <Input
                                label="Menit Tampil"
                                type="number"
                                min="0"
                                max="5"
                                value={simMinutes}
                                onChange={(e) => setSimMinutes(e.target.value)}
                            />
                            <Input
                                label="Detik Tampil"
                                type="number"
                                min="0"
                                max="59"
                                value={simSeconds}
                                onChange={(e) => setSimSeconds(e.target.value)}
                            />
                        </div>

                        {/* Result card */}
                        <motion.div
                            layout
                            className={`rounded-xl border p-4 transition-all ${simResult.color}`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider">
                                    Hasil Evaluasi Durasi
                                </span>
                                <span className="font-mono text-sm font-black">
                                    {formatTime((Number(simMinutes) || 0) * 60 + (Number(simSeconds) || 0))}
                                </span>
                            </div>
                            <p className="mt-2 text-base font-black">
                                {simResult.label}
                            </p>
                            <p className="mt-1 text-xs opacity-90 leading-relaxed">
                                {simResult.desc}
                            </p>
                        </motion.div>
                    </div>
                </div>

                {/* Simulator 2: Kalkulator Invoice & Denda Kontingen */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                                <i className="fa-solid fa-receipt text-xs" />
                            </span>
                            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                                Kalkulator Biaya & Denda Kontingen
                            </h4>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500">Estimasi Tagihan</span>
                    </div>

                    <div className="mt-4 space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <Input
                                label="Jumlah Atlet Kontingen"
                                type="number"
                                min="1"
                                max="100"
                                value={simAthletes}
                                onChange={(e) => setSimAthletes(e.target.value)}
                            />
                            <Input
                                label="Jumlah Protes Diajukan"
                                type="number"
                                min="0"
                                max="10"
                                value={simProtests}
                                onChange={(e) => setSimProtests(e.target.value)}
                            />
                        </div>

                        {/* Detailed breakdown table */}
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-950/40">
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                                <span>Pendaftaran Kontingen (Dojo):</span>
                                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                    {formatIDR(simInvoice.feeContingent)}
                                </span>
                            </div>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                                <span>Pendaftaran Atlet ({simAthletes} orang $\times$ {formatIDR(simInvoice.feeAthlete)}):</span>
                                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                    {formatIDR(simInvoice.athleteTotal)}
                                </span>
                            </div>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                                <span>Iuran Wajib BPJS ({simAthletes} orang $\times$ {formatIDR(simInvoice.feeBpjs)}):</span>
                                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                    {formatIDR(simInvoice.bpjsTotal)}
                                </span>
                            </div>
                            {simProtests > 0 && (
                                <div className="flex justify-between text-amber-700 dark:text-amber-400 font-semibold">
                                    <span>Biaya Protes Wasit ({simProtests} kasus):</span>
                                    <span className="font-mono">
                                        {formatIDR(simInvoice.protestTotal)}
                                    </span>
                                </div>
                            )}
                            <div className="border-t border-slate-200 pt-2.5 flex justify-between font-bold text-slate-900 dark:text-white text-sm">
                                <span>Total Tagihan Kontingen:</span>
                                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                                    {formatIDR(simInvoice.grandTotal)}
                                </span>
                            </div>
                        </div>

                        <p className="text-[11px] text-slate-500 leading-normal">
                            * Total per atlet mandiri: <strong className="text-slate-800 dark:text-slate-200">{formatIDR(simInvoice.subtotalAthlete)}</strong> (Rp 250.000 pendaftaran + Rp 8.400 asuransi BPJS).
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
