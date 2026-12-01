import Button from '@/Components/UI/Elements/Button';
import Checkbox from '@/Components/UI/Forms/Checkbox';
import { useForm } from '@inertiajs/react';
import React, { memo, useMemo, useState } from 'react';

function SchoolReviewItem({ athlete, registration, canVerify }) {
    const form = useForm({ confirmed: false });
    const base = `/admin/pendaftaran/registrasi/${registration.id}/athletes/${athlete.id}`;
    const documentRequired = Boolean(registration.event?.participant_rules?.require_school_document);

    return (
        <article className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">{athlete.name}</span>
                    <span className="text-xs text-slate-400">({athlete.kyu_dan || 'Kyu -'})</span>
                </div>
                <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        athlete.school_verification_valid
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                    }`}
                >
                    <span
                        className={`h-1.5 w-1.5 rounded-full ${
                            athlete.school_verification_valid ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                    />
                    {athlete.school_verification_valid ? 'Terverifikasi' : 'Perlu Verifikasi'}
                </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
                <span className="font-semibold text-slate-800 dark:text-slate-200">{athlete.school_name || 'Sekolah belum diisi'}</span>
                {' · '}
                <span>{athlete.school_level || 'Jenjang -'}</span>
                {' · '}
                <span>Kelas {athlete.school_grade || '—'}</span>
                {' · '}
                <span>Tahun Masuk {athlete.school_entry_year || '—'}</span>
            </p>

            {athlete.eligibility_errors?.length > 0 && (
                <ul className="list-disc space-y-0.5 pl-4 text-xs text-rose-600 dark:text-rose-400">
                    {athlete.eligibility_errors.map((error) => (
                        <li key={error}>{error}</li>
                    ))}
                </ul>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                {athlete.school_document_path ? (
                    <a
                        href={`${base}/school-document`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#c2272d] hover:underline"
                    >
                        <i className="fa-solid fa-file-pdf" /> Buka Bukti Sekolah / Rapor
                    </a>
                ) : (
                    <span className="text-slate-400">
                        {documentRequired
                            ? 'Bukti dokumen sekolah belum diunggah.'
                            : 'Dokumen tidak diunggah (opsional).'}
                    </span>
                )}

                {canVerify && !athlete.school_verification_valid && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(`${base}/verify-school`, {
                                preserveScroll: true,
                                onSuccess: () => form.reset(),
                            });
                        }}
                        className="flex items-center gap-3 w-full sm:w-auto justify-end"
                    >
                        <Checkbox
                            id={`school-confirm-${athlete.id}`}
                            checked={form.data.confirmed}
                            onChange={(e) => form.setData('confirmed', e.target.checked)}
                            label="Setujui identitas & status pelajar"
                        />
                        <Button
                            type="submit"
                            size="sm"
                            disabled={!form.data.confirmed || (documentRequired && !athlete.school_document_path)}
                            loading={form.processing}
                        >
                            Verifikasi
                        </Button>
                    </form>
                )}
            </div>
        </article>
    );
}

function SchoolVerificationSectionComponent({
    registration,
    athletes = [],
    canVerify = false,
    onBackToAthletes,
}) {
    const [search, setSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'pending', 'verified'
    const [page, setPage] = useState(1);
    const perPage = 10;

    const filtered = useMemo(() => {
        let result = athletes;
        if (filterStatus === 'pending') {
            result = result.filter((a) => !a.school_verification_valid);
        } else if (filterStatus === 'verified') {
            result = result.filter((a) => a.school_verification_valid);
        }
        if (search.trim()) {
            const q = search.toLowerCase().trim();
            result = result.filter(
                (a) =>
                    (a.name && a.name.toLowerCase().includes(q)) ||
                    (a.school_name && a.school_name.toLowerCase().includes(q))
            );
        }
        return result;
    }, [athletes, filterStatus, search]);

    const totalPages = Math.ceil(filtered.length / perPage) || 1;
    const paginated = useMemo(() => {
        const start = (page - 1) * perPage;
        return filtered.slice(start, start + perPage);
    }, [filtered, page, perPage]);

    if (!registration.event?.participant_rules?.enabled) {
        return null;
    }

    return (
        <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-800/40 p-4 sm:p-5">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Pemeriksaan & Verifikasi Data Sekolah Siswa
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                    Periksa status pelajar aktif, kelas, tahun masuk, dan surat keterangan sekolah atlet sesuai aturan panitia.
                </p>
            </div>

            {/* Filter Toolbar */}
            <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-3 flex flex-col sm:flex-row items-center gap-3">
                <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs w-full sm:w-auto">
                    <button
                        type="button"
                        onClick={() => {
                            setFilterStatus('all');
                            setPage(1);
                        }}
                        className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer ${
                            filterStatus === 'all'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-500'
                        }`}
                    >
                        Semua ({athletes.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setFilterStatus('pending');
                            setPage(1);
                        }}
                        className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer ${
                            filterStatus === 'pending'
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'text-slate-500'
                        }`}
                    >
                        Perlu Verifikasi ({athletes.filter((a) => !a.school_verification_valid).length})
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setFilterStatus('verified');
                            setPage(1);
                        }}
                        className={`px-3 py-1 font-semibold rounded-md transition-colors cursor-pointer ${
                            filterStatus === 'verified'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'text-slate-500'
                        }`}
                    >
                        Terverifikasi ({athletes.filter((a) => a.school_verification_valid).length})
                    </button>
                </div>

                <div className="relative min-w-0 flex-1 w-full">
                    <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                    <input
                        type="search"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Cari atlet atau asal sekolah..."
                        className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 py-1 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-[#c2272d] focus:outline-hidden dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                </div>
            </div>

            {/* Paginated School Reviews */}
            <div className="space-y-3">
                {paginated.length > 0 ? (
                    paginated.map((athlete) => (
                        <SchoolReviewItem
                            key={athlete.id}
                            athlete={athlete}
                            registration={registration}
                            canVerify={canVerify}
                        />
                    ))
                ) : (
                    <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
                        Tidak ada atlet yang memenuhi filter pencarian sekolah.
                    </div>
                )}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
                <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p>
                        Halaman {page} dari {totalPages}
                    </p>
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-40"
                        >
                            <i className="fa-solid fa-chevron-left text-[10px] mr-1" /> Sebelumnya
                        </button>
                        <button
                            type="button"
                            disabled={page >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-40"
                        >
                            Berikutnya <i className="fa-solid fa-chevron-right text-[10px] ml-1" />
                        </button>
                    </div>
                </div>
            )}

            <div className="flex justify-start pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button variant="outline" size="sm" type="button" onClick={onBackToAthletes}>
                    ← Kembali ke Profil Atlet
                </Button>
            </div>
        </div>
    );
}

export default memo(SchoolVerificationSectionComponent);
