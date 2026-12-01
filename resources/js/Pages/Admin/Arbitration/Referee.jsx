import TableContainer from '@/Components/UI/DataDisplay/TableContainer';
import AlertConfirm from '@/Components/UI/Feedback/AlertConfirm';
import Combobox from '@/Components/UI/Forms/Combobox';
import Tabs from '@/Components/UI/Navigation/Tabs';
import Modal from '@/Components/UI/Overlays/Modal';
import Badge from '@/Components/UI/Elements/Badge';
import ActionMenuDropdown from '@/Components/UI/Elements/ActionMenuDropdown';
import { Button, Input } from '@/Components/UI';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';

const blankReferee = {
    source: 'existing',
    referee_id: '',
    name: '',
    gender: 'male',
    dan_grade: '',
    license_number: '',
    certification_level: '',
    region: '',
    phone: '',
    email: '',
    profile_photo: null,
    notes: '',
    is_active: true,
    role: 'judge',
};

const genderOptions = [
    { value: 'male', label: 'Laki-laki' },
    { value: 'female', label: 'Perempuan' },
];

const roleOptions = [
    { value: 'chief', label: 'Wasit Utama' },
    { value: 'referee', label: 'Wasit' },
    { value: 'judge', label: 'Juri' },
    { value: 'reserve', label: 'Wasit Cadangan' },
];

function StatCard({ icon, label, value, helper, tone = 'slate' }) {
    const tones = {
        slate: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
        emerald: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400',
        blue: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400',
        amber: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400',
    };

    return (
        <article className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm ${tones[tone] || tones.slate}`}>
                    <i className={`fa-solid ${icon}`} aria-hidden="true" />
                </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 dark:text-white">{value}</span>
                {helper && <span className="text-[11px] text-slate-400">{helper}</span>}
            </div>
        </article>
    );
}

export default function ArbitrationReferee({ referees = [], availableReferees, events = [], stats = {}, filters = {}, activeEvent, canManageEventReferees = false }) {
    const [search, setSearch] = useState(filters.search || '');
    const [editingReferee, setEditingReferee] = useState(null);
    const [deletingReferee, setDeletingReferee] = useState(null);
    const [isRemoving, setIsRemoving] = useState(false);
    const [removeError, setRemoveError] = useState('');
    const [catalogLoading, setCatalogLoading] = useState(false);
    const [catalogError, setCatalogError] = useState('');
    const [filtering, setFiltering] = useState(false);
    const [filterError, setFilterError] = useState('');
    const form = useForm(blankReferee);
    const activeStatus = filters.status || 'all';
    const eventId = activeEvent?.id;

    useEffect(() => setSearch(filters.search || ''), [eventId, filters.search]);

    const loadCatalog = () => {
        setCatalogError('');
        setCatalogLoading(true);
        const fail = () => { setCatalogError('Daftar master wasit belum dapat dimuat.'); return false; };
        router.reload({
            only: ['availableReferees'],
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
            onFinish: () => setCatalogLoading(false),
        });
    };

    const visitFilters = (next = {}) => {
        if (filtering) return;
        const fail = () => { setFilterError('Daftar wasit belum dapat diperbarui.'); return false; };
        router.get('/admin/arbitrase/wasit', {
            event_id: eventId,
            search: filters.search || undefined,
            status: activeStatus,
            ...next,
        }, {
            preserveScroll: true,
            preserveState: true,
            replace: true,
            only: ['referees', 'filters'],
            showProgress: false,
            onStart: () => { setFilterError(''); setFiltering(true); },
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
            onFinish: () => setFiltering(false),
        });
    };

    const handleSearch = (event) => {
        event.preventDefault();
        visitFilters({ search, status: activeStatus });
    };

    const openCreate = () => {
        setEditingReferee({ mode: 'create' });
        loadCatalog();
        form.setData(blankReferee);
        form.clearErrors();
    };

    const openEdit = (referee) => {
        setEditingReferee({ mode: 'edit', referee });
        form.setData({
            source: 'new',
            referee_id: '',
            name: referee.name || '',
            gender: referee.gender || 'male',
            dan_grade: referee.dan_grade === '-' ? '' : referee.dan_grade || '',
            license_number: referee.license_number || '',
            certification_level: referee.certification_level || '',
            region: referee.region === '-' ? '' : referee.region || '',
            phone: referee.phone === '-' ? '' : referee.phone || '',
            email: referee.email || '',
            profile_photo: null,
            notes: referee.notes || '',
            is_active: Boolean(referee.is_active),
            role: referee.role || 'judge',
        });
        form.clearErrors();
    };

    const closeEditor = () => {
        if (form.processing) return;
        setEditingReferee(null);
        form.reset();
        form.clearErrors();
    };

    const submitReferee = (event) => {
        event.preventDefault();
        const options = {
            preserveScroll: true,
            onSuccess: () => { setEditingReferee(null); form.reset(); form.clearErrors(); },
        };

        if (editingReferee?.mode === 'edit') {
            form.transform((data) => ({ ...data, _method: 'put' }));
            form.post(`/admin/arbitrase/wasit/${editingReferee.referee.id}?event_id=${encodeURIComponent(eventId)}`, {
                ...options,
                forceFormData: true,
            });
            return;
        }

        form.transform((data) => data);
        form.post(`/admin/arbitrase/wasit?event_id=${encodeURIComponent(eventId)}`, {
            ...options,
            forceFormData: true,
        });
    };

    const removeReferee = () => {
        if (!deletingReferee || isRemoving) return;
        setRemoveError('');
        const fail = () => { setRemoveError('Penghapusan penugasan belum dapat dikonfirmasi.'); return false; };

        router.delete(`/admin/arbitrase/wasit/${deletingReferee.id}?event_id=${encodeURIComponent(eventId)}`, {
            preserveScroll: true,
            onStart: () => setIsRemoving(true),
            onSuccess: () => setDeletingReferee(null),
            onError: (errors) => setRemoveError(Object.values(errors).flat()[0] || 'Penugasan belum dapat dihapus.'),
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
            onFinish: () => setIsRemoving(false),
        });
    };

    const tabs = [
        { key: 'all', label: 'Semua Wasit', count: stats.total_referees ?? 0, icon: <i className="fa-solid fa-users" aria-hidden="true" /> },
        { key: 'active', label: 'Aktif', count: stats.active_referees ?? 0, icon: <i className="fa-solid fa-circle-check" aria-hidden="true" /> },
        { key: 'inactive', label: 'Tidak Aktif', count: stats.inactive_referees ?? 0, icon: <i className="fa-solid fa-circle-pause" aria-hidden="true" /> },
    ];

    return (
        <AdminLayout title="Data Wasit & Juri">
            <Head title="Data Wasit & Juri | Smart Perkemi" />

            <div className="space-y-5 pb-8 sm:space-y-6">
                {/* Perkemi Standard Page Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <Badge variant="gold" size="sm" dot>
                                Korps Wasit & Juri
                            </Badge>
                            {activeEvent && (
                                <>
                                    <span className="text-slate-300 dark:text-slate-700">•</span>
                                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                        {activeEvent.name}
                                    </span>
                                </>
                            )}
                            {activeEvent?.city && (
                                <span className="text-xs text-slate-400">
                                    · {activeEvent.city}
                                </span>
                            )}
                        </div>

                        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                            Data Wasit Event
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
                            Kelola profil, sertifikasi, peran, dan status Wasit untuk {activeEvent?.name || 'event yang dipilih'}.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        {canManageEventReferees && (
                            <Button
                                pill
                                variant="gold"
                                size="md"
                                onClick={openCreate}
                                iconLeft={<i className="fa-solid fa-user-plus text-xs" />}
                            >
                                Tambah Wasit
                            </Button>
                        )}
                        <ActionMenuDropdown
                            label="Menu Aksi"
                            theme="dark"
                            menuHeader="Aksi Perwasitan"
                            icon={<i className="fa-solid fa-sliders text-xs text-white" />}
                            items={[
                                {
                                    label: 'Penugasan Court & Absensi QR',
                                    description: 'Atur susunan court wasit dan absensi barcode',
                                    icon: <i className="fa-solid fa-user-shield text-blue-500" />,
                                    href: `/admin/pertandingan/wasit?event_id=${activeEvent?.id || ''}`,
                                    isLink: true,
                                    tone: 'blue',
                                },
                                {
                                    label: 'Laporan Hasil Penilaian (Scoring)',
                                    description: 'Lihat rekap skor wasit Embu & Randori',
                                    icon: <i className="fa-solid fa-clipboard-check text-emerald-500" />,
                                    href: `/admin/arbitrase/scoring?event_id=${activeEvent?.id || ''}`,
                                    isLink: true,
                                    tone: 'emerald',
                                },
                                {
                                    label: 'Evaluasi & Analisis Anti-Bias',
                                    description: 'Periksa bias deviasi nilai & integritas wasit',
                                    icon: <i className="fa-solid fa-chart-line text-amber-500" />,
                                    href: `/admin/arbitrase/evaluasi?event_id=${activeEvent?.id || ''}`,
                                    isLink: true,
                                    tone: 'gold',
                                },
                                { divider: true },
                                {
                                    label: 'Bagan Drawing',
                                    description: 'Buka bagan pertandingan event',
                                    icon: <i className="fa-solid fa-sitemap text-slate-400" />,
                                    href: `/admin/pertandingan/drawing?event_id=${activeEvent?.id || ''}`,
                                    isLink: true,
                                    tone: 'default',
                                },
                            ]}
                        />
                    </div>
                </div>

                <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4" aria-label="Ringkasan data Wasit">
                    <StatCard icon="fa-users" label="Total Wasit" value={stats.total_referees ?? 0} helper="terdaftar pada event" />
                    <StatCard icon="fa-circle-check" label="Siap Tugas" value={stats.active_referees ?? 0} helper="status aktif" tone="emerald" />
                    <StatCard icon="fa-certificate" label="Nasional A" value={stats.national_a ?? 0} helper="sertifikasi utama" tone="amber" />
                    <StatCard icon="fa-award" label="Nasional B" value={stats.national_b ?? 0} helper="sertifikasi juri" tone="blue" />
                </section>

                <section className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
                    <div className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4 sm:p-5">
                        <Tabs tabs={tabs} activeTab={activeStatus} onChange={(status) => visitFilters({ status })} variant="pills" />
                        <form onSubmit={handleSearch} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs text-slate-500 dark:text-slate-400">Menampilkan <strong className="text-slate-900 dark:text-white">{referees.length}</strong> Wasit sesuai filter.</p>
                            <div className="flex w-full gap-2 sm:w-auto">
                                <Input type="search" aria-label="Cari wasit event" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, lisensi, atau daerah..." iconLeft={<i className="fa-solid fa-magnifying-glass" aria-hidden="true" />} size="sm" clearable onClear={() => { setSearch(''); visitFilters({ search: '' }); }} containerClassName="min-w-0 flex-1 sm:w-80" />
                                <Button type="submit" data-viewer-allowed variant="dark" size="sm">Cari</Button>
                            </div>
                        </form>
                    </div>

                    {filtering && <p role="status" className="px-4 py-2 text-sm text-slate-600 dark:text-slate-400">Memperbarui daftar wasit…</p>}
                    {filterError && <p role="alert" className="px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{filterError}</p>}
                    <TableContainer className="custom-scrollbar" ariaLabel="Tabel data Wasit event">
                        <table className="responsive-data-table w-full border-collapse text-left">
                            <thead>
                                <tr className="border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    <th className="px-4 py-3">Nama Wasit</th><th className="px-4 py-3">Tingkatan</th><th className="px-4 py-3">Sertifikasi</th><th className="px-4 py-3">Daerah</th><th className="px-4 py-3">Peran Event</th><th className="px-4 py-3">Status</th>{canManageEventReferees && <th className="px-4 py-3 text-right">Aksi</th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm text-slate-900 dark:text-slate-100">
                                {referees.length === 0 ? (
                                    <tr><td colSpan={canManageEventReferees ? 7 : 6} className="px-5 py-14 text-center text-sm text-slate-400">Tidak ada Wasit yang cocok dengan filter ini.</td></tr>
                                ) : referees.map((referee) => (
                                    <tr key={referee.id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                        <td data-label="Nama Wasit" className="px-4 py-3.5"><div className="flex items-center gap-3">{referee.photo_url ? <img src={referee.photo_url} alt={`Foto ${referee.name}`} className="h-10 w-10 shrink-0 rounded-xl border border-[#e6dfd6] object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#17120f] font-bold text-[#d4a843]">{referee.name?.slice(0, 2).toUpperCase()}</span>}<div className="min-w-0"><p className="font-bold text-[#17120f]">{referee.name}</p><p className="mt-0.5 truncate text-[11px] text-[#8a8178]">{referee.email || referee.phone || 'Kontak belum dicatat'}</p></div></div></td>
                                        <td data-label="Tingkatan" className="px-4 py-3.5"><span className="rounded-lg border border-[#e6dfd6] bg-[#f7f4ef] px-2.5 py-1 text-xs font-bold">{referee.dan_grade}</span></td>
                                        <td data-label="Sertifikasi" className="px-4 py-3.5"><span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"><i className="fa-solid fa-certificate text-[10px]" aria-hidden="true" />{referee.license}</span></td>
                                        <td data-label="Daerah" className="px-4 py-3.5 text-[#6f675f]">{referee.region}</td>
                                        <td data-label="Peran Event" className="px-4 py-3.5 font-semibold">{referee.role_label}</td>
                                        <td data-label="Status" className="px-4 py-3.5"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${referee.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}><span className={`h-1.5 w-1.5 rounded-full ${referee.is_active ? 'bg-emerald-500' : 'bg-slate-400'}`} />{referee.is_active ? 'Aktif' : 'Tidak Aktif'}</span></td>
                                        {canManageEventReferees && <td data-label="Aksi" className="px-4 py-3.5"><div className="flex justify-end gap-2"><Button type="button" variant="outline" size="xs" onClick={() => openEdit(referee)} iconLeft={<i className="fa-solid fa-pen" aria-hidden="true" />}>Edit</Button><Button type="button" variant="danger" size="xs" onClick={() => { setRemoveError(''); setDeletingReferee(referee); }} aria-label={`Hapus ${referee.name} dari event`}><i className="fa-solid fa-trash" aria-hidden="true" /></Button></div></td>}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </TableContainer>
                </section>
            </div>

            <Modal isOpen={Boolean(editingReferee)} onClose={closeEditor} title={editingReferee?.mode === 'edit' ? 'Edit Data Wasit' : 'Tambah Wasit Event'} subtitle="Data ini digunakan pada penugasan dan laporan penilaian." size="2xl" footer={<><Button type="button" variant="outline" onClick={closeEditor} disabled={form.processing}>Batal</Button><Button type="submit" form="event-referee-form" loading={form.processing} disabled={editingReferee?.mode === 'create' && form.data.source === 'existing' && (!form.data.referee_id || catalogLoading || Boolean(catalogError))}>{editingReferee?.mode === 'edit' ? 'Simpan Perubahan' : 'Tambah Wasit'}</Button></>}>
                <form id="event-referee-form" onSubmit={submitReferee} className="grid gap-4 sm:grid-cols-2">
                    {editingReferee?.mode === 'create' && (
                        <div className="sm:col-span-2">
                            <Tabs tabs={[{ key: 'existing', label: 'Pilih Wasit yang Sudah Ada', icon: <i className="fa-solid fa-address-book" aria-hidden="true" /> }, { key: 'new', label: 'Buat Wasit Baru', icon: <i className="fa-solid fa-user-plus" aria-hidden="true" /> }]} activeTab={form.data.source} onChange={(source) => form.setData({ ...blankReferee, source })} variant="boxed" />
                        </div>
                    )}
                    {editingReferee?.mode === 'create' && form.data.source === 'existing' ? (
                        <>
                            {catalogLoading && <div role="status" className="sm:col-span-2"><span className="sr-only">Memuat master wasit…</span><div aria-hidden="true" className="h-11 rounded-lg bg-slate-100 motion-safe:animate-pulse dark:bg-slate-800" /></div>}
                            {catalogError && <p role="alert" className="sm:col-span-2 text-sm text-rose-700 dark:text-rose-300">{catalogError} <button type="button" onClick={loadCatalog} className="underline">Coba lagi</button></p>}
                            <Combobox label="Wasit dari master" required value={form.data.referee_id} onChange={(value) => form.setData('referee_id', value)} disabled={catalogLoading || Boolean(catalogError)} options={(availableReferees || []).map((referee) => ({ value: referee.id, label: referee.name, sublabel: referee.sublabel }))} error={form.errors.referee_id} placeholder="Cari nama, lisensi, atau daerah..." emptyMessage="Semua Wasit master sudah masuk ke event ini." containerClassName="sm:col-span-2" />
                            <Combobox label="Peran di event" required value={form.data.role} onChange={(value) => form.setData('role', value)} options={roleOptions} error={form.errors.role} clearable={false} containerClassName="sm:col-span-2" />
                        </>
                    ) : <>
                    <Input label="Nama lengkap" required value={form.data.name} onChange={(event) => form.setData('name', event.target.value)} error={form.errors.name} placeholder="Contoh: Sensei Budi Santoso" containerClassName="sm:col-span-2" />
                    <Combobox label="Jenis kelamin" required value={form.data.gender} onChange={(value) => form.setData('gender', value)} options={genderOptions} error={form.errors.gender} clearable={false} />
                    <Combobox label="Peran di event" required value={form.data.role} onChange={(value) => form.setData('role', value)} options={roleOptions} error={form.errors.role} clearable={false} />
                    <Input label="Tingkatan Dan" value={form.data.dan_grade} onChange={(event) => form.setData('dan_grade', event.target.value)} error={form.errors.dan_grade} placeholder="Contoh: Dan IV" />
                    <Input label="Nomor lisensi" value={form.data.license_number} onChange={(event) => form.setData('license_number', event.target.value)} error={form.errors.license_number} placeholder="Contoh: WST-001" />
                    <Input label="Tingkat sertifikasi" value={form.data.certification_level} onChange={(event) => form.setData('certification_level', event.target.value)} error={form.errors.certification_level} placeholder="Contoh: Wasit Nasional A" />
                    <Input label="Pengprov / daerah" value={form.data.region} onChange={(event) => form.setData('region', event.target.value)} error={form.errors.region} placeholder="Contoh: Jawa Timur" />
                    <Input label="Nomor telepon" value={form.data.phone} onChange={(event) => form.setData('phone', event.target.value)} error={form.errors.phone} placeholder="08xxxxxxxxxx" />
                    <Input label="Email" type="email" value={form.data.email} onChange={(event) => form.setData('email', event.target.value)} error={form.errors.email} placeholder="wasit@example.test" />
                    <div className="sm:col-span-2">
                        <Input label="Foto Wasit (opsional)" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => form.setData('profile_photo', event.target.files?.[0] || null)} error={form.errors.profile_photo} />
                        {editingReferee?.referee?.photo_url && !form.data.profile_photo && <div className="mt-2 flex items-center gap-2 text-xs text-[#7a746e]"><img src={editingReferee.referee.photo_url} alt="Foto Wasit saat ini" className="h-10 w-10 rounded-lg object-cover" /><span>Foto saat ini akan dipertahankan.</span></div>}
                    </div>
                    <div className="space-y-1.5 sm:col-span-2"><label htmlFor="referee-notes" className="text-xs font-semibold text-slate-700">Catatan</label><textarea id="referee-notes" value={form.data.notes} onChange={(event) => form.setData('notes', event.target.value)} rows="3" className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#c0392b] focus:ring-2 focus:ring-[#c0392b]/20" placeholder="Catatan tambahan (opsional)" />{form.errors.notes && <p className="text-xs font-medium text-rose-600">{form.errors.notes}</p>}</div>
                    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#e6dfd6] bg-[#fbfaf8] p-4 sm:col-span-2"><span><span className="block text-sm font-bold text-[#17120f]">Status aktif</span><span className="mt-0.5 block text-xs text-[#7a746e]">Wasit aktif dapat dipilih untuk bertugas pada event.</span></span><input type="checkbox" checked={form.data.is_active} onChange={(event) => form.setData('is_active', event.target.checked)} className="h-5 w-5 rounded border-slate-300 text-[#c0392b] focus:ring-[#c0392b]" /></label>
                    </>}
                </form>
            </Modal>

            <AlertConfirm isOpen={Boolean(deletingReferee)} title="Hapus Wasit dari event?" message={`${deletingReferee?.name || 'Wasit'} akan dilepas dari event dan penugasan courtnya dibersihkan. Riwayat penilaian tetap disimpan.`} confirmText="Hapus dari Event" onConfirm={removeReferee} onCancel={() => !isRemoving && setDeletingReferee(null)}
                isLoading={isRemoving}
                error={removeError} />
        </AdminLayout>
    );
}
