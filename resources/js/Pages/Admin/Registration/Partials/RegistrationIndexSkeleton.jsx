import React from 'react';
import { Skeleton } from '@/Components/UI';

export default function RegistrationIndexSkeleton() {
    return (
        <div className="space-y-5 [&_.animate-pulse]:motion-reduce:animate-none" role="status">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="p-6">
                    <Skeleton className="h-3 w-36" />
                    <Skeleton className="mt-4 h-7 w-2/3 max-w-xl" />
                    <Skeleton className="mt-3 h-4 w-full max-w-2xl" />
                </div>
                <div className="grid border-t border-slate-200 dark:border-slate-800 sm:grid-cols-2 xl:grid-cols-4">
                    {[1, 2, 3, 4].map((item) => (
                        <div key={item} className="border-b border-slate-200 p-5 dark:border-slate-800 sm:border-r xl:border-b-0">
                            <Skeleton className="h-3 w-24" />
                            <Skeleton className="mt-3 h-7 w-20" />
                            <Skeleton className="mt-2 h-3 w-32" />
                        </div>
                    ))}
                </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-col justify-between gap-4 lg:flex-row">
                    <div className="flex gap-2 overflow-hidden">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-11 w-28 shrink-0" />)}</div>
                    <Skeleton className="h-11 w-full lg:w-80" />
                </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="space-y-3">{[1, 2, 3, 4, 5].map((row) => <Skeleton key={row} className="h-16 w-full" />)}</div>
            </div>
            <span className="sr-only">Memuat data registrasi kontingen</span>
        </div>
    );
}
