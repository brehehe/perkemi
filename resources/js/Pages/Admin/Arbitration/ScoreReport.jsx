import Pagination from '@/Components/UI/Navigation/Pagination';
import Tabs from '@/Components/UI/Navigation/Tabs';
import Modal from '@/Components/UI/Overlays/Modal';
import Badge from '@/Components/UI/Elements/Badge';
import ActionMenuDropdown from '@/Components/UI/Elements/ActionMenuDropdown';
import { Button, Input } from '@/Components/UI';
import AdminLayout from '@/Layouts/AdminLayout';
import EmbuTiebreakPanel from '@/Components/Tiebreak/EmbuTiebreakPanel';
import { Head, Link, router } from '@inertiajs/react';
import { useState, useEffect } from 'react';

const scoreLabels = {
    mujoken: 'Mujoken Kachi',
    ippon: 'Ippon',
    waza_ari: 'Waza-ari',
    yusei: 'Yusei Kachi',
    batsu_5: 'Batsu -5',
    batsu_10: 'Batsu -10',
};

const formatScore = (value) => Number(value || 0).toFixed(Number(value || 0) % 1 === 0 ? 0 : 2);

function SummaryCard({ icon, label, value, helper, tone = 'slate' }) {
    const tones = {
        slate: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
        emerald: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400',
        amber: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400',
        blue: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400',
    };

    return (
        <article className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs sm:p-5">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>
                <i className={`fa-solid ${icon}`} aria-hidden="true" />
            </span>
            <p className="mt-4 text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p>
            <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">{value}</p>
            <p className="mt-1 text-xs text-slate-400">{helper}</p>
        </article>
    );
}

function DetailButton({ score, onDetail }) {
    return <div className="flex flex-col gap-2 border-t border-[#eee8e0] pt-4 sm:flex-row sm:justify-end"><Button type="button" variant="outline" size="sm" onClick={() => onDetail(score)} iconLeft={<i className="fa-solid fa-eye" aria-hidden="true" />}>Lihat Detail</Button><a href={score.print_url} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-[#17120f] px-3 text-xs font-bold text-white hover:bg-[#2d2722]"><i className="fa-solid fa-print" aria-hidden="true" />Cetak / PDF</a></div>;
}

function EmbuPenaltySummary({ score }) {
    if (!Number(score.violation_penalty || 0)) return null;

    return <section className="rounded-xl border border-rose-200 bg-rose-50 p-4"><p className="text-[10px] font-black uppercase tracking-wide text-rose-700">Denda pelanggaran · -{formatScore(score.violation_penalty)}</p><ul className="mt-2 space-y-1 text-xs font-semibold text-rose-900">{score.penalty_summaries?.map((penalty) => <li key={penalty.key}>No. {penalty.number} · {penalty.label}{penalty.quantity > 1 ? ` × ${penalty.quantity}` : ''} (-{penalty.points})</li>)}</ul></section>;
}

function EmbuScoreCard({ score, onDetail }) {
    const athletes = score.participant_details?.athletes?.map((athlete) => athlete.name).join(' · ');

    return <article className="overflow-hidden rounded-2xl border border-[#e5ded4] bg-white shadow-sm"><div className="border-b border-[#eee8e0] bg-[#fbfaf8] p-4 sm:p-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase text-blue-700">Embu</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${score.status === 'submitted' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{score.status_label}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${score.is_signed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{score.is_signed ? 'TTD tercatat' : 'Belum TTD'}</span>{Number(score.violation_penalty || 0) > 0 && <span className="rounded-full bg-rose-100 px-2.5 py-1 text-[10px] font-bold uppercase text-rose-700">Denda -{formatScore(score.violation_penalty)}</span>}</div><h2 className="mt-3 text-lg font-bold leading-snug text-[#17120f]">{score.category_name || 'Nomor Embu'}</h2><p className="mt-1 text-sm font-semibold text-[#8a631c]">{score.participant_details?.contingent_name || score.participant || 'Peserta belum dicatat'}</p><p className="mt-1 text-xs text-[#756d65]">{athletes || 'Nama atlet belum tersedia'}</p></div><div className="shrink-0 rounded-xl border border-[#eadfcd] bg-white px-4 py-3 text-left sm:text-right"><p className="text-[10px] font-bold uppercase tracking-wider text-[#9b8e81]">Total Nilai</p><p className="mt-1 font-mono text-3xl font-black text-[#b92f24]">{formatScore(score.total_score)}</p></div></div></div><div className="space-y-4 p-4 sm:p-5"><div className="grid grid-cols-3 gap-2 sm:gap-3"><div className="rounded-xl bg-[#f7f4ef] p-3 text-center"><p className="text-[9px] font-bold uppercase text-[#91877e]">Teknik</p><p className="mt-1 font-mono text-xl font-black">{formatScore(score.technique_subtotal)}</p></div><div className="rounded-xl bg-[#f7f4ef] p-3 text-center"><p className="text-[9px] font-bold uppercase text-[#91877e]">Ekspresi</p><p className="mt-1 font-mono text-xl font-black">{formatScore(score.expression_subtotal)}</p></div><div className="rounded-xl bg-[#fff6df] p-3 text-center"><p className="text-[9px] font-bold uppercase text-[#9d711e]">Aspek</p><p className="mt-1 font-mono text-xl font-black text-[#9d711e]">{score.completed_items}/10</p></div></div><EmbuPenaltySummary score={score} /><div className="grid gap-3 rounded-xl border border-[#eee7de] bg-[#fcfbf9] p-3 text-xs text-[#625a53] sm:grid-cols-2 lg:grid-cols-4"><span><i className="fa-solid fa-user-shield mr-1.5 text-[#b92f24]" aria-hidden="true" /><strong>{score.referee_name}</strong><small className="mt-0.5 block pl-5 text-[#958c83]">Juri {score.judge_number} · {score.role_label}</small></span><span><i className="fa-solid fa-location-dot mr-1.5 text-[#b92f24]" aria-hidden="true" />{score.court || '-'}</span><span><i className="fa-solid fa-list-ol mr-1.5 text-[#b92f24]" aria-hidden="true" />Partai #{score.sequence || '-'} · {score.round_label || '-'}</span><span><i className="fa-solid fa-clock mr-1.5 text-[#b92f24]" aria-hidden="true" />{score.submitted_at || score.updated_at}</span></div><DetailButton score={score} onDetail={onDetail} /></div></article>;
}

function RandoriScoreCard({ score, onDetail }) {
    return <article className="overflow-hidden rounded-2xl border border-[#e5ded4] bg-white shadow-sm"><div className="border-b border-[#eee8e0] bg-[#fbfaf8] p-4 sm:p-5"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-bold uppercase text-rose-700">Randori</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${score.status === 'draft' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{score.status_label}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${score.is_signed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{score.signed_count}/6 TTD</span></div><h2 className="mt-3 text-lg font-bold text-[#17120f]">{score.category_name || 'Nomor Randori'}</h2><p className="mt-1 text-xs text-[#756d65]">Partai #{score.sequence || '-'} · {score.round_label || '-'} · {score.court || 'Court belum dicatat'}</p></div><div className="space-y-4 p-4 sm:p-5"><div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr]"><div className={`rounded-xl border p-4 ${score.winner_corner === 'aka' ? 'border-emerald-300 bg-emerald-50' : 'border-rose-100 bg-rose-50'}`}><p className="text-[10px] font-black uppercase text-rose-700">AKA · Merah</p><p className="mt-1 font-bold text-[#17120f]">{score.aka_label}</p><p className="mt-3 font-mono text-3xl font-black text-rose-700">{score.aka_total}</p></div><div className="flex items-center justify-center px-2 text-xs font-black text-[#9b938b]">VS</div><div className={`rounded-xl border p-4 text-left sm:text-right ${score.winner_corner === 'shiro' ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}><p className="text-[10px] font-black uppercase text-slate-600">SHIRO · Putih</p><p className="mt-1 font-bold text-[#17120f]">{score.shiro_label}</p><p className="mt-3 font-mono text-3xl font-black text-slate-700">{score.shiro_total}</p></div></div><div className="rounded-xl border border-[#eee7de] bg-[#fcfbf9] px-4 py-3 text-xs"><span className="font-bold text-emerald-700"><i className="fa-solid fa-trophy mr-2" aria-hidden="true" />Pemenang: {score.winner_label}</span>{score.verified_at && <span className="mt-1 block text-[#746d66]">Disahkan {score.verified_at}{score.verified_by ? ` oleh ${score.verified_by}` : ''}</span>}</div><DetailButton score={score} onDetail={onDetail} /></div></article>;
}

function ScoreDetail({ score }) {
    if (!score) return null;

    if (score.type === 'randori') {
        return <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs font-black text-rose-700">AKA · {score.aka_label}</p>{Object.entries(scoreLabels).map(([key, label]) => <div key={key} className="mt-2 flex justify-between text-xs"><span>{label}</span><strong>{score.aka_breakdown?.[key] || 0}</strong></div>)}<p className="mt-3 border-t border-rose-200 pt-3 text-right text-xl font-black">{score.aka_total}</p></div><div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-black text-slate-700">SHIRO · {score.shiro_label}</p>{Object.entries(scoreLabels).map(([key, label]) => <div key={key} className="mt-2 flex justify-between text-xs"><span>{label}</span><strong>{score.shiro_breakdown?.[key] || 0}</strong></div>)}<p className="mt-3 border-t border-slate-200 pt-3 text-right text-xl font-black">{score.shiro_total}</p></div></div><section><h3 className="text-xs font-black uppercase tracking-wide text-[#8a631c]">Pengesahan 6 Pihak</h3><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{score.signatures.map((item) => <div key={item.key} className="rounded-xl border border-[#e5ded4] bg-[#fbfaf8] p-3 text-center"><p className="text-xs font-bold">{item.label}</p>{item.signature ? <img src={item.signature} alt={`Tanda tangan ${item.label}`} className="mt-2 h-24 w-full object-contain" /> : <div className="mt-2 flex h-24 items-center justify-center text-xs text-[#9a9188]">Belum TTD</div>}<p className="mt-2 text-xs text-[#6f675f]">{item.name || 'Nama tidak dicatat'}</p></div>)}</div></section></div>;
    }

    return <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-[#e5ded4] bg-[#fbfaf8] p-4"><p className="text-[10px] font-black uppercase text-[#8a631c]">Atlet</p><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{score.participant_details?.athletes?.length ? score.participant_details.athletes.map((athlete) => <li key={athlete.id || athlete.name}>{athlete.name}</li>) : <li>Belum tercatat</li>}</ol></div><div className="rounded-xl border border-[#e5ded4] bg-[#fbfaf8] p-4"><p className="text-[10px] font-black uppercase text-[#8a631c]">Teknik Terdaftar</p><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{score.participant_details?.techniques?.length ? score.participant_details.techniques.map((technique) => <li key={technique.id}>{technique.name}</li>) : <li>Belum tercatat</li>}</ol></div></div><div className="grid gap-2 sm:grid-cols-2">{Object.entries(score.aspect_labels || {}).map(([key, label], index) => <div key={key} className="flex items-center justify-between gap-3 rounded-xl border border-[#eee7de] px-3 py-2"><span className="text-xs"><strong className="mr-2 text-[#8a631c]">{index + 1}.</strong>{label}</span><strong className="font-mono text-lg">{score.aspect_scores?.[key] ?? '-'}</strong></div>)}</div><EmbuPenaltySummary score={score} /><div className="rounded-xl border border-[#e5ded4] bg-[#fbfaf8] p-4 text-center"><p className="text-xs font-bold">Tanda Tangan · {score.referee_name}</p>{score.signature ? <img src={score.signature} alt={`Tanda tangan ${score.referee_name}`} className="mx-auto mt-2 h-28 max-w-full object-contain" /> : <p className="mt-4 text-xs text-[#8d857e]">Belum ada tanda tangan.</p>}</div></div>;
}

export default function ScoreReport({ activeEvent, events = [], filters = {}, summary = {}, scores = {}, embuTies = [], courtFilter = null }) {
    const [search, setSearch] = useState(filters.search || '');
    const [detail, setDetail] = useState(null);
    const [filtering, setFiltering] = useState(false);
    const [filterError, setFilterError] = useState('');
    const activeStatus = filters.status || 'all';
    const activeType = filters.type || 'embu';
    const history = scores.data || [];
    const exportHref = `/admin/arbitrase/scoring/export?event_id=${encodeURIComponent(activeEvent?.id || '')}&type=${activeType}`;
    useEffect(() => setSearch(filters.search || ''), [activeEvent?.id, filters.search]);

    const visitFilters = (next = {}) => {
        if (filtering) return;
        const fail = () => { setFilterError('Laporan nilai belum dapat dimuat. Coba lagi.'); return false; };
        router.get('/admin/arbitrase/scoring', {
            event_id: activeEvent?.id,
            search: filters.search || undefined,
            status: activeStatus,
            type: activeType,
            court_id: courtFilter?.id,
            ...next,
        }, {
            only: ['scores', 'filters', 'summary', 'courtFilter'],
            preserveScroll: true,
            preserveState: true,
            replace: true,
            showProgress: false,
            onStart: () => { setFilterError(''); setFiltering(true); },
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
            onFinish: () => setFiltering(false),
        });
    };
    const statusTabs = [{ key: 'all', label: 'Semua Nilai', count: summary.total ?? 0 }, { key: 'submitted', label: activeType === 'embu' ? 'Sudah Dikirim' : 'Sudah Disahkan', count: summary.submitted ?? 0 }, { key: 'draft', label: 'Draft', count: summary.drafts ?? 0 }];

    useEffect(() => {
        if (!window.Echo || !activeEvent?.id) return undefined;

        const channelName = `event.${activeEvent.id}`;
        const eventChannel = window.Echo.private(channelName);
        const handleTiebreakUpdate = (event) => {
            if (event.event_id !== activeEvent.id) return;
            router.reload({
                only: ['embuTies', 'scores', 'summary'],
                preserveScroll: true,
                preserveState: false,
            });
        };

        eventChannel.listen('.embu.tiebreak.updated', handleTiebreakUpdate);

        return () => {
            eventChannel.stopListening('.embu.tiebreak.updated', handleTiebreakUpdate);
        };
    }, [activeEvent?.id]);

    return (
        <AdminLayout title="Laporan Hasil Penilaian">
            <Head title="Laporan Hasil Penilaian | Smart Perkemi" />
            <div className="space-y-5 pb-8 sm:space-y-6">
                {/* Perkemi Standard Page Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <Badge variant="gold" size="sm" dot>
                                Arbitrase & Wasit
                            </Badge>
                            {activeEvent && (
                                <>
                                    <span className="text-slate-300 dark:text-slate-700">•</span>
                                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                        {activeEvent.name}
                                    </span>
                                </>
                            )}
                            {activeEvent?.city && (
                                <span className="text-xs text-slate-400">
                                    · {activeEvent.city}
                                </span>
                            )}
                        </div>

                        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                            Laporan Hasil Penilaian
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
                            Nilai Embu per Wasit dan hasil Randori lengkap dengan atlet, teknik, rincian skor, serta tanda tangan.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <Button
                            as="a"
                            key={exportHref}
                            href={exportHref}
                            pill
                            variant="primary"
                            size="md"
                            iconLeft={<i className="fa-solid fa-file-excel text-xs" />}
                        >
                            Excel Seluruh Event
                        </Button>
                        <ActionMenuDropdown
                            label="Menu Aksi"
                            theme="dark"
                            menuHeader="Aksi Penilaian"
                            icon={<i className="fa-solid fa-sliders text-xs text-white" />}
                            items={[
                                {
                                    label: 'Evaluasi & Anti-Bias Wasit',
                                    description: 'Analisis deviasi skor wasit dan deteksi anomali',
                                    icon: <i className="fa-solid fa-scale-unbalanced text-amber-500" />,
                                    href: `/admin/arbitrase/evaluasi?event_id=${encodeURIComponent(activeEvent?.id || '')}`,
                                    isLink: true,
                                    tone: 'gold',
                                },
                                {
                                    label: 'Penugasan Court & Wasit',
                                    description: 'Atur susunan court wasit dan absensi barcode',
                                    icon: <i className="fa-solid fa-user-shield text-blue-500" />,
                                    href: `/admin/pertandingan/wasit?event_id=${activeEvent?.id || ''}`,
                                    isLink: true,
                                    tone: 'blue',
                                },
                                {
                                    label: 'Data Wasit Event',
                                    description: 'Kelola roster dan tingkatan lisensi wasit',
                                    icon: <i className="fa-solid fa-users text-emerald-500" />,
                                    href: `/admin/arbitrase/wasit?event_id=${activeEvent?.id || ''}`,
                                    isLink: true,
                                    tone: 'emerald',
                                },
                                { divider: true },
                                {
                                    label: 'Bagan Drawing',
                                    description: 'Buka bagan pertandingan event',
                                    icon: <i className="fa-solid fa-sitemap text-slate-400" />,
                                    href: `/admin/pertandingan/drawing?event_id=${activeEvent?.id || ''}`,
                                    isLink: true,
                                    tone: 'default',
                                },
                            ]}
                        />
                    </div>
                </div>

                {courtFilter && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/80 p-4 text-xs">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-black text-sm">
                                <i className="fa-solid fa-filter" />
                            </span>
                            <div>
                                <p className="font-bold text-amber-950 text-sm">
                                    Filter Meja Aktif: {courtFilter.name}
                                    {courtFilter.category_name && ` · ${courtFilter.category_name}`}
                                    {courtFilter.round_label && ` (${courtFilter.round_label})`}
                                </p>
                                <p className="text-amber-800 mt-0.5">
                                    Menampilkan rekaman nilai sesuai nomor pertandingan dan babak / pool yang sedang aktif pada meja ini.
                                </p>
                            </div>
                        </div>
                        <Link
                            href={`/admin/arbitrase/scoring?event_id=${encodeURIComponent(activeEvent?.id || '')}&type=${activeType}`}
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 shadow-2xs hover:bg-amber-100/50 shrink-0"
                        >
                            <i className="fa-solid fa-xmark text-amber-600" />
                            Tampilkan Semua Nilai Event
                        </Link>
                    </div>
                )}

                {embuTies && embuTies.length > 0 && (
                    <EmbuTiebreakPanel ties={embuTies} isArbitration={true} />
                )}

                <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4"><SummaryCard icon="fa-clipboard-list" label={`Nilai ${activeType === 'embu' ? 'Embu' : 'Randori'}`} value={summary.total ?? 0} helper="seluruh rekaman" /><SummaryCard icon="fa-circle-check" label="Sudah Resmi" value={summary.submitted ?? 0} helper="dikirim / disahkan" tone="emerald" /><SummaryCard icon="fa-pen-ruler" label="Draft" value={summary.drafts ?? 0} helper="belum final" tone="amber" /><SummaryCard icon="fa-user-shield" label={activeType === 'embu' ? 'Wasit Menilai' : 'Panitera Menginput'} value={summary.actors ?? 0} helper="petugas unik" tone="blue" /></section>

                <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <Tabs
                            tabs={[
                                { key: 'embu', label: 'Embu', count: summary.embu ?? 0, icon: <i className="fa-solid fa-ranking-star" aria-hidden="true" /> },
                                { key: 'randori', label: 'Randori', count: summary.randori ?? 0, icon: <i className="fa-solid fa-hand-fist" aria-hidden="true" /> }
                            ]}
                            activeTab={activeType}
                            onChange={(type) => visitFilters({ type, status: 'all', page: 1 })}
                            variant="boxed"
                        />
                    </div>
                    <div className="mt-4">
                        <Tabs tabs={statusTabs} activeTab={activeStatus} onChange={(status) => visitFilters({ status, page: 1 })} variant="pills" />
                    </div>
                    <form onSubmit={(event) => { event.preventDefault(); visitFilters({ search, page: 1 }); }} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Klik detail untuk melihat rincian dan tanda tangan; tombol cetak dapat disimpan sebagai PDF.</p>
                        <div className="flex w-full gap-2 sm:w-auto">
                            <Input type="search" aria-label="Cari laporan skor" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari Wasit, peserta, kategori, court..." iconLeft={<i className="fa-solid fa-magnifying-glass" aria-hidden="true" />} size="sm" clearable onClear={() => { setSearch(''); visitFilters({ search: '', page: 1 }); }} containerClassName="min-w-0 flex-1 sm:w-80" />
                            <Button type="submit" data-viewer-allowed variant="dark" size="sm">Cari</Button>
                        </div>
                    </form>
                </section>

                {filtering && <p role="status" className="text-sm text-slate-600 dark:text-slate-400">Memperbarui laporan nilai…</p>}
                {filterError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{filterError}</p>}
                {history.length ? <section className="space-y-4" inert={filtering} aria-busy={filtering}>{history.map((score) => activeType === 'randori' ? <RandoriScoreCard key={score.id} score={score} onDetail={setDetail} /> : <EmbuScoreCard key={score.id} score={score} onDetail={setDetail} />)}</section> : <section className="rounded-2xl border border-dashed border-[#d8d0c5] bg-white px-5 py-14 text-center shadow-sm"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5efe5] text-2xl text-[#b8872d]"><i className="fa-solid fa-clipboard-check" aria-hidden="true" /></span><h2 className="mt-4 text-lg font-bold">Belum ada hasil {activeType === 'embu' ? 'Embu' : 'Randori'}</h2><p className="mx-auto mt-2 max-w-lg text-sm text-[#7a746e]">{filters.search || activeStatus !== 'all' || courtFilter ? 'Ubah filter untuk melihat penilaian lain.' : 'Rekaman akan muncul setelah penilaian disimpan.'}</p></section>}

                <Pagination pagination={scores} label="nilai" disabled={filtering} onPageChange={(page) => visitFilters({ page })} />
            </div>

            <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.type === 'randori' ? 'Detail Hasil Randori' : 'Detail Nilai Embu per Wasit'} subtitle={detail ? `${detail.category_name || ''} · Partai #${detail.sequence || '-'}` : ''} size="4xl" footer={<><a href={detail?.print_url || '#'} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#17120f] px-4 text-sm font-bold text-white"><i className="fa-solid fa-print" aria-hidden="true" />Cetak / PDF</a><Button type="button" variant="outline" onClick={() => setDetail(null)}>Tutup</Button></>}><ScoreDetail score={detail} /></Modal>
        </AdminLayout>
    );
}
