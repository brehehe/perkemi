import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import Button from '@/Components/UI/Elements/Button';
import Input from '@/Components/UI/Forms/Input';
import Skeleton from '@/Components/UI/Feedback/Skeleton';

export function useMasterList({ url, only, appliedSearch = '' }) {
    const [search, setSearch] = useState(appliedSearch);
    const [pendingQuery, setPendingQuery] = useState(null);
    const [failed, setFailed] = useState(false);
    const inFlight = useRef(false);

    useEffect(() => {
        setSearch(appliedSearch);
    }, [appliedSearch]);

    function visit(query, { replace = true, include = [] } = {}) {
        if (inFlight.current) return;

        function showError() {
            setFailed(true);
            return false;
        }

        router.get(url, query, {
            only: [...only, 'filters', ...include],
            preserveState: true,
            preserveScroll: true,
            preserveErrors: true,
            replace,
            showProgress: false,
            onStart: () => {
                inFlight.current = true;
                setFailed(false);
                setPendingQuery(query);
            },
            onNetworkError: showError,
            onHttpException: (response) => response.status >= 500 ? showError() : undefined,
            onFinish: () => {
                inFlight.current = false;
                setPendingQuery(null);
            },
        });
    }

    return { search, setSearch, visit, pendingQuery, failed };
}

export default function MasterListSearch({ list, label, placeholder, applySearch }) {
    const { search, setSearch, pendingQuery, failed } = list;
    const pending = pendingQuery !== null;

    function submit(event) {
        event.preventDefault();
        applySearch(search);
    }

    return (
        <form role="search" aria-label={label} onSubmit={submit} className="w-full min-w-0 sm:max-w-sm">
            <div className="flex items-center gap-2">
                <Input
                    aria-label={label}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={placeholder}
                    iconLeft={<i className="fa-solid fa-magnifying-glass" aria-hidden="true" />}
                    clearable
                    onClear={() => {
                        setSearch('');
                        applySearch('');
                    }}
                    disabled={pending}
                />
                <Button type="submit" size="sm" disabled={pending} className="min-h-11 shrink-0">Cari</Button>
            </div>
            {pending && <p role="status" className="mt-2 text-xs text-slate-600 dark:text-slate-400">Memperbarui daftar…</p>}
            {failed && <p role="alert" className="mt-2 text-xs text-rose-700 dark:text-rose-300">Daftar belum dapat diperbarui. Ulangi pencarian atau filter.</p>}
        </form>
    );
}

export function MasterListSummary({ metrics, pending = false }) {
    return (
        <dl aria-label="Ringkasan data" aria-busy={pending} className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 dark:border-slate-800 dark:bg-slate-800 lg:grid-cols-4">
            {metrics.map(([label, value]) => (
                <div key={label} className="min-w-0 bg-white px-4 py-3 dark:bg-slate-900">
                    <dt className="text-xs font-medium text-slate-600 dark:text-slate-400">{label}</dt>
                    <dd className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                        {pending ? <Skeleton className="h-7 w-16 motion-reduce:animate-none" /> : value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}
