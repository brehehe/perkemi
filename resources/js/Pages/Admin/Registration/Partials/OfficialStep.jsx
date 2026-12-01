import AlertConfirm from '@/Components/UI/Feedback/AlertConfirm';
import Button from '@/Components/UI/Elements/Button';
import Combobox from '@/Components/UI/Forms/Combobox';
import Input from '@/Components/UI/Forms/Input';
import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';

export default function OfficialStep({
    registration,
    officials = [],
    availableOfficials = [],
    next,
    readOnly = false,
}) {
    const [deletingOfficial, setDeletingOfficial] = useState(null);
    const [deleteError, setDeleteError] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [editingId, setEditingId] = useState('');
    const [copyId, setCopyId] = useState('');
    const [copyError, setCopyError] = useState('');

    const form = useForm({
        name: '',
        role: '',
        phone: '',
        gender: 'L',
    });

    const base = `/admin/pendaftaran/registrasi/${registration.id}/officials`;

    const edit = (official) => {
        setEditingId(official.id);
        form.setData({
            name: official.name,
            role: official.role,
            phone: official.phone || '',
            gender: official.gender || 'L',
        });
    };

    const reset = () => {
        setEditingId('');
        form.setData({ name: '', role: '', phone: '', gender: 'L' });
        form.clearErrors();
    };

    const deleteOfficial = () => {
        if (!deletingOfficial || deleting) return;
        setDeleting(true);
        setDeleteError('');
        router.delete(`${base}/${deletingOfficial.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                if (editingId === deletingOfficial.id) reset();
                setDeletingOfficial(null);
            },
            onError: (errors) => setDeleteError(Object.values(errors).flat().join(' ')),
            onFinish: () => setDeleting(false),
        });
    };

    const submit = (event) => {
        event.preventDefault();
        form.post(editingId ? `${base}/${editingId}` : base, {
            preserveScroll: true,
            onSuccess: reset,
        });
    };

    return (
        <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-800/40 p-4 text-xs text-slate-700 dark:text-slate-300">
                <p>
                    {readOnly
                        ? 'Official pendamping ditampilkan sebagai arsip registrasi yang telah diverifikasi.'
                        : 'Daftarkan pelatih, manajer, atau tim medis kontingen. Anda dapat menambahkan lebih dari satu official.'}
                </p>
            </div>

            {!readOnly && availableOfficials.length > 0 && (
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:flex-row sm:items-end">
                    <div className="flex-1">
                        <Combobox
                            label="Salin Official dari Master / Kontingen Lain"
                            value={copyId}
                            onChange={setCopyId}
                            options={availableOfficials.map((item) => ({
                                value: item.id,
                                label: `${item.name} · ${item.role} · ${item.contingent?.name || 'Kontingen lain'}`,
                            }))}
                            error={copyError}
                            placeholder="Pilih official terdaftar..."
                        />
                    </div>
                    <Button
                        type="button"
                        disabled={!copyId}
                        onClick={() => {
                            setCopyError('');
                            router.post(
                                `${base}/copy`,
                                { official_id: copyId },
                                {
                                    preserveScroll: true,
                                    onError: (errors) =>
                                        setCopyError(errors.official_id || 'Official belum dapat diambil.'),
                                    onSuccess: () => setCopyId(''),
                                }
                            );
                        }}
                    >
                        Salin Official
                    </Button>
                </div>
            )}

            {/* Officials List Grid */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {officials.length > 0 ? (
                    officials.map((official) => (
                        <div
                            key={official.id}
                            className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="font-bold text-slate-900 dark:text-white">{official.name}</p>
                                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                        <span className="font-semibold text-amber-700 dark:text-amber-400">{official.role}</span>
                                        {' · '}
                                        <span className="font-mono">{official.phone || 'Tanpa HP'}</span>
                                    </p>
                                </div>
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs">
                                    <i className="fa-solid fa-user-tie" />
                                </span>
                            </div>

                            {!readOnly && (
                                <div className="mt-3 flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold">
                                    <button
                                        type="button"
                                        onClick={() => edit(official)}
                                        className="text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                                    >
                                        <i className="fa-solid fa-pen mr-1" /> Ubah
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDeleteError('');
                                            setDeletingOfficial(official);
                                        }}
                                        className="text-rose-600 hover:text-rose-700 dark:text-rose-400 cursor-pointer"
                                    >
                                        <i className="fa-solid fa-trash-can mr-1" /> Hapus
                                    </button>
                                </div>
                            )}
                        </div>
                    ))
                ) : (
                    <div className="sm:col-span-2 lg:col-span-3 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
                        <i className="fa-solid fa-users text-2xl text-slate-300 dark:text-slate-700 mb-2 block" />
                        Belum ada official pendamping yang terdaftar untuk kontingen ini.
                    </div>
                )}
            </div>

            {/* Form Add / Edit Official */}
            {!readOnly && (
                <form
                    onSubmit={submit}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/60 p-4 sm:p-5"
                >
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                            {editingId ? 'Ubah Data Official' : 'Tambah Official Pendamping'}
                        </h3>
                        {editingId && (
                            <button
                                type="button"
                                onClick={reset}
                                className="text-xs font-semibold text-slate-500 hover:text-slate-700"
                            >
                                Batal Edit
                            </button>
                        )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                        <Input
                            label="Nama Lengkap Official"
                            required
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            error={form.errors.name}
                            placeholder="Nama official"
                        />
                        <Input
                            label="Jabatan / Peran"
                            required
                            value={form.data.role}
                            onChange={(e) => form.setData('role', e.target.value)}
                            error={form.errors.role}
                            placeholder="Pelatih / Manajer / Medis"
                        />
                        <Input
                            label="Kontak HP / WhatsApp"
                            required
                            value={form.data.phone}
                            onChange={(e) => form.setData('phone', e.target.value)}
                            error={form.errors.phone}
                            placeholder="08xxxxxxxxxx"
                        />
                    </div>

                    <div className="mt-4 flex gap-2">
                        <Button type="submit" loading={form.processing} iconLeft={<i className="fa-solid fa-plus" />}>
                            {editingId ? 'Simpan Perubahan' : 'Tambah Official'}
                        </Button>
                    </div>
                </form>
            )}

            <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" onClick={next}>
                    {readOnly ? 'Lihat Atlet & Nomor' : 'Lanjut ke Atlet & Nomor'} →
                </Button>
            </div>

            {!readOnly && (
                <AlertConfirm
                    isOpen={Boolean(deletingOfficial)}
                    title="Hapus official?"
                    message={`${deletingOfficial?.name || 'Official'} akan dihapus dari kontingen ini.`}
                    confirmText="Hapus official"
                    isLoading={deleting}
                    error={deleteError}
                    onConfirm={deleteOfficial}
                    onCancel={() => {
                        if (!deleting) setDeletingOfficial(null);
                    }}
                />
            )}
        </div>
    );
}
