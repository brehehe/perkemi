import Button from '@/Components/UI/Elements/Button';
import Combobox from '@/Components/UI/Forms/Combobox';
import Input from '@/Components/UI/Forms/Input';
import { router, useForm } from '@inertiajs/react';
import { useEffect, useRef } from 'react';

const money = (value) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(Number(value || 0));

export default function PaymentStep({
    registration,
    athletes = [],
    paymentMethods = [],
    next,
    readOnly = false,
}) {
    const event = registration.event || {};
    const isPaid = event.is_paid !== false;
    const registeredCount = athletes.filter(
        (athlete) => athlete.match_category_entries?.length
    ).length;

    const base = Number(event.fee_per_contingent || 0);
    const athleteFee = registeredCount * Number(event.fee_per_athlete || 0);
    const code = Number(registration.verification_code || 0);
    const total = base + athleteFee + code;

    const form = useForm({
        payment_method_id: registration.payment_method_id || '',
        payment_amount: total,
        payment_reference: registration.payment_reference || '',
        payment_proof: null,
        payment_note: '',
    });

    const recalculateStarted = useRef(false);

    useEffect(() => {
        if (!readOnly && isPaid && !registration.verification_code && !recalculateStarted.current) {
            recalculateStarted.current = true;
            router.post(
                `/admin/pendaftaran/registrasi/${registration.id}/recalculate`,
                {},
                { preserveScroll: true }
            );
        }
    }, [isPaid, readOnly, registration.id, registration.verification_code]);

    useEffect(() => {
        form.setData('payment_amount', total);
    }, [total]);

    const submit = (e) => {
        e.preventDefault();
        form.post(`/admin/pendaftaran/registrasi/${registration.id}/payment`, {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: next,
        });
    };

    if (!isPaid) {
        return (
            <div className="space-y-6">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 p-6 text-emerald-900 dark:text-emerald-200">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white dark:bg-emerald-900 text-xl text-emerald-700 shadow-xs">
                        <i className="fa-solid fa-gift" />
                    </span>
                    <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                        Pendaftaran Event Gratis (Didukung KONI)
                    </h3>
                    <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300 max-w-xl">
                        Event ini tidak mengenakan biaya registrasi kontingen maupun per-atlet. Tidak diperlukan kode verifikasi, pemilihan metode bayar, ataupun unggah bukti transfer.
                    </p>

                    <dl className="mt-5 grid gap-3 text-xs sm:grid-cols-2">
                        <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-emerald-100 dark:border-emerald-900/40">
                            <dt className="text-slate-500">Total Biaya Registrasi</dt>
                            <dd className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">Gratis</dd>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-emerald-100 dark:border-emerald-900/40">
                            <dt className="text-slate-500">Status Pembayaran</dt>
                            <dd className="mt-1 text-base font-bold text-slate-900 dark:text-white">Tidak Diperlukan</dd>
                        </div>
                    </dl>
                </div>

                <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                    <Button type="button" onClick={next}>
                        Lanjut ke Review Akhir →
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {registration.payment_status === 'rejected' && (
                <div
                    role="alert"
                    className="rounded-2xl border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30 p-4 text-xs text-rose-900 dark:text-rose-200"
                >
                    <p className="font-bold">Pembayaran Sebelumnya Ditolak:</p>
                    <p className="mt-0.5">{registration.payment_note || 'Periksa bukti dan nominal transfer.'}</p>
                </div>
            )}

            <div className="grid gap-5 lg:grid-cols-2">
                {/* Cost Breakdown Card */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-800/40 p-5">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                        Rincian Biaya Registrasi
                    </h3>
                    {!registration.verification_code && (
                        <p className="mt-1 text-xs text-amber-600 font-medium">
                            Kode unik dan total biaya sedang dihitung ulang oleh sistem...
                        </p>
                    )}

                    <dl className="mt-4 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                        <div className="flex justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                            <dt>Pendaftaran Kontingen (Dojo)</dt>
                            <dd className="font-semibold text-slate-900 dark:text-white">{money(base)}</dd>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                            <dt>
                                {registeredCount} Atlet Terdaftar × {money(event.fee_per_athlete)}
                            </dt>
                            <dd className="font-semibold text-slate-900 dark:text-white">{money(athleteFee)}</dd>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-200/60 dark:border-slate-700/60">
                            <dt>Kode Unik Verifikasi Rekening</dt>
                            <dd className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                                {code ? `+${money(code)}` : '0'}
                            </dd>
                        </div>
                        <div className="flex justify-between pt-2 text-base font-black text-slate-900 dark:text-white">
                            <dt>Total Tagihan</dt>
                            <dd className="text-emerald-600 dark:text-emerald-400">{money(total)}</dd>
                        </div>
                    </dl>

                    {!readOnly && (
                        <button
                            type="button"
                            onClick={() =>
                                router.post(
                                    `/admin/pendaftaran/registrasi/${registration.id}/recalculate`,
                                    {},
                                    { preserveScroll: true }
                                )
                            }
                            className="mt-4 text-xs font-semibold text-[#c2272d] hover:underline cursor-pointer"
                        >
                            <i className="fa-solid fa-arrows-rotate mr-1" /> Hitung Ulang Biaya
                        </button>
                    )}
                </div>

                {/* Payment Form / Display */}
                {readOnly ? (
                    <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-5 space-y-4">
                        <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 text-sm">
                                <i className="fa-solid fa-lock" />
                            </span>
                            <div>
                                <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                                    Status Pembayaran Terkunci
                                </h4>
                                <p className="text-[11px] text-slate-500">
                                    Registrasi telah terverifikasi resmi oleh panitia.
                                </p>
                            </div>
                        </div>

                        <dl className="space-y-2 text-xs">
                            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                                <dt className="text-slate-500">Metode</dt>
                                <dd className="font-semibold text-slate-900 dark:text-white">
                                    {paymentMethods.find((m) => m.id === registration.payment_method_id)?.name ||
                                        'Belum dipilih'}
                                </dd>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                                <dt className="text-slate-500">Nominal</dt>
                                <dd className="font-bold text-slate-900 dark:text-white">
                                    {money(registration.payment_amount)}
                                </dd>
                            </div>
                            <div className="flex justify-between py-1">
                                <dt className="text-slate-500">No. Referensi</dt>
                                <dd className="font-mono font-medium text-slate-700 dark:text-slate-300">
                                    {registration.payment_reference || '-'}
                                </dd>
                            </div>
                        </dl>
                    </div>
                ) : (
                    <form
                        onSubmit={submit}
                        className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-5 space-y-4"
                    >
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                            Form Konfirmasi Pembayaran
                        </h3>

                        <Combobox
                            label="Pilih Rekening Tujuan / Metode"
                            required
                            value={form.data.payment_method_id}
                            onChange={(value) => form.setData('payment_method_id', value)}
                            options={paymentMethods.map((method) => ({
                                value: method.id,
                                label: `${method.name}${
                                    method.account_number ? ` · ${method.account_number}` : ''
                                }`,
                            }))}
                            error={form.errors.payment_method_id}
                            placeholder="Pilih rekening event..."
                        />

                        <Input
                            label="Nominal yang Ditransfer (Rp)"
                            type="number"
                            min="0"
                            required
                            value={form.data.payment_amount}
                            onChange={(e) => form.setData('payment_amount', e.target.value)}
                            error={form.errors.payment_amount}
                        />

                        <Input
                            label="Nomor Referensi Transfer / Resi"
                            value={form.data.payment_reference}
                            onChange={(e) => form.setData('payment_reference', e.target.value)}
                            error={form.errors.payment_reference}
                            placeholder="Contoh: TRX-2026-XXXX"
                        />

                        <Input
                            label="Upload Bukti Transfer (JPG, PNG, PDF)"
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            onChange={(e) => form.setData('payment_proof', e.target.files?.[0] || null)}
                            error={form.errors.payment_proof}
                        />

                        <div className="flex flex-wrap items-center gap-2 pt-2">
                            <Button
                                type="submit"
                                disabled={
                                    !registration.verification_code ||
                                    !form.data.payment_method_id ||
                                    !paymentMethods.length
                                }
                                loading={form.processing}
                                iconLeft={<i className="fa-solid fa-floppy-disk" />}
                            >
                                Simpan Pembayaran & Review →
                            </Button>
                            <button
                                type="button"
                                onClick={next}
                                className="text-xs font-semibold text-slate-500 hover:text-slate-700 px-3 py-2 cursor-pointer"
                            >
                                Lewati dulu
                            </button>
                        </div>
                    </form>
                )}
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" onClick={next}>
                    Lanjut ke Review Akhir →
                </Button>
            </div>
        </div>
    );
}
