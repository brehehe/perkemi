import React from 'react';
import { Link } from '@inertiajs/react';
import TableContainer from '@/Components/UI/DataDisplay/TableContainer';
import Button from '@/Components/UI/Elements/Button';
import Pagination from '@/Components/UI/Navigation/Pagination';

const formatCurrency = (value) => new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
}).format(value || 0);

const formatDate = (value) => value
    ? new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : '-';

export default function RegistrationIndexTable({
    registrations = { data: [] },
    activeEvent,
    handlePageChange,
    setSelectedRegistration,
    handleVerify,
    getStatusBadge,
    getPaymentStatusBadge,
    canEditRegistrations = false,
    canManageRegistrations = false,
    isFiltering = false,
    hasFilters = false,
}) {
    const rows = registrations.data || [];
    const detailUrl = (registration) => `/admin/pendaftaran/registrasi/${registration.id}/detail?event_id=${activeEvent?.id || registration.event_id}`;

    if (rows.length === 0) {
        return (
            <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-slate-700 dark:bg-slate-900" aria-live="polite">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <i className="fa-solid fa-folder-open" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-white">{hasFilters ? 'Tidak ada berkas yang sesuai' : 'Belum ada berkas registrasi'}</h2>
                {hasFilters && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Ubah status atau kata pencarian untuk melihat berkas lain.</p>}
            </section>
        );
    }

    return (
        <section inert={isFiltering} aria-busy={isFiltering} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" aria-label="Daftar registrasi kontingen">
            <div className="divide-y divide-slate-200 dark:divide-slate-800 md:hidden">
                {rows.map((registration) => (
                    <article key={registration.id} className="p-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="font-mono text-[11px] font-bold text-[#9f1d14] dark:text-rose-300">{registration.registration_number}</p>
                                <h2 className="mt-1 truncate text-sm font-black text-slate-950 dark:text-white">{registration.contingent?.name || 'Kontingen tanpa nama'}</h2>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{registration.contingent?.city || 'Wilayah belum diisi'} · {formatDate(registration.created_at)}</p>
                            </div>
                            {getStatusBadge(registration.status)}
                        </div>

                        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/50">
                            <div>
                                <dt className="text-slate-500 dark:text-slate-400">Manajer</dt>
                                <dd className="mt-0.5 font-bold text-slate-800 dark:text-slate-200">{registration.contingent?.manager_name || '-'}</dd>
                            </div>
                            <div>
                                <dt className="text-slate-500 dark:text-slate-400">Biaya</dt>
                                <dd className="mt-0.5 font-bold text-slate-800 dark:text-slate-200">{activeEvent?.is_paid === false ? 'Gratis' : formatCurrency(registration.final_amount || registration.total_amount)}</dd>
                            </div>
                            <div className="col-span-2">
                                <dt className="text-slate-500 dark:text-slate-400">Pembayaran</dt>
                                <dd className="mt-1">{getPaymentStatusBadge(registration.payment_status, activeEvent?.is_paid !== false)}</dd>
                            </div>
                        </dl>

                        <div className="mt-4 grid grid-cols-2 gap-2">
                            <Button as={Link} href={detailUrl(registration)} variant="primary" size="sm" className="min-h-11 rounded-xl">
                                {canEditRegistrations ? 'Kelola peserta' : 'Lihat peserta'}
                            </Button>
                            <Button variant="outline" size="sm" className="min-h-11 rounded-xl" onClick={() => setSelectedRegistration(registration)}>Rincian</Button>
                            {canManageRegistrations && registration.status !== 'verified' && (
                                <Button variant="secondary" size="sm" className="col-span-2 min-h-11 rounded-xl" onClick={() => handleVerify(registration.id)}>Setujui berkas</Button>
                            )}
                        </div>
                    </article>
                ))}
            </div>

            <TableContainer className="hidden custom-scrollbar md:block" ariaLabel="Tabel registrasi kontingen">
                <table className="w-full border-collapse text-left">
                    <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                            <th scope="col" className="px-4 py-3.5">Kontingen</th>
                            <th scope="col" className="px-4 py-3.5">Manajer</th>
                            <th scope="col" className="px-4 py-3.5">Biaya</th>
                            <th scope="col" className="px-4 py-3.5">Pembayaran</th>
                            <th scope="col" className="px-4 py-3.5">Berkas</th>
                            <th scope="col" className="px-4 py-3.5 text-right">Tindakan</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm dark:divide-slate-800/70">
                        {rows.map((registration) => (
                            <tr key={registration.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                                <td className="px-4 py-4">
                                    <p className="font-black text-slate-950 dark:text-white">{registration.contingent?.name || 'Kontingen tanpa nama'}</p>
                                    <p className="mt-1 font-mono text-[11px] font-bold text-[#9f1d14] dark:text-rose-300">{registration.registration_number}</p>
                                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{registration.contingent?.city || '-'} · {formatDate(registration.created_at)}</p>
                                </td>
                                <td className="whitespace-nowrap px-4 py-4">
                                    <p className="font-semibold text-slate-800 dark:text-slate-200">{registration.contingent?.manager_name || '-'}</p>
                                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{registration.contingent?.phone || '-'}</p>
                                </td>
                                <td className="whitespace-nowrap px-4 py-4 font-bold text-slate-900 dark:text-white">
                                    {activeEvent?.is_paid === false ? 'Gratis' : formatCurrency(registration.final_amount || registration.total_amount)}
                                </td>
                                <td className="whitespace-nowrap px-4 py-4">{getPaymentStatusBadge(registration.payment_status, activeEvent?.is_paid !== false)}</td>
                                <td className="whitespace-nowrap px-4 py-4">{getStatusBadge(registration.status)}</td>
                                <td className="whitespace-nowrap px-4 py-4 text-right">
                                    <div className="inline-flex items-center gap-2">
                                        {canManageRegistrations && registration.status !== 'verified' && (
                                            <Button variant="secondary" size="sm" className="min-h-11 rounded-xl" onClick={() => handleVerify(registration.id)}>Setujui</Button>
                                        )}
                                        <Button variant="outline" size="sm" className="min-h-11 rounded-xl" onClick={() => setSelectedRegistration(registration)}>Rincian</Button>
                                        <Button as={Link} href={detailUrl(registration)} variant="primary" size="sm" className="min-h-11 rounded-xl">
                                            {canEditRegistrations ? 'Kelola' : 'Lihat'}
                                        </Button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </TableContainer>

            {registrations.total > 0 && (
                <Pagination pagination={registrations} onPageChange={handlePageChange} label="kontingen" variant="footer" />
            )}
        </section>
    );
}
