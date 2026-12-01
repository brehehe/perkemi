import React from 'react';
import { Link } from '@inertiajs/react';

export default function DashboardHeroHeader({
    isEventMode,
    activeEvent,
    eventOptions = [],
    canViewAllEvents = false,
    liveStatus,
    handleEventChange,
    formatEventDates,
    isEventSwitching = false,
}) {
    return (
        <header className="mb-6 border-b border-slate-200 pb-5 dark:border-slate-800">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-0">
                    <h1 className="max-w-4xl text-balance text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
                        {isEventSwitching ? 'Memuat dashboard' : isEventMode ? activeEvent?.name : 'Dashboard seluruh event'}
                    </h1>
                    {!isEventSwitching && (
                        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                            {isEventMode
                                ? `${activeEvent?.city || 'Lokasi belum ditentukan'} · ${formatEventDates(activeEvent?.start_date, activeEvent?.end_date)}`
                                : `${eventOptions.length} event dalam cakupan akun`}
                        </p>
                    )}
                    {isEventMode && !isEventSwitching && <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{liveStatus}</p>}
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                    {canViewAllEvents && eventOptions.length > 0 && (
                        <label className="grid gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                            <span className="sr-only">Cakupan dashboard</span>
                            <select
                                value={isEventMode ? activeEvent?.id : 'all'}
                                onChange={(event) => handleEventChange(event.target.value)}
                                disabled={isEventSwitching}
                                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 shadow-sm focus:border-[#b42318] focus:outline-none focus:ring-2 focus:ring-[#b42318]/20 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:w-72"
                            >
                                <option value="all">Seluruh event</option>
                                {eventOptions.map((event) => (
                                    <option key={event.id} value={event.id}>
                                        {event.name}{event.city ? ` · ${event.city}` : ''}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}

                    {!isEventSwitching && (
                        <Link
                            href={isEventMode ? `/admin/master/event/${activeEvent?.id}/detail` : '/admin/master/event'}
                            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b42318] focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
                        >
                            {isEventMode ? 'Pengaturan event' : 'Kelola event'}
                        </Link>
                    )}
                </div>
            </div>
        </header>
    );
}
