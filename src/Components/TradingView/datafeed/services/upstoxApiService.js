import axios from "axios";

const BASE_URL = "https://api.upstox.com/v3/historical-candle";

const getWithRetry = async (url, retries = 2) => {
    const token = localStorage.getItem('upstox_access_token') || import.meta.env.VITE_UPSTOXS_ACCESS_KEY;
    const headers = {
        'Accept': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    };

    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            return await axios.get(url, { headers });
        } catch (err) {
            const status = err?.response?.status;
            // Retry without auth header if local token expired
            if (status === 401 && headers.Authorization) {
                delete headers.Authorization;
                continue;
            }
            if (status === 429 && attempt < retries) {
                await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
                continue;
            }
            throw err;
        }
    }
};

export const fetchHistoricalData = async (instrumentKey, category, value, fromDate, toDate) => {
    const encodedKey = encodeURIComponent(instrumentKey);
    const url = `${BASE_URL}/${encodedKey}/${category}/${value}/${toDate}/${fromDate}`;
    return getWithRetry(url);
};

export const fetchIntradayData = async (instrumentKey, category, value) => {
    const encodedKey = encodeURIComponent(instrumentKey);
    const url = `${BASE_URL}/intraday/${encodedKey}/${category}/${value}`;
    return getWithRetry(url);
};
