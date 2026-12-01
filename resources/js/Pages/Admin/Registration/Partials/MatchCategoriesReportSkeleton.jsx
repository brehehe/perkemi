import React from 'react';
import { Skeleton } from '@/Components/UI';

export function MatchCategoriesReportStatsSkeleton() {
    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden animate-in fade-in duration-150" aria-busy="true">
            {[1, 2, 3, 4].map((i) => (
                <div key={i} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-2.5">
                    <div className="flex items-center justify-between">
                        <Skeleton className="h-3 w-28 rounded" />
                        <Skeleton className="h-7 w-7 rounded-xl" />
                    </div>
                    <Skeleton className="h-7 w-20 rounded-lg" />
                    <Skeleton className="h-3 w-36 rounded" />
                </div>
            ))}
        </div>
    );
}

export default function MatchCategoriesReportSkeleton() {
    return (
        <div className="space-y-6 pb-12 animate-in fade-in duration-150" aria-busy="true" aria-label="Memuat laporan nomor pertandingan">
            {/* Header Skeleton */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <Skeleton className="h-5 w-32 rounded-full" />
                        <Skeleton className="h-4 w-28 rounded-full" />
                    </div>
                    <Skeleton className="h-8 w-80 sm:w-96 rounded-xl" />
                    <Skeleton className="h-4 w-full sm:w-[480px] rounded" />
                </div>
                <div className="flex items-center gap-2">
                    <Skeleton className="h-8 w-28 rounded-full" />
                    <Skeleton className="h-8 w-28 rounded-full" />
                    <Skeleton className="h-8 w-36 rounded-full" />
                </div>
            </div>

            {/* 4 Stats Cards Skeleton */}
            <MatchCategoriesReportStatsSkeleton />

            {/* Filters Skeleton */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
                <div className="flex items-center gap-2">
                    <Skeleton className="h-7 w-36 rounded-full" />
                    <Skeleton className="h-7 w-32 rounded-full" />
                    <Skeleton className="h-7 w-32 rounded-full" />
                </div>
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Skeleton className="h-9 w-full lg:w-96 rounded-xl" />
                    <div className="flex items-center gap-2">
                        <Skeleton className="h-8 w-36 rounded-full" />
                        <Skeleton className="h-8 w-40 rounded-xl" />
                        <Skeleton className="h-8 w-28 rounded-xl" />
                    </div>
                </div>
            </div>

            {/* Category Cards Skeleton */}
            <div className="space-y-4">
                {[1, 2, 3].map((card) => (
                    <div key={card} className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xs overflow-hidden">
                        <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <Skeleton className="w-8 h-8 rounded-xl" />
                                <div className="space-y-1.5">
                                    <Skeleton className="h-4 w-64 rounded" />
                                    <Skeleton className="h-3 w-40 rounded" />
                                </div>
                            </div>
                            <Skeleton className="h-6 w-24 rounded-full" />
                        </div>
                        <div className="p-4 space-y-3">
                            <Skeleton className="h-16 w-full rounded-xl" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
