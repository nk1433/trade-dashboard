import { useEffect, useState, useRef } from "react";

export function usePortfolioDataSocket({ porfolioWsUrl, onReconnectNeeded }) {
    const [isConnected, setIsConnected] = useState(false);
    const retryCountRef = useRef(0);
    const onReconnectNeededRef = useRef(onReconnectNeeded);

    useEffect(() => {
        onReconnectNeededRef.current = onReconnectNeeded;
    }, [onReconnectNeeded]);

    useEffect(() => {
        let ws = null;
        let isMounted = true;
        let intentionalClose = false;
        let reconnectTimer = null;

        const scheduleReconnect = () => {
            if (!isMounted || intentionalClose || reconnectTimer) return;
            const attempt = retryCountRef.current;
            const delay = Math.min(3000 * Math.pow(2, attempt), 30000);
            retryCountRef.current = attempt + 1;
            reconnectTimer = setTimeout(() => {
                reconnectTimer = null;
                if (isMounted && !intentionalClose) {
                    onReconnectNeededRef.current?.();
                }
            }, delay);
        };

        const start = () => {
            ws = new WebSocket(porfolioWsUrl);

            ws.onopen = () => {
                if (!isMounted) {
                    ws.close();
                    return;
                }
                retryCountRef.current = 0;
                setIsConnected(true);
            };

            ws.onclose = () => {
                if (!isMounted) return;
                setIsConnected(false);
                if (!intentionalClose) scheduleReconnect();
            };

            ws.onmessage = async (event) => {
                console.log('event from porfolio socket', event);
            };

            ws.onerror = () => {
                if (!isMounted) return;
                setIsConnected(false);
            };
        };

        if (porfolioWsUrl) start();

        return () => {
            intentionalClose = true;
            isMounted = false;
            if (reconnectTimer) clearTimeout(reconnectTimer);
            if (ws) ws.close();
        };
    }, [porfolioWsUrl]);

    return { isConnected };
}
