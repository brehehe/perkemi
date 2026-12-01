function Block({ className = '' }) {
    return <div className={`motion-safe:animate-pulse rounded-md bg-slate-200 dark:bg-slate-800 ${className}`} />;
}

export function CategorySidebarSkeleton() {
    return (
        <aside className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex justify-between"><Block className="h-4 w-32" /><Block className="h-4 w-14" /></div>
            <Block className="mt-5 h-11 w-full" />
            <div className="mt-3 grid grid-cols-2 gap-2"><Block className="h-11" /><Block className="h-11" /></div>
            <Block className="mt-3 h-11 w-full" />
            <div className="mt-4 space-y-1">
                {[1, 2, 3, 4, 5, 6].map((item) => <Block key={item} className="h-16 w-full" />)}
            </div>
        </aside>
    );
}

export function BracketViewSkeleton() {
    return (
        <section aria-busy="true" aria-label="Memuat bagan kategori" className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <span className="sr-only" role="status">Memuat bagan kategori…</span>
            <Block className="h-4 w-28" />
            <Block className="mt-3 h-7 w-72 max-w-full" />
            <Block className="mt-2 h-4 w-96 max-w-full" />
            <div className="mt-6 grid grid-cols-2 gap-1 lg:grid-cols-4">
                {[1, 2, 3, 4].map((item) => <Block key={item} className="h-20" />)}
            </div>
            <Block className="mt-6 h-72 w-full" />
        </section>
    );
}

export default function DrawingSkeleton() {
    return (
        <div className="space-y-5" aria-busy="true" aria-live="polite">
            <span className="sr-only">Memuat data drawing pertandingan</span>
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex justify-between gap-4"><Block className="h-5 w-40" /><Block className="h-4 w-52" /></div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[1, 2, 3, 4].map((item) => <Block key={item} className="h-14" />)}
                </div>
                <div className="mt-5 grid grid-cols-2 gap-1 sm:grid-cols-4">
                    {[1, 2, 3, 4].map((item) => <Block key={item} className="h-16" />)}
                </div>
            </section>
            <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
                <CategorySidebarSkeleton />
                <BracketViewSkeleton />
            </div>
        </div>
    );
}
