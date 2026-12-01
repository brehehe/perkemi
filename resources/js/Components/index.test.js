import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

test('the shared component entry exports UI and charts', async () => {
    const result = await build({
        configFile: false,
        logLevel: 'silent',
        resolve: {
            alias: { '@': fileURLToPath(new URL('../', import.meta.url)) },
        },
        build: {
            write: false,
            lib: {
                entry: fileURLToPath(new URL('./index.js', import.meta.url)),
                formats: ['es'],
            },
        },
    });
    const entry = result[0].output.find((item) => item.type === 'chunk' && item.isEntry);

    for (const name of ['Button', 'MedalBarChart', 'RefereeRankingChart', 'StatusDoughnutChart']) {
        assert.ok(entry.exports.includes(name), `${name} is missing from the shared component entry`);
    }
});
