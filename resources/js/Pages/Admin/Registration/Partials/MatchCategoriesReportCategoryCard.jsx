import Badge from '@/Components/UI/Elements/Badge';

export default function MatchCategoriesReportCategoryCard({
    category,
    index,
    isCollapsed = false,
    onToggleCollapse = () => {},
}) {
    const bodyId = `report-category-${category.id}`;
    const isEmbu = category.type === 'embu';

    return (
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900 print:border-gray-400 print:rounded-none print:shadow-none print:overflow-visible">
            {/* Category Header Bar */}
            <div
                className="relative flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 transition-colors hover:bg-slate-100/60 dark:hover:bg-slate-800/60 print:break-after-avoid print:bg-gray-100 print:border-b-2 print:border-gray-400 print:p-2.5"
            >
                <div className="flex min-w-0 items-center gap-3">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white print:text-sm">
                                <button
                                    type="button"
                                    aria-expanded={!isCollapsed}
                                    aria-controls={bodyId}
                                    onClick={onToggleCollapse}
                                    className="text-left after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-4"
                                >
                                    {index}. {category.name}
                                </button>
                            </h3>
                            <Badge variant={isEmbu ? 'red' : 'gold'} size="sm">
                                {isEmbu ? 'EMBU' : 'RANDORI'}
                            </Badge>
                            <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                                {category.gender === 'male' ? 'Putra' : category.gender === 'female' ? 'Putri' : 'Campuran'}
                            </span>
                            <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                                {category.age_category_name}
                            </span>
                            {!isEmbu && (category.min_weight !== null || category.max_weight !== null) && (
                                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                    {category.min_weight || 0}–{category.max_weight || '∞'} kg
                                </span>
                            )}
                        </div>

                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 print:text-[10px]">
                        {isEmbu ? (
                            <span>{category.total_teams} Tim terdaftar · {category.total_athletes} Atlet</span>
                        ) : (
                            <span>{category.total_athletes} Peserta terdaftar</span>
                        )}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-2">
                {/* Status badge for Embu */}
                {isEmbu && (
                    category.teams_without_techniques > 0 ? (
                        <Badge variant="yellow" size="sm" dot>
                            {category.teams_without_techniques} Tim Belum Ada Teknik
                        </Badge>
                    ) : (
                        <Badge variant="green" size="sm" dot>
                            Teknik Terisi ({category.teams_with_techniques}/{category.total_teams})
                        </Badge>
                    )
                )}

                <i
                    className={`fa-solid fa-chevron-down text-xs text-slate-400 transition-transform print:hidden ${
                        isCollapsed ? '-rotate-90' : ''
                    }`}
                ></i>
            </div>
        </div>

        {/* Category Body Content */}
        <div id={bodyId} className={`p-4 md:p-5 print:block print:p-2.5 ${isCollapsed ? 'hidden' : ''}`}>
                {isEmbu ? (
                    /* EMBU TEAMS & TECHNIQUES */
                    category.teams && category.teams.length > 0 ? (
                        <div className="space-y-4 print:space-y-3">
                            {category.teams.map((team, teamIndex) => (
                                <div
                                    key={team.team_key || teamIndex}
                                    className={`rounded-2xl border p-4 transition-colors print:rounded-none print:border-gray-300 print:p-2.5 ${
                                        team.has_techniques
                                            ? 'border-slate-200/80 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-800/20'
                                            : 'border-amber-200 bg-amber-50/40 dark:border-amber-900/40 dark:bg-amber-950/15'
                                    }`}
                                >
                                    {/* Team Title & Athletes Bar */}
                                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-3 dark:border-slate-800 print:border-gray-200 print:pb-1.5">
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white dark:bg-white dark:text-slate-900 print:h-5 print:w-5 print:text-[9px]">
                                                {teamIndex + 1}
                                            </span>
                                            <h4 className="font-extrabold text-xs text-slate-900 dark:text-white print:text-xs">
                                                {team.contingent_name}
                                            </h4>
                                            <Badge variant="gray" size="sm">
                                                Tim {team.team_number}
                                            </Badge>
                                            {team.contingent_city && (
                                                <span className="text-xs text-slate-500 dark:text-slate-400 print:text-[10px]">
                                                    ({team.contingent_city})
                                                </span>
                                            )}
                                        </div>

                                        {/* Athletes Pill List */}
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-xs font-bold text-slate-400 mr-1 print:text-[10px]">
                                                Atlet:
                                            </span>
                                            {team.athletes && team.athletes.map((ath) => (
                                                <span
                                                    key={ath.id || ath.entry_id}
                                                    className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-800 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 print:border-gray-300 print:text-[10px]"
                                                >
                                                    <i className="fa-solid fa-user text-[10px] text-slate-400"></i>
                                                    <span>{ath.name}</span>
                                                    {ath.kyu_dan && (
                                                        <span className="font-bold text-amber-700 dark:text-amber-400 text-[10px]">
                                                            ({ath.kyu_dan})
                                                        </span>
                                                    )}
                                                </span>
                                            ))}
                                            {(!team.athletes || team.athletes.length === 0) && (
                                                <span className="text-xs italic text-rose-600 dark:text-rose-400">
                                                    Belum ada atlet dimasukkan ke tim ini
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Techniques List / Badges */}
                                    <div className="mt-3">
                                        <div className="flex items-center justify-between mb-2">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 print:text-[9px]">
                                                Komposisi & Urutan Teknik ({team.techniques?.length || 0} Teknik)
                                            </p>
                                            {!team.has_techniques && (
                                                <Badge variant="red" size="sm" dot>
                                                    Belum diisi
                                                </Badge>
                                            )}
                                        </div>

                                        {team.has_techniques ? (
                                            <ol className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-2xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/60 print:border-gray-300">
                                                {team.techniques.map((tech, idx) => (
                                                    <li
                                                        key={tech.id || idx}
                                                        className="flex items-center gap-2.5 px-3.5 py-2 text-xs transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40 print:py-1 print:text-[10px]"
                                                    >
                                                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 text-[10px] font-bold shadow-2xs print:h-4 print:w-4 print:text-[9px]">
                                                            {tech.order || idx + 1}
                                                        </span>
                                                        <span className="font-semibold text-slate-900 dark:text-white print:text-black">
                                                            {tech.name}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ol>
                                        ) : (
                                            <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                                                <div className="flex items-center gap-2">
                                                    <i className="fa-solid fa-triangle-exclamation text-amber-600"></i>
                                                    <span>
                                                        Kontingen ini belum mendaftarkan urutan teknik Embu untuk Tim {team.team_number}.
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900/40">
                            Belum ada kontingen atau tim yang terdaftar pada nomor pertandingan Embu ini.
                        </div>
                    )
                ) : (
                    /* RANDORI ATHLETES TABLE */
                    category.randori_athletes && category.randori_athletes.length > 0 ? (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 print:border-gray-300 print:rounded-none print:overflow-visible">
                            <table className="w-full min-w-[450px] text-left text-xs print:min-w-0">
                                <thead className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 print:bg-gray-100 print:border-gray-400 print:text-[9px]">
                                    <tr>
                                        <th className="w-12 px-3 py-2.5 text-center">#</th>
                                        <th className="px-3 py-2.5">Nama Atlet</th>
                                        <th className="px-3 py-2.5">Kontingen</th>
                                        <th className="px-3 py-2.5 text-center">Tingkatan</th>
                                        <th className="px-3 py-2.5 text-right">Berat Badan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 print:divide-gray-200">
                                    {category.randori_athletes.map((ath, idx) => (
                                        <tr key={ath.entry_id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 print:break-inside-avoid">
                                            <td className="px-3 py-2 text-center text-slate-400 font-medium">
                                                {idx + 1}
                                            </td>
                                            <td className="px-3 py-2 font-bold text-slate-900 dark:text-white print:text-xs">
                                                {ath.name}
                                            </td>
                                            <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                                                <span className="font-semibold">{ath.contingent_name}</span>
                                                {ath.contingent_city && (
                                                    <span className="text-slate-400 text-[11px] ml-1">
                                                        ({ath.contingent_city})
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-center">
                                                <Badge variant="gray" size="sm">
                                                    {ath.kyu_dan || '—'}
                                                </Badge>
                                            </td>
                                            <td className="px-3 py-2 text-right font-medium text-slate-800 dark:text-slate-200 font-mono">
                                                {ath.weight ? `${ath.weight} kg` : '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900/40">
                            Belum ada atlet yang terdaftar pada nomor pertandingan Randori ini.
                        </div>
                    )
                )}
            </div>
        </section>
    );
}
