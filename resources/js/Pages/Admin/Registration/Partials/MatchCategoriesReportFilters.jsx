import Button from '@/Components/UI/Elements/Button';
import Combobox from '@/Components/UI/Forms/Combobox';
import Input from '@/Components/UI/Forms/Input';

export default function MatchCategoriesReportFilters({
    ageCategories,
    activeAgeId,
    search,
    setSearch,
    onSearch,
    activeType,
    activeTechnique,
    activePerPage,
    updateFilterParams,
    handleResetFilters,
    expandAll,
    collapseAll,
    hasActiveFilters,
    hasResults,
    isFiltering,
}) {
    return (
        <section aria-label="Filter laporan" className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print:hidden">
            <fieldset disabled={isFiltering} className="min-w-0 space-y-4">
                <form role="search" onSubmit={onSearch} className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                        <Input
                            type="search"
                            aria-label="Cari nomor, atlet, kontingen, atau teknik"
                            placeholder="Cari nomor, atlet, kontingen, atau teknik"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            size="sm"
                            iconLeft={<i className="fa-solid fa-magnifying-glass" aria-hidden="true" />}
                        />
                    </div>
                    <Button type="submit" size="sm" variant="dark" data-viewer-allowed>Cari</Button>
                </form>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Combobox
                        label="Jenis pertandingan"
                        value={activeType}
                        onChange={(type) => updateFilterParams({ type })}
                        options={[
                            { value: 'all', label: 'Semua jenis' },
                            { value: 'embu', label: 'Embu' },
                            { value: 'randori', label: 'Randori' },
                        ]}
                        clearable={false}
                        size="sm"
                    />
                    <Combobox
                        label="Kelompok umur"
                        value={activeAgeId}
                        onChange={(age_category_id) => updateFilterParams({ age_category_id })}
                        options={[{ value: 'all', label: 'Semua usia' }, ...ageCategories.map((age) => ({ value: age.id, label: age.name }))]}
                        clearable={false}
                        size="sm"
                    />
                    <Combobox
                        label="Teknik Embu"
                        value={activeTechnique}
                        onChange={(technique_status) => updateFilterParams({ technique_status })}
                        options={[
                            { value: 'all', label: 'Semua status' },
                            { value: 'complete', label: 'Semua tim sudah mengisi' },
                            { value: 'missing', label: 'Ada tim belum mengisi' },
                        ]}
                        disabled={activeType === 'randori' || isFiltering}
                        clearable={false}
                        size="sm"
                    />
                    <Combobox
                        label="Jumlah per halaman"
                        value={activePerPage}
                        onChange={(per_page) => updateFilterParams({ per_page })}
                        options={[...new Set([10, 25, 50, Number(activePerPage)])]
                            .sort((first, second) => first - second)
                            .map((count) => ({ value: String(count), label: String(count) }))}
                        clearable={false}
                        size="sm"
                    />
                </div>

                {(hasActiveFilters || hasResults) && (
                    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        {hasResults && (
                            <>
                                <Button variant="outline" size="sm" type="button" onClick={expandAll}>Buka Semua</Button>
                                <Button variant="outline" size="sm" type="button" onClick={collapseAll}>Tutup Semua</Button>
                            </>
                        )}
                        {hasActiveFilters && (
                            <Button variant="ghost" size="sm" type="button" onClick={handleResetFilters}>Reset Filter</Button>
                        )}
                    </div>
                )}
            </fieldset>
        </section>
    );
}
