import React from 'react';
import { Skeleton } from '@/Components/UI';

/**
 * Structure-matched Skeleton loader for Nomor dan Kelompok Pertandingan (Match Groups).
 * Strictly adheres to standarplan.md Section 22 (Skeleton-First Loading Architecture).
 */
export default function MatchGroupsSkeleton() {
    return (
        <div className="w-full max-w-full space-y-6 pb-12 animate-in fade-in duration-150" aria-busy="true" aria-label="Memuat nomor dan kelompok pertandingan">
            {/* 1. Header Skeleton */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2.5 max-w-xl">
                    <div className="flex items-center gap-2">
                        <Skeleton className="h-5 w-44 rounded-full" />
                        <Skeleton className="h-4 w-32 rounded-full" />
                    </div>
                    <Skeleton className="h-8 w-72 sm:w-96 rounded-xl" />
                    <Skeleton className="h-4 w-full sm:w-[500px] rounded-md" />
                </div>
                <Skeleton className="h-9 w-32 rounded-full" />
            </div>

            {/* 2. Two-Column Grid: Sidebar & Main */}
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(270px,320px)_minmax(0,1fr)]">
                {/* Left Sidebar Skeleton */}
                <div className="hidden xl:block rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xs p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <Skeleton className="h-4 w-32 rounded" />
                        <Skeleton className="h-4 w-8 rounded-full" />
                    </div>
                    <Skeleton className="h-9 w-full rounded-xl" />
                    <div className="space-y-2 pt-2">
                        {[1, 2, 3, 4, 5, 6].map((i) => (
                            <div key={i} className="p-2.5 space-y-1.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                <Skeleton className="h-3.5 w-3/4 rounded" />
                                <Skeleton className="h-2.5 w-1/2 rounded" />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Right Main Content Skeleton */}
                <div className="space-y-5">
                    {/* Active Contingent Card Skeleton */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-5 shadow-2xs space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                    <Skeleton className="h-4 w-24 rounded-full" />
                                    <Skeleton className="h-4 w-28 rounded font-mono" />
                                </div>
                                <Skeleton className="h-6 w-56 rounded-lg" />
                                <Skeleton className="h-3 w-40 rounded" />
                            </div>
                            <div className="flex items-center gap-2">
                                <Skeleton className="h-8 w-44 rounded-full" />
                                <Skeleton className="h-8 w-36 rounded-full" />
                            </div>
                        </div>

                        {/* 4 Stat Cards */}
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-2">
                            {[1, 2, 3, 4].map((i) => (
                                <div key={i} className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40 p-3 space-y-2">
                                    <Skeleton className="h-2.5 w-20 rounded" />
                                    <Skeleton className="h-6 w-12 rounded" />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Toolbar Skeleton */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-2xs space-y-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-3">
                                <Skeleton className="w-10 h-10 rounded-xl" />
                                <div className="space-y-1">
                                    <Skeleton className="h-4 w-48 rounded" />
                                    <Skeleton className="h-3 w-64 rounded" />
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Skeleton className="h-8 w-40 rounded-xl" />
                                <Skeleton className="h-8 w-32 rounded-xl" />
                            </div>
                        </div>
                    </div>

                    {/* Focus / Panel Skeleton */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-6 shadow-2xs space-y-4">
                        <div className="flex items-center justify-between gap-3">
                            <Skeleton className="h-8 w-36 rounded-full" />
                            <Skeleton className="h-8 w-64 rounded-xl" />
                        </div>
                        <div className="space-y-2 pt-2">
                            {[1, 2, 3].map((r) => (
                                <div key={r} className="flex items-center gap-4 py-3 border-b border-slate-100 dark:border-slate-800">
                                    <Skeleton className="h-4 w-6 rounded" />
                                    <Skeleton className="h-4 w-40 rounded" />
                                    <Skeleton className="h-4 w-24 rounded" />
                                    <Skeleton className="h-6 w-20 rounded-full" />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export function MatchGroupsContentSkeleton() {
    return (
        <div className="space-y-5 animate-in fade-in duration-150" aria-busy="true" aria-label="Memuat nomor pertandingan">
            {/* Toolbar Skeleton */}
            <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-2xs space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <Skeleton className="w-10 h-10 rounded-xl" />
                        <div className="space-y-1">
                            <Skeleton className="h-4 w-48 rounded" />
                            <Skeleton className="h-3 w-64 rounded" />
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Skeleton className="h-8 w-40 rounded-xl" />
                        <Skeleton className="h-8 w-32 rounded-xl" />
                    </div>
                </div>
            </div>

            {/* Focus / Panel Skeleton */}
            <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-8 w-36 rounded-full" />
                    <Skeleton className="h-8 w-64 rounded-xl" />
                </div>
                <div className="space-y-2 pt-2">
                    {[1, 2, 3, 4].map((r) => (
                        <div key={r} className="flex items-center gap-4 py-3 border-b border-slate-100 dark:border-slate-800">
                            <Skeleton className="h-4 w-6 rounded" />
                            <Skeleton className="h-4 w-40 rounded" />
                            <Skeleton className="h-4 w-24 rounded" />
                            <Skeleton className="h-6 w-20 rounded-full ml-auto" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
