import { router } from '@inertiajs/react';
import { useRef, useState } from 'react';

export default function usePaniteraVisit() {
    const visiting = useRef(false);
    const [pending, setPending] = useState(false);
    const [failed, setFailed] = useState(false);

    const visit = (url, data, options) => {
        if (visiting.current) return;

        const fail = () => {
            setFailed(true);
            return false;
        };

        router.get(url, data, {
            preserveState: true,
            preserveScroll: true,
            showProgress: false,
            ...options,
            onStart: () => {
                visiting.current = true;
                setPending(true);
                setFailed(false);
            },
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
            onFinish: () => {
                visiting.current = false;
                setPending(false);
            },
        });
    };

    return { visit, pending, failed };
}
