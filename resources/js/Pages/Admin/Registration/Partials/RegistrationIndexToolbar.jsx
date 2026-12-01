import React from 'react';
import Button from '@/Components/UI/Elements/Button';
import Input from '@/Components/UI/Forms/Input';

const tabs = [
    ['all', 'Semua', 'total_registrations'],
    ['pending', 'Menunggu', 'pending_count'],
    ['verified', 'Terverifikasi', 'verified_count'],
    ['rejected', 'Perlu revisi', 'rejected_count'],
];

export default function RegistrationIndexToolbar({
    statusFilter = 'all',
    search = '',
    perPage = 25,
    stats = {},
    setSearch,
    submitSearch,
    filterFailed = false,
    handleStatusTab,
    handlePerPageChange,
    isFiltering = false,
}) {
    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900" aria-label="Filter registrasi">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div className="min-w-0">
                    <p className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-300">Status berkas</p>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih status registrasi">
                        {tabs.map(([value, label, countKey]) => (
                            <button
                                key={value}
                                type="button"
                                onClick={() => handleStatusTab(value)}
                                aria-pressed={statusFilter === value}
                                className={`inline-flex min-h-11 shrink-0 items-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b42318] ${statusFilter === value
                                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-950'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white'}`}
                            >
                                {label} <span className="ml-1.5 tabular-nums opacity-75">{stats[countKey] || 0}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-[minmax(0,22rem)_auto]">
                    <form role="search" aria-label="Cari berkas registrasi" onSubmit={(event) => { event.preventDefault(); submitSearch(); }}>
                        <label htmlFor="registration-index-search" className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">Cari berkas</label>
                        <div className="flex min-w-0 items-center gap-2">
                            <Input
                                id="registration-index-search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Nomor, kontingen, kota, atau manajer"
                                iconLeft={<i className="fa-solid fa-magnifying-glass" aria-hidden="true" />}
                                clearable
                                onClear={() => setSearch('')}
                                containerClassName="min-w-0 flex-1"
                            />
                            <Button type="submit" size="sm" className="min-h-11 shrink-0" disabled={isFiltering}>Cari</Button>
                        </div>
                    </form>

                    <label className="grid gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                        Per halaman
                        <select
                            value={perPage}
                            onChange={(event) => handlePerPageChange(event.target.value)}
                            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 focus:border-[#b42318] focus:outline-none focus:ring-2 focus:ring-[#b42318]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                        >
                            {[10, 25, 50, 100].map((value) => <option key={value} value={value}>{value}</option>)}
                        </select>
                    </label>
                </div>
            </div>

            <p className="mt-3 min-h-4 text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
                {isFiltering && 'Memperbarui daftar…'}
            </p>
            {filterFailed && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Daftar belum dapat diperbarui. Ulangi pencarian atau filter.</p>}
        </section>
    );
}
