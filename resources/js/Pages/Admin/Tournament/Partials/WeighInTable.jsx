import React from 'react';
import TableContainer from '@/Components/UI/DataDisplay/TableContainer';
import Badge from '@/Components/UI/Elements/Badge';
import Button from '@/Components/UI/Elements/Button';

export default function WeighInTable({
    entries = [],
    getRowWeight,
    getRowNotes,
    onWeightChange,
    onNotesChange,
    onSaveEntry,
    savingId = null,
    isBusy = false,
    isEntryDirty,
    calculatePreviewStatus,
    isWeightEdited,
    canManage = false,
    firstRow = 1,
}) {
    if (!entries.length) {
        return (
            <div className="rounded-b-2xl p-10 text-center text-xs text-slate-400">
                <i className="fa-solid fa-weight-scale mb-2 block text-3xl text-slate-300 dark:text-slate-600" aria-hidden="true" />
                <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">Tidak ada kenshi randori yang cocok dengan kriteria.</p>
                <p className="mt-1 text-xs text-slate-400">Pilih nomor randori lain atau periksa kembali kata kunci pencarian Anda.</p>
            </div>
        );
    }

    return (
        <TableContainer ariaLabel="Tabel Penimbangan Kenshi Randori">
            <table className="responsive-data-table responsive-data-table--cards w-full text-left text-xs">
                <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="px-3 py-3.5">No</th>
                        <th className="px-3 py-3.5">Kenshi & Kontingen</th>
                        <th className="px-3 py-3.5">Tingkatan & Kelas</th>
                        <th className="px-3 py-3.5 text-center">Berat Hari-H</th>
                        <th className="px-3 py-3.5 text-center">Status</th>
                        <th className="px-3 py-3.5">Petugas & Catatan</th>
                        <th className="px-3 py-3.5 text-right">Aksi</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {entries.map((entry, idx) => {
                        const currentVal = getRowWeight(entry);
                        const previewStatus = canManage && !entry.is_locked && isWeightEdited(entry.id) ? calculatePreviewStatus(currentVal, entry.min_weight, entry.max_weight) : null;
                        const effectiveStatus = entry.weigh_in_status;
                        const isLockedRow = entry.is_locked || !canManage;

                        return (
                            <tr key={entry.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                                <td data-label="No" className="px-3 py-3.5 text-xs font-semibold text-slate-400">
                                    {firstRow + idx}
                                </td>

                                {/* Kenshi & Kontingen */}
                                <td data-label="Kenshi & Kontingen" data-wrap="true" className="px-3 py-3.5">
                                    <p className="font-bold text-slate-900 dark:text-white">{entry.name}</p>
                                    <p className="mt-0.5 text-[11px] text-slate-500">
                                        {entry.contingent_name} {entry.contingent_city ? `· ${entry.contingent_city}` : ''}
                                    </p>
                                </td>

                                {/* Tingkatan & Kelas */}
                                <td data-label="Tingkatan & Kelas" className="px-3 py-3.5 [white-space:normal]">
                                    <p className="font-semibold text-slate-800 dark:text-slate-200">{entry.kyu_dan}</p>
                                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">{entry.category_name}</p>
                                    <p className="mt-0.5 text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                                        Batas: {entry.min_weight ?? 0}–{entry.max_weight ?? '∞'} kg
                                    </p>
                                </td>

                                {/* Berat Hari-H */}
                                <td data-label="Berat Hari-H" className="px-3 py-3.5 text-center">
                                    <div className="flex items-center justify-center gap-1.5">
                                        <input
                                            type="number"
                                            aria-label={`Berat aktual ${entry.name} dalam kg`}
                                            step="0.05"
                                            min="20"
                                            max="200"
                                            disabled={isLockedRow || isBusy}
                                            placeholder="0.00"
                                            value={currentVal}
                                            onChange={(e) => onWeightChange(entry.id, e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    onSaveEntry(entry);
                                                }
                                            }}
                                            className={`w-24 rounded-xl border px-2.5 py-1 text-center font-mono text-xs font-bold transition-all ${
                                                previewStatus === 'passed'
                                                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                                                    : previewStatus === 'overweight'
                                                    ? 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
                                                    : previewStatus === 'underweight'
                                                    ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300'
                                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                                            } ${isLockedRow ? 'cursor-not-allowed opacity-60' : 'focus:border-[#c2272d] focus:ring-1 focus:ring-[#c2272d]'}`}
                                        />
                                        <span className="text-xs font-bold text-slate-400">kg</span>
                                    </div>
                                </td>

                                {/* Status Badge */}
                                <td data-label="Status" className="px-3 py-3.5 text-center">
                                    {effectiveStatus === 'passed' && (
                                        <Badge variant="green" size="sm" dot>
                                            Sah (Lolos)
                                        </Badge>
                                    )}
                                    {effectiveStatus === 'overweight' && (
                                        <Badge variant="red" size="sm" dot>
                                            Overweight
                                        </Badge>
                                    )}
                                    {effectiveStatus === 'underweight' && (
                                        <Badge variant="gold" size="sm" dot>
                                            Underweight
                                        </Badge>
                                    )}
                                    {['disqualified', 'failed'].includes(effectiveStatus) && <Badge variant="red" size="sm" dot>Diskualifikasi</Badge>}
                                    {previewStatus && (
                                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                                            Pratinjau: {({ passed: 'sesuai batas', overweight: 'di atas batas', underweight: 'di bawah batas' })[previewStatus]}
                                        </p>
                                    )}
                                    {(!effectiveStatus || effectiveStatus === 'pending') && (
                                        <Badge variant="gray" size="sm" dot>
                                            Belum Timbang
                                        </Badge>
                                    )}
                                </td>

                                {/* Petugas & Catatan */}
                                <td data-label="Petugas & Catatan" data-wrap="true" className="px-3 py-3.5">
                                    <input
                                        type="text"
                                        maxLength={500}
                                        aria-label={`Catatan timbang ${entry.name}`}
                                        placeholder="Catatan timbang badan..."
                                        disabled={isLockedRow || isBusy}
                                        value={getRowNotes(entry)}
                                        onChange={(e) => onNotesChange(entry.id, e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#c2272d] focus:outline-hidden focus:ring-1 focus:ring-[#c2272d] disabled:opacity-50"
                                    />
                                    {entry.weigh_in_at && (
                                        <p className="mt-1 text-[10px] text-slate-400">
                                            <i className="fa-regular fa-clock mr-1" />
                                            {entry.weigh_in_at} {entry.weighed_by_name ? `· Petugas: ${entry.weighed_by_name}` : ''}
                                        </p>
                                    )}
                                </td>

                                {/* Aksi */}
                                <td data-label="Aksi" className="px-3 py-3.5 text-right">
                                    <Button
                                        pill
                                        size="xs"
                                        variant="dark"
                                        disabled={isLockedRow || isBusy || !isEntryDirty(entry.id)}
                                        onClick={() => onSaveEntry(entry)}
                                        loading={savingId === entry.id}
                                        iconLeft={<i className="fa-solid fa-floppy-disk text-[10px]" />}
                                    >
                                        Simpan
                                    </Button>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </TableContainer>
    );
}
