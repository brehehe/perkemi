const reloadKey = 'smart-perkemi:reloaded-build';

export function registerStaleBuildRecovery(entryUrl, browser = window) {
    let checkingBuild = false;

    browser.addEventListener('vite:preloadError', async () => {
        if (checkingBuild) return;
        checkingBuild = true;

        try {
            if (browser.sessionStorage.getItem(reloadKey) === entryUrl) return;

            const response = await browser.fetch(entryUrl, { method: 'HEAD', cache: 'no-store' });
            if (response.status !== 404 && response.status !== 410) return;

            browser.sessionStorage.setItem(reloadKey, entryUrl);
            browser.location.reload();
        } catch {
            // Keep the original Vite error when the build check or reload guard is unavailable.
        } finally {
            checkingBuild = false;
        }
    });
}
