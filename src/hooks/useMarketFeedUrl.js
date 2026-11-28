import { useCallback, useEffect, useState } from "react";

export function useMarketFeedUrl(token) {
    const [wsUrl, setWsUrl] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [refreshNonce, setRefreshNonce] = useState(0);

    const refreshUrl = useCallback(() => {
        setRefreshNonce((n) => n + 1);
    }, []);

    useEffect(() => {
        if (!token) {
            setWsUrl(null);
            setLoading(false);
            return;
        }

        let cancelled = false;
        setLoading(true);
        setError(null);

        const fetchUrl = async () => {
            try {
                const url = "https://api.upstox.com/v3/feed/market-data-feed/authorize";
                const headers = {
                    "Content-type": "application/json",
                    Authorization: "Bearer " + token,
                };
                const response = await fetch(url, {
                    method: "GET",
                    headers,
                });
                if (!response.ok) throw new Error(`Authorize failed (${response.status})`);
                const res = await response.json();
                if (!cancelled) {
                    setWsUrl(res?.data?.authorizedRedirectUri || null);
                }
            } catch (err) {
                console.error("useMarketFeedUrl: Error fetching URL", err);
                if (!cancelled) {
                    setError(err);
                    setWsUrl(null);
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchUrl();
        return () => {
            cancelled = true;
        };
    }, [token, refreshNonce]);

    return { wsUrl, loading, error, refreshUrl };
}
