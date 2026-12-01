import React from 'react';
import Badge from '@/Components/UI/Elements/Badge';

export default function MatchGroupsToolbar({
    shownCategoryCount = 0,
    usedCategoryCount = 0,
    embuCount = 0,
    randoriCount = 0,
    type = 'all',
    onTypeChange,
    viewMode = 'focus',
    onViewModeChange,
}) {
    return (
        <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 sm:p-5 shadow-2xs">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        <i className="fa-solid fa-trophy text-sm" />
                    </span>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                                Nomor Pertandingan Kontingen
                            </h2>
                            <Badge variant="gray" size="sm">
                                {shownCategoryCount} Nomor
                            </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Kategori pertandingan yang diikuti oleh kontingen terpilih
                        </p>
                    </div>
                </div>

                {/* Unified Controls: Type Filter Tabs & View Mode Switcher */}
                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Category Type Filter Tabs */}
                    <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 text-xs font-semibold">
                        {[
                            ['all', `Semua (${usedCategoryCount})`],
                            ['embu', `Embu (${embuCount})`],
                            ['randori', `Randori (${randoriCount})`],
                        ].map(([value, label]) => (
                            <button
                                key={value}
                                type="button"
                                onClick={() => onTypeChange(value)}
                                className={`rounded-lg px-3 py-1.5 transition-all cursor-pointer ${
                                    type === value
                                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-2xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" />

                    {/* View Mode Switcher */}
                    <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 text-xs font-semibold">
                        <button
                            type="button"
                            onClick={() => onViewModeChange('focus')}
                            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-all cursor-pointer ${
                                viewMode === 'focus'
                                    ? 'bg-[#c2272d] text-white font-bold shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <i className="fa-solid fa-bullseye text-[10px]" />
                            Mode Fokus
                        </button>
                        <button
                            type="button"
                            onClick={() => onViewModeChange('accordion')}
                            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-all cursor-pointer ${
                                viewMode === 'accordion'
                                    ? 'bg-[#c2272d] text-white font-bold shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <i className="fa-solid fa-bars-staggered text-[10px]" />
                            Mode Akordeon
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
