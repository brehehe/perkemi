import React from 'react';
import Modal from '@/Components/UI/Overlays/Modal';
import Button from '@/Components/UI/Elements/Button';
import Combobox from '@/Components/UI/Forms/Combobox';
import Skeleton from '@/Components/UI/Feedback/Skeleton';

export default function VerificationAddCategoryModal({
    isOpen,
    onClose,
    entryAthlete,
    entryForm,
    onSubmit,
    eligibleCategories = [],
    isLoadingCategories = false,
    categoriesFailed = false,
    onRetryCategories,
    maxMatchCategoriesPerAthlete = null,
}) {
    if (!isOpen || !entryAthlete) return null;

    return (
        <Modal
            isOpen={isOpen}
            onClose={() => !entryForm.processing && onClose()}
            title="Tambah Nomor Pertandingan Atlet"
            subtitle={`${entryAthlete.name} · ${entryAthlete.contingent?.name || 'Kontingen'}`}
            footer={(
                <div className="flex items-center justify-end gap-2 w-full">
                    <Button pill variant="outline" size="md" onClick={onClose} disabled={entryForm.processing}>
                        Batal
                    </Button>
                    <Button
                        pill
                        variant="primary"
                        size="md"
                        type="submit"
                        form="athlete-match-category-form"
                        loading={entryForm.processing}
                        disabled={isLoadingCategories || categoriesFailed || !entryForm.data.event_match_category_id}
                        iconLeft={<i className="fa-solid fa-plus text-xs" />}
                    >
                        Tambah Nomor
                    </Button>
                </div>
            )}
        >
            <form id="athlete-match-category-form" onSubmit={onSubmit} className="space-y-4">
                <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/20 p-4 text-xs text-amber-900 dark:text-amber-200">
                    Atlet dapat mengikuti maksimal <strong>{maxMatchCategoriesPerAthlete ?? 'tanpa batas'}</strong> nomor pertandingan. Sistem tetap memeriksa kuota per kontingen saat disimpan.
                </div>

                {categoriesFailed ? (
                    <div className="space-y-2 text-sm text-rose-700 dark:text-rose-300" role="alert">
                        <p>Daftar nomor belum dapat dimuat.</p>
                        <Button type="button" variant="outline" size="sm" onClick={onRetryCategories}>Coba lagi</Button>
                    </div>
                ) : isLoadingCategories ? (
                    <div className="space-y-2" role="status">
                        <span className="sr-only">Memuat pilihan nomor pertandingan</span>
                        <Skeleton className="h-4 w-32 motion-reduce:animate-none" />
                        <Skeleton className="h-11 w-full motion-reduce:animate-none" />
                    </div>
                ) : (
                    <>
                        <Combobox
                            label="Nomor Pertandingan"
                            required
                            value={entryForm.data.event_match_category_id}
                            onChange={(value) => entryForm.setData('event_match_category_id', value)}
                            error={entryForm.errors.event_match_category_id}
                            placeholder="Pilih nomor yang sesuai"
                            options={(eligibleCategories || []).map((category) => ({
                                value: category.id,
                                label: `[${category.type}] ${category.name}${category.max_athletes_per_team ? ` · Maks. ${category.max_athletes_per_team} atlet/kontingen` : ''}`,
                            }))}
                        />
                        {eligibleCategories.length === 0 && (
                            <p className="text-xs text-slate-400">
                                Tidak ada nomor aktif yang sesuai dengan profil atlet atau seluruh nomor yang sesuai sudah dipilih.
                            </p>
                        )}
                    </>
                )}
            </form>
        </Modal>
    );
}
