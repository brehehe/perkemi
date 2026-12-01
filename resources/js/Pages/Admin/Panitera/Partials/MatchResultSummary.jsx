import Badge from '@/Components/UI/Elements/Badge';

export default function MatchResultSummary({ match }) {
    if (!match.result) {
        return (
            <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                Hasil pertandingan belum diinput.
            </p>
        );
    }

    if (match.category_type === 'embu') {
        const usesTrimmedScore = match.result.judge_scores.length === 5;
        const embuParams = match.result.embu_parameters || {};

        return (
            <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                    <Badge variant={match.result.status === 'verified' ? 'green' : 'yellow'}>
                        {match.result.status === 'verified'
                            ? 'Terverifikasi'
                            : match.result.status === 'ready_for_verification'
                                ? 'Siap diverifikasi'
                                : 'Draft Wasit'}
                    </Badge>
                    {match.result.is_disqualified && <Badge variant="red">Diskualifikasi</Badge>}
                    <span className="text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
                        {usesTrimmedScore ? 'Skor tengah' : 'Jumlah nilai'}: {Number(match.result.middle_score).toFixed(2)}
                    </span>
                </div>

                {/* Skor per Juri (ringkas & rata) */}
                <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
                    {match.result.judge_scores.map((score, index) => {
                        const jNum = match.result.judge_numbers?.[index] || index + 1;
                        const isMin = embuParams?.trimmed_min_judge === jNum;
                        const isMax = embuParams?.trimmed_max_judge === jNum;
                        const isMiddle = embuParams?.middle_judge_numbers?.includes(jNum);

                        const toneClass = isMax || isMin
                            ? 'border-rose-200 bg-rose-50/70 text-rose-800 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200'
                            : isMiddle
                                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
                                : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200';

                        const statusLabel = isMax
                            ? 'Dicoret · Tertinggi'
                            : isMin
                                ? 'Dicoret · Terendah'
                                : isMiddle
                                    ? (usesTrimmedScore ? 'Wasit tengah' : 'Dihitung')
                                    : 'Tercatat';

                        return (
                            <div key={jNum} className={`rounded-xl border px-3 py-2.5 ${toneClass}`}>
                                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                                    <span>Juri {jNum}</span>
                                    <span className={`font-mono text-sm font-black tabular-nums ${isMax || isMin ? 'line-through opacity-80' : ''}`}>
                                        {Number(score).toFixed(2)}
                                    </span>
                                </div>
                                <p className="mt-1 text-[10px] font-medium opacity-85">{statusLabel}</p>
                            </div>
                        );
                    })}
                </div>

                {match.result.is_disqualified && (
                    <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                        <i className="fa-solid fa-ban mr-2" aria-hidden="true" />
                        {match.result.disqualification_reason}
                    </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                        <p className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">Durasi</p>
                        <p className="mt-1 text-lg font-black text-slate-950 tabular-nums dark:text-slate-100">{match.result.duration_seconds ?? 0} detik</p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
                        <p className="text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300">Denda waktu</p>
                        <p className="mt-1 text-lg font-black text-amber-900 tabular-nums dark:text-amber-200">-{Number(match.result.time_penalty).toFixed(2)}</p>
                    </div>
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-800 dark:bg-rose-950/30">
                        <p className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">Denda pelanggaran</p>
                        <p className="mt-1 text-lg font-black text-rose-800 tabular-nums dark:text-rose-200">-{Number(match.result.violation_penalty || 0).toFixed(2)}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-800 dark:bg-emerald-950/30">
                        <p className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">Nilai Akhir</p>
                        <p className="mt-1 text-lg font-black text-emerald-900 tabular-nums dark:text-emerald-200">{Number(match.result.final_score).toFixed(2)}</p>
                    </div>
                </div>

                {/* 5 Parameter PB PERKEMI */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                    <div className="flex flex-col gap-2 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
                        <div>
                            <h4 className="text-xs font-bold text-slate-950 sm:text-sm dark:text-slate-100">
                                5 Parameter Penilaian &amp; Pemutus Nilai Seri (Regulasi PB PERKEMI)
                            </h4>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                Urutan prioritas penentuan peringkat jika terjadi kesamaan nilai antar kontingen.
                            </p>
                        </div>
                        <span className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                            {usesTrimmedScore ? '3 Wasit Tengah' : 'Nilai yang dijumlahkan'}
                            {embuParams.middle_judges_label && <> · <strong>{embuParams.middle_judges_label}</strong></>}
                        </span>
                    </div>

                    <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5">
                        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">1. Nilai Akhir</p>
                            <p className="mt-1.5 font-mono text-xl font-black text-amber-700 tabular-nums dark:text-amber-300">
                                {match.result.final_score !== undefined && match.result.final_score !== null
                                    ? Number(match.result.final_score).toFixed(2)
                                    : '—'}
                            </p>
                            <p className="mt-1 text-[10.5px] text-slate-600 dark:text-slate-400">
                                {usesTrimmedScore
                                    ? `Coret tertinggi (J${embuParams.trimmed_max_judge ?? '—'}) & terendah (J${embuParams.trimmed_min_judge ?? '—'}).`
                                    : 'Jumlah nilai lengkap setelah denda.'}
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                2. {usesTrimmedScore ? 'Teknik 3 Wasit Tengah' : 'Jumlah Teknik'}
                            </p>
                            <p className="mt-1.5 font-mono text-xl font-black text-emerald-700 tabular-nums dark:text-emerald-300">
                                {embuParams.param2_technique !== undefined && embuParams.param2_technique !== null
                                    ? Number(embuParams.param2_technique).toFixed(2)
                                    : '—'}
                            </p>
                            <p className="mt-1 text-[10.5px] text-slate-600 dark:text-slate-400">
                                {embuParams.middle_judges_label ? `Fokus teknik ${embuParams.middle_judges_label}` : 'Nilai teknik yang diperhitungkan'}
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">3. Total Wasit Utama</p>
                            <p className="mt-1.5 font-mono text-xl font-black text-blue-700 tabular-nums dark:text-blue-300">
                                {embuParams.param3_chief_total !== undefined && embuParams.param3_chief_total !== null
                                    ? Number(embuParams.param3_chief_total).toFixed(2)
                                    : '—'}
                            </p>
                            <p className="mt-1 text-[10.5px] text-slate-600 dark:text-slate-400">
                                Nilai keseluruhan W1 (meski dicoret di P1)
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">4. Teknik Wasit Utama</p>
                            <p className="mt-1.5 font-mono text-xl font-black text-indigo-700 tabular-nums dark:text-indigo-300">
                                {embuParams.param4_chief_technique !== undefined && embuParams.param4_chief_technique !== null
                                    ? Number(embuParams.param4_chief_technique).toFixed(2)
                                    : '—'}
                            </p>
                            <p className="mt-1 text-[10.5px] text-slate-600 dark:text-slate-400">
                                Khusus penguasaan teknik Wasit Utama
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">5. Keputusan W1</p>
                            <p className="mt-1.5 font-mono text-sm font-black text-amber-800 dark:text-amber-300">
                                Manual / Request
                            </p>
                            <p className="mt-1 text-[10.5px] text-slate-600 dark:text-slate-400">
                                Panitera request ke Wasit Utama jika P1–P4 seri
                            </p>
                        </div>
                    </div>
                </div>

                {match.result.penalty_summaries?.length > 0 && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 dark:border-rose-800 dark:bg-rose-950/30">
                        <p className="text-[10px] font-black uppercase tracking-wider text-rose-700 dark:text-rose-300">
                            Pelanggaran dicatat oleh {match.result.penalty_recorded_by || 'Wasit Utama'}
                        </p>
                        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                            {match.result.penalty_summaries.map((penalty) => (
                                <li key={penalty.key} className="flex items-center justify-between gap-3 rounded-lg border border-rose-100 bg-white px-3 py-2 text-xs dark:border-rose-900 dark:bg-slate-900">
                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                        No. {penalty.number} · {penalty.label}{penalty.quantity > 1 ? ` × ${penalty.quantity}` : ''}
                                    </span>
                                    <span className="shrink-0 font-black text-rose-700 tabular-nums dark:text-rose-300">-{penalty.points}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <Badge variant={match.result.is_locked ? 'gray' : 'green'}>
                    {match.result.is_locked ? 'Nilai terkunci' : 'Tersimpan · Belum dikunci'}
                </Badge>
                {match.result.is_locked && match.result.locked_at && (
                    <span className="text-xs text-slate-600 dark:text-slate-300">Dikunci {match.result.locked_at}</span>
                )}
            </div>
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                <div className={`min-w-0 p-3 sm:p-4 ${match.result.winner_corner === 'aka' ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-rose-50 dark:bg-rose-950/40'}`}>
                    <p className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">AKA · Merah</p>
                    <p className="mt-2 text-3xl font-black text-slate-950 tabular-nums dark:text-slate-100">{match.result.aka_total}</p>
                </div>
                <div className="flex items-center border-x border-slate-200 bg-white px-2 text-[10px] font-black text-slate-500 sm:px-4 sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">VS</div>
                <div className={`min-w-0 p-3 text-right sm:p-4 ${match.result.winner_corner === 'shiro' ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-slate-50 dark:bg-slate-800'}`}>
                    <p className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300">SHIRO · Putih</p>
                    <p className="mt-2 text-3xl font-black text-slate-950 tabular-nums dark:text-slate-100">{match.result.shiro_total}</p>
                </div>
            </div>
        </div>
    );
}
