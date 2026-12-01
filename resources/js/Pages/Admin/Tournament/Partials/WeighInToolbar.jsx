import React from 'react';
import Button from '@/Components/UI/Elements/Button';
import Combobox from '@/Components/UI/Forms/Combobox';
import Input from '@/Components/UI/Forms/Input';

export default function WeighInToolbar({
    selectedCategory = null,
    categoryOptions = [],
    selectedCategoryId = '',
    onCategoryChange,
    searchTerm = '',
    onSearchTermChange,
    onSearchSubmit,
    statusFilter = '',
    onStatusFilterChange,
    dirtyCount = 0,
    currentEvent = null,
    isCategoryLocked = false,
    onOpenLockModal,
    onOpenUnlockModal,
    canManage = false,
    canUnlock = false,
    isBusy = false,
}) {
    return (
        <div className="border-b border-slate-100 dark:border-slate-800">
            {/* Category Banner & Action Header */}
            <div className="flex flex-col gap-4 bg-slate-50/70 dark:bg-slate-800/40 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 dark:border-slate-800">
                <div>
                    <h2 id="weighin-list-title" className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                        {selectedCategory ? selectedCategory.name : 'Semua Nomor Tanding Randori'}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {selectedCategory ? (
                            <>
                                Batas Kelas: <strong className="text-slate-800 dark:text-slate-200">{selectedCategory.min_weight ? `${selectedCategory.min_weight} kg` : '0 kg'} – {selectedCategory.max_weight ? `${selectedCategory.max_weight} kg` : 'Bebas'}</strong>
                                {selectedCategory.gender && <span> · Gender: <strong>{selectedCategory.gender === 'male' ? 'Putra' : 'Putri'}</strong></span>}
                                {isCategoryLocked && (
                                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-rose-100 dark:bg-rose-950/40 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                                        <i className="fa-solid fa-lock text-[9px]" /> Sesi Terkunci
                                    </span>
                                )}
                            </>
                        ) : (
                            'Pilih salah satu kelas berat randori untuk memfilter kenshi atau mengunci sesi timbang.'
                        )}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {selectedCategory && (
                        <Button
                            as="a"
                            href={`/admin/pertandingan/timbang-badan/export?event_id=${currentEvent?.id || ''}&category_id=${selectedCategory.id}`}
                            target="_blank"
                            pill
                            variant="outline"
                            size="sm"
                            iconLeft={<i className="fa-solid fa-file-pdf text-rose-600" />}
                        >
                            Berita Acara
                        </Button>
                    )}

                    {selectedCategory && canManage && (!isCategoryLocked || canUnlock) && (
                        isCategoryLocked ? (
                            <Button
                                pill
                                variant="gold"
                                size="sm"
                                onClick={onOpenUnlockModal}
                                disabled={isBusy || dirtyCount > 0}
                                iconLeft={<i className="fa-solid fa-lock-open text-xs" />}
                            >
                                Buka Kunci Sesi
                            </Button>
                        ) : (
                            <Button
                                pill
                                variant="outline"
                                size="sm"
                                onClick={onOpenLockModal}
                                disabled={isBusy || dirtyCount > 0}
                                iconLeft={<i className="fa-solid fa-lock text-xs" />}
                            >
                                Kunci Sesi Kelas
                            </Button>
                        )
                    )}
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="space-y-3.5 p-4 sm:p-5">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="w-full lg:max-w-md">
                        <Combobox
                            disabled={isBusy}
                            label="Pilih Kelas Randori"
                            value={selectedCategoryId}
                            onChange={onCategoryChange}
                            options={categoryOptions}
                            placeholder="Pilih nomor pertandingan randori..."
                            clearable={false}
                        />
                    </div>

                    <form onSubmit={onSearchSubmit} className="flex w-full items-end gap-2 lg:max-w-sm">
                        <div className="flex-1">
                            <Input
                                type="search"
                                disabled={isBusy}
                                label="Pencarian Kenshi"
                                placeholder="Cari nama kenshi atau kontingen..."
                                value={searchTerm}
                                onChange={(e) => onSearchTermChange(e.target.value)}
                                iconLeft={<i className="fa-solid fa-magnifying-glass" />}
                            />
                        </div>
                        <Button type="submit" pill variant="dark" size="sm" data-viewer-allowed disabled={isBusy}>
                            Cari
                        </Button>
                    </form>
                </div>

                {/* Status Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs font-bold text-slate-500 mr-1">Status:</span>
                    {[
                        { id: '', label: 'Semua Status' },
                        { id: 'passed', label: 'Sah (Lolos)' },
                        { id: 'overweight', label: 'Overweight' },
                        { id: 'underweight', label: 'Underweight' },
                        { id: 'pending', label: 'Belum Ditimbang' },
                        { id: 'disqualified', label: 'Diskualifikasi' },
                    ].map((btn) => (
                        <button
                            key={btn.id}
                            type="button"
                            aria-pressed={statusFilter === btn.id}
                            disabled={isBusy}
                            onClick={() => onStatusFilterChange(btn.id)}
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer border ${
                                statusFilter === btn.id
                                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 shadow-2xs'
                                    : 'border-slate-200/80 bg-white dark:border-slate-700 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                            }`}
                        >
                            {btn.label}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
