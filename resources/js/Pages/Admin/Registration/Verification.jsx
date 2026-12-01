import React, { useEffect, useState, useMemo } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import AlertConfirm from '@/Components/UI/Feedback/AlertConfirm';
import VerificationHeader from './Partials/VerificationHeader';
import VerificationStats from './Partials/VerificationStats';
import VerificationToolbar from './Partials/VerificationToolbar';
import VerificationTable from './Partials/VerificationTable';
import VerificationAddCategoryModal from './Partials/VerificationAddCategoryModal';
import VerificationSkeleton from './Partials/VerificationSkeleton';

export default function RegistrationVerification({
    athletes,
    contingents = [],
    stats = {},
    filters = {},
    activeEvent,
    eventOptions = [],
    matchCategories,
    maxMatchCategoriesPerAthlete,
    canManageMatchEntries = false,
    canDeleteMatchCategory = false,
}) {
    const { auth } = usePage().props;
    const canDelete = Boolean(
        canDeleteMatchCategory ||
        auth?.user?.roles?.some((role) => ['Super Admin', 'Admin'].includes(role))
    );

    const [isEventSwitching, setIsEventSwitching] = useState(false);
    const [search, setSearch] = useState(filters.search || '');
    const contingentFilter = filters.contingent_id || '';
    const [isFiltering, setIsFiltering] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [categoriesFailed, setCategoriesFailed] = useState(false);
    const [entryAthlete, setEntryAthlete] = useState(null);
    const [removingEntry, setRemovingEntry] = useState(null);
    const [removing, setRemoving] = useState(false);
    const [removeError, setRemoveError] = useState('');

    const entryForm = useForm({
        event_match_category_id: '',
        event_id: activeEvent?.id || '',
    });

    useEffect(() => {
        entryForm.setData('event_id', activeEvent?.id || '');
    }, [activeEvent?.id]);

    useEffect(() => setSearch(filters.search || ''), [filters.search, activeEvent?.id]);

    const showLoadError = () => {
        setLoadError('Daftar belum dapat dimuat. Coba ulangi pilihan Anda.');
        return false;
    };

    const visit = (changes = {}, page = 1) => {
        router.get('/admin/pendaftaran/verifikasi', {
            event_id: activeEvent?.id,
            search,
            contingent_id: contingentFilter,
            category_type: filters.category_type || '',
            ...changes,
            page,
        }, {
            only: ['athletes', 'filters'],
            preserveState: true,
            preserveScroll: true,
            replace: true,
            showProgress: false,
            onStart: () => { setIsFiltering(true); setLoadError(''); },
            onFinish: () => setIsFiltering(false),
            onNetworkError: showLoadError,
            onHttpException: (response) => response.status >= 500 ? showLoadError() : undefined,
        });
    };

    const handleEventChange = (eventId) => {
        router.get('/admin/pendaftaran/verifikasi', { event_id: eventId }, {
            showProgress: false,
            onStart: () => {
                setLoadError('');
                setEntryAthlete(null);
                setRemovingEntry(null);
                setIsEventSwitching(true);
            },
            onNetworkError: showLoadError,
            onHttpException: (response) => response.status >= 500 ? showLoadError() : undefined,
            onFinish: () => setIsEventSwitching(false),
        });
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        visit();
    };

    const handleContingentChange = (cid) => visit({ contingent_id: cid });

    const loadMatchCategories = () => {
        const fail = () => {
            setCategoriesFailed(true);
            return false;
        };

        router.reload({
            only: ['matchCategories'],
            preserveErrors: true,
            preserveUrl: true,
            onStart: () => setCategoriesFailed(false),
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
            onSuccess: (page) => setCategoriesFailed(!Array.isArray(page.props.matchCategories)),
        });
    };

    const openMatchCategoryModal = (athlete) => {
        setEntryAthlete(athlete);
        entryForm.reset('event_match_category_id');
        entryForm.clearErrors();
        if (!Array.isArray(matchCategories)) loadMatchCategories();
    };

    const safeMatchCategories = useMemo(() => {
        return Array.isArray(matchCategories) ? matchCategories : [];
    }, [matchCategories]);

    const eligibleCategories = useMemo(() => {
        if (!entryAthlete) return [];
        const registeredCategoryIds = (entryAthlete.match_categories || []).map((entry) => entry.category_id);

        return safeMatchCategories.filter((category) => {
            if (registeredCategoryIds.includes(category.id)) return false;
            if (category.min_weight !== null && (!entryAthlete.weight || Number(entryAthlete.weight) < category.min_weight)) return false;
            if (category.max_weight !== null && (!entryAthlete.weight || Number(entryAthlete.weight) > category.max_weight)) return false;
            return true;
        });
    }, [entryAthlete, safeMatchCategories]);

    const submitMatchCategory = (event) => {
        event.preventDefault();
        if (!entryAthlete) return;

        entryForm.post(`/admin/pendaftaran/verifikasi/${entryAthlete.id}/match-category`, {
            preserveScroll: true,
            onSuccess: () => {
                setEntryAthlete(null);
                entryForm.reset('event_match_category_id');
            },
        });
    };

    const removeMatchCategory = (athlete, entry) => {
        if (!canDelete) return;
        setRemoveError('');
        setRemovingEntry({ athlete, entry });
    };

    const confirmRemoveMatchCategory = () => {
        if (!removingEntry || removing || !canDelete) return;
        setRemoving(true);
        setRemoveError('');
        router.delete(`/admin/pendaftaran/verifikasi/${removingEntry.athlete.id}/match-category/${removingEntry.entry.id}?event_id=${activeEvent?.id || ''}`, {
            preserveScroll: true,
            onSuccess: () => setRemovingEntry(null),
            onError: (errors) => setRemoveError(Object.values(errors).flat().join(' ')),
            onFinish: () => setRemoving(false),
        });
    };

    return (
        <AdminLayout title="Verifikasi Atlet & Berkas">
            <Head title="Verifikasi Atlet | Smart Perkemi" />

            {isEventSwitching ? (
                <VerificationSkeleton />
            ) : (
                <div className="space-y-6 pb-12">
                    <VerificationHeader
                        activeEvent={activeEvent}
                        eventOptions={eventOptions}
                        contingentFilter={contingentFilter}
                        search={filters.search || ''}
                        categoryType={filters.category_type || ''}
                        handleEventChange={handleEventChange}
                    />

                    <VerificationStats stats={stats} />

                    <VerificationToolbar
                        contingents={contingents}
                        contingentFilter={contingentFilter}
                        onContingentChange={handleContingentChange}
                        categoryType={filters.category_type || ''}
                        onCategoryTypeChange={(val) => visit({ category_type: val || '' })}
                        search={search}
                        onSearchChange={setSearch}
                        onSearchSubmit={handleSearchSubmit}
                    />

                    {isFiltering && <p role="status" className="text-sm text-slate-600 dark:text-slate-400">Memperbarui daftar atlet…</p>}
                    {loadError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{loadError}</p>}
                    <div inert={isFiltering} aria-busy={isFiltering}>
                    <VerificationTable
                        athletes={athletes}
                        canDelete={canDelete}
                        canManageMatchEntries={canManageMatchEntries}
                        maxMatchCategoriesPerAthlete={maxMatchCategoriesPerAthlete}
                        onOpenAddCategoryModal={openMatchCategoryModal}
                        onRemoveCategory={removeMatchCategory}
                        onPageChange={(page) => visit({ search: filters.search || '' }, page)}
                    />
                    </div>

                    <VerificationAddCategoryModal
                        isOpen={entryAthlete !== null}
                        onClose={() => setEntryAthlete(null)}
                        entryAthlete={entryAthlete}
                        entryForm={entryForm}
                        onSubmit={submitMatchCategory}
                        eligibleCategories={eligibleCategories}
                        isLoadingCategories={!Array.isArray(matchCategories)}
                        categoriesFailed={categoriesFailed}
                        onRetryCategories={loadMatchCategories}
                        maxMatchCategoriesPerAthlete={maxMatchCategoriesPerAthlete}
                    />
                </div>
            )}

            <AlertConfirm
                isOpen={Boolean(removingEntry)}
                title="Hapus nomor pertandingan?"
                message={`Hapus ${removingEntry?.entry.name || 'nomor ini'} dari daftar pertandingan ${removingEntry?.athlete.name || 'atlet'}?`}
                confirmText="Hapus nomor"
                isLoading={removing}
                error={removeError}
                onConfirm={confirmRemoveMatchCategory}
                onCancel={() => { if (!removing) setRemovingEntry(null); }}
            />
        </AdminLayout>
    );
}
