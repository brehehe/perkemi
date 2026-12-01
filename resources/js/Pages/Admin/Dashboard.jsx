import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Deferred, Head, router, WhenVisible } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import DashboardHeroHeader from './Dashboard/Partials/DashboardHeroHeader';
import DashboardDecisionPanel from './Dashboard/Partials/DashboardDecisionPanel';
import DashboardKpiStats from './Dashboard/Partials/DashboardKpiStats';
import DashboardEventCatalog from './Dashboard/Partials/DashboardEventCatalog';
import DashboardRecentRegistrations from './Dashboard/Partials/DashboardRecentRegistrations';
import DashboardLeaderboardAndSchedule from './Dashboard/Partials/DashboardLeaderboardAndSchedule';
import DashboardParticipationAndFeed from './Dashboard/Partials/DashboardParticipationAndFeed';
import DashboardRegistrationDetailModal from './Dashboard/Partials/DashboardRegistrationDetailModal';
import DashboardSkeleton, { DashboardDetailSkeleton, DashboardTableSkeleton } from './Dashboard/Partials/DashboardSkeleton';

const emptyRegistrations = { data: [], links: [], from: 1, to: 1, total: 0, current_page: 1, last_page: 1 };

const formatRupiah = (value) => new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
}).format(value || 0);

const formatEventDates = (startDate, endDate) => {
    if (!startDate && !endDate) return 'Jadwal belum ditentukan';

    const start = new Date(`${startDate || endDate}T00:00:00`);
    const end = new Date(`${endDate || startDate}T00:00:00`);
    const fullDate = { day: 'numeric', month: 'short', year: 'numeric' };

    if (!startDate || !endDate || startDate === endDate) {
        return start.toLocaleDateString('id-ID', fullDate);
    }

    const formatter = new Intl.DateTimeFormat('id-ID', fullDate);
    return end < start ? `${formatter.format(start)}–${formatter.format(end)}` : formatter.formatRange(start, end);
};

function DashboardLoadError({ title, onRetry, pending = false }) {
    return (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-5 dark:border-rose-900/60 dark:bg-rose-950/30" role="alert">
            <h2 className="text-sm font-bold text-rose-900 dark:text-rose-100">{title}</h2>
            <button
                type="button"
                onClick={onRetry}
                disabled={pending}
                className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-rose-700 px-4 text-sm font-bold text-white hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2 disabled:opacity-60"
            >
                {pending ? 'Memuat…' : 'Coba lagi'}
            </button>
        </div>
    );
}

function DashboardVisibleSection({ data, value, buffer, fallback, errorTitle, children }) {
    const [failed, setFailed] = useState(false);
    const [retrying, setRetrying] = useState(false);
    const handleFailure = () => {
        setFailed(true);
        return false;
    };
    const requestOptions = {
        onNetworkError: handleFailure,
        onHttpException: (response) => response.status >= 500 ? handleFailure() : undefined,
        onSuccess: (page) => setFailed(page.props[data] === undefined),
    };

    if (value !== undefined) return children;

    if (failed) {
        return (
            <DashboardLoadError
                title={errorTitle}
                pending={retrying}
                onRetry={() => router.reload({
                    ...requestOptions,
                    only: [data],
                    onStart: () => setRetrying(true),
                    onFinish: () => setRetrying(false),
                })}
            />
        );
    }

    return <WhenVisible data={data} buffer={buffer} fallback={fallback} params={requestOptions}>{fallback}</WhenVisible>;
}

export default function Dashboard({
    dashboardSummary,
    dashboardDetail,
    latestRegistrations,
    filters = {},
    activeEvent = null,
    eventOptions = [],
    canViewAllEvents = false,
    realtime = null,
    auth = {},
}) {
    const [searchTerm, setSearchTerm] = useState(filters.search || '');
    const [selectedRegistration, setSelectedRegistration] = useState(null);
    const [liveStatus, setLiveStatus] = useState(realtime ? 'Menunggu pembaruan' : 'Mode ringkasan');
    const [isEventSwitching, setIsEventSwitching] = useState(false);
    const [eventSwitchFailed, setEventSwitchFailed] = useState(false);
    const [isUpdatingRegistrations, setIsUpdatingRegistrations] = useState(false);
    const [registrationError, setRegistrationError] = useState(false);
    const refreshTimerRef = useRef(null);
    const realtimeRequestRef = useRef(null);
    const registrationRequestRef = useRef(false);
    const isEventMode = Boolean(activeEvent);
    const eventId = activeEvent?.id || (canViewAllEvents ? 'all' : '');

    useEffect(() => {
        setSearchTerm(filters.search || '');
    }, [filters.search]);

    const dashboardParams = (overrides = {}) => ({
        search: searchTerm || undefined,
        event_id: eventId || undefined,
        ...overrides,
    });

    const loadRegistrations = (params) => {
        if (registrationRequestRef.current) return;

        const handleFailure = () => {
            setRegistrationError(true);
            return false;
        };

        router.get('/admin/dashboard', params, {
            only: ['latestRegistrations', 'filters'],
            preserveScroll: true,
            preserveState: true,
            replace: true,
            showProgress: false,
            onStart: () => {
                registrationRequestRef.current = true;
                realtimeRequestRef.current?.cancel();
                setRegistrationError(false);
                setSelectedRegistration(null);
                setIsUpdatingRegistrations(true);
            },
            onNetworkError: handleFailure,
            onHttpException: (response) => response.status >= 500 ? handleFailure() : undefined,
            onFinish: () => {
                registrationRequestRef.current = false;
                setIsUpdatingRegistrations(false);
            },
        });
    };

    const handleSearch = (event) => {
        event.preventDefault();
        loadRegistrations(dashboardParams({ page: undefined }));
    };

    const handleSearchReset = () => {
        setSearchTerm('');
        loadRegistrations(dashboardParams({ search: undefined, page: undefined }));
    };

    const handlePageChange = (page) => loadRegistrations(dashboardParams({ search: filters.search || undefined, page }));
    const handleRegistrationRefresh = () => handlePageChange(latestRegistrations?.current_page);

    const handleEventSwitchFailure = () => {
        setEventSwitchFailed(true);
        return false;
    };

    const eventVisitOptions = {
        showProgress: false,
        onStart: () => {
            window.clearTimeout(refreshTimerRef.current);
            setSelectedRegistration(null);
            setEventSwitchFailed(false);
            setIsEventSwitching(true);
        },
        onNetworkError: handleEventSwitchFailure,
        onHttpException: (response) => response.status >= 500 ? handleEventSwitchFailure() : undefined,
        onFinish: () => setIsEventSwitching(false),
    };

    const handleEventChange = (nextEventId) => router.get('/admin/dashboard', { event_id: nextEventId || 'all' }, {
        ...eventVisitOptions,
        replace: true,
    });

    const hasSummary = dashboardSummary !== undefined;
    const hasDetail = dashboardDetail !== undefined;
    const hasRegistrations = latestRegistrations !== undefined;

    useEffect(() => {
        if (isEventSwitching) return undefined;

        if (!window.Echo || !realtime?.channel || !realtime?.event) {
            setLiveStatus(realtime ? 'Pembaruan manual' : 'Mode ringkasan');
            return undefined;
        }

        const channel = window.Echo.channel(realtime.channel);
        const refreshDashboard = () => {
            window.clearTimeout(refreshTimerRef.current);
            refreshTimerRef.current = window.setTimeout(() => {
                const only = [];
                if (hasSummary) only.push('dashboardSummary');
                if (hasDetail) only.push('dashboardDetail');
                if (hasRegistrations && !registrationRequestRef.current) only.push('latestRegistrations');
                if (!only.length || realtimeRequestRef.current) return;

                router.reload({
                    only,
                    onCancelToken: (token) => { realtimeRequestRef.current = token; },
                    onStart: () => setLiveStatus('Menyinkronkan'),
                    onSuccess: (page) => setLiveStatus(page.rescuedProps?.length ? 'Pembaruan tertunda' : 'Tersinkron'),
                    onNetworkError: () => {
                        setLiveStatus('Pembaruan tertunda');
                        return false;
                    },
                    onFinish: ({ cancelled, interrupted }) => {
                        realtimeRequestRef.current = null;
                        if (cancelled || interrupted) setLiveStatus('Terhubung langsung');
                    },
                });
            }, 180);
        };

        channel.listen(realtime.event, refreshDashboard);
        setLiveStatus('Terhubung langsung');

        return () => {
            window.clearTimeout(refreshTimerRef.current);
            realtimeRequestRef.current?.cancel();
            channel.stopListening(realtime.event);
            window.Echo.leave(realtime.channel);
        };
    }, [realtime?.channel, realtime?.event, isEventSwitching, hasSummary, hasDetail, hasRegistrations]);

    const feedItems = useMemo(() => (dashboardDetail?.latestActivities || []).map((activity, index) => {
        const isRegistration = activity.icon?.includes('user') || activity.title?.toLowerCase().includes('registrasi');

        return {
            id: index,
            title: activity.title,
            description: activity.desc,
            timestamp: activity.time || 'Baru saja',
            icon: <i className={`fa-solid ${isRegistration ? 'fa-user-check' : 'fa-medal'} text-xs text-white`} aria-hidden="true" />,
            iconBg: isRegistration ? 'bg-[#b42318]' : 'bg-amber-600',
        };
    }), [dashboardDetail?.latestActivities]);

    const maxAthletesInContingent = useMemo(() => Math.max(
        1,
        ...(dashboardDetail?.latestContingents || []).map((contingent) => contingent.athletes_count || 0),
    ), [dashboardDetail?.latestContingents]);

    const pageTitle = isEventMode ? `Dashboard Event | ${activeEvent.name}` : 'Dashboard Seluruh Event | Smart Perkemi';

    return (
        <AdminLayout auth={auth} title={pageTitle}>
            <Head title={pageTitle} />

            <DashboardHeroHeader
                isEventMode={isEventMode}
                activeEvent={activeEvent}
                eventOptions={eventOptions}
                canViewAllEvents={canViewAllEvents}
                liveStatus={liveStatus}
                handleEventChange={handleEventChange}
                formatEventDates={formatEventDates}
                isEventSwitching={isEventSwitching}
            />

            {eventSwitchFailed && (
                <p role="alert" className="mb-4 text-sm text-rose-700 dark:text-rose-300">
                    Event belum dapat dibuka. Pilih event kembali untuk mencoba lagi.
                </p>
            )}

            {isEventSwitching ? (
                <DashboardSkeleton />
            ) : (
                <div key={eventId}>
                    <Deferred
                        data="dashboardSummary"
                        fallback={eventSwitchFailed ? (
                            <DashboardLoadError
                                title="Ringkasan belum dapat dimuat"
                                onRetry={() => router.reload({ only: ['dashboardSummary'] })}
                            />
                        ) : <DashboardSkeleton />}
                        rescue={({ reloading }) => (
                            <DashboardLoadError
                                title="Ringkasan belum dapat dimuat"
                                pending={reloading}
                                onRetry={() => router.reload({ only: ['dashboardSummary'] })}
                            />
                        )}
                    >
                        {dashboardSummary && (
                            <>
                                <DashboardDecisionPanel
                                    focus={dashboardSummary.operations?.focus}
                                    operations={dashboardSummary.operations}
                                    isEventMode={isEventMode}
                                    eventVisitOptions={eventVisitOptions}
                                />
                                <DashboardKpiStats
                                    isEventMode={isEventMode}
                                    stats={dashboardSummary.stats}
                                    eventCount={eventOptions.length}
                                    medalStats={dashboardSummary.medalStats}
                                    statusBreakdown={dashboardSummary.statusBreakdown}
                                />
                                {!isEventMode && (
                                    <DashboardEventCatalog
                                        events={dashboardSummary.operations?.events || []}
                                        formatEventDates={formatEventDates}
                                        eventVisitOptions={eventVisitOptions}
                                    />
                                )}
                            </>
                        )}
                    </Deferred>

                    <DashboardVisibleSection data="latestRegistrations" value={latestRegistrations} buffer={240} fallback={<DashboardTableSkeleton />} errorTitle="Registrasi belum dapat dimuat">
                        <DashboardRecentRegistrations
                            isEventMode={isEventMode}
                            activeEvent={activeEvent}
                            latestRegistrations={latestRegistrations || emptyRegistrations}
                            searchTerm={searchTerm}
                            setSearchTerm={setSearchTerm}
                            handleSearch={handleSearch}
                            handleSearchReset={handleSearchReset}
                            handlePageChange={handlePageChange}
                            setSelectedRegistration={setSelectedRegistration}
                            formatRupiah={formatRupiah}
                            onRefresh={handleRegistrationRefresh}
                            isUpdating={isUpdatingRegistrations}
                            hasError={registrationError}
                            appliedSearch={filters.search || ''}
                        />
                    </DashboardVisibleSection>

                    <DashboardVisibleSection data="dashboardDetail" value={dashboardDetail} buffer={160} fallback={<DashboardDetailSkeleton />} errorTitle="Detail operasional belum dapat dimuat">
                        {dashboardDetail && (
                            <>
                                <DashboardLeaderboardAndSchedule
                                    isEventMode={isEventMode}
                                    activeEvent={activeEvent}
                                    medalDistribution={dashboardDetail.medalDistribution}
                                    todaySchedules={dashboardDetail.todaySchedules}
                                />
                                <DashboardParticipationAndFeed
                                    latestContingents={dashboardDetail.latestContingents}
                                    maxAthletesInContingent={maxAthletesInContingent}
                                    feedItems={feedItems}
                                />
                            </>
                        )}
                    </DashboardVisibleSection>

                    <DashboardRegistrationDetailModal
                        selectedRegistration={selectedRegistration}
                        onClose={() => setSelectedRegistration(null)}
                        formatRupiah={formatRupiah}
                    />
                </div>
            )}
        </AdminLayout>
    );
}
