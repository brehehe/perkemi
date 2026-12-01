import React from 'react';
import Badge from '@/Components/UI/Elements/Badge';
import Button from '@/Components/UI/Elements/Button';
import { Link } from '@inertiajs/react';

export default function MatchGroupsActiveCard({
    registration,
    activeEvent,
    onOpenEntryByNumber,
    athleteCount = 0,
    embuCount = 0,
    teamCount = 0,
    randoriCount = 0,
}) {
    if (!registration) return null;

    return (
        <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <Badge variant="red" size="sm">Kontingen Aktif</Badge>
                        <span className="font-mono text-xs font-bold text-slate-500">
                            {registration.registration_number}
                        </span>
                    </div>
                    <h2 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
                        {registration.contingent?.name || 'Kontingen'}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        {registration.contingent?.city || ''} {registration.contingent?.manager_name ? `· Manajer: ${registration.contingent.manager_name}` : ''}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {onOpenEntryByNumber && <Button
                        pill
                        variant="gold"
                        size="sm"
                        type="button"
                        onClick={onOpenEntryByNumber}
                        iconLeft={<i className="fa-solid fa-list-check text-xs" />}
                    >
                        Entry by Number (Centang Nomor)
                    </Button>}
                    <Button
                        as={Link}
                        href={`/admin/pendaftaran/registrasi/${registration.id}/detail?step=3&section=matches&event_id=${activeEvent?.id || ''}`}
                        pill
                        variant="outline"
                        size="sm"
                        iconRight={<i className="fa-solid fa-arrow-up-right-from-square text-[10px]" />}
                    >
                        {onOpenEntryByNumber ? 'Kelola Atlet & Nomor' : 'Lihat Atlet & Nomor'}
                    </Button>
                </div>
            </div>

            {/* 4 Stat Cards */}
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40 p-3">
                    <p className="text-[11px] font-semibold text-slate-500">Atlet Terdaftar</p>
                    <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">{athleteCount}</p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40 p-3">
                    <p className="text-[11px] font-semibold text-slate-500">Nomor Embu</p>
                    <p className="mt-1 text-xl font-black text-[#c2272d]">{embuCount}</p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40 p-3">
                    <p className="text-[11px] font-semibold text-slate-500">Tim Embu</p>
                    <p className="mt-1 text-xl font-black text-amber-600">{teamCount}</p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40 p-3">
                    <p className="text-[11px] font-semibold text-slate-500">Nomor Randori</p>
                    <p className="mt-1 text-xl font-black text-blue-600">{randoriCount}</p>
                </div>
            </div>
        </section>
    );
}
