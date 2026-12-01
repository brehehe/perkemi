import React from 'react';
import TableContainer from '@/Components/UI/DataDisplay/TableContainer';
import Badge from '@/Components/UI/Elements/Badge';
import Button from '@/Components/UI/Elements/Button';
import Pagination from '@/Components/UI/Navigation/Pagination';

export default function VerificationTable({
    athletes,
    canDelete = false,
    canManageMatchEntries = false,
    maxMatchCategoriesPerAthlete = null,
    onOpenAddCategoryModal,
    onRemoveCategory,
    onPageChange,
}) {
    const athleteList = athletes?.data || [];

    return (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
            <TableContainer className="custom-scrollbar" ariaLabel="Tabel Verifikasi Atlet">
                <table className="responsive-data-table whitespace-nowrap w-full text-left border-collapse text-xs">
                    <thead>
                        <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            <th className="py-3.5 px-4 whitespace-nowrap">Nama Kenshi</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Asal Kontingen</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Tingkatan</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">BB / TB Terdaftar</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Nomor Pertandingan</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                        {athleteList.length > 0 ? (
                            athleteList.map((ath) => {
                                const matchCount = ath.match_categories?.length || 0;
                                const isMaxReached = maxMatchCategoriesPerAthlete !== null && matchCount >= maxMatchCategoriesPerAthlete;

                                return (
                                    <tr key={ath.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-900 dark:text-white">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs text-[#c2272d] font-bold">
                                                    {ath.name?.charAt(0) || 'K'}
                                                </div>
                                                <span className="font-semibold">{ath.name}</span>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                                            {ath.contingent?.name || 'Dojo'}
                                        </td>
                                        <td className="py-3.5 px-4 whitespace-nowrap">
                                            <Badge variant="gray" size="sm">
                                                {ath.kyu_dan || '—'}
                                            </Badge>
                                        </td>
                                        <td className="py-3.5 px-4 whitespace-nowrap font-mono text-slate-700 dark:text-slate-300">
                                            {ath.weight ? `${ath.weight} kg` : '-'} / {ath.height ? `${ath.height} cm` : '-'}
                                        </td>
                                        <td className="px-4 py-3.5 whitespace-normal">
                                            <div className="min-w-72 space-y-2">
                                                {ath.match_categories && ath.match_categories.length > 0 ? (
                                                    <ol className="space-y-1.5">
                                                        {ath.match_categories.map((entry, entryIndex) => (
                                                            <li key={entry.id} className="flex items-start gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20 px-2.5 py-2">
                                                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 dark:bg-slate-100 text-[10px] font-bold text-white dark:text-slate-900">
                                                                    {entryIndex + 1}
                                                                </span>
                                                                <div className="min-w-0 flex-1">
                                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                                        <Badge variant={entry.type === 'randori' ? 'gold' : 'red'} size="sm">
                                                                            {entry.type || 'Nomor'}
                                                                        </Badge>
                                                                        {entry.type === 'embu' && entry.team_number > 1 && (
                                                                            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400">
                                                                                Tim {entry.team_number}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <p className="mt-1 break-words text-[11px] font-semibold leading-4 text-slate-800 dark:text-slate-200">
                                                                        {entry.name}
                                                                    </p>
                                                                </div>
                                                                {canDelete && (
                                                                    <Button
                                                                        pill
                                                                        variant="ghost"
                                                                        size="xs"
                                                                        type="button"
                                                                        onClick={() => onRemoveCategory(ath, entry)}
                                                                        aria-label={`Hapus ${entry.name}`}
                                                                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 shrink-0"
                                                                    >
                                                                        <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
                                                                    </Button>
                                                                )}
                                                            </li>
                                                        ))}
                                                    </ol>
                                                ) : (
                                                    <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 px-3 py-2 text-[11px] text-slate-400">
                                                        Belum ada nomor pertandingan.
                                                    </p>
                                                )}
                                                {canManageMatchEntries && (
                                                    <Button
                                                        pill
                                                        variant="outline"
                                                        size="xs"
                                                        type="button"
                                                        onClick={() => onOpenAddCategoryModal(ath)}
                                                        disabled={isMaxReached}
                                                        iconLeft={<i className="fa-solid fa-plus text-[10px]" />}
                                                    >
                                                        Tambah Nomor Pertandingan
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan="5" className="py-12 text-center text-slate-400">
                                    <i className="fa-solid fa-user-xmark text-3xl text-slate-300 dark:text-slate-600 mb-2 block" />
                                    Tidak ditemukan data kenshi pada filter ini.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </TableContainer>
            <Pagination pagination={athletes} label="atlet" onPageChange={onPageChange} />
        </div>
    );
}
