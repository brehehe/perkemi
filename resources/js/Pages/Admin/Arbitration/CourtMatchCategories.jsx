import Button from '@/Components/UI/Elements/Button';
import Skeleton from '@/Components/UI/Feedback/Skeleton';
import { Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';

function MatchList({ url, eventId, courtId, categoryType }) {
    const [requestedPage, setRequestedPage] = useState(1);
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);
    const [status, setStatus] = useState('loading');

    useEffect(() => {
        const controller = new AbortController();
        const params = new URLSearchParams({ event_id: eventId, page: requestedPage });

        fetch(`${url}?${params}`, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
        }).then(async (response) => {
            if (!response.ok) throw new Error('Match request failed');
            return response.json();
        }).then((data) => {
            if (controller.signal.aborted) return;
            setResult(data);
            setStatus('ready');
        }).catch(() => {
            if (!controller.signal.aborted) setStatus('error');
        });

        return () => controller.abort();
    }, [url, eventId, requestedPage, attempt]);

    const goToPage = (page) => {
        setStatus('loading');
        setRequestedPage(page);
    };

    return (
        <div className="border-t border-slate-200 px-4 py-3 dark:border-slate-700" aria-busy={status === 'loading'}>
            {status === 'loading' && (
                <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
                    Memuat daftar partai…
                </p>
            )}
            {status === 'loading' && !result && (
                <div className="mt-2 space-y-2" aria-hidden="true">
                    <Skeleton className="h-12 motion-reduce:animate-none" />
                    <Skeleton className="h-12 motion-reduce:animate-none" />
                </div>
            )}
            {status === 'error' && (
                <div className="mb-3 flex flex-wrap items-center gap-3">
                    <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Daftar partai belum dapat dimuat.</p>
                    <Button type="button" variant="outline" onClick={() => {
                        setStatus('loading');
                        setAttempt((value) => value + 1);
                    }}>
                        Coba lagi
                    </Button>
                </div>
            )}
            {result?.data.length === 0 && status === 'ready' && (
                <p className="text-sm text-slate-600 dark:text-slate-300">Tidak ada partai pada halaman ini.</p>
            )}
            {result?.data.length > 0 && (
                <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                    {result.data.map((match) => (
                        <li key={match.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
                            <div>
                                <p className="font-semibold">Partai #{match.sequence}</p>
                                <p className="text-sm text-slate-600 dark:text-slate-300">
                                    {[match.round_label, match.scheduled_time].filter(Boolean).join(' · ')}
                                </p>
                            </div>
                            <div className="min-w-0 break-words text-sm">
                                <p><span className="font-semibold">{categoryType === 'embu' ? 'Peserta' : 'AKA'}</span> {match.aka_name}{match.aka_contingent && ` · ${match.aka_contingent}`}</p>
                                {(categoryType !== 'embu' || match.shiro_name !== 'SHIRO' || match.shiro_contingent) && (
                                    <p><span className="font-semibold">SHIRO</span> {match.shiro_name}{match.shiro_contingent && ` · ${match.shiro_contingent}`}</p>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 text-sm">
                                <span>{match.status === 'completed' ? 'Selesai' : match.status === 'in_progress' ? 'Tanding' : 'Menunggu'}</span>
                                <Link
                                    href={`/admin/panitera/scoring/matches/${match.id}?event_id=${eventId}&court_id=${courtId}`}
                                    aria-label={`Detail partai ${match.sequence}`}
                                    className="inline-flex min-h-8 items-center font-semibold text-amber-800 underline focus-visible:outline-2 dark:text-amber-300"
                                >
                                    Detail Partai
                                </Link>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            {result && (result.current_page > 1 || result.has_more) && (
                <nav aria-label="Halaman daftar partai" className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 text-sm dark:border-slate-700">
                    <Button type="button" variant="outline" disabled={status !== 'ready' || result.current_page === 1} onClick={() => goToPage(result.current_page - 1)}>
                        Sebelumnya
                    </Button>
                    <span aria-live="polite">Halaman {result.current_page}</span>
                    <Button type="button" variant="outline" disabled={status !== 'ready' || !result.has_more} onClick={() => goToPage(result.current_page + 1)}>
                        Berikutnya
                    </Button>
                </nav>
            )}
        </div>
    );
}

export default function CourtMatchCategories({ categories, eventId, court, baseUrl }) {
    const [expandedCategory, setExpandedCategory] = useState(null);

    return (
        <section className="space-y-3" aria-labelledby="category-list-title">
            <div>
                <h2 id="category-list-title" className="text-lg font-bold">Nomor Pertandingan di {court.name}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">{categories.length} nomor · Diurutkan berdasarkan jadwal paling awal</p>
            </div>
            {categories.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm dark:border-slate-700">Belum ada pertandingan untuk court ini.</p>
            ) : (
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900">
                    {categories.map((category) => {
                        const expanded = expandedCategory === category.id;
                        const regionId = `court-category-${category.id}`;

                        return (
                            <div key={category.id}>
                                <h3>
                                    <button
                                        type="button"
                                        aria-expanded={expanded}
                                        aria-controls={regionId}
                                        onClick={() => setExpandedCategory(expanded ? null : category.id)}
                                        className="grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-600 dark:hover:bg-slate-800"
                                    >
                                        <span className="min-w-0 break-words">
                                            <span className="block font-semibold">{category.name}</span>
                                            <span className="mt-1 block text-sm font-normal text-slate-600 dark:text-slate-300">
                                                {category.type === 'embu' ? 'Embu' : 'Randori'} · <span className="capitalize">{category.gender}</span> · {category.scheduled_time}
                                            </span>
                                        </span>
                                        <span className="flex items-center gap-2 text-right text-sm">
                                            <span className={category.is_completed ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300'}>
                                                {category.completed_matches}/{category.total_matches} selesai
                                            </span>
                                            <i aria-hidden="true" className={`fa-solid ${expanded ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
                                        </span>
                                    </button>
                                </h3>
                                <div id={regionId} hidden={!expanded}>
                                    {expanded && (
                                        <MatchList url={`${baseUrl}/courts/${court.id}/categories/${category.id}/matches`} eventId={eventId} courtId={court.id} categoryType={category.type} />
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
