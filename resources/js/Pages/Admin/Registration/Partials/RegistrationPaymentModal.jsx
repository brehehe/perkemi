import React from 'react';
import Modal from '@/Components/UI/Overlays/Modal';
import Button from '@/Components/UI/Elements/Button';
import Combobox from '@/Components/UI/Forms/Combobox';
import Input from '@/Components/UI/Forms/Input';
import Textarea from '@/Components/UI/Forms/Textarea';

const formatCurrency = (val) => {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(val || 0);
};

export default function RegistrationPaymentModal({
    paymentRegistration,
    paymentForm,
    paymentMethods = [],
    onClose,
    submitPayment,
}) {
    return (
        <Modal
            isOpen={Boolean(paymentRegistration)}
            onClose={() => !paymentForm.processing && onClose()}
            title="Catat Pembayaran Registrasi"
            subtitle={paymentRegistration ? `No. ${paymentRegistration.registration_number}` : null}
            footer={
                <>
                    <Button
                        variant="outline"
                        size="sm"
                        pill
                        onClick={onClose}
                        disabled={paymentForm.processing}
                    >
                        Batal
                    </Button>
                    <Button
                        type="submit"
                        form="registration-payment-form"
                        size="sm"
                        pill
                        loading={paymentForm.processing}
                        iconLeft={<i className="fa-solid fa-floppy-disk" />}
                    >
                        Simpan Pembayaran
                    </Button>
                </>
            }
        >
            <form id="registration-payment-form" onSubmit={submitPayment} className="space-y-4">
                <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30 p-3 text-sm text-amber-900 dark:text-amber-200">
                    Nominal tagihan:{' '}
                    <strong>{formatCurrency(paymentRegistration?.final_amount || paymentRegistration?.total_amount)}</strong>
                </div>
                <Combobox
                    label="Metode Pembayaran"
                    required
                    value={paymentForm.data.payment_method_id}
                    onChange={(value) => paymentForm.setData('payment_method_id', value)}
                    error={paymentForm.errors.payment_method_id}
                    options={(paymentMethods || []).map((method) => ({
                        value: method.id,
                        label: `${method.name}${method.account_number ? ` · ${method.account_number}` : ''}`,
                    }))}
                    placeholder="Pilih metode yang tersedia di event"
                />
                <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                        label="Nominal Dibayar"
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={paymentForm.data.payment_amount}
                        onChange={(event) => paymentForm.setData('payment_amount', event.target.value)}
                        error={paymentForm.errors.payment_amount}
                    />
                    <Input
                        label="Referensi Pembayaran"
                        value={paymentForm.data.payment_reference}
                        onChange={(event) => paymentForm.setData('payment_reference', event.target.value)}
                        error={paymentForm.errors.payment_reference}
                        placeholder="Contoh: TRX-123456"
                    />
                </div>
                <Input
                    label="Bukti Pembayaran"
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(event) => paymentForm.setData('payment_proof', event.target.files?.[0] || null)}
                    error={paymentForm.errors.payment_proof}
                    hint="Opsional untuk tunai. File JPG, PNG, atau PDF maksimal 5 MB."
                />
                <Textarea
                    label="Catatan Panitia / Pembayar"
                    rows={3}
                    value={paymentForm.data.payment_note}
                    onChange={(event) => paymentForm.setData('payment_note', event.target.value)}
                    error={paymentForm.errors.payment_note}
                    placeholder="Keterangan tambahan pembayaran"
                />
            </form>
        </Modal>
    );
}
