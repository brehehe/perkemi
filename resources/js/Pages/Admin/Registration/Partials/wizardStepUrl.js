export function wizardStepUrl(currentUrl, eventId, step, section, categoryId) {
    const url = new URL(currentUrl);
    url.searchParams.set('event_id', eventId);
    url.searchParams.set('step', String(step));
    url.searchParams.delete('section');
    url.searchParams.delete('category');

    if (step === 3 && section === 'matches') {
        url.searchParams.set('section', 'matches');
        if (categoryId) url.searchParams.set('category', categoryId);
    }

    return url;
}
