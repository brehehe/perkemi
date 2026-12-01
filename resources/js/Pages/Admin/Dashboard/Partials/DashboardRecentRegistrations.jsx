import React from 'react';
import TableContainer from '@/Components/UI/DataDisplay/TableContainer';
import { Input, Pagination } from '@/Components/UI';

export default function DashboardRecentRegistrations({
    isEventMode,
    activeEvent,
    latestRegistrations = { data: [], links: [], from: 1, to: 1, total: 0, current_page: 1, last_page: 1 },
    searchTerm = '',
    setSearchTerm,
    handleSearch,
    handleSearchReset,
    handlePageChange,
    setSelectedRegistration,
    formatRupiah,
    onRefresh,
    isUpdating = false,
    hasError = false,
    appliedSearch = '',
}) {
    return (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden mb-6">
            {/* Table Header / Toolbar */}
            <div className="p-5 md:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h2 className="font-sans text-base md:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                            Registrasi Kontingen Terbaru
                        </h2>
                        <span className="text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
                            {latestRegistrations.total || 0} berkas
                        </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {isEventMode
                            ? `Daftar berkas pendaftaran kontingen yang masuk pada ${activeEvent?.name}`
                            : 'Daftar berkas kontingen terbaru lintas kejuaraan di sistem'}
                    </p>
                </div>

                <form onSubmit={handleSearch} className="min-w-0 md:w-auto">
                    <fieldset disabled={isUpdating} className="flex min-w-0 flex-wrap items-center gap-2">
                        <div className="min-w-0 basis-full sm:basis-auto sm:w-52">
                            <label htmlFor="dashboard-registration-search" className="sr-only">Cari registrasi kontingen</label>
                            <Input
                                id="dashboard-registration-search"
                                value={searchTerm}
                                onChange={(event) => setSearchTerm(event.target.value)}
                                placeholder="Cari kontingen, nomor..."
                                iconLeft={<i className="fa-solid fa-magnifying-glass" aria-hidden="true" />}
                                clearable
                                onClear={handleSearchReset}
                                size="sm"
                            />
                        </div>

                        <button
                            type="submit"
                            className="inline-flex min-h-11 items-center rounded-xl bg-[#b42318] px-4 text-sm font-semibold text-white hover:bg-[#912018] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b42318] disabled:opacity-60"
                        >
                            Cari
                        </button>
                        <button
                            type="button"
                            onClick={onRefresh}
                            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b42318] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                            title="Segarkan data registrasi"
                            aria-label="Segarkan data registrasi"
                        >
                            <i className="fa-solid fa-rotate-right text-[11px]" aria-hidden="true" />
                            <span>Segarkan</span>
                        </button>
                    </fieldset>
                </form>
            </div>

            {isUpdating && <p role="status" className="px-5 py-2 text-sm text-slate-600 dark:text-slate-300">Memperbarui registrasi…</p>}
            {hasError && <p role="alert" className="px-5 py-2 text-sm text-rose-700 dark:text-rose-300">Registrasi belum dapat diperbarui. Ulangi pencarian atau segarkan daftar.</p>}

            {/* Table Content */}
            <div aria-busy={isUpdating}>
                <TableContainer ariaLabel="Tabel pendaftaran kontingen terbaru">
                    <table className="responsive-data-table whitespace-nowrap w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/70 dark:bg-slate-800/70 border-b border-slate-200/80 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider whitespace-nowrap">
                                <th scope="col" className="py-3 px-4 text-center w-12">#</th>
                                <th scope="col" className="py-3 px-4 min-w-[240px]">Kontingen</th>
                                <th scope="col" className="py-3 px-4 min-w-[140px]">Wilayah / Kota</th>
                                <th scope="col" className="py-3 px-4 min-w-[120px]">Tanggal Masuk</th>
                                <th scope="col" className="py-3 px-4 min-w-[130px]">Total Biaya</th>
                                <th scope="col" className="py-3 px-4 text-center w-32">Status</th>
                                <th scope="col" className="py-3 px-4 text-center w-20">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                            {latestRegistrations.data?.length > 0 ? (
                                latestRegistrations.data.map((reg, idx) => (
                                    <tr
                                        key={reg.id}
                                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group"
                                    >
                                        {/* Row Index */}
                                        <td className="py-3.5 px-4 text-center text-slate-400 dark:text-slate-500 font-mono text-[11px] whitespace-nowrap tabular-nums">
                                            {(latestRegistrations.from || 1) + idx}
                                        </td>

                                        {/* Kontingen */}
                                        <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-white">
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className="w-8 h-8 rounded-lg bg-[#c0392b]/10 text-[#c0392b] dark:bg-[#c0392b]/20 dark:text-[#f0c060] font-bold text-xs flex items-center justify-center shrink-0 border border-[#c0392b]/20"
                                                >
                                                    {(reg.contingent?.name || 'K').substring(0, 2).toUpperCase()}
                                                </div>
                                                <div className="min-w-0">
                                                    <button
                                                        type="button"
                                                        disabled={isUpdating}
                                                        onClick={() => setSelectedRegistration(reg)}
                                                        className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm group-hover:text-[#c0392b] dark:group-hover:text-[#f0c060] transition-colors cursor-pointer truncate text-left"
                                                    >
                                                        {reg.contingent?.name || 'Kontingen'}
                                                    </button>
                                                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5 flex items-center gap-1 tabular-nums">
                                                        <i className="fa-solid fa-hashtag text-[8px] opacity-70" aria-hidden="true" />
                                                        <span>{reg.registration_number}</span>
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        {/* Wilayah / Kota */}
                                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-medium whitespace-nowrap">
                                            <div className="flex items-center gap-1.5">
                                                <i className="fa-solid fa-location-dot text-[11px] text-[#c0392b]/80 shrink-0" aria-hidden="true" />
                                                <span className="truncate">{reg.contingent?.city || '-'}</span>
                                            </div>
                                        </td>

                                        {/* Tanggal */}
                                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap font-medium tabular-nums">
                                            <span>{reg.created_at}</span>
                                        </td>

                                        {/* Total Tagihan */}
                                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                                            {reg.is_paid === false ? (
                                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">Gratis</span>
                                            ) : (
                                                formatRupiah(reg.final_amount)
                                            )}
                                        </td>

                                        {/* Status Badge */}
                                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                            {reg.status === 'verified' ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                                                    Disetujui
                                                </span>
                                            ) : reg.status === 'pending' ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                                                    Pending
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" aria-hidden="true" />
                                                    {reg.status || 'Ditolak'}
                                                </span>
                                            )}
                                        </td>

                                        {/* Action Button */}
                                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                            <button
                                                type="button"
                                                disabled={isUpdating}
                                                onClick={() => setSelectedRegistration(reg)}
                                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:border-[#b42318] hover:bg-[#b42318] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b42318] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                                title="Lihat Rincian Registrasi"
                                                aria-label="Lihat Rincian Registrasi"
                                            >
                                                <i className="fa-solid fa-eye text-xs" aria-hidden="true" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                                        <i className="fa-solid fa-inbox text-2xl mb-2 block opacity-40" aria-hidden="true" />
                                        {appliedSearch ? 'Tidak ada berkas yang cocok dengan pencarian.' : 'Belum ada berkas registrasi.'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </TableContainer>

                {/* Pagination Controls */}
                {latestRegistrations.total > 0 && (
                    <fieldset disabled={isUpdating} className="min-w-0">
                        <Pagination
                        pagination={latestRegistrations}
                        label="registrasi"
                        onPageChange={handlePageChange}
                        />
                    </fieldset>
                )}
            </div>
        </div>
    );
}
