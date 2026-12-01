import React, { useEffect, useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import Pagination from '@/Components/UI/Navigation/Pagination';
import WeighInHeader from './Partials/WeighInHeader';
import WeighInStats from './Partials/WeighInStats';
import WeighInToolbar from './Partials/WeighInToolbar';
import WeighInTable from './Partials/WeighInTable';
import WeighInLockModals from './Partials/WeighInLockModals';
import WeighInFloatingBar from './Partials/WeighInFloatingBar';
import { useWeighInState } from './Partials/useWeighInState';

export default function WeighIn({
    activeEvent = null,
    event = null,
    categories = [],
    selectedCategory = null,
    entries = [],
    entriesPagination,
    categoryStats = null,
    overallStats = null,
    filters = {},
    canManageWeighIn = false,
    isSuperOrAdmin = false,
}) {
    const { flash = {} } = usePage().props;
    const currentEvent = activeEvent || event;

    const selectedCategoryId = filters.category_id || selectedCategory?.id || '';
    const [searchTerm, setSearchTerm] = useState(filters.search || '');
    const statusFilter = filters.status || '';
    const [isFiltering, setIsFiltering] = useState(false);
    const [filterError, setFilterError] = useState('');

    useEffect(() => setSearchTerm(filters.search || ''), [filters.search, currentEvent?.id]);
    const [lockModalOpen, setLockModalOpen] = useState(false);
    const [unlockModalOpen, setUnlockModalOpen] = useState(false);
    const [isLocking, setIsLocking] = useState(false);
    const [lockError, setLockError] = useState('');

    const {
        weights,
        setWeights,
        setNotes,
        savingId,
        isBatchSaving,
        dirtyCount,
        saveError,
        isEntryDirty,
        getRowWeight,
        getRowNotes,
        handleSaveEntry,
        handleBatchSave,
        discardChanges,
    } = useWeighInState(entries, currentEvent?.id);
    const isSaving = Boolean(savingId) || isBatchSaving;
    const isBusy = isFiltering || isSaving || isLocking;

    const stats = categoryStats || overallStats || {
        total: 0,
        weighed: 0,
        passed: 0,
        overweight: 0,
        underweight: 0,
        disqualified: 0,
        failed_total: 0,
        pending: 0,
    };

    const visit = (overrides = {}) => {
        if (isBusy) return;
        if (dirtyCount > 0) {
            setFilterError('Simpan atau batalkan perubahan timbang sebelum mengganti filter atau halaman.');
            return;
        }

        const fail = () => {
            setFilterError('Daftar timbang belum dapat dimuat. Coba ulangi pilihan Anda.');
            return false;
        };

        router.get('/admin/pertandingan/timbang-badan', {
            event_id: currentEvent?.id,
            category_id: selectedCategoryId || undefined,
            search: filters.search || undefined,
            status: statusFilter || undefined,
            ...overrides,
        }, {
            only: ['entries', 'entriesPagination', 'filters', 'selectedCategory', 'categoryStats'],
            preserveState: true,
            preserveScroll: true,
            showProgress: false,
            onStart: () => { setFilterError(''); setIsFiltering(true); },
            onFinish: () => setIsFiltering(false),
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
        });
    };

    const handleSearch = (event) => {
        event.preventDefault();
        visit({ search: searchTerm || undefined });
    };

    const calculatePreviewStatus = (val, min, max) => {
        const num = Number(val);
        if (!Number.isFinite(num) || num < 20 || num > 200) return null;
        if (max !== null && num > max) return 'overweight';
        if (min !== null && min > 0 && num < min) return 'underweight';
        return 'passed';
    };

    const handleToggleLock = () => {
        if (!selectedCategory || !canManageWeighIn || isBusy || dirtyCount > 0) return;
        if (selectedCategory.is_locked && !isSuperOrAdmin) return;

        setLockError('');
        setIsLocking(true);
        const action = selectedCategory.is_locked ? 'unlock' : 'lock';
        const fail = () => {
            setLockError('Perubahan kunci belum dapat dikonfirmasi. Coba lagi.');
            return false;
        };

        router.post(
            `/admin/pertandingan/timbang-badan/category/${selectedCategory.id}/${action}`,
            { event_id: currentEvent?.id },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setLockModalOpen(false);
                    setUnlockModalOpen(false);
                },
                onError: (errors) => setLockError(Object.values(errors).flat()[0] || 'Status kunci belum berubah.'),
                onNetworkError: fail,
                onHttpException: (response) => response.status >= 500 ? fail() : undefined,
                onFinish: () => setIsLocking(false),
            }
        );
    };

    const categoryOptions = useMemo(() => [
        { value: 'all', label: 'Semua Nomor Randori' },
        ...categories.map((cat) => ({
            value: cat.id,
            label: cat.name,
            sublabel: `${cat.min_weight ? `${cat.min_weight} - ` : ''}${cat.max_weight || 'Bebas'} kg${cat.is_locked ? ' · [Terkunci]' : ''}`,
        })),
    ], [categories]);

    return (
        <AdminLayout title="Penimbangan Badan Hari-H">
            <Head title={`Penimbangan Badan Hari-H · ${currentEvent?.name || 'Smart Perkemi'}`} />

            <div className="space-y-6 pb-28 sm:pb-20">
                    <WeighInHeader
                        currentEvent={currentEvent}
                        selectedCategory={selectedCategory}
                    />

                    {(flash.success || flash.error) && (
                        <div
                            role="status"
                            className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
                                flash.error
                                    ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300'
                            }`}
                        >
                            {flash.error || flash.success}
                        </div>
                    )}

                    <WeighInStats stats={stats} />

                    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xs" aria-labelledby="weighin-list-title">
                        <WeighInToolbar
                            selectedCategory={selectedCategory}
                            categoryOptions={categoryOptions}
                            selectedCategoryId={selectedCategoryId}
                            onCategoryChange={(category_id) => visit({ category_id })}
                            searchTerm={searchTerm}
                            onSearchTermChange={setSearchTerm}
                            onSearchSubmit={handleSearch}
                            statusFilter={statusFilter}
                            onStatusFilterChange={(status) => visit({ status: status || undefined })}
                            dirtyCount={dirtyCount}
                            currentEvent={currentEvent}
                            canManage={canManageWeighIn}
                            canUnlock={isSuperOrAdmin}
                            isBusy={isBusy}
                            isCategoryLocked={Boolean(selectedCategory?.is_locked)}
                            onOpenLockModal={() => { setLockError(''); setLockModalOpen(true); }}
                            onOpenUnlockModal={() => { setLockError(''); setUnlockModalOpen(true); }}
                        />

                        {isFiltering && <p role="status" className="px-4 py-2 text-sm text-slate-600 dark:text-slate-400">Memperbarui daftar penimbangan…</p>}
                        {saveError && <p role="alert" className="px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{saveError}</p>}
                        {filterError && <p role="alert" className="px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{filterError}</p>}
                        <div inert={isFiltering} aria-busy={isFiltering}>
                        <WeighInTable
                            entries={entries}
                            getRowWeight={getRowWeight}
                            getRowNotes={getRowNotes}
                            onWeightChange={(id, val) => setWeights((prev) => ({ ...prev, [id]: val }))}
                            onNotesChange={(id, val) => setNotes((prev) => ({ ...prev, [id]: val }))}
                            onSaveEntry={handleSaveEntry}
                            savingId={savingId}
                            isBusy={isBusy}
                            isEntryDirty={isEntryDirty}
                            calculatePreviewStatus={calculatePreviewStatus}
                            canManage={canManageWeighIn}
                            isWeightEdited={(id) => weights[id] !== undefined}
                            firstRow={entriesPagination?.from ?? 1}
                        />
                        <Pagination pagination={entriesPagination} label="entri timbang" onPageChange={(page) => visit({ page })} disabled={isBusy} />
                        </div>
                    </section>
            </div>

            <WeighInLockModals
                lockModalOpen={lockModalOpen}
                onCloseLockModal={() => !isLocking && setLockModalOpen(false)}
                unlockModalOpen={unlockModalOpen}
                onCloseUnlockModal={() => !isLocking && setUnlockModalOpen(false)}
                selectedCategory={selectedCategory}
                isLocking={isLocking}
                onToggleLock={handleToggleLock}
                lockError={lockError}
            />

            <WeighInFloatingBar
                dirtyCount={dirtyCount}
                isBatchSaving={isBatchSaving}
                busy={isBusy}
                onBatchSave={handleBatchSave}
                onDiscard={() => {
                    if (confirm('Batalkan seluruh perubahan yang belum disimpan?')) {
                        discardChanges();
                        setFilterError('');
                    }
                }}
            />
        </AdminLayout>
    );
}
