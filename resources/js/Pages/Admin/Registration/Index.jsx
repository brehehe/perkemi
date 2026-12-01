import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Deferred, Head, router, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import AlertConfirm from '@/Components/UI/Feedback/AlertConfirm';
import Badge from '@/Components/UI/Elements/Badge';
import RegistrationIndexSkeleton from './Partials/RegistrationIndexSkeleton';
import RegistrationIndexHeader from './Partials/RegistrationIndexHeader';
import RegistrationIndexStats from './Partials/RegistrationIndexStats';
import RegistrationIndexToolbar from './Partials/RegistrationIndexToolbar';
import RegistrationIndexTable from './Partials/RegistrationIndexTable';
import RegistrationPaymentModal from './Partials/RegistrationPaymentModal';
import RegistrationQuickViewModal from './Partials/RegistrationQuickViewModal';

function RegistrationBoardError({ pending = false }) {
    return (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 dark:border-rose-900/60 dark:bg-rose-950/30" role="alert">
            <h2 className="text-sm font-black text-rose-900 dark:text-rose-100">Daftar registrasi belum dapat dimuat</h2>
            <button
                type="button"
                disabled={pending}
                onClick={() => router.reload({ only: ['registrationBoard'], preserveScroll: true })}
                className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-rose-700 px-4 text-sm font-bold text-white hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2"
            >
                {pending ? 'Memuat…' : 'Coba lagi'}
            </button>
        </div>
    );
}

export default function RegistrationIndex({
    registrationBoard,
    activeEvent,
    eventOptions = [],
    filters = {},
    paymentMethods = null,
    canCreate = false,
    canEditRegistrations = false,
    canManageRegistrations = false,
}) {
    const { flash = {} } = usePage().props;
    const [search, setSearch] = useState(filters.search || '');
    const statusFilter = filters.status || 'all';
    const perPage = filters.per_page || 25;
    const [selectedRegistration, setSelectedRegistration] = useState(null);
    const [isVerifying, setIsVerifying] = useState(false);
    const [isFiltering, setIsFiltering] = useState(false);
    const [confirmation, setConfirmation] = useState(null);
    const [confirmationError, setConfirmationError] = useState('');
    const [paymentRegistration, setPaymentRegistration] = useState(null);
    const [isEventSwitching, setIsEventSwitching] = useState(false);
    const [filterFailed, setFilterFailed] = useState(false);
    const [eventSwitchFailed, setEventSwitchFailed] = useState(false);
    const searchTimer = useRef(null);

    const paymentForm = useForm({
        payment_method_id: '',
        payment_amount: '',
        payment_reference: '',
        payment_proof: null,
        payment_note: '',
    });

    useEffect(() => {
        if (searchTimer.current === null) setSearch(filters.search || '');
    }, [filters.search, activeEvent?.id]);

    useEffect(() => () => window.clearTimeout(searchTimer.current), []);

    const applyFilters = useCallback((newSearch, newStatus, newPerPage, page = 1) => {
        window.clearTimeout(searchTimer.current);
        searchTimer.current = null;
        const showError = () => {
            setFilterFailed(true);
            return false;
        };

        router.get('/admin/pendaftaran/registrasi', {
            search: newSearch || undefined,
            status: newStatus,
            per_page: newPerPage,
            event_id: activeEvent?.id,
            page,
        }, {
            only: ['registrationBoard', 'filters'],
            preserveState: true,
            preserveScroll: true,
            replace: true,
            showProgress: false,
            onStart: () => {
                setFilterFailed(false);
                setIsFiltering(true);
            },
            onNetworkError: showError,
            onHttpException: (response) => response.status >= 500 ? showError() : undefined,
            onFinish: () => setIsFiltering(false),
        });
    }, [activeEvent?.id]);

    const handleSearchChange = (value) => {
        setSearch(value);
        window.clearTimeout(searchTimer.current);
        searchTimer.current = null;
        if (value === (filters.search || '') && !isFiltering) return;
        searchTimer.current = window.setTimeout(() => applyFilters(value, statusFilter, perPage), 350);
    };

    const handleStatusTab = (status) => {
        applyFilters(search, status, perPage, 1);
    };

    const handleEventChange = (nextEventId) => {
        if (!nextEventId) return;
        const showError = () => {
            setEventSwitchFailed(true);
            return false;
        };

        router.get('/admin/pendaftaran/registrasi', { event_id: nextEventId }, {
            preserveScroll: true,
            showProgress: false,
            onStart: () => {
                window.clearTimeout(searchTimer.current);
                searchTimer.current = null;
                setSelectedRegistration(null);
                setPaymentRegistration(null);
                setConfirmation(null);
                setEventSwitchFailed(false);
                setIsEventSwitching(true);
            },
            onNetworkError: showError,
            onHttpException: (response) => response.status >= 500 ? showError() : undefined,
            onFinish: () => setIsEventSwitching(false),
        });
    };

    const handlePerPageChange = (value) => {
        const nextPerPage = Number.parseInt(value, 10) || 25;
        applyFilters(search, statusFilter, nextPerPage, 1);
    };

    const askConfirmation = (action) => {
        setConfirmationError('');
        setConfirmation(action);
    };

    const submitConfirmation = () => {
        if (!confirmation || isVerifying) return;
        setIsVerifying(true);
        setConfirmationError('');
        const method = confirmation.method || 'post';
        const options = {
            preserveScroll: true,
            onError: (errors) => setConfirmationError(Object.values(errors).flat().join(' ')),
            onSuccess: () => {
                setConfirmation(null);
                setSelectedRegistration(null);
            },
            onFinish: () => setIsVerifying(false),
        };

        if (method === 'delete') {
            router.delete(confirmation.url, options);
            return;
        }

        router[method](confirmation.url, {}, options);
    };

    const handleVerify = (id) => askConfirmation({
        title: 'Setujui berkas registrasi?',
        message: 'Berkas kontingen akan disetujui setelah persyaratan peserta terpenuhi. Pembayaran diverifikasi terpisah.',
        confirmText: 'Setujui berkas',
        variant: 'primary',
        url: `/admin/pendaftaran/registrasi/${id}/verify`,
    });

    const handleReject = (id) => askConfirmation({
        title: 'Kembalikan berkas registrasi?',
        message: 'Berkas kontingen akan ditandai ditolak agar dapat diperbaiki.',
        confirmText: 'Tolak dan minta revisi',
        variant: 'danger',
        url: `/admin/pendaftaran/registrasi/${id}/reject`,
    });

    const handleDelete = (registration) => askConfirmation({
        title: 'Hapus berkas registrasi?',
        message: `Registrasi ${registration.contingent?.name || 'kontingen ini'} (${registration.registration_number}) beserta nomor tanding pada event ini akan dihapus permanen.`,
        confirmText: 'Hapus registrasi',
        variant: 'danger',
        method: 'delete',
        url: `/admin/pendaftaran/registrasi/${registration.id}`,
    });

    const showPaymentForm = (registration) => {
        setPaymentRegistration(registration);
        setSelectedRegistration(null);
        paymentForm.clearErrors();
        paymentForm.setData({
            payment_method_id: registration.payment_method_id || '',
            payment_amount: registration.payment_amount || registration.final_amount || registration.total_amount || '',
            payment_reference: registration.payment_reference || '',
            payment_proof: null,
            payment_note: registration.payment_note || '',
        });
    };

    const openPaymentForm = (registration) => {
        if (activeEvent?.is_paid === false) return;

        if (paymentMethods === null) {
            router.reload({
                only: ['paymentMethods'],
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => showPaymentForm(registration),
            });
            return;
        }

        showPaymentForm(registration);
    };

    const submitPayment = (event) => {
        event.preventDefault();
        if (!paymentRegistration) return;

        paymentForm.post(`/admin/pendaftaran/registrasi/${paymentRegistration.id}/payment`, {
            forceFormData: true,
            onSuccess: () => {
                setPaymentRegistration(null);
                setSelectedRegistration(null);
                paymentForm.reset();
            },
        });
    };

    const verifyPayment = (registration) => askConfirmation({
        title: 'Verifikasi pembayaran?',
        message: `Pastikan nominal dan bukti pembayaran ${registration.contingent?.name || 'kontingen ini'} telah sesuai.`,
        confirmText: 'Verifikasi pembayaran',
        variant: 'primary',
        url: `/admin/pendaftaran/registrasi/${registration.id}/payment/verify`,
    });

    const rejectPayment = (registration) => askConfirmation({
        title: 'Tolak pembayaran?',
        message: 'Pembayaran akan dikembalikan untuk diperbaiki oleh kontingen.',
        confirmText: 'Tolak pembayaran',
        variant: 'danger',
        url: `/admin/pendaftaran/registrasi/${registration.id}/payment/reject`,
    });

    const getStatusBadge = (status) => {
        const value = typeof status === 'object' ? status?.value : status;
        if (value === 'verified') return <Badge variant="green" dot>Terverifikasi</Badge>;
        if (value === 'rejected') return <Badge variant="red" dot>Perlu revisi</Badge>;
        return <Badge variant="yellow" dot>Menunggu</Badge>;
    };

    const getPaymentStatusBadge = (status, isPaid = true) => {
        if (!isPaid) return <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">Tidak berbayar</span>;

        const value = typeof status === 'object' ? status?.value : status;
        if (value === 'verified') return <Badge variant="green" dot>Lunas</Badge>;
        if (value === 'submitted') return <Badge variant="blue" dot>Perlu diperiksa</Badge>;
        if (value === 'rejected') return <Badge variant="red" dot>Perlu revisi</Badge>;
        return <Badge variant="yellow" dot>Belum dibayar</Badge>;
    };

    return (
        <AdminLayout title="Registrasi Kontingen">
            <Head title={`Registrasi Kontingen | ${activeEvent?.name || 'Smart Perkemi'}`} />

            <div className="w-full max-w-full space-y-5 pb-12">
                <RegistrationIndexHeader
                    activeEvent={activeEvent}
                    eventOptions={eventOptions}
                    statusFilter={statusFilter}
                    search={filters.search || ''}
                    canCreate={canCreate}
                    handleEventChange={handleEventChange}
                    isEventSwitching={isEventSwitching}
                />

                {flash?.success && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200" role="status">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200" role="alert">
                        {flash.error}
                    </div>
                )}

                {eventSwitchFailed && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Event belum dapat dibuka. Pilih kembali untuk mencoba lagi.</p>}
                {isEventSwitching ? <RegistrationIndexSkeleton /> : (
                    <Deferred data="registrationBoard" fallback={eventSwitchFailed ? <RegistrationBoardError /> : <RegistrationIndexSkeleton />}
                        rescue={({ reloading }) => <RegistrationBoardError pending={reloading} />}
                    >
                        {registrationBoard && (
                            <div className="space-y-5" aria-busy={isFiltering}>
                                <RegistrationIndexStats
                                    stats={registrationBoard.stats}
                                    activeEvent={activeEvent}
                                    canManageRegistrations={canManageRegistrations}
                                    handleStatusTab={handleStatusTab}
                                />
                                <RegistrationIndexToolbar
                                    statusFilter={statusFilter}
                                    search={search}
                                    perPage={perPage}
                                    stats={registrationBoard.stats}
                                    setSearch={handleSearchChange}
                                    submitSearch={() => applyFilters(search, statusFilter, perPage)}
                                    filterFailed={filterFailed}
                                    handleStatusTab={handleStatusTab}
                                    handlePerPageChange={handlePerPageChange}
                                    isFiltering={isFiltering}
                                />
                                <RegistrationIndexTable
                                    registrations={registrationBoard.registrations}
                                    activeEvent={activeEvent}
                                    handlePageChange={(page) => {
                                        setSearch(filters.search || '');
                                        applyFilters(filters.search || '', statusFilter, perPage, page);
                                    }}
                                    setSelectedRegistration={setSelectedRegistration}
                                    handleVerify={handleVerify}
                                    getStatusBadge={getStatusBadge}
                                    getPaymentStatusBadge={getPaymentStatusBadge}
                                    canEditRegistrations={canEditRegistrations}
                                    canManageRegistrations={canManageRegistrations}
                                    isFiltering={isFiltering}
                                    hasFilters={Boolean(filters.search) || statusFilter !== 'all'}
                                />
                            </div>
                        )}
                    </Deferred>
                )}
            </div>

            <RegistrationQuickViewModal
                selectedRegistration={selectedRegistration}
                activeEvent={activeEvent}
                isVerifying={isVerifying}
                canEditRegistrations={canEditRegistrations}
                canManageRegistrations={canManageRegistrations}
                onClose={() => setSelectedRegistration(null)}
                handleDelete={handleDelete}
                handleReject={handleReject}
                handleVerify={handleVerify}
                openPaymentForm={openPaymentForm}
                verifyPayment={verifyPayment}
                rejectPayment={rejectPayment}
                getStatusBadge={getStatusBadge}
                getPaymentStatusBadge={getPaymentStatusBadge}
            />

            <RegistrationPaymentModal
                paymentRegistration={paymentRegistration}
                paymentForm={paymentForm}
                paymentMethods={paymentMethods || []}
                onClose={() => setPaymentRegistration(null)}
                submitPayment={submitPayment}
            />

            <AlertConfirm
                isOpen={Boolean(confirmation)}
                {...confirmation}
                error={confirmationError}
                isLoading={isVerifying}
                onConfirm={submitConfirmation}
                onCancel={() => {
                    if (!isVerifying) setConfirmation(null);
                }}
            />
        </AdminLayout>
    );
}
