import Skeleton from '@/Components/UI/Feedback/Skeleton';
import Badge from '@/Components/UI/Elements/Badge';
import Button from '@/Components/UI/Elements/Button';
import Combobox from '@/Components/UI/Forms/Combobox';
import AdminLayout from '@/Layouts/AdminLayout';
import FlashMessage from './Partials/FlashMessage';
import CourtMonitorLinks from './Partials/CourtMonitorLinks';
import PaniteraHeader from './Partials/PaniteraHeader';
import usePaniteraVisit from './Partials/usePaniteraVisit';
import RandoriBracketTree from './Partials/RandoriBracketTree';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useMemo, useRef, useState } from 'react';

function getStatusBadge(match) {
    if (match.is_bye) return <Badge variant="gold">BYE</Badge>;
    if (match.score?.is_locked) return <Badge variant="gray">Hasil terkunci</Badge>;
    if (match.score) return <Badge variant="green">Selesai</Badge>;
    if (match.status === 'in_progress') return <Badge variant="purple">Berlangsung</Badge>;
    if (match.is_ready) return <Badge variant="blue">Siap</Badge>;
    return <Badge variant="gray">Menunggu</Badge>;
}

const isPlaceholder = (label) => {
    if (!label) return true;
    const trimmed = label.trim();
    const upper = trimmed.toUpperCase();
    if (upper === 'BYE' || upper === '-' || upper === '—') return true;
    const lower = trimmed.toLowerCase();
    return lower.startsWith('pemenang') || lower.startsWith('kalah') || lower.startsWith('menunggu') || lower.startsWith('sudut');
};

export default function RandoriResult({
    activeEvent,
    courts = [],
    categories = [],
    selectedCategory,
    categoryDetails,
    matches = [],
    championship = null,
    canManage: canManageEvent = false,
    canViewCategoryResults = false,
}) {
    const { flash = {}, errors = {} } = usePage().props;
    const { visit: visitCategory, pending: categoryPending, failed: categoryFailed } = usePaniteraVisit();
    const [viewMode, setViewMode] = useState('bracket');
    const lastRequestedCategory = useRef(null);
    const [generating, setGenerating] = useState(false);

    const category = categoryDetails || categories.find((item) => item.id === selectedCategory);
    const canOpenMatch = canManageEvent && canViewCategoryResults;
    const canManage = canOpenMatch && !category?.is_locked;
    const byeCount = matches.filter((match) => match.is_bye).length;
    const completedCount = matches.filter((match) => !match.is_bye && match.score).length;

    const handleGenerateChampions = () => {
        if (!selectedCategory || !canManage || !championship?.generation_ready || generating || categoryPending) return;
        setGenerating(true);
        router.post(`/admin/panitera/scoring/champions/${selectedCategory}/generate`, {
            event_id: activeEvent.id,
        }, {
            preserveScroll: true,
            onFinish: () => setGenerating(false),
        });
    };

    // Group matches by round for bracket view
    const matchesByRound = useMemo(() => {
        return matches.reduce((groups, match) => {
            const key = match.round_label || 'Penyisihan';
            if (!groups[key]) groups[key] = [];
            groups[key].push(match);
            return groups;
        }, {});
    }, [matches]);

    const changeCategory = (value) => {
        if (!value || generating || (value === selectedCategory && !categoryFailed)) return;
        lastRequestedCategory.current = value;
        visitCategory('/admin/panitera/scoring/randori-result', {
            event_id: activeEvent.id,
            category: value,
        }, { only: ['selectedCategory', 'categoryDetails', 'canViewCategoryResults', 'matches', 'championship'] });
    };

    return (
        <AdminLayout title="Hasil & Bagan Randori">
            <Head title="Bagan Pertandingan Randori | Smart Perkemi" />
            <div className="space-y-5">
                <PaniteraHeader compact title="Hasil & Bagan Randori" activeEvent={activeEvent} />
                <FlashMessage flash={flash} errors={errors} />

                <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-900">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                        <div className="flex-1 max-w-xl">
                            <Combobox
                                label="Nomor Pertandingan Randori"
                                value={selectedCategory || ''}
                                onChange={changeCategory}
                                clearable={false}
                                disabled={categoryPending || generating}
                                options={categories.map((item) => ({
                                    value: item.id,
                                    label: item.name,
                                    sublabel: `${item.format?.replaceAll('_', ' ').toUpperCase() || 'BAGAN'} · ${item.drawing_status || 'draft'}`,
                                }))}
                                placeholder="Pilih nomor pertandingan Randori"
                            />
                        </div>

                        {/* View Switcher: Bagan (Bracket) vs Daftar (List) */}
                        <div className="flex flex-wrap items-center gap-2">
                            <div role="group" aria-label="Tampilan hasil Randori" className="inline-flex max-w-full flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
                                <button
                                    type="button"
                                    aria-pressed={viewMode === 'bracket'}
                                    onClick={() => setViewMode('bracket')}
                                    className={`inline-flex items-center gap-1.5 min-h-11 rounded-lg px-3 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${
                                        viewMode === 'bracket'
                                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                                            : 'text-slate-700 dark:text-slate-200'
                                    }`}
                                >
                                    <i className="fa-solid fa-sitemap text-xs" />
                                    <span>Bagan Turnamen</span>
                                </button>
                                <button
                                    type="button"
                                    aria-pressed={viewMode === 'list'}
                                    onClick={() => setViewMode('list')}
                                    className={`inline-flex items-center gap-1.5 min-h-11 rounded-lg px-3 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${
                                        viewMode === 'list'
                                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                                            : 'text-slate-700 dark:text-slate-200'
                                    }`}
                                >
                                    <i className="fa-solid fa-list-ul text-xs" />
                                    <span>Daftar Babak</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {!categoryPending && category && canViewCategoryResults && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-700">
                            <div className="flex flex-wrap items-center gap-2">
                                {category.is_locked && <Badge variant="gray">Nomor terkunci</Badge>}
                                <Badge variant="blue">{category.format?.replaceAll('_', ' ').toUpperCase() || 'ELIMINASI'}</Badge>
                                <Badge variant="gold">
                                    {completedCount}/{matches.length - byeCount} Selesai
                                </Badge>
                                <span className="text-slate-600 dark:text-slate-300">
                                    Total {matches.length} Slot ({byeCount} Lolos BYE)
                                </span>
                            </div>
                        </div>
                    )}
                </section>

                {categoryFailed && (
                    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 p-3 text-sm text-rose-700 dark:border-rose-800 dark:text-rose-300">
                        <p>Hasil nomor belum dapat dimuat.</p>
                        <Button variant="outline" onClick={() => changeCategory(lastRequestedCategory.current)}>Coba Lagi</Button>
                    </div>
                )}
                {categoryPending ? (
                    <div role="status" aria-busy="true" aria-label="Memuat hasil pertandingan" className="space-y-3">
                        <Skeleton className="h-5 w-36 motion-reduce:animate-none" />
                        <div className={viewMode === 'bracket' ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3' : 'grid gap-3'}>
                            {[0, 1, 2].map((slot) => <Skeleton key={slot} className="h-28 motion-reduce:animate-none" />)}
                        </div>
                    </div>
                ) : (
                    <>
                {selectedCategory && championship?.is_confirmed && championship?.current_champions?.length > 0 && (
                    <section className="rounded-2xl border border-amber-300/80 bg-amber-50 p-4 sm:p-5 space-y-3 dark:border-amber-800 dark:bg-amber-950/30">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-amber-200/70 pb-3">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-black shadow-xs">
                                    <i className="fa-solid fa-trophy" />
                                </span>
                                <div>
                                    <h3 className="flex flex-wrap items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                                        Juara Resmi Telah Ditetapkan
                                        <Badge variant="green" size="xs">Resmi</Badge>
                                    </h3>
                                    <p className="text-xs text-slate-600 dark:text-slate-300">
                                        Hasil medali dan juara telah tercatat secara sah untuk nomor {category?.name}.
                                    </p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Link
                                    href={`/admin/panitera/scoring/champions?category=${selectedCategory}&event_id=${encodeURIComponent(activeEvent.id)}`}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-50 transition shadow-2xs"
                                >
                                    <i className="fa-solid fa-medal text-amber-600" /> Kelola di Menu Juara
                                </Link>
                                {canManage && championship?.generation_ready && (
                                    <Button
                                        size="xs"
                                        variant="outline"
                                        onClick={handleGenerateChampions}
                                        disabled={generating}
                                        className="border-amber-300 text-amber-900 hover:bg-amber-100"
                                        iconLeft={<i className="fa-solid fa-arrows-rotate" />}
                                    >
                                        {generating ? 'Memproses...' : 'Tetapkan Ulang Juara'}
                                    </Button>
                                )}
                            </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {championship.current_champions.map((champ) => {
                                const isGold = Number(champ.rank) === 1;
                                const isSilver = Number(champ.rank) === 2;

                                return (
                                    <div
                                        key={champ.id || champ.rank}
                                        className={`rounded-xl border p-3.5 shadow-2xs transition-all ${
                                            isGold
                                                ? 'border-amber-300 bg-amber-50/70'
                                                : isSilver
                                                ? 'border-slate-300 bg-slate-50/70'
                                                : 'border-orange-200 bg-orange-50/50'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-1 mb-1.5">
                                            <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-black uppercase ${
                                                isGold
                                                    ? 'bg-amber-500 text-slate-950'
                                                    : isSilver
                                                    ? 'bg-slate-300 text-slate-800'
                                                    : 'bg-amber-700 text-white'
                                            }`}>
                                                <i className="fa-solid fa-medal text-[10px]" />
                                                {champ.rank_label || `Juara ${champ.rank}`}
                                            </span>
                                            <span className="text-xs font-black text-slate-400">#{champ.rank}</span>
                                        </div>
                                        <p className="font-bold text-slate-900 text-sm leading-snug">{champ.label}</p>
                                        <p className="mt-1 text-xs text-slate-600 flex items-center gap-1">
                                            <i className="fa-solid fa-shield-halved text-[10px] text-slate-400" />
                                            {champ.contingent_name || '—'}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Banner Siap Generate Juara jika belum dikonfirmasi */}
                {selectedCategory && !championship?.is_confirmed && championship?.generation_ready && (
                    <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 space-y-3 dark:border-amber-800 dark:bg-amber-950/30">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex items-start sm:items-center gap-3">
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 font-black text-lg shadow-sm">
                                    <i className="fa-solid fa-crown" />
                                </span>
                                <div>
                                    <h3 className="font-black text-slate-900 text-base sm:text-lg flex items-center gap-2">
                                        Seluruh Pertandingan Selesai — Siap Tetapkan Juara!
                                    </h3>
                                    <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                                        {championship.generation_message || 'Seluruh partai telah tuntas. Klik tombol di samping untuk otomatis menetapkan susunan juara.'}
                                    </p>
                                </div>
                            </div>
                            {canManage && (
                                <Button
                                    variant="gold"
                                    size="md"
                                    onClick={handleGenerateChampions}
                                    disabled={generating}
                                    className="shrink-0 shadow-sm font-black"
                                    iconLeft={<i className="fa-solid fa-crown" />}
                                >
                                    {generating ? 'Memproses…' : 'Tetapkan Juara'}
                                </Button>
                            )}
                        </div>

                        {/* Preview Calon Juara */}
                        {championship.candidates?.length > 0 && (
                            <div className="mt-2 pt-3 border-t border-amber-300/60">
                                <p className="text-[11px] font-bold text-amber-900 uppercase tracking-wider mb-2">
                                    Kandidat Juara Berdasarkan Bagan:
                                </p>
                                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                    {championship.candidates.map((cand) => (
                                        <div key={cand.rank} className="rounded-xl border border-amber-200/80 bg-white/90 p-2.5 text-xs shadow-2xs">
                                            <div className="flex items-center justify-between font-bold text-amber-900">
                                                <span>{cand.rank === 1 ? '🥇 Juara 1 (Emas)' : cand.rank === 2 ? '🥈 Juara 2 (Perak)' : cand.rank === 3 ? '🥉 Juara 3 (Perunggu)' : '🥉 Juara 3 Bersama'}</span>
                                            </div>
                                            <p className="mt-1 font-semibold text-slate-900 truncate">{cand.label}</p>
                                            {cand.contingent_name && (
                                                <p className="text-[11px] text-slate-500 truncate">{cand.contingent_name}</p>
                                            )}
                                            {cand.basis && (
                                                <p className="mt-0.5 text-[10px] text-amber-700 italic">{cand.basis}</p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>
                )}

                {canViewCategoryResults && !championship?.is_confirmed && !championship?.generation_ready && championship?.generation_message && (
                    <p className="text-sm text-slate-600 dark:text-slate-300">{championship.generation_message}</p>
                )}

                {/* Main Content Area */}
                {selectedCategory && matches.length > 0 ? (
                    viewMode === 'bracket' ? (
                        /* VISUAL TOURNAMENT BRACKET (BAGAN POHON GUGUR: Upper on Top, Lower on Bottom, Grand Final right, Podium right) */
                        <RandoriBracketTree
                            matches={matches}
                            activeEvent={activeEvent}
                            categoryName={category?.name}
                            categoryFormat={category?.format}
                            canManage={canOpenMatch}
                        />
                    ) : (
                        /* ══════════════════════════════════════════════════════════
                           2. ALTERNATIVE LIST VIEW (DAFTAR PER BABAK)
                           ══════════════════════════════════════════════════════════ */
                        <div className="space-y-4">
                            {Object.entries(matchesByRound).map(([round, roundMatches]) => (
                                <section key={round} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                                    <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800 p-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                                                Babak Pertandingan
                                            </p>
                                            <h2 className="mt-0.5 font-bold text-base text-slate-950 dark:text-slate-100">{round}</h2>
                                        </div>
                                        <Badge variant="gray" className="w-fit">{roundMatches.length} partai</Badge>
                                    </div>
                                    <div className="divide-y divide-slate-200 dark:divide-slate-700">
                                        {roundMatches.map((match) => (
                                            <article key={match.id} className="p-4">
                                                <div className="grid gap-4 lg:grid-cols-[120px_1fr_auto] lg:items-center">
                                                    <div>
                                                        <p className="text-xs font-bold text-amber-800 dark:text-amber-300">Partai #{match.sequence}</p>
                                                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                                                            {match.scheduled_at || 'Jadwal menyusul'}
                                                            <br />
                                                            {match.court || 'Court —'}
                                                        </p>
                                                    </div>
                                                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch overflow-hidden rounded-xl border border-[#e5ded4]">
                                                        <div className={`min-w-0 p-2.5 sm:p-3 ${match.score?.winner_corner === 'aka' ? 'bg-rose-100/70 font-bold dark:bg-rose-900/60' : 'bg-rose-50/40 dark:bg-rose-950/50'}`}>
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <span className="rounded px-1.5 py-0.5 text-[9px] font-black bg-rose-600 text-white">AKA</span>
                                                                <span className="text-[10px] text-rose-700 dark:text-rose-200 font-bold uppercase">Sudut Merah</span>
                                                                {match.score?.winner_corner === 'aka' && <Badge variant="green" size="sm">Menang</Badge>}
                                                            </div>
                                                            <p className="mt-1 break-words text-xs sm:text-sm font-semibold">{match.aka_label || '—'}</p>
                                                            {match.aka_contingent && !isPlaceholder(match.aka_label) && (
                                                                <p className="mt-0.5 text-[11px] font-medium text-rose-800/80 dark:text-rose-200 leading-tight">{match.aka_contingent}</p>
                                                            )}
                                                            {match.score && <p className="mt-2 text-xl font-bold tabular-nums text-rose-900 dark:text-rose-200">{match.score.aka_total}</p>}
                                                        </div>
                                                        <div className="flex items-center border-x border-[#e5ded4] px-2 text-[10px] font-black text-[#9b9188] sm:px-3 sm:text-xs bg-[#faf8f5]">
                                                            VS
                                                        </div>
                                                        <div className={`min-w-0 p-2.5 text-right sm:p-3 ${match.score?.winner_corner === 'shiro' ? 'bg-slate-200/70 font-bold dark:bg-slate-700' : 'bg-slate-50 dark:bg-slate-800'}`}>
                                                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                                                                <span className="text-[10px] text-slate-600 dark:text-slate-300 font-bold uppercase">Sudut Putih</span>
                                                                {match.score?.winner_corner === 'shiro' && <Badge variant="green" size="sm">Menang</Badge>}
                                                                <span className="rounded px-1.5 py-0.5 text-[9px] font-black bg-slate-700 text-white">SHIRO</span>
                                                            </div>
                                                            <p className="mt-1 break-words text-xs sm:text-sm font-semibold">{match.shiro_label || '—'}</p>
                                                            {match.shiro_contingent && !isPlaceholder(match.shiro_label) && (
                                                                <p className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-tight">{match.shiro_contingent}</p>
                                                            )}
                                                            {match.score && <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{match.score.shiro_total}</p>}
                                                        </div>
                                                    </div>
                                                    <div className="flex w-full flex-col items-stretch gap-2 lg:min-w-36 lg:w-auto">
                                                        {getStatusBadge(match)}
                                                        {canOpenMatch && match.is_ready && !match.is_bye && (
                                                            <Link
                                                                href={`/admin/panitera/scoring/matches/${match.id}?event_id=${encodeURIComponent(activeEvent.id)}`}
                                                                className={`inline-flex min-h-10 w-full items-center justify-center rounded-lg border px-3 text-xs font-bold transition-colors ${
                                                                    match.score
                                                                        ? 'border-[#d8c9ae] bg-white text-[#5b5148] hover:bg-[#fbfaf8]'
                                                                        : 'border-[#c0392b] bg-[#c0392b] text-white hover:bg-[#a82718]'
                                                                }`}
                                                            >
                                                                {match.score?.is_locked || category?.is_locked ? 'Lihat Partai' : match.score ? 'Buka Hasil' : 'Buka Partai'}
                                                            </Link>
                                                        )}
                                                    </div>
                                                </div>
                                            </article>
                                        ))}
                                    </div>
                                </section>
                            ))}
                        </div>
                    )
                ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 dark:border-slate-700 dark:bg-slate-900 text-center text-sm text-slate-600 dark:text-slate-300 sm:p-12">
                        <i className="fa-solid fa-diagram-project text-3xl text-amber-500/70 mb-3 block" />
                        <h2 className="font-semibold text-slate-950 dark:text-slate-100">
                            {selectedCategory && !canViewCategoryResults ? 'Akses rekap terbatas' : 'Belum ada bagan Randori'}
                        </h2>
                        <p className="mx-auto mt-1 max-w-md text-sm">
                            {selectedCategory && !canViewCategoryResults
                                ? 'Rekap nomor ini memerlukan akses ke seluruh court yang menangani nomor tersebut.'
                                : 'Pilih nomor Randori yang sudah memiliki bagan dan partai.'}
                        </p>
                    </div>
                )}
                    </>
                )}
                {courts.length > 0 && (
                    <details className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                        <summary className="cursor-pointer rounded-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-4">Monitor court</summary>
                        <div className="mt-3"><CourtMonitorLinks activeEvent={activeEvent} courts={courts} /></div>
                    </details>
                )}
            </div>
        </AdminLayout>
    );
}
