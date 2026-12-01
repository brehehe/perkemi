import AlertConfirm from '@/Components/UI/Feedback/AlertConfirm';
import Button from '@/Components/UI/Elements/Button';
import Modal from '@/Components/UI/Overlays/Modal';
import { memo } from 'react';

const DrawingModals = memo(function DrawingModals({
    generateModalOpen = false,
    setGenerateModalOpen = () => { },
    matchDuration = 7,
    setMatchDuration = () => { },
    settings = {},
    activeEvent = {},
    processing = '',
    resetConfirmation = null,
    setResetConfirmation = () => { },
    resetError = '',
    actionError = '',
    redrawCategoryName,
    onConfirmRedraw,
    onCancelRedraw,
    confirmReset = () => { },
    onGenerate = () => { },
}) {
    return (
        <>
            {/* Modal Konfirmasi Reset Draft / Reset Kompetisi */}
            <AlertConfirm
                isOpen={Boolean(resetConfirmation)}
                title={
                    resetConfirmation === 'competition'
                        ? 'Reset status & nilai pertandingan?'
                        : 'Reset draft bagan, nilai, dan hasil juara?'
                }
                message={
                    resetConfirmation === 'competition'
                        ? 'Bagan dan jadwal tetap disimpan. Status partai, nilai wasit, dan hasil juara sementara akan direset aman (disimpan dalam arsip soft delete).'
                        : 'Seluruh susunan bagan, jadwal, nilai Embu & Randori, hasil juara, dan laporan pada event ini akan direset. Seluruh data lama tetap tersimpan aman sebagai arsip soft delete. Data atlet dan pendaftaran kontingen tetap utuh.'
                }
                confirmText={resetConfirmation === 'competition' ? 'Reset pertandingan' : 'Ya, reset draft & nilai'}
                error={resetError}
                isLoading={Boolean(processing)}
                onConfirm={confirmReset}
                onCancel={() => { if (!processing) setResetConfirmation(null); }}
            />

            <AlertConfirm
                isOpen={Boolean(redrawCategoryName)}
                title="Ganti bagan kategori?"
                message={`Bagan dan jadwal untuk ${redrawCategoryName} akan dibentuk ulang. Penjadwalan event juga dihitung kembali.`}
                confirmText="Bentuk ulang bagan"
                variant="warning"
                error={actionError}
                isLoading={processing === 'category'}
                onConfirm={onConfirmRedraw}
                onCancel={onCancelRedraw}
            />

            {/* Modal Konfirmasi & Pengaturan Durasi Generate */}
            <Modal
                isOpen={generateModalOpen}
                onClose={() => !processing && setGenerateModalOpen(false)}
                title="Generate Bagan & Jadwal Pertandingan"
                subtitle={`Atur interval durasi partai untuk seluruh nomor pertandingan di ${activeEvent?.name || 'Event'}`}
                size="xl"
                footer={
                    <div className="flex w-full items-center justify-end gap-2">
                        <Button
                            pill
                            variant="outline"
                            size="md"
                            type="button"
                            onClick={() => setGenerateModalOpen(false)}
                            disabled={!!processing}
                        >
                            Batal
                        </Button>
                        <Button
                            pill
                            variant="primary"
                            size="md"
                            type="button"
                            disabled={Boolean(processing) || !Number.isInteger(Number(matchDuration)) || Number(matchDuration) < 1 || Number(matchDuration) > 120}
                            onClick={() => onGenerate(Number(matchDuration))}
                            loading={processing === 'generate'}
                            iconLeft={<i className={`fa-solid ${processing === 'generate' ? 'fa-spinner animate-spin' : 'fa-wand-magic-sparkles'} text-xs`} />}
                        >
                            Mulai Generate ({matchDuration} Menit/Partai)
                        </Button>
                    </div>
                }
            >
                <div className="space-y-4 p-1 text-sm">
                    {actionError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{actionError}</p>}
                    <p className="text-sm text-slate-600 dark:text-slate-300">Bagan dan jadwal yang sudah ada di event ini akan diganti dari data peserta saat ini.</p>
                    <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed space-y-1.5">
                        <p>
                            <i className="fa-solid fa-circle-info mr-1.5 text-amber-700 dark:text-amber-400" />
                            Setiap partai pertandingan akan otomatis dijadwalkan dengan interval waktu <strong>{matchDuration} menit</strong> di seluruh court aktif.
                        </p>
                        <p className="flex items-center gap-1.5 font-semibold text-amber-950 dark:text-amber-100">
                            <i className="fa-solid fa-mug-hot text-amber-700 dark:text-amber-400" />
                            Jadwal <strong>ISHOMA (Istirahat, Sholat, Makan)</strong>
                        </p>
                    </div>

                    <div>
                        <label htmlFor="drawing-match-duration" className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                            Durasi Satu Partai / Jarak Antar Match (Menit):
                        </label>
                        <div className="flex items-center gap-2">
                            <input
                                id="drawing-match-duration"
                                type="number"
                                disabled={Boolean(processing)}
                                min="1"
                                max="120"
                                value={matchDuration}
                                onChange={(e) => setMatchDuration(e.target.value)}
                                className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-bold text-slate-900 dark:text-white focus:border-[#d4a843] focus:outline-hidden"
                            />
                            <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">Menit per partai</span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {[7, 10, 12, 15, 8, 5].map((dur) => (
                                <button
                                    key={dur}
                                    type="button"
                                    onClick={() => setMatchDuration(dur)}
                                    disabled={Boolean(processing)}
                                    aria-pressed={Number(matchDuration) === dur}
                                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${Number(matchDuration) === dur
                                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                                        : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                        }`}
                                >
                                    {`${dur} menit`}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3 text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
                        <div className="flex justify-between items-center">
                            <span><strong>Lapangan Aktif:</strong></span>
                            <span className="font-bold text-slate-900 dark:text-white">{settings?.courts_count ?? 0} Court</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span><strong>Sesi Pertandingan:</strong></span>
                            <span className="font-bold text-slate-900 dark:text-white">{settings?.sessions_count ?? 0} Sesi Rundown</span>
                        </div>
                        {settings?.ishoma_count > 0 && (
                            <div className="flex justify-between items-center text-amber-900 dark:text-amber-200 bg-amber-100/70 dark:bg-amber-950/40 px-2 py-1 rounded-md">
                                <span className="flex items-center gap-1 font-bold">
                                    <i className="fa-solid fa-mug-hot text-amber-700" />
                                    Jeda ISHOMA:
                                </span>
                                <span className="font-extrabold text-amber-950 dark:text-amber-100">{settings.ishoma_count} Sesi Terproteksi</span>
                            </div>
                        )}
                        <div className="flex justify-between items-center">
                            <span><strong>Jeda Istirahat Minimal:</strong></span>
                            <span className="font-bold text-slate-900 dark:text-white">{settings?.minimum_rest_minutes ?? 15} Menit</span>
                        </div>
                    </div>
                </div>
            </Modal>
        </>
    );
});

export default DrawingModals;
