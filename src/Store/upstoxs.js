import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { calculateAllocationIntent, computeMetrics } from "../utils/calculateMetrics";
import moment from "moment";
import universeList from "../index/universe.json";

const universeByKey = universeList.reduce((acc, s) => {
    acc[s.instrument_key] = s;
    return acc;
}, {});


const getMarketQuote = async (instrumentKey) => {
    const liveResponse = await fetch(
        `https://api.upstox.com/v3/market-quote/ohlc?instrument_key=${instrumentKey}&interval=1d`,
        {
            headers: {
                Authorization: `Bearer ${localStorage.getItem('upstox_access_token') || import.meta.env.VITE_UPSTOXS_ACCESS_KEY}`,
            },
        }
    );

    return await liveResponse.json();
};

const getStats = async () => {
    const env = import.meta.env.VITE_ENV;
    console.log(env);
    const baseUrl = env === 'DEV' ? 'http://localhost:3015' : import.meta.env.VITE_PROD_HOST;

    const stats = await fetch(
        `${baseUrl}/stats/all`,
        {
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`,
            },
        }
    );

    return await stats.json();
};

export const getStatsForScripts = createAsyncThunk('Orders/getStats', async () => {
    const response = await getStats();
    return response.data;
});

export const fetchWormData = createAsyncThunk('Orders/fetchWormData', async ({ refresh = false } = {}) => {
    const env = import.meta.env.VITE_ENV;
    const baseUrl = env === 'DEV' ? 'http://localhost:3015' : import.meta.env.VITE_PROD_HOST;
    const response = await fetch(`${baseUrl}/api/worm${refresh ? '?refresh=true' : ''}`, {
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
    });
    if (!response.ok) throw new Error(`Failed to fetch worm data (${response.status})`);
    const json = await response.json();
    return json.data || { date: null, points: [], latestQuotes: {} };
});

export const updateWatchlistWithMetrics = async (liveFeed, scriptMap, portfolio, stats, settings) => {
    const tradingMode = settings?.tradingMode || 'PAPER';
    const entries = Object.entries(liveFeed.feeds);

    const results = await entries.reduce(async (accP, [instrumentKey, script]) => {
        const acc = await accP;

        // Get daily OHLC feed
        const latestDayFeed = script.fullFeed?.marketFF?.marketOHLC?.ohlc.find(feed => feed.interval === '1d');
        // Get latest minute OHLC feed
        const latestMinuteFeed = script.fullFeed?.marketFF?.marketOHLC?.ohlc.find(feed => feed.interval === 'I1');

        if (!latestDayFeed || !latestMinuteFeed) return acc;

        const prevStats = stats[instrumentKey] || {};
        const prevDayVolume = prevStats.prevDayVolume || 0;
        const liveCp = Number(script.fullFeed?.marketFF?.ltpc?.cp) || 0;
        const prevDayClose = liveCp > 0 ? liveCp : (prevStats.lastPrice || 0);
        // Newly added metrics from stats
        const minVolume3d = prevStats.minVolume3d || 0;
        const statsPriceChange = prevStats.priceChange || 0;
        const trendIntensity = parseFloat(prevStats.trendIntensity) || 0;
        const closePrev1 = parseFloat(prevStats.closePrev1) || 0;
        const closePrev2 = parseFloat(prevStats.closePrev2) || 0;
        const minLow5d = parseFloat(prevStats.minLow5d) || 0;

        const currentClose = latestDayFeed.close;
        const currentLow = latestDayFeed.low;
        // const currentOpen = latestDayFeed.open;
        const currentVolume = latestDayFeed.vol;
        const currentMinuteVolume = latestMinuteFeed.vol;

        const priceRatio = prevDayClose > 0 ? currentClose / prevDayClose : 0;

        // Volume surge rate (minute vs daily)
        const volSurgeRate = currentVolume > 0 ? (currentMinuteVolume / currentVolume) * 100 : 0;

        const activePortfolio = portfolio[tradingMode === 'PRODUCTION' ? 'prod' : 'paper'] || portfolio.paper;
        const portfolioSize = activePortfolio?.portfolioSize || 0;
        const riskPercentage = activePortfolio?.riskPercentage || 0.25;
        const maxAllocation = settings?.maxAllowedAllocation || 15;

        // Detect flat weekend/fallback OHLC from Upstox where open=high=low=close
        const isFlatOHLC = latestDayFeed.open === latestDayFeed.close && latestDayFeed.high === latestDayFeed.low;
        const effectiveOpen = isFlatOHLC && prevStats.lastPrice > 0 ? prevStats.lastPrice : latestDayFeed.open;

        const metric = await computeMetrics({
            scriptName: scriptMap[instrumentKey]?.name || '',
            symbol: scriptMap[instrumentKey]?.tradingsymbol,
            instrumentKey,
            size: portfolioSize,
            riskOfPortfolio: riskPercentage,
            currentDayOpen: effectiveOpen,
            lowPrice: isFlatOHLC && prevStats.lastPrice > 0 ? prevStats.lastPrice : latestDayFeed.low,
            currentVolume,
            high: isFlatOHLC && prevStats.lastPrice > 0 ? prevStats.lastPrice : latestDayFeed.high,
            ltp: currentClose,
            stats,
            volSurgeRate,
            currentMinuteVolume,
            maxAllocation,
            trendIntensity,
            isFallback: latestDayFeed.isFallback || false,
            prevClose: Number(script.fullFeed?.marketFF?.ltpc?.cp) || 0,
        });

        if (!acc.metrics) acc.metrics = {};
        if (!acc.bullishMB) acc.bullishMB = {};
        if (!acc.bearishMB) acc.bearishMB = {};
        if (!acc.bullishSLTB) acc.bullishSLTB = {};
        if (!acc.bearishSLTB) acc.bearishSLTB = {};
        if (!acc.bullishAnts) acc.bullishAnts = {};
        if (!acc.dollar) acc.dollar = {};
        if (!acc.bearishDollar) acc.bearishDollar = {};
        if (!acc.bullishReversal) acc.bullishReversal = {};

        acc.metrics[instrumentKey] = {
            ...metric,
            dayHigh: latestDayFeed.high,
            dayLow: latestDayFeed.low,
            dayVolume: currentVolume,
            trendIntensity,
            isFallback: latestDayFeed.isFallback || false,
            tradedValue: (currentVolume * currentClose) / 10000000,
        };

        const lttMs = Number(script.fullFeed?.marketFF?.ltpc?.ltt) || 0;
        const todayIstStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        const todayOpenMs = new Date(`${todayIstStr}T09:15:00+05:30`).getTime();
        const isLiveTradeToday = lttMs === 0 || lttMs >= todayOpenMs;

        if (
            isLiveTradeToday &&
            priceRatio >= 1.04 &&
            currentVolume > prevDayVolume &&
            currentVolume >= 100000
        ) {
            acc.bullishMB[instrumentKey] = metric;
        }

        if (
            isLiveTradeToday &&
            priceRatio <= 0.96 &&
            currentVolume > prevDayVolume &&
            currentVolume >= 100000
        ) {
            acc.bearishMB[instrumentKey] = metric;
        }

        if (
            minVolume3d > 100000 &&
            trendIntensity >= 1.05 &&
            latestDayFeed.close > latestDayFeed.open &&
            latestDayFeed.close > closePrev1 &&
            (latestDayFeed.close / closePrev1) > (closePrev1 / closePrev2) &&
            (closePrev1 / closePrev2) < 1.02 &&
            closePrev1 > closePrev2
        ) {
            acc.bullishSLTB[instrumentKey] = metric;
        }

        if (
            minVolume3d > 100000 &&
            closePrev1 > closePrev2 &&
            latestDayFeed.close > latestDayFeed.open &&
            latestDayFeed.close > closePrev1 &&
            closePrev1 / closePrev2 < 1.02 &&
            (latestDayFeed.close / closePrev1) > (closePrev1 / closePrev2) &&
            latestDayFeed.close > prevStats.avgClose200d &&
            trendIntensity < 1.05
        ) {
            acc.bullishSLTB[instrumentKey] = metric;
        }

        if (
            closePrev1 / closePrev2 >= 0.98 &&
            (latestDayFeed.close / closePrev1) < (closePrev1 / closePrev2) &&
            latestDayFeed.close < closePrev1 &&
            latestDayFeed.close < latestDayFeed.open &&
            minVolume3d >= 300000 &&
            (latestDayFeed.close - latestDayFeed.low) / (latestDayFeed.high - latestDayFeed.low) < 0.2
        ) {
            acc.bearishSLTB[instrumentKey] = metric;
        }

        if (
            (latestDayFeed.close - latestDayFeed.open) >= 50 &&
            currentVolume >= 100000
        ) {
            acc.dollar[instrumentKey] = metric;
        }

        if (
            (latestDayFeed.open - latestDayFeed.close) >= 50 &&
            currentVolume >= 100000
        ) {
            acc.bearishDollar[instrumentKey] = metric;
        }


        if (
            minVolume3d > 100000 &&
            trendIntensity >= 1.05 &&
            statsPriceChange > -1 &&
            statsPriceChange < 1
        ) {
            acc.bullishAnts[instrumentKey] = metric;
        }

        if (
            (latestDayFeed.close / prevStats.fiftyTwoWeekLow) >= 1.8 &&
            minVolume3d > 100000 &&
            statsPriceChange > -1 &&
            statsPriceChange < 1
        ) {
            acc.bullishAnts[instrumentKey] = metric;
        }

        if (
            ((latestDayFeed.close / prevStats.avgClose126d) > 1.19) &&
            minVolume3d > 100000 &&
            statsPriceChange > -1 &&
            statsPriceChange < 1
        ) {
            acc.bullishAnts[instrumentKey] = metric;
        }

        if (
            currentLow <= minLow5d &&
            minLow5d > 0 &&
            (effectiveOpen - currentLow) > (currentClose - effectiveOpen) &&
            (latestDayFeed.high - currentLow) > 0 &&
            (currentClose - currentLow) / (latestDayFeed.high - currentLow) >= 0.6 &&
            currentVolume >= 290000 &&
            minVolume3d >= 100000
        ) {
            acc.bullishReversal[instrumentKey] = metric;
        }

        return acc;
    }, Promise.resolve({
        metrics: {}, bullishMB: {}, bearishMB: {},
        bullishSLTB: {}, bearishSLTB: {}, bullishAnts: {},
        dollar: {}, bearishDollar: {}, bullishReversal: {}
    }));

    return results;
};


// Updated thunk to populate metrics from Stats + any cached backend EOD quotes (no Upstox user token required)
export const fetchAndCalculateInitialMetrics = createAsyncThunk('Orders/fetchAndCalculateInitialMetrics', async (scripts, { getState }) => {
    const { portfolio, settings, orders: { stats, orderMetrics: existingMetrics }, marketStatus } = getState();
    const holidays = marketStatus?.holidays || [];

    // Construct "liveFeed" structure from existing backend EOD quotes (if loaded) or Stats data
    const feeds = {};
    const scriptMap = {};
    console.log(scripts.length, 'scripts');

    // Check for duplicates
    const seenKeys = new Set();
    const duplicates = [];
    scripts.forEach(script => {
        if (seenKeys.has(script.instrument_key)) {
            duplicates.push(script.tradingsymbol);
        }
        seenKeys.add(script.instrument_key);
    });
    if (duplicates.length > 0) {
        console.warn(`Found ${duplicates.length} duplicate scripts:`, duplicates);
    }

    scripts.forEach((script) => {
        const { instrument_key: instrumentKey, name, tradingsymbol } = script;
        scriptMap[instrumentKey] = { name, tradingsymbol };

        const stat = stats[instrumentKey];
        const cached = existingMetrics?.[instrumentKey];
        if (cached && cached.ltp > 0 && cached.dayVolume > 0) {
            const ts = new Date().toISOString();
            feeds[instrumentKey] = {
                fullFeed: {
                    marketFF: {
                        marketOHLC: {
                            ohlc: [
                                {
                                    interval: '1d',
                                    open: cached.currentDayOpen || cached.open || cached.ltp,
                                    high: cached.dayHigh || cached.high || cached.ltp,
                                    low: cached.dayLow || cached.low || cached.ltp,
                                    close: cached.ltp,
                                    vol: cached.dayVolume,
                                    ts,
                                    isFallback: true,
                                },
                                {
                                    interval: 'I1',
                                    open: cached.ltp, high: cached.ltp, low: cached.ltp, close: cached.ltp, vol: 0, ts
                                }
                            ]
                        }
                    }
                }
            };
        } else if (stat) {
            // Map stats to OHLC format expected by updateWatchlistWithMetrics
            // Assuming stats contains basic price info. If not, we fallback to lastPrice.
            const price = stat.lastPrice || 0;
            const open = stat.open || price;
            const high = stat.high || price;
            const low = stat.low || price;
            const vol = stat.volume || stat.lastTradedVolume || 0;
            const ts = stat.lastTradeTime || new Date().toISOString();

            const dayFeed = {
                interval: '1d',
                open: open,
                high: high,
                low: low,
                close: price,
                vol: vol,
                ts: ts,
                isFallback: true,
            };

            // Minimal minute feed to avoid breaking calculations
            const minuteFeed = {
                interval: 'I1',
                open: price, high: price, low: price, close: price, vol: 0, ts: ts
            };

            feeds[instrumentKey] = {
                fullFeed: {
                    marketFF: {
                        marketOHLC: {
                            ohlc: [dayFeed, minuteFeed]
                        }
                    }
                }
            };
        } else {
            console.log(instrumentKey, 'instrumentKey')
            // Initialize with defaults if stat strictly missing but we want it in the list
            // This ensures the row appears even if stats are loading/missing
            const dayFeed = { interval: '1d', open: 0, high: 0, low: 0, close: 0, vol: 0, ts: '', isFallback: true };
            const minuteFeed = { interval: 'I1', open: 0, high: 0, low: 0, close: 0, vol: 0, ts: '' };

            feeds[instrumentKey] = {
                fullFeed: {
                    marketFF: {
                        marketOHLC: {
                            ohlc: [dayFeed, minuteFeed]
                        }
                    }
                }
            };
        }
    });

    console.log(Object.keys(scriptMap).length, 'scriptMap')

    const liveFeed = { feeds };
    const metrics = await updateWatchlistWithMetrics(liveFeed, scriptMap, portfolio, stats, settings);
    console.log(Object.keys(metrics.metrics).length, 'metrics count');

    // FETCH HISTORICAL SCANS FOR THE LAST WORKING DAY
    const env = import.meta.env.VITE_ENV;
    const baseUrl = env === 'DEV' ? 'http://localhost:3015' : import.meta.env.VITE_PROD_HOST;

    const getLastWorkingDay = (dateStr, holidaysData) => {
        let currentDate = moment(dateStr);
        const isHoliday = (dStr) => holidaysData?.some(h => {
            if (h.date === dStr) {
                const isNSEClosed = h.closed_exchanges.includes('NSE');
                const isNSEOpenSpecial = h.open_exchanges.some(e => e.exchange === 'NSE');
                return isNSEClosed && !isNSEOpenSpecial;
            }
            return false;
        });

        let attempts = 0;
        while (attempts < 15) {
            const isWeekend = currentDate.day() === 0 || currentDate.day() === 6;
            const currentStr = currentDate.format('YYYY-MM-DD');
            if (!isWeekend && !isHoliday(currentStr)) {
                return currentStr;
            }
            currentDate.subtract(1, 'days');
            attempts++;
        }
        return currentDate.format('YYYY-MM-DD');
    };

    const targetDate = getLastWorkingDay(moment().format('YYYY-MM-DD'), holidays);

    const prePopulated = {
        newHighs: {},
        bullishMB: {},
        bearishMB: {},
        bullishSLTB: {},
        bearishSLTB: {},
        bullishAnts: {},
        dollar: {},
        bearishDollar: {},
        bullishReversal: {}
    };

    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${baseUrl}/api/scans?date=${targetDate}`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            }
        });
        const scanData = await response.json();

        if (scanData && scanData.data) {
            scanData.data.forEach(scan => {
                const ik = scan.symbol; // symbol in DB is the instrumentKey
                const baseMetric = metrics.metrics[ik]; // the calculated baseline metric

                if (baseMetric) {
                    const entryWithTime = {
                        ...baseMetric,
                        scanTime: scan.createdAt || scan.currentTs || null,
                    };
                    if (scan.scanType === 'newHigh') prePopulated.newHighs[ik] = entryWithTime;
                    if (scan.scanType === '4PercentBO') prePopulated.bullishMB[ik] = entryWithTime;
                    if (scan.scanType === '4PercentBD') prePopulated.bearishMB[ik] = entryWithTime;
                    if (scan.scanType === 'sltbBO') prePopulated.bullishSLTB[ik] = entryWithTime;
                    if (scan.scanType === 'sltbBD') prePopulated.bearishSLTB[ik] = entryWithTime;
                    if (scan.scanType === 'dollarBO') prePopulated.dollar[ik] = entryWithTime;
                    if (scan.scanType === 'dollarBD') prePopulated.bearishDollar[ik] = entryWithTime;
                    if (scan.scanType === 'bullishReversal') prePopulated.bullishReversal[ik] = entryWithTime;
                    if (scan.scanType === 'bullishAnts') prePopulated.bullishAnts[ik] = entryWithTime;
                }
            });
            console.log(`Pre-populated historical scans for ${targetDate}:`, prePopulated);
        }
    } catch (error) {
        console.error("Failed to fetch historical scans on init", error);
    }

    return {
        ...metrics,
        ...prePopulated
    };
});




export const fetchHoldings = createAsyncThunk('Orders/fetchHoldings', async (_, { getState }) => {
    const { auth } = getState();
    const token = auth.token; // Upstox token

    const response = await fetch('https://api.upstox.com/v2/portfolio/long-term-holdings', {
        headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json'
        }
    });

    const data = await response.json();
    return data.data || [];
});

export const placeSLMOrder = createAsyncThunk('Orders/placeSLMOrder', async (script) => {
    const {
        instrumentKey: instrument_token,
        maxShareToBuy: quantity,
        sl: trigger_price,
        ltp: price
    } = script;

    const body = JSON.stringify({
        quantity: quantity,
        product: "D",
        validity: "DAY",
        price,
        tag: "string",
        instrument_token: instrument_token,
        order_type: "SL",
        transaction_type: "BUY",
        disclosed_quantity: 0,
        trigger_price,
        is_amo: false
    });

    const headers = {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${import.meta.env.VITE_UPSTOXS_SANDBOX_ACCESS_KEY}`,
    };

    const requestOptions = {
        method: "POST",
        headers,
        body,
    };

    await fetch(import.meta.env.VITE_UPSTOXS_SANDBOX_BASE_URL + "order/place", requestOptions);
});

const orders = createSlice({
    name: "orders",
    initialState: {
        orders: [],
        orderMetrics: {},
        liveFeed: [],
        stats: {},
        bullishBurst: [],
        bearishBurst: [],
        bullishSLTB: [],
        bearishSLTB: [],
        bullishAnts: [],
        dollar: [],
        bearishDollar: [],
        holdings: [],
        newHighs: [],
        bullishReversal: [],
        wormSeries: [],
        wormDate: null,
    },
    reducers: {
        applyBatchLiveUpdate(state, action) {
            const {
                metrics, bullishMB, bearishMB,
                bullishSLTB, bearishSLTB, bullishAnts,
                dollar, bearishDollar,
            } = action.payload || {};

            const mergeScanEntries = (target, incoming) => {
                if (!incoming || Object.keys(incoming).length === 0) return;
                const now = Date.now();
                for (const [ik, val] of Object.entries(incoming)) {
                    if (!val) continue;
                    const existingTime = target[ik]?.scanTime;
                    target[ik] = {
                        ...val,
                        scanTime: existingTime || val.scanTime || val.currentTs || val.createdAt || now,
                    };
                }
            };

            if (metrics && Object.keys(metrics).length > 0) {
                Object.assign(state.orderMetrics, metrics);
            }
            mergeScanEntries(state.bullishBurst, bullishMB);
            mergeScanEntries(state.bearishBurst, bearishMB);
            mergeScanEntries(state.bullishSLTB, bullishSLTB);
            mergeScanEntries(state.bearishSLTB, bearishSLTB);
            mergeScanEntries(state.bullishAnts, bullishAnts);
            mergeScanEntries(state.dollar, dollar);
            mergeScanEntries(state.bearishDollar, bearishDollar);
        },
        appendWormPoint(state, action) {
            state.wormSeries.push(action.payload);
            if (state.wormSeries.length > 1500) {
                state.wormSeries = state.wormSeries.slice(-1500);
            }
            state.wormDate = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        },
        setOrderMetrics(state, action) {
            const newMetrics = action.payload;
            state.orderMetrics = {
                ...state.orderMetrics,
                ...newMetrics,
            };
        },
        setLiveFeed(state, action) {
            state.liveFeed.unshift(action.payload);
        },
        setBullishMB(state, action) {
            const newMetrics = action.payload || {};
            const now = Date.now();
            for (const [ik, val] of Object.entries(newMetrics)) {
                if (!val) continue;
                state.bullishBurst[ik] = { ...val, scanTime: state.bullishBurst[ik]?.scanTime || val.scanTime || val.currentTs || val.createdAt || now };
            }
        },
        setBearishMB(state, action) {
            const newMetrics = action.payload || {};
            const now = Date.now();
            for (const [ik, val] of Object.entries(newMetrics)) {
                if (!val) continue;
                state.bearishBurst[ik] = { ...val, scanTime: state.bearishBurst[ik]?.scanTime || val.scanTime || val.currentTs || val.createdAt || now };
            }
        },
        setBullishSLTB(state, action) {
            const newMetrics = action.payload || {};
            const now = Date.now();
            for (const [ik, val] of Object.entries(newMetrics)) {
                if (!val) continue;
                state.bullishSLTB[ik] = { ...val, scanTime: state.bullishSLTB[ik]?.scanTime || val.scanTime || val.currentTs || val.createdAt || now };
            }
        },
        setBearishSLTB(state, action) {
            const newMetrics = action.payload || {};
            const now = Date.now();
            for (const [ik, val] of Object.entries(newMetrics)) {
                if (!val) continue;
                state.bearishSLTB[ik] = { ...val, scanTime: state.bearishSLTB[ik]?.scanTime || val.scanTime || val.currentTs || val.createdAt || now };
            }
        },
        setBullishAnts(state, action) {
            const newMetrics = action.payload || {};
            const now = Date.now();
            for (const [ik, val] of Object.entries(newMetrics)) {
                if (!val) continue;
                state.bullishAnts[ik] = { ...val, scanTime: state.bullishAnts[ik]?.scanTime || val.scanTime || val.currentTs || val.createdAt || now };
            }
        },
        setDollarBo(state, action) {
            const newMetrics = action.payload || {};
            const now = Date.now();
            for (const [ik, val] of Object.entries(newMetrics)) {
                if (!val) continue;
                state.dollar[ik] = { ...val, scanTime: state.dollar[ik]?.scanTime || val.scanTime || val.currentTs || val.createdAt || now };
            }
        },
        setBearishDollarBo(state, action) {
            const newMetrics = action.payload || {};
            const now = Date.now();
            for (const [ik, val] of Object.entries(newMetrics)) {
                if (!val) continue;
                state.bearishDollar[ik] = { ...val, scanTime: state.bearishDollar[ik]?.scanTime || val.scanTime || val.currentTs || val.createdAt || now };
            }
        },
        setNewHighs(state, action) {
            const newMetrics = action.payload || {};
            const now = Date.now();
            for (const [ik, val] of Object.entries(newMetrics)) {
                if (!val) continue;
                state.newHighs[ik] = { ...val, scanTime: state.newHighs[ik]?.scanTime || val.scanTime || val.currentTs || val.createdAt || now };
            }
        },
        setBullishReversal(state, action) {
            const newMetrics = action.payload || {};
            const now = Date.now();
            for (const [ik, val] of Object.entries(newMetrics)) {
                if (!val) continue;
                state.bullishReversal[ik] = { ...val, scanTime: state.bullishReversal[ik]?.scanTime || val.scanTime || val.currentTs || val.createdAt || now };
            }
        },
        resetMetrics(state) {
            state.orderMetrics = {};
            state.bullishBurst = {};
            state.bearishBurst = {};
            state.bullishSLTB = {};
            state.bearishSLTB = {};
            state.bullishAnts = {};
            state.dollar = {};
            state.bearishDollar = {};
            state.newHighs = {};
            state.bullishReversal = {};
        },
    },
    extraReducers: (builder) => {
        builder.addCase(placeSLMOrder.fulfilled, (state, action) => {
            state.orders.push(action.payload);
        });
        builder.addCase(fetchAndCalculateInitialMetrics.fulfilled, (state, action) => {
            const { metrics, bullishMB, bearishMB, bullishSLTB, bearishSLTB, bullishAnts, dollar, bearishDollar, newHighs, bullishReversal } = action.payload;

            // Preserve any richer live WS or backend EOD quotes already in state.orderMetrics
            const mergedMetrics = { ...metrics };
            for (const [ik, existing] of Object.entries(state.orderMetrics || {})) {
                if (existing && (existing.dayVolume > 0 || !existing.isFallback)) {
                    mergedMetrics[ik] = existing;
                }
            }
            state.orderMetrics = mergedMetrics;
            state.bullishBurst = bullishMB;
            state.bearishBurst = bearishMB;
            state.bullishSLTB = bullishSLTB;
            state.bearishSLTB = bearishSLTB;
            state.bullishAnts = bullishAnts;
            state.dollar = dollar;
            state.bearishDollar = bearishDollar;
            state.newHighs = newHighs;
            state.bullishReversal = bullishReversal;
        });
        builder.addCase(fetchWormData.fulfilled, (state, action) => {
            const { date = null, points = [], latestQuotes = {} } = action.payload || {};
            if (date) state.wormDate = date;

            if (Array.isArray(points) && points.length > 0) {
                const lastBackendTs = points[points.length - 1]?.ts || 0;
                const newerLocal = (state.wormSeries || []).filter((p) => (p.ts || 0) > lastBackendTs);
                state.wormSeries = [...points, ...newerLocal].slice(-1500);
            }

            if (latestQuotes && typeof latestQuotes === 'object') {
                for (const [ik, q] of Object.entries(latestQuotes)) {
                    const existing = state.orderMetrics[ik];
                    const hasLiveData = existing && !existing.isFallback && existing.dayVolume > 0;
                    if (!hasLiveData && q && q.ltp > 0) {
                        const meta = universeByKey[ik] || {};
                        const stat = state.stats?.[ik] || {};
                        const lastStatClose = Number(stat.lastPrice) || 0;
                        const prev1Close = Number(stat.closePrev1) || 0;
                        const statPrevClose = prev1Close > 0 && Math.abs(q.ltp - lastStatClose) < 0.01 ? prev1Close : lastStatClose;
                        const prevClose = Number(q.prevClose) > 0 ? Number(q.prevClose) : statPrevClose;
                        const open = Number(q.open) || q.ltp;
                        const high = Number(q.high) || q.ltp;
                        const low = Number(q.low) || q.ltp;
                        const vol = Number(q.vol) || 0;
                        const refClose = prevClose > 0 ? prevClose : open;
                        const priceChange = refClose > 0 ? q.ltp - refClose : 0;
                        const changePercentage = refClose > 0 ? (priceChange / refClose) * 100 : 0;
                        const gapPercentage = prevClose > 0 ? ((open - prevClose) / prevClose) * 100 : 0;
                        const isUpDay = q.ltp >= open;
                        const barClosingStrength =
                            high > low
                                ? (isUpDay ? ((q.ltp - low) / (high - low)) * 100 : ((high - q.ltp) / (high - low)) * 100)
                                : 0;
                        const avgVol21d = Number(stat.avgVolume21d) || 0;
                        const avgVol1w = Number(stat.avgVolume1w) || 0;
                        const relativeVolumePercentage = avgVol21d > 0 ? (vol / avgVol21d) * 100 : 0;
                        const weeklyVolumePercentage = avgVol1w > 0 ? (vol / avgVol1w) * 100 : 0;
                        const strongStart = open > 0 && low >= open * 0.99;
                        const strictStrongStart = open > 0 && low >= open;

                        state.orderMetrics[ik] = {
                            ...(existing || {}),
                            symbol: existing?.symbol || meta.tradingsymbol,
                            scriptName: existing?.scriptName || meta.name || meta.tradingsymbol || '',
                            instrumentKey: ik,
                            ltp: q.ltp,
                            prevClose,
                            currentDayOpen: open,
                            open,
                            high,
                            low,
                            dayHigh: high,
                            dayLow: low,
                            dayVolume: vol,
                            tradedValue: (vol * q.ltp) / 10000000,
                            priceChange: Number(priceChange.toFixed(2)),
                            changePercentage: changePercentage.toFixed(2),
                            gapPercentage: gapPercentage.toFixed(2),
                            barClosingStrength: Math.round(barClosingStrength),
                            relativeVolumePercentage: relativeVolumePercentage.toFixed(2),
                            weeklyVolumePercentage: weeklyVolumePercentage.toFixed(2),
                            isUpDay,
                            strongStart,
                            strictStrongStart,
                            trendIntensity: existing?.trendIntensity ?? (parseFloat(stat.trendIntensity) || 0),
                            isFallback: true,
                        };
                    }
                }
            }
        });
        builder.addCase(getStatsForScripts.fulfilled, (state, action) => {
            state.stats = action.payload;
        });
        builder.addCase(fetchHoldings.fulfilled, (state, action) => {
            state.holdings = action.payload || [];
        });
        builder.addCase(fetchHoldings.rejected, (state, action) => {
            state.holdings = [];
            console.error('Fetch holdings failed:', action.error);
        });
    },
});

export default orders.reducer;
export const {
    applyBatchLiveUpdate, appendWormPoint,
    setOrderMetrics, setLiveFeed, setBullishMB,
    setBearishMB, setBullishSLTB, setBearishSLTB,
    setBullishAnts, setDollarBo, setBearishDollarBo,
    setNewHighs, setBullishReversal, resetMetrics,
} = orders.actions;