import React from 'react';
import { Skeleton } from '@/Components/UI';

/**
 * Structure-matched Skeleton loader for the Weigh-In (Timbang Badan) station.
 * Strictly adheres to standarplan.md Section 22 (Skeleton-First Loading Architecture).
 */
export default function WeighInSkeleton() {
    return (
        <div className="space-y-6 pb-12 animate-in fade-in duration-150" aria-busy="true" aria-label="Memuat data penimbangan badan">
            {/* 1. Header Skeleton */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2.5 max-w-xl">
                    <div className="flex items-center gap-2">
                        <Skeleton className="h-5 w-44 rounded-full" />
                        <Skeleton className="h-4 w-32 rounded-full" />
                    </div>
                    <Skeleton className="h-8 w-72 sm:w-96 rounded-xl" />
                    <Skeleton className="h-4 w-full sm:w-[520px] rounded-md" />
                </div>
                <div className="flex items-center gap-2">
                    <Skeleton className="h-9 w-32 rounded-full" />
                    <Skeleton className="h-9 w-28 rounded-full" />
                    <Skeleton className="h-9 w-10 rounded-full" />
                </div>
            </div>

            {/* 2. 4 Stat Cards Skeleton */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs space-y-3">
                        <div className="flex items-center justify-between">
                            <Skeleton className="h-3 w-28 rounded" />
                            <Skeleton className="w-8 h-8 rounded-xl" />
                        </div>
                        <Skeleton className="h-7 w-16 rounded-lg" />
                        <Skeleton className="h-2.5 w-32 rounded" />
                    </div>
                ))}
            </div>

            {/* 3. Operations & Filter Card Skeleton */}
            <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-2">
                    <Skeleton className="h-3 w-36 rounded" />
                    <Skeleton className="h-6 w-64 rounded-lg" />
                    <Skeleton className="h-4 w-96 rounded" />
                </div>
                <div className="p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <Skeleton className="h-10 w-full lg:max-w-md rounded-xl" />
                        <Skeleton className="h-10 w-full lg:max-w-sm rounded-xl" />
                    </div>
                    <div className="flex items-center gap-2">
                        <Skeleton className="h-6 w-20 rounded-full" />
                        <Skeleton className="h-6 w-24 rounded-full" />
                        <Skeleton className="h-6 w-24 rounded-full" />
                        <Skeleton className="h-6 w-28 rounded-full" />
                    </div>
                </div>

                {/* Table Rows Skeleton */}
                <div className="p-4 space-y-3 border-t border-slate-100 dark:border-slate-800">
                    {[1, 2, 3, 4, 5].map((row) => (
                        <div key={row} className="flex items-center gap-4 py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
                            <Skeleton className="h-4 w-6 rounded" />
                            <div className="space-y-1 w-44">
                                <Skeleton className="h-4 w-32 rounded" />
                                <Skeleton className="h-3 w-24 rounded" />
                            </div>
                            <Skeleton className="h-4 w-28 rounded" />
                            <Skeleton className="h-5 w-24 rounded-full" />
                            <Skeleton className="h-8 w-28 rounded-xl" />
                            <Skeleton className="h-5 w-20 rounded-full" />
                            <Skeleton className="h-8 flex-1 rounded-xl" />
                            <Skeleton className="h-7 w-16 rounded-full shrink-0" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
