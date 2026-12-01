import { useCallback, useEffect, useRef, useState } from 'react';
import {
    acceptTimerState,
    createServerClock,
    hasTimerStateConflict,
    monotonicNow,
    shouldShowRunningTimer,
    timerConfirmationWindowMs,
    timerSynchronizationPollDelay,
} from './timerSynchronization';
import { listenForPaniteraTimerState } from './timerChannel';

export default function useLiveTimer({ initialState, stateUrl, channelName, publicChannel = false, pinnedMatchId, eventId, courtId, onChange }) {
    const [state, setState] = useState(initialState);
    const stateRef = useRef(initialState);
    const clockRef = useRef(null);
    if (!clockRef.current) clockRef.current = createServerClock(monotonicNow, initialState?.server_now_ms);
    const [connected, setConnected] = useState(false);
    const [httpConnected, setHttpConnected] = useState(true);
    const [synchronized, setSynchronized] = useState(false);
    const [syncGeneration, setSyncGeneration] = useState(0);
    const [confirmedAt, setConfirmedAt] = useState(null);
    const [expiredConfirmation, setExpiredConfirmation] = useState(null);
    const requestRef = useRef(null);
    const scopeRef = useRef(stateUrl);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const expectedMatchId = courtId ? pinnedMatchId : initialState?.match_id;

    const acceptState = useCallback((incoming, options = {}) => {
        const current = stateRef.current;
        const next = acceptTimerState(current, incoming, options);
        if (options.confirmed && incoming && next
            && incoming.event_id === next.event_id && incoming.court_id === next.court_id
            && incoming.match_id === next.match_id && incoming.timer?.version === next.timer?.version
            && !hasTimerStateConflict(next, incoming)) {
            setConfirmedAt(monotonicNow());
        }
        if (next === current) return;
        stateRef.current = next;
        setState(next);
        if (next.match_id !== current?.match_id || next.timer?.version !== current?.timer?.version
            || next.match_status !== current?.match_status) onChangeRef.current?.(next, current);
    }, []);

    useEffect(() => {
        if (scopeRef.current !== stateUrl) {
            scopeRef.current = stateUrl;
            stateRef.current = initialState;
            setState(initialState);
            setConfirmedAt(null);
        } else {
            acceptState(initialState, { canonical: true });
        }
    }, [initialState, stateUrl, acceptState]);

    const refresh = useCallback(async () => {
        if (requestRef.current || !stateUrl) return;
        const controller = new AbortController();
        requestRef.current = controller;
        const timeout = window.setTimeout(() => controller.abort(), 1800);
        const sentAt = monotonicNow();
        try {
            const response = await fetch(stateUrl, {
                headers: { Accept: 'application/json' }, cache: 'no-store', signal: controller.signal,
            });
            if (!response.ok) throw new Error('Sinkronisasi timer gagal.');
            const payload = await response.json();
            const receivedAt = monotonicNow();
            if (controller.signal.aborted) return;
            clockRef.current.observe(payload, sentAt, receivedAt);
            setSynchronized(clockRef.current.synchronized);
            acceptState(payload, { canonical: true, confirmed: true });
            setHttpConnected(true);
        } catch {
            if (requestRef.current === controller) setHttpConnected(false);
        } finally {
            window.clearTimeout(timeout);
            if (requestRef.current === controller) requestRef.current = null;
        }
    }, [stateUrl, acceptState]);

    const resynchronize = useCallback(() => {
        requestRef.current?.abort();
        requestRef.current = null;
        clockRef.current.recalibrate();
        setSynchronized(false);
        setConfirmedAt(null);
        setSyncGeneration((generation) => generation + 1);
    }, []);

    useEffect(() => {
        let cancelled = false;
        let timeout;
        const poll = async () => {
            await refresh();
            if (!cancelled) {
                const delay = timerSynchronizationPollDelay({
                    connected,
                    synchronized: clockRef.current.synchronized,
                    timerStatus: stateRef.current?.timer?.status,
                    visible: document.visibilityState === 'visible',
                });
                timeout = window.setTimeout(poll, delay + Math.random() * 100);
            }
        };
        poll();
        return () => { cancelled = true; window.clearTimeout(timeout); };
    }, [refresh, connected, syncGeneration, state?.timer?.status]);

    useEffect(() => {
        const reconnect = () => {
            resynchronize();
            refresh();
        };
        const onVisible = () => {
            if (document.visibilityState === 'visible') reconnect();
        };
        const offline = () => {
            requestRef.current?.abort();
            setConfirmedAt(null);
            setHttpConnected(false);
        };
        window.addEventListener('online', reconnect);
        window.addEventListener('offline', offline);
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            window.removeEventListener('online', reconnect);
            window.removeEventListener('offline', offline);
            document.removeEventListener('visibilitychange', onVisible);
            requestRef.current?.abort();
            requestRef.current = null;
        };
    }, [refresh, resynchronize]);

    useEffect(() => {
        if (!window.Echo || !channelName) return undefined;
        const channel = publicChannel ? window.Echo.channel(channelName) : window.Echo.private(channelName);
        const subscribed = () => { setConnected(true); refresh(); };
        const disconnected = () => setConnected(false);
        const handleState = (incoming) => {
            if (incoming.event_id !== eventId || (courtId && incoming.court_id !== courtId)) return;
            if (expectedMatchId && incoming.match_id !== expectedMatchId) return;
            const isCurrent = stateRef.current?.match_id === incoming.match_id;
            if (courtId && !isCurrent && ['pending', 'completed'].includes(incoming.match_status)) {
                refresh();
                return;
            }
            if (hasTimerStateConflict(stateRef.current, incoming)) {
                refresh();
                return;
            }
            acceptState(incoming, { confirmed: true });
            if (courtId && incoming.action === 'release' && !expectedMatchId) refresh();
            if (!clockRef.current.synchronized) refresh();
        };
        const connection = window.Echo.connector?.pusher?.connection;
        const onConnectionChange = ({ current }) => {
            if (current !== 'connected') setConnected(false);
            else refresh();
        };
        connection?.bind('state_change', onConnectionChange);
        if (channel.subscription?.subscribed) subscribed();
        channel.subscription?.bind('pusher:subscription_succeeded', subscribed);
        channel.subscription?.bind('pusher:subscription_error', disconnected);
        const stopListeningForTimer = listenForPaniteraTimerState(channel, handleState);
        return () => {
            connection?.unbind('state_change', onConnectionChange);
            stopListeningForTimer();
            channel.subscription?.unbind('pusher:subscription_succeeded', subscribed);
            channel.subscription?.unbind('pusher:subscription_error', disconnected);
            window.Echo.leave(channelName);
        };
    }, [acceptState, channelName, courtId, eventId, expectedMatchId, publicChannel, refresh]);

    useEffect(() => {
        if (confirmedAt === null || state?.timer?.status !== 'running') return undefined;
        const timeout = window.setTimeout(() => setExpiredConfirmation(confirmedAt),
            Math.max(0, confirmedAt + timerConfirmationWindowMs - monotonicNow()));
        return () => window.clearTimeout(timeout);
    }, [confirmedAt, state?.timer?.status]);

    const sameScope = scopeRef.current === stateUrl;
    const visibleState = sameScope ? state : initialState;
    const lastConfirmation = sameScope && clockRef.current.hasSample && confirmedAt !== expiredConfirmation ? confirmedAt : null;
    const timerFresh = shouldShowRunningTimer(visibleState?.timer, lastConfirmation, monotonicNow());
    return { state: visibleState, acceptState, refresh, serverClock: clockRef.current, connected, httpConnected, synchronized, timerFresh };
}
