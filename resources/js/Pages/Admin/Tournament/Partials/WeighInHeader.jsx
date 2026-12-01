import React from 'react';
import ActionMenuDropdown from '@/Components/UI/Elements/ActionMenuDropdown';
import { Link } from '@inertiajs/react';

export default function WeighInHeader({ currentEvent, selectedCategory = null }) {
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Timbang Badan Randori</h1>
                {currentEvent && (
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                        {currentEvent.name}{currentEvent.city ? ` · ${currentEvent.city}` : ''}
                    </p>
                )}
            </div>

            <div className="flex items-center gap-2 shrink-0 sm:flex-nowrap flex-wrap">
                {currentEvent && (
                    <Link
                        href={`/admin/pertandingan/drawing?event_id=${currentEvent.id}`}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/80 transition"
                    >
                        <span>Bagan Drawing</span>
                        <i className="fa-solid fa-arrow-right text-[10px]" aria-hidden="true" />
                    </Link>
                )}

                <ActionMenuDropdown
                    label="Menu Aksi"
                    theme="dark"
                    menuHeader="Aksi Penimbangan"
                    icon={<i className="fa-solid fa-sliders text-xs text-white" />}
                    items={[
                        selectedCategory ? {
                            label: `Cetak Berita Acara (${selectedCategory.name})`,
                            description: 'Buka berita acara kelas ini',
                            icon: <i className="fa-solid fa-file-pdf text-rose-500" />,
                            href: `/admin/pertandingan/timbang-badan/export?event_id=${currentEvent?.id || ''}&category_id=${selectedCategory.id}`,
                            target: '_blank',
                            tone: 'default',
                            badge: 'PDF',
                        } : null,
                        {
                            label: 'Cetak Seluruh Berita Acara',
                            description: 'Buka berita acara semua kelas Randori',
                            icon: <i className="fa-solid fa-print text-slate-300" />,
                            href: `/admin/pertandingan/timbang-badan/export?event_id=${currentEvent?.id || ''}`,
                            target: '_blank',
                            tone: 'default',
                            badge: 'PDF',
                        },
                        { divider: true },
                        {
                            label: 'Bagan Drawing & Status WO',
                            description: 'Buka bagan pertandingan & cek status WO timbang',
                            icon: <i className="fa-solid fa-sitemap text-amber-400" />,
                            href: `/admin/pertandingan/drawing?event_id=${currentEvent?.id || ''}`,
                            isLink: true,
                            tone: 'default',
                        },
                        {
                            label: 'Jadwal Pertandingan',
                            description: 'Buka penjadwalan & susunan court',
                            icon: <i className="fa-solid fa-calendar-days text-blue-400" />,
                            href: `/admin/pertandingan/jadwal?event_id=${currentEvent?.id || ''}`,
                            isLink: true,
                            tone: 'default',
                        },
                        {
                            label: 'Verifikasi Berkas Kenshi',
                            description: 'Lihat daftar verifikasi dan penugasan nomor',
                            icon: <i className="fa-solid fa-user-check text-emerald-400" />,
                            href: `/admin/pendaftaran/verifikasi?event_id=${currentEvent?.id || ''}`,
                            isLink: true,
                            tone: 'default',
                        },
                    ].filter(Boolean)}
                />
            </div>
        </div>
    );
}
