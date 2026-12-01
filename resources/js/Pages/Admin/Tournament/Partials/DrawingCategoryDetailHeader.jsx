import { memo } from 'react';

const formatName = (value) => ({
    single_elimination: 'Sistem gugur',
    round_robin: 'Round robin',
    double_elimination: 'Gugur ganda',
    festival_pools: 'Pool festival',
    festival_pool: 'Pool festival',
}[value] || value || 'Belum ditentukan');

const DrawingCategoryDetailHeader = memo(function DrawingCategoryDetailHeader({
    category,
    drawing,
    matches = [],
    selectedFormat,
    setSelectedFormat,
    canManageDrawing,
    isLocked,
    processing,
    onPost,
}) {
    const currentFormat = drawing?.format || category.format;
    const participantLabel = category.participant_label || (category.type === 'embu' ? 'Tim' : 'Atlet');
    const canChooseFormat = canManageDrawing && !isLocked && category.available_formats && Object.keys(category.available_formats).length > 1;
    const endpoint = `/admin/pertandingan/drawing/category/${category.id}/generate`;

    return (
        <div className="mb-5 border-b border-slate-200 pb-5 dark:border-slate-800">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {category.type_label || category.type} · {category.age_category_name || 'Semua kelompok usia'}
                    </p>
                    <h2 className="mt-1 text-lg font-extrabold leading-snug text-slate-950 dark:text-white sm:text-xl">{category.name}</h2>
                    <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                        {formatName(currentFormat)} · {category.participant_count} {participantLabel.toLowerCase()} dari {category.contingent_count} kontingen
                    </p>
                </div>

                {canManageDrawing && !isLocked && (
                    <button
                        type="button"
                        onClick={() => onPost(endpoint, { bracket_type: selectedFormat || undefined }, 'category')}
                        disabled={Boolean(processing) || !category.is_eligible}
                        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a93226] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                        {processing === 'category' ? 'Memproses...' : drawing && drawing.status !== 'skipped' ? 'Bentuk ulang bagan' : 'Bentuk bagan'}
                    </button>
                )}
            </div>

            {!category.is_eligible && category.reason && (
                <div className="mt-4 border-l-4 border-amber-600 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950 dark:bg-amber-950/20 dark:text-amber-200" role="status">
                    <strong>Belum memenuhi syarat.</strong> {category.reason}
                </div>
            )}

            {canChooseFormat && (
                <div className="mt-4 flex flex-col gap-2 rounded-lg bg-[#fbf8f3] p-3 dark:bg-slate-800/60 sm:flex-row sm:items-end">
                    <label className="flex-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                        Format pertandingan
                        <select
                            value={selectedFormat}
                            onChange={(event) => setSelectedFormat(event.target.value)}
                            disabled={Boolean(processing)}
                            className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-950 focus:border-[#a93226] focus:ring-2 focus:ring-[#a93226]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            {Object.entries(category.available_formats).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </label>
                    {selectedFormat !== currentFormat && (
                        <button type="button" onClick={() => onPost(endpoint, { bracket_type: selectedFormat }, 'category')} disabled={Boolean(processing)} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-amber-700 px-4 text-sm font-bold text-white hover:bg-amber-800 disabled:opacity-50">
                            Terapkan format
                        </button>
                    )}
                </div>
            )}

            <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 dark:border-slate-700 dark:bg-slate-700 lg:grid-cols-4">
                {[
                    ['Partai', category.total_matches_count || 0, category.bye_matches_count ? `${category.bye_matches_count} bye` : 'Total bagan'],
                    ['Terjadwal', category.scheduled_matches_count || 0, `${category.scheduled_percent || 0}% selesai`],
                    ['Belum terjadwal', category.unscheduled_matches_count || 0, category.has_unscheduled_matches ? 'Perlu slot' : 'Tidak ada'],
                    ['Lapangan dan waktu', category.court_names || matches[0]?.court || 'Belum ditentukan', category.schedule_range_formatted || 'Belum dijadwalkan'],
                ].map(([label, value, detail]) => (
                    <div key={label} className="min-w-0 bg-slate-50 px-3 py-3 dark:bg-slate-800/80">
                        <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
                        <dd className={`mt-1 truncate text-base font-extrabold ${label === 'Belum terjadwal' && Number(value) > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-950 dark:text-white'}`}>{value}</dd>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{detail}</p>
                    </div>
                ))}
            </dl>
        </div>
    );
});

export default DrawingCategoryDetailHeader;
