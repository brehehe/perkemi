import Button from '@/Components/UI/Elements/Button';
import { useForm } from '@inertiajs/react';

export default function SavePoolFinalistsButton({ eventId, categoryId, pool, disabled }) {
    const form = useForm({ event_id: eventId, pool });

    return (
        <Button
            size="sm"
            disabled={disabled}
            loading={form.processing}
            onClick={() => {
                form.transform(() => ({ event_id: eventId, pool }));
                form.post(`/admin/panitera/scoring/embu-result/${categoryId}/advance-finalists`, { preserveScroll: true });
            }}
        >
            Simpan ke Pool Final
        </Button>
    );
}
