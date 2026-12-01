import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function FestivalPoolVisualizer({
    category,
    drawing,
    matches = [],
    activeEvent,
    canManage = false,
}) {
    // 1. Group matches by pool
    const poolGroups = useMemo(() => {
        const groups = {};
        matches.forEach((match) => {
            const poolKey = match.pool || 'Pool A';
            if (!groups[poolKey]) {
                groups[poolKey] = [];
            }
            groups[poolKey].push(match);
        });

        // Sort matches in each pool by sequence
        Object.keys(groups).forEach((key) => {
            groups[key].sort((a, b) => (a.match_sequence || 0) - (b.match_sequence || 0));
        });

        return groups;
    }, [matches]);

    const poolNames = useMemo(() => {
        const names = Object.keys(poolGroups);
        return names.length > 0 ? names.sort() : ['Pool A'];
    }, [poolGroups]);

    const [activePool, setActivePool] = useState(() => poolNames[0] || 'Pool A');
    const [awardingModalOpen, setAwardingModalOpen] = useState(false);
    const [awardedPools, setAwardedPools] = useState({});

    // Current active pool matches
    const currentMatches = poolGroups[activePool] || [];

    // Check pool completion status
    const poolStatuses = useMemo(() => {
        const statuses = {};
        poolNames.forEach((name) => {
            const list = poolGroups[name] || [];
            if (list.length === 0) {
                statuses[name] = 'draft';
                return;
            }
            const allCompleted = list.every((m) => m.status === 'completed');
            const anyInProgress = list.some((m) => m.status === 'in_progress' || m.status === 'ready');
            if (allCompleted) {
                statuses[name] = awardedPools[name] ? 'awarded' : 'ready_to_award';
            } else if (anyInProgress) {
                statuses[name] = 'in_progress';
            } else {
                statuses[name] = 'pending';
            }
        });
        return statuses;
    }, [poolNames, poolGroups, awardedPools]);

    // Calculate podium standings for the active pool
    const podiumWinners = useMemo(() => {
        if (currentMatches.length === 0) return [];

        if (category?.type === 'embu') {
            // Rank by final_score / middle_score descending
            const ranked = [...currentMatches].map((match) => {
                const score = match.embu_score || match.score || {};
                const finalScore = Number(score.final_score ?? score.total_score ?? match.metadata?.score ?? 0);
                return {
                    matchId: match.id,
                    participantLabel: match.participant_label || 'Peserta',
                    contingent: match.metadata?.participant?.contingent_name || 'Kontingen',
                    score: finalScore,
                    isCompleted: match.status === 'completed',
                };
            }).sort((a, b) => b.score - a.score);

            const count = ranked.length;
            if (count === 4) {
                return [
                    { rank: 1, medal: 'gold', title: 'Juara I (Emas)', ...ranked[0] },
                    { rank: 2, medal: 'silver', title: 'Juara II (Perak)', ...ranked[1] },
                    { rank: 3, medal: 'bronze', title: 'Juara III Bersama (Perunggu)', ...ranked[2] },
                    { rank: 3, medal: 'bronze', title: 'Juara III Bersama (Perunggu)', ...ranked[3] },
                ];
            }
            if (count === 3) {
                return [
                    { rank: 1, medal: 'gold', title: 'Juara I (Emas)', ...ranked[0] },
                    { rank: 2, medal: 'silver', title: 'Juara II (Perak)', ...ranked[1] },
                    { rank: 3, medal: 'bronze', title: 'Juara III (Perunggu)', ...ranked[2] },
                ];
            }
            if (count === 2) {
                return [
                    { rank: 1, medal: 'gold', title: 'Juara I (Emas)', ...ranked[0] },
                    { rank: 2, medal: 'silver', title: 'Juara II (Perak)', ...ranked[1] },
                ];
            }
            if (count === 1) {
                return [
                    { rank: 1, medal: 'appreciation', title: 'Piagam Apresiasi', ...ranked[0] },
                ];
            }
            return ranked.map((r, i) => ({ rank: i + 1, medal: 'participant', title: `Peringkat ${i + 1}`, ...r }));
        }

        // Randori: Final match determines rank 1 and 2, semifinals determine rank 3
        const finalMatch = currentMatches.find((m) => m.phase === 'final');
        const semiMatches = currentMatches.filter((m) => m.phase === 'semifinal');

        const results = [];
        if (finalMatch && finalMatch.status === 'completed') {
            const winnerCorner = finalMatch.randori_score?.winner_corner || finalMatch.metadata?.winner_corner;
            const isRedWinner = winnerCorner === 'red';
            results.push({
                rank: 1,
                medal: 'gold',
                title: 'Juara I (Emas)',
                participantLabel: isRedWinner ? finalMatch.red_label : finalMatch.blue_label,
                contingent: 'Finalis Juara',
            });
            results.push({
                rank: 2,
                medal: 'silver',
                title: 'Juara II (Perak)',
                participantLabel: isRedWinner ? finalMatch.blue_label : finalMatch.red_label,
                contingent: 'Runner-up Final',
            });

            semiMatches.forEach((semi, idx) => {
                const semiWinner = semi.randori_score?.winner_corner;
                const semiLoser = semiWinner === 'red' ? semi.blue_label : semi.red_label;
                results.push({
                    rank: 3,
                    medal: 'bronze',
                    title: `Juara III Bersama (Perunggu)`,
                    participantLabel: semiLoser || `Peserta Semifinal ${idx + 1}`,
                    contingent: 'Semifinalis',
                });
            });
        }

        return results;
    }, [currentMatches, category]);

    const isPoolReadyToAward = poolStatuses[activePool] === 'ready_to_award';
    const isPoolAwarded = poolStatuses[activePool] === 'awarded' || awardedPools[activePool];

    const handleConfirmAward = () => {
        setAwardedPools((prev) => ({ ...prev, [activePool]: true }));
        setAwardingModalOpen(false);
    };

    return (
        <div className="space-y-6">
            {/* Header info badge */}
            <div className="rounded-2xl border border-[#e8e2d8] bg-white p-5 shadow-xs">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-900 border border-amber-500/20">
                                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                                Mode Festival (Pool-Based)
                            </span>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                                {poolNames.length} Pool Terdaftar
                            </span>
                            {category?.embu_composition_count && (
                                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 border border-blue-200">
                                    {category.embu_composition_count} Komposisi Teknik
                                </span>
                            )}
                            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                                Penyerahan Medali Langsung di Court
                            </span>
                        </div>
                        <h3 className="mt-2 text-lg font-bold text-[#17120f]">{category?.name}</h3>
                        <p className="text-xs text-[#746b63] mt-0.5">
                            Setiap pool mandiri memperebutkan 1 Emas, 1 Perak, dan Medali Perunggu Bersama. Pengalungan medali dilaksanakan langsung di meja lapangan pertandingan.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-slate-500 font-medium">Kapasitas:</span>
                        <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-mono font-bold text-amber-900 border border-amber-200">
                            Maks 4 Unit / Pool
                        </span>
                    </div>
                </div>

                {/* Pool Tab Navigation with Framer Motion */}
                <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-100 pb-3">
                    {poolNames.map((name) => {
                        const status = poolStatuses[name];
                        const count = poolGroups[name]?.length || 0;
                        const isActive = activePool === name;

                        return (
                            <button
                                key={name}
                                type="button"
                                onClick={() => setActivePool(name)}
                                className={`relative rounded-xl px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                                    isActive
                                        ? 'text-white'
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                            >
                                {isActive && (
                                    <motion.div
                                        layoutId="activeFestivalPoolTab"
                                        className="absolute inset-0 rounded-xl bg-[#17120f] shadow-md"
                                        transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                                    />
                                )}
                                <span className="relative z-10 flex items-center gap-2">
                                    <span>{name}</span>
                                    <span
                                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                                            isActive
                                                ? 'bg-white/20 text-white'
                                                : 'bg-slate-100 text-slate-600'
                                        }`}
                                    >
                                        {count} unit
                                    </span>
                                    <span
                                        className={`h-2 w-2 rounded-full ${
                                            status === 'awarded'
                                                ? 'bg-emerald-400'
                                                : status === 'ready_to_award'
                                                ? 'bg-amber-400 animate-ping'
                                                : status === 'in_progress'
                                                ? 'bg-blue-400'
                                                : 'bg-slate-300'
                                        }`}
                                        title={`Status: ${status}`}
                                    />
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Active Pool Display */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={activePool}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-6"
                >
                    {/* Direct Court Awarding & Podium Banner */}
                    {(isPoolReadyToAward || isPoolAwarded || podiumWinners.length > 0) && (
                        <div className="rounded-2xl border border-amber-300/60 bg-gradient-to-br from-amber-500/10 via-amber-50/50 to-white p-6 shadow-sm">
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <i className="fa-solid fa-trophy text-amber-700" aria-hidden="true" />
                                        <h4 className="text-base font-bold text-amber-950">
                                            Penyerahan Medali Langsung ({activePool})
                                        </h4>
                                    </div>
                                    <p className="text-xs text-amber-800 mt-1 max-w-xl">
                                        Sesuai regulasi Festival Piala KONI Surabaya 2026, hasil nilai pada pool ini telah sah. Wasit Meja Lapangan mengalungkan medali langsung kepada kenshi di court.
                                    </p>
                                </div>

                                <div className="flex items-center gap-3">
                                    {isPoolAwarded ? (
                                        <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-100 px-4 py-2 text-xs font-bold text-emerald-800 border border-emerald-300">
                                            <span>✓</span>
                                            Medali Telah Dikalungkan di Court
                                        </div>
                                    ) : (
                                        canManage && (
                                            <button
                                                type="button"
                                                onClick={() => setAwardingModalOpen(true)}
                                                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-5 py-2.5 text-xs font-bold shadow-md cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
                                            >
                                                <i className="fa-solid fa-medal" aria-hidden="true" />
                                                Konfirmasi Pengalungan Medali
                                            </button>
                                        )
                                    )}
                                </div>
                            </div>

                            {/* Podium Cards Grid */}
                            {podiumWinners.length > 0 && (
                                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                    {podiumWinners.map((winner, idx) => (
                                        <motion.div
                                            key={`${winner.participantLabel}-${idx}`}
                                            initial={{ scale: 0.94, opacity: 0 }}
                                            animate={{ scale: 1, opacity: 1 }}
                                            transition={{ delay: idx * 0.08, type: 'spring', stiffness: 300, damping: 25 }}
                                            className={`rounded-xl border p-4 shadow-xs relative overflow-hidden ${
                                                winner.medal === 'gold'
                                                    ? 'border-amber-300 bg-amber-50/80 text-amber-950'
                                                    : winner.medal === 'silver'
                                                    ? 'border-slate-300 bg-slate-50/80 text-slate-900'
                                                    : winner.medal === 'bronze'
                                                    ? 'border-amber-700/30 bg-amber-100/40 text-amber-950'
                                                    : 'border-slate-200 bg-white text-slate-800'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between">
                                                <i
                                                    className={`fa-solid fa-medal text-lg ${
                                                        winner.medal === 'gold'
                                                            ? 'text-amber-600'
                                                            : winner.medal === 'silver'
                                                                ? 'text-slate-500'
                                                                : 'text-amber-800'
                                                    }`}
                                                    aria-hidden="true"
                                                />
                                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-black/5 font-mono">
                                                    {winner.title}
                                                </span>
                                            </div>
                                            <h5 className="mt-3 text-sm font-bold truncate" title={winner.participantLabel}>
                                                {winner.participantLabel}
                                            </h5>
                                            <p className="text-xs text-slate-500 truncate mt-0.5">
                                                {winner.contingent}
                                            </p>
                                            {winner.score > 0 && (
                                                <div className="mt-3 pt-2 border-t border-black/5 flex items-center justify-between text-xs">
                                                    <span className="text-slate-500 text-[11px]">Skor Akhir:</span>
                                                    <span className="font-mono font-black tabular-nums">{winner.score.toFixed(2)}</span>
                                                </div>
                                            )}
                                        </motion.div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Matches Table / List */}
                    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
                        <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                Daftar Partai Pertandingan · {activePool} ({currentMatches.length} Partai)
                            </span>
                            <span className="text-xs text-slate-500">
                                Gelanggang: {currentMatches[0]?.court?.name || 'Menunggu Sesi'}
                            </span>
                        </div>

                        <div className="divide-y divide-slate-100">
                            {currentMatches.map((match) => (
                                <div
                                    key={match.id}
                                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                                >
                                    <div className="flex items-center gap-3">
                                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-700 shrink-0">
                                            #{match.match_sequence}
                                        </span>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-semibold text-slate-500">
                                                    {match.round_label}
                                                </span>
                                                <span
                                                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                                        match.status === 'completed'
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                            : match.status === 'in_progress'
                                                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                            : 'bg-slate-100 text-slate-600'
                                                    }`}
                                                >
                                                    {match.status === 'completed' ? 'Selesai' : match.status === 'in_progress' ? 'Sedang Tanding' : 'Menunggu'}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-sm font-bold text-[#17120f]">
                                                {match.participant_label || `${match.red_label || 'Merah'} vs ${match.blue_label || 'Putih'}`}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4 text-xs font-mono text-slate-600 shrink-0">
                                        {match.embu_score?.final_score && (
                                            <span className="rounded-lg bg-amber-50 px-3 py-1 font-bold text-amber-900 border border-amber-200">
                                                Nilai: {Number(match.embu_score.final_score).toFixed(2)}
                                            </span>
                                        )}
                                        {match.randori_score?.winner_corner && (
                                            <span className="rounded-lg bg-emerald-50 px-3 py-1 font-bold text-emerald-900 border border-emerald-200">
                                                Pemenang: Sudut {match.randori_score.winner_corner === 'red' ? 'Merah' : 'Putih'}
                                            </span>
                                        )}
                                        <span className="text-slate-400">
                                            {match.scheduled_start_at ? match.scheduled_start_at.substring(11, 16) : 'Belum Dijadwal'}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </motion.div>
            </AnimatePresence>

            {/* Direct Court Awarding Confirmation Modal */}
            <AnimatePresence>
                {awardingModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="rounded-2xl border border-slate-200 bg-white p-6 max-w-md w-full shadow-2xl space-y-4"
                        >
                            <div className="flex items-center gap-3 text-amber-600">
                                <span className="text-3xl">🏅</span>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">
                                        Pengalungan Medali Langsung ({activePool})
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Festival Piala KONI Kota Surabaya 2026
                                    </p>
                                </div>
                            </div>

                            <p className="text-xs text-slate-600 leading-relaxed">
                                Apakah Wasit Meja / Panitera Lapangan telah selesai mengalungkan medali kepada para juara di <strong>{activePool}</strong>? Aksi ini akan mencatat status penyerahan medali dan mengunci hasil akhir pool ini.
                            </p>

                            <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900 border border-amber-200 space-y-1">
                                <p className="font-bold">Distribusi Medali Pool:</p>
                                <p>• Juara I: 1 Medali Emas & Piagam</p>
                                <p>• Juara II: 1 Medali Perak & Piagam</p>
                                <p>• Juara III: Medali Perunggu Bersama & Piagam</p>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setAwardingModalOpen(false)}
                                    className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmAward}
                                    className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-5 py-2 text-xs font-bold shadow-md cursor-pointer"
                                >
                                    Ya, Selesaikan & Kunci Pengalungan
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
