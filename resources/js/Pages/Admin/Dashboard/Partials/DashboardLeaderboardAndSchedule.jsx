import React from 'react';
import { Link } from '@inertiajs/react';
import { Card, CardHeading, Badge, Avatar } from '@/Components/UI';

export default function DashboardLeaderboardAndSchedule({
    isEventMode,
    activeEvent,
    medalDistribution = { ranking_label: '', contingents: [] },
    todaySchedules = [],
}) {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
            {/* Top Kontingen (Leaderboard) */}
            <Card className="border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
                <div>
                    <CardHeading
                        title="Klasemen Medali Kontingen"
                        subtitle={medalDistribution.ranking_label ? `Standar: ${medalDistribution.ranking_label}` : 'Peringkat perolehan medali (Emas > Perak > Perunggu)'}
                        icon={<i className="fa-solid fa-trophy" aria-hidden="true" />}
                    />

                    {/* Leaderboard list */}
                    <div className="space-y-1.5 divide-y divide-slate-100 dark:divide-slate-800/80">
                        {medalDistribution.contingents?.length > 0 ? (
                            medalDistribution.contingents.slice(0, 7).map((con, idx) => {
                                const rank = con.rank || idx + 1;
                                const isFirst = rank === 1;
                                const isSecond = rank === 2;
                                const isThird = rank === 3;

                                return (
                                    <div key={con.id || idx} className="pt-2.5 pb-1 flex items-center gap-3">
                                        {/* Rank Badge */}
                                        <div className="w-7 text-center shrink-0">
                                            {isFirst ? (
                                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-500 text-white font-bold text-xs shadow-2xs tabular-nums">
                                                    1
                                                </span>
                                            ) : isSecond ? (
                                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-400 text-white font-bold text-xs shadow-2xs tabular-nums">
                                                    2
                                                </span>
                                            ) : isThird ? (
                                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-700 text-white font-bold text-xs shadow-2xs tabular-nums">
                                                    3
                                                </span>
                                            ) : (
                                                <span className="text-xs font-bold text-slate-400 tabular-nums">
                                                    {rank}
                                                </span>
                                            )}
                                        </div>

                                        <Avatar
                                            name={con.name}
                                            size="sm"
                                        />

                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                {con.name}
                                            </h4>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                                <span className="text-amber-600 dark:text-amber-400 font-semibold">{con.gold_count} E</span> ·{' '}
                                                <span className="text-slate-500 dark:text-slate-300 font-semibold">{con.silver_count} P</span> ·{' '}
                                                <span className="text-amber-800 dark:text-amber-500 font-semibold">{con.bronze_count} B</span>
                                            </p>
                                        </div>

                                        <div className="font-sans font-bold text-xs sm:text-sm text-slate-900 dark:text-white shrink-0 tabular-nums">
                                            {con.total_points ?? con.total_score} <span className="text-[10px] text-slate-400 font-normal">Poin</span>
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <p className="text-xs text-slate-400 italic text-center py-6">
                                Belum ada data perolehan medali untuk ditampilkan.
                            </p>
                        )}
                    </div>
                </div>
            </Card>

            {/* Jadwal & Rundown Hari Ini */}
            <Card className="border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
                <div>
                    <CardHeading
                        title="Jadwal & Agenda Hari Ini"
                        subtitle="Rundown pertandingan dan sesi tatami aktif"
                        icon={<i className="fa-solid fa-calendar-day" aria-hidden="true" />}
                        action={
                            <Badge variant="gray">
                                {new Date().toLocaleDateString('id-ID', {
                                    weekday: 'short',
                                    day: 'numeric',
                                    month: 'short',
                                })}
                            </Badge>
                        }
                    />

                    <div className="space-y-3">
                        {todaySchedules?.length > 0 ? (
                            <div className="space-y-3 divide-y divide-slate-100 dark:divide-slate-800">
                                {todaySchedules.map((item, idx) => (
                                    <div key={item.id || idx} className="pt-3 first:pt-0 flex items-start gap-3">
                                        <div className="font-mono text-xs font-bold text-[#c0392b] dark:text-[#f0c060] min-w-14 pt-0.5 tabular-nums">
                                            {item.time}
                                        </div>
                                        <div className="w-2 h-2 rounded-full bg-[#c0392b] mt-1.5 shrink-0" aria-hidden="true" />
                                        <div className="min-w-0 flex-1">
                                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                {item.name}
                                            </h4>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                                <span className="font-semibold text-slate-700 dark:text-slate-300">{item.type}</span>
                                                {item.description ? ` · ${item.description}` : ''}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="py-12 px-4 text-center">
                                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
                                    <i className="fa-solid fa-calendar-check text-xl" aria-hidden="true" />
                                </div>
                                <h4 className="text-sm font-bold text-slate-800 dark:text-white">Tidak Ada Agenda Hari Ini</h4>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto text-pretty">
                                    Agenda pertandingan berlangsung sesuai jadwal resmi event. Buka menu jadwal untuk melihat rundown sesi dan bagan pertandingan lengkap.
                                </p>
                                {isEventMode && (
                                    <div className="mt-4">
                                        <Link
                                            href={`/admin/pertandingan/jadwal?event_id=${activeEvent?.id}`}
                                            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-[#8a631c] shadow-sm transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:border-amber-800 dark:bg-amber-950/30 dark:text-[#f0c060]"
                                        >
                                            <span>Buka Jadwal & Bagan</span>
                                            <i className="fa-solid fa-arrow-right text-[10px]" aria-hidden="true" />
                                        </Link>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </Card>
        </div>
    );
}
