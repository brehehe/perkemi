import AthleteProfilesSection from './AthleteProfilesSection';
import MatchTeamsSection from './MatchTeamsSection';
import SchoolVerificationSection from './SchoolVerificationSection';
import { motion, AnimatePresence } from 'framer-motion';
import { useMemo, useState } from 'react';

export default function AthleteStep({
    registration,
    athletes = [],
    categories = [],
    techniques = [],
    teamTechniques = [],
    kyus = [],
    ageCategories = [],
    next,
    canManage = false,
    canVerifySchool = false,
    focusedCategoryId = '',
    readOnly = false,
}) {
    const initialParams =
        typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
    const initialSection = initialParams.get('section') === 'matches' ? 'matches' : 'athletes';
    const [subTab, setSubTab] = useState(initialSection);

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

    const handleSubTabChange = (targetTab) => {
        setSubTab(targetTab);
        const params = new URLSearchParams(window.location.search);
        if (targetTab === 'matches') {
            params.set('section', 'matches');
        } else {
            params.delete('section');
        }
        window.history.replaceState(window.history.state, '', `${window.location.pathname}?${params}`);
    };

    const hasSchoolRules = Boolean(registration.event?.participant_rules?.enabled);

    return (
        <div className="space-y-6">
            {/* Step 3 Sub-Navigation Segmented Control */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
                    <button
                        type="button"
                        onClick={() => handleSubTabChange('athletes')}
                        className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                            subTab === 'athletes'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        <i className="fa-solid fa-users text-xs text-[#c2272d]" />
                        <span>1. Profil Atlet ({athletes.length})</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleSubTabChange('matches')}
                        className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                            subTab === 'matches'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        <i className="fa-solid fa-trophy text-xs text-amber-600" />
                        <span>2. Susunan Tim & Teknik ({activeCategories.length} Nomor)</span>
                    </button>

                    {hasSchoolRules && (
                        <button
                            type="button"
                            onClick={() => handleSubTabChange('school')}
                            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                subTab === 'school'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <i className="fa-solid fa-school text-xs text-blue-600" />
                            <span>3. Verifikasi Sekolah</span>
                        </button>
                    )}
                </div>

                <div className="text-xs text-slate-500 hidden sm:block">
                    {subTab === 'athletes' && (
                        <span>
                            Total <strong className="text-slate-800 dark:text-slate-200">{athletes.length}</strong> kenshi terdaftar
                        </span>
                    )}
                    {subTab === 'matches' && (
                        <span>
                            <strong className="text-slate-800 dark:text-slate-200">{activeCategories.length}</strong> nomor pertandingan aktif
                        </span>
                    )}
                    {subTab === 'school' && <span>Verifikasi dokumen pelajar aktif</span>}
                </div>
            </div>

            {/* Sub-Tab View Container with Smooth Transitions */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={subTab}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15 }}
                >
                    {subTab === 'athletes' && (
                        <AthleteProfilesSection
                            registration={registration}
                            athletes={athletes}
                            categories={categories}
                            kyus={kyus}
                            ageCategories={ageCategories}
                            onNextSubTab={() => handleSubTabChange('matches')}
                            readOnly={readOnly}
                        />
                    )}

                    {subTab === 'matches' && (
                        <MatchTeamsSection
                            registration={registration}
                            athletes={athletes}
                            categories={categories}
                            techniques={techniques}
                            teamTechniques={teamTechniques}
                            ageCategories={ageCategories}
                            canManage={canManage}
                            focusedCategoryId={focusedCategoryId}
                            onBackToAthletes={() => handleSubTabChange('athletes')}
                            onNextToPayment={next}
                            readOnly={readOnly}
                        />
                    )}

                    {subTab === 'school' && (
                        <SchoolVerificationSection
                            registration={registration}
                            athletes={athletes}
                            canVerify={canVerifySchool}
                            onBackToAthletes={() => handleSubTabChange('athletes')}
                        />
                    )}
                </motion.div>
            </AnimatePresence>
        </div>
    );
}
