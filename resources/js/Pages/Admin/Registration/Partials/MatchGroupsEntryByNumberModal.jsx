import React from 'react';
import Modal from '@/Components/UI/Overlays/Modal';
import Button from '@/Components/UI/Elements/Button';
import Badge from '@/Components/UI/Elements/Badge';
import Input from '@/Components/UI/Forms/Input';
import Skeleton from '@/Components/UI/Feedback/Skeleton';

export default function MatchGroupsEntryByNumberModal({
    isOpen,
    onClose,
    registration,
    selectedCategoryIds = [],
    entryType = 'all',
    onEntryTypeChange,
    entrySearch = '',
    onEntrySearchChange,
    filteredModalCategories = [],
    usedCategoryIds,
    onToggleCategoryId,
    onSelectAllVisible,
    onDeselectAllVisible,
    onSave,
    isSaving = false,
    isLoading = false,
    loadError = false,
    onRetry,
}) {
    if (!isOpen) return null;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            size="3xl"
            title="Entry by Number (Centang Nomor Pertandingan)"
            subtitle={
                registration
                    ? `Pilih dan centang seluruh nomor pertandingan yang akan diikuti oleh kontingen ${registration.contingent?.name || ''}.`
                    : ''
            }
            footer={(
                <div className="flex w-full items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                        <span className="font-bold text-slate-900 dark:text-white font-mono">{selectedCategoryIds.length}</span> nomor terpilih
                    </p>
                    <div className="flex items-center gap-2">
                        <Button
                            pill
                            variant="outline"
                            size="md"
                            type="button"
                            onClick={onClose}
                            disabled={isSaving}
                        >
                            Batal
                        </Button>
                        <Button
                            pill
                            variant="primary"
                            size="md"
                            type="button"
                            onClick={onSave}
                            disabled={isSaving || isLoading || loadError || selectedCategoryIds.length === 0}
                            loading={isSaving}
                            iconLeft={<i className="fa-solid fa-check text-xs" />}
                        >
                            Simpan Entry by Number
                        </Button>
                    </div>
                </div>
            )}
        >
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-1 rounded-full border border-slate-200/80 bg-slate-100 p-1 text-xs">
                        {[
                            ['all', 'Semua Nomor'],
                            ['randori', 'Randori'],
                            ['embu', 'Embu'],
                        ].map(([val, label]) => (
                            <button
                                key={val}
                                type="button"
                                onClick={() => onEntryTypeChange(val)}
                                className={`rounded-full px-3 py-1 font-semibold transition cursor-pointer ${
                                    entryType === val
                                        ? 'bg-slate-900 text-white shadow-2xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Button
                            pill
                            variant="outline"
                            size="xs"
                            type="button"
                            onClick={onSelectAllVisible}
                        >
                            Centang Semua
                        </Button>
                        <Button
                            pill
                            variant="ghost"
                            size="xs"
                            type="button"
                            onClick={onDeselectAllVisible}
                        >
                            Batal Centang
                        </Button>
                    </div>
                </div>

                <div>
                    <Input
                        type="search"
                        size="sm"
                        placeholder="Cari nomor pertandingan, kelas berat, kelompok umur..."
                        value={entrySearch}
                        onChange={(e) => onEntrySearchChange(e.target.value)}
                        iconLeft={<i className="fa-solid fa-magnifying-glass text-slate-400" />}
                        containerClassName="w-full"
                    />
                </div>

                <div className="max-h-[26rem] divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 scrollbar-thin">
                    {filteredModalCategories.map((cat) => {
                        const isChecked = selectedCategoryIds.includes(cat.id);
                        const isCurrentlyRegistered = usedCategoryIds?.has(cat.id);

                        return (
                            <label
                                key={cat.id}
                                className={`flex cursor-pointer items-center justify-between gap-3 p-3.5 transition hover:bg-slate-50/75 dark:hover:bg-slate-800/40 ${
                                    isChecked ? 'bg-red-50/40 dark:bg-red-950/20' : ''
                                }`}
                            >
                                <div className="flex items-start gap-3 min-w-0">
                                    <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => onToggleCategoryId(cat.id)}
                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-[#c2272d] focus:ring-[#c2272d]"
                                    />
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <Badge
                                                variant={cat.type === 'randori' ? 'gold' : 'red'}
                                                size="sm"
                                            >
                                                {cat.type}
                                            </Badge>
                                            {cat.gender && (
                                                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                                                    {cat.gender === 'male' ? 'Putra' : cat.gender === 'female' ? 'Putri' : 'Campuran'}
                                                </span>
                                            )}
                                            {cat.ageCategory && (
                                                <span className="rounded-full bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                                    {cat.ageCategory.name}
                                                </span>
                                            )}
                                        </div>
                                        <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">{cat.name}</p>
                                        <p className="text-[10px] text-slate-400 mt-0.5">
                                            {cat.type === 'randori' && cat.min_weight && cat.max_weight
                                                ? `${cat.min_weight} kg – ${cat.max_weight} kg`
                                                : cat.type === 'embu'
                                                ? `Maks ${cat.max_athletes_per_team} kenshi per tim`
                                                : 'Sesuai regulasi'}
                                        </p>
                                    </div>
                                </div>
                                <div className="shrink-0 text-right">
                                    {isCurrentlyRegistered ? (
                                        <Badge variant="green" size="sm" dot>
                                            Terdaftar
                                        </Badge>
                                    ) : (
                                        <span className="text-[10px] text-slate-400">Belum masuk</span>
                                    )}
                                </div>
                            </label>
                        );
                    })}
                    {loadError && (
                        <div role="alert" className="space-y-2 text-sm text-rose-700 dark:text-rose-300">
                            <p>Pilihan nomor belum dapat dimuat.</p>
                            <Button type="button" variant="outline" size="sm" onClick={onRetry}>Coba lagi</Button>
                        </div>
                    )}
                    {isLoading && !loadError && (
                        <div role="status">
                            <span className="sr-only">Memuat pilihan nomor pertandingan</span>
                            <Skeleton className="h-11 w-full motion-reduce:animate-none" />
                        </div>
                    )}
                    {!isLoading && !loadError && filteredModalCategories.length === 0 && (
                        <p className="p-8 text-center text-xs text-slate-400">
                            Tidak ada nomor pertandingan yang sesuai pencarian atau filter.
                        </p>
                    )}
                </div>
            </div>
        </Modal>
    );
}
