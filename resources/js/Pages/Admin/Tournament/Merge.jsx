import ActionMenuDropdown from '@/Components/UI/Elements/ActionMenuDropdown';
import Button from '@/Components/UI/Elements/Button';
import Checkbox from '@/Components/UI/Forms/Checkbox';
import Combobox from '@/Components/UI/Forms/Combobox';
import Input from '@/Components/UI/Forms/Input';
import Modal from '@/Components/UI/Overlays/Modal';
import AdminLayout from '@/Layouts/AdminLayout';
import { Deferred, Head, Link, router } from '@inertiajs/react';
import { useDeferredValue, useMemo, useState } from 'react';

const statusOptions = [
    ['all', 'Semua'],
    ['under_quota', 'Perlu merge'],
    ['eligible', 'Memenuhi kuota'],
    ['merged', 'Sudah digabung'],
    ['inactive', 'Nonaktif'],
];

const MAX_MERGE_SOURCES = 50;
const mergeRequestError = 'Hasil penggabungan belum dapat dikonfirmasi. Muat ulang sebelum mencoba lagi.';

const mergeVisit = (setError) => {
    const fail = () => { setError(mergeRequestError); return false; };
    return {
        only: ['mergeBoard', 'flash', 'errors'],
        preserveScroll: true,
        onNetworkError: fail,
        onHttpException: (response) => response.status >= 500 ? fail() : undefined,
    };
};

const typeOptions = [
    ['all', 'Semua jenis'],
    ['embu', 'Embu'],
    ['randori', 'Randori'],
];

export default function TournamentMerge({ activeEvent, canManageMerge, drawingUrl, mergeBoard }) {
    return (
        <AdminLayout title="Merge Nomor Pertandingan">
            <Head title={`Merge Nomor Pertandingan · ${activeEvent?.name || 'Smart Perkemi'}`} />

            <div className="space-y-5 pb-12 font-sans text-slate-900 dark:text-slate-100">
                <PageHeader activeEvent={activeEvent} />

                <Deferred data="mergeBoard" fallback={<MergeBoardSkeleton />} rescue={<MergeBoardError />}>
                    {mergeBoard ? (
                        <MergeBoard
                            key={activeEvent?.id}
                            activeEvent={activeEvent}
                            board={mergeBoard}
                            canManageMerge={canManageMerge}
                            drawingUrl={drawingUrl}
                        />
                    ) : (
                        <MergeBoardError />
                    )}
                </Deferred>
            </div>
        </AdminLayout>
    );
}

function PageHeader({ activeEvent }) {
    return (
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 max-w-3xl">
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white md:text-3xl">
                    Penggabungan nomor pertandingan
                </h1>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    Periksa nomor yang belum memenuhi kuota, tentukan penggabungan, lalu lanjutkan ke penyusunan drawing.
                </p>
                {activeEvent && (
                    <p className="mt-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {activeEvent.name}{activeEvent.city ? `, ${activeEvent.city}` : ''}
                    </p>
                )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
                <ActionMenuDropdown
                    label="Menu aksi"
                    theme="dark"
                    menuHeader="Navigasi pertandingan"
                    icon={<i className="fa-solid fa-sliders text-xs text-white" aria-hidden="true" />}
                    items={[
                        activeEvent ? {
                            label: 'Pengaturan event dan kuota',
                            description: 'Ubah batas minimum peserta dan kontingen',
                            icon: <i className="fa-solid fa-gear text-amber-400" aria-hidden="true" />,
                            href: `/admin/master/event/${activeEvent.id}/detail`,
                            isLink: true,
                        } : null,
                        activeEvent ? {
                            label: 'Papan jadwal pertandingan',
                            description: 'Atur sesi dan alokasi court',
                            icon: <i className="fa-solid fa-calendar-days text-sky-400" aria-hidden="true" />,
                            href: `/admin/pertandingan/jadwal?event_id=${activeEvent.id}`,
                            isLink: true,
                        } : null,
                        activeEvent ? {
                            label: 'Penimbangan badan',
                            description: 'Kelola hasil timbang kenshi Randori',
                            icon: <i className="fa-solid fa-weight-scale text-violet-400" aria-hidden="true" />,
                            href: `/admin/pertandingan/timbang-badan?event_id=${activeEvent.id}`,
                            isLink: true,
                        } : null,
                    ].filter(Boolean)}
                />
            </div>
        </header>
    );
}

function MergeBoard({ activeEvent, board, canManageMerge, drawingUrl }) {
    const categories = board.categories || [];
    const summary = board.summary || {};
    const [selectedStatus, setSelectedStatus] = useState(null);
    const [typeFilter, setTypeFilter] = useState('all');
    const [search, setSearch] = useState('');
    const deferredSearch = useDeferredValue(search);
    const [currentPage, setCurrentPage] = useState(1);
    const [perPage, setPerPage] = useState(25);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [mergeTarget, setMergeTarget] = useState('');
    const [mergeError, setMergeError] = useState('');
    const [merging, setMerging] = useState(false);
    const [selectedSources, setSelectedSources] = useState([]);
    const [combinedName, setCombinedName] = useState('');
    const [combineErrors, setCombineErrors] = useState({});
    const [combining, setCombining] = useState(false);
    const [confirmCombined, setConfirmCombined] = useState(false);
    const [combinedToDelete, setCombinedToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState('');

    const isMutating = merging || combining || deleting;
    const statusFilter = selectedStatus ?? (summary.under_quota > 0 ? 'under_quota' : 'all');
    const selectedSourceCategories = useMemo(
        () => categories.filter((category) => category.can_merge_source && selectedSources.includes(category.id)),
        [categories, selectedSources],
    );
    const selectedSourceIds = selectedSourceCategories.map((category) => category.id);
    const selectedCount = selectedSourceIds.length;
    const selectedType = selectedSourceCategories[0]?.type_key;
    const combinedParticipants = selectedSourceCategories.reduce(
        (total, category) => total + category.participants_count,
        0,
    );

    const filteredCategories = useMemo(() => {
        const query = deferredSearch.trim().toLocaleLowerCase('id-ID');

        return categories.filter((category) => {
            const matchesStatus = statusFilter === 'all' || category.status === statusFilter;
            const matchesType = typeFilter === 'all' || category.type_key === typeFilter;
            const matchesSearch = query === ''
                || category.name.toLocaleLowerCase('id-ID').includes(query)
                || (category.merged_into?.name || '').toLocaleLowerCase('id-ID').includes(query);

            return matchesStatus && matchesType && matchesSearch;
        });
    }, [categories, deferredSearch, statusFilter, typeFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredCategories.length / perPage));
    const visiblePage = Math.min(currentPage, totalPages);
    const paginatedCategories = useMemo(() => {
        const start = (visiblePage - 1) * perPage;

        return filteredCategories.slice(start, start + perPage);
    }, [filteredCategories, perPage, visiblePage]);

    const setFilter = (setter, value) => {
        setter(value);
        setCurrentPage(1);
    };

    const toggleSource = (category) => {
        if (!canManageMerge || isMutating || !category.can_merge_source) return;
        const current = selectedSourceIds;
        if (current.includes(category.id)) {
            setSelectedSources(current.filter((id) => id !== category.id));
        } else if (current.length < MAX_MERGE_SOURCES && (!selectedType || selectedType === category.type_key)) {
            setSelectedSources([...current, category.id]);
        }
        setCombineErrors({});
    };

    const openMerge = (category) => {
        if (!canManageMerge || isMutating || !category.merge_targets.length) return;
        setSelectedCategory(category);
        setMergeTarget('');
        setMergeError('');
    };

    const executeMerge = () => {
        if (!canManageMerge || !selectedCategory || !mergeTarget || isMutating) return;

        router.post(`/admin/pertandingan/merge/${selectedCategory.id}`, {
            target_category_id: mergeTarget,
            event_id: activeEvent?.id,
        }, {
            ...mergeVisit(setMergeError),
            onStart: () => setMerging(true),
            onFinish: () => setMerging(false),
            onError: (errors) => setMergeError(errors.merge || errors.target_category_id || 'Nomor belum dapat digabungkan.'),
            onSuccess: () => {
                setSelectedCategory(null);
                setMergeTarget('');
                setMergeError('');
            },
        });
    };

    const reviewCombinedMerge = (event) => {
        event.preventDefault();
        if (!canManageMerge || selectedCount < 2 || !combinedName.trim() || isMutating) return;
        setCombineErrors({});
        setConfirmCombined(true);
    };

    const submitCombinedMerge = () => {
        if (!canManageMerge || selectedCount < 2 || !combinedName.trim() || isMutating) return;
        setCombineErrors({});

        router.post('/admin/pertandingan/merge/combine', {
            combined_name: combinedName,
            source_category_ids: selectedSourceIds,
            event_id: activeEvent?.id,
        }, {
            ...mergeVisit((message) => setCombineErrors({ merge: message })),
            onStart: () => setCombining(true),
            onFinish: () => setCombining(false),
            onError: setCombineErrors,
            onSuccess: () => {
                setConfirmCombined(false);
                setSelectedSources([]);
                setCombinedName('');
                setCombineErrors({});
            },
        });
    };

    const deleteCombinedMerge = () => {
        if (!canManageMerge || !combinedToDelete || isMutating) return;

        router.delete(`/admin/pertandingan/merge/combine/${combinedToDelete.id}?event_id=${activeEvent?.id || ''}`, {
            ...mergeVisit(setDeleteError),
            onStart: () => setDeleting(true),
            onFinish: () => setDeleting(false),
            onError: (errors) => setDeleteError(errors.merge || errors.combined_category || 'Merge belum dapat dibatalkan.'),
            onSuccess: () => {
                setCombinedToDelete(null);
                setDeleteError('');
            },
        });
    };

    return (
        <div className="space-y-5">
            <SummaryStrip summary={summary} />

            {summary.under_quota === 0 ? (
                <ReadyForDrawing drawingUrl={drawingUrl} total={summary.eligible} />
            ) : (
                <NeedsMergeNotice activeEvent={activeEvent} summary={summary} />
            )}

            {canManageMerge && summary.under_quota >= 2 && (
                <CombinedMergeForm
                    combinedName={combinedName}
                    combinedParticipants={combinedParticipants}
                    combining={combining}
                    errors={combineErrors}
                    onNameChange={(value) => {
                        setCombinedName(value);
                        setCombineErrors({});
                    }}
                    onSubmit={reviewCombinedMerge}
                    selectedCount={selectedCount}
                    selectedType={selectedType}
                />
            )}

            {canManageMerge && summary.under_quota === 1 && (
                <div className="border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
                    Hanya satu nomor yang perlu ditangani. Gunakan tindakan <strong>Gabungkan</strong> pada nomor tersebut untuk memilih target yang kompatibel.
                </div>
            )}

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900" aria-labelledby="category-list-title">
                <CategoryToolbar
                    counts={summary}
                    onSearchChange={(value) => setFilter(setSearch, value)}
                    onStatusChange={(value) => setFilter(setSelectedStatus, value)}
                    onTypeChange={(value) => setFilter(setTypeFilter, value)}
                    search={search}
                    statusFilter={statusFilter}
                    typeFilter={typeFilter}
                />

                <div className="sr-only" id="category-list-title">Daftar nomor pertandingan</div>
                {paginatedCategories.length === 0 ? (
                    <EmptyCategories hasQuery={search.trim() !== '' || statusFilter !== 'all' || typeFilter !== 'all'} />
                ) : (
                    <>
                        <CategoryTable
                            canManageMerge={canManageMerge}
                            categories={paginatedCategories}
                            onDelete={(category) => {
                                if (isMutating) return;
                                setCombinedToDelete(category);
                                setDeleteError('');
                            }}
                            onMerge={openMerge}
                            onToggleSource={toggleSource}
                            selectedSources={selectedSourceIds}
                            selectedType={selectedType}
                        />
                        <CategoryMobileList
                            canManageMerge={canManageMerge}
                            categories={paginatedCategories}
                            onDelete={(category) => {
                                if (isMutating) return;
                                setCombinedToDelete(category);
                                setDeleteError('');
                            }}
                            onMerge={openMerge}
                            onToggleSource={toggleSource}
                            selectedSources={selectedSourceIds}
                            selectedType={selectedType}
                        />
                    </>
                )}

                <Pagination
                    currentPage={visiblePage}
                    filteredCount={filteredCategories.length}
                    onPageChange={setCurrentPage}
                    onPerPageChange={(value) => {
                        setPerPage(value);
                        setCurrentPage(1);
                    }}
                    perPage={perPage}
                    totalPages={totalPages}
                />
            </section>

            {selectedCategory && (
                <Modal
                    isOpen
                    onClose={() => !merging && setSelectedCategory(null)}
                    title="Gabungkan nomor pertandingan"
                    subtitle="Peserta tetap tercatat pada nomor asal. Bagan dan jadwal draft nomor asal serta target akan dihapus."
                    footer={(
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button variant="outline" size="sm" type="button" className="min-h-11" onClick={() => setSelectedCategory(null)} disabled={merging}>
                                Batal
                            </Button>
                            <Button variant="primary" size="sm" type="button" className="min-h-11" onClick={executeMerge} disabled={!mergeTarget || merging} loading={merging}>
                                Konfirmasi penggabungan
                            </Button>
                        </div>
                    )}
                >
                    <div className="space-y-4 text-sm">
                        <div className="border-l-4 border-amber-500 bg-amber-50 px-4 py-3 dark:bg-amber-950/30">
                            <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">Nomor asal</p>
                            <p className="mt-1 font-bold text-slate-950 dark:text-white">{selectedCategory.name}</p>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                                {selectedCategory.participants_count} {selectedCategory.participant_label.toLowerCase()} dari {selectedCategory.contingents_count} kontingen
                            </p>
                        </div>
                        <Combobox
                            id="merge-target"
                            disabled={merging}
                            label="Nomor target yang kompatibel"
                            value={mergeTarget}
                            onChange={(value) => {
                                setMergeTarget(value);
                                setMergeError('');
                            }}
                            placeholder="Pilih nomor target"
                            options={selectedCategory.merge_targets.map((target) => ({ value: target.id, label: target.name }))}
                        />
                        {mergeError && <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">{mergeError}</p>}
                    </div>
                </Modal>
            )}

            {confirmCombined && (
                <Modal
                    isOpen
                    onClose={() => !combining && setConfirmCombined(false)}
                    title="Konfirmasi nomor gabungan"
                    subtitle={activeEvent?.name}
                    footer={(
                        <div className="flex justify-end gap-2">
                            <Button variant="outline" type="button" onClick={() => setConfirmCombined(false)} disabled={combining}>Kembali</Button>
                            <Button variant="primary" type="button" onClick={submitCombinedMerge} disabled={selectedCount < 2 || combining} loading={combining}>Buat nomor gabungan</Button>
                        </div>
                    )}
                >
                    <div className="space-y-3 text-sm">
                        <p>Nomor baru <strong>{combinedName.trim()}</strong> akan mengambil peserta dari nomor berikut.</p>
                        <ul className="max-h-56 list-disc space-y-1 overflow-y-auto pl-5">
                            {selectedSourceCategories.map((category) => <li key={category.id}>{category.name}</li>)}
                        </ul>
                        <p>Nomor asal dinonaktifkan. Bagan dan jadwal draft nomor asal dihapus.</p>
                        {Object.keys(combineErrors).length > 0 && <p role="alert" className="text-rose-700 dark:text-rose-300">{Object.values(combineErrors).flat().join(' ')}</p>}
                    </div>
                </Modal>
            )}

            {combinedToDelete && (
                <Modal
                    isOpen
                    onClose={() => !deleting && setCombinedToDelete(null)}
                    title="Batalkan merge nomor pertandingan"
                    subtitle="Nomor gabungan beserta bagan dan jadwal draftnya akan dihapus. Nomor asal diaktifkan kembali."
                    footer={(
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button variant="outline" size="sm" type="button" className="min-h-11" onClick={() => setCombinedToDelete(null)} disabled={deleting}>
                                Kembali
                            </Button>
                            <Button variant="danger" size="sm" type="button" className="min-h-11" onClick={deleteCombinedMerge} loading={deleting}>
                                Batalkan merge
                            </Button>
                        </div>
                    )}
                >
                    <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                        <p>Batalkan merge <strong className="text-slate-950 dark:text-white">{combinedToDelete.name}</strong>?</p>
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Nomor yang dipulihkan</p>
                            <ul className="list-disc space-y-1 pl-5">
                                {combinedToDelete.merged_sources.map((source) => <li key={source.id}>{source.name}</li>)}
                            </ul>
                        </div>
                        {deleteError && <p role="alert" className="font-semibold text-rose-700 dark:text-rose-300">{deleteError}</p>}
                    </div>
                </Modal>
            )}
        </div>
    );
}

function SummaryStrip({ summary }) {
    const items = [
        ['Total nomor', summary.total ?? 0],
        ['Perlu merge', summary.under_quota ?? 0],
        ['Memenuhi kuota', summary.eligible ?? 0],
        ['Sudah digabung', summary.merged ?? 0],
    ];

    return (
        <dl className="grid grid-cols-2 divide-x divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4 sm:divide-y-0">
            {items.map(([label, value]) => (
                <div key={label} className="px-4 py-3.5 sm:px-5">
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</dt>
                    <dd className={`mt-1 text-xl font-extrabold tabular-nums ${label === 'Perlu merge' && value > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-950 dark:text-white'}`}>{value}</dd>
                </div>
            ))}
        </dl>
    );
}

function ReadyForDrawing({ drawingUrl, total }) {
    return (
        <section className="flex flex-col gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-5 dark:border-emerald-900/70 dark:bg-emerald-950/25 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="ready-title">
            <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
                    <i className="fa-solid fa-check" aria-hidden="true" />
                </span>
                <div>
                    <h2 id="ready-title" className="font-bold text-emerald-950 dark:text-emerald-100">{total > 0 ? 'Nomor aktif memenuhi kuota' : 'Belum ada nomor aktif'}</h2>
                    <p className="mt-1 text-sm leading-6 text-emerald-800 dark:text-emerald-300">
                        {total > 0 ? `${total} nomor aktif memenuhi batas minimum peserta dan kontingen.` : 'Aktifkan nomor pertandingan pada pengaturan event untuk melanjutkan.'}
                    </p>
                </div>
            </div>
            {drawingUrl && total > 0 && (
                <Button as={Link} href={drawingUrl} variant="primary" size="md" className="min-h-11 shrink-0">
                    Buka Drawing
                </Button>
            )}
        </section>
    );
}

function NeedsMergeNotice({ activeEvent, summary }) {
    return (
        <section className="border-l-4 border-amber-500 bg-amber-50 px-4 py-4 dark:bg-amber-950/30" aria-labelledby="needs-merge-title">
            <h2 id="needs-merge-title" className="font-bold text-amber-950 dark:text-amber-100">
                {summary.under_quota} nomor perlu keputusan panitia
            </h2>
            <p className="mt-1 text-sm leading-6 text-amber-900 dark:text-amber-200">
                Kuota {activeEvent?.name || 'event'} adalah minimal {summary.minimum_entries} peserta atau tim dari {summary.minimum_contingents} kontingen. Data hanya menghitung pendaftaran dan pembayaran terverifikasi.
            </p>
        </section>
    );
}

function CombinedMergeForm({ combinedName, combinedParticipants, combining, errors, onNameChange, onSubmit, selectedCount, selectedType }) {
    return (
        <form onSubmit={onSubmit} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 md:p-5">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,34rem)] lg:items-end">
                <div>
                    <h2 className="text-base font-bold text-slate-950 dark:text-white">Buat nomor gabungan baru</h2>
                    <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                        Pilih sedikitnya dua nomor kurang kuota dengan jenis yang sama. Peserta tetap tersimpan pada nomor asal.
                    </p>
                    <p className="mt-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {selectedCount} dari {MAX_MERGE_SOURCES} nomor dipilih{selectedType ? ` · ${combinedParticipants} entri ${selectedType === 'embu' ? 'tim' : 'atlet'} dari nomor asal` : ''}
                    </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <Input
                        id="combined-name"
                        label="Nama nomor gabungan"
                        value={combinedName}
                        onChange={(event) => onNameChange(event.target.value)}
                        placeholder="Contoh: Embu Putra dan Putri Kyu 7-2"
                        error={errors.combined_name}
                    />
                    <Button type="submit" variant="primary" size="md" className="min-h-11 self-end" loading={combining} disabled={selectedCount < 2 || !combinedName.trim() || combining}>
                        Tinjau penggabungan
                    </Button>
                </div>
            </div>
            {errors.source_category_ids && <p role="alert" className="mt-3 text-sm font-semibold text-rose-700 dark:text-rose-300">{errors.source_category_ids}</p>}
        </form>
    );
}

function CategoryToolbar({ counts, onSearchChange, onStatusChange, onTypeChange, search, statusFilter, typeFilter }) {
    const countFor = (status) => status === 'all' ? counts.total : counts[status];

    return (
        <div className="space-y-4 border-b border-slate-200 p-4 dark:border-slate-800 sm:p-5">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
                <div>
                    <span className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-300">Status kelayakan</span>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status kelayakan">
                        {statusOptions.map(([value, label]) => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={statusFilter === value}
                                onClick={() => onStatusChange(value)}
                                className={`min-h-11 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a6332b] ${statusFilter === value ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'}`}
                            >
                                {label} <span className="tabular-nums">{countFor(value) ?? 0}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-[auto_minmax(15rem,22rem)] sm:items-end">
                    <div>
                        <span className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-300">Jenis pertandingan</span>
                        <div className="flex min-h-11 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700" role="group" aria-label="Filter jenis pertandingan">
                            {typeOptions.map(([value, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    aria-pressed={typeFilter === value}
                                    onClick={() => onTypeChange(value)}
                                    className={`border-r border-slate-200 px-3 text-xs font-semibold transition-colors last:border-r-0 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[#a6332b] dark:border-slate-700 ${typeFilter === value ? 'bg-[#a6332b] text-white' : 'bg-white text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'}`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <Input
                        id="search-match-category"
                        label="Cari nomor pertandingan"
                        value={search}
                        onChange={(event) => onSearchChange(event.target.value)}
                        placeholder="Nama nomor atau target merge"
                        iconLeft={<i className="fa-solid fa-magnifying-glass" aria-hidden="true" />}
                        clearable
                        onClear={() => onSearchChange('')}
                    />
                </div>
            </div>
        </div>
    );
}

function CategoryTable({ canManageMerge, categories, onDelete, onMerge, onToggleSource, selectedSources, selectedType }) {
    return (
        <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                <caption className="sr-only">Status dan tindakan penggabungan nomor pertandingan</caption>
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                    <tr>
                        {canManageMerge && <th scope="col" className="w-16 px-4 py-3 text-center">Pilih</th>}
                        <th scope="col" className="px-4 py-3">Nomor pertandingan</th>
                        <th scope="col" className="px-4 py-3">Jenis</th>
                        <th scope="col" className="px-4 py-3">Peserta</th>
                        <th scope="col" className="px-4 py-3">Kuota</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                        <th scope="col" className="px-4 py-3 text-right">Tindakan</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {categories.map((category) => (
                        <CategoryTableRow
                            key={category.id}
                            canManageMerge={canManageMerge}
                            category={category}
                            onDelete={onDelete}
                            onMerge={onMerge}
                            onToggleSource={onToggleSource}
                            selectedSources={selectedSources}
                            selectedType={selectedType}
                        />
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function CategoryTableRow({ canManageMerge, category, onDelete, onMerge, onToggleSource, selectedSources, selectedType }) {
    const isSelected = selectedSources.includes(category.id);
    const canSelect = category.can_merge_source && (isSelected || (selectedSources.length < MAX_MERGE_SOURCES && (!selectedType || selectedType === category.type_key)));

    return (
        <tr className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
            {canManageMerge && (
                <td className="px-4 py-4 text-center">
                    <Checkbox id={`merge-source-${category.id}`} checked={isSelected} onChange={() => onToggleSource(category)} disabled={!canSelect} aria-label={`Pilih ${category.name} untuk nomor gabungan`} className="min-h-11 min-w-11 justify-center" />
                </td>
            )}
            <td className="max-w-md px-4 py-4">
                <p className="font-bold text-slate-950 dark:text-white">{category.name}</p>
                {category.merged_into && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Target merge: <strong>{category.merged_into.name}</strong></p>}
                {category.merged_sources?.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-500 dark:text-slate-400">
                        {category.merged_sources.map((source) => <li key={source.id}>{source.name} ({source.participants_count} {category.participant_label.toLowerCase()})</li>)}
                    </ul>
                )}
            </td>
            <td className="px-4 py-4 font-semibold text-slate-700 dark:text-slate-300">{category.type}</td>
            <td className="px-4 py-4 tabular-nums">
                <strong className="text-slate-950 dark:text-white">{category.participants_count} {category.participant_label}</strong>
                <span className="mt-1 block text-xs text-slate-500">{category.contingents_count} kontingen</span>
            </td>
            <td className="px-4 py-4 text-slate-600 dark:text-slate-400">
                <span className="block">Min. {category.min_quota} {category.participant_label.toLowerCase()}</span>
                <span className="mt-1 block text-xs">{category.min_contingents} kontingen</span>
            </td>
            <td className="px-4 py-4"><StatusText category={category} /></td>
            <td className="px-4 py-4 text-right"><CategoryAction canManageMerge={canManageMerge} category={category} onDelete={onDelete} onMerge={onMerge} /></td>
        </tr>
    );
}

function CategoryMobileList({ canManageMerge, categories, onDelete, onMerge, onToggleSource, selectedSources, selectedType }) {
    return (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 lg:hidden">
            {categories.map((category) => {
                const isSelected = selectedSources.includes(category.id);
                const canSelect = category.can_merge_source && (isSelected || (selectedSources.length < MAX_MERGE_SOURCES && (!selectedType || selectedType === category.type_key)));

                return (
                    <article key={category.id} className="space-y-3 p-4">
                        <div className="flex items-start gap-3">
                            {canManageMerge && (
                                <Checkbox id={`mobile-merge-source-${category.id}`} checked={isSelected} onChange={() => onToggleSource(category)} disabled={!canSelect} aria-label={`Pilih ${category.name} untuk nomor gabungan`} className="min-h-11 min-w-11" />
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="font-bold leading-5 text-slate-950 dark:text-white">{category.name}</p>
                                <p className="mt-1 text-xs font-semibold text-slate-500">{category.type}</p>
                            </div>
                        </div>
                        <dl className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                                <dt className="text-slate-500">Peserta terhitung</dt>
                                <dd className="mt-1 font-bold text-slate-900 dark:text-white">{category.participants_count} {category.participant_label}, {category.contingents_count} kontingen</dd>
                            </div>
                            <div>
                                <dt className="text-slate-500">Kuota minimum</dt>
                                <dd className="mt-1 font-bold text-slate-900 dark:text-white">{category.min_quota} {category.participant_label.toLowerCase()}, {category.min_contingents} kontingen</dd>
                            </div>
                        </dl>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                            <StatusText category={category} />
                            <CategoryAction canManageMerge={canManageMerge} category={category} onDelete={onDelete} onMerge={onMerge} />
                        </div>
                    </article>
                );
            })}
        </div>
    );
}

function StatusText({ category }) {
    if (category.status === 'inactive') return <span className="text-xs text-slate-500">Nonaktif</span>;

    if (category.status === 'merged') {
        return <span className="text-xs font-semibold text-sky-700 dark:text-sky-300"><i className="fa-solid fa-code-merge mr-1.5" aria-hidden="true" />Sudah digabung</span>;
    }

    if (category.status === 'under_quota') {
        return <span className="text-xs font-semibold text-amber-800 dark:text-amber-300"><i className="fa-solid fa-triangle-exclamation mr-1.5" aria-hidden="true" />Perlu merge</span>;
    }

    return <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300"><i className="fa-solid fa-check mr-1.5" aria-hidden="true" />Memenuhi kuota</span>;
}

function CategoryAction({ canManageMerge, category, onDelete, onMerge }) {
    if (!canManageMerge) return <span className="text-xs text-slate-400">Lihat saja</span>;

    if (category.is_merge_locked) return <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">Bagan terkunci</span>;

    if (category.is_combined && category.merged_sources?.length > 0) {
        return <Button variant="outline" size="xs" type="button" className="min-h-11" onClick={() => onDelete(category)}>Batalkan merge</Button>;
    }

    if (category.status === 'under_quota') {
        if (!category.can_merge_source) return <span className="text-xs text-slate-500">Sudah menampung hasil merge</span>;

        return (
            <Button variant="primary" size="xs" type="button" className="min-h-11" onClick={() => onMerge(category)} disabled={category.merge_targets.length === 0}>
                {category.merge_targets.length > 0 ? 'Gabungkan' : 'Target tidak tersedia'}
            </Button>
        );
    }

    return <span className="text-xs text-slate-400">Tidak perlu tindakan</span>;
}

function Pagination({ currentPage, filteredCount, onPageChange, onPerPageChange, perPage, totalPages }) {
    const firstItem = filteredCount === 0 ? 0 : ((currentPage - 1) * perPage) + 1;
    const lastItem = Math.min(currentPage * perPage, filteredCount);

    return (
        <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <label htmlFor="merge-per-page" className="font-semibold">Tampilkan</label>
                <select id="merge-per-page" value={perPage} onChange={(event) => onPerPageChange(Number(event.target.value))} className="min-h-11 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 focus:border-[#a6332b] focus:outline-none focus:ring-2 focus:ring-[#a6332b]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                    {[25, 50, 100].map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
                <span>{firstItem}-{lastItem} dari {filteredCount}</span>
            </div>
            <div className="flex items-center gap-2">
                <Button variant="outline" size="xs" className="min-h-11" onClick={() => onPageChange(Math.max(1, currentPage - 1))} disabled={currentPage <= 1}>Sebelumnya</Button>
                <span className="min-w-16 text-center text-xs font-bold tabular-nums text-slate-700 dark:text-slate-300">{currentPage} / {totalPages}</span>
                <Button variant="outline" size="xs" className="min-h-11" onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))} disabled={currentPage >= totalPages}>Berikutnya</Button>
            </div>
        </div>
    );
}

function EmptyCategories({ hasQuery }) {
    return (
        <div className="px-5 py-14 text-center">
            <i className="fa-solid fa-magnifying-glass text-xl text-slate-300 dark:text-slate-600" aria-hidden="true" />
            <h3 className="mt-3 font-bold text-slate-900 dark:text-white">Tidak ada nomor yang cocok</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                {hasQuery ? 'Ubah kata pencarian atau filter untuk menampilkan nomor lainnya.' : 'Belum ada nomor pertandingan pada event ini.'}
            </p>
        </div>
    );
}

function MergeBoardSkeleton() {
    return (
        <div className="space-y-5" aria-busy="true" aria-label="Memuat pemeriksaan kuota nomor pertandingan">
            <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
                {[0, 1, 2, 3].map((item) => (
                    <div key={item} className="space-y-2 border-r border-slate-100 px-5 py-4 last:border-r-0 dark:border-slate-800">
                        <div className="h-3 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                        <div className="h-7 w-12 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                    </div>
                ))}
            </div>
            <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800" />
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="h-28 animate-pulse border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50" />
                {[0, 1, 2, 3, 4].map((item) => <div key={item} className="h-16 animate-pulse border-b border-slate-100 bg-white last:border-b-0 dark:border-slate-800 dark:bg-slate-900" />)}
            </div>
        </div>
    );
}

function MergeBoardError() {
    return (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-5 dark:border-rose-900 dark:bg-rose-950/30" role="alert">
            <h2 className="font-bold text-rose-950 dark:text-rose-100">Data kuota belum dapat dimuat</h2>
            <p className="mt-1 text-sm text-rose-800 dark:text-rose-300">Periksa koneksi lalu muat ulang data papan merge.</p>
            <Button type="button" variant="outline" size="sm" className="mt-4 min-h-11" onClick={() => router.reload({ only: ['mergeBoard'] })}>Muat ulang</Button>
        </div>
    );
}
