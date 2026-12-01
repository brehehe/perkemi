import TableContainer from '@/Components/UI/DataDisplay/TableContainer';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head, router } from '@inertiajs/react';
import Pagination from '@/Components/UI/Navigation/Pagination';

export default function ReportRecap({ activeEvent, recaps, filters }) {
    const visit = (type, page = 1) => router.get('/admin/laporan/rekap-embu', {
        event_id: activeEvent.id, type, page,
    }, { preserveState: true, preserveScroll: true, only: ['recaps', 'filters'] });

    const getRankBadge = (rank) => {
        const val = typeof rank === 'object' ? rank.value : rank;
        switch (Number(val)) {
            case 1:
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 whitespace-nowrap dark:border-amber-500/40 dark:bg-amber-400/15 dark:text-amber-200">
                        <i className="fa-solid fa-medal text-amber-600"></i> Medali Emas
                    </span>
                );
            case 2:
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-300 whitespace-nowrap dark:border-slate-500 dark:bg-slate-700 dark:text-slate-100">
                        <i className="fa-solid fa-medal text-slate-500"></i> Medali Perak
                    </span>
                );
            case 3:
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-900/10 text-amber-950 border border-amber-800/30 whitespace-nowrap dark:border-orange-500/40 dark:bg-orange-400/15 dark:text-orange-200">
                        <i className="fa-solid fa-medal text-amber-800"></i> Medali Perunggu
                    </span>
                );
            default:
                return (
                    <span className="text-[11px] text-[#7a746e] whitespace-nowrap dark:text-slate-300">
                        Peringkat {val}
                    </span>
                );
        }
    };

    return (
        <AdminLayout title="Rekapitulasi Pertandingan">
            <Head title="Rekapitulasi Pertandingan | Smart Perkemi" />

            <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold">Rekap Berita Acara</h1>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{activeEvent.name}</p>
                    </div>
                    <a href={`/admin/laporan/berita-acara?event_id=${encodeURIComponent(activeEvent.id)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 dark:bg-slate-100 dark:text-slate-950">
                        Buka Berita Acara A4
                    </a>
                </div>

                <label className="flex flex-wrap items-center gap-3 text-sm font-medium">
                    Jenis pertandingan
                    <select value={filters.type} onChange={(event) => visit(event.target.value)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
                        <option value="all">Semua jenis</option>
                        <option value="embu">Embu</option>
                        <option value="randori">Randori</option>
                    </select>
                </label>

                {/* Table Rekap */}
                <div className="bg-white rounded-xl border border-[#ede9e1] shadow-xs overflow-hidden dark:border-slate-700 dark:bg-[#171a20]">
                    <TableContainer className="custom-scrollbar" ariaLabel="Tabel data">
                        <table className="responsive-data-table whitespace-nowrap w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-[#ede9e1] bg-[#fbfaf8] text-[11px] font-semibold text-[#7a746e] uppercase tracking-wider dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
                                    <th scope="col" className="py-3 px-4 whitespace-nowrap">Nomor Pertandingan</th>
                                    <th scope="col" className="py-3 px-4 whitespace-nowrap">Nama Atlet / Pasangan</th>
                                    <th scope="col" className="py-3 px-4 whitespace-nowrap">Kontingen / Dojo</th>
                                    <th scope="col" className="py-3 px-4 whitespace-nowrap">Tingkatan Dan/Kyu</th>
                                    <th scope="col" className="py-3 px-4 whitespace-nowrap">Hasil Akhir</th>
                                    <th scope="col" className="py-3 px-4 whitespace-nowrap text-right">Tanggal Laga</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#ede9e1] text-xs text-[#0f0d0b] dark:divide-slate-700 dark:text-slate-200">
                                {recaps.data && recaps.data.length > 0 ? (
                                    recaps.data.map((res) => (
                                        <tr key={res.id} className="hover:bg-[#f7f4ef]/50 transition-colors dark:bg-[#171a20] dark:hover:bg-[#272d36]">
                                            <td className="py-3.5 px-4 whitespace-nowrap font-medium text-[#0f0d0b] dark:text-slate-100">
                                                {res.match_category || 'Randori Perorangan'}
                                            </td>
                                            <td className="py-3.5 px-4 whitespace-nowrap font-semibold text-[#0f0d0b] dark:text-slate-100">
                                                {res.athlete?.name || '—'}
                                            </td>
                                            <td className="py-3.5 px-4 whitespace-nowrap text-[#7a746e] dark:text-slate-300">
                                                {res.contingent?.name || res.contingent_name || '-'}
                                            </td>
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#f7f4ef] border border-[#ede9e1] text-[#0f0d0b] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                                                    {res.athlete?.kyu_dan || '—'}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                {getRankBadge(res.rank)}
                                            </td>
                                            <td className="py-3.5 px-4 whitespace-nowrap text-right font-mono text-[#7a746e] dark:text-slate-300">
                                                {res.created_at ? new Date(res.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="py-12 text-center text-[#7a746e] dark:text-slate-300">
                                            Belum ada arsip hasil pertandingan.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </TableContainer>
                    {recaps.last_page > 1 && (
                        <Pagination currentPage={recaps.current_page} totalPages={recaps.last_page} total={recaps.total}
                            from={recaps.from} to={recaps.to} onPageChange={(page) => visit(filters.type, page)} />
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
