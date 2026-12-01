import React, { useState, useRef, useEffect } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Button, Input, Combobox, Modal } from '@/Components/UI';
import Skeleton from '@/Components/UI/Feedback/Skeleton';
import { eventDetailTabs, eventDetailTabProps } from './eventDetailTabs';
import ActionMenuDropdown from '@/Components/UI/Elements/ActionMenuDropdown';

// Extracted Tab Components
import AgeCategoriesTab from './Tabs/AgeCategoriesTab';
import ParticipantRulesForm from './ParticipantRulesForm';
import CourtsTab from './Tabs/CourtsTab';
import MatchesTab from './Tabs/MatchesTab';
import TournamentTab from './Tabs/TournamentTab';
import RundownTab from './Tabs/RundownTab';
import RefereesTab from './Tabs/RefereesTab';
import ArbitrationTab from './ArbitrationTab';
import ClerksTab from './Tabs/ClerksTab';
import FieldCoordinatorsTab from './Tabs/FieldCoordinatorsTab';
import InfoTab from './Tabs/InfoTab';
import DatesTab from './Tabs/DatesTab';
import FeesTab from './Tabs/FeesTab';
import FestivalRulesTab from './Tabs/FestivalRulesTab';
import EventDataSyncForm from './EventDataSyncForm';
import TransferAssignmentModal from './Tabs/TransferAssignmentModal';
import OfficialsRosterTab from './Tabs/OfficialsRosterTab';

export default function EventDetail({
    event = {},
    activeTab = 'info',
    counts = {
        age_categories: 0,
        courts: 0,
        match_categories: 0,
        rundowns: 0,
        referees: 0,
        clerks: 0,
        field_coordinators: 0,
    },
    tournamentSummary = {
        status: 'draft',
        generated_categories: 0,
        skipped_categories: 0,
        total_matches: 0,
        match_sessions: 0,
    },
    ageCategories = [],
    courts = [],
    matchCategories = [],
    rundowns = [],
    allEvents = [],
    kyus = [],
    weightClasses = [],
    paymentMethods = [],
    referees = [],
    eventReferees = [],
    clerks = [],
    eventClerks = [],
    fieldCoordinators = [],
    eventFieldCoordinators = [],
    arbitrators = [],
    eventArbitrators = [],
    users = [],
    eventUsers = [],
    arbitrationSummary = {},
    arbitrationPersonnel = [],
    arbitrationRoleUsers = [],
}) {
    const [pendingTab, setPendingTab] = useState(null);
    const navigationRequest = useRef(null);

    useEffect(() => {
        const start = router.on('start', ({ detail: { visit } }) => {
            const { pathname, searchParams } = visit.url;
            const tab = searchParams.get('tab');
            if (visit.method !== 'get' || pathname !== '/admin/master/event/detail'
                || searchParams.get('event_id') !== event.id || !tab || tab === activeTab) return;

            navigationRequest.current = visit.url.href;
            setPendingTab(tab);
        });
        const finish = router.on('finish', ({ detail: { visit } }) => {
            if (navigationRequest.current !== visit.url.href) return;
            navigationRequest.current = null;
            setPendingTab(null);
        });

        return () => { start(); finish(); };
    }, [activeTab, event.id]);

    const handleTabChange = (tab) => {
        if (tab === activeTab) return;
        router.get('/admin/master/event/detail', { event_id: event.id, tab }, {
            only: eventDetailTabProps(tab),
            preserveState: true,
            preserveScroll: true,
        });
    };

    // ══════════════════════════════════════════════════════════════
    // ARBITRATOR STATE & HANDLERS (for ArbitrationTab)
    // ══════════════════════════════════════════════════════════════
    const [isArbitratorModalOpen, setIsArbitratorModalOpen] = useState(false);
    const [editingArbitrator, setEditingArbitrator] = useState(null);
    const [arbitratorSearch, setArbitratorSearch] = useState('');

    const arbitratorRoleOptions = [
        { value: 'Arbitrase Pertandingan', label: 'Arbitrase Pertandingan' },
        { value: 'Ketua Dewan Wasit', label: 'Ketua Dewan Wasit' },
        { value: 'Dewan Wasit', label: 'Dewan Wasit' },
        { value: 'Wasit Utama', label: 'Wasit Utama' },
        { value: 'Juri', label: 'Juri' },
        { value: 'Panitera', label: 'Panitera' },
        { value: 'Pengawas Pertandingan', label: 'Pengawas Pertandingan' },
    ];

    const refereeRoleOptions = [
        { value: 'referee', label: 'Wasit & Juri Pertandingan' },
        { value: 'head_referee', label: 'Ketua / Dewan Wasit' },
        { value: 'tatami_manager', label: 'Manager Tatami' },
        { value: 'line_judge', label: 'Juri Garis' },
        { value: 'arbitrator', label: 'Komisi Arbitrase' },
    ];

    const fieldCoordinatorAreaOptions = [
        { value: 'koordinator_pertandingan', label: 'Koordinator Pertandingan' },
        { value: 'wakil_koordinator_pertandingan', label: 'Wakil Koordinator Pertandingan' },
        { value: 'koordinator_court', label: 'Koordinator Court' },
        { value: 'court', label: 'Koordinator Lapangan / Court' },
        { value: 'chief', label: 'Koordinator Utama' },
        { value: 'logistics', label: 'Koordinator Logistik' },
        { value: 'liaison', label: 'Liaison / Penghubung' },
        { value: 'general', label: 'Koordinator Umum' },
    ];

    const arbitratorOptions = arbitrators.map((arb) => ({
        value: arb.id,
        label: arb.name,
        sublabel: [arb.certification_level, arb.dan_grade, arb.region].filter(Boolean).join(' · '),
    }));

    const arbitratorAssignmentForm = useForm({ arbitrator_id: '', role: 'Arbitrase Pertandingan' });
    const arbitratorForm = useForm({
        name: '',
        gender: 'male',
        dan_grade: '',
        certification_level: '',
        license_number: '',
        region: '',
        phone: '',
        email: '',
        password: '',
        password_confirmation: '',
        role: 'Arbitrase Pertandingan',
    });

    const submitArbitratorAssignment = (e) => {
        e.preventDefault();
        arbitratorAssignmentForm.post(`/admin/master/event/${event.id}/arbitrator`, {
            preserveScroll: true,
            onSuccess: () => arbitratorAssignmentForm.setData({ arbitrator_id: '', role: 'Arbitrase Pertandingan' }),
        });
    };

    const openCreateArbitratorModal = () => {
        setEditingArbitrator(null);
        arbitratorForm.reset();
        arbitratorForm.clearErrors();
        arbitratorForm.setData({
            name: '',
            gender: 'male',
            dan_grade: '',
            certification_level: '',
            license_number: '',
            region: '',
            phone: '',
            email: '',
            password: '',
            password_confirmation: '',
            role: 'Arbitrase Pertandingan',
        });
        setIsArbitratorModalOpen(true);
    };

    const openEditArbitratorModal = (arb) => {
        setEditingArbitrator(arb);
        arbitratorForm.clearErrors();
        arbitratorForm.setData({
            name: arb.name || '',
            gender: arb.gender || 'male',
            dan_grade: arb.dan_grade || '',
            certification_level: arb.certification_level || '',
            license_number: arb.license_number || '',
            region: arb.region || '',
            phone: arb.phone || '',
            email: arb.email || '',
            password: '',
            password_confirmation: '',
            role: arb.role || 'Arbitrase Pertandingan',
        });
        setIsArbitratorModalOpen(true);
    };

    const submitArbitrator = (e) => {
        e.preventDefault();
        if (editingArbitrator) {
            arbitratorForm.put(`/admin/master/event/${event.id}/arbitrator/${editingArbitrator.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setIsArbitratorModalOpen(false);
                    setEditingArbitrator(null);
                    arbitratorForm.reset();
                },
            });
        } else {
            arbitratorForm.transform((data) => ({ ...data, create_new: true }));
            arbitratorForm.post(`/admin/master/event/${event.id}/arbitrator`, {
                preserveScroll: true,
                onSuccess: () => {
                    setIsArbitratorModalOpen(false);
                    arbitratorForm.reset();
                },
            });
        }
    };

    const removeEventArbitrator = (arbitrator) => {
        router.delete(`/admin/master/event/${event.id}/arbitrator/${arbitrator.id}`, { preserveScroll: true });
    };

    // ══════════════════════════════════════════════════════════════
    // UNIVERSAL TRANSFER STATE & HANDLERS (Arbitrase ⇄ Wasit ⇄ Koordinator)
    // ══════════════════════════════════════════════════════════════
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [transferTarget, setTransferTarget] = useState(null);

    const transferForm = useForm({
        source_category: 'referee',
        source_id: '',
        target_category: 'arbitrator',
        target_role: 'Arbitrase Pertandingan',
        gender: 'male',
        dan_grade: '',
        certification_level: '',
        license_number: '',
        detach_source: true,
    });

    const openTransferModal = (sourceCategory, sourcePerson) => {
        let defaultTargetCat = 'arbitrator';
        let defaultTargetRole = 'Arbitrase Pertandingan';

        if (sourceCategory === 'arbitrator') {
            defaultTargetCat = 'referee';
            defaultTargetRole = 'referee';
        } else if (sourceCategory === 'referee') {
            defaultTargetCat = 'arbitrator';
            defaultTargetRole = 'Arbitrase Pertandingan';
        } else if (sourceCategory === 'coordinator') {
            defaultTargetCat = 'arbitrator';
            defaultTargetRole = 'Arbitrase Pertandingan';
        }

        setTransferTarget({ sourceCategory, source: sourcePerson });
        transferForm.clearErrors();
        transferForm.setData({
            source_category: sourceCategory,
            source_id: sourcePerson.id,
            target_category: defaultTargetCat,
            target_role: defaultTargetRole,
            gender: sourcePerson.gender || 'male',
            dan_grade: sourcePerson.dan_grade || '',
            certification_level: sourcePerson.certification_level || '',
            license_number: sourcePerson.license_number || sourcePerson.coordinator_number || '',
            detach_source: true,
        });
        setIsTransferModalOpen(true);
    };

    const submitTransfer = (e) => {
        e.preventDefault();
        if (!transferTarget) return;

        transferForm.post(`/admin/master/event/${event.id}/transfer-official`, {
            preserveScroll: true,
            onSuccess: () => {
                setIsTransferModalOpen(false);
                setTransferTarget(null);
                transferForm.reset();
            },
        });
    };

    // ══════════════════════════════════════════════════════════════
    // EVENT PACKAGE IMPORT MODAL (from Header Sync Dropdown)
    // ══════════════════════════════════════════════════════════════
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const importFileInputRef = useRef(null);
    const importPackageForm = useForm({ package_file: null });

    const handleImportPackageSubmit = (e) => {
        e.preventDefault();
        if (!importPackageForm.data.package_file) return;

        importPackageForm.post('/admin/master/event/import-package', {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                setIsImportModalOpen(false);
                importPackageForm.reset();
                if (importFileInputRef.current) {
                    importFileInputRef.current.value = '';
                }
            },
        });
    };

    const syncMenuItems = [
        {
            label: 'Buka di Mode Event',
            description: `Beralih ke panel kerja fokus untuk ${event.name || 'event ini'}`,
            icon: <i className="fa-solid fa-right-to-bracket text-[#d4a843]" />,
            href: `/admin/event/${event.id}/enter`,
        },
        { divider: true },
        {
            label: 'Ekspor Paket Data (.json)',
            description: 'Unduh seluruh data pertandingan, nilai wasit, dan hasil juara event (.json)',
            icon: <i className="fa-solid fa-file-arrow-down text-amber-500" />,
            href: `/admin/master/event/${event.id}/export-package`,
            download: true,
            badge: 'JSON',
        },
        {
            label: 'Impor Data Offline (.json)',
            description: 'Unggah file paket JSON data event dari laptop lokal / offline',
            icon: <i className="fa-solid fa-cloud-arrow-up text-emerald-500" />,
            onClick: () => setIsImportModalOpen(true),
        },
        { divider: true },
        {
            label: 'Panel Sinkronisasi (Sync)',
            description: 'Buka pengaturan dan status sinkronisasi offline-online',
            icon: <i className="fa-solid fa-network-wired text-blue-500" />,
            onClick: () => handleTabChange('sync'),
        },
    ];

    return (
        <AdminLayout
            title={`Detail Event: ${event.name}`}
            breadcrumb={[
                { label: 'Master Data' },
                { label: 'Event & Kejuaraan', href: '/admin/master/event' },
                { label: event.name || 'Detail' },
            ]}
        >
            <Head title={`Detail Event: ${event.name}`} />

            <div className="space-y-6">
                {/* ════ EXECUTIVE OPERATIONAL HERO HEADER ════ */}
                <div className="rounded-2xl border border-[#ede9e1] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs p-5 md:p-6 transition-all">
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-2.5 max-w-3xl min-w-0 flex-1">
                            {/* Pre-title bar: Badges & status row */}
                            <div className="flex flex-wrap items-center gap-2">
                                {event.edition && (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60">
                                        {event.edition}
                                    </span>
                                )}
                                <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${event.is_active
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
                                            : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                                        }`}
                                >
                                    <span
                                        className={`size-1.5 rounded-full ${event.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                                            }`}
                                    />
                                    {event.is_active ? 'Aktif untuk Operasional' : 'Nonaktif'}
                                </span>
                                {event.status && (
                                    <span
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                                            event.status === 'completed'
                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
                                                : event.status === 'open_registration'
                                                ? 'bg-blue-50 text-blue-700 border border-blue-200/80 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60'
                                                : event.status === 'ongoing'
                                                ? 'bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60'
                                                : event.status === 'closed'
                                                ? 'bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60'
                                                : 'bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                                        }`}
                                    >
                                        {event.status === 'completed' && <i className="fa-solid fa-circle-check text-[9px]" />}
                                        {event.status === 'open_registration' && <span className="size-1.5 rounded-full bg-blue-500" />}
                                        {event.status === 'ongoing' && <span className="size-1.5 rounded-full bg-amber-500" />}
                                        {event.status === 'closed' && <i className="fa-solid fa-lock text-[8.5px]" />}
                                        {event.status === 'draft' && <i className="fa-solid fa-clock text-[8.5px]" />}
                                        <span>{event.status_label || event.status}</span>
                                    </span>
                                )}
                            </div>

                            <h1 className="font-sans text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                                {event.name}
                            </h1>

                            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                                {event.venue && (
                                    <span className="flex items-center gap-2">
                                        <i className="fa-solid fa-location-dot text-[#d4a843] text-xs" aria-hidden="true" />
                                        <span className="font-medium text-slate-700 dark:text-slate-300">
                                            {event.venue}
                                            {event.city ? `, ${event.city}` : ''}
                                        </span>
                                    </span>
                                )}
                                {(event.start_date || event.end_date) && (
                                    <span className="flex items-center gap-2">
                                        <i className="fa-regular fa-calendar text-[#d4a843] text-xs" aria-hidden="true" />
                                        <span className="font-medium text-slate-700 dark:text-slate-300">
                                            {event.start_date_formatted || event.start_date}
                                            {event.end_date ? ` – ${event.end_date_formatted || event.end_date}` : ''}
                                        </span>
                                    </span>
                                )}
                                {event.organizer && (
                                    <span className="flex items-center gap-2">
                                        <i className="fa-solid fa-shield-halved text-[#d4a843] text-xs" aria-hidden="true" />
                                        <span className="font-medium text-slate-700 dark:text-slate-300">{event.organizer}</span>
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto shrink-0">
                            <Link href="/admin/master/event">
                                <button
                                    type="button"
                                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#ede9e1] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 transition-all shadow-2xs cursor-pointer active:scale-95"
                                    title="Kembali ke Manajemen Event & Kejuaraan"
                                >
                                    <i className="fa-solid fa-arrow-left text-xs text-slate-500 dark:text-slate-400" aria-hidden="true" />
                                    <span>Daftar Event</span>
                                </button>
                            </Link>

                            <a
                                href={`/admin/master/event/${event.id}/arbitration/export`}
                                download
                                title="Export Excel lengkap seluruh tab menu event & arbitrase (11 Sheet Otomatis .xlsx)"
                                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white transition-all shadow-2xs cursor-pointer active:scale-95"
                            >
                                <i className="fa-solid fa-file-excel text-xs" aria-hidden="true" />
                                <span>Export Excel (.xlsx)</span>
                            </a>

                            <ActionMenuDropdown
                                label="Sinkron & Data"
                                theme="light"
                                menuHeader="Transfer Data & Sinkronisasi"
                                icon={<i className="fa-solid fa-arrows-rotate text-xs text-[#d4a843]" aria-hidden="true" />}
                                items={syncMenuItems}
                                className="shrink-0"
                            />
                        </div>
                    </div>
                </div>

                <dl className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-5 dark:border-slate-700 dark:bg-slate-900">
                    {[
                        ['Kelompok Umur', counts.age_categories],
                        ['Lapangan / Tatami', counts.courts],
                        ['Nomor Pertandingan', counts.match_categories],
                        ['Sesi Rundown', counts.rundowns],
                        ['Wasit & Juri', counts.referees],
                    ].map(([label, value]) => (
                        <div key={label} className="min-w-0 px-2 py-1">
                            <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</dt>
                            <dd className="text-xl font-bold tabular-nums">{value ?? 0}</dd>
                        </div>
                    ))}
                </dl>

                <label className="block max-w-md text-sm font-semibold lg:hidden">
                    Bagian Detail Event
                    <select value={pendingTab || activeTab} onChange={(change) => handleTabChange(change.target.value)}
                        className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                        {eventDetailTabs.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                        {activeTab === 'tournament' && <option value="tournament">Pertandingan & Drawing</option>}
                    </select>
                </label>

                {pendingTab && (
                    <section role="status" aria-busy="true" aria-label="Memuat bagian Detail Event"
                        className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-6">
                        <Skeleton className="h-6 w-48 motion-reduce:animate-none" />
                        <div className="grid gap-4 sm:grid-cols-2">
                            {[0, 1, 2, 3].map((row) => <Skeleton key={row} className="h-11 motion-reduce:animate-none" />)}
                        </div>
                    </section>
                )}
                <section aria-label={eventDetailTabs.find(({ id }) => id === activeTab)?.label || 'Pertandingan & Drawing'} hidden={Boolean(pendingTab)}>
                {/* ════ TAB CONTENT ROUTER ════ */}
                {activeTab === 'age_categories' && (
                    <AgeCategoriesTab event={event} ageCategories={ageCategories} />
                )}

                {activeTab === 'participant_rules' && (
                    <ParticipantRulesForm key={event.id} event={event} />
                )}

                {activeTab === 'courts' && (
                    <CourtsTab event={event} courts={courts} />
                )}

                {activeTab === 'matches' && (
                    <MatchesTab
                        event={event}
                        matchCategories={matchCategories}
                        ageCategories={ageCategories}
                        kyus={kyus}
                        weightClasses={weightClasses}
                    />
                )}

                {activeTab === 'tournament' && (
                    <TournamentTab event={event} tournamentSummary={tournamentSummary} />
                )}

                {activeTab === 'rundown' && (
                    <RundownTab event={event} rundowns={rundowns} courts={courts} />
                )}

                {activeTab === 'referees' && (
                    <RefereesTab
                        event={event}
                        referees={referees}
                        eventReferees={eventReferees}
                        openTransferModal={openTransferModal}
                    />
                )}

                {activeTab === 'arbitration' && (
                    <ArbitrationTab
                        event={event}
                        arbitrators={arbitrators}
                        eventArbitrators={eventArbitrators}
                        arbitratorOptions={arbitratorOptions}
                        arbitratorRoleOptions={arbitratorRoleOptions}
                        arbitratorAssignmentForm={arbitratorAssignmentForm}
                        submitArbitratorAssignment={submitArbitratorAssignment}
                        openCreateArbitratorModal={openCreateArbitratorModal}
                        openEditArbitratorModal={openEditArbitratorModal}
                        removeEventArbitrator={removeEventArbitrator}
                        openTransferModal={openTransferModal}
                        arbitratorSearch={arbitratorSearch}
                        setArbitratorSearch={setArbitratorSearch}
                    />
                )}

                {activeTab === 'officials_roster' && (
                    <OfficialsRosterTab
                        event={event}
                        arbitrationSummary={arbitrationSummary}
                        arbitrationPersonnel={arbitrationPersonnel}
                        arbitrationRoleUsers={arbitrationRoleUsers}
                        eventReferees={eventReferees}
                        eventArbitrators={eventArbitrators}
                    />
                )}

                {activeTab === 'clerks' && (
                    <ClerksTab
                        event={event}
                        clerks={clerks}
                        eventClerks={eventClerks}
                    />
                )}

                {activeTab === 'field_coordinators' && (
                    <FieldCoordinatorsTab
                        event={event}
                        fieldCoordinators={fieldCoordinators}
                        eventFieldCoordinators={eventFieldCoordinators}
                        courts={courts}
                        openTransferModal={openTransferModal}
                    />
                )}

                {activeTab === 'info' && (
                    <InfoTab
                        event={event}
                        allEvents={allEvents}
                        users={users}
                        eventUsers={eventUsers}
                    />
                )}

                {activeTab === 'dates' && (
                    <DatesTab event={event} />
                )}

                {activeTab === 'fees' && (
                    <FeesTab
                        event={event}
                        paymentMethods={paymentMethods}
                    />
                )}

                {activeTab === 'festival_rules' && (
                    <FestivalRulesTab event={event} />
                )}

                {activeTab === 'sync' && (
                    <EventDataSyncForm
                        event={event}
                        counts={counts}
                        tournamentSummary={tournamentSummary}
                    />
                )}
                </section>
            </div>

            {/* ════ MODALS ════ */}
            {/* Modal Impor Paket JSON Event (Header Dropdown Action) */}
            <Modal
                isOpen={isImportModalOpen}
                onClose={() => {
                    if (!importPackageForm.processing) {
                        setIsImportModalOpen(false);
                    }
                }}
                title="Impor Paket Data Event (.json)"
                description="Unggah file paket JSON data event yang diekspor dari sistem offline / laptop lokal ke server ini."
                footer={
                    <div className="flex items-center justify-end gap-2 w-full">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsImportModalOpen(false)}
                            disabled={importPackageForm.processing}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="primary"
                            onClick={handleImportPackageSubmit}
                            loading={importPackageForm.processing}
                            disabled={!importPackageForm.data.package_file || importPackageForm.processing}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                        >
                            <i className="fa-solid fa-cloud-arrow-up mr-1.5" />
                            Mulai Impor Data Event
                        </Button>
                    </div>
                }
            >
                <form onSubmit={handleImportPackageSubmit} className="space-y-4">
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                        <div className="flex items-start gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-black font-black">
                                <i className="fa-solid fa-triangle-exclamation" />
                            </span>
                            <div className="space-y-1">
                                <p className="font-bold text-sm text-amber-950 dark:text-amber-100">
                                    Perhatian Sinkronisasi Data Offline ⇄ Online:
                                </p>
                                <p className="leading-relaxed">
                                    Seluruh data pertandingan, atlet, kontingen, nilai wasit (5 juri), skor Randori, dan hasil juara dari file paket <code>.json</code> akan disinkronkan ke event <strong>{event.name}</strong> ini.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                            Pilih File Paket JSON (.json) <span className="text-red-500">*</span>
                        </label>
                        <input
                            ref={importFileInputRef}
                            type="file"
                            accept=".json,application/json"
                            disabled={importPackageForm.processing}
                            onChange={(e) => importPackageForm.setData('package_file', e.target.files?.[0] || null)}
                            className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer border border-slate-300 dark:border-slate-700 rounded-xl p-2 bg-slate-50 dark:bg-slate-900"
                        />
                        {importPackageForm.errors.package_file && (
                            <p className="mt-1.5 text-xs font-semibold text-red-600">{importPackageForm.errors.package_file}</p>
                        )}
                        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                            Ukuran maksimal 50 MB. Pastikan file merupakan hasil unduhan dari tombol <strong>Ekspor (.json)</strong>.
                        </p>
                    </div>
                </form>
            </Modal>

            {/* Modal Tambah / Edit Arbitrase (for ArbitrationTab) */}
            <Modal
                isOpen={isArbitratorModalOpen}
                onClose={() => {
                    setIsArbitratorModalOpen(false);
                    setEditingArbitrator(null);
                }}
                title={editingArbitrator ? 'Edit Data Arbitrase & Penugasan' : 'Tambah Personil Arbitrase Baru ke Event'}
                footer={
                    <>
                        <Button
                            variant="outline"
                            onClick={() => {
                                setIsArbitratorModalOpen(false);
                                setEditingArbitrator(null);
                            }}
                        >
                            Batal
                        </Button>
                        <Button onClick={submitArbitrator} loading={arbitratorForm.processing}>
                            {editingArbitrator ? 'Simpan Perubahan' : 'Simpan & Tugaskan'}
                        </Button>
                    </>
                }
            >
                <form onSubmit={submitArbitrator} className="space-y-4">
                    <Input
                        label="Nama Personil Arbitrase"
                        required
                        value={arbitratorForm.data.name}
                        onChange={(e) => arbitratorForm.setData('name', e.target.value)}
                        error={arbitratorForm.errors.name}
                        placeholder="Contoh: Sensei M. Djamhuri Djauhari"
                    />

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Combobox
                            label="Jenis Kelamin"
                            value={arbitratorForm.data.gender}
                            onChange={(val) => arbitratorForm.setData('gender', val)}
                            options={[
                                { value: 'male', label: 'Laki-laki' },
                                { value: 'female', label: 'Perempuan' },
                            ]}
                            clearable={false}
                            error={arbitratorForm.errors.gender}
                        />
                        <Combobox
                            label="Peran / Jabatan di Event"
                            value={arbitratorForm.data.role}
                            onChange={(value) => arbitratorForm.setData('role', value)}
                            options={arbitratorRoleOptions}
                            clearable={false}
                            error={arbitratorForm.errors.role}
                        />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                            label="Tingkatan Dan"
                            value={arbitratorForm.data.dan_grade}
                            onChange={(e) => arbitratorForm.setData('dan_grade', e.target.value)}
                            error={arbitratorForm.errors.dan_grade}
                            placeholder="Contoh: V DAN"
                        />
                        <Input
                            label="Tingkat Sertifikasi"
                            value={arbitratorForm.data.certification_level}
                            onChange={(e) => arbitratorForm.setData('certification_level', e.target.value)}
                            error={arbitratorForm.errors.certification_level}
                            placeholder="Contoh: Wasit Nasional / Dewan Arbitrase"
                        />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                            label="Nomor Lisensi / NIK PERKEMI"
                            value={arbitratorForm.data.license_number}
                            onChange={(e) => arbitratorForm.setData('license_number', e.target.value)}
                            error={arbitratorForm.errors.license_number}
                            placeholder="Contoh: 69.1.13.03.99.001"
                        />
                        <Input
                            label="Wilayah / Pengda / Kota"
                            value={arbitratorForm.data.region}
                            onChange={(e) => arbitratorForm.setData('region', e.target.value)}
                            error={arbitratorForm.errors.region}
                            placeholder="Contoh: Kabupaten Malang"
                        />
                    </div>

                    <Input
                        label="Nomor Telepon"
                        value={arbitratorForm.data.phone}
                        onChange={(e) => arbitratorForm.setData('phone', e.target.value)}
                        error={arbitratorForm.errors.phone}
                        placeholder="08xxxxxxxxxx"
                    />

                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
                        <strong>Akun login {editingArbitrator ? '(Opsional)' : 'opsional'}.</strong>{' '}
                        {editingArbitrator
                            ? 'Isi email untuk sinkronisasi akun login. Kosongkan kolom password jika tidak ingin mengubah password saat ini.'
                            : 'Isi email dan password agar Personil Arbitrase dapat login ke event ini.'}
                    </div>

                    <Input
                        label="Email Login"
                        type="email"
                        value={arbitratorForm.data.email}
                        onChange={(e) => arbitratorForm.setData('email', e.target.value)}
                        error={arbitratorForm.errors.email}
                        autoComplete="username"
                        placeholder="arbitrase@perkemi.id"
                    />

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                            label={editingArbitrator ? 'Password Baru (Kosongkan jika tetap)' : 'Password'}
                            type="password"
                            value={arbitratorForm.data.password}
                            onChange={(e) => arbitratorForm.setData('password', e.target.value)}
                            error={arbitratorForm.errors.password}
                            autoComplete="new-password"
                        />
                        <Input
                            label="Konfirmasi Password"
                            type="password"
                            value={arbitratorForm.data.password_confirmation}
                            onChange={(e) => arbitratorForm.setData('password_confirmation', e.target.value)}
                            autoComplete="new-password"
                        />
                    </div>
                </form>
            </Modal>

            {/* Modal Transfer Penugasan Universal (Arbitrase ⇄ Wasit ⇄ Koordinator) */}
            <TransferAssignmentModal
                isOpen={isTransferModalOpen}
                onClose={() => {
                    setIsTransferModalOpen(false);
                    setTransferTarget(null);
                }}
                transferTarget={transferTarget}
                transferForm={transferForm}
                submitTransfer={submitTransfer}
                arbitratorRoleOptions={arbitratorRoleOptions}
                refereeRoleOptions={refereeRoleOptions}
                fieldCoordinatorAreaOptions={fieldCoordinatorAreaOptions}
            />
        </AdminLayout>
    );
}
