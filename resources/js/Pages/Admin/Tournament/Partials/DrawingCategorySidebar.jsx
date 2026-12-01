import { memo, useDeferredValue, useEffect, useMemo, useState } from 'react';

const PAGE_SIZE = 20;

const statusLabel = {
    not_generated: 'Belum dibuat',
    generated: 'Bagan dibuat',
    published: 'Dipublikasikan',
    in_progress: 'Berlangsung',
    completed: 'Selesai',
    skipped: 'Dilewati',
};

const CategoryRow = memo(function CategoryRow({ item, isSelected, selectionBusy, onSelect }) {
    const participantLabel = item.participant_label || (item.type === 'embu' ? 'Tim' : 'Atlet');
    const status = item.has_unscheduled_matches
        ? `${item.unscheduled_matches_count} belum terjadwal`
        : statusLabel[item.drawing_status] || 'Belum dibuat';

    return (
        <li className="border-t border-slate-100 first:border-t-0 dark:border-slate-800">
            <button
                type="button"
                onClick={() => { if (!selectionBusy && !isSelected) onSelect(item.id); }}
                aria-disabled={selectionBusy || isSelected}
                aria-current={isSelected ? 'true' : undefined}
                className={`min-h-16 w-full border-l-4 px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#a93226] ${
                    isSelected
                        ? 'border-l-[#a93226] bg-red-50/70 dark:bg-red-950/20'
                        : 'border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
            >
                <span className="block text-sm font-bold leading-5 text-slate-950 dark:text-white">{item.name}</span>
                <span className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    <span>{item.type_label || item.type}</span>
                    <span>{item.participant_count} {participantLabel.toLowerCase()}</span>
                    <span className={item.has_unscheduled_matches ? 'font-semibold text-rose-700 dark:text-rose-300' : ''}>{status}</span>
                </span>
                {!item.is_eligible && item.reason && (
                    <span className="mt-1 block text-xs leading-5 text-amber-800 dark:text-amber-300">{item.reason}</span>
                )}
            </button>
        </li>
    );
});

const DrawingCategorySidebar = memo(function DrawingCategorySidebar({
    categories = [],
    ageCategories = [],
    selectedCategory,
    selectionBusy = false,
    onSelectCategory = () => {},
}) {
    const [search, setSearch] = useState('');
    const deferredSearch = useDeferredValue(search.trim().toLowerCase());
    const [ageCategory, setAgeCategory] = useState('all');
    const [type, setType] = useState('all');
    const [status, setStatus] = useState('all');
    const [page, setPage] = useState(1);

    const filteredCategories = useMemo(() => categories.filter((item) => {
        if (ageCategory !== 'all' && item.age_category_id !== ageCategory) {
            return false;
        }
        if (type !== 'all' && item.type !== type) {
            return false;
        }
        if (status === 'undrawn' && item.is_generated) {
            return false;
        }
        if (status === 'unscheduled' && !item.has_unscheduled_matches) {
            return false;
        }
        if (!deferredSearch) {
            return true;
        }

        return [item.name, item.type_label, item.age_category_name]
            .filter(Boolean)
            .some((value) => value.toLowerCase().includes(deferredSearch));
    }), [ageCategory, categories, deferredSearch, status, type]);

    useEffect(() => {
        setPage(1);
    }, [ageCategory, deferredSearch, status, type]);

    const totalPages = Math.max(1, Math.ceil(filteredCategories.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const visibleCategories = filteredCategories.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    return (
        <aside className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900 xl:sticky xl:top-20 xl:self-start" aria-labelledby="category-list-title">
            <div className="border-b border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 id="category-list-title" className="text-sm font-extrabold text-slate-950 dark:text-white">Nomor pertandingan</h2>
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">{filteredCategories.length} dari {categories.length}</span>
                </div>

                <label htmlFor="drawing-category-search" className="mt-4 block text-xs font-bold text-slate-700 dark:text-slate-300">Cari kategori</label>
                <input
                    id="drawing-category-search"
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Nama atau kelompok usia"
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-hidden placeholder:text-slate-400 focus:border-[#a93226] focus:ring-2 focus:ring-[#a93226]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />

                <div className="mt-3 grid grid-cols-2 gap-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Kelompok usia
                        <select value={ageCategory} onChange={(event) => setAgeCategory(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm font-normal text-slate-950 focus:border-[#a93226] focus:ring-2 focus:ring-[#a93226]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                            <option value="all">Semua usia</option>
                            {ageCategories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </select>
                    </label>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Jenis
                        <select value={type} onChange={(event) => setType(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm font-normal text-slate-950 focus:border-[#a93226] focus:ring-2 focus:ring-[#a93226]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                            <option value="all">Semua jenis</option>
                            <option value="randori">Randori</option>
                            <option value="embu">Embu</option>
                        </select>
                    </label>
                </div>

                <fieldset className="mt-3">
                    <legend className="text-xs font-bold text-slate-700 dark:text-slate-300">Status kerja</legend>
                    <div className="mt-1 grid grid-cols-3 overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
                        {[
                            ['all', 'Semua'],
                            ['undrawn', 'Belum bagan'],
                            ['unscheduled', 'Belum jadwal'],
                        ].map(([value, label]) => (
                            <button key={value} type="button" onClick={() => setStatus(value)} aria-pressed={status === value} className={`min-h-11 border-l border-slate-300 px-2 text-[11px] font-bold first:border-l-0 dark:border-slate-700 ${status === value ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950' : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'}`}>
                                {label}
                            </button>
                        ))}
                    </div>
                </fieldset>
            </div>

            {visibleCategories.length > 0 ? (
                <ul className="max-h-[560px] overflow-y-auto" aria-label="Daftar nomor pertandingan">
                    {visibleCategories.map((item) => (
                        <CategoryRow key={item.id} item={item} isSelected={item.id === selectedCategory} selectionBusy={selectionBusy} onSelect={onSelectCategory} />
                    ))}
                </ul>
            ) : (
                <div className="px-4 py-10 text-center">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">Kategori tidak ditemukan</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Ubah pencarian atau filter untuk melihat kategori lain.</p>
                </div>
            )}

            {totalPages > 1 && (
                <nav className="flex items-center justify-between border-t border-slate-200 p-3 dark:border-slate-800" aria-label="Paginasi kategori">
                    <button type="button" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1} className="min-h-11 px-2 text-xs font-bold text-slate-700 disabled:opacity-40 dark:text-slate-300">Sebelumnya</button>
                    <span className="text-xs tabular-nums text-slate-500">{currentPage} / {totalPages}</span>
                    <button type="button" onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages} className="min-h-11 px-2 text-xs font-bold text-slate-700 disabled:opacity-40 dark:text-slate-300">Berikutnya</button>
                </nav>
            )}
        </aside>
    );
});

export default DrawingCategorySidebar;
