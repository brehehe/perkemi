import Pagination from '@/Components/UI/Navigation/Pagination';
import WorkspaceHeader from './Partials/WorkspaceHeader';
import TableContainer from '@/Components/UI/DataDisplay/TableContainer';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head, router } from '@inertiajs/react';

function StatCard({ icon, label, value, helper, tone = 'amber' }) {
    const tones = {
        amber: 'bg-amber-50 text-amber-700 border-amber-200',
        emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        blue: 'bg-blue-50 text-blue-700 border-blue-200',
        slate: 'bg-slate-100 text-slate-700 border-slate-200',
    };

    return (
        <article className={`rounded-2xl border bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-5 ${tones[tone].split(' ')[2]}`}>
            <div className="flex items-center justify-between">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>
                    <i className={`fa-solid ${icon}`} aria-hidden="true" />
                </span>
            </div>
            <p className="mt-4 text-xs font-semibold text-slate-600 dark:text-slate-300">{label}</p>
            <p className="mt-1 text-2xl font-black text-slate-950 dark:text-slate-100">{value}</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{helper}</p>
        </article>
    );
}

export default function AttendanceHistory({
    activeEvent,
    events = [],
    referee,
    summary,
    eventAttendances = [],
    courtAttendances = [],
    eventPagination,
    courtPagination,
}) {
    const goToPage = (eventPage, courtPage, only) => router.get('/absensi-wasit', {
        event_id: activeEvent.id, event_page: eventPage, court_page: courtPage,
    }, { only, preserveState: true, preserveScroll: true });

    return (
        <AdminLayout title="Absensi Wasit">
            <Head title="Absensi Wasit | Portal Wasit" />
            <div className="space-y-5 pb-8 sm:space-y-6 sm:pb-10">
                {/* Header Banner */}
                <WorkspaceHeader title="Absensi Wasit" activeEvent={activeEvent} events={events}
                    refereeName={referee.name} currentPath="/absensi-wasit" />

                {/* Summary Cards */}
                <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4" aria-label="Ringkasan kehadiran">
                    <StatCard
                        icon="fa-calendar-day"
                        label="Hari Hadir Event"
                        value={`${summary.total_event_present} Hari`}
                        helper="kehadiran harian tercatat"
                        tone="emerald"
                    />
                    <StatCard
                        icon="fa-location-dot"
                        label="Check-in Court"
                        value={`${summary.total_court_checkins} Kali`}
                        helper="posisi court diverifikasi"
                        tone="blue"
                    />
                    <StatCard
                        icon="fa-clock"
                        label="Absensi Hari Ini"
                        value={summary.today_present ? 'Hadir' : 'Belum Scan'}
                        helper={summary.today_checked_in_at ? `Pukul ${summary.today_checked_in_at}` : summary.today_present ? 'Tercatat' : 'Perlu scan QR event'}
                        tone={summary.today_present ? 'emerald' : 'amber'}
                    />
                    <StatCard
                        icon="fa-gavel"
                        label="Penugasan Court"
                        value={`${summary.assigned_courts_count} Posisi`}
                        helper="ditetapkan oleh Panitera"
                        tone="slate"
                    />
                </section>

                {/* Riwayat Absensi Event Harian */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900" aria-labelledby="event-attendance-title">
                    <div className="border-b border-[#e9e2d8] p-4 sm:p-5">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 id="event-attendance-title" className="text-lg font-bold text-slate-950 dark:text-slate-100">
                                    Riwayat Absensi Harian Event
                                </h2>
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                    Daftar kehadiran harian melalui pemindaian QR Code event dari Panitera.
                                </p>
                            </div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                                Total: {eventPagination.total} Catatan
                            </span>
                        </div>
                    </div>
                    {eventAttendances.length > 0 ? (
                        <TableContainer ariaLabel="Tabel absensi harian event">
                            <table className="responsive-data-table responsive-data-table--cards w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-[#e9e2d8] bg-[#0d2f50] text-[10px] font-bold uppercase tracking-wider text-white">
                                        <th scope="col" className="px-5 py-3 text-center" style={{ width: '50px' }}>No.</th>
                                        <th scope="col" className="px-5 py-3">Hari & Tanggal</th>
                                        <th scope="col" className="px-5 py-3 text-center">Waktu Check-in</th>
                                        <th scope="col" className="px-5 py-3 text-center">Status</th>
                                        <th scope="col" className="px-5 py-3">Keterangan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#eee8e0]">
                                    {eventAttendances.map((att, index) => (
                                        <tr key={att.id || index} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                                            <td data-label="No." className="px-5 py-4 text-center font-bold text-slate-950 dark:text-slate-100">{eventPagination.from + index}</td>
                                            <td data-label="Hari & Tanggal" className="px-5 py-4 font-bold text-slate-900 dark:text-slate-100">{att.date}</td>
                                            <td data-label="Waktu Check-in" className="px-5 py-4 text-center font-mono font-semibold text-slate-950 dark:text-slate-100">{att.checked_in_at}</td>
                                            <td data-label="Status" className="px-5 py-4 text-center">
                                                <span className={`inline-block rounded-full px-3 py-1 text-[11px] font-bold shadow-sm ${att.is_present ? 'bg-[#008b51] text-white' : 'bg-red-500 text-white'}`}>
                                                    {att.status_label}
                                                </span>
                                            </td>
                                            <td data-label="Keterangan" className="px-5 py-4 text-xs text-slate-600 dark:text-slate-300">{att.notes || '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </TableContainer>
                    ) : (
                        <div className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
                            <i className="fa-solid fa-calendar-xmark mb-2 block text-2xl text-slate-400" aria-hidden="true" />
                            Belum ada catatan absensi event yang tersimpan.
                        </div>
                    )}
                    {eventPagination.last_page > 1 && (
                        <Pagination currentPage={eventPagination.current_page} totalPages={eventPagination.last_page}
                            total={eventPagination.total} from={eventPagination.from} to={eventPagination.to}
                            onPageChange={(page) => goToPage(page, courtPagination.current_page, ['eventAttendances', 'eventPagination'])} />
                    )}
                </section>

                {/* Riwayat Check-in Court / Tatami */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900" aria-labelledby="court-attendance-title">
                    <div className="border-b border-[#e9e2d8] p-4 sm:p-5">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 id="court-attendance-title" className="text-lg font-bold text-slate-950 dark:text-slate-100">
                                    Riwayat Check-in Court / Lapangan
                                </h2>
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                    Riwayat verifikasi kehadiran di meja court sebelum memimpin penilaian partai.
                                </p>
                            </div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                                Total: {courtPagination.total} Check-in
                            </span>
                        </div>
                    </div>
                    {courtAttendances.length > 0 ? (
                        <TableContainer ariaLabel="Tabel check-in court">
                            <table className="responsive-data-table responsive-data-table--cards w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-[#e9e2d8] bg-[#0d2f50] text-[10px] font-bold uppercase tracking-wider text-white">
                                        <th scope="col" className="px-5 py-3 text-center" style={{ width: '50px' }}>No.</th>
                                        <th scope="col" className="px-5 py-3">Court / Lapangan</th>
                                        <th scope="col" className="px-5 py-3">Lokasi</th>
                                        <th scope="col" className="px-5 py-3">Tanggal</th>
                                        <th scope="col" className="px-5 py-3 text-center">Waktu Scan</th>
                                        <th scope="col" className="px-5 py-3 text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#eee8e0]">
                                    {courtAttendances.map((cAtt, index) => (
                                        <tr key={cAtt.id || index} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                                            <td data-label="No." className="px-5 py-4 text-center font-bold text-slate-950 dark:text-slate-100">{courtPagination.from + index}</td>
                                            <td data-label="Court" className="px-5 py-4 font-bold text-slate-900 dark:text-slate-100">
                                                <i className="fa-solid fa-map-pin mr-1.5 text-[#b92f24]" aria-hidden="true" />
                                                {cAtt.court_name}
                                            </td>
                                            <td data-label="Lokasi" className="px-5 py-4 text-slate-600 dark:text-slate-300">{cAtt.court_location}</td>
                                            <td data-label="Tanggal" className="px-5 py-4 font-semibold text-slate-950 dark:text-slate-100">{cAtt.date}</td>
                                            <td data-label="Waktu Scan" className="px-5 py-4 text-center font-mono font-semibold text-slate-950 dark:text-slate-100">{cAtt.checked_in_at}</td>
                                            <td data-label="Status" className="px-5 py-4 text-center">
                                                <span className="inline-block rounded-full bg-blue-600 px-3 py-1 text-[11px] font-bold text-white shadow-sm">
                                                    Terverifikasi
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </TableContainer>
                    ) : (
                        <div className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
                            <i className="fa-solid fa-qrcode mb-2 block text-2xl text-slate-400" aria-hidden="true" />
                            Belum ada riwayat check-in court tercatat. Scan QR court pada portal wasit saat bertugas.
                        </div>
                    )}
                    {courtPagination.last_page > 1 && (
                        <Pagination currentPage={courtPagination.current_page} totalPages={courtPagination.last_page}
                            total={courtPagination.total} from={courtPagination.from} to={courtPagination.to}
                            onPageChange={(page) => goToPage(eventPagination.current_page, page, ['courtAttendances', 'courtPagination'])} />
                    )}
                </section>
            </div>
        </AdminLayout>
    );
}
