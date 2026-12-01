import React from 'react';
import { router } from '@inertiajs/react';
import { Modal, DescriptionList, Badge, Button } from '@/Components/UI';

export default function DashboardRegistrationDetailModal({
    selectedRegistration,
    onClose,
    formatRupiah,
}) {
    if (!selectedRegistration) return null;

    const getStatusBadgeVariant = (status) => {
        switch (status) {
            case 'verified':
                return 'green';
            case 'pending':
                return 'yellow';
            case 'rejected':
                return 'red';
            default:
                return 'gray';
        }
    };

    return (
        <Modal
            isOpen={!!selectedRegistration}
            onClose={onClose}
            title="Rincian Berkas Kontingen"
            subtitle={`Nomor: ${selectedRegistration.registration_number || '-'}`}
            size="lg"
            footer={
                <div className="flex items-center justify-end gap-2.5 w-full">
                    <Button
                        variant="secondary"
                        onClick={onClose}
                    >
                        Tutup
                    </Button>
                    <Button
                        variant="primary"
                        onClick={() => router.visit(`/admin/pendaftaran/registrasi/${selectedRegistration.id}/detail`)}
                    >
                        <i className="fa-solid fa-arrow-up-right-from-square mr-1.5" aria-hidden="true" />
                        Buka Detail Pendaftaran
                    </Button>
                </div>
            }
        >
            <div className="space-y-4">
                <DescriptionList
                    columns={2}
                    striped
                    items={[
                        { label: 'Nomor Registrasi', value: selectedRegistration.registration_number },
                        {
                            label: 'Status Berkas',
                            value: (
                                <Badge variant={getStatusBadgeVariant(selectedRegistration.status)} dot>
                                    {selectedRegistration.status?.toUpperCase()}
                                </Badge>
                            ),
                        },
                        { label: 'Nama Kontingen', value: selectedRegistration.contingent?.name || '-' },
                        { label: 'Kota / Wilayah', value: selectedRegistration.contingent?.city || '-' },
                        { label: 'Manajer Kontingen', value: selectedRegistration.contingent?.manager_name || '-' },
                        { label: 'Nomor WhatsApp', value: selectedRegistration.contingent?.phone || '-' },
                        { label: 'Tanggal Masuk', value: selectedRegistration.created_at || '-' },
                        {
                            label: 'Total Tagihan',
                            value: selectedRegistration.is_paid === false
                                ? 'Gratis'
                                : formatRupiah(selectedRegistration.final_amount),
                        },
                    ]}
                />

                {selectedRegistration.contingent?.address && (
                    <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-bold block text-slate-900 dark:text-white mb-1">
                            Alamat Dojo / Kontingen:
                        </span>
                        {selectedRegistration.contingent.address}
                    </div>
                )}
            </div>
        </Modal>
    );
}
