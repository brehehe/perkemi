import { useMemo } from 'react';

export default function EmbuJudgeProgressPanel({ judges = [], requiredAspects }) {
    const trimming = useMemo(() => {
        const hasBackendTrimming = judges.some((j) => j.is_trimmed_min || j.is_trimmed_max);
        if (hasBackendTrimming) {
            const minJ = judges.find((j) => j.is_trimmed_min);
            const maxJ = judges.find((j) => j.is_trimmed_max);
            const middleJs = judges.filter((j) => j.is_middle);
            return {
                hasTrimmed: Boolean(minJ && maxJ),
                minJudgeNum: minJ?.judge_number,
                maxJudgeNum: maxJ?.judge_number,
                middleJudgeNumbers: middleJs.map((j) => j.judge_number),
            };
        }

        const nonZero = judges.filter((j) => Number(j.total_score) > 0);
        if (nonZero.length === 5) {
            const sorted = [...nonZero].sort(
                (a, b) => (Number(a.total_score) - Number(b.total_score)) || (Number(a.judge_number) - Number(b.judge_number)),
            );
            return {
                hasTrimmed: true,
                minJudgeNum: sorted[0].judge_number,
                maxJudgeNum: sorted[4].judge_number,
                middleJudgeNumbers: sorted.slice(1, 4).map((j) => j.judge_number),
            };
        }

        return {
            hasTrimmed: false,
            minJudgeNum: null,
            maxJudgeNum: null,
            middleJudgeNumbers: [],
        };
    }, [judges]);

    return (
        <section
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900"
            aria-labelledby="judge-progress-title"
        >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 id="judge-progress-title" className="font-bold text-slate-950 dark:text-slate-100">
                        Progres Penilaian {judges.length} Wasit
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        Nilai berubah otomatis saat Wasit menekan pilihan 7, 8, 9, atau 10.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    {trimming.hasTrimmed && (
                        <span className="rounded-md border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
                            Min &amp; Max Dicoret
                        </span>
                    )}
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                            <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-emerald-400 opacity-50" />
                            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                        </span>
                        Sinkronisasi live
                    </span>
                </div>
            </div>

            <div className={`mt-4 grid gap-3 sm:grid-cols-2 ${judges.length <= 3 ? 'lg:grid-cols-3' : 'xl:grid-cols-5'}`}>
                {judges.map((judge) => {
                    const isSubmitted = judge.status === 'submitted';
                    const isComplete = judge.completed_items >= requiredAspects;
                    const isMinTrimmed = trimming.hasTrimmed && trimming.minJudgeNum === judge.judge_number;
                    const isMaxTrimmed = trimming.hasTrimmed && trimming.maxJudgeNum === judge.judge_number;
                    const isMiddle = trimming.hasTrimmed && trimming.middleJudgeNumbers.includes(judge.judge_number);

                    const cardBorder = isMaxTrimmed || isMinTrimmed
                        ? 'border-rose-300 bg-rose-50/50 dark:border-rose-800 dark:bg-rose-950/30'
                        : isMiddle
                            ? 'border-emerald-300 bg-emerald-50/50 shadow-xs dark:border-emerald-800 dark:bg-emerald-950/30'
                            : isSubmitted
                                ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30'
                                : isComplete
                                    ? 'border-amber-200 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30'
                                    : 'border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/60';

                    return (
                        <article key={judge.judge_number} className={`rounded-2xl border p-4 ${cardBorder}`}>
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                                        Juri {judge.judge_number}
                                    </p>
                                    <p className="mt-1 text-xs font-bold text-slate-950 dark:text-slate-100">{judge.role}</p>
                                </div>
                                <span
                                    className={`rounded-full px-2 py-1 text-[9px] font-black uppercase ${
                                        judge.is_active
                                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                                            : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                                    }`}
                                >
                                    {judge.is_active ? 'Aktif' : 'Belum scan'}
                                </span>
                            </div>

                            <p className="mt-3 min-h-10 text-xs font-semibold leading-5 text-slate-700 dark:text-slate-200">
                                {judge.referee_name}
                            </p>
                            <p className={`mt-1 text-[10px] font-bold ${judge.is_signed ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'}`}>
                                <i className={`fa-solid ${judge.is_signed ? 'fa-signature' : 'fa-pen-nib'} mr-1.5`} aria-hidden="true" />
                                {judge.is_signed ? 'Tanda tangan tercatat' : 'Belum tanda tangan'}
                            </p>

                            <div className="mt-3 flex items-end justify-between border-t border-slate-200/80 pt-3 dark:border-slate-700">
                                <div>
                                    <p className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">Aspek</p>
                                    <p className="mt-0.5 text-sm font-black text-slate-950 tabular-nums dark:text-slate-100">
                                        {Math.min(judge.completed_items, requiredAspects)}/{requiredAspects}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">Nilai mentah</p>
                                    <p
                                        className={`mt-0.5 font-mono text-xl font-black tabular-nums ${
                                            isMaxTrimmed || isMinTrimmed
                                                ? 'line-through text-rose-600 opacity-75 dark:text-rose-400'
                                                : isMiddle
                                                    ? 'font-extrabold text-emerald-700 dark:text-emerald-300'
                                                    : 'text-[#c0392b] dark:text-rose-400'
                                        }`}
                                    >
                                        {Number(judge.total_score).toFixed(0)}
                                    </p>
                                    {(isMaxTrimmed || isMinTrimmed || isMiddle) && (
                                        <span
                                            className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                                isMaxTrimmed || isMinTrimmed
                                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200'
                                                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                                            }`}
                                        >
                                            {isMaxTrimmed ? 'Dicoret (Tertinggi)' : isMinTrimmed ? 'Dicoret (Terendah)' : 'Dihitung (Tengah)'}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="mt-3 grid grid-cols-2 gap-1 border-t border-slate-200/80 pt-2 text-center text-[10px] dark:border-slate-700">
                                <div>
                                    <span className="block text-slate-500 dark:text-slate-400">Teknik</span>
                                    <span className="font-bold text-slate-950 tabular-nums dark:text-slate-100">
                                        {judge.technique_subtotal !== undefined && judge.technique_subtotal !== null
                                            ? Number(judge.technique_subtotal).toFixed(1)
                                            : '—'}
                                    </span>
                                </div>
                                <div>
                                    <span className="block text-slate-500 dark:text-slate-400">Ekspresi</span>
                                    <span className="font-bold text-slate-950 tabular-nums dark:text-slate-100">
                                        {judge.expression_subtotal !== undefined && judge.expression_subtotal !== null
                                            ? Number(judge.expression_subtotal).toFixed(1)
                                            : '—'}
                                    </span>
                                </div>
                            </div>
                            <p className="mt-2 text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                                {isSubmitted ? 'Sudah dikirim' : isComplete ? 'Draft lengkap' : 'Sedang menilai'}
                                {judge.updated_at ? ` · ${judge.updated_at}` : ''}
                            </p>
                        </article>
                    );
                })}
            </div>
        </section>
    );
}
