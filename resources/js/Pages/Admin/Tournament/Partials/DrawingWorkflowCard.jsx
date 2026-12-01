import { Link } from '@inertiajs/react';
import { memo } from 'react';

const formatNumber = (value) => new Intl.NumberFormat('id-ID').format(Number(value || 0));

function Stage({ label, detail, state }) {
    const isCurrent = state === 'current';
    const isComplete = state === 'complete';

    return (
        <li className="flex min-w-0 items-start gap-3 py-3">
            <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                    isComplete
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : isCurrent
                            ? 'border-[#a93226] bg-[#a93226] text-white'
                            : 'border-slate-300 text-slate-400 dark:border-slate-700'
                }`}
                aria-hidden="true"
            >
                <i className={`fa-solid ${isComplete ? 'fa-check' : 'fa-circle'} text-[7px]`} />
            </span>
            <div className="min-w-0">
                <p className={`text-sm font-bold ${isCurrent ? 'text-[#8f2b22] dark:text-red-300' : 'text-slate-900 dark:text-white'}`}>
                    {label}
                </p>
                <p className="mt-0.5 text-xs leading-5 text-slate-500 dark:text-slate-400">{detail}</p>
            </div>
        </li>
    );
}

const DrawingWorkflowCard = memo(function DrawingWorkflowCard({
    workflow = {},
    settings = {},
    activeEvent = {},
    canManageDrawing = false,
    processing = '',
    isLocked = false,
    isPublished = false,
    isInProgress = false,
    isCompleted = false,
    onOpenGenerateModal = () => {},
    onPostAction = () => {},
    onResetCompetition = () => {},
    onResetDraft = () => {},
}) {
    const eventQuery = activeEvent?.id ? `?event_id=${activeEvent.id}` : '';
    const hasMergeWork = Number(workflow.merge_categories || 0) > 0;
    const hasDrawingWork = Number(workflow.ungenerated_categories || 0) > 0;
    const hasScheduleWork = Number(workflow.total_unscheduled_matches || 0) > 0;
    const hasMatches = Number(workflow.total_non_bye_matches || 0) > 0;

    const stages = [
        {
            label: 'Kelayakan kategori',
            detail: `${formatNumber(workflow.ready_categories)} siap, ${formatNumber(workflow.merge_categories)} perlu digabung`,
            state: hasMergeWork ? 'current' : 'complete',
        },
        {
            label: 'Pembentukan bagan',
            detail: `${formatNumber(workflow.generated_categories)} dari ${formatNumber(workflow.total_categories)} kategori selesai`,
            state: !hasMergeWork && hasDrawingWork ? 'current' : (!hasDrawingWork && workflow.total_categories ? 'complete' : 'pending'),
        },
        {
            label: 'Penjadwalan partai',
            detail: `${formatNumber(workflow.total_scheduled_matches)} dari ${formatNumber(workflow.total_non_bye_matches)} partai mendapat slot`,
            state: !hasMergeWork && !hasDrawingWork && hasScheduleWork ? 'current' : (hasMatches && !hasScheduleWork ? 'complete' : 'pending'),
        },
        {
            label: 'Publikasi dan pertandingan',
            detail: isCompleted ? 'Event selesai' : isInProgress ? 'Pertandingan berlangsung' : isPublished ? 'Bagan terkunci dan siap digunakan' : 'Menunggu pemeriksaan akhir',
            state: isPublished || isInProgress ? 'current' : (isCompleted ? 'complete' : 'pending'),
        },
    ];

    let decisionTitle = 'Data pertandingan siap ditinjau';
    let decisionDetail = 'Periksa kategori terpilih sebelum melanjutkan proses.';
    let decisionAction = null;

    if (hasMergeWork) {
        decisionTitle = `${formatNumber(workflow.merge_categories)} kategori belum memenuhi kuota`;
        decisionDetail = 'Gabungkan kategori yang kompatibel sebelum membentuk seluruh bagan.';
        decisionAction = (
            <Link href={`/admin/pertandingan/merge${eventQuery}`} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-amber-700 px-4 text-sm font-bold text-white hover:bg-amber-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700">
                Buka merge kategori
            </Link>
        );
    } else if (hasDrawingWork && canManageDrawing && !isLocked) {
        decisionTitle = `${formatNumber(workflow.ungenerated_categories)} kategori belum memiliki bagan`;
        decisionDetail = 'Bentuk bagan setelah komposisi peserta dan format pertandingan diperiksa.';
        decisionAction = (
            <button type="button" onClick={onOpenGenerateModal} disabled={Boolean(processing)} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#a93226] px-4 text-sm font-bold text-white hover:bg-[#8f2b22] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a93226]">
                {processing === 'generate' ? 'Membentuk bagan...' : 'Generate semua bagan'}
            </button>
        );
    } else if (hasScheduleWork) {
        decisionTitle = `${formatNumber(workflow.total_unscheduled_matches)} partai belum mendapat slot`;
        decisionDetail = 'Ini hambatan utama. Atur sesi dan lapangan sampai seluruh partai memiliki waktu.';
        decisionAction = (
            <Link href={`/admin/pertandingan/jadwal${eventQuery}`} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#a93226] px-4 text-sm font-bold text-white hover:bg-[#8f2b22] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a93226]">
                Selesaikan jadwal
            </Link>
        );
    } else if (isPublished && canManageDrawing) {
        decisionTitle = 'Bagan dan jadwal sudah dipublikasikan';
        decisionDetail = 'Mulai pertandingan saat perangkat lapangan telah siap.';
        decisionAction = (
            <button type="button" onClick={() => onPostAction('/admin/pertandingan/drawing/start', {}, 'start')} disabled={Boolean(processing)} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#a93226] px-4 text-sm font-bold text-white hover:bg-[#8f2b22] disabled:opacity-60">
                Mulai pertandingan
            </button>
        );
    } else if (isInProgress && canManageDrawing) {
        decisionTitle = 'Pertandingan sedang berlangsung';
        decisionDetail = 'Selesaikan event setelah seluruh hasil pertandingan dikunci.';
        decisionAction = (
            <button type="button" onClick={() => onPostAction('/admin/pertandingan/drawing/complete', {}, 'complete')} disabled={Boolean(processing)} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
                Selesaikan event
            </button>
        );
    } else if (!isCompleted && canManageDrawing && workflow.generated_categories > 0) {
        decisionTitle = 'Bagan dan jadwal siap diperiksa akhir';
        decisionDetail = 'Publikasikan untuk mengunci susunan sebelum dipakai di lapangan.';
        decisionAction = (
            <button type="button" onClick={() => onPostAction('/admin/pertandingan/drawing/publish', {}, 'publish')} disabled={Boolean(processing)} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200">
                Publikasikan bagan
            </button>
        );
    }

    return (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900" aria-labelledby="drawing-progress-title">
            <div className="grid lg:grid-cols-[minmax(0,1fr)_320px]">
                <div className="p-4 sm:p-5">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <h2 id="drawing-progress-title" className="text-sm font-extrabold text-slate-950 dark:text-white">Progres operasional</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {settings.match_duration_minutes || 0} menit per partai, {settings.courts_count || 0} lapangan, {settings.sessions_count || 0} sesi
                        </p>
                    </div>
                    <ol className="mt-2 grid divide-y divide-slate-100 dark:divide-slate-800 sm:grid-cols-2 sm:gap-x-6 sm:divide-y-0 xl:grid-cols-4">
                        {stages.map((stage) => <Stage key={stage.label} {...stage} />)}
                    </ol>
                    <dl className="mt-2 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 dark:border-slate-700 dark:bg-slate-700 sm:grid-cols-4">
                        {[
                            ['Kategori siap', workflow.ready_categories],
                            ['Bagan dibuat', workflow.generated_categories],
                            ['Partai terjadwal', workflow.total_scheduled_matches],
                            ['Belum terjadwal', workflow.total_unscheduled_matches],
                        ].map(([label, value]) => (
                            <div key={label} className="bg-slate-50 px-3 py-3 dark:bg-slate-800/80">
                                <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
                                <dd className="mt-1 text-lg font-extrabold tabular-nums text-slate-950 dark:text-white">{formatNumber(value)}</dd>
                            </div>
                        ))}
                    </dl>
                </div>

                <div className={`border-t p-4 sm:p-5 lg:border-l lg:border-t-0 ${hasScheduleWork ? 'border-rose-200 bg-rose-50/70 dark:border-rose-900/50 dark:bg-rose-950/20' : 'border-slate-200 bg-[#fbf8f3] dark:border-slate-800 dark:bg-slate-950/40'}`}>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Langkah berikutnya</p>
                    <h3 className="mt-2 text-base font-extrabold leading-snug text-slate-950 dark:text-white">{decisionTitle}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{decisionDetail}</p>
                    <div className="mt-4">{decisionAction}</div>

                    {canManageDrawing && (
                        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-current/10 pt-3 text-xs font-semibold">
                            {isPublished && (
                                <button type="button" onClick={() => onPostAction('/admin/pertandingan/drawing/unpublish', {}, 'unpublish')} disabled={Boolean(processing)} className="min-h-11 text-amber-800 underline-offset-4 hover:underline dark:text-amber-300">Buka publikasi</button>
                            )}
                            {(isInProgress || isCompleted) && (
                                <button type="button" onClick={onResetCompetition} disabled={Boolean(processing)} className="min-h-11 text-rose-700 underline-offset-4 hover:underline dark:text-rose-300">Reset pertandingan</button>
                            )}
                            {workflow.generated_categories > 0 && (
                                <button type="button" onClick={onResetDraft} disabled={Boolean(processing)} className="min-h-11 text-rose-700 underline-offset-4 hover:underline dark:text-rose-300">Reset draft</button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
});

export default DrawingWorkflowCard;
