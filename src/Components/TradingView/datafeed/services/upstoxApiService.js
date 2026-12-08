import axios from "axios";
import { BACKEND_URL } from "../../../../utils/config";

const getBaseUrl = () => {
    const env = import.meta.env.VITE_ENV;
    return env === 'DEV' ? 'http://localhost:3015' : (import.meta.env.VITE_PROD_HOST || BACKEND_URL);
};

const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return {
        'Accept': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    };
};

export const fetchHistoricalData = async (instrumentKey, category, value, fromDate, toDate) => {
    const url = `${getBaseUrl()}/api/candles/historical`;
    return axios.get(url, {
        params: { instrumentKey, category, value, fromDate, toDate },
        headers: getAuthHeaders(),
    });
};

export const fetchIntradayData = async (instrumentKey, category, value) => {
    const url = `${getBaseUrl()}/api/candles/intraday`;
    return axios.get(url, {
        params: { instrumentKey, category, value },
        headers: getAuthHeaders(),
    });
};
