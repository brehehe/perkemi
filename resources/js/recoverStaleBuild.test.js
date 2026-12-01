import assert from 'node:assert/strict';
import test from 'node:test';
import { registerStaleBuildRecovery } from './recoverStaleBuild.js';

const entryUrl = 'http://localhost:8000/build/assets/app-old.js';

function simulateBrowser(fetchEntry, values = new Map()) {
    let onPreloadError;
    let reloads = 0;
    const browser = {
        addEventListener(type, listener) {
            assert.equal(type, 'vite:preloadError');
            onPreloadError = listener;
        },
        fetch: fetchEntry,
        sessionStorage: {
            getItem: (key) => values.get(key),
            setItem: (key, value) => values.set(key, value),
        },
        location: { reload: () => { reloads += 1; } },
    };

    registerStaleBuildRecovery(entryUrl, browser);

    return { preloadError: () => onPreloadError(), reloads: () => reloads };
}

test('reloads once when concurrent import errors come from a retired entry', async () => {
    const session = new Map();
    const requests = [];
    const fetchEntry = async (...args) => {
        requests.push(args);
        return { status: 404 };
    };
    const page = simulateBrowser(fetchEntry, session);

    await Promise.all([page.preloadError(), page.preloadError()]);
    assert.equal(page.reloads(), 1);

    const reloadedPage = simulateBrowser(fetchEntry, session);
    await reloadedPage.preloadError();
    assert.equal(reloadedPage.reloads(), 0);
    assert.deepEqual(requests, [[entryUrl, { method: 'HEAD', cache: 'no-store' }]]);
});

test('keeps the page open when its build still exists or the probe fails', async () => {
    const currentPage = simulateBrowser(async () => ({ status: 200 }));
    const offlinePage = simulateBrowser(async () => { throw new Error('offline'); });

    await currentPage.preloadError();
    await offlinePage.preloadError();

    assert.equal(currentPage.reloads(), 0);
    assert.equal(offlinePage.reloads(), 0);
});
