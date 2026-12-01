import React from 'react';

const formatNumber = (value) => new Intl.NumberFormat('id-ID').format(value || 0);
const formatCurrency = (value) => new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
}).format(value || 0);

export default function RegistrationIndexStats({
    stats = {},
    activeEvent,
    canManageRegistrations = false,
    handleStatusTab,
}) {
    const pendingCount = stats.pending_count || 0;
    const paymentReviewCount = stats.payment_review_count || 0;
    const hasPriority = canManageRegistrations && (pendingCount > 0 || paymentReviewCount > 0);
    const priorityTitle = pendingCount > 0
        ? `${formatNumber(pendingCount)} berkas menunggu pemeriksaan`
        : `${formatNumber(paymentReviewCount)} pembayaran menunggu pemeriksaan`;

    return (
        <section className={`overflow-hidden rounded-2xl border bg-white shadow-sm dark:bg-slate-900 ${hasPriority ? 'border-amber-300 dark:border-amber-800' : 'border-emerald-300 dark:border-emerald-800'}`} aria-labelledby="registration-priority-title">
            <div className="grid lg:grid-cols-[minmax(0,1fr)_auto]">
                <div className="p-5 sm:p-6">
                    <p className={`text-xs font-black uppercase tracking-[0.16em] ${hasPriority ? 'text-amber-800 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                        {hasPriority ? 'Prioritas pendaftaran' : 'Kondisi pendaftaran'}
                    </p>
                    <h2 id="registration-priority-title" className="mt-2 text-xl font-black tracking-tight text-slate-950 dark:text-white">
                        {hasPriority ? priorityTitle : 'Tidak ada antrean yang menghambat operasional'}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                        {hasPriority
                            ? 'Selesaikan pemeriksaan agar jumlah peserta untuk drawing dan jadwal tetap akurat.'
                            : 'Seluruh berkas yang masuk telah ditangani. Pantau perubahan dan registrasi baru.'}
                    </p>
                </div>
                {hasPriority && pendingCount > 0 && (
                    <div className="flex items-center border-t border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/30 lg:border-l lg:border-t-0">
                        <button
                            type="button"
                            onClick={() => handleStatusTab('pending')}
                            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#b42318] px-5 text-sm font-black text-white hover:bg-[#941b13] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b42318] focus-visible:ring-offset-2 lg:w-auto"
                        >
                            Tampilkan antrean
                        </button>
                    </div>
                )}
            </div>

            <dl className="grid border-t border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/30 sm:grid-cols-2 xl:grid-cols-4">
                <Metric label="Total berkas" value={formatNumber(stats.total_registrations)} note="registrasi event" />
                <Metric label="Terverifikasi" value={formatNumber(stats.verified_count)} note="siap diproses" />
                <Metric label="Perlu tindakan" value={formatNumber(pendingCount + (stats.rejected_count || 0))} note={`${formatNumber(stats.rejected_count)} perlu revisi`} warning={pendingCount > 0} />
                <Metric
                    label={activeEvent?.is_paid === false ? 'Skema biaya' : 'Pembayaran terverifikasi'}
                    value={activeEvent?.is_paid === false ? 'Gratis' : formatCurrency(stats.total_amount)}
                    note={activeEvent?.is_paid === false ? 'tanpa pembayaran' : `${formatNumber(paymentReviewCount)} perlu diperiksa`}
                />
            </dl>
        </section>
    );
}

function Metric({ label, value, note, warning = false }) {
    return (
        <div className="border-b border-slate-200 px-5 py-4 last:border-b-0 dark:border-slate-800 sm:border-r sm:[&:nth-child(2)]:border-r-0 sm:[&:nth-child(n+3)]:border-b-0 xl:border-b-0 xl:border-r xl:[&:nth-child(2)]:border-r xl:last:border-r-0">
            <dt className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="mt-1 text-xl font-black tabular-nums text-slate-950 dark:text-white">{value}</dd>
            <p className={`mt-0.5 text-xs font-medium ${warning ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500 dark:text-slate-400'}`}>{note}</p>
        </div>
    );
}
