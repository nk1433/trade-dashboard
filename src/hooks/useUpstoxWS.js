import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useMarketDataSocket } from "./useMarketDataSocket";
import { useMarketFeedUrl } from "./useMarketFeedUrl";
import universe from "../index/universe.json";
import { usePortfolioDataSocket } from "./usePorfolio";
import { usePortfolioSocket } from "./usePortfolioSocket";
import { isUpstoxsWs } from "../utils/config";
import { useSandboxWS } from "./useSandboxWS";
import { applyBatchLiveUpdate } from "../Store/upstoxs";

// Upstox Normal tier combined Full subscription limit is 1500 instrument keys
const MAX_NORMAL_FULL_KEYS = 1500;
const instruments = Array.from(
  new Set(universe.map((script) => script.instrument_key).filter(Boolean))
).slice(0, MAX_NORMAL_FULL_KEYS);

const LEADER_STORAGE_KEY = "upstox_ws_leader";
const LEADER_TTL_MS = 6000;
const LEADER_HEARTBEAT_MS = 2000;
export const WS_BROADCAST_CHANNEL = "upstox_ws_feed";

export const useUpstoxWS = (token, isReady = true) => {
  const dispatch = useDispatch();
  const tabIdRef = useRef(`tab_${Math.random().toString(36).slice(2)}_${Date.now()}`);
  const [isLeader, setIsLeader] = useState(() => typeof BroadcastChannel === "undefined");

  // Single-leader tab election so multiple open tabs share 1 user WS connection
  // and stay within Upstox Normal limits (2 connections/user, 1500 combined Full keys).
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") {
      setIsLeader(true);
      return;
    }

    const tabId = tabIdRef.current;
    const channel = new BroadcastChannel(WS_BROADCAST_CHANNEL);

    const tryClaimLeadership = () => {
      try {
        const now = Date.now();
        const raw = localStorage.getItem(LEADER_STORAGE_KEY);
        const current = raw ? JSON.parse(raw) : null;
        const expired = !current || !current.expiresAt || current.expiresAt <= now;

        if (expired || current.tabId === tabId) {
          localStorage.setItem(
            LEADER_STORAGE_KEY,
            JSON.stringify({ tabId, expiresAt: now + LEADER_TTL_MS })
          );
          setIsLeader(true);
        } else {
          setIsLeader(false);
        }
      } catch {
        setIsLeader(true);
      }
    };

    channel.onmessage = (event) => {
      if (event.data?.type === "batch_update" && event.data?.sender !== tabId) {
        dispatch(applyBatchLiveUpdate(event.data.payload));
      }
    };

    tryClaimLeadership();
    const timer = setInterval(tryClaimLeadership, LEADER_HEARTBEAT_MS);

    const releaseLeadership = () => {
      try {
        const raw = localStorage.getItem(LEADER_STORAGE_KEY);
        const current = raw ? JSON.parse(raw) : null;
        if (current?.tabId === tabId) {
          localStorage.removeItem(LEADER_STORAGE_KEY);
        }
      } catch {
        // ignore storage errors on unload
      }
    };

    window.addEventListener("beforeunload", releaseLeadership);

    return () => {
      clearInterval(timer);
      window.removeEventListener("beforeunload", releaseLeadership);
      releaseLeadership();
      channel.close();
    };
  }, [dispatch]);

  const activeToken = isLeader ? token : null;
  const { wsUrl, error: marketUrlError, refreshUrl: refreshMarketUrl } = useMarketFeedUrl(activeToken);
  const { porfolioWsUrl, error: portfolioUrlError, refreshUrl: refreshPortfolioUrl } = usePortfolioSocket(activeToken);

  const marketRetryCountRef = useRef(0);
  const portfolioRetryCountRef = useRef(0);

  useEffect(() => {
    if (wsUrl) marketRetryCountRef.current = 0;
  }, [wsUrl]);

  useEffect(() => {
    if (porfolioWsUrl) portfolioRetryCountRef.current = 0;
  }, [porfolioWsUrl]);

  useEffect(() => {
    if (!isUpstoxsWs || !isReady || !activeToken || !marketUrlError) return;
    const attempt = marketRetryCountRef.current;
    const delay = Math.min(3000 * Math.pow(2, attempt), 30000);
    marketRetryCountRef.current = attempt + 1;
    const timer = setTimeout(() => refreshMarketUrl(), delay);
    return () => clearTimeout(timer);
  }, [marketUrlError, isReady, activeToken, refreshMarketUrl]);

  useEffect(() => {
    if (!isReady || !activeToken || !portfolioUrlError) return;
    const attempt = portfolioRetryCountRef.current;
    const delay = Math.min(3000 * Math.pow(2, attempt), 30000);
    portfolioRetryCountRef.current = attempt + 1;
    const timer = setTimeout(() => refreshPortfolioUrl(), delay);
    return () => clearTimeout(timer);
  }, [portfolioUrlError, isReady, activeToken, refreshPortfolioUrl]);

  const request = useMemo(() => ({
    guid: "someguid",
    method: "sub",
    data: {
      mode: "full",
      instrumentKeys: instruments,
    },
  }), []);

  useMarketDataSocket({
    wsUrl: (isUpstoxsWs && isReady && isLeader) ? wsUrl : null,
    request: (isUpstoxsWs && isReady && isLeader) ? request : null,
    onReconnectNeeded: refreshMarketUrl,
    broadcastChannelName: WS_BROADCAST_CHANNEL,
    tabId: tabIdRef.current,
  });

  useSandboxWS({
    request: (!isUpstoxsWs && isReady && isLeader) ? request : null,
  });

  usePortfolioDataSocket({
    porfolioWsUrl: (isReady && isLeader) ? porfolioWsUrl : null,
    onReconnectNeeded: refreshPortfolioUrl,
  });
};
