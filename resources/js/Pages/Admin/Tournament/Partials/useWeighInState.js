import { useState } from 'react';
import { router } from '@inertiajs/react';

export function useWeighInState(entries, eventId) {
    const [weights, setWeights] = useState({});
    const [notes, setNotes] = useState({});
    const [savingId, setSavingId] = useState(null);
    const [isBatchSaving, setIsBatchSaving] = useState(false);
    const [saveError, setSaveError] = useState('');

    const getRowWeight = (entry) => weights[entry.id] ?? (entry.actual_weight === null ? '' : String(entry.actual_weight));
    const getRowNotes = (entry) => notes[entry.id] ?? (entry.weigh_in_notes || '');

    const dirtyEntries = entries.filter((entry) => {
        const weight = getRowWeight(entry);
        const storedWeight = entry.actual_weight === null ? '' : String(entry.actual_weight);
        const weightChanged = weight === '' || storedWeight === ''
            ? weight !== storedWeight
            : Number(weight) !== Number(storedWeight);
        return !entry.is_locked && (weightChanged || getRowNotes(entry) !== (entry.weigh_in_notes || ''));
    });
    const dirtyIds = new Set(dirtyEntries.map((entry) => entry.id));

    const clearDrafts = (savedEntries) => {
        const withoutSaved = (previous) => {
            const next = { ...previous };
            for (const entry of savedEntries) delete next[entry.id];
            return next;
        };
        setWeights(withoutSaved);
        setNotes(withoutSaved);
        setSaveError('');
    };

    const save = (selectedEntries, batch = false) => {
        if (savingId || isBatchSaving || selectedEntries.length === 0) return;

        const payload = [];
        for (const entry of selectedEntries) {
            const weight = Number(getRowWeight(entry));
            if (!Number.isFinite(weight) || weight < 20 || weight > 200) {
                setSaveError(`${entry.name}: masukkan berat aktual antara 20 dan 200 kg.`);
                return;
            }
            payload.push({ id: entry.id, actual_weight: weight, weigh_in_notes: getRowNotes(entry) || null });
        }

        setSaveError('');
        if (batch) {
            setIsBatchSaving(true);
        } else {
            setSavingId(selectedEntries[0].id);
        }

        const fail = () => {
            setSaveError('Hasil timbang belum dapat dikonfirmasi. Periksa data dan coba lagi.');
            return false;
        };
        const route = batch ? 'batch' : `entry/${selectedEntries[0].id}`;
        const data = batch
            ? { entries: payload }
            : { actual_weight: payload[0].actual_weight, weigh_in_notes: payload[0].weigh_in_notes };

        router.post(`/admin/pertandingan/timbang-badan/${route}`, { ...data, event_id: eventId }, {
            preserveScroll: true,
            onSuccess: () => clearDrafts(selectedEntries),
            onError: (errors) => setSaveError(Object.values(errors).flat()[0] || 'Hasil timbang belum tersimpan.'),
            onNetworkError: fail,
            onHttpException: (response) => response.status >= 500 ? fail() : undefined,
            onFinish: () => {
                setSavingId(null);
                setIsBatchSaving(false);
            },
        });
    };

    return {
        weights,
        setWeights,
        setNotes,
        savingId,
        isBatchSaving,
        saveError,
        dirtyCount: dirtyEntries.length,
        isEntryDirty: (id) => dirtyIds.has(id),
        getRowWeight,
        getRowNotes,
        handleSaveEntry: (entry) => dirtyIds.has(entry.id) && save([entry]),
        handleBatchSave: () => save(dirtyEntries, true),
        discardChanges: () => {
            setWeights({});
            setNotes({});
            setSaveError('');
        },
    };
}
