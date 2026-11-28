import { useEffect, useState, useRef } from "react";
import protobuf from "protobufjs";
import { useDispatch, useSelector } from "react-redux";
import { updateWatchlistWithMetrics, applyBatchLiveUpdate } from "../Store/upstoxs";
import universe from '../index/universe.json';
import socketEventEmitter from "../utils/socketEventEmitter";

const scriptMap = universe.reduce((acc, script) => {
    acc[script.instrument_key] = script;
    return acc;
}, {});

let protobufRoot = null;
const initProtobuf = async () => {
    if (!protobufRoot) {
        try {
            const protoUrl = `${import.meta.env.BASE_URL}MarketDataFeedV3.proto`;
            console.log("useMarketDataSocket: Loading proto from", protoUrl);
            protobufRoot = await protobuf.load(protoUrl);
            console.log("useMarketDataSocket: Protobuf loaded successfully");
        } catch (error) {
            console.error("useMarketDataSocket: Failed to load protobuf", error);
            throw error;
        }
    }
};

const blobToArrayBuffer = async (blob) => {
    if ("arrayBuffer" in blob) return await blob.arrayBuffer();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Blob read failed"));
        reader.readAsArrayBuffer(blob);
    });
};

const decodeProfobuf = (buffer) => {
    if (!protobufRoot) return null;
    const FeedResponse = protobufRoot.lookupType(
        "com.upstox.marketdatafeederv3udapi.rpc.proto.FeedResponse"
    );
    return FeedResponse.decode(buffer);
};

const FLUSH_INTERVAL_MS = 400;
const STALE_SOCKET_MS = 45000;
const WATCHDOG_INTERVAL_MS = 15000;
const MAX_RECONNECT_DELAY_MS = 30000;

export function useMarketDataSocket({ wsUrl, request, onReconnectNeeded, broadcastChannelName, tabId }) {
    const [isConnected, setIsConnected] = useState(false);
    const portfolio = useSelector((state) => state.portfolio);
    const tradingMode = useSelector((state) => state.settings?.tradingMode || 'PAPER');
    const stats = useSelector((state) => state.orders.stats);
    const marketStatus = useSelector((state) => state.marketStatus?.marketStatus);
    const dispatch = useDispatch();

    const statsRef = useRef(stats);
    const portfolioRef = useRef(portfolio);
    const tradingModeRef = useRef(tradingMode);
    const marketStatusRef = useRef(marketStatus);
    const requestRef = useRef(request);
    const onReconnectNeededRef = useRef(onReconnectNeeded);

    const retryCountRef = useRef(0);
    const lastMessageAtRef = useRef(0);
    const pendingFeedsRef = useRef({});
    const flushTimerRef = useRef(null);
    const isFlushingRef = useRef(false);
    const broadcastRef = useRef(null);

    useEffect(() => {
        if (!broadcastChannelName || typeof BroadcastChannel === "undefined") return;
        const ch = new BroadcastChannel(broadcastChannelName);
        broadcastRef.current = ch;
        return () => {
            broadcastRef.current = null;
            ch.close();
        };
    }, [broadcastChannelName]);

    useEffect(() => {
        statsRef.current = stats;
        portfolioRef.current = portfolio;
        tradingModeRef.current = tradingMode;
        marketStatusRef.current = marketStatus;
        requestRef.current = request;
        onReconnectNeededRef.current = onReconnectNeeded;
    }, [stats, portfolio, tradingMode, marketStatus, request, onReconnectNeeded]);

    useEffect(() => {
        let ws = null;
        let isMounted = true;
        let intentionalClose = false;
        let reconnectTimer = null;
        let watchdogTimer = null;

        const flushPendingFeeds = async () => {
            if (!isMounted || isFlushingRef.current) return;
            const feedsBatch = pendingFeedsRef.current;
            const keys = Object.keys(feedsBatch);
            if (keys.length === 0) return;

            pendingFeedsRef.current = {};
            isFlushingRef.current = true;
            try {
                const batchResult = await updateWatchlistWithMetrics(
                    { feeds: feedsBatch },
                    scriptMap,
                    portfolioRef.current,
                    statsRef.current,
                    { tradingMode: tradingModeRef.current }
                );
                if (isMounted) {
                    dispatch(applyBatchLiveUpdate(batchResult));
                    broadcastRef.current?.postMessage({
                        type: "batch_update",
                        sender: tabId,
                        payload: batchResult,
                    });
                }
            } catch (err) {
                console.error("useMarketDataSocket: Failed flushing metrics batch:", err);
            } finally {
                isFlushingRef.current = false;
            }
        };

        const scheduleReconnect = (reason) => {
            if (!isMounted || intentionalClose || reconnectTimer) return;
            const attempt = retryCountRef.current;
            const delay = Math.min(2000 * Math.pow(2, attempt), MAX_RECONNECT_DELAY_MS);
            retryCountRef.current = attempt + 1;
            console.log(`useMarketDataSocket: Scheduling reconnect (${reason}) in ${delay}ms (attempt ${attempt + 1})`);
            reconnectTimer = setTimeout(() => {
                reconnectTimer = null;
                if (isMounted && !intentionalClose) {
                    onReconnectNeededRef.current?.();
                }
            }, delay);
        };

        const start = async () => {
            try {
                await initProtobuf();
            } catch {
                scheduleReconnect("protobuf_init_failed");
                return;
            }

            if (!isMounted) return;

            console.log("useMarketDataSocket: Connecting to", wsUrl);
            ws = new WebSocket(wsUrl);

            ws.onopen = () => {
                if (!isMounted) {
                    ws.close();
                    return;
                }
                retryCountRef.current = 0;
                lastMessageAtRef.current = Date.now();
                setIsConnected(true);
                console.log("useMarketDataSocket: Connected");

                const enc = new TextEncoder();
                if (requestRef.current) {
                    ws.send(enc.encode(JSON.stringify(requestRef.current)));
                }
            };

            ws.onclose = (evt) => {
                if (!isMounted) return;
                setIsConnected(false);
                console.log("useMarketDataSocket: Disconnected", evt?.code, evt?.reason || "");
                if (!intentionalClose) {
                    scheduleReconnect(`close_${evt?.code || 0}`);
                }
            };

            ws.onerror = () => {
                if (!isMounted) return;
                setIsConnected(false);
            };

            ws.onmessage = async (event) => {
                if (!isMounted) return;
                lastMessageAtRef.current = Date.now();
                try {
                    const arrayBuffer = await blobToArrayBuffer(event.data);
                    const buffer = new Uint8Array(arrayBuffer);
                    const response = decodeProfobuf(buffer);

                    if (response?.type === 1 && response.feeds) {
                        // Immediate tick delivery for TradingView chart candles
                        socketEventEmitter.emit('market-data', response);

                        // Coalesce rapid ticks per instrument before updating Redux
                        Object.assign(pendingFeedsRef.current, response.feeds);
                        if (!flushTimerRef.current) {
                            flushTimerRef.current = setTimeout(() => {
                                flushTimerRef.current = null;
                                flushPendingFeeds();
                            }, FLUSH_INTERVAL_MS);
                        }
                    }
                } catch (err) {
                    console.error("useMarketDataSocket: Error decoding message:", err);
                }
            };

            // Watchdog: detect silent/half-open connections during active market hours
            watchdogTimer = setInterval(() => {
                if (!isMounted || !ws) return;
                if (
                    marketStatusRef.current === 'OPEN' &&
                    ws.readyState === WebSocket.OPEN &&
                    lastMessageAtRef.current > 0 &&
                    Date.now() - lastMessageAtRef.current > STALE_SOCKET_MS
                ) {
                    console.warn("useMarketDataSocket: Stale stream detected (>45s without ticks), recycling socket...");
                    ws.close();
                }
            }, WATCHDOG_INTERVAL_MS);
        };

        const handleWakeOrOnline = () => {
            if (!isMounted || intentionalClose) return;
            if (document.visibilityState === 'hidden') return;

            const staleOpen =
                marketStatusRef.current === 'OPEN' &&
                lastMessageAtRef.current > 0 &&
                Date.now() - lastMessageAtRef.current > STALE_SOCKET_MS;

            if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING || staleOpen) {
                if (reconnectTimer) {
                    clearTimeout(reconnectTimer);
                    reconnectTimer = null;
                }
                retryCountRef.current = 0;
                if (ws && ws.readyState === WebSocket.OPEN) {
                    ws.close();
                } else {
                    onReconnectNeededRef.current?.();
                }
            }
        };

        if (wsUrl && request) {
            start();
            window.addEventListener('online', handleWakeOrOnline);
            document.addEventListener('visibilitychange', handleWakeOrOnline);
        }

        return () => {
            intentionalClose = true;
            isMounted = false;
            window.removeEventListener('online', handleWakeOrOnline);
            document.removeEventListener('visibilitychange', handleWakeOrOnline);
            if (reconnectTimer) clearTimeout(reconnectTimer);
            if (watchdogTimer) clearInterval(watchdogTimer);
            if (flushTimerRef.current) {
                clearTimeout(flushTimerRef.current);
                flushTimerRef.current = null;
            }
            if (ws) ws.close();
        };
    }, [wsUrl, Boolean(request)]);

    return { isConnected };
}
