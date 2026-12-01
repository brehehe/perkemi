import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { wizardStepUrl } from './wizardStepUrl.js';

test('opening the match step retains the event and unrelated URL context', () => {
    const url = wizardStepUrl('http://localhost/detail?event_id=event-a&context=return#panel', 'event-a', 3, 'matches', 'category-1');

    assert.equal(url.searchParams.get('event_id'), 'event-a');
    assert.equal(url.searchParams.get('step'), '3');
    assert.equal(url.searchParams.get('section'), 'matches');
    assert.equal(url.searchParams.get('category'), 'category-1');
    assert.equal(url.searchParams.get('context'), 'return');
    assert.equal(url.hash, '#panel');
});

test('leaving the match step clears the category and retains the event', () => {
    const url = wizardStepUrl('http://localhost/detail?step=3&section=matches&category=category-1', 'event-a', 4);

    assert.equal(url.search, '?step=4&event_id=event-a');
});
