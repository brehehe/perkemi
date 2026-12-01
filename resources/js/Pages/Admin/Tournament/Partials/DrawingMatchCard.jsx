import { memo } from 'react';

export function MatchScheduleDetails({ match, schedule }) {
    const court = match.is_bye
        ? 'Tidak memerlukan court'
        : match.court || 'Court belum ditentukan';

    return (
        <div className="grid gap-1 border-t border-[#eee8e0] dark:border-slate-800 bg-[#fcfbf9] dark:bg-slate-800/40 px-3 py-2 text-xs text-[#746b63] dark:text-slate-400">
            <p className="flex min-w-0 items-center gap-1.5" title={schedule}>
                <i className="fa-regular fa-clock w-3.5 shrink-0 text-[#9a6b20] dark:text-amber-400" aria-hidden="true" />
                <span className="shrink-0 font-bold text-[#4f4740] dark:text-slate-300">Jadwal:</span>
                <span className="min-w-0 truncate">{schedule}</span>
            </p>
            <p className="flex min-w-0 items-center gap-1.5" title={court}>
                <i className="fa-solid fa-location-dot w-3.5 shrink-0 text-[#a93226] dark:text-rose-400" aria-hidden="true" />
                <span className="shrink-0 font-bold text-[#4f4740] dark:text-slate-300">Court:</span>
                <span className="min-w-0 truncate">{court}</span>
            </p>
        </div>
    );
}

export const MatchCard = memo(function MatchCard({ match }) {
    const schedule = match.is_bye
        ? 'Lolos otomatis · Tidak memerlukan jadwal'
        : match.scheduled_start_formatted
            ? `${match.scheduled_start_formatted}–${match.scheduled_end_formatted}`
            : 'Belum terjadwal';

    if (match.participant_label) {
        return (
            <article className="rounded-xl border border-[#e8e1d8] dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-[#9a6b20] dark:text-amber-400">
                            Partai #{match.sequence} · {match.pool ? `Pool ${match.pool}` : match.round_label}
                        </p>
                        <p className="mt-1.5 text-base font-bold leading-snug text-slate-900 dark:text-white">
                            {match.participant_label}
                        </p>
                        {match.metadata?.members?.length > 0 && (
                            <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                                {match.metadata.members.join(' · ')}
                            </p>
                        )}
                    </div>
                    <i className="fa-solid fa-people-group mt-1 text-[#c0392b]" />
                </div>
                <div className="-mx-3 -mb-3 mt-3">
                    <MatchScheduleDetails match={match} schedule={schedule} />
                </div>
            </article>
        );
    }

    const redDisqualified = Boolean(match.metadata?.red_weigh_in_disqualified);
    const blueDisqualified = Boolean(match.metadata?.blue_weigh_in_disqualified);
    const isWO = match.metadata?.result?.is_walkover || match.metadata?.result?.win_method === 'walkover_weigh_in';

    const resolveContingent = (contingentDirect, metaCorner) => {
        if (contingentDirect && typeof contingentDirect === 'string') return contingentDirect;
        if (contingentDirect?.name) return contingentDirect.name;
        if (metaCorner?.contingent_name) return metaCorner.contingent_name;
        if (metaCorner?.city) return metaCorner.city;
        if (metaCorner?.contingent && typeof metaCorner.contingent === 'string') return metaCorner.contingent;
        if (metaCorner?.contingent?.name) return metaCorner.contingent.name;
        return '';
    };

    const redContingent = resolveContingent(
        match.aka_contingent || match.red_contingent,
        match.metadata?.red
    );

    const blueContingent = resolveContingent(
        match.shiro_contingent || match.blue_contingent,
        match.metadata?.blue
    );

    const isPlaceholder = (label) => {
        if (!label) return true;
        const trimmed = label.trim();
        const upper = trimmed.toUpperCase();
        if (upper === 'BYE' || upper === '-' || upper === '—') return true;
        const lower = trimmed.toLowerCase();
        return lower.startsWith('pemenang') || lower.startsWith('kalah') || lower.startsWith('menunggu') || lower.startsWith('sudut');
    };

    return (
        <article className="overflow-hidden rounded-xl border border-[#e8e1d8] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <div className="flex items-center justify-between bg-[#f7f4ef] dark:bg-slate-800/60 px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                <span>{match.is_bye ? 'Slot' : 'Partai'} #{match.sequence} · {match.round_label}</span>
                <div className="flex items-center gap-1.5">
                    {isWO && (
                        <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                            SELESAI (WO)
                        </span>
                    )}
                    {match.is_bye && (
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            match.notes?.includes('dilewati') ? 'bg-slate-100 text-slate-700' : 'bg-amber-100 text-amber-800'
                        }`}>
                            {match.notes?.includes('dilewati') ? 'DILEWATI (WB MENANG GF)' : 'BYE'}
                        </span>
                    )}
                </div>
            </div>
            <div className="divide-y divide-[#eee8e0] dark:divide-slate-800">
                <div className={`flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-semibold ${
                    redDisqualified ? 'bg-red-50/60 dark:bg-red-950/20 text-slate-400' : ''
                }`}>
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="h-3 w-3 shrink-0 self-start mt-1 rounded-full bg-red-600" />
                        <div className="min-w-0 flex-1">
                            <p className={`truncate text-sm font-bold text-slate-900 dark:text-white ${
                                redDisqualified ? 'line-through text-slate-400' : ''
                            }`}>
                                {match.red_label || 'Menunggu hasil'}
                            </p>
                            {redContingent && !isPlaceholder(match.red_label) && (
                                <p className="truncate text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                                    {redContingent}
                                </p>
                            )}
                        </div>
                    </div>
                    {redDisqualified && (
                        <span className="shrink-0 rounded-full bg-red-100 dark:bg-red-950/60 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-300">
                            Gagal Timbang (WO)
                        </span>
                    )}
                </div>
                <div className={`flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-semibold ${
                    blueDisqualified ? 'bg-blue-50/60 dark:bg-blue-950/20 text-slate-400' : ''
                }`}>
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="h-3 w-3 shrink-0 self-start mt-1 rounded-full border border-slate-300 bg-white" />
                        <div className="min-w-0 flex-1">
                            <p className={`truncate text-sm font-bold text-slate-900 dark:text-white ${
                                blueDisqualified ? 'line-through text-slate-400' : ''
                            }`}>
                                {match.blue_label || 'Menunggu hasil'}
                            </p>
                            {blueContingent && !isPlaceholder(match.blue_label) && (
                                <p className="truncate text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                                    {blueContingent}
                                </p>
                            )}
                        </div>
                    </div>
                    {blueDisqualified && (
                        <span className="shrink-0 rounded-full bg-red-100 dark:bg-red-950/60 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-300">
                            Gagal Timbang (WO)
                        </span>
                    )}
                </div>
            </div>
            <MatchScheduleDetails match={match} schedule={schedule} />
            {isWO && match.metadata?.result?.walkover_reason && (
                <p className="border-t border-[#eee8e0] dark:border-slate-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {match.metadata.result.walkover_reason}
                </p>
            )}
        </article>
    );
});

export default MatchCard;
