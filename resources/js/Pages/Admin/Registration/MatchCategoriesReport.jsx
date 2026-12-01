import AdminLayout from '@/Layouts/AdminLayout';
import Pagination from '@/Components/UI/Navigation/Pagination';
import { Head, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';

import MatchCategoriesReportCategoryCard from './Partials/MatchCategoriesReportCategoryCard';
import MatchCategoriesReportFilters from './Partials/MatchCategoriesReportFilters';
import MatchCategoriesReportHeader from './Partials/MatchCategoriesReportHeader';
import MatchCategoriesReportSignatures from './Partials/MatchCategoriesReportSignatures';
import MatchCategoriesReportStats from './Partials/MatchCategoriesReportStats';
import './Partials/matchCategoriesReportPrint.css';

export default function MatchCategoriesReport({
    activeEvent = null,
    ageCategories = [],
    categories = {},
    stats = {},
    filters = {},
}) {
    const [search, setSearch] = useState(filters.search || '');
    const [collapsedCategories, setCollapsedCategories] = useState({});
    const [isFiltering, setIsFiltering] = useState(false);
    const [filterError, setFilterError] = useState(false);

    useEffect(() => setSearch(filters.search || ''), [activeEvent?.id, filters.search]);
    useEffect(() => setCollapsedCategories({}), [activeEvent?.id]);

    const categoryList = Array.isArray(categories) ? categories : (categories.data || []);
    const fromIndex = categories.from ?? 1;
    const totalCount = categories.total ?? categoryList.length;

    const updateFilterParams = (newParams) => {
        if (isFiltering) return;

        const fail = () => {
            setFilterError(true);
            return false;
        };
        const query = {
            event_id: activeEvent?.id,
            search: filters.search,
            type: filters.type,
            technique_status: filters.technique_status,
            age_category_id: filters.age_category_id,
            per_page: Number(filters.per_page) === 10 ? undefined : filters.per_page,
            ...newParams,
        };
        if (query.type === 'randori') delete query.technique_status;

        for (const key of ['type', 'technique_status', 'age_category_id']) {
            if (query[key] === 'all') delete query[key];
        }
        for (const key of Object.keys(query)) {
            if (query[key] === '' || query[key] == null) delete query[key];
        }

        router.get('/admin/pendaftaran/laporan-nomor-pertandingan', query, {
            only: ['categories', 'filters'],
            preserveState: true,
            preserveScroll: true,
            replace: true,
            showProgress: false,
            onStart: () => { setFilterError(false); setIsFiltering(true); },
            onFinish: () => setIsFiltering(false),
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
        });
    };

    const handleSearch = (event) => {
        event.preventDefault();
        updateFilterParams({ search: search.trim() });
    };

    const handleResetFilters = () => {
        setSearch('');
        updateFilterParams({ search: '', type: '', technique_status: '', age_category_id: '', per_page: undefined });
    };

    const toggleCollapse = (id) => {
        setCollapsedCategories((prev) => ({
            ...prev,
            [id]: !prev[id],
        }));
    };

    const expandAll = () => setCollapsedCategories({});
    const collapseAll = () => {
        const all = {};
        categoryList.forEach((c) => {
            all[c.id] = true;
        });
        setCollapsedCategories(all);
    };

    const handlePrint = () => {
        if (canPrint) window.print();
    };

    const activeType = filters.type || 'all';
    const activeTechnique = filters.technique_status || 'all';
    const activeAgeId = filters.age_category_id || 'all';
    const activePerPage = String(filters.per_page || 10);

    const hasActiveFilters = Boolean(
        search ||
        (activeType !== 'all') ||
        (activeTechnique !== 'all') ||
        (activeAgeId !== 'all') ||
        (activePerPage !== '10')
    );

    const resultRange = categoryList.length > 0 ? `${fromIndex}–${categories.to ?? categoryList.length}` : '0';
    const canPrint = !isFiltering && categoryList.length > 0;

    return (
        <AdminLayout title="Laporan Nomor Pertandingan & Teknik">
            <Head title="Laporan Nomor Pertandingan & Teknik | Smart Perkemi" />

            <div className="match-categories-report space-y-6 pb-12 print:space-y-4 print:pb-0">
                {/* Header (Screen & Print) */}
                <MatchCategoriesReportHeader
                    activeEvent={activeEvent}
                    onPrint={handlePrint}
                    canPrint={canPrint}
                    printRange={`Nomor ${resultRange} dari ${totalCount} hasil · halaman ${categories.current_page ?? 1} dari ${categories.last_page ?? 1}`}
                />

                <section aria-labelledby="report-summary-title">
                    <h2 id="report-summary-title" className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200 print:text-black">
                        Ringkasan Seluruh Event
                    </h2>
                    <MatchCategoriesReportStats stats={stats} />
                </section>

                {/* Filter & Quick Navigation Bar */}
                {activeEvent && <MatchCategoriesReportFilters
                    ageCategories={ageCategories}
                    activeAgeId={activeAgeId}
                    search={search}
                    setSearch={setSearch}
                    onSearch={handleSearch}
                    isFiltering={isFiltering}
                    activeType={activeType}
                    activeTechnique={activeTechnique}
                    activePerPage={activePerPage}
                    updateFilterParams={updateFilterParams}
                    handleResetFilters={handleResetFilters}
                    expandAll={expandAll}
                    collapseAll={collapseAll}
                    hasActiveFilters={hasActiveFilters}
                    hasResults={categoryList.length > 0}
                />}

                {isFiltering && <p role="status" className="text-sm text-slate-600 dark:text-slate-400 print:hidden">Memperbarui laporan…</p>}
                {filterError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300 print:hidden">Laporan belum dapat dimuat. Ulangi pencarian atau filter.</p>}

                {/* Categories Count & Status Row */}
                <div className="flex items-center justify-between px-1 text-xs text-slate-500 print:hidden">
                    <p>
                        Menampilkan <span className="font-bold text-slate-900 dark:text-white">{resultRange}</span> dari <span className="font-bold text-slate-900 dark:text-white">{totalCount}</span> nomor pertandingan
                    </p>
                    {categories.last_page > 1 && (
                        <p className="font-medium">
                            Halaman <span className="font-bold text-slate-900 dark:text-white">{categories.current_page || 1}</span> dari <span className="font-bold text-slate-900 dark:text-white">{categories.last_page}</span>
                        </p>
                    )}
                </div>

                {/* Empty State */}
                {!isFiltering && categoryList.length === 0 && (
                    <div className="print:hidden rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                        <i className="fa-solid fa-filter-circle-xmark text-4xl text-slate-300 dark:text-slate-600"></i>
                        <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                            Tidak Ada Nomor Pertandingan Ditemukan
                        </h3>
                        <p className="mt-1 text-xs text-slate-400">
                            {hasActiveFilters
                                ? 'Ubah kata kunci atau filter untuk melihat hasil lain.'
                                : 'Belum ada peserta terdaftar pada nomor pertandingan di laporan ini.'}
                        </p>
                    </div>
                )}

                {/* Categories List */}
                <div className="space-y-4 print:space-y-6" inert={isFiltering} aria-busy={isFiltering}>
                    {categoryList.map((category, catIndex) => (
                        <MatchCategoriesReportCategoryCard
                            key={category.id}
                            category={category}
                            index={fromIndex + catIndex}
                            isCollapsed={Boolean(collapsedCategories[category.id])}
                            onToggleCollapse={() => toggleCollapse(category.id)}
                        />
                    ))}
                </div>

                {/* Pagination Controls */}
                {categories.last_page > 1 && (
                    <div className="print:hidden">
                        <Pagination
                            pagination={categories}
                            disabled={isFiltering}
                            onPageChange={(page) => updateFilterParams({ page })}
                            label="nomor pertandingan"
                            variant="card"
                        />
                    </div>
                )}

                {/* Print Signatures Block */}
                {categoryList.length > 0 && <MatchCategoriesReportSignatures activeEvent={activeEvent} />}
            </div>
        </AdminLayout>
    );
}
