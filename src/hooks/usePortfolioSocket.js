import { useCallback, useEffect, useState } from "react";

export function usePortfolioSocket(token) {
    const [porfolioWsUrl, setPorfolioWsUrl] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [refreshNonce, setRefreshNonce] = useState(0);

    const refreshUrl = useCallback(() => {
        setRefreshNonce((n) => n + 1);
    }, []);

    useEffect(() => {
        if (!token) {
            setPorfolioWsUrl(null);
            setLoading(false);
            return;
        }

        let cancelled = false;
        setLoading(true);
        setError(null);

        const fetchUrl = async () => {
            try {
                const baseUrl = 'https://api.upstox.com/v2/feed/portfolio-stream-feed/authorize';
                const headers = {
                    "Content-type": "application/json",
                    "Accept": "application/json",
                    Authorization: "Bearer " + token,
                };
                const response = await fetch(baseUrl, {
                    method: "GET",
                    headers,
                });
                if (!response.ok) throw new Error(`Portfolio authorize failed (${response.status})`);
                const res = await response.json();
                if (!cancelled) {
                    setPorfolioWsUrl(res?.data?.authorizedRedirectUri || null);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err);
                    setPorfolioWsUrl(null);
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

    return { porfolioWsUrl, loading, error, refreshUrl };
}
