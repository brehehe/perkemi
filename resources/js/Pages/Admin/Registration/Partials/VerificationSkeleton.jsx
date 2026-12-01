import React from 'react';
import { Skeleton } from '@/Components/UI';

/**
 * Structure-matched Skeleton loader for the Athlete Verification view.
 * Strictly adheres to standarplan.md Section 22 (Skeleton-First Loading Architecture).
 */
export default function VerificationSkeleton() {
    return (
        <div className="space-y-6 pb-12 animate-in fade-in duration-150" aria-busy="true" aria-label="Memuat verifikasi atlet">
            {/* 1. Header Skeleton */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2.5 max-w-xl">
                    <div className="flex items-center gap-2">
                        <Skeleton className="h-5 w-40 rounded-full" />
                        <Skeleton className="h-4 w-28 rounded-full" />
                    </div>
                    <Skeleton className="h-8 w-64 sm:w-80 rounded-xl" />
                    <Skeleton className="h-4 w-full sm:w-[460px] rounded-md" />
                </div>
                <Skeleton className="h-9 w-32 rounded-full" />
            </div>

            {/* 2. 4 Stat Cards Skeleton */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs space-y-3">
                        <div className="flex items-center justify-between">
                            <Skeleton className="h-3 w-24 rounded" />
                            <Skeleton className="w-8 h-8 rounded-xl" />
                        </div>
                        <Skeleton className="h-7 w-16 rounded-lg" />
                        <Skeleton className="h-2.5 w-28 rounded" />
                    </div>
                ))}
            </div>

            {/* 3. Toolbar Skeleton */}
            <div className="grid gap-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_13rem_minmax(16rem,1fr)] xl:items-end">
                <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-28 rounded" />
                    <Skeleton className="h-9 w-full rounded-xl" />
                </div>
                <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-28 rounded" />
                    <Skeleton className="h-9 w-full rounded-xl" />
                </div>
                <div className="flex items-end gap-2">
                    <Skeleton className="h-9 flex-1 rounded-xl" />
                    <Skeleton className="h-9 w-16 rounded-full" />
                </div>
            </div>

            {/* 4. Table Skeleton */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden p-4 space-y-3">
                {[1, 2, 3, 4, 5, 6].map((row) => (
                    <div key={row} className="flex items-center gap-4 py-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
                        <div className="flex items-center gap-2.5 w-44">
                            <Skeleton variant="circular" className="w-7 h-7 shrink-0" />
                            <Skeleton className="h-4 w-32 rounded" />
                        </div>
                        <Skeleton className="h-4 w-28 rounded" />
                        <Skeleton className="h-5 w-16 rounded-full" />
                        <Skeleton className="h-4 w-24 rounded font-mono" />
                        <Skeleton className="h-5 w-16 rounded-full" />
                        <Skeleton className="h-5 w-16 rounded-full" />
                        <Skeleton className="h-8 flex-1 rounded-xl" />
                        <Skeleton className="h-7 w-16 rounded-full shrink-0" />
                    </div>
                ))}
            </div>
        </div>
    );
}
