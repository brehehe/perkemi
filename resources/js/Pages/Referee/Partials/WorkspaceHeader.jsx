import Combobox from '@/Components/UI/Forms/Combobox';
import { Link, router } from '@inertiajs/react';

const routes = [
    ['/wasit', 'Portal Wasit'],
    ['/absensi-wasit', 'Absensi Wasit'],
    ['/wasit/history', 'Riwayat Penilaian'],
];

export default function WorkspaceHeader({ title, activeEvent, events, refereeName, currentPath }) {
    return (
        <header className="space-y-4">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                    <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
                    <p className="mt-1 break-words text-sm text-slate-600 dark:text-slate-300">
                        {[refereeName, activeEvent.name, activeEvent.city].filter(Boolean).join(' · ')}
                    </p>
                </div>
                {events.length > 1 && (
                    <Combobox label="Event tugas" containerClassName="w-full sm:w-72" value={activeEvent.id} clearable={false}
                        onChange={(value) => router.get(currentPath, { event_id: value })}
                        options={events.map((event) => ({
                            value: event.id,
                            label: event.name,
                            sublabel: [event.date_label, event.city].filter(Boolean).join(' · '),
                        }))} />
                )}
            </div>
            <nav aria-label="Menu Wasit" className="flex flex-wrap gap-2">
                {routes.map(([path, label]) => (
                    <Link key={path} href={path} data={{ event_id: activeEvent.id }}
                        aria-current={path === currentPath ? 'page' : undefined}
                        className={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${path === currentPath
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                            : 'border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}`}>
                        {label}
                    </Link>
                ))}
            </nav>
        </header>
    );
}
