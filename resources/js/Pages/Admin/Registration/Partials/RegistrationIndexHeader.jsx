import React from 'react';
import { Link } from '@inertiajs/react';
import Button from '@/Components/UI/Elements/Button';
import ActionMenuDropdown from '@/Components/UI/Elements/ActionMenuDropdown';

export default function RegistrationIndexHeader({
    activeEvent,
    eventOptions = [],
    statusFilter = 'all',
    search = '',
    canCreate = false,
    handleEventChange,
    isEventSwitching = false,
}) {
    const eventId = activeEvent?.id || '';

    return (
        <header className="border-b border-slate-200 pb-5 dark:border-slate-800">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
                <div className="min-w-0">
                    <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-950 dark:text-white sm:text-3xl">Registrasi kontingen</h1>
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                        {isEventSwitching ? 'Memuat event…' : [activeEvent?.name, activeEvent?.city].filter(Boolean).join(' · ') || 'Pilih event untuk melihat registrasi'}
                    </p>
                </div>

                <div className="flex w-full flex-col gap-2 sm:flex-row xl:w-auto">
                    {eventOptions.length > 1 && (
                        <label className="min-w-0 flex-1 xl:w-72">
                            <span className="sr-only">Pilih event</span>
                            <select
                                value={eventId}
                                onChange={(event) => handleEventChange(event.target.value)}
                                disabled={isEventSwitching}
                                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 shadow-sm focus:border-[#b42318] focus:outline-none focus:ring-2 focus:ring-[#b42318]/20 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                            >
                                {eventOptions.map((event) => <option key={event.id} value={event.id}>{event.name}{event.city ? ` · ${event.city}` : ''}</option>)}
                            </select>
                        </label>
                    )}

                    <div className="contents" inert={isEventSwitching}>
                        {canCreate && (
                            <Button as={Link} href={`/admin/pendaftaran/registrasi/create?event_id=${eventId}`} variant="primary" size="md" className="min-h-11 rounded-xl">
                                Registrasi baru
                            </Button>
                        )}

                        <Button
                            as="a"
                            href={`/admin/pendaftaran/registrasi/export?event_id=${eventId}&status=${statusFilter}&search=${encodeURIComponent(search)}`}
                            variant="outline"
                            size="md"
                            className="min-h-11 rounded-xl"
                        >
                            Ekspor Excel
                        </Button>

                        <ActionMenuDropdown
                            label="Menu lain"
                            size="md"
                            theme="dark"
                            menuHeader="Alur pendaftaran"
                            items={[
                                {
                                    label: 'Laporan nomor pertandingan',
                                    description: 'Distribusi peserta per nomor',
                                    icon: <i className="fa-solid fa-chart-pie text-blue-500" />,
                                    href: `/admin/pendaftaran/laporan-nomor-pertandingan?event_id=${eventId}`,
                                    isLink: true,
                                },
                                {
                                    label: 'Kelola tim dan nomor tanding',
                                    description: 'Komposisi Embu dan Randori',
                                    icon: <i className="fa-solid fa-people-group text-amber-500" />,
                                    href: `/admin/pendaftaran/nomor-pertandingan?event_id=${eventId}`,
                                    isLink: true,
                                },
                                {
                                    label: 'Buka drawing',
                                    description: 'Tinjau kesiapan bagan pertandingan',
                                    icon: <i className="fa-solid fa-diagram-project text-violet-500" />,
                                    href: `/admin/pertandingan/drawing?event_id=${eventId}`,
                                    isLink: true,
                                },
                            ]}
                        />
                    </div>
                </div>
            </div>
        </header>
    );
}
