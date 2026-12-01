import SchoolFields, { schoolDefaults, schoolData } from '@/Components/UI/Forms/SchoolFields';
import Button from '@/Components/UI/Elements/Button';
import Checkbox from '@/Components/UI/Forms/Checkbox';
import Combobox from '@/Components/UI/Forms/Combobox';
import Input from '@/Components/UI/Forms/Input';
import { useForm } from '@inertiajs/react';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';

const dateOnly = (value) => (value ? String(value).slice(0, 10) : '');

const agesAtEvent = (date, eventDate) => {
    if (!date || !eventDate) return null;
    const born = new Date(dateOnly(date) + 'T00:00:00');
    const event = new Date(dateOnly(eventDate) + 'T00:00:00');
    let years = event.getFullYear() - born.getFullYear();
    if (
        event.getMonth() < born.getMonth() ||
        (event.getMonth() === born.getMonth() && event.getDate() < born.getDate())
    ) {
        years--;
    }
    return years;
};

const emptyAthlete = {
    ...schoolDefaults,
    school_document: null,
    name: '',
    nik: '',
    kenshi_number: '',
    gender: 'male',
    birth_place: '',
    birth_date: '',
    blood_type: '',
    dojo_name: '',
    event_age_category_id: '',
    joined_age_category_id: '',
    kyu_dan: '',
    bpjs_number: '',
    bpjs_status: '',
    weight: '',
    photo: null,
    category_ids: [],
    promoted_category_ids: [],
};

function AthleteProfilesSectionComponent({
    registration,
    athletes = [],
    categories = [],
    kyus = [],
    ageCategories = [],
    onNextSubTab,
    readOnly = false,
}) {
    const [editingId, setEditingId] = useState('');
    const [showForm, setShowForm] = useState(false);
    const [joinOtherAgeGroup, setJoinOtherAgeGroup] = useState(false);

    // Fast in-memory search & filter
    const [athleteSearch, setAthleteSearch] = useState('');
    const [selectedAgeCatFilter, setSelectedAgeCatFilter] = useState('all');
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 12;

    const formRef = useRef(null);
    const form = useForm(emptyAthlete);

    useEffect(() => {
        if (showForm) {
            formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [editingId, showForm]);

    const event = registration.event || {};
    const age = agesAtEvent(form.data.birth_date, event.start_date);
    const originalGroup = ageCategories.find((group) => group.id === form.data.event_age_category_id);

    const existingPromotedIds =
        athletes
            .find((athlete) => athlete.id === editingId)
            ?.match_category_entries?.filter((entry) => entry.age_group_promotion)
            .map((entry) => entry.event_match_category_id) || [];

    const existingTargetGroupIds = [
        ...new Set(
            existingPromotedIds
                .map((id) => categories.find((category) => category.id === id)?.age_category_id)
                .filter(Boolean)
        ),
    ];

    const mayJoinOtherAgeGroup =
        Boolean(event.allow_cross_age_group_embu) || existingPromotedIds.length > 0;
    const selectedRandori = categories.some(
        (category) => category.type !== 'embu' && form.data.category_ids.includes(category.id)
    );
    const maxCategories = Number(event.max_match_categories_per_athlete || 1);

    const isOlderEmbu = (category, group) =>
        category.type === 'embu' &&
        group?.max_age != null &&
        category.age_category?.min_age != null &&
        group.max_age < category.age_category.min_age;

    const otherAgeCategories = originalGroup
        ? categories.filter(
              (category) =>
                  isOlderEmbu(category, originalGroup) &&
                  (event.allow_cross_age_group_embu || existingPromotedIds.includes(category.id))
          )
        : [];

    const targetAgeGroups = ageCategories.filter((group) =>
        otherAgeCategories.some((category) => category.age_category_id === group.id)
    );

    const visibleCategories = originalGroup
        ? categories.filter(
              (category) =>
                  !category.age_category_id ||
                  category.age_category_id === originalGroup.id ||
                  (joinOtherAgeGroup &&
                      category.age_category_id === form.data.joined_age_category_id &&
                      otherAgeCategories.some((item) => item.id === category.id))
          )
        : [];

    const edit = (athlete) => {
        const promotedEntries = (athlete.match_category_entries || []).filter(
            (entry) => entry.age_group_promotion
        );
        const savedTargetGroupIds = [
            ...new Set(
                promotedEntries
                    .map(
                        (entry) =>
                            categories.find((category) => category.id === entry.event_match_category_id)
                                ?.age_category_id
                    )
                    .filter(Boolean)
            ),
        ];
        const joinedGroupId = savedTargetGroupIds.length === 1 ? savedTargetGroupIds[0] : '';
        setEditingId(athlete.id);
        setJoinOtherAgeGroup(promotedEntries.length > 0);
        form.setData({
            ...emptyAthlete,
            ...schoolData(athlete),
            name: athlete.name || '',
            nik: athlete.nik || '',
            kenshi_number: athlete.kenshi_number || '',
            gender: athlete.gender || 'male',
            birth_place: athlete.birth_place || '',
            birth_date: dateOnly(athlete.birth_date),
            blood_type: athlete.blood_type || '',
            dojo_name: athlete.dojo_name || '',
            event_age_category_id: athlete.event_age_category_id || '',
            joined_age_category_id: joinedGroupId,
            kyu_dan: athlete.kyu_dan || '',
            bpjs_number: athlete.bpjs_number || '',
            bpjs_status: athlete.bpjs_status || '',
            weight: athlete.weight || '',
            category_ids: (athlete.match_category_entries || []).map(
                (entry) => entry.event_match_category_id
            ),
            promoted_category_ids: promotedEntries.map((entry) => entry.event_match_category_id),
        });
        form.clearErrors();
        setShowForm(true);
    };

    const fresh = () => {
        setEditingId('');
        setJoinOtherAgeGroup(false);
        form.setData(emptyAthlete);
        form.clearErrors();
        setShowForm(true);
    };

    const selectAgeGroup = (value) => {
        setJoinOtherAgeGroup(false);
        form.setData((data) => ({
            ...data,
            event_age_category_id: value,
            joined_age_category_id: '',
            category_ids: data.category_ids.filter((id) => {
                const category = categories.find((item) => item.id === id);
                return category && (!category.age_category_id || category.age_category_id === value);
            }),
            promoted_category_ids: [],
        }));
    };

    const toggleOtherAgeGroup = (checked) => {
        setJoinOtherAgeGroup(checked);
        if (!checked) {
            form.setData((data) => ({
                ...data,
                joined_age_category_id: '',
                category_ids: data.category_ids.filter((id) => {
                    const category = categories.find((item) => item.id === id);
                    return (
                        category &&
                        (!category.age_category_id ||
                            category.age_category_id === data.event_age_category_id)
                    );
                }),
                promoted_category_ids: [],
            }));
        }
    };

    const selectJoinedGroup = (value) =>
        form.setData((data) => ({
            ...data,
            joined_age_category_id: value,
            category_ids: data.category_ids.filter((id) => {
                const category = categories.find((item) => item.id === id);
                return (
                    category &&
                    (!category.age_category_id ||
                        category.age_category_id === data.event_age_category_id ||
                        category.age_category_id === value)
                );
            }),
            promoted_category_ids: data.promoted_category_ids.filter(
                (id) => categories.find((category) => category.id === id)?.age_category_id === value
            ),
        }));

    const toggleCategory = (id) => {
        const chosen = form.data.category_ids.includes(id)
            ? form.data.category_ids.filter((item) => item !== id)
            : [...form.data.category_ids, id];
        const category = categories.find((item) => item.id === id);
        const joiningOtherGroup =
            category?.age_category_id && category.age_category_id !== originalGroup?.id;
        form.setData((data) => ({
            ...data,
            category_ids: chosen,
            promoted_category_ids:
                joiningOtherGroup && chosen.includes(id)
                    ? [...data.promoted_category_ids.filter((item) => item !== id), id]
                    : data.promoted_category_ids.filter((item) => chosen.includes(item)),
        }));
    };

    const save = (e) => {
        e.preventDefault();
        form.post(
            `/admin/pendaftaran/registrasi/${registration.id}/athletes${
                editingId ? `/${editingId}` : ''
            }`,
            {
                preserveScroll: true,
                forceFormData: true,
                onError: () =>
                    requestAnimationFrame(() =>
                        formRef.current?.querySelector('[role=alert]')?.focus()
                    ),
                onSuccess: () => {
                    setShowForm(false);
                    setEditingId('');
                    setJoinOtherAgeGroup(false);
                    form.setData(emptyAthlete);
                },
            }
        );
    };

    // Filter and paginate athletes in memory
    const filteredAthletes = useMemo(() => {
        let result = athletes;
        if (selectedAgeCatFilter !== 'all') {
            result = result.filter(
                (a) => a.event_age_category_id === selectedAgeCatFilter
            );
        }
        if (athleteSearch.trim()) {
            const query = athleteSearch.toLowerCase().trim();
            result = result.filter(
                (a) =>
                    (a.name && a.name.toLowerCase().includes(query)) ||
                    (a.nik && a.nik.includes(query)) ||
                    (a.kyu_dan && a.kyu_dan.toLowerCase().includes(query)) ||
                    (a.kenshi_number && a.kenshi_number.toLowerCase().includes(query))
            );
        }
        return result;
    }, [athletes, athleteSearch, selectedAgeCatFilter]);

    const totalPages = Math.ceil(filteredAthletes.length / itemsPerPage) || 1;
    const paginatedAthletes = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return filteredAthletes.slice(start, start + itemsPerPage);
    }, [filteredAthletes, currentPage, itemsPerPage]);

    return (
        <div className="space-y-6">
            {/* Header info bar */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                        Daftar Profil Atlet ({athletes.length} Atlet)
                    </h3>
                    <p className="text-xs text-slate-500">
                        {filteredAthletes.length !== athletes.length
                            ? `Menampilkan ${filteredAthletes.length} dari ${athletes.length} atlet terdaftar`
                            : `Kelola identitas kenshi dan tandai nomor tanding yang diikuti (maks. ${maxCategories} nomor/atlet).`}
                    </p>
                </div>

                {!readOnly && (
                    <Button pill variant="primary" size="md" type="button" onClick={fresh} iconLeft={<i className="fa-solid fa-user-plus text-xs" />}>
                        Tambah Atlet Baru
                    </Button>
                )}
            </div>

            {/* Filter toolbar */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/60 p-3 flex flex-col sm:flex-row items-center gap-3">
                <div className="relative min-w-0 flex-1 w-full">
                    <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                    <input
                        type="search"
                        value={athleteSearch}
                        onChange={(e) => {
                            setAthleteSearch(e.target.value);
                            setCurrentPage(1);
                        }}
                        placeholder="Cari nama, NIK, tingkatan kyu..."
                        className="w-full rounded-xl border border-slate-200/80 bg-white py-1.5 pl-8 pr-8 text-xs text-slate-900 placeholder-slate-400 focus:border-[#c2272d] focus:outline-hidden dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                    />
                    {athleteSearch && (
                        <button
                            type="button"
                            onClick={() => {
                                setAthleteSearch('');
                                setCurrentPage(1);
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
                        >
                            <i className="fa-solid fa-xmark" />
                        </button>
                    )}
                </div>

                {ageCategories.length > 0 && (
                    <select
                        value={selectedAgeCatFilter}
                        onChange={(e) => {
                            setSelectedAgeCatFilter(e.target.value);
                            setCurrentPage(1);
                        }}
                        aria-label="Filter berdasarkan kelompok usia"
                        className="rounded-xl border border-slate-200/80 bg-white py-1.5 px-3 text-xs font-semibold text-slate-700 focus:border-[#c2272d] focus:outline-hidden dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 w-full sm:w-auto"
                    >
                        <option value="all">Semua Kelompok Usia</option>
                        {ageCategories.map((group) => (
                            <option key={group.id} value={group.id}>
                                {group.name}
                            </option>
                        ))}
                    </select>
                )}
            </div>

            {/* Athletes Cards Grid (Max 12 in DOM at any time) */}
            {paginatedAthletes.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {paginatedAthletes.map((athlete) => {
                        const entries = athlete.match_category_entries || [];
                        const isEditing = editingId === athlete.id && showForm;
                        const ageGroup = ageCategories.find(
                            (g) => g.id === athlete.event_age_category_id
                        );

                        return (
                            <button
                                key={athlete.id}
                                type="button"
                                disabled={readOnly}
                                onClick={() => edit(athlete)}
                                className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                                    readOnly
                                        ? 'border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/50 cursor-default'
                                        : isEditing
                                        ? 'border-[#c2272d] bg-red-50/30 dark:bg-red-950/20 shadow-xs ring-1 ring-[#c2272d]'
                                        : 'border-slate-200/80 bg-white hover:border-[#c2272d]/60 dark:border-slate-800 dark:bg-slate-900'
                                }`}
                            >
                                {athlete.profile_photo_path ? (
                                    <img
                                        src={`/admin/pendaftaran/registrasi/${registration.id}/athletes/${athlete.id}/photo`}
                                        alt=""
                                        className="h-10 w-10 shrink-0 rounded-xl object-cover border border-slate-200/80 dark:border-slate-800"
                                    />
                                ) : (
                                    <span
                                        aria-hidden="true"
                                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-xs font-bold text-[#c2272d] dark:bg-red-950/40 dark:text-red-300"
                                    >
                                        {athlete.name.slice(0, 2).toUpperCase()}
                                    </span>
                                )}

                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                                            {athlete.name}
                                        </p>
                                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded-md shrink-0">
                                            {athlete.kyu_dan || 'Kyu -'}
                                        </span>
                                    </div>

                                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                        {ageGroup?.name || 'Usia Belum Dipilih'} ·{' '}
                                        {athlete.gender === 'male' || athlete.gender === 'L' ? 'Putra' : 'Putri'}
                                    </p>

                                    <div className="mt-2 flex items-center justify-between text-[10px] pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
                                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                                            {entries.length}/{maxCategories} Nomor
                                        </span>
                                        <span className="text-blue-600 dark:text-blue-400 font-medium">
                                            {readOnly ? 'Terkunci' : 'Edit Profil →'}
                                        </span>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
                    <i className="fa-solid fa-user-slash text-2xl text-slate-300 dark:text-slate-600 mb-2 block" />
                    Tidak ditemukan atlet yang sesuai kriteria filter.
                </div>
            )}

            {/* Pagination Controls - Instant, in-memory */}
            {totalPages > 1 && (
                <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p>
                        Halaman <span className="font-bold text-slate-900 dark:text-white">{currentPage}</span> dari{' '}
                        <span className="font-bold text-slate-900 dark:text-white">{totalPages}</span>
                    </p>
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            disabled={currentPage <= 1}
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                        >
                            <i className="fa-solid fa-chevron-left text-[10px] mr-1" /> Sebelumnya
                        </button>
                        <button
                            type="button"
                            disabled={currentPage >= totalPages}
                            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                        >
                            Berikutnya <i className="fa-solid fa-chevron-right text-[10px] ml-1" />
                        </button>
                    </div>
                </div>
            )}

            {/* ATHLETE FORM (ADD / EDIT) */}
            {showForm && !readOnly && (
                <form
                    ref={formRef}
                    onSubmit={save}
                    className="space-y-5 rounded-2xl border border-[#c2272d]/40 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm"
                >
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div>
                            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                                {editingId ? 'Edit Data & Nomor Atlet' : 'Form Tambah Atlet Baru'}
                            </h3>
                            <p className="text-xs text-slate-500">
                                Lengkapi identitas atlet dan tandai nomor pertandingan yang diikuti.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="h-7 w-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 flex items-center justify-center text-xs"
                        >
                            <i className="fa-solid fa-xmark" />
                        </button>
                    </div>

                    {form.hasErrors && (
                        <div
                            role="alert"
                            tabIndex={-1}
                            className="rounded-xl bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800"
                        >
                            {Object.values(form.errors).join(' ')}
                        </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <Input
                            label="Nama Lengkap Atlet"
                            required
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            error={form.errors.name}
                            placeholder="Nama lengkap kenshi"
                        />
                        <Input
                            label="NIK (Nomor Induk Kependudukan)"
                            value={form.data.nik}
                            onChange={(e) => form.setData('nik', e.target.value)}
                            error={form.errors.nik}
                            maxLength={16}
                            placeholder="16 digit NIK"
                        />
                        <Input
                            label="Nomor Induk Kenshi (NSI/NSP)"
                            value={form.data.kenshi_number}
                            onChange={(e) => form.setData('kenshi_number', e.target.value)}
                            error={form.errors.kenshi_number}
                            placeholder="Nomor kenshi Perkemi"
                        />
                        <Combobox
                            label="Jenis Kelamin"
                            value={form.data.gender}
                            onChange={(value) => form.setData('gender', value)}
                            options={[
                                { value: 'male', label: 'Putra (Laki-laki)' },
                                { value: 'female', label: 'Putri (Perempuan)' },
                            ]}
                            error={form.errors.gender}
                        />
                        <Input
                            label="Tempat Lahir"
                            value={form.data.birth_place}
                            onChange={(e) => form.setData('birth_place', e.target.value)}
                            error={form.errors.birth_place}
                            placeholder="Kota kelahiran"
                        />
                        <Input
                            label="Tanggal Lahir"
                            type="date"
                            required
                            value={form.data.birth_date}
                            onChange={(e) => form.setData('birth_date', e.target.value)}
                            error={form.errors.birth_date}
                        />
                        <Combobox
                            label="Kelompok Usia Atlet"
                            required
                            value={form.data.event_age_category_id}
                            onChange={selectAgeGroup}
                            options={ageCategories.map((group) => ({
                                value: group.id,
                                label: `${group.name}${
                                    group.min_age !== null ? ` · ${group.min_age}–${group.max_age ?? '∞'} thn` : ''
                                }`,
                            }))}
                            placeholder="Pilih kelompok usia..."
                            error={form.errors.event_age_category_id}
                        />
                        <Combobox
                            label="Tingkatan (Kyu / Dan)"
                            required
                            value={form.data.kyu_dan}
                            onChange={(value) => form.setData('kyu_dan', value)}
                            options={kyus.map((name) => ({ value: name, label: name }))}
                            error={form.errors.kyu_dan}
                            placeholder="Pilih tingkatan..."
                        />
                        <Input
                            label={selectedRandori ? 'Berat Badan (kg) · Wajib untuk Randori' : 'Berat Badan (kg)'}
                            type="number"
                            min="20"
                            max="200"
                            step="0.01"
                            value={form.data.weight}
                            onChange={(e) => form.setData('weight', e.target.value)}
                            error={form.errors.weight}
                            placeholder="Contoh: 54.5"
                        />
                        <Input
                            label="Asal Dojo"
                            value={form.data.dojo_name}
                            onChange={(e) => form.setData('dojo_name', e.target.value)}
                            error={form.errors.dojo_name}
                            placeholder="Nama dojo"
                        />
                        <Input
                            label="Foto Atlet"
                            type="file"
                            accept="image/*"
                            onChange={(e) => form.setData('photo', e.target.files?.[0] || null)}
                            error={form.errors.photo}
                        />
                    </div>

                    {/* Cross Age Group Option */}
                    {mayJoinOtherAgeGroup && (
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40 p-3.5 space-y-3">
                            <Checkbox
                                id="join-other-age-group"
                                checked={joinOtherAgeGroup}
                                disabled={!originalGroup || !otherAgeCategories.length}
                                onChange={(e) => toggleOtherAgeGroup(e.target.checked)}
                                label="Gabung Kelompok Usia Lebih Tua (Khusus Embu Pasangan/Beregu)"
                                description={
                                    !originalGroup
                                        ? 'Pilih Kelompok Usia terlebih dahulu.'
                                        : otherAgeCategories.length
                                        ? 'Izinkan atlet berpartisipasi pada nomor Embu kelompok usia di atasnya.'
                                        : 'Belum ada nomor Embu kelompok lebih tua yang tersedia.'
                                }
                            />
                            {joinOtherAgeGroup && (
                                <Combobox
                                    label="Kelompok Usia Tujuan"
                                    required
                                    value={form.data.joined_age_category_id}
                                    onChange={selectJoinedGroup}
                                    options={targetAgeGroups.map((group) => ({
                                        value: group.id,
                                        label: group.name,
                                    }))}
                                    placeholder="Pilih kelompok usia tujuan..."
                                    error={form.errors.joined_age_category_id}
                                />
                            )}
                        </div>
                    )}

                    <SchoolFields form={form} rules={event.participant_rules} />

                    {/* Match Category Selection Fieldset */}
                    <fieldset className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
                        <legend className="font-bold text-xs text-slate-900 dark:text-white uppercase tracking-wider">
                            Nomor Pertandingan yang Diikuti{' '}
                            <span className="font-semibold text-slate-500 lowercase">
                                ({form.data.category_ids.length}/{maxCategories} nomor dipilih)
                            </span>
                        </legend>

                        {form.errors.category_ids && (
                            <p role="alert" className="text-xs text-rose-600">
                                {form.errors.category_ids}
                            </p>
                        )}

                        {!originalGroup && (
                            <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                                Pilih Kelompok Usia atlet di atas untuk menampilkan nomor pertandingan yang sesuai.
                            </p>
                        )}

                        {originalGroup && visibleCategories.length === 0 && (
                            <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                                Belum ada nomor pertandingan aktif untuk kelompok usia ini.
                            </p>
                        )}

                        {originalGroup && visibleCategories.length > 0 && (
                            <div className="grid gap-2 sm:grid-cols-2">
                                {visibleCategories.map((category) => {
                                    const picked = form.data.category_ids.includes(category.id);
                                    const joiningOtherGroup =
                                        category.age_category_id &&
                                        category.age_category_id !== originalGroup.id;
                                    const ageLabel = category.age_category
                                        ? `${category.age_category.name}${
                                              category.age_category.min_age !== null
                                                  ? ` (${category.age_category.min_age}–${
                                                        category.age_category.max_age ?? '∞'
                                                    } thn)`
                                                  : ''
                                          }`
                                        : 'Semua usia';

                                    return (
                                        <div
                                            key={category.id}
                                            className={`rounded-xl border p-3 transition-colors ${
                                                picked
                                                    ? 'border-[#c2272d] bg-red-50/20 dark:bg-red-950/20'
                                                    : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900'
                                            }`}
                                        >
                                            <Checkbox
                                                id={`match-category-${category.id}`}
                                                checked={picked}
                                                disabled={
                                                    !picked &&
                                                    form.data.category_ids.length >= maxCategories
                                                }
                                                onChange={() => toggleCategory(category.id)}
                                                label={
                                                    <span>
                                                        <strong className="block text-xs text-slate-900 dark:text-white">
                                                            {category.name}
                                                        </strong>
                                                        <span className="block text-[11px] font-normal text-slate-500">
                                                            {category.type === 'embu' ? 'Embu' : 'Randori'} · {ageLabel}
                                                        </span>
                                                    </span>
                                                }
                                            />
                                            {joiningOtherGroup && (
                                                <p className="mt-1.5 text-[10px] font-bold text-amber-700 dark:text-amber-400">
                                                    Gabung Usia: {originalGroup.name} → {category.age_category?.name}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </fieldset>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <Button
                            pill
                            variant="outline"
                            size="md"
                            type="button"
                            onClick={() => setShowForm(false)}
                        >
                            Batal
                        </Button>
                        <Button
                            pill
                            variant="primary"
                            size="md"
                            type="submit"
                            loading={form.processing}
                            iconLeft={<i className="fa-solid fa-check text-xs" />}
                        >
                            Simpan Atlet & Nomor
                        </Button>
                    </div>
                </form>
            )}

            {/* Bottom button leading to Next SubTab */}
            <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button
                    pill
                    variant="primary"
                    size="md"
                    type="button"
                    onClick={onNextSubTab}
                    iconRight={<i className="fa-solid fa-arrow-right text-xs" />}
                >
                    Lanjut ke Susunan Tim & Teknik Embu
                </Button>
            </div>
        </div>
    );
}

export default memo(AthleteProfilesSectionComponent);
