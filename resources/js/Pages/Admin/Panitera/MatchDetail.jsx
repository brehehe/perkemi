import SavePoolFinalistsButton from './Partials/SavePoolFinalistsButton';
import EmbuJudgeProgressPanel from './Partials/EmbuJudgeProgressPanel';
import EmbuPenaltyEditor from './Partials/EmbuPenaltyEditor';
import MatchResultSummary from './Partials/MatchResultSummary';
import Badge from '@/Components/UI/Elements/Badge';
import Button from '@/Components/UI/Elements/Button';
import AlertConfirm from '@/Components/UI/Feedback/AlertConfirm';
import Skeleton from '@/Components/UI/Feedback/Skeleton';
import AdminLayout from '@/Layouts/AdminLayout';
import FlashMessage from './Partials/FlashMessage';
import PaniteraHeader from './Partials/PaniteraHeader';
import usePaniteraVisit from './Partials/usePaniteraVisit';
import { CourtMonitorButtons } from './Partials/CourtMonitorLinks';
import RandoriScoreForm from './Partials/RandoriScoreForm';
import useSynchronizedTimer from './Partials/useSynchronizedTimer';
import useLiveTimer from './Partials/useLiveTimer';
import useTimerBell from './Partials/useTimerBell';
import TimerBellControls from './Partials/TimerBellControls';
import useAnnouncer from './Partials/useAnnouncer';
import EmbuTiebreakPanel from '@/Components/Tiebreak/EmbuTiebreakPanel';
import { displayedTimerSeconds } from './Partials/timerSynchronization';
import { http } from '@inertiajs/core';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const stageItems = [
    ['waiting', 'Pilih Partai', 'Partai dibuka dari tabel'],
    ['officials_called', 'Panggil Ofisial', 'Perangkat masuk ke court'],
    ['participants_called', 'Panggil Peserta', 'Atlet atau tim dipanggil'],
    ['in_progress', 'Mulai Tanding', 'Waktu pertandingan berjalan'],
    ['completed', 'Simpan Hasil', 'Nilai telah diverifikasi'],
];

const statusVariants = {
    pending: 'gray',
    ready: 'yellow',
    in_progress: 'purple',
    completed: 'green',
};

const formatTimer = (totalSeconds) => {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

function currentStage(match) {
    if (match.status === 'completed') return 4;
    if (match.status === 'in_progress') return 3;
    if (match.call_status === 'participants_called') return 2;
    if (match.call_status === 'officials_called') return 1;
    return 0;
}

export default function MatchDetail({ activeEvent, events = [], match: initialMatch, participant, judgeProgress = [], embuTies = [], nextMatch, categorySummary = {}, canManage = false, serverNowMs, timerStateUrl }) {
    const { flash = {}, errors = {} } = usePage().props;
    const { visit: visitNextMatch, pending: nextMatchPending, failed: nextMatchFailed } = usePaniteraVisit();
    const [workflowErrors, setWorkflowErrors] = useState({});
    const refreshLiveData = useCallback(() => {
        router.reload({
            only: initialMatch.category_type === 'embu'
                ? ['match', 'judgeProgress', 'embuTies', 'categorySummary', 'serverNowMs']
                : ['match', 'categorySummary', 'serverNowMs'],
            preserveScroll: true,
            preserveState: true,
        });
    }, [initialMatch.category_type]);
    const initialTimerState = useMemo(() => ({
        event_id: activeEvent.id, match_id: initialMatch.id, timer: initialMatch.timer,
        match_status: initialMatch.status, call_status: initialMatch.call_status, server_now_ms: serverNowMs,
    }), [activeEvent.id, initialMatch, serverNowMs]);
    const liveTimer = useLiveTimer({
        initialState: initialTimerState, stateUrl: timerStateUrl,
        channelName: `tournament-match.${initialMatch.id}`, eventId: activeEvent.id,
        onChange: (next) => {
            if (!['start', 'pause', 'reset_timer', 'configure_timer'].includes(next.action)) refreshLiveData();
        },
    });
    const match = useMemo(() => {
        if (liveTimer.state?.match_id !== initialMatch.id) return initialMatch;
        const status = liveTimer.state.match_status;
        const callStatus = liveTimer.state.call_status;
        return {
            ...initialMatch, status, call_status: callStatus,
            status_label: status === initialMatch.status ? initialMatch.status_label : { pending: 'Menunggu', ready: 'Siap Dipanggil', in_progress: 'Berlangsung', completed: 'Selesai' }[status] || initialMatch.status_label,
            call_status_label: { waiting: 'Belum Dipanggil', officials_called: 'Ofisial Dipanggil', participants_called: 'Peserta Dipanggil', completed: 'Selesai' }[callStatus] || initialMatch.call_status_label,
            timer: { ...initialMatch.timer, ...liveTimer.state.timer },
        };
    }, [initialMatch, liveTimer.state]);
    const [processingAction, setProcessingAction] = useState(null);
    const [finishConfirmationOpen, setFinishConfirmationOpen] = useState(false);
    const [saveResultConfirmationOpen, setSaveResultConfirmationOpen] = useState(false);
    const [reopenResultConfirmationOpen, setReopenResultConfirmationOpen] = useState(false);
    const [resetTimerConfirmationOpen, setResetTimerConfirmationOpen] = useState(false);
    const [restartConfirmationOpen, setRestartConfirmationOpen] = useState(false);
    const timerDirection = match.timer.direction || (match.category_type === 'randori' ? 'down' : 'up');
    const [timerDurationSeconds, setTimerDurationSeconds] = useState(match.timer.duration_seconds || 120);
    const processingActionRef = useRef(processingAction);
    const elapsedMilliseconds = useSynchronizedTimer(match.timer, liveTimer.serverClock, match.id);
    const bell = useTimerBell({ timer: match.timer, elapsedMilliseconds, matchId: match.id, synchronized: liveTimer.synchronized });
    const announcer = useAnnouncer({ match });
    const elapsedSeconds = Math.floor(elapsedMilliseconds / 1000);
    const displayedSeconds = displayedTimerSeconds(match.timer, elapsedMilliseconds);
    const timerExpired = match.timer.direction === 'down' && elapsedSeconds >= Number(match.timer.duration_seconds);
    const stage = currentStage(match);
    const isCategoryLocked = Boolean(match.category_is_locked);
    const workflowDisabled = !canManage || !match.court || match.is_placeholder || match.status === 'completed' || match.timer.is_finished || isCategoryLocked;
    const callDisabled = !canManage || !match.court || match.is_placeholder || isCategoryLocked;
    const timerWorkflowDisabled = workflowDisabled;
    const canOpenScore = !isCategoryLocked && canManage && !match.is_placeholder && (match.call_status === 'participants_called' || match.status === 'in_progress' || match.status === 'completed');
    const resultIndexUrl = `/admin/panitera/scoring/embu-result?event_id=${encodeURIComponent(activeEvent.id)}&category=${encodeURIComponent(match.category_id)}`;
    const categoryListUrl = `/admin/panitera/scoring?category_id=${match.category_id}&event_id=${encodeURIComponent(activeEvent.id)}&panel=${encodeURIComponent(match.scoring_panel)}`;
    const poolLabel = match.pool && (match.pool.startsWith('Pool ') ? match.pool : `Pool ${match.pool}`);
    const dashboardBoxesUrl = `/admin/panitera/scoring?category_id=&event_id=${encodeURIComponent(activeEvent.id)}`;

    const [voiceEnabled, setVoiceEnabled] = useState(activeEvent.tts_announcer_enabled ?? true);

    const handleCallOfficials = () => {
        if (voiceEnabled) {
            announcer.callOfficials(match);
        }
        updateWorkflow('call_officials');
    };

    const handleCallParticipants = () => {
        if (voiceEnabled) {
            announcer.callParticipants(match);
        }
        updateWorkflow('call_participants');
    };

    useEffect(() => {
        processingActionRef.current = processingAction;
    }, [processingAction]);

    useEffect(() => {
        setTimerDurationSeconds(match.timer.duration_seconds || 120);
    }, [match.id, match.timer.direction, match.timer.duration_seconds]);

    useEffect(() => {
        if (!window.Echo) return undefined;

        const channelName = `tournament-match.${match.id}`;
        const channel = window.Echo.private(channelName);
        if (match.category_type === 'embu') {
            channel.listen('.embu.judge-score.updated', refreshLiveData);
            channel.listen('.embu.penalties.updated', refreshLiveData);
        }
        channel.listen('.var.review.updated', liveTimer.refresh);
        return () => {
            if (match.category_type === 'embu') {
                channel.stopListening('.embu.judge-score.updated', refreshLiveData);
                channel.stopListening('.embu.penalties.updated', refreshLiveData);
            }
            channel.stopListening('.var.review.updated', liveTimer.refresh);
        };
    }, [activeEvent.id, match.category_type, match.id, refreshLiveData, liveTimer.refresh]);

    useEffect(() => {
        if (match.category_type !== 'embu' || processingAction) return undefined;

        const fallback = window.setInterval(() => {
            if (document.visibilityState === 'visible') refreshLiveData();
        }, 15000);

        return () => window.clearInterval(fallback);
    }, [match.category_type, processingAction, refreshLiveData]);

    const updateWorkflow = async (action, payload = {}, callbacks = {}) => {
        if (processingActionRef.current) return;
        if (action === 'start') bell.prepareForStart();
        if (action === 'finish') bell.playClosingBell?.();
        processingActionRef.current = action;
        setProcessingAction(action);
        setWorkflowErrors({});
        try {
            const response = await http.getClient().request({
                method: 'put', url: `/admin/panitera/scoring/matches/${match.id}/workflow`,
                data: JSON.stringify({ event_id: activeEvent.id, action, timer_version: match.timer.version, ...payload }),
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            });
            liveTimer.acceptState({ ...JSON.parse(response.data), action }, { canonical: true });
            if (action === 'finish') setFinishConfirmationOpen(false);
            if (action === 'reset_timer') setResetTimerConfirmationOpen(false);
            if (action === 'restart') setRestartConfirmationOpen(false);
            callbacks.onSuccess?.();
        } catch (error) {
            let responseErrors = { timer: 'Perintah belum dapat dikonfirmasi. Memuat status resmi terbaru…' };
            try { responseErrors = JSON.parse(error.response?.data)?.errors || responseErrors; } catch { /* Keep connection error. */ }
            setWorkflowErrors(responseErrors);
            callbacks.onError?.(responseErrors);
            await liveTimer.refresh();
        } finally {
            processingActionRef.current = null;
            setProcessingAction(null);
            callbacks.onFinish?.();
        }
    };

    const saveEmbuResult = (returnToList = true) => {
        router.post(`/admin/panitera/scoring/matches/${match.id}/embu-result`, {
            event_id: activeEvent.id,
            ...(returnToList ? { redirect_to: categoryListUrl } : {}),
        }, {
            preserveScroll: true,
            onStart: () => setProcessingAction('save_result'),
            onSuccess: () => setSaveResultConfirmationOpen(false),
            onFinish: () => setProcessingAction(null),
        });
    };

    const reopenEmbuResult = () => {
        router.delete(match.embu_verification.reopen_url, {
            data: { event_id: activeEvent.id },
            preserveScroll: true,
            onStart: () => setProcessingAction('reopen_result'),
            onSuccess: () => setReopenResultConfirmationOpen(false),
            onFinish: () => setProcessingAction(null),
        });
    };

    return (
        <AdminLayout title="Detail Partai Panitera">
            <Head title={`Partai #${match.sequence} · ${match.category_name} | Smart Perkemi`} />

            <div className="space-y-5">
                <PaniteraHeader
                    compact
                    title="Detail Partai Panitera"
                    description={match.category_type === 'embu'
                        ? 'Panggil ofisial dan peserta, jalankan waktu pertandingan, pantau nilai wasit, lalu verifikasi hasil.'
                        : 'Panggil ofisial dan peserta, jalankan waktu pertandingan, lalu catat dan sahkan hasil Randori langsung dari meja Panitera.'}
                    activeEvent={activeEvent}
                    events={events}
                    path="/admin/panitera/scoring"
                    icon="fa-clipboard-list"
                />
                <FlashMessage flash={flash} errors={{ ...errors, ...workflowErrors }} />
                {nextMatchFailed && (
                    <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                        Partai berikutnya belum dapat dimuat. Silakan coba klik ulang.
                    </p>
                )}

                {nextMatchPending ? (
                    <div role="status" aria-busy="true" aria-label="Memuat detail partai berikutnya" className="space-y-4">
                        <Skeleton className="h-36 rounded-2xl motion-reduce:animate-none" />
                        <Skeleton className="h-44 rounded-2xl motion-reduce:animate-none" />
                        <Skeleton className="h-40 rounded-2xl motion-reduce:animate-none" />
                    </div>
                ) : (
                    <>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <Link href={dashboardBoxesUrl} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c0392b] sm:min-h-10">
                            <i className="fa-solid fa-grip" aria-hidden="true" />
                            Kotak Nomor Pertandingan
                        </Link>
                        <Link
                            href={categoryListUrl}
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800 transition shadow-2xs sm:min-h-10"
                        >
                            <i className="fa-solid fa-list text-[11px]" />
                            Kembali ke Panel Babak
                        </Link>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {match.category_is_locked && (
                            <Badge variant="green">
                                <i className="fa-solid fa-lock mr-1" aria-hidden="true" /> Nomor Terkunci
                            </Badge>
                        )}
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            {match.category_type.toUpperCase()}
                        </span>
                        <Badge variant={statusVariants[match.status] || 'gray'}>{match.status_label}</Badge>
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">· {match.call_status_label}</span>
                    </div>
                </div>

                {/* Banner Status Kunci Nomor Pertandingan */}
                {match.category_is_locked && (
                    <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50/95 p-4 sm:p-5 text-emerald-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-sm">
                        <div className="flex items-start sm:items-center gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white font-black text-xl shadow-sm">
                                <i className="fa-solid fa-lock" />
                            </span>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-emerald-700 text-white px-2 py-0.5 text-[9px] font-black uppercase tracking-wider">
                                        Mode Hanya Lihat
                                    </span>
                                    <span className="text-xs font-bold text-emerald-800">
                                        Dikunci pada {match.category_locked_at}
                                    </span>
                                </div>
                                <p className="mt-1 text-sm sm:text-base font-black text-emerald-950">
                                    Nomor Pertandingan {match.category_name} telah dikunci resmi.
                                </p>
                                <p className="text-xs text-emerald-800">
                                    Partai ini berada dalam mode hanya lihat (read-only). Nilai wasit, waktu tanding, dan status tidak dapat diubah.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <Link
                                href={dashboardBoxesUrl}
                                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800 transition shadow-2xs"
                            >
                                <i className="fa-solid fa-arrow-left text-[11px]" />
                                Kembali ke Kotak
                            </Link>
                            {canManage && categorySummary.can_manage_category && (
                                <Link
                                    as="button"
                                    method="post"
                                    href={`/admin/panitera/scoring/categories/${match.category_id}/unlock`}
                                    data={{ event_id: activeEvent.id, redirect_to: `/admin/panitera/scoring/matches/${match.id}?event_id=${encodeURIComponent(activeEvent.id)}` }}
                                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-white px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition shadow-xs"
                                >
                                    <i className="fa-solid fa-lock-open" /> Buka Kunci Nomor
                                </Link>
                            )}
                        </div>
                    </div>
                )}

                {canManage && !match.category_is_locked && match.phase === 'preliminary'
                    && categorySummary.pending_finalist_pools?.includes(match.pool || 'A') && (
                    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                        <div>
                            <h2 className="text-sm font-bold">Finalis {poolLabel || 'Pool A'}</h2>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                                {categorySummary.can_save_pool_finalists ? 'Nilai pool sudah siap untuk menentukan finalis.' : 'Verifikasi semua nilai pool dan selesaikan seri di batas kuota.'}
                            </p>
                        </div>
                        <SavePoolFinalistsButton eventId={activeEvent.id} categoryId={match.category_id} pool={match.pool || 'A'} disabled={!categorySummary.can_save_pool_finalists} />
                    </section>
                )}

                {/* Banner Saran Kunci jika Semua Partai di Nomor ini Selesai */}
                {canManage && match.status === 'completed' && categorySummary?.is_last_match_in_category && !match.category_is_locked && !categorySummary.pending_finalist_pools?.length && (
                    <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-50 to-amber-100/60 p-4 text-amber-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
                        <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-black text-lg shadow-sm">
                                <i className="fa-solid fa-trophy" />
                            </span>
                            <div>
                                <p className="text-xs font-black uppercase tracking-wider text-amber-900">Seluruh Partai Nomor Ini Telah Selesai</p>
                                <p className="text-sm font-bold text-amber-950">Semua partai pada nomor {match.category_name} telah rampung. Kunci nomor ini untuk kembali ke daftar kotak nomor pertandingan.</p>
                            </div>
                        </div>
                        <Link
                            as="button"
                            method="post"
                            href={`/admin/panitera/scoring/categories/${match.category_id}/lock`}
                            data={{ event_id: activeEvent.id, redirect_to: dashboardBoxesUrl }}
                            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2 text-xs font-bold text-white shadow-sm transition"
                        >
                            <i className="fa-solid fa-lock" /> Kunci Nomor Ini & Kembali
                        </Link>
                    </div>
                )}

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                    <div className="border-b border-slate-200 bg-slate-50 p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-800">
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">Partai #{match.sequence} · {match.round_label}</p>
                        <h1 className="mt-2 break-words text-xl font-bold text-slate-950 dark:text-slate-100 md:text-2xl">{match.category_name}</h1>
                        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
                            <span><i className="fa-solid fa-location-dot mr-2 text-[#c0392b]" aria-hidden="true" />{match.court || 'Court belum ditentukan'}</span>
                            <span><i className="fa-regular fa-clock mr-2 text-[#c0392b]" aria-hidden="true" />{match.scheduled_at || 'Belum dijadwalkan'}{match.scheduled_end_at ? `–${match.scheduled_end_at}` : ''}</span>
                            {poolLabel && (match.phase !== 'final' || activeEvent.competition_mode === 'festival') && (
                                <span><i className="fa-solid fa-layer-group mr-2 text-[#c0392b]" aria-hidden="true" />{poolLabel}</span>
                            )}
                        </div>
                    </div>
                    <div className="p-4 sm:p-5">
                        {match.category_type === 'embu' ? (
                            <div className="min-w-0 space-y-4">
                                {/* Header Kontingen & Kategori Tim */}
                                <div className="text-center">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 text-blue-900 border border-blue-200 px-3 py-1 text-[11px] font-black uppercase tracking-wider shadow-2xs">
                                        <i className="fa-solid fa-users text-[10px] text-blue-700" />
                                        {participant?.kind || 'Tim Embu'}
                                    </span>
                                    <p className="mt-2 break-words text-xl font-bold text-slate-950 dark:text-slate-100 sm:text-2xl">
                                        {match.participant_label || 'Peserta belum ditentukan'}
                                    </p>
                                    {participant?.contingent_name && match.participant_label !== participant?.contingent_name && (
                                        <p className="text-xs font-bold text-slate-500 mt-0.5">
                                            Kontingen {participant.contingent_name}
                                        </p>
                                    )}
                                </div>

                                {/* Informasi Atlet & Teknik Terdaftar */}
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {/* Box Daftar Atlet */}
                                    <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                                        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
                                            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                                <i className="fa-solid fa-user-ninja text-amber-600" />
                                                Nama Atlet Kenshi
                                            </h3>
                                            <span className="rounded-md bg-amber-200/70 px-2 py-0.5 text-[10px] font-black text-amber-950">
                                                {participant?.athletes?.length || 0} Atlet
                                            </span>
                                        </div>
                                        <ol className="mt-2.5 divide-y divide-slate-200 dark:divide-slate-700">
                                            {participant?.athletes?.length > 0 ? (
                                                participant.athletes.map((athlete, idx) => (
                                                    <li key={athlete.id || idx} className="py-2 flex items-center gap-2.5">
                                                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500 text-slate-950 text-xs font-black shadow-2xs">
                                                            {idx + 1}
                                                        </span>
                                                        <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 break-words">
                                                            {athlete.name}
                                                        </span>
                                                    </li>
                                                ))
                                            ) : (
                                                <li className="py-3 text-center text-xs text-slate-600 dark:text-slate-300">
                                                    Nama atlet belum tersedia pada data pendaftaran ini.
                                                </li>
                                            )}
                                        </ol>
                                    </div>

                                    {/* Box Daftar Teknik Terdaftar */}
                                    <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                                        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
                                            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                                <i className="fa-solid fa-scroll text-blue-600" />
                                                Teknik Terdaftar
                                            </h3>
                                            <span className="rounded-md bg-blue-200/70 px-2 py-0.5 text-[10px] font-black text-blue-950">
                                                {participant?.techniques?.length || 0} Teknik
                                            </span>
                                        </div>
                                        <ol className="mt-2.5 divide-y divide-slate-200 dark:divide-slate-700 pr-1">
                                            {participant?.techniques?.length > 0 ? (
                                                participant.techniques.map((tech, idx) => (
                                                    <li key={tech.id || idx} className="py-1.5 flex items-center gap-2.5">
                                                        <span className="flex h-5 w-6 shrink-0 items-center justify-center rounded-md bg-blue-200/80 text-blue-950 text-[10px] font-mono font-black">
                                                            {String(tech.order || idx + 1).padStart(2, '0')}
                                                        </span>
                                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 break-words">
                                                            {tech.name}
                                                        </span>
                                                    </li>
                                                ))
                                            ) : (
                                                <li className="py-3 text-center text-xs text-slate-600 dark:text-slate-300">
                                                    Belum ada teknik yang didaftarkan pada tim ini.
                                                </li>
                                            )}
                                        </ol>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
                                <div className="min-w-0 bg-rose-50 p-3 sm:p-4 md:p-5 dark:bg-rose-950/40">
                                    <p className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">AKA · Merah</p>
                                    <p className="mt-2 break-words text-sm font-black text-slate-950 md:text-lg dark:text-slate-100">{match.aka_label || 'Menunggu pemenang'}</p>
                                </div>
                                <div className="flex items-center border-x border-slate-200 bg-white px-2 text-[10px] font-black text-slate-500 sm:px-3 sm:text-xs md:px-5 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">VS</div>
                                <div className="min-w-0 bg-slate-50 p-3 text-right sm:p-4 md:p-5 dark:bg-slate-800">
                                    <p className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300">SHIRO · Putih</p>
                                    <p className="mt-2 break-words text-sm font-black text-slate-950 md:text-lg dark:text-slate-100">{match.shiro_label || 'Menunggu pemenang'}</p>
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900" aria-labelledby="workflow-title">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div><h2 id="workflow-title" className="font-bold text-slate-950 dark:text-slate-100">Status Alur Partai</h2><p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">Ikuti urutan dari kiri ke kanan sebelum input hasil.</p></div>
                        <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">{match.called_at ? `Panggilan terakhir ${match.called_at}` : 'Belum ada panggilan'}</p>
                    </div>
                    <ol className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                        {stageItems.map(([key, label, description], index) => {
                            const done = index <= stage;
                            return (
                                <li
                                    key={key}
                                    className={`rounded-xl border p-3 ${
                                        done
                                            ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30'
                                            : 'border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/60'
                                    }`}
                                >
                                    <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-black ${done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}>{done ? <i className="fa-solid fa-check" aria-hidden="true" /> : index + 1}</div>
                                    <p className="mt-2 text-xs font-bold text-slate-950 dark:text-slate-100">{label}</p>
                                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
                                </li>
                            );
                        })}
                    </ol>
                    <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 dark:border-slate-700 pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <p className="text-xs font-bold text-slate-950 dark:text-slate-100">Kontrol Panggilan</p>
                                <Button
                                    variant={voiceEnabled ? 'gold' : 'secondary'}
                                    size="xs"
                                    onClick={() => setVoiceEnabled(!voiceEnabled)}
                                    iconLeft={<i className={`fa-solid ${voiceEnabled ? 'fa-volume-high' : 'fa-volume-xmark'}`} aria-hidden="true" />}
                                    title="Klik untuk mengaktifkan atau menonaktifkan suara Google TTS"
                                >
                                    {voiceEnabled ? 'Suara Aktif' : 'Suara Mati'}
                                </Button>
                            </div>
                            <p className="mt-1 text-[11px] leading-5 text-slate-600 dark:text-slate-300">{match.category_type === 'embu'
                                ? 'Panggil ofisial dan peserta dengan suara pengumuman otomatis (TTS). Suara dapat diaktifkan atau dimatikan kapan saja.'
                                : 'Panggil ofisial dan peserta sebelum Panitera mencatat hasil Randori. Suara dapat diaktifkan atau dimatikan kapan saja.'}</p>
                        </div>
                        {match.court ? (
                            <div className="flex flex-col items-stretch gap-2 sm:items-end">
                                <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
                                    <Button
                                        variant="outline"
                                        iconLeft={<i className="fa-solid fa-bullhorn" aria-hidden="true" />}
                                        disabled={callDisabled}
                                        loading={processingAction === 'call_officials'}
                                        onClick={handleCallOfficials}
                                        title="Panggil ofisial dengan pengumuman suara (dapat diulang)"
                                    >
                                        {announcer.officialCallCount > 0 ? 'Panggil Ulang Ofisial' : 'Panggil Ofisial'}
                                    </Button>
                                    <Button
                                        variant="gold"
                                        iconLeft={<i className="fa-solid fa-users" aria-hidden="true" />}
                                        disabled={callDisabled}
                                        loading={processingAction === 'call_participants'}
                                        onClick={handleCallParticipants}
                                        title="Panggil peserta dengan pengumuman suara (dapat diulang)"
                                    >
                                        {announcer.participantCallCount > 0 ? 'Panggil Ulang Peserta' : 'Panggil Peserta'}
                                    </Button>
                                </div>
                                {announcer.isPlaying && (
                                    <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 shadow-sm animate-pulse">
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-2 w-2 rounded-full bg-amber-500 motion-safe:animate-ping" />
                                            <i className="fa-solid fa-volume-high text-amber-700" aria-hidden="true" />
                                            <span className="font-semibold">Pengumuman suara sedang berjalan…</span>
                                        </div>
                                        <Button
                                            variant="danger"
                                            size="xs"
                                            iconLeft={<i className="fa-solid fa-stop" aria-hidden="true" />}
                                            onClick={announcer.stop}
                                        >
                                            Hentikan
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">Atur court pertandingan terlebih dahulu dari menu Jadwal Pertandingan.</p>
                        )}
                    </div>
                    {match.court_id && (
                        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4 dark:border-slate-700 dark:bg-slate-800/60">
                            <div>
                                <p className="text-xs font-bold text-slate-950 dark:text-slate-100">Monitor TV · {match.court}</p>
                                <p className="mt-1 text-[11px] leading-5 text-slate-600 dark:text-slate-300">Klik mode yang dibutuhkan. Monitor terbuka pada tab baru dan mengikuti partai aktif di court ini.</p>
                            </div>
                            <div className="w-full sm:w-auto sm:min-w-[360px]">
                                <CourtMonitorButtons courtId={match.court_id} eventId={activeEvent.id} />
                            </div>
                        </div>
                    )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900" aria-labelledby="match-timer-title">
                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.8fr)] lg:items-center">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 id="match-timer-title" className="font-bold text-slate-950 dark:text-slate-100">Waktu Pertandingan</h2>
                                <span className="rounded-full bg-amber-100 dark:bg-amber-950 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300">{timerDirection === 'down' ? 'Mode Mundur' : 'Mode Maju'}</span>
                            </div>
                            <p className={`mt-3 font-mono text-5xl font-bold tabular-nums tracking-tight sm:text-6xl ${timerExpired ? 'text-rose-700 dark:text-rose-300' : 'text-slate-950 dark:text-slate-100'}`} aria-live="off">{formatTimer(displayedSeconds)}</p>
                            <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                                {match.timer.is_finished ? 'Pertandingan selesai · durasi resmi terkunci' : timerExpired ? 'Waktu habis' : match.timer.status === 'running' ? 'Sedang berjalan' : match.timer.status === 'paused' ? 'Dijeda' : 'Belum dimulai'}
                                {liveTimer.connected ? ' · Reverb terhubung' : liveTimer.httpConnected ? ' · Sinkronisasi cadangan' : ' · Koneksi terputus, menunggu status resmi'}
                            </p>
                        </div>

                        <div className={`grid gap-2 ${match.category_type === 'embu' ? 'sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3' : 'sm:grid-cols-2'}`}>
                            {match.timer.status === 'running' && !timerExpired ? (
                                <Button iconLeft={<i className="fa-solid fa-pause" aria-hidden="true" />} disabled={timerWorkflowDisabled} loading={processingAction === 'pause'} onClick={() => updateWorkflow('pause')}>Jeda Waktu</Button>
                            ) : (
                                <Button iconLeft={<i className="fa-solid fa-play" aria-hidden="true" />} disabled={timerWorkflowDisabled || match.call_status !== 'participants_called'} loading={processingAction === 'start'} onClick={() => updateWorkflow('start')}>{timerExpired ? `Mulai Lagi · ${formatTimer(match.timer.duration_seconds)}` : match.timer.status === 'paused' ? 'Lanjutkan Waktu' : 'Mulai Pertandingan'}</Button>
                            )}
                            <Button
                                variant="outline"
                                iconLeft={<i className="fa-solid fa-rotate-left" aria-hidden="true" />}
                                disabled={timerWorkflowDisabled || elapsedSeconds === 0}
                                loading={processingAction === 'reset_timer'}
                                onClick={() => setResetTimerConfirmationOpen(true)}
                            >
                                Reset Waktu
                            </Button>
                            {match.category_type === 'embu' && (
                                match.timer.is_finished ? (
                                    <Button
                                        variant="outline"
                                        className="border-amber-500 text-amber-700 hover:bg-amber-50 dark:border-amber-600 dark:text-amber-400"
                                        iconLeft={<i className="fa-solid fa-rotate-left" aria-hidden="true" />}
                                        disabled={!canManage || isCategoryLocked || match.status === 'completed' || processingAction !== null || match.result?.status === 'verified'}
                                        loading={processingAction === 'restart'}
                                        onClick={() => setRestartConfirmationOpen(true)}
                                    >
                                        Ulang Pertandingan
                                    </Button>
                                ) : (
                                    <Button
                                        variant="gold"
                                        iconLeft={<i className="fa-solid fa-flag-checkered" aria-hidden="true" />}
                                        disabled={timerWorkflowDisabled || elapsedSeconds < 1 || !['running', 'paused'].includes(match.timer.status)}
                                        loading={processingAction === 'finish'}
                                        onClick={() => {
                                            bell.playClosingBell?.();
                                            updateWorkflow('finish');
                                        }}
                                    >
                                        Selesai Pertandingan
                                    </Button>
                                )
                            )}
                        </div>
                    </div>

                    {match.timer.is_finished && (
                        <div role="status" className="mt-5 grid gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:grid-cols-3">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Status</p>
                                <p className="mt-1 text-sm font-black text-emerald-950">Pertandingan selesai</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Durasi resmi</p>
                                <p className="mt-1 font-mono text-xl font-black text-emerald-950">{formatTimer(match.timer.elapsed_seconds)}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Denda {match.timer.penalty_category}</p>
                                <p className="mt-1 text-xl font-black text-emerald-950">{Number(match.timer.time_penalty || 0).toFixed(0)} poin</p>
                            </div>
                        </div>
                    )}

                    <div className="mt-5 grid gap-4 border-t border-slate-200 dark:border-slate-700 pt-4 md:grid-cols-[minmax(0,1fr)_180px_auto] md:items-end">
                        <div>
                            <p className="text-xs font-bold text-slate-950 dark:text-slate-100">{match.category_type === 'embu' ? 'Embu · Otomatis Maju' : 'Randori · Otomatis Mundur'}</p>
                            <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                                {match.category_type === 'embu'
                                    ? (match.timer.is_tandoku
                                        ? 'Bel saat mulai, 01:00, dan 01:30. Waktu terus berjalan hingga Selesai Pertandingan.'
                                        : 'Bel saat mulai dan 01:30. Waktu terus berjalan hingga Selesai Pertandingan.')
                                    : 'Bel saat mulai dan 00:00. Setelah waktu habis, tekan Mulai Lagi untuk mengulang durasi.'}
                            </p>
                        </div>
                        <label htmlFor="timer-duration" className="block">
                            <span className="text-xs font-bold text-slate-950 dark:text-slate-100">Durasi acuan (detik)</span>
                            <input id="timer-duration" type="number" min="10" max="3600" value={timerDurationSeconds} disabled={timerWorkflowDisabled || match.timer.status === 'running'} onChange={(event) => setTimerDurationSeconds(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs dark:border-slate-600 dark:bg-slate-800 font-semibold outline-none focus:border-[#c0392b] focus:ring-2 focus:ring-[#c0392b]/15 disabled:cursor-not-allowed disabled:opacity-50" />
                        </label>
                        <Button variant="outline" disabled={timerWorkflowDisabled || match.timer.status === 'running' || Number(timerDurationSeconds) < 10 || Number(timerDurationSeconds) > 3600} loading={processingAction === 'configure_timer'} onClick={() => updateWorkflow('configure_timer', { timer_direction: timerDirection, timer_duration_seconds: Number(timerDurationSeconds) })} iconLeft={<i className="fa-solid fa-floppy-disk" aria-hidden="true" />}>Simpan Durasi</Button>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-700 pt-4">
                        <p className="text-xs text-slate-600 dark:text-slate-300">Aktifkan bel pada perangkat yang digunakan sebagai pengeras suara.</p>
                        <TimerBellControls bell={bell} />
                    </div>
                </section>

                {match.category_type === 'embu' && <EmbuJudgeProgressPanel judges={judgeProgress} requiredAspects={match.embu_verification.required_aspects} />}

                {match.category_type === 'embu' && canManage && (
                    <EmbuPenaltyEditor
                        activeEventId={activeEvent.id}
                        canManage={canManage && !isCategoryLocked}
                        penaltyState={match.embu_penalties}
                    />
                )}

                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="font-bold text-slate-950 dark:text-slate-100">Hasil {match.category_type === 'embu' ? 'Embu' : 'Randori'}</h2>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{match.result?.verified_at ? `Diverifikasi ${match.result.verified_at}` : 'Masukkan hasil setelah peserta dipanggil.'}</p>
                        </div>
                        {match.category_type === 'embu' && match.timer.is_finished && !match.embu_verification?.is_saved ? (
                            <Button
                                variant="gold"
                                iconLeft={<i className="fa-solid fa-floppy-disk" aria-hidden="true" />}
                                disabled={!canManage || isCategoryLocked || !match.embu_verification?.can_save}
                                loading={processingAction === 'save_result'}
                                onClick={() => setSaveResultConfirmationOpen(true)}
                            >
                                Simpan Nilai Embu
                            </Button>
                        ) : match.category_type === 'embu' && match.embu_verification?.is_saved ? (
                            <div className="flex flex-col gap-2 sm:flex-row">
                                {!isCategoryLocked && (
                                    <Button
                                        variant="danger"
                                        iconLeft={<i className="fa-solid fa-lock-open" aria-hidden="true" />}
                                        disabled={!canManage}
                                        loading={processingAction === 'reopen_result'}
                                        onClick={() => setReopenResultConfirmationOpen(true)}
                                    >
                                        Buka Ulang Form Wasit
                                    </Button>
                                )}
                                <Link
                                    href={dashboardBoxesUrl}
                                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-slate-800"
                                >
                                    <i className="fa-solid fa-grip" aria-hidden="true" />
                                    Kotak Nomor Pertandingan
                                </Link>
                                <Link
                                    href={categoryListUrl}
                                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
                                >
                                    <i className="fa-solid fa-list" aria-hidden="true" />
                                    Kembali ke Panel Babak
                                </Link>
                                {activeEvent.competition_mode !== 'festival' && <Link href={resultIndexUrl} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
                                    <i className="fa-solid fa-ranking-star" aria-hidden="true" />
                                    Lihat di Hasil Embu
                                </Link>}
                            </div>
                        ) : match.category_type === 'randori' && canOpenScore ? (
                            <span className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-xs font-semibold text-emerald-800">
                                <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
                                Form input tersedia di bawah
                            </span>
                        ) : (
                            <span className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-500">Panggil peserta terlebih dahulu</span>
                        )}
                    </div>
                    {match.category_type === 'embu' && match.timer.is_finished && !match.embu_verification?.is_saved && (
                        <div role="status" className={`mt-4 rounded-xl border p-3 text-xs leading-5 ${match.embu_verification?.can_save ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
                            <p className="font-bold">Nilai Wasit lengkap: {match.embu_verification?.completed_judges || 0}/{match.embu_verification?.required_judges || 5}</p>
                            <p className="mt-0.5">Tanda tangan tercatat: {match.embu_verification?.signed_judges || 0}/{match.embu_verification?.completed_judges || 0}</p>
                            <p className="mt-0.5">
                                {match.embu_verification?.completed_judges === 5
                                    ? 'Lima nilai lengkap akan diakumulasi. Nilai tertinggi dan terendah dibuang otomatis saat hasil disimpan, meskipun masih ada tanda tangan yang belum diisi.'
                                    : match.embu_verification?.can_save
                                        ? `${match.embu_verification.completed_judges} nilai lengkap siap dijumlahkan. Tanda tangan dapat dilengkapi terpisah.`
                                        : `Minimal satu Wasit harus mengisi seluruh ${match.embu_verification.required_aspects} aspek.`}
                            </p>
                        </div>
                    )}
                    <div className="mt-4"><MatchResultSummary match={match} /></div>
                </section>

                {match.category_type === 'embu' && canManage && !isCategoryLocked && embuTies.length > 0 && (
                    <section className="space-y-3">
                        <div className="flex items-center gap-2">
                            <span className="relative flex h-3 w-3">
                                <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75 animate-ping" />
                                <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-500" />
                            </span>
                            <h3 className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-slate-100">
                                Penetapan Nilai Seri Kategori Ini (Parameter 5 Wasit Utama)
                            </h3>
                        </div>
                        <EmbuTiebreakPanel ties={embuTies} isArbitration={false} />
                    </section>
                )}

                {match.category_type === 'randori' && canOpenScore && (
                    <RandoriScoreForm key={`${match.id}-${match.result?.verified_at || 'baru'}`} activeEvent={activeEvent} match={match} />
                )}

                {nextMatch && (
                    <section className="rounded-xl border border-amber-200 bg-white p-4 dark:border-amber-900 dark:bg-slate-900" aria-labelledby="next-match-title">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 space-y-1">
                                <h2 id="next-match-title" className="font-bold">
                                    {nextMatch.is_category_change ? 'Nomor berikutnya' : 'Partai berikutnya'} · {nextMatch.category_name}
                                </h2>
                                <p className="text-sm text-slate-600 dark:text-slate-300">
                                    {[`Partai #${nextMatch.sequence}`, nextMatch.round_label, nextMatch.scheduled_at || 'Belum dijadwalkan'].filter(Boolean).join(' · ')}
                                </p>
                                {nextMatch.is_category_change && (
                                    <p className="text-sm text-amber-800 dark:text-amber-300">
                                        Pastikan wasit dan peserta sesuai dengan nomor baru sebelum memulai.
                                    </p>
                                )}
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                loading={nextMatchPending}
                                onClick={() => visitNextMatch(
                                    `/admin/panitera/scoring/matches/${nextMatch.id}`,
                                    { event_id: activeEvent.id },
                                    { preserveState: false, preserveScroll: false },
                                )}
                                className="min-h-11 shrink-0 border-amber-400 text-amber-800 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-300 dark:hover:bg-amber-950/40"
                            >
                                Buka Partai Berikutnya
                            </Button>
                        </div>
                    </section>
                )}

                <AlertConfirm
                    isOpen={resetTimerConfirmationOpen}
                    title="Reset Waktu Pertandingan?"
                    message="Timer pertandingan akan dikembalikan ke 00:00 dan durasi waktu yang berjalan akan diatur ulang. Apakah Anda yakin ingin mereset waktu?"
                    confirmText="Reset Waktu"
                    cancelText="Batal"
                    variant="warning"
                    isLoading={processingAction === 'reset_timer'}
                    error={workflowErrors.timer || ''}
                    onCancel={() => setResetTimerConfirmationOpen(false)}
                    onConfirm={() => {
                        updateWorkflow('reset_timer', {}, {
                            onSuccess: () => setResetTimerConfirmationOpen(false),
                        });
                    }}
                />

                <AlertConfirm
                    isOpen={restartConfirmationOpen}
                    title="Ulang Pertandingan Ini?"
                    message="Durasi resmi, denda waktu, dan status selesai pertandingan akan diatur ulang ke kondisi awal agar partai ini dapat dijalankan kembali. Apakah Anda yakin ingin mengulang pertandingan?"
                    confirmText="Ulang Pertandingan"
                    cancelText="Batal"
                    variant="warning"
                    isLoading={processingAction === 'restart'}
                    error={workflowErrors.match || workflowErrors.timer || ''}
                    onCancel={() => setRestartConfirmationOpen(false)}
                    onConfirm={() => {
                        updateWorkflow('restart', {}, {
                            onSuccess: () => {
                                setRestartConfirmationOpen(false);
                                refreshLiveData();
                            },
                        });
                    }}
                />

                <AlertConfirm
                    isOpen={saveResultConfirmationOpen}
                    title="Simpan nilai Embu?"
                    message={`${match.embu_verification?.completed_judges || 0} nilai Wasit yang sudah mengisi ${match.embu_verification?.required_aspects} aspek akan diakumulasi, termasuk yang belum bertanda tangan. Durasi resmi ${formatTimer(match.timer.elapsed_seconds)}, denda waktu ${Number(match.timer.time_penalty || 0).toFixed(0)} poin, dan denda pelanggaran ${Number(match.result?.violation_penalty || judgeProgress.find((judge) => judge.judge_number === 1)?.violation_penalty || 0).toFixed(0)} poin akan dikunci.${match.timer.elapsed_seconds > 180 ? ' Durasi melebihi 3 menit sehingga hasil ditetapkan diskualifikasi.' : ''} Papan penilaian Wasit otomatis kembali ke layar siaga setelah hasil disimpan.`}
                    confirmText="Simpan Nilai Embu"
                    cancelText="Periksa Lagi"
                    variant="warning"
                    isLoading={processingAction === 'save_result'}
                    error={errors.result || ''}
                    onCancel={() => setSaveResultConfirmationOpen(false)}
                    onConfirm={saveEmbuResult}
                />
                <AlertConfirm
                    isOpen={reopenResultConfirmationOpen}
                    title="Buka ulang form penilaian Wasit?"
                    message="Hasil resmi akan dikembalikan menjadi draft dan papan penilaian Wasit pada court ini langsung aktif kembali. Nilai lama tetap tersedia untuk dikoreksi, kemudian Panitera wajib menyimpan ulang hasilnya."
                    confirmText="Buka Ulang Form"
                    cancelText="Batal"
                    variant="danger"
                    isLoading={processingAction === 'reopen_result'}
                    error={errors.result || ''}
                    onCancel={() => setReopenResultConfirmationOpen(false)}
                    onConfirm={reopenEmbuResult}
                />
                    </>
                )}

            </div>
        </AdminLayout>
    );
}
