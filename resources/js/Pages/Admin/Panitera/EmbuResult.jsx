import Skeleton from '@/Components/UI/Feedback/Skeleton';
import Badge from '@/Components/UI/Elements/Badge';
import Button from '@/Components/UI/Elements/Button';
import Combobox from '@/Components/UI/Forms/Combobox';
import Input from '@/Components/UI/Forms/Input';
import Modal from '@/Components/UI/Overlays/Modal';
import TableContainer from '@/Components/UI/DataDisplay/TableContainer';
import AdminLayout from '@/Layouts/AdminLayout';
import FlashMessage from './Partials/FlashMessage';
import CourtMonitorLinks from './Partials/CourtMonitorLinks';
import PaniteraHeader from './Partials/PaniteraHeader';
import usePaniteraVisit from './Partials/usePaniteraVisit';
import EmbuTiebreakPanel from '@/Components/Tiebreak/EmbuTiebreakPanel';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';

const recapProps = [
    'canViewCategoryResults', 'isCategoryLocked', 'preliminaryRankings', 'finalRankings', 'boundaryTies', 'activeTies', 'quotaPerPool',
    'hasTopFourTie', 'champions', 'generationReady', 'generationMessage', 'generationCandidates',
];

const formatScore = (value) => value === null || value === undefined ? '—' : Number(value).toFixed(2);

function JudgeScores({ score }) {
    if (!score) return <span className="text-[#9b9188]">Belum dinilai</span>;
    const usesTrimmedScore = score.judge_scores.length === 5;
    const minIndex = usesTrimmedScore ? score.judge_scores.indexOf(Math.min(...score.judge_scores)) : -1;
    const maxIndex = usesTrimmedScore ? score.judge_scores.lastIndexOf(Math.max(...score.judge_scores)) : -1;

    return (
        <div className="flex flex-wrap gap-1.5">
            {[0, 1, 2, 3, 4].map((index) => {
                const value = score.judge_scores?.[index];
                const judgeNumber = score.judge_numbers?.[index] || index + 1;
                const hasScore = value !== undefined && value !== null && value !== '';
                const isTrimmed = usesTrimmedScore && (index === minIndex || index === maxIndex);

                return (
                    <span
                        key={index}
                        className={`rounded-md border px-2 py-1 font-mono text-[11px] ${
                            !hasScore
                                ? 'border-dashed border-slate-200 bg-slate-50 text-slate-400'
                                : isTrimmed
                                ? 'border-rose-200 bg-rose-50 text-rose-500 line-through'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold'
                        }`}
                        title={hasScore ? `Juri ${judgeNumber}: ${formatScore(value)}` : `Juri ${judgeNumber}: Belum diisi`}
                    >
                        W{judgeNumber}: {hasScore ? formatScore(value) : '—'}
                    </span>
                );
            })}
        </div>
    );
}

function RankingTable({ rows, quota = null, onScore, canInputScore = false, canOverrideScore = false, final = false }) {
    return (
        <TableContainer ariaLabel={final ? 'Klasemen final Embu' : 'Klasemen penyisihan Embu'}>
            <table className="responsive-data-table responsive-data-table--cards min-w-full text-left text-xs">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-200">
                    <tr>
                        <th scope="col" className="px-3.5 py-3">Peringkat</th>
                        <th scope="col" className="px-3.5 py-3">Peserta / Kontingen</th>
                        <th scope="col" className="px-3.5 py-3">Nilai Wasit</th>
                        <th scope="col" className="px-3.5 py-3">{final ? 'P1: Akumulasi' : 'P1: Nilai Akhir'}</th>
                        <th scope="col" className="px-3.5 py-3">P2: Teknik 3 Wasit</th>
                        <th scope="col" className="px-3.5 py-3">P3: W1 Total</th>
                        <th scope="col" className="px-3.5 py-3">P4: W1 Teknik</th>
                        <th scope="col" className="px-3.5 py-3">Status</th>
                        {canInputScore && <th scope="col" className="px-3.5 py-3 text-right">Aksi</th>}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {rows.map((row, index) => {
                        const qualified = quota && quota !== 999 && index < quota && row.score?.status === 'verified';
                        const middleJudges = row.middle_judge_numbers?.length ? `W${row.middle_judge_numbers.join(', W')}` : '3 Wasit';
                        const p2Technique = final ? (row.final_middle_technique_sum ?? row.middle_technique_sum) : (row.param2_technique ?? row.middle_technique_sum);
                        const p3ChiefTotal = final ? (row.final_chief_judge_total ?? row.chief_judge_total) : (row.param3_chief_total ?? row.chief_judge_total);
                        const p4ChiefTechnique = final ? (row.final_chief_judge_technique ?? row.chief_judge_technique) : (row.param4_chief_technique ?? row.chief_judge_technique);

                        return (
                            <tr key={row.match_id} className={qualified ? 'bg-emerald-50/40 dark:bg-emerald-950/20' : ''}>
                                <td data-label="Peringkat" className="whitespace-nowrap px-3.5 py-3">
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-base font-black tabular-nums text-slate-950 dark:text-slate-100">#{index + 1}</span>
                                        {final && row.total_score != null && index === 0 && <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">🥇</span>}
                                        {final && row.total_score != null && index === 1 && <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">🥈</span>}
                                        {final && row.total_score != null && (index === 2 || index === 3) && <span className="text-[11px] font-bold text-orange-700 dark:text-orange-300">🥉</span>}
                                    </div>
                                </td>
                                <td data-label="Peserta / Kontingen" className="min-w-56 px-3.5 py-3">
                                    <p className="font-bold text-slate-950 dark:text-slate-100">{row.participant_label}</p>
                                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">{row.metadata?.members?.join(', ') || row.metadata?.contingent_name || 'Data peserta'}</p>
                                    <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{row.court || 'Court belum diplot'} · {row.scheduled_at || 'Jadwal belum ditentukan'}</p>
                                </td>
                                <td data-label="Nilai Wasit" className="min-w-64 px-3.5 py-3">
                                    <JudgeScores score={row.score} />
                                    {row.score && Number(row.score.total_penalty ?? row.score.time_penalty ?? 0) > 0 && (
                                        <span className="mt-1 inline-block text-[10px] font-semibold text-rose-700 tabular-nums dark:text-rose-300">
                                            Denda -{formatScore(row.score.total_penalty ?? row.score.time_penalty)}
                                        </span>
                                    )}
                                </td>
                                <td data-label={final ? 'P1: Akumulasi' : 'P1: Nilai Akhir'} className="whitespace-nowrap px-3.5 py-3">
                                    {final ? (
                                        <div>
                                            <p className="font-mono text-base font-black text-amber-700 tabular-nums dark:text-amber-300">{formatScore(row.total_score)}</p>
                                            <p className="text-[10px] text-slate-600 tabular-nums dark:text-slate-400">P:{formatScore(row.preliminary_score)} + F:{formatScore(row.final_round_score)}</p>
                                        </div>
                                    ) : (
                                        <span className="font-mono text-base font-black text-amber-700 tabular-nums dark:text-amber-300">{formatScore(row.score?.final_score)}</span>
                                    )}
                                </td>
                                <td data-label="P2: Teknik 3 Wasit" className="whitespace-nowrap px-3.5 py-3">
                                    <span className="font-mono text-xs font-bold text-slate-800 tabular-nums dark:text-slate-200">{formatScore(p2Technique)}</span>
                                    <span className="block text-[9px] text-slate-500 dark:text-slate-400">{middleJudges}</span>
                                </td>
                                <td data-label="P3: W1 Total" className="whitespace-nowrap px-3.5 py-3 font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
                                    {formatScore(p3ChiefTotal)}
                                </td>
                                <td data-label="P4: W1 Teknik" className="whitespace-nowrap px-3.5 py-3 font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
                                    {formatScore(p4ChiefTechnique)}
                                </td>
                                <td data-label="Status" className="whitespace-nowrap px-3.5 py-3">
                                    {qualified && <Badge variant="green" size="sm">Tiket Final</Badge>}
                                    {row.manual_tiebreak_winner && (
                                        <Badge variant="gold" size="sm" className="ml-1">
                                            P5: Wasit/Arbitrase
                                        </Badge>
                                    )}
                                    {!qualified && !row.manual_tiebreak_winner && (
                                        <span className="text-xs text-slate-600 dark:text-slate-300">{row.score ? 'Selesai' : 'Menunggu'}</span>
                                    )}
                                </td>
                                {canInputScore && (
                                    <td data-label="Aksi" className="whitespace-nowrap px-3.5 py-3 text-right">
                                        {row.score ? (
                                            canOverrideScore && (
                                                <Button
                                                    size="xs"
                                                    variant="outline"
                                                    onClick={() => onScore(row)}
                                                    className="border-amber-300 bg-amber-50/50 text-amber-800 hover:bg-amber-100 hover:border-amber-400"
                                                    iconLeft={<i className="fa-solid fa-pen-to-square text-amber-600" />}
                                                >
                                                    Ubah Nilai
                                                </Button>
                                            )
                                        ) : (
                                            <Button
                                                size="xs"
                                                variant="primary"
                                                onClick={() => onScore(row)}
                                                iconLeft={<i className="fa-solid fa-plus" />}
                                            >
                                                Input Nilai
                                            </Button>
                                        )}
                                    </td>
                                )}
                            </tr>
                        );
                    })}
                    {rows.length === 0 && <tr><td colSpan={canInputScore ? 9 : 8} className="px-4 py-10 text-center text-[#7a746e]">Belum ada peserta pada babak ini.</td></tr>}
                </tbody>
            </table>
        </TableContainer>
    );
}

export default function EmbuResult({
    activeEvent,
    courts = [],
    categories = [],
    selectedCategory,
    focusMatchId = null,
    canViewCategoryResults = false,
    isCategoryLocked = false,
    preliminaryRankings = {},
    finalRankings = [],
    boundaryTies = [],
    activeTies = [],
    quotaPerPool,
    hasTopFourTie = false,
    champions = [],
    generationReady = false,
    generationMessage = '',
    generationCandidates = [],
    canManage: canManageEvent = false,
    canInputScore: canInputEventScore = false,
    canOverrideScore: canOverrideEventScore = false,
}) {
    const { flash = {}, errors = {} } = usePage().props;
    const { visit: visitCategory, pending: categoryPending, failed: categoryFailed } = usePaniteraVisit();
    const [selectedMatch, setSelectedMatch] = useState(null);
    const lastRequestedCategory = useRef(null);
    const preliminaryTies = useMemo(() => {
        return (activeTies || []).filter((t) => t.phase === 'preliminary');
    }, [activeTies]);
    const finalTies = useMemo(() => {
        return (activeTies || []).filter((t) => t.phase === 'final');
    }, [activeTies]);
    const focusHandled = useRef(null);
    const category = categories.find((item) => item.id === selectedCategory);
    const canManage = canManageEvent && canViewCategoryResults && !isCategoryLocked;
    const canInputScore = canInputEventScore && canViewCategoryResults && !isCategoryLocked;
    const canOverrideScore = canOverrideEventScore && canViewCategoryResults && !isCategoryLocked;
    const form = useForm({ event_id: activeEvent.id, judge_scores: ['', '', '', '', ''], duration_seconds: '', penalty_override: '', tiebreak_round: 0, notes: '', return_to_match: Boolean(focusMatchId) });

    const changeCategory = (value) => {
        if (!value || (value === selectedCategory && !categoryFailed)) return;
        lastRequestedCategory.current = value;
        visitCategory('/admin/panitera/scoring/embu-result', {
            event_id: activeEvent.id,
            category: value,
        }, { only: ['selectedCategory', 'focusMatchId', ...recapProps] });
    };
    const openScore = (row) => {
        if (!canInputScore || (row.score && !canOverrideScore)) return;

        setSelectedMatch(row);
        form.clearErrors();
        const existingScores = row.score?.judge_scores?.map(String) || [];
        const paddedScores = [0, 1, 2, 3, 4].map((i) => existingScores[i] ?? '');

        form.setData({
            event_id: activeEvent.id,
            judge_scores: paddedScores,
            duration_seconds: row.score?.duration_seconds ?? '',
            penalty_override: '',
            tiebreak_round: row.score?.tiebreak_round ?? 0,
            notes: '',
            return_to_match: Boolean(focusMatchId),
        });
    };
    const submitScore = (event) => {
        if (event && typeof event.preventDefault === 'function') {
            event.preventDefault();
        }
        if (!canInputScore || !selectedMatch || form.processing) return;
        form.post(`/admin/panitera/scoring/embu-result/${selectedMatch.match_id}`, {
            preserveScroll: true,
            onSuccess: () => setSelectedMatch(null),
        });
    };

    useEffect(() => {
        if (!canInputScore || !focusMatchId || focusHandled.current === focusMatchId) return;

        const focusedMatch = [...Object.values(preliminaryRankings).flat(), ...finalRankings]
            .find((row) => row.match_id === focusMatchId);

        if (focusedMatch) {
            focusHandled.current = focusMatchId;
            openScore(focusedMatch);
        }
    }, [canInputScore, finalRankings, focusMatchId, preliminaryRankings]);
    const advanceFinalists = () => router.post(`/admin/panitera/scoring/embu-result/${selectedCategory}/advance-finalists`, { event_id: activeEvent.id }, { preserveScroll: true });
    const confirmChampions = () => router.post(`/admin/panitera/scoring/embu-result/${selectedCategory}/confirm-champions`, { event_id: activeEvent.id }, { preserveScroll: true });
    const resolveManualTiebreak = (winnerMatchId, tiedMatchId) => {
        router.post(`/admin/panitera/scoring/embu-result/${winnerMatchId}/manual-tiebreak`, {
            event_id: activeEvent.id,
            tied_match_id: tiedMatchId,
        }, { preserveScroll: true });
    };

    // Sinkronisasi Real-Time (Reverb / Echo) untuk tie-break Embu
    useEffect(() => {
        if (!window.Echo || !activeEvent?.id || !canViewCategoryResults || categoryPending || selectedMatch) return undefined;

        const channelName = `event.${activeEvent.id}`;
        const eventChannel = window.Echo.private(channelName);
        const handleTiebreakUpdate = (event) => {
            if (event.event_id !== activeEvent.id || event.category_id !== selectedCategory) return;
            router.reload({
                only: recapProps,
                preserveScroll: true,
                preserveState: true,
            });
        };

        eventChannel.listen('.embu.tiebreak.updated', handleTiebreakUpdate);

        return () => {
            eventChannel.stopListening('.embu.tiebreak.updated', handleTiebreakUpdate);
        };
    }, [activeEvent?.id, canViewCategoryResults, selectedCategory, categoryPending, selectedMatch]);

    // Polling fallback jika ada kasus tie-break aktif
    useEffect(() => {
        if (!activeTies?.length || selectedMatch || categoryPending) return undefined;

        const interval = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                router.reload({
                    only: recapProps,
                    preserveScroll: true,
                    preserveState: true,
                });
            }
        }, 5000);

        return () => window.clearInterval(interval);
    }, [activeTies?.length, selectedMatch, categoryPending]);

    return (
        <AdminLayout title="Rekap Hasil Embu">
            <Head title="Rekap Hasil Embu | Smart Perkemi" />
            <div className="space-y-5">
                <PaniteraHeader compact title="Rekap Hasil Embu" activeEvent={activeEvent} />
                <FlashMessage flash={flash} errors={errors} />

                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                    <Combobox label="Nomor pertandingan Embu" value={selectedCategory || ''} onChange={changeCategory} clearable={false} disabled={categoryPending} options={categories.map((item) => ({ value: item.id, label: item.name, sublabel: `${item.participant_count} peserta${item.is_locked ? ' · Terkunci' : ''}` }))} placeholder="Pilih nomor pertandingan" />
                </section>

                {categoryFailed && (
                    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 p-3 text-sm text-rose-700 dark:border-rose-800 dark:text-rose-300">
                        <p>Hasil nomor belum dapat dimuat.</p>
                        <Button variant="outline" onClick={() => changeCategory(lastRequestedCategory.current)}>Coba Lagi</Button>
                    </div>
                )}
                {isCategoryLocked && canViewCategoryResults && !categoryPending && <Badge variant="gray">Nomor terkunci</Badge>}
                {categoryPending ? (
                    <div role="status" aria-busy="true" aria-label="Memuat hasil pertandingan" className="space-y-3">
                        {['Penyisihan', 'Final'].map((round) => (
                            <div key={round} className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                                <Skeleton className="h-5 w-44 motion-reduce:animate-none" />
                                {[0, 1, 2].map((row) => (
                                    <div key={row} className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3 border-t border-slate-200 py-2 dark:border-slate-700">
                                        <Skeleton className="h-8 motion-reduce:animate-none" />
                                        <Skeleton className="h-8 motion-reduce:animate-none" />
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                ) : (
                    <>
                {canViewCategoryResults && champions.length > 0 && (
                    <section className="rounded-2xl border border-amber-300/80 bg-amber-50/70 p-4 sm:p-5 shadow-xs space-y-3 dark:border-amber-800 dark:bg-amber-950/30">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-amber-200/70 pb-3 dark:border-amber-800/70">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-black shadow-xs">
                                    <i className="fa-solid fa-trophy" aria-hidden="true" />
                                </span>
                                <div>
                                    <h3 className="font-bold text-slate-900 text-sm sm:text-base dark:text-slate-100">
                                        Juara Resmi Telah Ditetapkan
                                    </h3>
                                    <p className="text-xs text-slate-600 dark:text-slate-300">
                                        Hasil medali dan juara telah tercatat secara sah untuk nomor {category?.name}.
                                    </p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Link
                                    href={`/admin/panitera/scoring/champions?category=${selectedCategory}&event_id=${encodeURIComponent(activeEvent.id)}`}
                                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-50 transition shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800"
                                >
                                    <i className="fa-solid fa-medal text-amber-600" aria-hidden="true" /> Kelola di Menu Juara
                                </Link>
                                {canManage && (
                                    <Button
                                        size="xs"
                                        variant="outline"
                                        onClick={confirmChampions}
                                        disabled={!generationReady || hasTopFourTie}
                                        className="border-amber-300 text-amber-900 hover:bg-amber-100"
                                        iconLeft={<i className="fa-solid fa-arrows-rotate" />}
                                    >
                                        Tetapkan Ulang Juara
                                    </Button>
                                )}
                            </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                            {champions.map((champion) => {
                                const isGold = Number(champion.rank) === 1;
                                const isSilver = Number(champion.rank) === 2;

                                return (
                                    <div
                                        key={champion.id || champion.rank}
                                        className={`rounded-xl border p-3.5 shadow-2xs transition-all ${
                                            isGold
                                                ? 'border-amber-300 bg-amber-50/70'
                                                : isSilver
                                                ? 'border-slate-300 bg-slate-50/70'
                                                : 'border-orange-200 bg-orange-50/50'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-1 mb-1">
                                            <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-black uppercase ${
                                                isGold
                                                    ? 'bg-amber-500 text-slate-950'
                                                    : isSilver
                                                    ? 'bg-slate-300 text-slate-800'
                                                    : 'bg-amber-700 text-white'
                                            }`}>
                                                <i className="fa-solid fa-medal text-[10px]" />
                                                {champion.rank_label || `Juara ${champion.rank}`}
                                            </span>
                                            <span className="text-xs font-black text-slate-400">#{champion.rank}</span>
                                        </div>
                                        <p className="font-bold text-slate-900 text-sm leading-snug">{champion.label || champion.contingent_name}</p>
                                        {champion.label && champion.contingent_name && champion.label !== champion.contingent_name && (
                                            <p className="mt-1 text-xs text-slate-600 flex items-center gap-1">
                                                <i className="fa-solid fa-shield-halved text-[10px] text-slate-400" />
                                                {champion.contingent_name}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Banner Siap Generate & Konfirmasi Juara jika belum dikonfirmasi */}
                {canViewCategoryResults && champions.length === 0 && generationReady && !hasTopFourTie && (
                    <section className="rounded-2xl border border-amber-400 bg-amber-50/70 p-4 sm:p-5 shadow-sm space-y-3 dark:border-amber-700 dark:bg-amber-950/30">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex items-start sm:items-center gap-3">
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 font-black text-lg shadow-sm">
                                    <i className="fa-solid fa-crown" aria-hidden="true" />
                                </span>
                                <div>
                                    <h3 className="font-black text-slate-900 text-base sm:text-lg dark:text-slate-100">
                                        Hasil siap disahkan
                                    </h3>
                                    <p className="text-xs text-slate-700 mt-0.5 dark:text-slate-300">
                                        {generationMessage || 'Seluruh nilai penyisihan dan final telah lengkap. Klik tombol di samping untuk menetapkan juara resmi.'}
                                    </p>
                                </div>
                            </div>
                            {canManage && (
                                <Button
                                    variant="gold"
                                    size="md"
                                    onClick={confirmChampions}
                                    className="shrink-0 shadow-sm font-black"
                                    iconLeft={<i className="fa-solid fa-crown" aria-hidden="true" />}
                                >
                                    Tetapkan Juara
                                </Button>
                            )}
                        </div>

                        {/* Preview Calon Juara */}
                        {generationCandidates?.length > 0 && (
                            <div className="mt-2 pt-3 border-t border-amber-300/60 dark:border-amber-800/60">
                                <p className="text-[11px] font-bold text-amber-900 uppercase tracking-wider mb-2 dark:text-amber-300">
                                    Kandidat Juara Berdasarkan Akumulasi Nilai:
                                </p>
                                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                    {generationCandidates.map((cand) => (
                                        <div key={cand.rank} className="rounded-xl border border-amber-200/80 bg-white/90 p-2.5 text-xs shadow-2xs dark:border-amber-800 dark:bg-slate-900">
                                            <div className="flex items-center justify-between font-bold text-amber-900 dark:text-amber-300">
                                                <span>{cand.rank === 1 ? '🥇 Juara 1 (Emas)' : cand.rank === 2 ? '🥈 Juara 2 (Perak)' : cand.rank === 3 ? '🥉 Juara 3 (Perunggu)' : '🥉 Juara 3 Bersama'}</span>
                                            </div>
                                            <p className="mt-1 font-semibold text-slate-900 truncate dark:text-slate-100">{cand.label}</p>
                                            {cand.contingent_name && (
                                                <p className="text-[11px] text-slate-500 truncate dark:text-slate-400">{cand.contingent_name}</p>
                                            )}
                                            {cand.basis && (
                                                <p className="mt-0.5 text-[10px] text-amber-700 italic dark:text-amber-300">{cand.basis}</p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>
                )}

                {canViewCategoryResults ? (
                    <>
                        {boundaryTies.length > 0 && (
                            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
                                <div>
                                    <p className="font-bold flex items-center gap-2">
                                        <i className="fa-solid fa-triangle-exclamation text-rose-600 dark:text-rose-400" aria-hidden="true" />
                                        Tie-Break Batas Kuota (Skenario E: Seri Mutlak)
                                    </p>
                                    <p className="mt-1 text-xs">
                                        Seluruh kriteria Skenario A–D identik pada batas kuota{' '}
                                        {boundaryTies.map((tie) => `Pool ${tie.pool} peringkat ${tie.rank}/${tie.next_rank}`).join(', ')}.
                                        Gunakan tombol keputusan manual Panitera di bawah ini atau input nilai tanding ulang.
                                    </p>
                                </div>
                                {canManage && (
                                    <div className="mt-3 space-y-2 border-t border-rose-200/80 pt-3 dark:border-rose-800/80">
                                        <p className="text-xs font-bold text-rose-950 dark:text-rose-100">Panel Keputusan Manual Panitera (Skenario E):</p>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            {boundaryTies.map((tie, idx) => (
                                                <div key={idx} className="flex flex-col gap-2 rounded-lg border border-rose-200 bg-white p-3 shadow-xs dark:border-rose-800 dark:bg-slate-900">
                                                    <p className="text-xs font-semibold text-rose-800 dark:text-rose-300">Pool {tie.pool} · Batas Kuota #{tie.rank}</p>
                                                    <div className="flex flex-wrap gap-2">
                                                        <Button
                                                            size="xs"
                                                            variant="primary"
                                                            onClick={() => resolveManualTiebreak(tie.match_id_a, tie.match_id_b)}
                                                            iconLeft={<i className="fa-solid fa-check" />}
                                                        >
                                                            Pilih {tie.label_a}
                                                        </Button>
                                                        <Button
                                                            size="xs"
                                                            variant="outline"
                                                            onClick={() => resolveManualTiebreak(tie.match_id_b, tie.match_id_a)}
                                                            iconLeft={<i className="fa-solid fa-check" />}
                                                        >
                                                            Pilih {tie.label_b}
                                                        </Button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {canManage && preliminaryTies.length > 0 && (
                            <EmbuTiebreakPanel
                                ties={preliminaryTies}
                                isArbitration={false}
                            />
                        )}

                        {Object.entries(preliminaryRankings).map(([pool, rows]) => (
                            <section key={pool} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                                <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
                                    <div>
                                        <h2 className="font-bold text-slate-950 dark:text-slate-100">Klasemen Penyisihan · Pool {pool}</h2>
                                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">Peringkat mengikuti nilai akhir, parameter teknik dan Wasit Utama, serta keputusan manual jika diperlukan.</p>
                                    </div>
                                    <span className="w-fit text-xs font-semibold text-blue-800 dark:text-blue-300">{quotaPerPool === 999 ? 'Final langsung' : `${quotaPerPool} lolos`}</span>
                                </div>
                                <RankingTable rows={rows} quota={quotaPerPool} onScore={openScore} canInputScore={canInputScore} canOverrideScore={canOverrideScore} />
                            </section>
                        ))}

                        {canManage && activeEvent.competition_mode !== 'festival' && category?.format !== 'embu_direct_final' && (
                            <div className="flex justify-end"><Button className="w-full sm:w-auto" onClick={advanceFinalists} disabled={boundaryTies.length > 0} iconLeft={<i className="fa-solid fa-arrow-right" />}>Generate Finalis dari Klasemen</Button></div>
                        )}

                        {canManage && finalTies.length > 0 && (
                            <EmbuTiebreakPanel
                                ties={finalTies}
                                isArbitration={false}
                            />
                        )}

                        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
                                <div>
                                    <h2 className="font-bold text-slate-950 dark:text-slate-100">Klasemen Babak Final</h2>
                                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">Nilai akumulasi menjumlahkan nilai penyisihan dan final.</p>
                                </div>
                                {hasTopFourTie && <Badge variant="red">Ada seri 4 besar</Badge>}
                            </div>
                            <RankingTable rows={finalRankings} final onScore={openScore} canInputScore={canInputScore} canOverrideScore={canOverrideScore} />
                        </section>

                        {champions.length === 0 && !generationReady && generationMessage && (
                            <p className="text-sm text-slate-600 dark:text-slate-300">{generationMessage}</p>
                        )}
                    </>
                ) : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600 sm:p-12 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">{selectedCategory ? 'Rekap nomor ini memerlukan akses ke seluruh court yang menangani nomor tersebut.' : 'Pilih nomor Embu yang sudah memiliki drawing.'}</div>}
                    </>
                )}

                {courts.length > 0 && (
                    <details className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                        <summary className="cursor-pointer rounded-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-4">Monitor court</summary>
                        <div className="mt-3"><CourtMonitorLinks activeEvent={activeEvent} courts={courts} /></div>
                    </details>
                )}
            </div>

            <Modal
                isOpen={Boolean(selectedMatch)}
                onClose={() => !form.processing && setSelectedMatch(null)}
                title={selectedMatch?.score ? 'Ubah / Koreksi Nilai Embu' : 'Input Nilai Embu'}
                subtitle={selectedMatch ? `${selectedMatch.participant_label} · ${selectedMatch.court || 'Court belum diplot'}` : null}
                size="2xl"
                footer={
                    <>
                        <Button
                            variant="outline"
                            onClick={() => setSelectedMatch(null)}
                            disabled={form.processing}
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            form="embu-score-form"
                            loading={form.processing}
                            iconLeft={<i className="fa-solid fa-check" />}
                        >
                            Verifikasi & Simpan
                        </Button>
                    </>
                }
            >
                <form id="embu-score-form" onSubmit={submitScore} className="space-y-5">
                    {Object.keys(form.errors).length > 0 && (
                        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                            <p className="font-bold mb-1 flex items-center gap-1.5">
                                <i className="fa-solid fa-circle-exclamation" aria-hidden="true" /> Terjadi kesalahan pengisian nilai:
                            </p>
                            <ul className="list-inside list-disc space-y-0.5">
                                {Object.values(form.errors).map((err, idx) => (
                                    <li key={idx}>{err}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <span className="font-bold text-slate-950 dark:text-slate-100">{selectedMatch?.participant_label}</span>
                                <span className="ml-2 text-slate-600 dark:text-slate-300">({selectedMatch?.metadata?.contingent_name || 'Kontingen'})</span>
                            </div>
                            <Badge variant={selectedMatch?.phase === 'final' ? 'gold' : 'blue'}>
                                {selectedMatch?.phase === 'final' ? 'Babak Final' : `Penyisihan · Pool ${selectedMatch?.pool || 'A'}`}
                            </Badge>
                        </div>
                    </div>
                    <div>
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-slate-950 dark:text-slate-100">
                                Nilai Juri (W1 – W5) <span className="text-rose-600 dark:text-rose-400">*</span>
                            </p>
                            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">Minimal 1 juri terisi</span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                            Tersedia 5 slot juri (W1 – W5). Anda dapat mengisi 1 hingga 5 juri sesuai wasit yang bertugas pada partai ini. Slot yang kosong otomatis diabaikan.
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                            {form.data.judge_scores.map((value, index) => (
                                <Input
                                    key={index}
                                    label={`Juri ${index + 1}`}
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    required={false}
                                    value={value}
                                    placeholder="0 - 100"
                                    error={form.errors[`judge_scores.${index}`]}
                                    onChange={(event) => {
                                        const scores = [...form.data.judge_scores];
                                        scores[index] = event.target.value;
                                        form.setData('judge_scores', scores);
                                    }}
                                />
                            ))}
                        </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <Input
                            label="Durasi (detik)"
                            type="number"
                            min="0"
                            max="600"
                            value={form.data.duration_seconds}
                            error={form.errors.duration_seconds}
                            placeholder="Contoh: 120"
                            onChange={(event) => form.setData('duration_seconds', event.target.value)}
                            hint="Denda otomatis mengikuti nomor Embu."
                        />
                        <Input
                            label="Override denda"
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={form.data.penalty_override}
                            error={form.errors.penalty_override}
                            placeholder="Kosongkan jika otomatis"
                            onChange={(event) => form.setData('penalty_override', event.target.value)}
                            hint="Kosongkan agar dihitung otomatis."
                        />
                        <Input
                            label="Putaran tie-break"
                            type="number"
                            min="0"
                            max="20"
                            value={form.data.tiebreak_round}
                            error={form.errors.tiebreak_round}
                            onChange={(event) => form.setData('tiebreak_round', event.target.value)}
                            hint="0 untuk normal, 1+ untuk tanding ulang."
                        />
                    </div>
                    <Input
                        label="Catatan Panitera"
                        value={form.data.notes}
                        error={form.errors.notes}
                        placeholder="Catatan tambahan (opsional)"
                        onChange={(event) => form.setData('notes', event.target.value)}
                    />
                </form>
            </Modal>
        </AdminLayout>
    );
}
