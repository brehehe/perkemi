import React from 'react';
import Modal from '@/Components/UI/Overlays/Modal';
import Button from '@/Components/UI/Elements/Button';

export default function WeighInLockModals({
    lockModalOpen,
    onCloseLockModal,
    unlockModalOpen,
    onCloseUnlockModal,
    selectedCategory,
    isLocking,
    onToggleLock,
    lockError,
}) {
    return (
        <>
            {/* Lock Confirmation Modal */}
            <Modal
                isOpen={lockModalOpen}
                onClose={onCloseLockModal}
                title="Kunci Sesi Penimbangan Kelas"
                subtitle={`Nomor: ${selectedCategory?.name || 'Nomor Terpilih'}`}
                footer={(
                    <div className="flex items-center justify-end gap-2 w-full">
                        <Button pill variant="outline" size="md" disabled={isLocking} onClick={onCloseLockModal}>
                            Batal
                        </Button>
                        <Button
                            pill
                            variant="primary"
                            size="md"
                            disabled={isLocking}
                            onClick={onToggleLock}
                            loading={isLocking}
                            iconLeft={<i className="fa-solid fa-lock text-xs" />}
                        >
                            Ya, Kunci Sesi Ini
                        </Button>
                    </div>
                )}
            >
                <div className="space-y-4 text-xs">
                    {lockError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{lockError}</p>}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 leading-relaxed text-slate-700 dark:text-slate-300">
                        <p className="font-bold text-slate-900 dark:text-white">Data timbang kelas ini akan dikunci.</p>
                        <p className="mt-1">
                            Setelah dikunci, data berat badan kenshi tidak dapat diubah oleh operator penimbangan kecuali dibuka kembali oleh Super Admin, Admin, atau Koordinator Pertandingan.
                        </p>
                    </div>
                    <p className="text-slate-500">
                        Gunakan fitur ini setelah sesi penimbangan kelas selesai untuk memastikan integritas data sebelum bagan drawing resmi dijalankan.
                    </p>
                </div>
            </Modal>

            {/* Unlock Confirmation Modal */}
            <Modal
                isOpen={unlockModalOpen}
                onClose={onCloseUnlockModal}
                title="Buka Kunci Penimbangan"
                subtitle={`Nomor: ${selectedCategory?.name || 'Nomor Terpilih'}`}
                footer={(
                    <div className="flex items-center justify-end gap-2 w-full">
                        <Button pill variant="outline" size="md" disabled={isLocking} onClick={onCloseUnlockModal}>
                            Batal
                        </Button>
                        <Button
                            pill
                            variant="gold"
                            size="md"
                            disabled={isLocking}
                            onClick={onToggleLock}
                            loading={isLocking}
                            iconLeft={<i className="fa-solid fa-lock-open text-xs" />}
                        >
                            Buka Kunci Sekarang
                        </Button>
                    </div>
                )}
            >
                <div className="space-y-4 text-xs">
                    {lockError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{lockError}</p>}
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/20 p-4 leading-relaxed text-amber-900 dark:text-amber-200">
                        <p className="font-bold">Membuka kunci sesi penimbangan atlet.</p>
                        <p className="mt-1">
                            Membuka kunci memungkinkan perubahan kembali data berat badan atlet. Pastikan tindakan ini dilakukan atas otorisasi Delegasi Teknis atau Dewan Wasit.
                        </p>
                    </div>
                </div>
            </Modal>
        </>
    );
}
