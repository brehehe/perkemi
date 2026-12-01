import React from 'react';
import Modal from '@/Components/UI/Overlays/Modal';
import Button from '@/Components/UI/Elements/Button';

const formatCurrency = (val) => {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(val || 0);
};

export default function RegistrationQuickViewModal({
    selectedRegistration,
    activeEvent,
    isVerifying = false,
    canEditRegistrations = false,
    canManageRegistrations = false,
    onClose,
    handleDelete,
    handleReject,
    handleVerify,
    openPaymentForm,
    verifyPayment,
    rejectPayment,
    getStatusBadge,
    getPaymentStatusBadge,
}) {
    const canDelete = selectedRegistration && (canManageRegistrations
        || (canEditRegistrations && selectedRegistration.status !== 'verified'));
    const canEditPayment = selectedRegistration && canEditRegistrations
        && (canManageRegistrations || selectedRegistration.status !== 'verified');

    return (
        <Modal
            isOpen={Boolean(selectedRegistration)}
            onClose={onClose}
            title="Rincian Berkas Registrasi"
            subtitle={selectedRegistration ? `No. ${selectedRegistration.registration_number}` : null}
            footer={
                selectedRegistration && (canDelete || canManageRegistrations) ? (
                    <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                        {canDelete && (
                            <Button
                                variant="danger"
                                size="sm"
                                className="min-h-11 rounded-xl"
                                onClick={() => handleDelete(selectedRegistration)}
                                iconLeft={<i className="fa-solid fa-trash-can" />}
                            >
                                Hapus registrasi
                            </Button>
                        )}
                        {canManageRegistrations && (
                            <div className="grid grid-cols-2 gap-2">
                                <Button variant="outline" size="sm" className="min-h-11 rounded-xl" onClick={() => handleReject(selectedRegistration.id)}>Minta revisi</Button>
                                <Button size="sm" className="min-h-11 rounded-xl" onClick={() => handleVerify(selectedRegistration.id)} loading={isVerifying}>Setujui berkas</Button>
                            </div>
                        )}
                    </div>
                ) : null
            }
        >
            {selectedRegistration && (
                <div className="space-y-4 text-sm">
                    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40 p-4 text-xs">
                        <div className="flex justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-2">
                            <span className="text-slate-500">Kontingen</span>
                            <span className="font-bold text-slate-900 dark:text-white">{selectedRegistration.contingent?.name}</span>
                        </div>
                        <div className="flex justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-2">
                            <span className="text-slate-500">Kota / Daerah</span>
                            <span className="font-medium text-slate-800 dark:text-slate-200">{selectedRegistration.contingent?.city || '-'}</span>
                        </div>
                        <div className="flex justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-2">
                            <span className="text-slate-500">Manajer Kontingen</span>
                            <span className="font-medium text-slate-800 dark:text-slate-200">{selectedRegistration.contingent?.manager_name || '-'}</span>
                        </div>
                        <div className="flex justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-2">
                            <span className="text-slate-500">Nomor Telepon</span>
                            <span className="font-mono text-slate-800 dark:text-slate-200">{selectedRegistration.contingent?.phone || '-'}</span>
                        </div>
                        <div className="flex justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-2">
                            <span className="text-slate-500">Total Biaya</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {activeEvent?.is_paid === false
                                    ? 'Gratis'
                                    : formatCurrency(selectedRegistration.final_amount || selectedRegistration.total_amount)}
                            </span>
                        </div>
                        <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Status Berkas</span>
                            <span>{getStatusBadge(selectedRegistration.status)}</span>
                        </div>
                    </div>

                    {activeEvent?.is_paid === false ? (
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 p-4 text-xs text-emerald-900 dark:text-emerald-200">
                            <div className="flex items-start gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-emerald-900 text-emerald-700 shadow-xs">
                                    <i className="fa-solid fa-gift" />
                                </span>
                                <div>
                                    <p className="font-bold">Event Gratis (Didukung KONI)</p>
                                    <p className="mt-1 text-emerald-700 dark:text-emerald-400">
                                        Registrasi ini tidak memerlukan pembayaran biaya pendaftaran kontingen atau atlet.
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <p className="font-bold text-slate-900 dark:text-white">Informasi Pembayaran</p>
                                    <p className="mt-0.5 text-slate-500">
                                        {selectedRegistration.payment_method?.name || 'Metode belum ditentukan'}
                                    </p>
                                </div>
                                {getPaymentStatusBadge(selectedRegistration.payment_status, true)}
                            </div>
                            <div className="mt-3 grid gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 sm:grid-cols-2">
                                <p>
                                    <span className="text-slate-500">Nominal: </span>
                                    <span className="font-bold text-slate-900 dark:text-white">
                                        {formatCurrency(selectedRegistration.payment_amount)}
                                    </span>
                                </p>
                                <p>
                                    <span className="text-slate-500">Referensi: </span>
                                    <span className="font-mono text-slate-700 dark:text-slate-300">
                                        {selectedRegistration.payment_reference || '-'}
                                    </span>
                                </p>
                            </div>
                            {selectedRegistration.payment_note && (
                                <p className="mt-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5 text-slate-600 dark:text-slate-300">
                                    Catatan: {selectedRegistration.payment_note}
                                </p>
                            )}
                            <div className="mt-3 flex flex-wrap gap-2">
                                {canEditPayment && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="min-h-11 rounded-xl"
                                        onClick={() => openPaymentForm(selectedRegistration)}
                                        iconLeft={<i className="fa-solid fa-money-bill-transfer" />}
                                    >
                                        {selectedRegistration.payment_status === 'pending' ? 'Catat pembayaran' : 'Ubah pembayaran'}
                                    </Button>
                                )}
                                {(canEditRegistrations || canManageRegistrations) && selectedRegistration.payment_proof_path && (
                                    <Button
                                        as="a"
                                        href={`/admin/pendaftaran/registrasi/${selectedRegistration.id}/payment-proof`}
                                        variant="secondary"
                                        size="sm"
                                        className="min-h-11 rounded-xl"
                                        iconLeft={<i className="fa-solid fa-file-arrow-down text-blue-600" />}
                                    >
                                        Bukti Bayar
                                    </Button>
                                )}
                                {canManageRegistrations && selectedRegistration.payment_status === 'submitted' && (
                                    <>
                                        <Button
                                            size="sm"
                                            variant="primary"
                                            className="min-h-11 rounded-xl"
                                            onClick={() => verifyPayment(selectedRegistration)}
                                            iconLeft={<i className="fa-solid fa-circle-check" />}
                                        >
                                            Verifikasi Bayar
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="danger"
                                            className="min-h-11 rounded-xl"
                                            onClick={() => rejectPayment(selectedRegistration)}
                                            iconLeft={<i className="fa-solid fa-rotate-left" />}
                                        >
                                            Tolak Bayar
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </Modal>
    );
}
