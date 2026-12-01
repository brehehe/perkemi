import TableContainer from '@/Components/UI/DataDisplay/TableContainer';
import FestivalPoolVisualizer from '@/Components/Tournament/FestivalPoolVisualizer';
import RandoriBracketTree from '@/Pages/Admin/Panitera/Partials/RandoriBracketTree';
import { memo } from 'react';
import MatchCard from './DrawingMatchCard';

const groupBy = (items, keyFor) => Object.entries(items.reduce((groups, item) => {
    const key = keyFor(item);
    groups[key] = groups[key] || [];
    groups[key].push(item);
    return groups;
}, {}));

export function EmptyState({ icon, title, description }) {
    return (
        <div className="rounded-2xl border border-dashed border-[#d9c9ad] dark:border-slate-800 bg-[#fcfaf6] dark:bg-slate-900/60 px-6 py-12 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff1cc] dark:bg-amber-950/40 text-[#a47420] dark:text-amber-400">
                <i className={`fa-solid ${icon}`} />
            </span>
            <h3 className="mt-4 text-lg font-bold leading-snug text-slate-900 dark:text-white">{title}</h3>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
        </div>
    );
}

export function EmbuStandingsTable({ title, nodes }) {
    const orderedNodes = [...nodes].sort((left, right) => {
        const leftRank = Number(left.metadata?.rank || Number.MAX_SAFE_INTEGER);
        const rightRank = Number(right.metadata?.rank || Number.MAX_SAFE_INTEGER);
        return leftRank - rightRank || left.position - right.position;
    });

    return (
        <section className="overflow-hidden rounded-2xl border border-[#e8e1d8] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <div className="flex flex-col gap-2 border-b border-[#e8e1d8] dark:border-slate-800 bg-[#f8f5f0] dark:bg-slate-800/50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-white">{title}</h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Urutan sementara mengikuti nomor tampil sampai nilai dan peringkat disahkan.</p>
                </div>
                <span className="self-start rounded-full border border-[#e2d8ca] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:self-auto">
                    {nodes.length} peserta / tim
                </span>
            </div>

            <TableContainer ariaLabel="Tabel data">
                <table className="responsive-data-table whitespace-nowrap w-full min-w-[980px] border-collapse text-left text-sm">
                    <thead>
                        <tr className="border-b border-[#e8e1d8] dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                            <th className="w-20 px-4 py-3 text-center">Peringkat</th>
                            <th className="w-20 px-4 py-3 text-center">No. Tampil</th>
                            <th className="min-w-[250px] px-4 py-3">Tim / Kontingen</th>
                            <th className="min-w-[260px] px-4 py-3">Anggota</th>
                            <th className="w-32 px-4 py-3 text-center">Nilai</th>
                            <th className="min-w-[190px] px-4 py-3">Jadwal</th>
                            <th className="w-36 px-4 py-3">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eee8e0] dark:divide-slate-800">
                        {orderedNodes.map((match, index) => {
                            const rank = match.metadata?.rank;
                            const score = match.metadata?.total_score;
                            const members = match.metadata?.members || [];
                            const teamLabel = match.participant_label || 'Menunggu hasil pool';

                            return (
                                <tr key={match.id} className="transition-colors hover:bg-[#fcfaf6] dark:hover:bg-slate-800/40">
                                    <td className="px-4 py-3.5 text-center">
                                        <span className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-sm font-bold ${rank ? 'bg-[#17120f] text-[#f0c060]' : 'bg-[#f1ede7] dark:bg-slate-800 text-[#766d65] dark:text-slate-400'}`}>
                                            {rank || '—'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3.5 text-center font-mono text-sm font-bold text-slate-700 dark:text-slate-300">{match.position || index + 1}</td>
                                    <td className="px-4 py-3.5">
                                        <p className="font-bold leading-snug text-slate-900 dark:text-white">{teamLabel}</p>
                                        {match.metadata?.city && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{match.metadata.city}</p>}
                                    </td>
                                    <td className="px-4 py-3.5">
                                        {members.length > 0 ? (
                                            <ol className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
                                                {members.map((member, memberIndex) => <li key={`${match.id}-${member}`}><span className="mr-1.5 text-xs text-slate-400">{memberIndex + 1}.</span>{member}</li>)}
                                            </ol>
                                        ) : <span className="text-sm italic text-slate-400">Peserta ditentukan dari hasil pool</span>}
                                    </td>
                                    <td className="px-4 py-3.5 text-center">
                                        <span className={`text-base font-bold ${score !== undefined && score !== null ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                                            {score !== undefined && score !== null ? Number(score).toLocaleString('id-ID', { minimumFractionDigits: 2 }) : '—'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3.5">
                                        <p className="font-medium text-slate-700 dark:text-slate-300">{match.scheduled_start_formatted ? `${match.scheduled_start_formatted}–${match.scheduled_end_formatted}` : 'Belum terjadwal'}</p>
                                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{match.court || 'Lapangan belum ditentukan'}</p>
                                    </td>
                                    <td className="px-4 py-3.5">
                                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${match.status === 'finished' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : match.status === 'live' ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}>
                                            {match.status === 'finished' ? 'Selesai dinilai' : match.status === 'live' ? 'Sedang tampil' : 'Menunggu'}
                                        </span>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </TableContainer>
        </section>
    );
}

export function BracketRound({ round, nodes, position }) {
    const matchGridClasses = nodes.length === 1
        ? 'mx-auto max-w-xl'
        : 'grid gap-3 md:grid-cols-2 2xl:grid-cols-3';

    return (
        <section className="rounded-2xl border border-[#e8e1d8] dark:border-slate-800 bg-[#f8f5f0] dark:bg-slate-800/40 p-3.5 md:p-4">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#17120f] text-xs font-bold text-[#f0c060]">
                        {position}
                    </span>
                    <h4 className="text-sm font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">{round}</h4>
                </div>
                <span className="self-start rounded-full border border-[#e2d8ca] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 sm:self-auto">
                    {nodes.length} partai
                </span>
            </div>
            <div className={matchGridClasses}>
                {nodes.map((match) => <MatchCard key={match.id} match={match} />)}
            </div>
        </section>
    );
}

export function BracketSection({ title, description, icon, rounds, tone = 'neutral' }) {
    const headerClasses = {
        neutral: 'bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white',
        upper: 'bg-blue-50 dark:bg-blue-950/40 text-blue-950 dark:text-blue-200',
        lower: 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200',
        final: 'bg-[#17120f] dark:bg-slate-950 text-white',
    }[tone];
    const iconClasses = {
        neutral: 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300',
        upper: 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300',
        lower: 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300',
        final: 'bg-[#f0c060] text-[#17120f]',
    }[tone];
    const descriptionClasses = tone === 'final' ? 'text-white/65' : 'text-slate-500 dark:text-slate-400';

    return (
        <section className="overflow-hidden rounded-2xl border border-[#e8e1d8] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <div className={`flex items-start gap-3 border-b border-[#e8e1d8] dark:border-slate-800 px-4 py-4 md:px-5 ${headerClasses}`}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-black/5 shadow-xs ${iconClasses}`}>
                    <i className={`fa-solid ${icon}`} aria-hidden="true" />
                </span>
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wide md:text-base">{title}</h3>
                    <p className={`mt-1 text-xs leading-relaxed ${descriptionClasses}`}>{description}</p>
                </div>
            </div>
            <div className="space-y-3 p-3.5 md:space-y-4 md:p-5">
                {rounds.map(([round, nodes], index) => (
                    <div key={round}>
                        {index > 0 && (
                            <div className="flex items-center gap-3 px-2 pb-3 md:pb-4" aria-hidden="true">
                                <span className="h-px flex-1 bg-[#e8e1d8] dark:bg-slate-800" />
                                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#ded5ca] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#9a6b20] dark:text-amber-400">
                                    <i className="fa-solid fa-arrow-down" />
                                </span>
                                <span className="h-px flex-1 bg-[#e8e1d8] dark:bg-slate-800" />
                            </div>
                        )}
                        <BracketRound round={round} nodes={nodes} position={index + 1} />
                    </div>
                ))}
            </div>
        </section>
    );
}

const DrawingBracketView = memo(function DrawingBracketView({
    category,
    drawing,
    matches = [],
    activeEvent,
    canManageDrawing,
    isLocked,
}) {
    if (!drawing || drawing.status === 'not_generated' || drawing.status === 'draft') {
        return (
            <div className="rounded-2xl border border-dashed border-amber-300 dark:border-amber-900/60 bg-[#fffdfa] dark:bg-slate-900/40 p-8 text-center sm:p-12 shadow-xs">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shadow-xs">
                    <i className="fa-solid fa-diagram-project text-2xl" />
                </span>
                <h3 className="mt-3 text-xl font-bold leading-snug text-slate-900 dark:text-white">Bagan kategori ini belum dibuat</h3>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                    Nomor pertandingan <strong>{category?.name}</strong> memiliki <strong>{category?.participant_count} {category?.participant_label?.toLowerCase()}</strong> terdaftar dari <strong>{category?.contingent_count} kontingen</strong>.
                    Bagan pertandingan dan jadwal jam tanding belum dibuat untuk nomor ini.
                </p>

                {!category?.is_eligible ? (
                    <div className="mx-auto mt-6 max-w-md rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 p-4 text-left shadow-xs">
                        <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                            <i className="fa-solid fa-triangle-exclamation text-amber-600 mt-0.5 text-sm shrink-0" />
                            <div>
                                <p className="font-bold">Nomor Tidak Memenuhi Syarat Minimal</p>
                                <p className="mt-1 text-amber-800 dark:text-amber-300 leading-relaxed">{category?.reason || 'Jumlah peserta atau kontingen belum memenuhi kuota regulasi PB PERKEMI.'}</p>
                            </div>
                        </div>
                    </div>
                ) : null}
            </div>
        );
    }

    if (drawing.status === 'skipped') {
        return <EmptyState icon="fa-object-group" title="Kategori memerlukan merge" description={drawing.skip_reason} />;
    }

    const scheduleBanner = (
        <>
            {category?.has_unscheduled_matches && (
                <div className="mb-4 flex items-start gap-3 rounded-xl border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-950 dark:text-rose-200 shadow-xs">
                    <i className="fa-solid fa-triangle-exclamation text-rose-600 mt-0.5 text-base shrink-0" />
                    <div className="flex-1">
                        <p className="font-bold text-rose-950 dark:text-rose-100">
                            Jadwal Belum Lengkap: {category.unscheduled_matches_count} dari {category.total_matches_count} Partai Belum Memiliki Jam & Lapangan
                        </p>
                        <p className="mt-1 text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
                            Partai-partai tersebut belum mendapatkan jadwal otomatis karena kapasitas sesi rundown tidak mencukupi atau durasi per partai terlalu panjang.
                        </p>
                    </div>
                </div>
            )}
            {!category?.has_unscheduled_matches && (category?.total_matches_count > 0) && (
                <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-2 text-xs text-emerald-900 dark:text-emerald-200">
                    <span className="flex items-center gap-1.5 font-semibold">
                        <i className="fa-solid fa-circle-check text-emerald-600" />
                        Seluruh {category.total_matches_count} partai telah terjadwal lengkap di gelanggang dan sesi rundown
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-900/50 px-2 py-0.5 rounded-md">
                        100% Terjadwal
                    </span>
                </div>
            )}
        </>
    );

    const isFestival = (drawing.format || drawing.bracket_type || category?.format) === 'festival_pools'
        || activeEvent?.competition_mode === 'festival'
        || activeEvent?.is_festival;

    if (isFestival) {
        return (
            <div className="space-y-4">
                {scheduleBanner}
                <FestivalPoolVisualizer
                    category={category}
                    drawing={drawing}
                    matches={matches}
                    activeEvent={activeEvent}
                    canManage={canManageDrawing && !isLocked}
                />
            </div>
        );
    }

    if (category?.type === 'embu') {
        const groups = groupBy(matches, (match) => `${match.round_label}${match.pool ? ` · Pool ${match.pool}` : ''}`);
        return (
            <div className="space-y-4">
                {scheduleBanner}
                <div className="flex items-start gap-3 rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/20 px-4 py-3 text-blue-900 dark:text-blue-200">
                    <i className="fa-solid fa-ranking-star mt-0.5 text-blue-600" />
                    <div>
                        <p className="text-sm font-bold">Format klasemen Embu</p>
                        <p className="mt-1 text-xs leading-relaxed text-blue-800 dark:text-blue-300">
                            Nilai dan peringkat akan tampil pada tabel setelah penilaian disahkan. Jika memakai beberapa pool, peserta final berasal dari peringkat terbaik setiap pool.
                        </p>
                    </div>
                </div>
                {groups.map(([group, nodes]) => <EmbuStandingsTable key={group} title={group} nodes={nodes} />)}
            </div>
        );
    }

    const rounds = groupBy(matches, (match) => match.round_label);
    const isDoubleElim = (drawing.format || category?.format) === 'double_elimination';
    const isRoundRobin = (drawing.format || category?.format) === 'round_robin';

    return (
        <div className="space-y-6">
            {scheduleBanner}
            <RandoriBracketTree
                matches={matches}
                activeEvent={activeEvent}
                categoryName={category?.name}
                categoryFormat={drawing.format || category?.format}
                canManage={false}
            />

            <div className="border-t border-[#e8e1d8] dark:border-slate-800 pt-5">
                <div className="mb-3 flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <i className="fa-solid fa-list-check text-[#9a6b20] dark:text-amber-400" />
                        Rincian Kartu Partai per Babak
                    </h4>
                    <span className="text-xs text-slate-400">{matches.length} total partai</span>
                </div>

                {isRoundRobin ? (
                    <BracketSection
                        title="Jadwal Putaran Setengah Kompetisi"
                        description="Seluruh partai per putaran pertandingan antar-atlet nomor ini."
                        icon="fa-arrows-rotate"
                        rounds={rounds}
                        tone="upper"
                    />
                ) : isDoubleElim ? (
                    <div className="space-y-4">
                        <BracketSection
                            title="Bagan Pemenang (Upper Bracket)"
                            description="Pemenang setiap partai melanjutkan perjalanan pada bagan utama."
                            icon="fa-sitemap"
                            rounds={groupBy(
                                matches.filter((match) => match.round_label?.includes('Upper Bracket')),
                                (match) => match.round_label,
                            )}
                            tone="upper"
                        />
                        <BracketSection
                            title="Bagan Harapan (Lower Bracket)"
                            description="Atlet yang kalah pada bagan utama mendapat kesempatan berikutnya melalui bagan harapan."
                            icon="fa-arrow-rotate-left"
                            rounds={groupBy(
                                matches.filter((match) => match.round_label?.includes('Lower Bracket')),
                                (match) => match.round_label,
                            )}
                            tone="lower"
                        />
                        <BracketSection
                            title="Grand Final"
                            description="Pemenang upper bracket dan lower bracket bertemu pada pertandingan penentuan."
                            icon="fa-crown"
                            rounds={groupBy(
                                matches.filter((match) => match.round_label?.includes('Grand Final')),
                                (match) => match.round_label,
                            )}
                            tone="final"
                        />
                    </div>
                ) : (
                    <BracketSection
                        title="Bagan Eliminasi Tunggal"
                        description="Setiap babak ditampilkan berurutan dari atas ke bawah hingga pertandingan final."
                        icon="fa-diagram-project"
                        rounds={rounds}
                    />
                )}
            </div>
        </div>
    );
});

export default DrawingBracketView;
