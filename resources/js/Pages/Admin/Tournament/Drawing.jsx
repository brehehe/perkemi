import AdminLayout from '@/Layouts/AdminLayout';
import { Deferred, Head, router } from '@inertiajs/react';
import { useCallback, useEffect, useState } from 'react';

import DrawingBracketView, { EmptyState } from './Partials/DrawingBracketView';
import DrawingCategoryDetailHeader from './Partials/DrawingCategoryDetailHeader';
import DrawingCategorySidebar from './Partials/DrawingCategorySidebar';
import DrawingHeader from './Partials/DrawingHeader';
import DrawingModals from './Partials/DrawingModals';
import DrawingScheduleBanner from './Partials/DrawingScheduleBanner';
import DrawingSkeleton, { BracketViewSkeleton } from './Partials/DrawingSkeleton';
import DrawingWorkflowCard from './Partials/DrawingWorkflowCard';

function DrawingLoadError() {
    return (
        <section className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-950 dark:border-rose-900/60 dark:bg-rose-950/20 dark:text-rose-100" role="alert">
            <h2 className="text-sm font-bold">Data drawing belum dapat dimuat</h2>
            <p className="mt-1 text-sm text-rose-800 dark:text-rose-300">
                Periksa koneksi lalu coba muat ulang data operasional tanpa meninggalkan halaman ini.
            </p>
            <button
                type="button"
                onClick={() => router.reload({ only: ['drawingBoard'] })}
                className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
            >
                Coba lagi
            </button>
        </section>
    );
}

function DrawingBoard({ activeEvent, board, canManageDrawing }) {
    const {
        categories = [],
        selectedCategoryData = null,
        ageCategories = [],
        selectedCategory = null,
        drawing = null,
        matches = [],
        scheduleCourts = [],
        scheduleSessions = [],
        workflow = {},
        settings = {},
    } = board || {};

    const [processing, setProcessing] = useState('');
    const [generateModalOpen, setGenerateModalOpen] = useState(false);
    const [matchDuration, setMatchDuration] = useState(
        settings?.match_duration_minutes ? Math.max(1, Number(settings.match_duration_minutes)) : 7,
    );
    const [resetConfirmation, setResetConfirmation] = useState(null);
    const [resetError, setResetError] = useState('');
    const [actionError, setActionError] = useState('');
    const [pendingCategory, setPendingCategory] = useState(null);
    const [failedCategory, setFailedCategory] = useState(null);
    const [redraw, setRedraw] = useState(null);
    const category = categories.find((item) => item.id === selectedCategory) || selectedCategoryData;
    const [selectedFormat, setSelectedFormat] = useState(drawing?.format || category?.format || '');

    useEffect(() => {
        setSelectedFormat(drawing?.format || category?.format || '');
    }, [category?.id, category?.format, drawing?.format]);

    const isPublished = workflow?.status === 'published';
    const isInProgress = workflow?.status === 'in_progress';
    const isCompleted = workflow?.status === 'completed';
    const isLocked = isPublished || isInProgress || isCompleted;
    const eventQuery = activeEvent?.id ? `?event_id=${activeEvent.id}` : '';

    const handleSelectCategory = useCallback((categoryId) => {
        if (processing || pendingCategory || categoryId === selectedCategory) return;

        const fail = () => {
            setFailedCategory(categoryId);
            return false;
        };

        router.get('/admin/pertandingan/drawing', { event_id: activeEvent?.id, category: categoryId }, {
            only: ['selectedCategory', 'drawingBoard'],
            preserveScroll: true,
            preserveState: true,
            showProgress: false,
            onStart: () => {
                setPendingCategory(categoryId);
                setFailedCategory(null);
                setActionError('');
            },
            onSuccess: (page) => {
                if (page.props.drawingBoard?.selectedCategory !== categoryId) fail();
            },
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
            onFinish: () => setPendingCategory(null),
        });
    }, [activeEvent?.id, pendingCategory, processing, selectedCategory]);

    const runPost = (url, data, key) => {
        if (!canManageDrawing || processing || pendingCategory) return;

        setActionError('');
        const fail = () => {
            setActionError('Hasil tindakan belum dapat dikonfirmasi. Muat ulang bagan sebelum mengulang.');
            return false;
        };
        router.post(url, { event_id: activeEvent?.id, ...data }, {
            only: ['selectedCategory', 'drawingBoard', 'errors', 'flash'],
            preserveScroll: true,
            onStart: () => setProcessing(key),
            onSuccess: () => {
                setGenerateModalOpen(false);
                setRedraw(null);
            },
            onError: (errors) => setActionError(Object.values(errors).flat()[0] || 'Perubahan bagan gagal disimpan.'),
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
            onFinish: () => setProcessing(''),
        });
    };

    const post = (url, data, key) => {
        if (key === 'category' && drawing && drawing.status !== 'skipped') {
            setActionError('');
            setRedraw({ url, data });
            return;
        }
        runPost(url, data, key);
    };

    const confirmReset = () => {
        if (!canManageDrawing || !resetConfirmation || processing || pendingCategory) {
            return;
        }

        const competition = resetConfirmation === 'competition';
        setProcessing(competition ? 'reset-competition' : 'reset');
        setResetError('');

        const options = {
            only: ['selectedCategory', 'drawingBoard', 'errors', 'flash'],
            preserveScroll: true,
            onSuccess: () => setResetConfirmation(null),
            onError: (errors) => setResetError(Object.values(errors).flat().join(' ')),
            onNetworkError: () => {
                setResetError('Hasil reset belum dapat dikonfirmasi. Muat ulang bagan sebelum mengulang.');
                return false;
            },
            onFinish: () => setProcessing(''),
        };

        if (competition) {
            router.post('/admin/pertandingan/drawing/reset-competition', { event_id: activeEvent.id }, options);
            return;
        }

        router.delete('/admin/pertandingan/drawing/reset', { ...options, data: { event_id: activeEvent.id } });
    };

    return (
        <div className="space-y-5">
            <DrawingWorkflowCard
                workflow={workflow}
                settings={settings}
                activeEvent={activeEvent}
                canManageDrawing={canManageDrawing}
                processing={processing || (pendingCategory ? 'category-loading' : '')}
                isLocked={isLocked}
                isPublished={isPublished}
                isInProgress={isInProgress}
                isCompleted={isCompleted}
                onOpenGenerateModal={() => {
                    setActionError('');
                    setMatchDuration(settings.match_duration_minutes || 7);
                    setGenerateModalOpen(true);
                }}
                onPostAction={post}
                onResetCompetition={() => {
                    setResetError('');
                    setResetConfirmation('competition');
                }}
                onResetDraft={() => {
                    setResetError('');
                    setResetConfirmation('draft');
                }}
            />

            {actionError && !generateModalOpen && !redraw && (
                <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">{actionError}</p>
            )}
            <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
                <DrawingCategorySidebar
                    categories={categories}
                    ageCategories={ageCategories}
                    selectedCategory={selectedCategory}
                    selectionBusy={Boolean(processing || pendingCategory)}
                    onSelectCategory={handleSelectCategory}
                />

                {pendingCategory ? <BracketViewSkeleton /> : (
                    <section aria-label="Bagan kategori terpilih" className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
                        {failedCategory && (
                            <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
                                Kategori belum dapat dimuat.
                                <button type="button" className="min-h-9 font-semibold underline underline-offset-4" onClick={() => handleSelectCategory(failedCategory)}>Coba lagi</button>
                            </div>
                        )}
                        {category ? (
                            <>
                                <DrawingCategoryDetailHeader
                                    category={category}
                                    drawing={drawing}
                                    matches={matches}
                                    selectedFormat={selectedFormat}
                                    setSelectedFormat={setSelectedFormat}
                                    canManageDrawing={canManageDrawing}
                                    isLocked={isLocked}
                                    processing={processing}
                                    onPost={post}
                                />
                                <DrawingBracketView
                                    category={category}
                                    drawing={drawing}
                                    matches={matches}
                                    activeEvent={activeEvent}
                                    canManageDrawing={canManageDrawing}
                                    isLocked={isLocked}
                                />
                            </>
                        ) : (
                            <EmptyState
                                icon="fa-list-check"
                                title="Nomor pertandingan belum tersedia"
                                description="Aktifkan nomor pertandingan pada Detail Event sebelum menyusun bagan."
                            />
                        )}
                    </section>
                )}
            </div>

            <DrawingScheduleBanner
                workflow={workflow}
                scheduleCourts={scheduleCourts}
                scheduleSessions={scheduleSessions}
                eventQuery={eventQuery}
            />

            <DrawingModals
                generateModalOpen={generateModalOpen}
                setGenerateModalOpen={setGenerateModalOpen}
                matchDuration={matchDuration}
                setMatchDuration={setMatchDuration}
                settings={settings}
                activeEvent={activeEvent}
                processing={processing}
                resetConfirmation={resetConfirmation}
                setResetConfirmation={setResetConfirmation}
                actionError={actionError}
                redrawCategoryName={redraw ? category?.name : null}
                onCancelRedraw={() => setRedraw(null)}
                onConfirmRedraw={() => {
                    if (redraw) runPost(redraw.url, redraw.data, 'category');
                }}
                resetError={resetError}
                confirmReset={confirmReset}
                onGenerate={(duration) => post('/admin/pertandingan/drawing/generate', { match_duration_minutes: duration }, 'generate')}
            />
        </div>
    );
}

export default function TournamentDrawing({
    activeEvent,
    drawingBoard = null,
    selectedCategory = null,
    canManageDrawing = false,
}) {
    return (
        <AdminLayout title="Drawing & Bagan Pertandingan">
            <Head title="Drawing Pertandingan | Smart Perkemi" />
            <div className="space-y-5 font-sans">
                <DrawingHeader
                    activeEvent={activeEvent}
                    selectedCategory={selectedCategory}
                />

                {!activeEvent ? (
                    <EmptyState
                        icon="fa-calendar-xmark"
                        title="Event belum dipilih"
                        description="Pilih event agar pemeriksaan peserta dan drawing dapat dijalankan."
                    />
                ) : (
                    <Deferred
                        data="drawingBoard"
                        fallback={<DrawingSkeleton />}
                        rescue={<DrawingLoadError />}
                    >
                        {drawingBoard ? (
                            <DrawingBoard
                                key={activeEvent.id}
                                activeEvent={activeEvent}
                                board={drawingBoard}
                                canManageDrawing={canManageDrawing}
                            />
                        ) : <DrawingLoadError />}
                    </Deferred>
                )}
            </div>
        </AdminLayout>
    );
}
