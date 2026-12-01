import React from 'react';
import { Card, CardHeading, ProgressBar, Feed } from '@/Components/UI';

export default function DashboardParticipationAndFeed({
    latestContingents = [],
    maxAthletesInContingent = 1,
    feedItems = [],
}) {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Partisipasi Kontingen */}
            <Card className="border-slate-200/80 dark:border-slate-800">
                <CardHeading
                    title="Partisipasi Atlet per Kontingen"
                    subtitle="Distribusi jumlah kenshi/atlet terbanyak per kontingen daerah"
                    icon={<i className="fa-solid fa-bars-progress" aria-hidden="true" />}
                />

                <div className="space-y-3.5">
                    {latestContingents?.length > 0 ? (
                        latestContingents.map((con) => {
                            const count = con.athletes_count || 0;
                            const pct = Math.min(100, Math.round((count / maxAthletesInContingent) * 100));

                            return (
                                <div key={con.id} className="space-y-1">
                                    <div className="flex justify-between items-center text-xs">
                                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[200px] sm:max-w-xs">
                                            {con.name}
                                        </span>
                                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                            <strong className="text-slate-800 dark:text-white font-bold">{count}</strong> atlet ({pct}%)
                                        </span>
                                    </div>
                                    <ProgressBar
                                        value={count}
                                        max={maxAthletesInContingent}
                                        variant="primary"
                                        size="sm"
                                    />
                                </div>
                            );
                        })
                    ) : (
                        <p className="text-xs text-slate-400 italic text-center py-6">
                            Belum ada kontingen terdaftar.
                        </p>
                    )}
                </div>
            </Card>

            {/* Aktivitas Terbaru with UI Feed */}
            <Card className="border-slate-200/80 dark:border-slate-800">
                <CardHeading
                    title="Log Aktivitas Terkini"
                    subtitle="Pembaruan pendaftaran kontingen dan hasil pertandingan"
                    icon={<i className="fa-solid fa-clock-rotate-left" aria-hidden="true" />}
                />

                {feedItems.length > 0 ? (
                    <Feed items={feedItems} />
                ) : (
                    <p className="text-xs text-slate-400 italic text-center py-6">
                        Belum ada aktivitas tercatat di log sistem.
                    </p>
                )}
            </Card>
        </div>
    );
}
