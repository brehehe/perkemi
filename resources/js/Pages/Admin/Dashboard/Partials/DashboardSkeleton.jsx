import React from 'react';
import { Skeleton } from '@/Components/UI';

export default function DashboardSkeleton() {
    return (
        <div className="mb-6 space-y-4 [&_.animate-pulse]:motion-reduce:animate-none" role="status">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="mt-4 h-7 w-2/3 max-w-xl" />
                <Skeleton className="mt-3 h-4 w-full max-w-2xl" />
                <Skeleton className="mt-2 h-4 w-3/5 max-w-lg" />
            </div>
            <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4].map((item) => (
                    <div key={item} className="border-b border-slate-200 p-5 dark:border-slate-800 sm:border-r xl:border-b-0">
                        <Skeleton className="h-3 w-28" />
                        <Skeleton className="mt-3 h-8 w-20" />
                        <Skeleton className="mt-2 h-3 w-36" />
                    </div>
                ))}
            </div>
            <span className="sr-only">Memuat ringkasan</span>
        </div>
    );
}

export function DashboardTableSkeleton() {
    return (
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 [&_.animate-pulse]:motion-reduce:animate-none" role="status">
            <div className="flex flex-col justify-between gap-4 md:flex-row">
                <div className="min-w-0 space-y-2"><Skeleton className="h-5 w-52 max-w-full" /><Skeleton className="h-3 w-72 max-w-full" /></div>
                <Skeleton className="h-11 w-full md:w-64" />
            </div>
            <div className="mt-6 space-y-3">
                {[1, 2, 3, 4, 5].map((item) => <Skeleton key={item} className="h-12 w-full" />)}
            </div>
            <span className="sr-only">Memuat daftar registrasi</span>
        </div>
    );
}

export function DashboardDetailSkeleton() {
    return (
        <div className="grid gap-5 lg:grid-cols-2 [&_.animate-pulse]:motion-reduce:animate-none" role="status">
            {[1, 2].map((card) => (
                <div key={card} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="mt-2 h-3 w-64 max-w-full" />
                    <div className="mt-6 space-y-3">{[1, 2, 3].map((row) => <Skeleton key={row} className="h-10 w-full" />)}</div>
                </div>
            ))}
            <span className="sr-only">Memuat detail operasional</span>
        </div>
    );
}
