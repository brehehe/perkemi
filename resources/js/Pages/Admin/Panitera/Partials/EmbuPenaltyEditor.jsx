import Button from '@/Components/UI/Elements/Button';
import AlertConfirm from '@/Components/UI/Feedback/AlertConfirm';
import { router } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';

function initialPenaltyValues(penaltyState) {
    return Object.fromEntries(
        (penaltyState?.options || []).map((option) => [option.key, Number(penaltyState?.values?.[option.key] || 0)]),
    );
}

export default function EmbuPenaltyEditor({ activeEventId, canManage, penaltyState }) {
    const [values, setValues] = useState(() => initialPenaltyValues(penaltyState));
    const [processing, setProcessing] = useState(false);
    const [confirmationOpen, setConfirmationOpen] = useState(false);
    const [saveError, setSaveError] = useState('');
    const options = penaltyState?.options || [];
    const penaltyTotal = useMemo(
        () => options.reduce((total, option) => total + (Number(values[option.key] || 0) * Number(option.points || 0)), 0),
        [options, values],
    );
    const disabled = !canManage || !penaltyState?.can_edit || processing;

    useEffect(() => {
        setValues(initialPenaltyValues(penaltyState));
    }, [penaltyState]);

    if (!penaltyState) {
        return null;
    }

    const updateValue = (key, value) => {
        if (disabled) {
            return;
        }

        setValues((current) => ({ ...current, [key]: value }));
        setSaveError('');
    };

    const save = () => {
        router.put(
            penaltyState.update_url,
            {
                event_id: activeEventId,
                violation_penalties: values,
            },
            {
                preserveScroll: true,
                onStart: () => {
                    setProcessing(true);
                    setSaveError('');
                },
                onSuccess: () => setConfirmationOpen(false),
                onError: (responseErrors) => {
                    const penaltyError = Object.entries(responseErrors)
                        .find(([key]) => key.startsWith('violation_penalties'))?.[1];
                    setSaveError(penaltyError || 'Denda teknis belum dapat disimpan. Silakan coba lagi.');
                },
                onFinish: () => setProcessing(false),
            },
        );
    };

    return (
        <section
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900"
            aria-labelledby="panitera-penalty-title"
        >
            <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-start sm:justify-between dark:border-slate-700">
                <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-amber-700 dark:text-amber-300">
                        Sanksi pertandingan
                    </p>
                    <h2 id="panitera-penalty-title" className="mt-1 text-base font-black text-slate-950 sm:text-lg dark:text-slate-100">
                        Input Denda Teknis Embu
                    </h2>
                    <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-600 dark:text-slate-300">
                        Nomor 1 dihitung otomatis dari timer dan nomor 2 otomatis diskualifikasi bila durasi melebihi 3 menit. Pilih pelanggaran nomor 3–7 di bawah ini.
                    </p>
                    <p className="mt-2 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Data ini digunakan bersama Wasit Utama. Perubahan terakhir dari Wasit Utama atau Panitera menjadi data resmi.
                    </p>
                </div>
                <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-left sm:text-right dark:border-rose-800 dark:bg-rose-950/40">
                    <p className="text-[9px] font-black uppercase tracking-wider text-rose-700 dark:text-rose-300">Denda dipilih</p>
                    <p className="mt-1 font-mono text-xl font-black text-rose-800 tabular-nums dark:text-rose-200">-{penaltyTotal}</p>
                </div>
            </div>

            <div className="mt-4 grid gap-3 lg:grid-cols-2">
                {options.map((option) => {
                    const quantity = Number(values[option.key] || 0);

                    return (
                        <fieldset
                            key={option.key}
                            className={`rounded-2xl border p-4 ${
                                quantity > 0
                                    ? 'border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30'
                                    : 'border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/50'
                            }`}
                        >
                            <legend className="sr-only">{option.label}</legend>
                            <div className="flex items-start gap-3">
                                <span
                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                                        quantity > 0
                                            ? 'bg-rose-600 text-white'
                                            : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                                    }`}
                                >
                                    {option.number}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-black text-slate-950 dark:text-slate-100">{option.label}</p>
                                    <p className="mt-1 text-xs font-bold text-rose-700 tabular-nums dark:text-rose-300">
                                        -{option.points} poin{option.per_item ? ' / teknik' : ''}
                                    </p>
                                    <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">{option.explanation}</p>
                                </div>
                            </div>

                            {option.per_item ? (
                                <div className="mt-4 grid grid-cols-7 gap-1.5" aria-label={`Jumlah pelanggaran ${option.label}`}>
                                    {Array.from({ length: option.maximum_quantity + 1 }, (_, index) => index).map((value) => (
                                        <button
                                            key={value}
                                            type="button"
                                            disabled={disabled}
                                            aria-pressed={quantity === value}
                                            onClick={() => updateValue(option.key, value)}
                                            className={`min-h-11 rounded-xl border text-sm font-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:cursor-not-allowed disabled:opacity-50 ${
                                                quantity === value
                                                    ? 'border-rose-600 bg-rose-600 text-white'
                                                    : 'border-slate-300 bg-white text-slate-800 hover:border-rose-300 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                                            }`}
                                        >
                                            {value}
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <div className="mt-4 grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        disabled={disabled}
                                        aria-pressed={quantity === 0}
                                        onClick={() => updateValue(option.key, 0)}
                                        className={`min-h-11 rounded-xl border text-sm font-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600 disabled:cursor-not-allowed disabled:opacity-50 ${
                                            quantity === 0
                                                ? 'border-slate-700 bg-slate-700 text-white dark:border-slate-500 dark:bg-slate-600'
                                                : 'border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                                        }`}
                                    >
                                        Tidak
                                    </button>
                                    <button
                                        type="button"
                                        disabled={disabled}
                                        aria-pressed={quantity === 1}
                                        onClick={() => updateValue(option.key, 1)}
                                        className={`min-h-11 rounded-xl border text-sm font-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:cursor-not-allowed disabled:opacity-50 ${
                                            quantity === 1
                                                ? 'border-rose-600 bg-rose-600 text-white'
                                                : 'border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                                        }`}
                                    >
                                        Ya · -{option.points}
                                    </button>
                                </div>
                            )}
                        </fieldset>
                    );
                })}
            </div>

            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-800/50">
                <div>
                    <p className="text-xs font-bold text-slate-950 dark:text-slate-100">
                        Terakhir dicatat: {penaltyState.source_label}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                        Denda hanya dipotong satu kali dari nilai akhir, bukan dari setiap lembar juri.
                    </p>
                </div>
                <Button
                    variant="danger"
                    iconLeft={<i className="fa-solid fa-floppy-disk" aria-hidden="true" />}
                    disabled={disabled}
                    loading={processing}
                    onClick={() => setConfirmationOpen(true)}
                >
                    Simpan Denda Teknis
                </Button>
            </div>

            {!penaltyState.can_edit && (
                <p role="status" className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Denda sudah dikunci karena hasil pertandingan telah disimpan.
                </p>
            )}
            {saveError && (
                <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                    {saveError}
                </p>
            )}

            <AlertConfirm
                isOpen={confirmationOpen}
                title="Simpan denda teknis Embu?"
                message={`Denda teknis ${penaltyTotal} poin akan dipakai bersama Wasit Utama dan langsung menghitung ulang nilai akhir pertandingan.`}
                confirmText="Simpan Denda"
                cancelText="Periksa Lagi"
                variant="warning"
                isLoading={processing}
                error={saveError}
                onCancel={() => setConfirmationOpen(false)}
                onConfirm={save}
            />
        </section>
    );
}
