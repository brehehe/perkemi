import React from 'react';
import Button from '@/Components/UI/Elements/Button';
import Combobox from '@/Components/UI/Forms/Combobox';
import { CategoryPanel } from '../Detail';

export default function MatchGroupsFocusView({
    currentFocusedCategory,
    currentCatIndex = -1,
    shownCategories = [],
    onPrev,
    onNext,
    categorySearchOptions = [],
    onSelectCategory,
    registration,
    canManage = false,
    athletes = [],
    teamTechniques = [],
    techniques = [],
    ageCategories = [],
    usedCategoryCount = 0,
}) {
    if (!currentFocusedCategory) {
        return (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-12 text-center text-xs text-slate-400">
                <i className="fa-solid fa-trophy text-3xl text-slate-300 dark:text-slate-600 mb-2 block" />
                <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                    {usedCategoryCount ? 'Tidak ada nomor pada filter ini.' : 'Belum ada nomor pertandingan untuk kontingen ini.'}
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="space-y-3">
                {/* Stepper Navigation & Fast SelectSearch Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-3.5 shadow-2xs">
                    <div className="flex items-center gap-2 shrink-0">
                        <Button
                            pill
                            size="sm"
                            variant="outline"
                            onClick={onPrev}
                            disabled={currentCatIndex <= 0}
                            iconLeft={<i className="fa-solid fa-chevron-left text-[10px]" />}
                        >
                            Sebelumnya
                        </Button>
                        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
                            {currentCatIndex + 1} / {shownCategories.length}
                        </span>
                        <Button
                            pill
                            size="sm"
                            variant="outline"
                            onClick={onNext}
                            disabled={currentCatIndex >= shownCategories.length - 1}
                            iconRight={<i className="fa-solid fa-chevron-right text-[10px]" />}
                        >
                            Berikutnya
                        </Button>
                    </div>

                    <div className="flex-1 max-w-lg">
                        <Combobox
                            value={currentFocusedCategory.id}
                            onChange={onSelectCategory}
                            options={categorySearchOptions}
                            placeholder="Cari & pilih nomor pertandingan (SelectSearch)..."
                            clearable={false}
                            size="sm"
                        />
                    </div>
                </div>

                {/* Single Focused Category Panel */}
                <CategoryPanel
                    key={currentFocusedCategory.id}
                    registration={registration}
                    category={currentFocusedCategory}
                    athletes={athletes}
                    teamTechniques={teamTechniques}
                    techniques={techniques}
                    ageCategories={ageCategories}
                    canManage={canManage}
                    showAdd={false}
                />
            </div>
        </div>
    );
}
