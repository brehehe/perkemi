import React from 'react';
import Badge from '@/Components/UI/Elements/Badge';
import ActionMenuDropdown from '@/Components/UI/Elements/ActionMenuDropdown';

export default function VerificationHeader({
    activeEvent,
    eventOptions = [],
    contingentFilter = '',
    search = '',
    categoryType = '',
    handleEventChange,
}) {
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <Badge variant="red" size="sm" dot>
                        Verifikasi Lapangan & Keabsahan
                    </Badge>
                    {activeEvent && (
                        <>
                            <span className="text-slate-300 dark:text-slate-700">•</span>
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                                {activeEvent.name}
                            </span>
                        </>
                    )}
                </div>

                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    Verifikasi Atlet & Dokumen
                </h1>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Pemeriksaan keabsahan KTA Perkemi, surat keterangan sehat dokter, akta kelahiran, dan kesesuaian timbang badan kenshi.
                </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {eventOptions && eventOptions.length > 1 && (
                    <select
                        value={activeEvent?.id || ''}
                        onChange={(e) => handleEventChange(e.target.value)}
                        className="rounded-full border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 focus:outline-hidden focus:ring-1 focus:ring-[#c2272d] cursor-pointer max-w-[200px] sm:max-w-[240px] truncate"
                        aria-label="Pilih Event Aktif"
                    >
                        {eventOptions.map((ev) => (
                            <option key={ev.id} value={ev.id}>
                                🏆 {ev.name} {ev.city ? `(${ev.city})` : ''}
                            </option>
                        ))}
                    </select>
                )}

                <ActionMenuDropdown
                    label="Menu Aksi"
                    theme="light"
                    menuHeader="Aksi Verifikasi"
                    icon={<i className="fa-solid fa-sliders text-xs text-[#c2272d]" />}
                    items={[
                        {
                            label: 'Ekspor Data ke Excel',
                            description: 'Unduh seluruh verifikasi atlet & keabsahan berkas (.xlsx)',
                            icon: <i className="fa-solid fa-file-excel text-emerald-600" />,
                            href: `/admin/pendaftaran/verifikasi/export?event_id=${activeEvent?.id || ''}&contingent_id=${contingentFilter}&search=${encodeURIComponent(search)}&category_type=${categoryType}`,
                            download: true,
                            tone: 'emerald',
                            badge: 'XLSX',
                        },
                        {
                            divider: true,
                        },
                        {
                            label: 'Registrasi Berkas Kontingen',
                            description: 'Buka manajemen pendaftaran & pembayaran kontingen',
                            icon: <i className="fa-solid fa-folder-open text-[#c2272d]" />,
                            href: `/admin/pendaftaran/registrasi${activeEvent?.id ? `?event_id=${activeEvent.id}` : ''}`,
                            isLink: true,
                            tone: 'default',
                        },
                        {
                            label: 'Nomor & Kelompok Tanding',
                            description: 'Atur susunan tim pertandingan dan nomor tanding',
                            icon: <i className="fa-solid fa-trophy text-amber-600" />,
                            href: `/admin/pendaftaran/nomor-pertandingan${activeEvent?.id ? `?event_id=${activeEvent.id}` : ''}`,
                            isLink: true,
                            tone: 'default',
                        },
                        {
                            label: 'Penimbangan Badan (Weigh-In)',
                            description: 'Buka meja timbang badan kenshi Randori Hari-H',
                            icon: <i className="fa-solid fa-weight-scale text-blue-600" />,
                            href: `/admin/pertandingan/timbang-badan${activeEvent?.id ? `?event_id=${activeEvent.id}` : ''}`,
                            isLink: true,
                            tone: 'default',
                        },
                    ]}
                />
            </div>
        </div>
    );
}
