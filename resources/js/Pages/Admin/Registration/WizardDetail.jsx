import AdminLayout from '@/Layouts/AdminLayout';
import Button from '@/Components/UI/Elements/Button';
import Badge from '@/Components/UI/Elements/Badge';
import ActionMenuDropdown from '@/Components/UI/Elements/ActionMenuDropdown';
import WizardStepper from './Partials/WizardStepper';
import ContingentStep from './Partials/ContingentStep';
import OfficialStep from './Partials/OfficialStep';
import AthleteStep from './Partials/AthleteStep';
import PaymentStep from './Partials/PaymentStep';
import ReviewStep from './Partials/ReviewStep';
import WizardDetailSkeleton from './Partials/WizardDetailSkeleton';
import { wizardStepUrl } from './Partials/wizardStepUrl';
import { Deferred, Head, Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

const registrationSteps = (isPaid) => [
    'Data Kontingen',
    'Official Pendamping',
    'Atlet & Nomor',
    isPaid ? 'Biaya & Pembayaran' : 'Konfirmasi Gratis',
    'Review Akhir',
];

const rosterProps = ['athletes', 'categories', 'teamTechniques', 'techniques'];
const reviewProps = ['athletes', 'categories', 'teamTechniques'];

function WizardData({ data, label, children }) {
    return (
        <Deferred
            data={data}
            fallback={(
                <div role="status">
                    <span className="sr-only">{label}</span>
                    <div className="motion-reduce:[&_*]:animate-none"><WizardDetailSkeleton /></div>
                </div>
            )}
            rescue={({ reloading }) => (
                <div className="space-y-3 text-sm text-rose-700 dark:text-rose-300" role="alert">
                    <p>Data langkah ini belum dapat dimuat.</p>
                    <Button type="button" variant="outline" size="sm" disabled={reloading}
                        onClick={() => router.reload({ only: Array.isArray(data) ? data : [data], preserveErrors: true })}
                    >
                        {reloading ? 'Memuat…' : 'Coba lagi'}
                    </Button>
                </div>
            )}
        >
            {children}
        </Deferred>
    );
}

export default function WizardDetail({
    registration,
    athletes,
    categories,
    techniques,
    teamTechniques,
    officials = [],
    availableOfficials,
    kyus = [],
    ageCategories = [],
    paymentMethods = [],
    canManage = false,
    canVerifySchool = false,
    participantRequirements = [],
    registrationLocked = false,
}) {
    const initialParams =
        typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
    const initial = Number(initialParams.get('step') || 1);
    const [step, setStep] = useState(Number.isInteger(initial) && initial >= 1 && initial <= 5 ? initial : 1);
    const steps = registrationSteps(registration.event?.is_paid !== false);
    const [focusedCategoryId, setFocusedCategoryId] = useState(initialParams.get('category') || '');
    const [scrollSection, setScrollSection] = useState(initialParams.get('section') === 'matches' ? 'matches' : null);
    const scrollRequested = useRef(initialParams.get('section') === 'matches');
    const stepNavigation = useRef(null);
    const rosterReady = [athletes, categories, techniques, teamTechniques].every((value) => value !== undefined);
    const readOnly = !canManage;
    const eventId = registration.event?.id || registration.event_id;
    const listUrl = `/admin/pendaftaran/registrasi?event_id=${encodeURIComponent(eventId)}`;

    const go = (number, section = null, categoryId = '') => {
        stepNavigation.current = [number, section, categoryId];
        window.history.replaceState(window.history.state, '', wizardStepUrl(window.location.href, eventId, ...stepNavigation.current));
        setFocusedCategoryId(categoryId);
        setStep(number);
        setScrollSection(section);
        scrollRequested.current = number === 3 && Boolean(section);

        if (!scrollRequested.current) window.scrollTo({ top: 0, behavior: 'instant' });
    };

    useEffect(() => router.on('beforeUpdate', ({ detail: { page } }) => {
        if (!stepNavigation.current || page.component !== 'Admin/Registration/WizardDetail' || page.props.registration?.id !== registration.id) return;

        const url = wizardStepUrl(new URL(page.url, window.location.origin), eventId, ...stepNavigation.current);
        page.url = url.pathname + url.search + url.hash;
    }), [eventId, registration.id]);

    useEffect(() => {
        if (step !== 3 || !rosterReady || !scrollRequested.current) return undefined;

        const frame = requestAnimationFrame(() => {
            const target = document.getElementById(scrollSection === 'matches' ? 'nomor-pertandingan' : 'data-atlet');
            if (target) {
                target.scrollIntoView({ block: 'start' });
                scrollRequested.current = false;
            }
        });

        return () => cancelAnimationFrame(frame);
    }, [step, scrollSection, focusedCategoryId, rosterReady]);

    return (
        <AdminLayout title="Kelola Berkas Registrasi Kontingen">
            <Head title={`Registrasi ${registration.contingent?.name || 'Kontingen'} | Smart Perkemi`} />

            <div className="w-full max-w-full space-y-6 pb-12">
                {/* Perkemi Standard Page Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <Link
                                href={listUrl}
                                className="inline-flex min-h-9 items-center gap-1 rounded text-xs font-semibold text-slate-600 transition-colors hover:text-[#c2272d] focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-slate-400 dark:hover:text-white"
                            >
                                <i className="fa-solid fa-arrow-left text-[10px]" /> Semua Berkas
                            </Link>
                            {registration.event && (
                                <>
                                    <span className="text-slate-300 dark:text-slate-700">•</span>
                                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
                                        {registration.event.name} {registration.event.city ? `· ${registration.event.city}` : ''}
                                    </span>
                                    <span className="text-slate-300 dark:text-slate-700">•</span>
                                    <span className="text-xs text-slate-600 dark:text-slate-400">
                                        {registration.event.is_paid === false ? 'Tidak berbayar' : 'Berbayar'}
                                    </span>
                                </>
                            )}
                        </div>

                        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                            Registrasi {registration.contingent?.name || 'Kontingen'}
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            No. Registrasi: <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{registration.registration_number}</span>
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {readOnly && !registrationLocked && <Badge variant="gold" size="md">Hanya lihat</Badge>}

                        <ActionMenuDropdown
                            label="Menu Aksi"
                            size="md"
                            theme="dark"
                            menuHeader="Navigasi Pendaftaran"
                            icon={<i className="fa-solid fa-sliders text-xs text-white" />}
                            items={[
                                {
                                    label: 'Daftar Semua Berkas',
                                    description: 'Kembali ke daftar registrasi kontingen',
                                    icon: <i className="fa-solid fa-folder-open text-blue-500" />,
                                    href: listUrl,
                                    isLink: true,
                                },
                                {
                                    label: 'Kelola Tim & Nomor Tanding',
                                    description: 'Pengaturan tim Embu & pembagian Randori',
                                    icon: <i className="fa-solid fa-people-group text-amber-500" />,
                                    href: `/admin/pendaftaran/nomor-pertandingan?event_id=${registration.event?.id || ''}`,
                                    isLink: true,
                                },
                                {
                                    label: 'Laporan Nomor Pertandingan',
                                    description: 'Distribusi tim & komposisi teknik per nomor',
                                    icon: <i className="fa-solid fa-chart-pie text-emerald-500" />,
                                    href: `/admin/pendaftaran/laporan-nomor-pertandingan?event_id=${registration.event?.id || ''}`,
                                    isLink: true,
                                },
                                {
                                    label: 'Bagan Drawing Pertandingan',
                                    description: 'Buka bagan pertandingan & drawing resmi',
                                    icon: <i className="fa-solid fa-diagram-project text-purple-500" />,
                                    href: `/admin/pertandingan/drawing?event_id=${registration.event?.id || ''}`,
                                    isLink: true,
                                },
                                {
                                    label: 'Penimbangan Badan (Weigh-In)',
                                    description: 'Verifikasi berat badan aktual Hari-H',
                                    icon: <i className="fa-solid fa-weight-scale text-rose-500" />,
                                    href: `/admin/pertandingan/timbang-badan?event_id=${registration.event?.id || ''}`,
                                    isLink: true,
                                },
                            ]}
                        />
                    </div>
                </div>

                {/* Locked Banner Notification */}
                {registrationLocked && (
                    <div
                        role="status"
                        className="flex items-start gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 p-4 text-xs text-emerald-900 dark:text-emerald-200"
                    >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-emerald-900 text-emerald-700 shadow-xs">
                            <i className="fa-solid fa-shield-check text-sm" />
                        </span>
                        <div>
                            <h2 className="font-bold">Registrasi Kontingen Telah Lolos Verifikasi Resmi</h2>
                            <p className="mt-0.5 text-emerald-700 dark:text-emerald-300">
                                Berkas telah dikunci untuk persiapan bagan pertandingan. Hubungi administrator kejuaraan jika diperlukan penyesuaian khusus.
                            </p>
                        </div>
                    </div>
                )}

                {/* Stepper Navigation */}
                <WizardStepper
                    steps={steps}
                    currentStep={step}
                    onStepClick={go}
                />

                {/* Step Content Container */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-7">
                    <div className="mb-6 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#c2272d]">
                                Langkah {step} dari 5
                            </p>
                            <h2 className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
                                {steps[step - 1]}
                            </h2>
                        </div>
                    </div>

                    <div key={step}>
                        {step === 1 && (
                            <ContingentStep
                                registration={registration}
                                next={() => go(2)}
                                readOnly={readOnly}
                            />
                        )}

                        {step === 2 && (
                            <WizardData data="availableOfficials" label="Memuat pilihan ofisial">
                                <OfficialStep
                                    registration={registration}
                                    officials={officials}
                                    availableOfficials={availableOfficials || []}
                                    next={() => go(3)}
                                    readOnly={readOnly}
                                />
                            </WizardData>
                        )}

                        {step === 3 && (
                            <WizardData data={rosterProps} label="Memuat data atlet dan nomor tanding">
                                {participantRequirements.length > 0 && (
                                    <div className="mb-6 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 text-xs text-amber-900 dark:text-amber-200">
                                        <h3 className="font-bold flex items-center gap-1.5">
                                            <i className="fa-solid fa-triangle-exclamation" /> Persyaratan Khusus Event:
                                        </h3>
                                        <ul className="mt-1.5 list-disc pl-4 space-y-0.5">
                                            {participantRequirements.map((line) => (
                                                <li key={line}>{line}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                <AthleteStep
                                    registration={registration}
                                    athletes={athletes}
                                    categories={categories}
                                    techniques={techniques}
                                    teamTechniques={teamTechniques}
                                    kyus={kyus}
                                    ageCategories={ageCategories}
                                    next={() => go(4)}
                                    canManage={canManage}
                                    canVerifySchool={canVerifySchool}
                                    focusedCategoryId={focusedCategoryId}
                                    readOnly={readOnly}
                                />
                            </WizardData>
                        )}

                        {step === 4 && (
                            <WizardData data="athletes" label="Memuat data untuk pembayaran">
                                <PaymentStep
                                    registration={registration}
                                    athletes={athletes}
                                    paymentMethods={paymentMethods}
                                    next={() => go(5)}
                                    readOnly={readOnly}
                                />
                            </WizardData>
                        )}

                        {step === 5 && (
                            <WizardData data={reviewProps} label="Memuat rekap registrasi">
                                <ReviewStep
                                    registration={registration}
                                    athletes={athletes}
                                    officials={officials}
                                    categories={categories}
                                    ageCategories={ageCategories}
                                    paymentMethods={paymentMethods}
                                    teamTechniques={teamTechniques}
                                    go={go}
                                    readOnly={readOnly}
                                />
                            </WizardData>
                        )}
                    </div>
                </section>

                {step > 1 && step < 5 && (
                    <div className="flex justify-start pt-2">
                        <Button
                            pill
                            variant="ghost"
                            size="sm"
                            type="button"
                            onClick={() => go(step - 1)}
                            iconLeft={<i className="fa-solid fa-arrow-left text-xs" />}
                        >
                            Kembali ke {steps[step - 2]}
                        </Button>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
