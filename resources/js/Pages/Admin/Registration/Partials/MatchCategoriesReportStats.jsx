import React from 'react';

export default function MatchCategoriesReportStats({ stats = {} }) {
    const hasEmbuTeams = (stats.total_embu_teams || 0) > 0;
    const hasMissingTech = (stats.embu_teams_without_techniques || 0) > 0;

    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 print:gap-2">
            {/* Total Nomor */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 print:border-gray-300 print:p-2.5">
                <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 print:text-[9px]">
                        Nomor Pertandingan
                    </p>
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 print:hidden">
                        <i className="fa-solid fa-trophy text-xs"></i>
                    </span>
                </div>
                <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white print:text-lg">
                    {stats.total_categories || 0}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 print:text-[10px]">
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">{stats.total_embu_categories || 0} Embu</span>
                    {' · '}
                    <span className="font-semibold text-amber-600 dark:text-amber-400">{stats.total_randori_categories || 0} Randori</span>
                </p>
            </div>

            {/* Total Atlet & Tim */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 print:border-gray-300 print:p-2.5">
                <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 print:text-[9px]">
                        Kepesertaan
                    </p>
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 print:hidden">
                        <i className="fa-solid fa-users text-xs"></i>
                    </span>
                </div>
                <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white print:text-lg">
                    {stats.total_athletes || 0}{' '}
                    <span className="text-xs font-normal text-slate-400">Entri atlet</span>
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 print:text-[10px]">
                    {stats.total_embu_teams || 0} Tim Embu · {stats.total_randori_athletes || 0} entri Randori
                </p>
            </div>

            {/* Kontingen Berpartisipasi */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 print:border-gray-300 print:p-2.5">
                <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 print:text-[9px]">
                        Kontingen
                    </p>
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 print:hidden">
                        <i className="fa-solid fa-flag text-xs"></i>
                    </span>
                </div>
                <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white print:text-lg">
                    {stats.total_contingents || 0}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 print:text-[10px]">
                    Kontingen dengan peserta
                </p>
            </div>

            {/* Status Teknik Embu */}
            <div className={`rounded-2xl border p-4 shadow-2xs print:border-gray-300 print:p-2.5 ${
                hasMissingTech
                    ? 'border-amber-200 bg-amber-50/60 dark:border-amber-900/40 dark:bg-amber-950/20'
                    : 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/40 dark:bg-emerald-950/20'
            }`}>
                <div className="flex items-center justify-between">
                    <p className={`text-[11px] font-bold uppercase tracking-wider print:text-[9px] ${
                        hasMissingTech ? 'text-amber-800 dark:text-amber-300' : 'text-emerald-800 dark:text-emerald-300'
                    }`}>
                        Teknik Embu
                    </p>
                    <span className={`flex h-7 w-7 items-center justify-center rounded-xl print:hidden ${
                        hasMissingTech
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                    }`}>
                        <i className={`fa-solid ${hasMissingTech ? 'fa-triangle-exclamation' : 'fa-check'} text-xs`}></i>
                    </span>
                </div>
                <p className={`mt-2 text-2xl font-black print:text-lg ${
                    hasMissingTech ? 'text-amber-900 dark:text-amber-200' : 'text-emerald-900 dark:text-emerald-200'
                }`}>
                    {hasEmbuTeams ? `${stats.embu_completion_percent ?? 0}%` : '—'}
                    {hasEmbuTeams && <span className="ml-1 text-xs font-normal">Terisi</span>}
                </p>
                <p className={`mt-1 text-xs font-semibold print:text-[10px] ${
                    hasMissingTech ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'
                }`}>
                    {!hasEmbuTeams ? 'Belum ada tim Embu' : (
                        hasMissingTech
                            ? `${stats.embu_teams_without_techniques} tim belum mengisi`
                            : `Seluruh ${stats.total_embu_teams} tim sudah mengisi`
                    )}
                </p>
            </div>
        </div>
    );
}
