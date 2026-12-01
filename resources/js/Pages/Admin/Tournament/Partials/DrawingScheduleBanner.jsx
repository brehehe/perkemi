import { Link } from '@inertiajs/react';
import { memo } from 'react';

const DrawingScheduleBanner = memo(function DrawingScheduleBanner({
    workflow = {},
    scheduleCourts = [],
    scheduleSessions = [],
    eventQuery = '',
}) {
    const hasUnscheduledMatches = Number(workflow.total_unscheduled_matches || 0) > 0;

    return (
        <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="schedule-link-title">
            <div className="min-w-0">
                <h2 id="schedule-link-title" className="text-sm font-extrabold text-slate-950 dark:text-white">Jadwal pertandingan</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    <span className={hasUnscheduledMatches ? 'font-bold text-rose-700 dark:text-rose-300' : 'font-bold text-emerald-700 dark:text-emerald-300'}>
                        {workflow.total_scheduled_matches || 0} dari {workflow.total_non_bye_matches || 0} partai terjadwal.
                    </span>{' '}
                    Tersedia {scheduleCourts.length} lapangan dan {scheduleSessions.length} sesi aktif.
                </p>
            </div>
            <Link
                href={`/admin/pertandingan/jadwal${eventQuery}`}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a93226] dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
                Kelola jadwal
            </Link>
        </section>
    );
});

export default DrawingScheduleBanner;
