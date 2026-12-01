import React, { useState, useMemo, useCallback } from 'react';
import { Head, router, Deferred } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { MatchGroupsContentSkeleton } from './Partials/MatchGroupsSkeleton';
import MatchGroupsHeader from './Partials/MatchGroupsHeader';
import MatchGroupsContingentSidebar from './Partials/MatchGroupsContingentSidebar';
import MatchGroupsActiveCard from './Partials/MatchGroupsActiveCard';
import MatchGroupsToolbar from './Partials/MatchGroupsToolbar';
import MatchGroupsFocusView from './Partials/MatchGroupsFocusView';
import MatchGroupsAccordionView from './Partials/MatchGroupsAccordionView';
import MatchGroupsEntryByNumberModal from './Partials/MatchGroupsEntryByNumberModal';

const baseUrl = '/admin/pendaftaran/nomor-pertandingan';

const matchDataProps = ['categories', 'athletes', 'teamTechniques'];

function MatchGroupsLoadError({ pending = false }) {
    return (
        <div className="space-y-2 text-sm text-rose-700 dark:text-rose-300" role="alert">
            <p>Nomor pertandingan belum dapat dimuat.</p>
            <button type="button" className="min-h-11 rounded-xl border px-3 font-semibold" disabled={pending}
                onClick={() => router.reload({ only: matchDataProps })}
            >
                {pending ? 'Memuat…' : 'Coba lagi'}
            </button>
        </div>
    );
}

export default function MatchGroups({
    activeEvent,
    eventOptions = [],
    registrations = [],
    registration = null,
    contingentStats = null,
    athletes = [],
    categories = [],
    allCategories,
    canManageRegistration = false,
    teamTechniques = [],
    techniques = [],
    ageCategories = [],
}) {
    const [isSelectingRegistration, setIsSelectingRegistration] = useState(false);
    const [selectionError, setSelectionError] = useState(false);
    const [categoryLoadError, setCategoryLoadError] = useState(false);
    const [search, setSearch] = useState('');
    const [type, setType] = useState('all');
    const [showEntryByNumber, setShowEntryByNumber] = useState(false);
    const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
    const [isSavingEntry, setIsSavingEntry] = useState(false);
    const [entrySearch, setEntrySearch] = useState('');
    const [entryType, setEntryType] = useState('all');
    const [selectedFocusedCatId, setSelectedFocusedCatId] = useState('');
    const [viewMode, setViewMode] = useState('focus');
    const [openAccordionIds, setOpenAccordionIds] = useState(new Set());

    const safeAthletes = useMemo(() => Array.isArray(athletes) ? athletes : [], [athletes]);
    const safeCategories = useMemo(() => Array.isArray(categories) ? categories : [], [categories]);
    const safeAllCategories = useMemo(() => Array.isArray(allCategories) ? allCategories : [], [allCategories]);
    const safeTeamTechniques = useMemo(() => Array.isArray(teamTechniques) ? teamTechniques : [], [teamTechniques]);

    const listedRegistrations = useMemo(() => {
        return registrations.filter((item) =>
            `${item.contingent?.name || ''} ${item.contingent?.city || ''} ${item.registration_number}`
                .toLocaleLowerCase('id-ID')
                .includes(search.toLocaleLowerCase('id-ID'))
        );
    }, [registrations, search]);

    const usedCategoryIds = useMemo(() => {
        return new Set(
            safeAthletes.flatMap((athlete) =>
                (athlete.match_category_entries || []).map((entry) => entry.event_match_category_id)
            )
        );
    }, [safeAthletes]);

    const usedCategories = useMemo(() => {
        return safeCategories.filter((category) => usedCategoryIds.has(category.id));
    }, [safeCategories, usedCategoryIds]);

    const shownCategories = useMemo(() => {
        return usedCategories.filter((category) => type === 'all' || category.type === type);
    }, [usedCategories, type]);

    const embuCount = useMemo(() => usedCategories.filter((c) => c.type === 'embu').length, [usedCategories]);
    const randoriCount = useMemo(() => usedCategories.filter((c) => c.type === 'randori').length, [usedCategories]);

    const embuCategoryIds = useMemo(() => {
        return new Set(usedCategories.filter((c) => c.type === 'embu').map((c) => c.id));
    }, [usedCategories]);

    const { categoryEntriesMap, categoryTechniquesMap } = useMemo(() => {
        const entriesMap = new Map();
        for (const a of safeAthletes) {
            if (Array.isArray(a.match_category_entries)) {
                for (const e of a.match_category_entries) {
                    if (e.event_match_category_id) {
                        const list = entriesMap.get(e.event_match_category_id) || [];
                        list.push(e);
                        entriesMap.set(e.event_match_category_id, list);
                    }
                }
            }
        }

        const techMap = new Map();
        for (const t of safeTeamTechniques) {
            if (t.event_match_category_id) {
                const list = techMap.get(t.event_match_category_id) || [];
                list.push(t);
                techMap.set(t.event_match_category_id, list);
            }
        }

        return { categoryEntriesMap: entriesMap, categoryTechniquesMap: techMap };
    }, [safeAthletes, safeTeamTechniques]);

    const teamCount = useMemo(() => {
        const teams = new Set();
        for (const a of safeAthletes) {
            if (Array.isArray(a.match_category_entries)) {
                for (const e of a.match_category_entries) {
                    if (e.event_match_category_id && embuCategoryIds.has(e.event_match_category_id)) {
                        teams.add(`${e.event_match_category_id}:${e.team_number || 1}`);
                    }
                }
            }
        }
        return teams.size;
    }, [safeAthletes, embuCategoryIds]);

    const selectRegistration = (id) => {
        if (id === registration?.id || isSelectingRegistration || isSavingEntry) return;

        const fail = () => { setSelectionError(true); return false; };
        router.get(baseUrl, { event_id: activeEvent.id, registration_id: id }, {
            preserveState: true,
            preserveScroll: true,
            showProgress: false,
            onStart: () => {
                setIsSelectingRegistration(true);
                setSelectionError(false);
                setShowEntryByNumber(false);
                setSelectedFocusedCatId('');
                setOpenAccordionIds(new Set());
            },
            onFinish: () => setIsSelectingRegistration(false),
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
        });
    };

    const loadAllCategories = () => {
        const fail = () => { setCategoryLoadError(true); return false; };
        router.reload({
            only: ['allCategories'],
            preserveUrl: true,
            preserveErrors: true,
            onStart: () => setCategoryLoadError(false),
            onSuccess: (page) => setCategoryLoadError(!Array.isArray(page.props.allCategories)),
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
        });
    };

    const openEntryByNumber = () => {
        if (!canManageRegistration) return;

        setSelectedCategoryIds(Array.from(usedCategoryIds));
        setEntrySearch('');
        setEntryType('all');
        setShowEntryByNumber(true);
        if (!Array.isArray(allCategories)) loadAllCategories();
    };

    const toggleCategoryId = (id) => {
        setSelectedCategoryIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const modalCategoriesList = safeAllCategories;

    const filteredModalCategories = useMemo(() => {
        return modalCategoriesList.filter((category) => {
            const matchesType = entryType === 'all' || category.type === entryType;
            const matchesSearch =
                category.name.toLowerCase().includes(entrySearch.toLowerCase()) ||
                (category.ageCategory?.name || '').toLowerCase().includes(entrySearch.toLowerCase());
            return matchesType && matchesSearch;
        });
    }, [modalCategoriesList, entryType, entrySearch]);

    const handleSaveEntryByNumber = (e) => {
        e.preventDefault();
        if (!registration || !canManageRegistration || !Array.isArray(allCategories) || selectedCategoryIds.length === 0) return;

        setIsSavingEntry(true);
        router.post(
            `/admin/pendaftaran/registrasi/${registration.id}/entry-by-number`,
            { category_ids: selectedCategoryIds },
            {
                preserveScroll: true,
                onFinish: () => setIsSavingEntry(false),
                onSuccess: () => setShowEntryByNumber(false),
            }
        );
    };

    const getCategorySummary = useCallback((cat) => {
        const catRows = categoryEntriesMap.get(cat.id) || [];
        const athleteCount = catRows.length;
        const isEmbu = cat.type === 'embu';
        const techCount = isEmbu ? (categoryTechniquesMap.get(cat.id)?.length || 0) : 0;
        return { athleteCount, techCount, isEmbu };
    }, [categoryEntriesMap, categoryTechniquesMap]);

    const currentFocusedCategory = useMemo(() => {
        if (shownCategories.length === 0) return null;
        if (selectedFocusedCatId) {
            const found = shownCategories.find((c) => c.id === selectedFocusedCatId);
            if (found) return found;
        }
        return shownCategories[0] || null;
    }, [shownCategories, selectedFocusedCatId]);

    const currentCatIndex = useMemo(() => {
        if (!currentFocusedCategory) return -1;
        return shownCategories.findIndex((c) => c.id === currentFocusedCategory.id);
    }, [shownCategories, currentFocusedCategory]);

    const toggleAccordion = (catId) => {
        setOpenAccordionIds((prev) => {
            const next = new Set(prev);
            if (next.has(catId)) next.delete(catId);
            else next.add(catId);
            return next;
        });
    };

    const categorySearchOptions = useMemo(() => {
        return shownCategories.map((cat, idx) => {
            const summary = getCategorySummary(cat);
            const sub = summary.isEmbu
                ? `Embu · ${summary.athleteCount} atlet · ${cat.ageCategory?.name || 'Semua Usia'}`
                : `Randori · ${summary.athleteCount} atlet · ${cat.ageCategory?.name || 'Semua Usia'}`;

            return {
                value: cat.id,
                label: `${idx + 1}. ${cat.name}`,
                sublabel: sub,
            };
        });
    }, [shownCategories, getCategorySummary]);

    return (
        <AdminLayout title="Nomor dan Kelompok Pertandingan">
            <Head title="Nomor dan Kelompok Pertandingan | Smart Perkemi" />

            <div className="w-full max-w-full space-y-6 pb-12">
                    <MatchGroupsHeader
                        activeEvent={activeEvent}
                        registration={registration}
                        type={type}
                    />

                    <div className="grid items-start gap-5 xl:grid-cols-[minmax(270px,320px)_minmax(0,1fr)]">
                        <div inert={isSelectingRegistration}>
                        <MatchGroupsContingentSidebar
                            registrations={registrations}
                            selectedRegistration={registration}
                            onSelectRegistration={selectRegistration}
                            search={search}
                            onSearchChange={setSearch}
                            listedRegistrations={listedRegistrations}
                        />

                        </div>
                        <section aria-label="Nomor kontingen terpilih" className="min-w-0 space-y-5">
                            {selectionError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Kontingen belum dapat dimuat. Pilih kembali untuk mencoba lagi.</p>}
                            {isSelectingRegistration ? <MatchGroupsContentSkeleton /> : registration ? (
                                <>
                                    <MatchGroupsActiveCard
                                        registration={registration}
                                        activeEvent={activeEvent}
                                        onOpenEntryByNumber={canManageRegistration && Array.isArray(athletes) ? openEntryByNumber : null}
                                        athleteCount={contingentStats?.athlete_count ?? safeAthletes.length}
                                        embuCount={contingentStats?.embu_count ?? embuCount}
                                        teamCount={contingentStats?.team_count ?? teamCount}
                                        randoriCount={contingentStats?.randori_count ?? randoriCount}
                                    />

                                    <Deferred
                                        data={matchDataProps}
                                        fallback={selectionError ? <MatchGroupsLoadError /> : <MatchGroupsContentSkeleton />}
                                        rescue={({ reloading }) => <MatchGroupsLoadError pending={reloading} />}
                                    >
                                        <MatchGroupsToolbar
                                            shownCategoryCount={shownCategories.length}
                                            usedCategoryCount={usedCategories.length}
                                            embuCount={embuCount}
                                            randoriCount={randoriCount}
                                            type={type}
                                            onTypeChange={(val) => {
                                                setType(val);
                                                setSelectedFocusedCatId('');
                                            }}
                                            viewMode={viewMode}
                                            onViewModeChange={setViewMode}
                                        />

                                        {viewMode === 'focus' ? (
                                            <MatchGroupsFocusView
                                                currentFocusedCategory={currentFocusedCategory}
                                                currentCatIndex={currentCatIndex}
                                                shownCategories={shownCategories}
                                                onPrev={() => currentCatIndex > 0 && setSelectedFocusedCatId(shownCategories[currentCatIndex - 1].id)}
                                                onNext={() => currentCatIndex < shownCategories.length - 1 && setSelectedFocusedCatId(shownCategories[currentCatIndex + 1].id)}
                                                categorySearchOptions={categorySearchOptions}
                                                onSelectCategory={(val) => setSelectedFocusedCatId(val)}
                                                registration={registration}
                                                canManage={canManageRegistration}
                                                athletes={safeAthletes}
                                                teamTechniques={safeTeamTechniques}
                                                techniques={techniques}
                                                ageCategories={ageCategories}
                                                usedCategoryCount={usedCategories.length}
                                            />
                                        ) : (
                                            <MatchGroupsAccordionView
                                                shownCategories={shownCategories}
                                                openAccordionIds={openAccordionIds}
                                                onToggleAccordion={toggleAccordion}
                                                onOpenAll={() => setOpenAccordionIds(new Set(shownCategories.map((c) => c.id)))}
                                                onCloseAll={() => setOpenAccordionIds(new Set())}
                                                getCategorySummary={getCategorySummary}
                                                registration={registration}
                                                canManage={canManageRegistration}
                                                athletes={safeAthletes}
                                                teamTechniques={safeTeamTechniques}
                                                techniques={techniques}
                                                ageCategories={ageCategories}
                                            />
                                        )}
                                    </Deferred>
                                </>
                            ) : (
                                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-16 text-center text-xs text-slate-400">
                                    <i className="fa-solid fa-hand-pointer text-3xl text-slate-300 dark:text-slate-600 mb-2 block" />
                                    Pilih kontingen yang sudah terdaftar pada panel sebelah kiri untuk mengelola nomor dan tim pertandingan.
                                </div>
                            )}
                        </section>
                    </div>
            </div>

            <MatchGroupsEntryByNumberModal
                isOpen={showEntryByNumber}
                onClose={() => setShowEntryByNumber(false)}
                registration={registration}
                selectedCategoryIds={selectedCategoryIds}
                entryType={entryType}
                onEntryTypeChange={setEntryType}
                entrySearch={entrySearch}
                onEntrySearchChange={setEntrySearch}
                filteredModalCategories={filteredModalCategories}
                usedCategoryIds={usedCategoryIds}
                onToggleCategoryId={toggleCategoryId}
                onSelectAllVisible={() => {
                    const visibleIds = filteredModalCategories.map((c) => c.id);
                    setSelectedCategoryIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                }}
                onDeselectAllVisible={() => {
                    const visibleIds = new Set(filteredModalCategories.map((c) => c.id));
                    setSelectedCategoryIds((prev) => prev.filter((id) => !visibleIds.has(id)));
                }}
                onSave={handleSaveEntryByNumber}
                isSaving={isSavingEntry}
                isLoading={!Array.isArray(allCategories)}
                loadError={categoryLoadError}
                onRetry={loadAllCategories}
            />
        </AdminLayout>
    );
}
