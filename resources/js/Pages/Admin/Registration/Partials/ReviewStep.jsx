import Button from '@/Components/UI/Elements/Button';
import Badge from '@/Components/UI/Elements/Badge';
import Combobox from '@/Components/UI/Forms/Combobox';
import { Link } from '@inertiajs/react';
import React, { memo, useMemo, useState } from 'react';

const money = (value) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(Number(value || 0));

function FocusedCategoryDetail({ category, members, teamTechniques, ageCategories, onEdit }) {
    const isEmbu = category.type === 'embu';
    const teams = useMemo(() => {
        return [...new Set(members.map(({ entry }) => Number(entry.team_number || 1)))].sort(
            (a, b) => a - b
        );
    }, [members]);

    const ageName = (athlete) =>
        ageCategories.find((group) => group.id === athlete.event_age_category_id)?.name ||
        'Kelompok belum dipilih';

    return (
        <article className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xs">
            {/* Header info */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2.5">
                    <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${isEmbu
                                ? 'bg-[#c2272d] text-white shadow-xs'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                            }`}
                    >
                        {isEmbu ? 'EM' : 'RA'}
                    </span>
                    <div>
                        <div className="flex items-center gap-1.5">
                            <Badge variant={isEmbu ? 'red' : 'gold'} size="sm">
                                {isEmbu ? 'Embu' : 'Randori'}
                            </Badge>
                            <span className="text-[10px] text-slate-400">•</span>
                            <Badge variant="gray" size="sm">
                                {members.length} atlet
                            </Badge>
                            {isEmbu && (
                                <>
                                    <span className="text-[10px] text-slate-400">•</span>
                                    <Badge variant="gray" size="sm">
                                        {teams.length} tim
                                    </Badge>
                                </>
                            )}
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                            {category.name}
                        </h4>
                    </div>
                </div>

                {onEdit && (
                    <Button
                        pill
                        size="xs"
                        variant="ghost"
                        type="button"
                        onClick={() => onEdit(category.id)}
                        iconRight={<i className="fa-solid fa-arrow-right text-[10px]" />}
                    >
                        {isEmbu ? 'Edit Tim & Teknik' : 'Edit Nomor'}
                    </Button>
                )}
            </div>

            {/* Content view */}
            {isEmbu ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {teams.map((team) => {
                        const teamMembers = members.filter(
                            ({ entry }) => Number(entry.team_number || 1) === team
                        );
                        const assignedTechniques = teamTechniques
                            .filter(
                                (item) =>
                                    item.event_match_category_id === category.id &&
                                    Number(item.team_number) === team
                            )
                            .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));

                        return (
                            <div key={team} className="p-4 sm:p-5">
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <h5 className="font-extrabold text-xs text-slate-900 dark:text-white">
                                            Tim {team}
                                        </h5>
                                        <Badge variant="green" size="sm">
                                            {teamMembers.length}/{category.max_athletes_per_team} atlet
                                        </Badge>
                                    </div>
                                    <span className="text-[11px] font-medium text-slate-500">
                                        {assignedTechniques.length > 0 ? (
                                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                                <i className="fa-solid fa-check-circle mr-1" />
                                                {assignedTechniques.length} teknik terdaftar
                                            </span>
                                        ) : (
                                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                                <i className="fa-solid fa-circle-exclamation mr-1" />
                                                Teknik belum diatur
                                            </span>
                                        )}
                                    </span>
                                </div>

                                <div className="grid gap-4 lg:grid-cols-2">
                                    {/* Athlete Column */}
                                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-slate-50/40 dark:bg-slate-800/20">
                                        <div className="bg-slate-100/70 dark:bg-slate-800/60 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            Anggota Tim
                                        </div>
                                        <ol className="divide-y divide-slate-100 dark:divide-slate-800 text-xs p-2 space-y-1">
                                            {teamMembers.map(({ athlete, entry }, idx) => (
                                                <li key={entry.id} className="flex items-center gap-2.5 py-1 px-1.5">
                                                    <span className="h-5 w-5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                                                        {idx + 1}
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                                                            {athlete.name}
                                                        </p>
                                                        <p className="text-[10px] text-slate-500 truncate">
                                                            {ageName(athlete)} · {athlete.kyu_dan || 'Kyu -'}
                                                        </p>
                                                    </div>
                                                </li>
                                            ))}
                                        </ol>
                                    </div>

                                    {/* Techniques Column - Compact 2-column or list */}
                                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-slate-50/40 dark:bg-slate-800/20">
                                        <div className="bg-slate-100/70 dark:bg-slate-800/60 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                                            <span>Urutan Komposisi Teknik</span>
                                            <span className="text-slate-400 font-normal">
                                                {assignedTechniques.length} teknik
                                            </span>
                                        </div>
                                        {assignedTechniques.length > 0 ? (
                                            <ol className="divide-y divide-slate-100 dark:divide-slate-800 text-xs p-2 space-y-0.5">
                                                {assignedTechniques.map((item, index) => (
                                                    <li
                                                        key={item.id}
                                                        className="flex items-center gap-2 py-1 px-1.5 text-slate-700 dark:text-slate-300 truncate"
                                                    >
                                                        <span className="h-5 w-5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                                            {index + 1}
                                                        </span>
                                                        <span className="font-medium truncate">
                                                            {item.technique?.name || 'Teknik Embu'}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ol>
                                        ) : (
                                            <div className="p-4 text-center text-xs text-amber-600 dark:text-amber-400 font-medium">
                                                Belum ada teknik yang ditentukan untuk tim ini.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="p-4 sm:p-5">
                    <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                        {members.map(({ athlete, entry }) => (
                            <div
                                key={entry.id}
                                className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20 p-3 text-xs"
                            >
                                <p className="font-semibold text-slate-900 dark:text-white truncate">
                                    {athlete.name}
                                </p>
                                <p className="text-[10px] text-slate-500 mt-0.5">
                                    {ageName(athlete)} · {athlete.kyu_dan || 'Kyu -'}
                                </p>
                                <div className="mt-2 flex items-center gap-1.5">
                                    <Badge variant="blue" size="sm">
                                        {athlete.weight ? `${athlete.weight} kg` : 'Berat -'}
                                    </Badge>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </article>
    );
}

const MemoizedFocusedCategoryDetail = memo(FocusedCategoryDetail);

export default function ReviewStep({
    registration,
    athletes = [],
    officials = [],
    categories = [],
    ageCategories = [],
    paymentMethods = [],
    teamTechniques = [],
    go,
    readOnly = false,
}) {
    const grouped = useMemo(() => {
        const entriesByCatId = new Map();
        for (const athlete of athletes) {
            for (const entry of athlete.match_category_entries || []) {
                const catId = entry.event_match_category_id;
                if (!entriesByCatId.has(catId)) {
                    entriesByCatId.set(catId, []);
                }
                entriesByCatId.get(catId).push({ athlete, entry });
            }
        }

        return categories
            .map((category) => ({
                category,
                members: entriesByCatId.get(category.id) || [],
            }))
            .filter((row) => row.members.length > 0);
    }, [categories, athletes]);

    const techniquesCountByCategory = useMemo(() => {
        const map = new Map();
        for (const item of teamTechniques) {
            const catId = item.event_match_category_id;
            map.set(catId, (map.get(catId) || 0) + 1);
        }
        return map;
    }, [teamTechniques]);

    const registeredAthletes = useMemo(() => {
        return athletes.filter((item) => item.match_category_entries?.length).length;
    }, [athletes]);

    const isPaid = registration.event?.is_paid !== false;
    const method = paymentMethods.find((item) => item.id === registration.payment_method_id);

    const paymentStatus = !isPaid
        ? 'Tidak perlu pembayaran'
        : registration.payment_status === 'submitted'
            ? 'Menunggu verifikasi'
            : registration.payment_status === 'verified'
                ? 'Terverifikasi'
                : registration.payment_status === 'rejected'
                    ? 'Perlu diajukan ulang'
                    : 'Belum dibayar';

    const isComplete =
        grouped.length > 0 && (!isPaid || Boolean(method && registration.verification_code));

    // Interactive View States for Concise Display
    const [viewMode, setViewMode] = useState('focus'); // 'focus' (compact per-category) or 'table' (summary table)
    const [filterType, setFilterType] = useState('all'); // 'all', 'embu', 'randori'
    const [selectedCategoryId, setSelectedCategoryId] = useState(grouped[0]?.category?.id || '');
    const [tablePage, setTablePage] = useState(1);
    const tablePerPage = 25;

    const filteredRows = useMemo(() => {
        if (filterType === 'embu') {
            return grouped.filter((r) => r.category.type === 'embu');
        }
        if (filterType === 'randori') {
            return grouped.filter((r) => r.category.type !== 'embu');
        }
        return grouped;
    }, [grouped, filterType]);

    const totalTablePages = Math.ceil(filteredRows.length / tablePerPage) || 1;
    const paginatedTableRows = useMemo(() => {
        const start = (tablePage - 1) * tablePerPage;
        return filteredRows.slice(start, start + tablePerPage);
    }, [filteredRows, tablePage, tablePerPage]);

    const handleFilterTypeChange = (type) => {
        setFilterType(type);
        setTablePage(1);
    };

    // Active category row
    const currentRow = useMemo(() => {
        return (
            filteredRows.find((r) => r.category.id === selectedCategoryId) ||
            grouped.find((r) => r.category.id === selectedCategoryId) ||
            filteredRows[0] ||
            grouped[0] ||
            null
        );
    }, [filteredRows, selectedCategoryId, grouped]);

    const currentIndex = useMemo(() => {
        return filteredRows.findIndex((r) => r.category.id === currentRow?.category?.id);
    }, [filteredRows, currentRow]);

    const handlePrev = () => {
        if (currentIndex > 0) {
            setSelectedCategoryId(filteredRows[currentIndex - 1].category.id);
        }
    };

    const handleNext = () => {
        if (currentIndex < filteredRows.length - 1) {
            setSelectedCategoryId(filteredRows[currentIndex + 1].category.id);
        }
    };

    // Combobox Options for SelectSearch
    const comboboxOptions = useMemo(() => {
        return filteredRows.map(({ category, members }) => {
            const isEmbu = category.type === 'embu';
            return {
                value: category.id,
                label: category.name,
                sublabel: `${isEmbu ? 'Embu' : 'Randori'} · ${members.length} atlet terdaftar`,
            };
        });
    }, [filteredRows]);

    const embuCount = useMemo(() => grouped.filter((r) => r.category.type === 'embu').length, [grouped]);
    const randoriCount = useMemo(() => grouped.filter((r) => r.category.type !== 'embu').length, [grouped]);

    return (
        <div className="space-y-6 text-sm">
            {/* Review Header Banner */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-800/40 p-5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="red" size="sm" dot>
                        Pemeriksaan Akhir (Review)
                    </Badge>
                    <span className="text-xs text-slate-500 font-medium">
                        Nomor Registrasi: <strong className="text-slate-800 dark:text-slate-200 font-mono">{registration.registration_number}</strong>
                    </span>
                </div>

                <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                    Verifikasi Ringkasan Berkas Kontingen
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {readOnly
                        ? 'Registrasi telah diverifikasi. Seluruh berkas berikut telah dikunci dalam mode arsip resmi.'
                        : 'Pastikan data kontingen, official pendamping, atlet, nomor tanding, dan pembayaran telah lengkap.'}
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-3.5 shadow-2xs">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                            <span>Atlet Bertanding</span>
                            <Badge variant="blue" size="sm">
                                <i className="fa-solid fa-user-check text-[10px]" />
                            </Badge>
                        </div>
                        <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">
                            {registeredAthletes}{' '}
                            <span className="text-xs font-normal text-slate-400">/ {athletes.length} atlet</span>
                        </p>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-3.5 shadow-2xs">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                            <span>Nomor Tanding</span>
                            <Badge variant="gold" size="sm">
                                <i className="fa-solid fa-trophy text-[10px]" />
                            </Badge>
                        </div>
                        <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">
                            {grouped.length}{' '}
                            <span className="text-xs font-normal text-slate-400">Nomor Diikuti</span>
                        </p>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-3.5 shadow-2xs">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                            <span>Biaya Registrasi</span>
                            <Badge variant={registration.payment_status === 'verified' ? 'green' : 'gold'} size="sm">
                                {isPaid ? (registration.payment_status === 'verified' ? 'Lunas' : 'Menunggu') : 'Gratis'}
                            </Badge>
                        </div>
                        <p className="mt-1 text-xl font-black text-emerald-600 dark:text-emerald-400">
                            {isPaid ? money(registration.final_amount) : 'Gratis (KONI)'}
                        </p>
                    </div>
                </div>
            </div>

            {/* Summary Profile & Payment Cards */}
            <div className="grid gap-4 lg:grid-cols-2">
                {/* Contingent Info Card */}
                <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-5 shadow-2xs">
                    <div className="flex items-center justify-between">
                        <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                            <i className="fa-solid fa-flag text-slate-400" />
                            Profil Kontingen
                        </h4>
                        {!readOnly && (
                            <Button
                                pill
                                size="xs"
                                variant="ghost"
                                type="button"
                                onClick={() => go(1)}
                                iconLeft={<i className="fa-solid fa-pen-to-square text-[10px]" />}
                            >
                                Ubah Data
                            </Button>
                        )}
                    </div>

                    <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                        {registration.contingent?.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                        {registration.contingent?.city} · Manajer: <strong>{registration.contingent?.manager_name}</strong>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                        {registration.contingent?.phone} · {registration.contingent?.email || '-'}
                    </p>
                    <p className="mt-2.5 text-xs text-slate-400 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                        {registration.contingent?.address || 'Alamat belum diisi'}
                    </p>
                </section>

                {/* Event & Payment Info Card */}
                <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-5 shadow-2xs">
                    <div className="flex items-center justify-between">
                        <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                            <i className="fa-solid fa-credit-card text-slate-400" />
                            Event & Pembayaran
                        </h4>
                        {!readOnly && (
                            <Button
                                pill
                                size="xs"
                                variant="ghost"
                                type="button"
                                onClick={() => go(4)}
                                iconLeft={<i className="fa-solid fa-receipt text-[10px]" />}
                            >
                                Ubah Status
                            </Button>
                        )}
                    </div>

                    <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                        {registration.event?.name}
                    </p>
                    <dl className="mt-2.5 space-y-1.5 text-xs">
                        <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                            <dt className="text-slate-500">Biaya Tercatat</dt>
                            <dd className="font-bold text-slate-900 dark:text-white">
                                {isPaid ? money(registration.final_amount) : 'Gratis (KONI)'}
                            </dd>
                        </div>
                        {isPaid && (
                            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                                <dt className="text-slate-500">Metode Bayar</dt>
                                <dd className="font-semibold text-slate-900 dark:text-white">
                                    {method?.name || 'Belum dipilih'}
                                </dd>
                            </div>
                        )}
                        <div className="flex justify-between py-1">
                            <dt className="text-slate-500">Status Pembayaran</dt>
                            <dd>
                                <Badge
                                    variant={
                                        registration.payment_status === 'verified'
                                            ? 'green'
                                            : registration.payment_status === 'rejected'
                                                ? 'red'
                                                : 'gold'
                                    }
                                    size="sm"
                                    dot
                                >
                                    {paymentStatus}
                                </Badge>
                            </dd>
                        </div>
                    </dl>
                </section>
            </div>

            {/* Officials List Card */}
            <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <i className="fa-solid fa-user-tie text-slate-400" />
                        Official Pendamping ({officials.length})
                    </h4>
                    {!readOnly && (
                        <Button
                            pill
                            size="xs"
                            variant="ghost"
                            type="button"
                            onClick={() => go(2)}
                            iconLeft={<i className="fa-solid fa-user-plus text-[10px]" />}
                        >
                            Ubah Official
                        </Button>
                    )}
                </div>

                <div className="flex flex-wrap gap-2">
                    {officials.length > 0 ? (
                        officials.map((item) => (
                            <span
                                key={item.id}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
                            >
                                <span className="h-2 w-2 rounded-full bg-amber-500" />
                                <span>{item.name}</span>
                                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded-md">
                                    {item.role}
                                </span>
                            </span>
                        ))
                    ) : (
                        <p className="text-xs text-slate-400">Belum ada official pendamping terdaftar.</p>
                    )}
                </div>
            </section>

            {/* Categories & Teams Section - COMPACT & CONCISE */}
            <section className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex items-center gap-2">
                            <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                                Rincian Nomor Pertandingan & Susunan Tim
                            </h4>
                            <Badge variant="gray" size="sm">
                                {grouped.length} Nomor
                            </Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {registeredAthletes} atlet terbagi dalam {embuCount} nomor Embu dan {randoriCount} nomor Randori.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* View Mode Toggle: Focus vs Summary Table */}
                        <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
                            <button
                                type="button"
                                onClick={() => setViewMode('focus')}
                                className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${viewMode === 'focus'
                                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                                    }`}
                                title="Mode Rincian Kategori"
                            >
                                <i className="fa-solid fa-magnifying-glass-chart mr-1 text-[10px]" />
                                Mode Ringkas
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('table')}
                                className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${viewMode === 'table'
                                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                                    }`}
                                title="Rangkuman Semua Tabel"
                            >
                                <i className="fa-solid fa-table-list mr-1 text-[10px]" />
                                Tabel Rangkuman
                            </button>
                        </div>

                        {!readOnly && (
                            <Button
                                variant="outline"
                                pill
                                size="xs"
                                type="button"
                                onClick={() => go(3, 'matches')}
                                iconRight={<i className="fa-solid fa-arrow-right text-[10px]" />}
                            >
                                Edit di Step 3
                            </Button>
                        )}
                    </div>
                </div>

                {grouped.length > 0 ? (
                    <div className="space-y-3.5">
                        {/* Filter Tabs & SelectSearch Toolbar */}
                        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60 p-3.5 space-y-3">
                            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                                {/* Type Filter Pills */}
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => handleFilterTypeChange('all')}
                                        className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${filterType === 'all'
                                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                                            }`}
                                    >
                                        Semua ({grouped.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleFilterTypeChange('embu')}
                                        className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${filterType === 'embu'
                                                ? 'bg-[#c2272d] text-white shadow-2xs'
                                                : 'text-slate-600 dark:text-slate-400 hover:text-[#c2272d]'
                                            }`}
                                    >
                                        Embu ({embuCount})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleFilterTypeChange('randori')}
                                        className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${filterType === 'randori'
                                                ? 'bg-amber-600 text-white shadow-2xs'
                                                : 'text-slate-600 dark:text-slate-400 hover:text-amber-600'
                                            }`}
                                    >
                                        Randori ({randoriCount})
                                    </button>
                                </div>

                                {viewMode === 'focus' && (
                                    <div className="flex items-center gap-1.5 self-end sm:self-auto">
                                        <Button
                                            pill
                                            variant="outline"
                                            size="xs"
                                            type="button"
                                            disabled={currentIndex <= 0}
                                            onClick={handlePrev}
                                            iconLeft={<i className="fa-solid fa-chevron-left text-[10px]" />}
                                        >
                                            Prev
                                        </Button>
                                        <span className="px-2 text-xs font-mono font-bold text-slate-500 whitespace-nowrap">
                                            {currentIndex >= 0 ? `${currentIndex + 1} / ${filteredRows.length}` : '-'}
                                        </span>
                                        <Button
                                            pill
                                            variant="outline"
                                            size="xs"
                                            type="button"
                                            disabled={currentIndex < 0 || currentIndex >= filteredRows.length - 1}
                                            onClick={handleNext}
                                            iconRight={<i className="fa-solid fa-chevron-right text-[10px]" />}
                                        >
                                            Next
                                        </Button>
                                    </div>
                                )}
                            </div>

                            {/* SelectSearch Combobox for quick category jump */}
                            {viewMode === 'focus' && (
                                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
                                    <Combobox
                                        label="Pilih / Cari Nomor Pertandingan (SelectSearch)"
                                        value={currentRow?.category?.id || ''}
                                        onChange={(val) => setSelectedCategoryId(val)}
                                        options={comboboxOptions}
                                        placeholder="Ketik atau pilih nomor pertandingan..."
                                        searchPlaceholder="Cari berdasarkan nama nomor pertandingan..."
                                        clearable={false}
                                    />
                                </div>
                            )}
                        </div>

                        {/* MODE 1: FOCUS / RINGKAS VIEW (Single Focused Category) */}
                        {viewMode === 'focus' && (
                            <>
                                {currentRow ? (
                                    <div key={currentRow.category.id} className="animate-in fade-in duration-150">
                                        <MemoizedFocusedCategoryDetail
                                            category={currentRow.category}
                                            members={currentRow.members}
                                            teamTechniques={teamTechniques}
                                            ageCategories={ageCategories}
                                            onEdit={readOnly ? null : (catId) => go(3, 'matches', catId)}
                                        />
                                    </div>
                                ) : (
                                    <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
                                        Tidak ada nomor pertandingan yang cocok dengan filter yang dipilih.
                                    </div>
                                )}
                            </>
                        )}

                        {/* MODE 2: SUMMARY TABLE VIEW (Clean, Highly Compact Row List) */}
                        {viewMode === 'table' && (
                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xs">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-200/80 dark:border-slate-800">
                                            <tr>
                                                <th className="px-4 py-3">Jenis</th>
                                                <th className="px-4 py-3">Nomor Pertandingan</th>
                                                <th className="px-4 py-3">Partisipasi Kontingen</th>
                                                <th className="px-4 py-3">Status Komposisi</th>
                                                <th className="px-4 py-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {paginatedTableRows.map(({ category, members }) => {
                                                const isEmbu = category.type === 'embu';
                                                const teams = [
                                                    ...new Set(
                                                        members.map(({ entry }) =>
                                                            Number(entry.team_number || 1)
                                                        )
                                                    ),
                                                ].sort((a, b) => a - b);
                                                const techniquesCount = isEmbu
                                                    ? (techniquesCountByCategory.get(category.id) || 0)
                                                    : 0;

                                                return (
                                                    <tr
                                                        key={category.id}
                                                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                                                    >
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <Badge
                                                                variant={isEmbu ? 'red' : 'gold'}
                                                                size="sm"
                                                            >
                                                                {isEmbu ? 'Embu' : 'Randori'}
                                                            </Badge>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <p className="font-bold text-slate-900 dark:text-white">
                                                                {category.name}
                                                            </p>
                                                            <p className="text-[10px] text-slate-500">
                                                                {category.age_category?.name || 'Semua Usia'}
                                                            </p>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                                                                {members.length} atlet
                                                            </span>
                                                            {isEmbu && (
                                                                <span className="text-slate-400 text-[11px] ml-1.5">
                                                                    ({teams.length} Tim)
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            {isEmbu ? (
                                                                techniquesCount > 0 ? (
                                                                    <Badge variant="green" size="sm" dot>
                                                                        {techniquesCount} Teknik Tersusun
                                                                    </Badge>
                                                                ) : (
                                                                    <Badge variant="yellow" size="sm" dot>
                                                                        Belum Ada Teknik
                                                                    </Badge>
                                                                )
                                                            ) : (
                                                                <Badge variant="blue" size="sm">
                                                                    Kategori Randori
                                                                </Badge>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                                            <Button
                                                                pill
                                                                size="xs"
                                                                variant="ghost"
                                                                type="button"
                                                                onClick={() => {
                                                                    setSelectedCategoryId(category.id);
                                                                    setViewMode('focus');
                                                                }}
                                                                iconRight={<i className="fa-solid fa-chevron-right text-[10px]" />}
                                                            >
                                                                Lihat Rincian
                                                            </Button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                {totalTablePages > 1 && (
                                    <div className="flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-slate-200/80 dark:border-slate-800 px-4 py-3 bg-slate-50/50 dark:bg-slate-800/30 text-xs">
                                        <span className="text-slate-500">
                                            Menampilkan {(tablePage - 1) * tablePerPage + 1}–{Math.min(tablePage * tablePerPage, filteredRows.length)} dari {filteredRows.length} nomor pertandingan
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <Button
                                                size="xs"
                                                variant="outline"
                                                pill
                                                disabled={tablePage <= 1}
                                                onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                                                iconLeft={<i className="fa-solid fa-chevron-left text-[10px]" />}
                                            >
                                                Sebelumnya
                                            </Button>
                                            <span className="px-2 font-bold text-slate-700 dark:text-slate-300">
                                                {tablePage} / {totalTablePages}
                                            </span>
                                            <Button
                                                size="xs"
                                                variant="outline"
                                                pill
                                                disabled={tablePage >= totalTablePages}
                                                onClick={() => setTablePage((p) => Math.min(totalTablePages, p + 1))}
                                                iconRight={<i className="fa-solid fa-chevron-right text-[10px]" />}
                                            >
                                                Berikutnya
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
                        <i className="fa-solid fa-trophy text-3xl text-slate-300 dark:text-slate-600 mb-2 block" />
                        Belum ada atlet yang dipilih untuk nomor pertandingan apapun.
                    </div>
                )}
            </section>

            {/* Validation Banner if incomplete */}
            {!isComplete && (
                <div
                    role="alert"
                    className="rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200 space-y-1.5 shadow-2xs"
                >
                    <p className="font-bold flex items-center gap-1.5">
                        <i className="fa-solid fa-triangle-exclamation" />
                        Lengkapi registrasi sebelum menyelesaikannya:
                    </p>
                    {!readOnly && grouped.length === 0 && (
                        <button
                            type="button"
                            onClick={() => go(3, 'athletes')}
                            className="mt-1 block font-semibold underline text-[#c2272d] cursor-pointer"
                        >
                            Pilih nomor pertandingan untuk minimal 1 atlet →
                        </button>
                    )}
                    {!readOnly && isPaid && (!method || !registration.verification_code) && (
                        <button
                            type="button"
                            onClick={() => go(4)}
                            className="mt-1 block font-semibold underline text-[#c2272d] cursor-pointer"
                        >
                            Lengkapi data pembayaran dan pilih metode bayar →
                        </button>
                    )}
                </div>
            )}

            {/* Standard Dual Action Footer */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-5 border-t border-slate-100 dark:border-slate-800">
                <Button
                    pill
                    variant="outline"
                    size="md"
                    type="button"
                    onClick={() => go(4)}
                    iconLeft={<i className="fa-solid fa-arrow-left text-xs" />}
                >
                    Kembali ke {isPaid ? 'Biaya & Pembayaran' : 'Konfirmasi Gratis'}
                </Button>

                <Button
                    as={Link}
                    href={`/admin/pendaftaran/registrasi?event_id=${registration.event?.id}`}
                    pill
                    variant={isComplete ? 'primary' : 'secondary'}
                    size="md"
                    disabled={!isComplete}
                    iconRight={<i className="fa-solid fa-check text-xs" />}
                >
                    Selesai & Kembali ke Registrasi
                </Button>
            </div>
        </div>
    );
}
