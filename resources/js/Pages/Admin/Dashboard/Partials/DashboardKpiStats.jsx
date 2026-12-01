import React from 'react';

const formatNumber = (value) => new Intl.NumberFormat('id-ID').format(value || 0);

export default function DashboardKpiStats({
    isEventMode,
    stats = {},
    eventCount = 0,
    medalStats = {},
    statusBreakdown = {},
}) {
    const totalMedals = (medalStats.gold || 0) + (medalStats.silver || 0) + (medalStats.bronze || 0);
    const items = [
        {
            label: isEventMode ? 'Atlet terdaftar' : 'Atlet lintas event',
            value: formatNumber(stats.total_athletes),
            note: `${formatNumber(stats.total_contingents)} kontingen`,
        },
        {
            label: isEventMode ? 'Registrasi masuk' : 'Total registrasi',
            value: formatNumber(stats.total_registrations),
            note: `${formatNumber(stats.pending_count)} perlu verifikasi`,
            warning: (stats.pending_count || 0) > 0,
        },
        {
            label: 'Tingkat verifikasi',
            value: `${stats.verification_rate || 0}%`,
            note: `${formatNumber(statusBreakdown.verified)} berkas disetujui`,
        },
        {
            label: isEventMode ? 'Medali tercatat' : 'Event terjangkau',
            value: formatNumber(isEventMode ? totalMedals : eventCount),
            note: isEventMode
                ? `${formatNumber(medalStats.gold)} emas · ${formatNumber(medalStats.silver)} perak · ${formatNumber(medalStats.bronze)} perunggu`
                : 'sesuai hak akses akun',
        },
    ];

    return (
        <dl className="mb-6 grid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 xl:grid-cols-4">
            {items.map((item) => (
                <div key={item.label} className="border-b border-slate-200 p-5 dark:border-slate-800 sm:border-r sm:[&:nth-child(2)]:border-r-0 sm:[&:nth-child(n+3)]:border-b-0 xl:border-b-0 xl:border-r xl:[&:nth-child(2)]:border-r xl:last:border-r-0">
                    <dt className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">{item.label}</dt>
                    <dd className="mt-2 text-2xl font-black tracking-tight tabular-nums text-slate-950 dark:text-white">{item.value}</dd>
                    <p className={`mt-1 text-xs font-medium ${item.warning ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500 dark:text-slate-400'}`}>{item.note}</p>
                </div>
            ))}
        </dl>
    );
}
