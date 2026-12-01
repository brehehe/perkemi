import Button from '@/Components/UI/Elements/Button';
import Input from '@/Components/UI/Forms/Input';
import Textarea from '@/Components/UI/Forms/Textarea';
import { useForm } from '@inertiajs/react';

export default function ContingentStep({ registration, next, readOnly = false }) {
    const contingent = registration.contingent || {};
    const form = useForm({
        city: contingent.city || '',
        name: contingent.name || '',
        manager_name: contingent.manager_name || '',
        phone: contingent.phone || '',
        email: contingent.email || '',
        address: contingent.address || '',
    });

    const submit = (event) => {
        event.preventDefault();
        form.patch(`/admin/pendaftaran/registrasi/${registration.id}/contingent`, {
            preserveScroll: true,
            onSuccess: next,
        });
    };

    return (
        <form onSubmit={submit} className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-800/40 p-4 text-xs text-slate-700 dark:text-slate-300">
                <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                        <i className="fa-solid fa-circle-info text-[11px]" />
                    </span>
                    <span>
                        Data profil kontingen terikat pada event{' '}
                        <strong className="text-slate-900 dark:text-white">{registration.event?.name}</strong>.
                    </span>
                </div>
            </div>

            <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-2 disabled:opacity-80">
                <Input
                    label="Kabupaten / Kota"
                    required
                    value={form.data.city}
                    onChange={(e) => form.setData('city', e.target.value)}
                    error={form.errors.city}
                    placeholder="Contoh: Kota Surabaya"
                    disabled={readOnly}
                />
                <Input
                    label="Nama Kontingen / Dojo"
                    required
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    error={form.errors.name}
                    placeholder="Contoh: Dojo Airlangga"
                    disabled={readOnly}
                />
                <Input
                    label="Nama Manajer / Penanggung Jawab"
                    required
                    value={form.data.manager_name}
                    onChange={(e) => form.setData('manager_name', e.target.value)}
                    error={form.errors.manager_name}
                    placeholder="Nama lengkap Sensei / Manajer"
                    disabled={readOnly}
                />
                <Input
                    label="Nomor Telepon / WhatsApp"
                    required
                    value={form.data.phone}
                    onChange={(e) => form.setData('phone', e.target.value)}
                    error={form.errors.phone}
                    placeholder="08xxxxxxxxxx"
                    disabled={readOnly}
                />
                <Input
                    label="Email Kontingen"
                    type="email"
                    required
                    value={form.data.email}
                    onChange={(e) => form.setData('email', e.target.value)}
                    error={form.errors.email}
                    placeholder="email@dojo.id"
                    disabled={readOnly}
                />
                <div className="sm:col-span-2">
                    <Textarea
                        label="Alamat Lengkap Sekretariat / Dojo"
                        required
                        rows={3}
                        value={form.data.address}
                        onChange={(e) => form.setData('address', e.target.value)}
                        error={form.errors.address}
                        placeholder="Alamat lengkap dojo atau sekretariat pengkot/pengkab"
                        disabled={readOnly}
                    />
                </div>
            </fieldset>

            <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                {readOnly ? (
                    <Button type="button" onClick={next}>
                        Lihat Official Pendamping →
                    </Button>
                ) : (
                    <Button type="submit" loading={form.processing} iconLeft={<i className="fa-solid fa-floppy-disk" />}>
                        Simpan & Lanjut ke Official →
                    </Button>
                )}
            </div>
        </form>
    );
}
