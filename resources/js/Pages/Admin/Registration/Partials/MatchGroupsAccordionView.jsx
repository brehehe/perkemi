import React from 'react';
import Badge from '@/Components/UI/Elements/Badge';
import Button from '@/Components/UI/Elements/Button';
import { CategoryPanel } from '../Detail';

export default function MatchGroupsAccordionView({
    shownCategories = [],
    openAccordionIds,
    onToggleAccordion,
    onOpenAll,
    onCloseAll,
    getCategorySummary,
    registration,
    canManage = false,
    athletes = [],
    teamTechniques = [],
    techniques = [],
    ageCategories = [],
}) {
    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between text-xs px-1">
                <span className="text-slate-500">
                    Menampilkan {shownCategories.length} nomor dalam format akordeon
                </span>
                <div className="flex items-center gap-1.5">
                    <Button pill size="xs" variant="outline" onClick={onOpenAll}>
                        Buka Semua
                    </Button>
                    <Button pill size="xs" variant="ghost" onClick={onCloseAll}>
                        Tutup Semua
                    </Button>
                </div>
            </div>

            {shownCategories.map((category) => {
                const isOpen = openAccordionIds.has(category.id);
                const summary = getCategorySummary(category);

                return (
                    <div
                        key={category.id}
                        className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xs transition-all"
                    >
                        <button
                            type="button"
                            onClick={() => onToggleAccordion(category.id)}
                            className="w-full flex items-center justify-between gap-3 p-4 text-left transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white ${
                                    category.type === 'embu' ? 'bg-[#c2272d]' : 'bg-amber-600'
                                }`}>
                                    {category.type === 'embu' ? 'EM' : 'RA'}
                                </span>
                                <div className="min-w-0">
                                    <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                        {category.name}
                                    </h3>
                                    <p className="text-xs text-slate-500 truncate mt-0.5">
                                        {category.type === 'embu' ? 'Embu' : 'Randori'}
                                        {category.ageCategory ? ` · ${category.ageCategory.name}` : ''}
                                        {category.gender ? ` · ${category.gender === 'male' ? 'Putra' : category.gender === 'female' ? 'Putri' : 'Campuran'}` : ''}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                                <Badge variant={summary.athleteCount > 0 ? 'green' : 'gray'} size="sm">
                                    {summary.athleteCount} Atlet
                                </Badge>
                                {summary.isEmbu && (
                                    <Badge variant={summary.techCount > 0 ? 'red' : 'gold'} size="sm">
                                        {summary.techCount} Teknik
                                    </Badge>
                                )}
                                <i
                                    className={`fa-solid fa-chevron-down text-xs text-slate-400 transition-transform duration-200 ${
                                        isOpen ? 'rotate-180 text-slate-700 dark:text-slate-200' : ''
                                    }`}
                                />
                            </div>
                        </button>

                        {isOpen && (
                            <div className="border-t border-slate-100 dark:border-slate-800 p-2 sm:p-4 bg-slate-50/30 dark:bg-slate-900/50">
                                <CategoryPanel
                                    registration={registration}
                                    category={category}
                                    athletes={athletes}
                                    teamTechniques={teamTechniques}
                                    techniques={techniques}
                                    ageCategories={ageCategories}
                                    canManage={canManage}
                                    showAdd={false}
                                />
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
