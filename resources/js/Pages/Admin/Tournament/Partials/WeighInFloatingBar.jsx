import React from 'react';
import Button from '@/Components/UI/Elements/Button';

export default function WeighInFloatingBar({
    dirtyCount = 0,
    isBatchSaving = false,
    busy = false,
    onBatchSave,
    onDiscard,
}) {
    if (dirtyCount <= 0) return null;

    return (
        <div className="fixed inset-x-3 bottom-3 z-40 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:-translate-x-1/2 sm:gap-4 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-100">
                    {dirtyCount} hasil timbang belum disimpan
                </span>
            </div>
            <div className="flex items-center gap-2">
                <Button
                    pill
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={onDiscard}
                >
                    Buang Draf
                </Button>
                <Button
                    pill
                    size="sm"
                    variant="primary"
                    disabled={busy}
                    onClick={onBatchSave}
                    loading={isBatchSaving}
                    iconLeft={<i className="fa-solid fa-floppy-disk text-xs" />}
                >
                    Simpan Sekaligus ({dirtyCount})
                </Button>
            </div>
        </div>
    );
}
