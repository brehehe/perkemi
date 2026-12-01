import Button from '@/Components/UI/Elements/Button';
import Combobox from '@/Components/UI/Forms/Combobox';
import { CategoryPanel } from '../Detail';
import React, { memo, useMemo, useState } from 'react';

function MatchTeamsSectionComponent({
    registration,
    athletes = [],
    categories = [],
    techniques = [],
    teamTechniques = [],
    ageCategories = [],
    canManage = false,
    focusedCategoryId = '',
    onBackToAthletes,
    onNextToPayment,
    readOnly = false,
}) {
    // Only categories that have athletes registered from this contingent
    // Categories with athletes from this contingent (Optimized O(N+C) via Set)
    const activeCategories = useMemo(() => {
        const registeredCatIds = new Set();
        for (const athlete of athletes) {
            for (const entry of athlete.match_category_entries || []) {
                registeredCatIds.add(entry.event_match_category_id);
            }
        }
        return categories.filter((category) => registeredCatIds.has(category.id));
    }, [categories, athletes]);

    const [categoryFilterType, setCategoryFilterType] = useState('all'); // 'all', 'embu', 'randori'
    const [selectedCategoryId, setSelectedCategoryId] = useState(
        focusedCategoryId || activeCategories[0]?.id || ''
    );

    // Fast O(1) athlete count per category
    const athleteCountByCatId = useMemo(() => {
        const counts = new Map();
        for (const a of athletes) {
            for (const e of a.match_category_entries || []) {
                const id = e.event_match_category_id;
                counts.set(id, (counts.get(id) || 0) + 1);
            }
        }
        return counts;
    }, [athletes]);

    const countAthletesInCategory = (catId) => athleteCountByCatId.get(catId) || 0;

    const filteredCategories = useMemo(() => {
        let result = activeCategories;
        if (categoryFilterType === 'embu') {
            result = result.filter((c) => c.type === 'embu');
        } else if (categoryFilterType === 'randori') {
            result = result.filter((c) => c.type !== 'embu');
        }
        return result;
    }, [activeCategories, categoryFilterType]);

    // Format options for SelectSearch (Combobox)
    const selectSearchOptions = useMemo(() => {
        return filteredCategories.map((c) => {
            const count = athleteCountByCatId.get(c.id) || 0;
            const isEmbu = c.type === 'embu';
            return {
                value: c.id,
                label: `${c.name}`,
                sublabel: `${isEmbu ? 'Embu' : 'Randori'} · ${c.age_category?.name || 'Semua Usia'} · ${count}/${c.max_athletes_per_team || 1} atlet`,
            };
        });
    }, [filteredCategories, athleteCountByCatId]);

    // Active category for display
    const currentCategory = useMemo(() => {
        return (
            activeCategories.find((c) => c.id === selectedCategoryId) ||
            filteredCategories[0] ||
            activeCategories[0] ||
            null
        );
    }, [activeCategories, selectedCategoryId, filteredCategories]);

    const currentIndex = useMemo(() => {
        return filteredCategories.findIndex((c) => c.id === currentCategory?.id);
    }, [filteredCategories, currentCategory]);

    const handlePrevCategory = () => {
        if (currentIndex > 0) {
            setSelectedCategoryId(filteredCategories[currentIndex - 1].id);
        }
    };

    const handleNextCategory = () => {
        if (currentIndex < filteredCategories.length - 1) {
            setSelectedCategoryId(filteredCategories[currentIndex + 1].id);
        }
    };

    return (
        <div className="space-y-5">
            {/* Header info bar */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                        Susunan Tim & Komposisi Teknik Embu ({activeCategories.length} Nomor Diikuti)
                    </h3>
                    <p className="text-xs text-slate-500">
                        {readOnly
                            ? 'Susunan tim Embu dan Randori kontingen ditampilkan dalam mode arsip terverifikasi.'
                            : 'Pilih nomor tanding melalui pencarian di bawah untuk mengelola anggota tim & komposisi teknik.'}
                    </p>
                </div>

                {/* Quick Type Filter Tabs */}
                {activeCategories.length > 0 && (
                    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-xs">
                        <button
                            type="button"
                            onClick={() => {
                                setCategoryFilterType('all');
                            }}
                            className={`px-3 py-1 font-semibold rounded-lg transition-colors cursor-pointer ${
                                categoryFilterType === 'all'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                        >
                            Semua ({activeCategories.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setCategoryFilterType('embu');
                            }}
                            className={`px-3 py-1 font-semibold rounded-lg transition-colors cursor-pointer ${
                                categoryFilterType === 'embu'
                                    ? 'bg-[#c2272d] text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-[#c2272d]'
                            }`}
                        >
                            Embu ({activeCategories.filter((c) => c.type === 'embu').length})
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setCategoryFilterType('randori');
                            }}
                            className={`px-3 py-1 font-semibold rounded-lg transition-colors cursor-pointer ${
                                categoryFilterType === 'randori'
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-amber-600'
                            }`}
                        >
                            Randori ({activeCategories.filter((c) => c.type !== 'embu').length})
                        </button>
                    </div>
                )}
            </div>

            {/* SelectSearch Selector Control */}
            {activeCategories.length > 0 ? (
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-900/60 p-4 space-y-3.5">
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                        <div className="min-w-0 flex-1">
                            <Combobox
                                label="Cari & Pilih Nomor Pertandingan (SelectSearch)"
                                value={currentCategory?.id || ''}
                                onChange={(val) => setSelectedCategoryId(val)}
                                options={selectSearchOptions}
                                placeholder="Ketik atau pilih nomor pertandingan..."
                                searchPlaceholder="Cari nomor tanding, kategori usia, jenis..."
                                clearable={false}
                            />
                        </div>

                        {/* Quick Step Buttons */}
                        <div className="flex items-center gap-1.5 self-end pb-0.5">
                            <Button
                                pill
                                variant="outline"
                                size="xs"
                                type="button"
                                disabled={currentIndex <= 0}
                                onClick={handlePrevCategory}
                                iconLeft={<i className="fa-solid fa-chevron-left text-[10px]" />}
                            >
                                Prev
                            </Button>

                            <span className="px-2 text-xs font-mono font-bold text-slate-500 whitespace-nowrap">
                                {currentIndex >= 0 ? `${currentIndex + 1}/${filteredCategories.length}` : '-'}
                            </span>

                            <Button
                                pill
                                variant="outline"
                                size="xs"
                                type="button"
                                disabled={currentIndex < 0 || currentIndex >= filteredCategories.length - 1}
                                onClick={handleNextCategory}
                                iconRight={<i className="fa-solid fa-chevron-right text-[10px]" />}
                            >
                                Next
                            </Button>
                        </div>
                    </div>

                    {/* Active Selected Category Highlight Banner */}
                    {currentCategory && (
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/60 dark:border-slate-800 text-xs">
                            <div className="flex items-center gap-2">
                                <span
                                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white ${
                                        currentCategory.type === 'embu' ? 'bg-[#c2272d]' : 'bg-amber-600'
                                    }`}
                                >
                                    {currentCategory.type === 'embu' ? 'EM' : 'RA'}
                                </span>
                                <div>
                                    <span className="font-extrabold text-slate-900 dark:text-white">
                                        {currentCategory.name}
                                    </span>
                                    <span className="text-slate-400 ml-1.5">•</span>
                                    <span className="text-slate-500 ml-1.5">
                                        {currentCategory.age_category?.name || 'Semua Usia'}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px]">
                                    <i className="fa-solid fa-users text-[10px]" />
                                    {countAthletesInCategory(currentCategory.id)} Atlet Terdaftar
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            ) : null}

            {/* Category Panel Component - Single Clean Focus */}
            {activeCategories.length > 0 ? (
                currentCategory ? (
                    <div key={currentCategory.id} className="animate-in fade-in duration-150">
                        <CategoryPanel
                            registration={registration}
                            category={currentCategory}
                            athletes={athletes}
                            teamTechniques={teamTechniques}
                            techniques={techniques}
                            ageCategories={ageCategories}
                            canManage={canManage && !readOnly}
                        />
                    </div>
                ) : (
                    <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
                        Tidak ada nomor pertandingan yang cocok dengan filter.
                    </div>
                )
            ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-400">
                    <i className="fa-solid fa-trophy text-3xl text-slate-300 dark:text-slate-600 mb-2 block" />
                    Belum ada nomor pertandingan yang dipilih oleh atlet kontingen ini.
                    <div className="mt-3">
                        <Button
                            pill
                            variant="outline"
                            size="sm"
                            type="button"
                            onClick={onBackToAthletes}
                            iconLeft={<i className="fa-solid fa-arrow-left text-xs" />}
                        >
                            Buka Profil Atlet & Pilih Nomor
                        </Button>
                    </div>
                </div>
            )}

            {/* Navigation buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button
                    pill
                    variant="outline"
                    size="md"
                    type="button"
                    onClick={onBackToAthletes}
                    iconLeft={<i className="fa-solid fa-arrow-left text-xs" />}
                >
                    Kembali ke Profil Atlet
                </Button>

                <Button
                    pill
                    variant="primary"
                    size="md"
                    type="button"
                    onClick={onNextToPayment}
                    iconRight={<i className="fa-solid fa-arrow-right text-xs" />}
                >
                    Lanjut ke {registration.event?.is_paid !== false ? 'Biaya & Pembayaran' : 'Konfirmasi Gratis'}
                </Button>
            </div>
        </div>
    );
}

export default memo(MatchTeamsSectionComponent);
