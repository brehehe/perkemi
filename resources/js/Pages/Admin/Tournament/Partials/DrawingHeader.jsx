import ActionMenuDropdown from '@/Components/UI/Elements/ActionMenuDropdown';

export default function DrawingHeader({ activeEvent, selectedCategory }) {
    const eventQuery = activeEvent?.id ? `?event_id=${activeEvent.id}` : '';
    const menuItems = activeEvent ? [
        ...(selectedCategory ? [{
            label: 'PDF Bagan Terpilih',
            description: 'Unduh bagan nomor pertandingan yang sedang dipilih',
            icon: <i className="fa-solid fa-file-pdf text-rose-600" aria-hidden="true" />,
            href: `/admin/pertandingan/drawing/pdf${eventQuery}&category=${selectedCategory}`,
            download: true,
            tone: 'rose',
        }] : []),
        {
            label: 'PDF Semua Bagan',
            description: 'Unduh seluruh bagan dalam satu dokumen',
            icon: <i className="fa-solid fa-diagram-project text-rose-600" aria-hidden="true" />,
            href: `/admin/pertandingan/drawing/pdf${eventQuery}`,
            download: true,
            tone: 'rose',
        },
        {
            label: 'PDF Jadwal Pertandingan',
            description: 'Unduh jadwal resmi per sesi dan lapangan',
            icon: <i className="fa-solid fa-file-pdf text-rose-600" aria-hidden="true" />,
            href: `/admin/pertandingan/jadwal/pdf${eventQuery}`,
            download: true,
            tone: 'rose',
        },
        {
            label: 'Export Excel Jadwal',
            description: 'Unduh jadwal dalam format spreadsheet',
            icon: <i className="fa-solid fa-file-excel text-emerald-600" aria-hidden="true" />,
            href: `/admin/pertandingan/jadwal/export${eventQuery}`,
            download: true,
            tone: 'emerald',
        },
        { divider: true },
        {
            label: 'Cetak Tampilan',
            description: 'Buka dialog cetak peramban',
            icon: <i className="fa-solid fa-print text-slate-600" aria-hidden="true" />,
            onClick: () => window.print(),
            tone: 'default',
        },
    ] : [];

    return (
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
                <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-950 dark:text-white md:text-2xl">
                    Drawing dan Bagan Pertandingan
                </h1>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {activeEvent
                        ? `${activeEvent.name}${activeEvent.city ? `, ${activeEvent.city}` : ''}`
                        : 'Pilih event untuk memeriksa kelayakan kategori dan menyusun bagan.'}
                </p>
            </div>

            {activeEvent && (
                <ActionMenuDropdown
                    label="Dokumen"
                    theme="dark"
                    size="md"
                    menuHeader="Dokumen Drawing"
                    maxHeight="max-h-[360px]"
                    icon={<i className="fa-solid fa-file-arrow-down text-xs" aria-hidden="true" />}
                    items={menuItems}
                />
            )}
        </header>
    );
}
