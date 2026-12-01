import React from 'react';
import { Card, CardHeading } from '@/Components/UI';
import MedalBarChart from '@/Components/Charts/MedalBarChart';
import StatusDoughnutChart from '@/Components/Charts/StatusDoughnutChart';

export default function DashboardChartsRow({
    isEventMode,
    medalDistribution = { labels: [], gold: [], silver: [], bronze: [] },
    statusBreakdown = {},
    stats = {},
}) {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
            {/* Bar Chart: Medal Distribution (2 cols) */}
            <Card className="lg:col-span-2 flex flex-col justify-between border-slate-200/80 dark:border-slate-800">
                <CardHeading
                    title="Distribusi Medali Kontingen"
                    subtitle={isEventMode ? 'Perolehan medali emas, perak, dan perunggu kontingen teratas' : 'Akumulasi medali lintas kontingen'}
                    icon={<i className="fa-solid fa-chart-column" aria-hidden="true" />}
                />

                {medalDistribution.labels?.length > 0 ? (
                    <div className="w-full min-h-[290px] flex-1">
                        <MedalBarChart
                            labels={medalDistribution.labels}
                            gold={medalDistribution.gold}
                            silver={medalDistribution.silver}
                            bronze={medalDistribution.bronze}
                        />
                    </div>
                ) : (
                    <div className="py-14 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-3">
                            <i className="fa-solid fa-medal text-xl" aria-hidden="true" />
                        </div>
                        <h4 className="text-sm font-bold text-slate-800 dark:text-white">Belum Ada Catatan Medali</h4>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto text-pretty">
                            Medali akan otomatis terdistribusi setelah pertandingan babak final selesai dan diverifikasi panitera.
                        </p>
                    </div>
                )}
            </Card>

            {/* Donut Chart: Registration Status (1 col) */}
            <Card className="flex flex-col justify-between border-slate-200/80 dark:border-slate-800">
                <CardHeading
                    title="Status Berkas Registrasi"
                    subtitle="Pemeriksaan berkas atlet & official"
                    icon={<i className="fa-solid fa-chart-pie" aria-hidden="true" />}
                />

                <div className="h-44 flex items-center justify-center my-2">
                    <StatusDoughnutChart
                        verified={statusBreakdown.verified || 0}
                        pending={statusBreakdown.pending || 0}
                        rejected={statusBreakdown.rejected || 0}
                    />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#27ae60] shrink-0" aria-hidden="true" />
                        <span className="text-slate-600 dark:text-slate-400 font-medium">
                            Disetujui ({stats.verification_rate || 0}%)
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b] shrink-0" aria-hidden="true" />
                        <span className="text-slate-600 dark:text-slate-400 font-medium">
                            Pending ({statusBreakdown.pending || 0})
                        </span>
                    </div>
                    <div className="flex items-center gap-2 col-span-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#e74c3c] shrink-0" aria-hidden="true" />
                        <span className="text-slate-600 dark:text-slate-400 font-medium">
                            Ditolak / Revisi ({statusBreakdown.rejected || 0})
                        </span>
                    </div>
                </div>
            </Card>
        </div>
    );
}
