import test from 'node:test';
import assert from 'node:assert/strict';
import {
    acceptTimerState,
    calculateElapsedMilliseconds,
    createServerClock,
    displayedTimerSeconds,
    hasTimerStateConflict,
    monitorMatchForTimer,
    shouldShowRunningTimer,
    timerSynchronizationPollDelay,
} from './timerSynchronization.js';

const epoch = 1790000000000;
const running = { status: 'running', started_at_ms: epoch, elapsed_ms: 0, direction: 'down', duration_ms: 120000, version: 2 };

function device(bootOffset = 0) {
    let at = bootOffset;
    const clock = createServerClock(() => at);
    return {
        clock,
        setTime: (time) => { at = bootOffset + time; },
        sample(start, uplink, processing, downlink) {
            at = bootOffset + start + uplink + processing + downlink;
            clock.observe({ server_received_at_ms: epoch + start + uplink, server_now_ms: epoch + start + uplink + processing }, bootOffset + start, at);
        },
        read(timer = running) { return displayedTimerSeconds(timer, calculateElapsedMilliseconds(timer, clock)); },
    };
}

test('three devices with different monotonic origins and server processing delays show the same countdown', () => {
    const devices = [device(100), device(850000), device(32)];
    for (const [i, client] of devices.entries()) {
        for (let sample = 0; sample < 3; sample++) client.sample(sample * 1000, 10 + i * 10, 25 + i * 200, 10 + i * 10);
        assert.equal(client.clock.synchronized, true);
        client.setTime(17300);
    }
    assert.deepEqual(devices.map((client) => client.read()), [103, 103, 103]);
});

test('late samples and delayed duplicate broadcasts never rewind 00:57 to 00:59', () => {
    const client = device();
    for (let i = 0; i < 3; i++) client.sample(i * 100, 5, 5, 5);
    client.setTime(63500);
    assert.equal(client.read(), 57);
    client.sample(63500, 5, 10, 2200);
    assert.equal(client.read(), 55);
    const state = { event_id: 'event', match_id: 'match', timer: running, server_now_ms: epoch + 500 };
    const delayed = acceptTimerState(state, { ...state, server_now_ms: epoch + 100 });
    assert.equal(delayed, state);
    assert.equal(client.read(delayed.timer), 55);
});

test('clock correction after old samples expire slews without ever running backwards', () => {
    const client = device();
    for (let i = 0; i < 3; i++) client.sample(i * 100, 5, 5, 5);
    client.setTime(130000);
    let previous = client.clock.now();
    client.sample(130000, 5, 10, 2000);
    for (let i = 0; i < 200; i++) {
        client.setTime(132015 + i * 50);
        const current = client.clock.now();
        assert.ok(current >= previous);
        previous = current;
    }
});

test('pause uses the same authoritative milliseconds on all devices regardless of arrival delay', () => {
    const clients = [device(), device(50000), device(400)];
    clients.forEach((client, i) => {
        for (let sample = 0; sample < 3; sample++) client.sample(sample * 100, 5, 5, 5);
        client.setTime(37650 + i * 600);
    });
    const paused = { ...running, status: 'paused', started_at_ms: null, elapsed_ms: 37650, version: 3 };
    assert.deepEqual(clients.map((client) => client.read(paused)), [83, 83, 83]);
    clients.forEach((client) => client.setTime(45000));
    assert.deepEqual(clients.map((client) => client.read(paused)), [83, 83, 83]);
    const resumed = { ...paused, status: 'running', started_at_ms: epoch + 45000, version: 4 };
    clients.forEach((client) => client.setTime(50500));
    assert.deepEqual(clients.map((client) => client.read(resumed)), [77, 77, 77]);
});

test('old snapshots cannot undo a pause, reset, or switch to another match', () => {
    const current = { event_id: 'event', match_id: 'new', timer: { ...running, version: 5 }, server_now_ms: epoch + 2000 };
    assert.equal(acceptTimerState(current, { ...current, timer: { ...running, version: 4 }, server_now_ms: epoch + 3000 }), current);
    assert.equal(acceptTimerState(current, { ...current, match_id: 'old', observed_at_ms: epoch + 1000, server_now_ms: epoch + 4000 }), current);
    assert.equal(acceptTimerState(current, { ...current, event_id: 'other', server_now_ms: epoch + 5000 }), current);
    const reset = { ...current, timer: { ...running, status: 'stopped', elapsed_ms: 0, version: 6 }, server_now_ms: epoch + 3000 };
    assert.equal(acceptTimerState(current, reset), reset);
});

test('equal versions are idempotent and conflicting websocket state requires a canonical snapshot', () => {
    const current = {
        event_id: 'event', court_id: 'court', match_id: 'match', match_status: 'in_progress',
        timer: { ...running, status: 'paused', started_at_ms: null, elapsed_ms: 34000, version: 8 },
        server_now_ms: epoch + 1000,
    };
    const duplicate = { ...current, server_now_ms: epoch + 5000 };
    const conflict = {
        ...current,
        timer: { ...current.timer, status: 'running', started_at_ms: epoch + 5000 },
        server_now_ms: epoch + 5000,
    };

    assert.equal(hasTimerStateConflict(current, duplicate), false);
    assert.equal(acceptTimerState(current, duplicate), current);
    assert.equal(hasTimerStateConflict(current, conflict), true);
    assert.equal(acceptTimerState(current, conflict), current);
    assert.equal(acceptTimerState(current, conflict, { canonical: true }), conflict);
});

test('state from another court is rejected even when its version and timestamp are newer', () => {
    const current = {
        event_id: 'event', court_id: 'court-a', match_id: 'match',
        timer: { ...running, version: 4 }, server_now_ms: epoch + 1000,
    };
    const otherCourt = {
        ...current, court_id: 'court-b', timer: { ...running, version: 9 }, server_now_ms: epoch + 5000,
    };

    assert.equal(acceptTimerState(current, otherCourt), current);
});

test('reset, direction and expiration use the same display calculation', () => {
    const client = device();
    const reset = { ...running, status: 'stopped', elapsed_ms: 0, version: 8 };
    assert.equal(client.read(reset), 120);
    assert.equal(client.read({ ...reset, direction: 'up' }), 0);
    assert.equal(displayedTimerSeconds(running, 120001), 0);
    assert.equal(displayedTimerSeconds({ ...running, direction: 'up' }, 120001), 120);
    assert.equal(displayedTimerSeconds(running, 119999), 1);
    assert.equal(displayedTimerSeconds(running, 120000), 0);
});

test('first calibration uses the best of three samples before exposing a running clock', () => {
    const client = device();
    client.sample(0, 1000, 5, 5);
    assert.equal(client.clock.synchronized, false);
    client.sample(1100, 5, 5, 5);
    client.sample(1300, 5, 5, 5);
    client.setTime(63500);
    assert.equal(client.clock.synchronized, true);
    assert.equal(client.read(), 57);
});

test('returning from device sleep discards the pre-sleep clock calibration', () => {
    let localTime = 0;
    const clock = createServerClock(() => localTime);
    for (let i = 0; i < 3; i++) {
        localTime = i * 100 + 20;
        clock.observe({ server_received_at_ms: epoch + i * 100 + 10, server_now_ms: epoch + i * 100 + 10 }, i * 100, localTime);
    }
    clock.recalibrate();
    assert.equal(clock.synchronized, false);
    for (let i = 0; i < 3; i++) {
        const sentAt = 300 + i * 100;
        localTime = sentAt + 20;
        clock.observe({ server_received_at_ms: epoch + 60000 + sentAt + 10, server_now_ms: epoch + 60000 + sentAt + 10 }, sentAt, localTime);
    }
    assert.equal(clock.synchronized, true);
    assert.equal(clock.now(), epoch + 60520);
});

test('timer fallback polling stays responsive without refreshing idle connected screens every second', () => {
    assert.equal(timerSynchronizationPollDelay({ connected: true, synchronized: false, timerStatus: 'stopped' }), 300);
    assert.equal(timerSynchronizationPollDelay({ connected: true, synchronized: true, timerStatus: 'running' }), 1500);
    assert.equal(timerSynchronizationPollDelay({ connected: true, synchronized: true, timerStatus: 'paused' }), 5000);
    assert.equal(timerSynchronizationPollDelay({ connected: false, synchronized: true, timerStatus: 'running' }), 500);
    assert.equal(timerSynchronizationPollDelay({ connected: false, synchronized: true, timerStatus: 'paused' }), 1000);
    assert.equal(timerSynchronizationPollDelay({ connected: false, synchronized: true, timerStatus: 'running', visible: false }), 30000);
});

test('the court uses the stop time from the timer feed even when the details still say running', () => {
    const staleMatch = { id: 'match', category_name: 'Randori', timer: running };
    const stopped = { ...running, status: 'stopped', elapsed_ms: 36789, version: 3 };
    const official = { match_id: 'match', match_status: 'completed', timer: stopped };
    const match = monitorMatchForTimer({ active_match: staleMatch }, official);
    assert.equal(match.timer, stopped);
    assert.equal(displayedTimerSeconds(match.timer, calculateElapsedMilliseconds(match.timer)), 84);
    assert.equal(monitorMatchForTimer({ active_match: staleMatch }, { ...official, match_id: 'next' }).category_name, undefined);
    assert.equal(monitorMatchForTimer({ active_match: staleMatch }, { match_id: null, timer: null }), null);
});

test('a running monitor stops presenting an estimate after its last confirmation becomes stale', () => {
    assert.equal(shouldShowRunningTimer(running, null, 250), false);
    assert.equal(shouldShowRunningTimer(running, 1000, 3499), true);
    assert.equal(shouldShowRunningTimer(running, 1000, 3500), false);
    assert.equal(shouldShowRunningTimer({ ...running, status: 'paused' }, null, 5000), true);
    assert.equal(calculateElapsedMilliseconds(running), 0);
});

test('repeated HTTP confirmation prevents older messages from another match rewinding the court', () => {
    const current = { event_id: 'event', court_id: 'court', match_id: 'current', timer: running, server_now_ms: epoch };
    const confirmed = acceptTimerState(current, { ...current, observed_at_ms: epoch + 1000 }, { canonical: true });
    const stale = { ...current, match_id: 'previous', server_now_ms: epoch + 500 };
    assert.equal(acceptTimerState(confirmed, stale), confirmed);
});

test('the first HTTP sample corrects a slow initial page before the monitor trusts a running timer', () => {
    let localTime = 0;
    const clock = createServerClock(() => localTime, epoch - 3000);
    assert.equal(clock.hasSample, false);
    localTime = 40;
    clock.observe({ server_received_at_ms: epoch + 15, server_now_ms: epoch + 25 }, 0, localTime);
    assert.equal(clock.hasSample, true);
    assert.equal(clock.now(), epoch + 40);
    clock.recalibrate();
    assert.equal(clock.hasSample, false);
});
