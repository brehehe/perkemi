import React from 'react';
import Button from '@/Components/UI/Elements/Button';
import { Link } from '@inertiajs/react';

export default function MatchCategoriesReportHeader({
    activeEvent = {},
    onPrint,
    canPrint,
    printRange,
}) {
    const printedAt = new Date().toLocaleString('id-ID', {
        dateStyle: 'long',
        timeStyle: 'short',
        timeZone: 'Asia/Jakarta',
    });

    return (
        <>
            {/* Print Only Header */}
            <div className="hidden print:block border-b-2 border-black pb-4 mb-4 text-center">
                <h1 className="text-xl font-bold uppercase tracking-wider text-black">
                    PERSAUDARAAN BELA DIRI KEMPO INDONESIA (PERKEMI)
                </h1>
                <h2 className="text-base font-semibold text-gray-800 mt-1 uppercase">
                    LAPORAN NOMOR PERTANDINGAN, SUSUNAN TIM & TEKNIK EMBU
                </h2>
                <p className="text-xs text-gray-600 mt-1">
                    Event: <span className="font-bold text-black">{activeEvent?.name || 'Event belum tersedia'}</span>
                    {activeEvent?.city && ` · ${activeEvent.city}`}
                    {' · '}Dicetak pada: {printedAt} WIB
                </p>
                {canPrint && <p className="mt-1 text-xs text-gray-700">{printRange}</p>}
            </div>

            {/* Perkemi Standard Page Header */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between print:hidden">
                <div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                        Laporan Nomor Pertandingan & Teknik
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 max-w-3xl">
                        {activeEvent?.name || 'Event belum tersedia'}
                    </p>
                </div>

                {activeEvent?.id && <div className="flex flex-wrap items-center gap-2">
                    <Button
                        pill
                        variant="outline"
                        size="sm"
                        type="button"
                        onClick={onPrint}
                        disabled={!canPrint}
                        iconLeft={<i className="fa-solid fa-print text-slate-500" />}
                    >
                        Cetak Halaman Ini
                    </Button>

                    <Button
                        as="a"
                        href={`/admin/pendaftaran/nomor-pertandingan/export?event_id=${activeEvent?.id || ''}`}
                        pill
                        variant="emerald"
                        size="sm"
                        iconLeft={<i className="fa-solid fa-file-excel text-emerald-600" />}
                    >
                        Excel Seluruh Event
                    </Button>

                    <Button
                        as={Link}
                        href={`/admin/pendaftaran/nomor-pertandingan?event_id=${activeEvent?.id || ''}`}
                        pill
                        variant="dark"
                        size="sm"
                        iconLeft={<i className="fa-solid fa-sliders text-xs" />}
                    >
                        Kelola Tim & Nomor
                    </Button>
                </div>}
            </div>
        </>
    );
}
