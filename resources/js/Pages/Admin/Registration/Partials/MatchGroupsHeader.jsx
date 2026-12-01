import React from 'react';
import Badge from '@/Components/UI/Elements/Badge';
import ActionMenuDropdown from '@/Components/UI/Elements/ActionMenuDropdown';

export default function MatchGroupsHeader({
    activeEvent,
    registration = null,
    type = 'all',
}) {
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <Badge variant="red" size="sm" dot>
                        Pendaftaran & Pengaturan Pertandingan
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
                    Nomor dan Kelompok Pertandingan
                </h1>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 max-w-3xl">
                    Pilih kontingen untuk mengatur susunan tim Embu dan teknik yang digunakan. Nomor Randori dan berat atlet ditampilkan sebagai acuan.
                </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
                <ActionMenuDropdown
                    label="Menu Aksi"
                    theme="light"
                    menuHeader="Aksi Nomor Pertandingan"
                    icon={<i className="fa-solid fa-sliders text-xs text-[#c2272d]" />}
                    items={[
                        {
                            label: registration
                                ? `Ekspor Excel (${registration.contingent?.name || 'Kontingen'})`
                                : 'Ekspor Excel (Semua Kontingen)',
                            description: 'Unduh daftar atlet dan nomor pertandingan ke format Excel',
                            icon: <i className="fa-solid fa-file-excel text-emerald-600" />,
                            href: `/admin/pendaftaran/nomor-pertandingan/export?event_id=${activeEvent?.id || ''}${
                                registration ? `&registration_id=${registration.id}` : ''
                            }${type !== 'all' ? `&type=${type}` : ''}`,
                            download: true,
                            tone: 'emerald',
                            badge: 'XLSX',
                        },
                        ...(registration
                            ? [
                                  {
                                      label: 'Ekspor Seluruh Kontingen',
                                      description: 'Unduh rekap nomor pertandingan seluruh kontingen',
                                      icon: <i className="fa-solid fa-file-excel text-slate-500" />,
                                      href: `/admin/pendaftaran/nomor-pertandingan/export?event_id=${activeEvent?.id || ''}${
                                          type !== 'all' ? `&type=${type}` : ''
                                      }`,
                                      download: true,
                                      tone: 'default',
                                      badge: 'XLSX',
                                  },
                              ]
                            : []),
                        {
                            divider: true,
                        },
                        {
                            label: 'Laporan Rekapitulasi Nomor',
                            description: 'Buka laporan menyeluruh tim Embu dan Randori',
                            icon: <i className="fa-solid fa-chart-pie text-indigo-600" />,
                            href: `/admin/pendaftaran/laporan-nomor-pertandingan?event_id=${activeEvent?.id || ''}`,
                            isLink: true,
                            tone: 'default',
                        },
                        {
                            label: 'Registrasi Berkas Kontingen',
                            description: 'Kembali ke daftar berkas registrasi kontingen',
                            icon: <i className="fa-solid fa-folder-open text-[#c2272d]" />,
                            href: `/admin/pendaftaran/registrasi?event_id=${activeEvent?.id || ''}`,
                            isLink: true,
                            tone: 'default',
                        },
                        {
                            label: 'Verifikasi Atlet & Dokumen',
                            description: 'Periksa keabsahan berkas & data fisik atlet',
                            icon: <i className="fa-solid fa-user-check text-emerald-600" />,
                            href: `/admin/pendaftaran/verifikasi?event_id=${activeEvent?.id || ''}`,
                            isLink: true,
                            tone: 'default',
                        },
                    ]}
                />
            </div>
        </div>
    );
}
