import React from 'react';
import { Link } from '@inertiajs/react';

export default function DashboardDecisionPanel({ focus, operations = {}, isEventMode, eventVisitOptions }) {
    if (!focus) return null;

    const isReady = focus.tone === 'ready';
    const borderClass = isReady ? 'border-emerald-300 dark:border-emerald-800' : 'border-amber-300 dark:border-amber-800';
    const labelClass = isReady ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300';

    return (
        <section className={`mb-4 overflow-hidden rounded-2xl border bg-white shadow-sm dark:bg-slate-900 ${borderClass}`} aria-labelledby="dashboard-priority-title">
            <div className="grid lg:grid-cols-[minmax(0,1fr)_auto]">
                <div className="p-5 sm:p-6">
                    <p className={`text-xs font-black uppercase tracking-[0.16em] ${labelClass}`}>
                        {isReady ? 'Kondisi utama' : 'Prioritas berikutnya'}
                    </p>
                    <h2 id="dashboard-priority-title" className="mt-2 text-xl font-black tracking-tight text-slate-950 dark:text-white sm:text-2xl">
                        {focus.title}
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">{focus.description}</p>
                </div>
                <div className="flex items-center border-t border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/40 lg:border-l lg:border-t-0 lg:px-6">
                    <Link
                        href={focus.action_url}
                        {...(focus.action_url?.startsWith('/admin/dashboard?') ? eventVisitOptions : {})}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#b42318] px-5 text-sm font-black text-white shadow-sm hover:bg-[#941b13] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b42318] focus-visible:ring-offset-2 lg:w-auto"
                    >
                        {focus.action_label}
                        <i className="fa-solid fa-arrow-right text-xs" aria-hidden="true" />
                    </Link>
                </div>
            </div>

            {isEventMode && (
                <dl className="grid border-t border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/30 sm:grid-cols-3">
                    <DecisionMetric label="Kategori tanpa bagan" value={operations.drawing?.ungenerated_categories || 0} />
                    <DecisionMetric label="Partai tanpa jadwal" value={operations.schedule?.unscheduled_matches || 0} />
                    <DecisionMetric label="Lapangan / sesi" value={`${operations.schedule?.courts_count || 0} / ${operations.schedule?.sessions_count || 0}`} />
                </dl>
            )}
        </section>
    );
}

function DecisionMetric({ label, value }) {
    return (
        <div className="flex items-center justify-between gap-4 border-slate-200 px-5 py-3 dark:border-slate-800 sm:block sm:border-r sm:last:border-r-0">
            <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="mt-0.5 text-sm font-black tabular-nums text-slate-900 dark:text-white">{value}</dd>
        </div>
    );
}
