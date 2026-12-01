import React from 'react';

export default function WeighInStats({ stats = {} }) {
    const progressPercent = stats.total > 0 ? Math.round((stats.weighed / stats.total) * 100) : 0;
    const failedTotal = stats.failed_total !== undefined
        ? stats.failed_total
        : ((stats.overweight || 0) + (stats.underweight || 0) + (stats.disqualified || 0));

    return (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan timbang badan">
            <article className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Kenshi Randori</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300">
                        <i className="fa-solid fa-users text-xs" aria-hidden="true" />
                    </div>
                </div>
                <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{stats.total || 0}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">Total peserta kelas tarung</p>
            </article>

            <article className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sudah Ditimbang</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300">
                        <i className="fa-solid fa-clipboard-check text-xs" aria-hidden="true" />
                    </div>
                </div>
                <p className="mt-2 text-2xl font-black text-amber-600 dark:text-amber-400">{stats.weighed || 0}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                    Progres: {progressPercent}%
                </p>
            </article>

            <article className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sah / Memenuhi Kelas</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <i className="fa-solid fa-circle-check text-xs" aria-hidden="true" />
                    </div>
                </div>
                <p className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">{stats.passed || 0}</p>
                <p className="mt-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Lolos batas kelas</p>
            </article>

            <article className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Gagal Timbang</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
                        <i className="fa-solid fa-triangle-exclamation text-xs" aria-hidden="true" />
                    </div>
                </div>
                <p className="mt-2 text-2xl font-black text-rose-600 dark:text-rose-400">
                    {failedTotal}
                </p>
                <p className="mt-0.5 text-[10px] text-rose-600 dark:text-rose-400 font-medium">
                    {stats.overweight || 0} lebih · {stats.underweight || 0} kurang · {stats.disqualified || 0} diskualifikasi
                </p>
            </article>
        </section>
    );
}
