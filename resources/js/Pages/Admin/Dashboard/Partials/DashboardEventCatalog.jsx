import React from 'react';
import { Link } from '@inertiajs/react';

export default function DashboardEventCatalog({ events = [], formatEventDates, eventVisitOptions }) {
    if (!events.length) {
        return (
            <section className="mb-6 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
                <h2 className="text-base font-black text-slate-900 dark:text-white">Belum ada event yang dapat ditampilkan</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Tambahkan event atau periksa hak akses akun.</p>
            </section>
        );
    }

    return (
        <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900" aria-labelledby="event-readiness-title">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 id="event-readiness-title" className="text-base font-black text-slate-950 dark:text-white">Kesiapan per event</h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Diurutkan dari jumlah pekerjaan yang paling banyak.</p>
                </div>
                <Link href="/admin/master/event" className="inline-flex min-h-11 items-center text-sm font-bold text-[#9f1d14] hover:underline dark:text-rose-300">
                    Kelola semua event
                </Link>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {events.slice(0, 12).map((event) => (
                    <article key={event.id} className="grid gap-4 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 lg:grid-cols-[minmax(0,1fr)_repeat(3,minmax(8rem,auto))_auto] lg:items-center">
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="truncate text-sm font-black text-slate-900 dark:text-white">{event.name}</h3>
                                {event.attention_total === 0 && (
                                    <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">Siap</span>
                                )}
                            </div>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                {event.city || 'Lokasi belum ditentukan'} · {formatEventDates(event.start_date, event.end_date)}
                            </p>
                        </div>
                        <EventCount label="Antrean verifikasi" value={event.pending_registrations} warning />
                        <EventCount label="Kategori tanpa bagan" value={event.ungenerated_categories} warning />
                        <EventCount label="Partai tanpa jadwal" value={event.unscheduled_matches} warning />
                        <Link
                            href={`/admin/dashboard?event_id=${event.id}`}
                            {...eventVisitOptions}
                            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-800 hover:border-[#b42318] hover:text-[#9f1d14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b42318] dark:border-slate-700 dark:text-white dark:hover:border-rose-500 dark:hover:text-rose-300"
                        >
                            Buka event
                        </Link>
                    </article>
                ))}
            </div>
        </section>
    );
}

function EventCount({ label, value, warning = false }) {
    const hasWork = warning && value > 0;

    return (
        <dl className="flex items-center justify-between gap-4 lg:block">
            <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className={`mt-0.5 text-sm font-black tabular-nums ${hasWork ? 'text-amber-700 dark:text-amber-300' : 'text-slate-900 dark:text-white'}`}>{value || 0}</dd>
        </dl>
    );
}
