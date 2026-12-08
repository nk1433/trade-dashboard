import { resolveResolution, getISTDate } from "./utils/dateUtils";
import { transformCandle, isValidResponse } from "./utils/transformers";
import { fetchHistoricalData, fetchIntradayData } from "./services/upstoxApiService";
import { createCacheService } from "./services/cacheService";
import { subscribeBars as subBars, unsubscribeBars as unsubBars } from "./services/SubscriptionService.js";

// Singleton Cache & in-flight deduplication for this Datafeed instance
const barsCache = createCacheService(300);
const inFlightHistorical = new Map();
const inFlightIntraday = new Map();

/**
 * Orchestrator function to fetch and process bars.
 */
export const getBars = async (
  symbolInfo,
  resolution,
  periodParams,
  onHistoryCallback,
  onErrorCallback
) => {
  try {
    const { category, value } = resolveResolution(resolution);
    const instrumentKey = symbolInfo.ticker;
    const isIntraday = ['minutes', 'hours'].includes(category); // "minutes" or "hours"

    const fromMs = periodParams.from * 1000;
    const toMs = periodParams.to * 1000;

    const promises = [];

    // Date Calculations
    const todayStr = getISTDate(Date.now());
    const requestFromStr = getISTDate(fromMs);
    const requestToStr = getISTDate(toMs);

    // Determine if request includes "Today" (Intraday Live Portion)
    const includesToday = (requestToStr >= todayStr) || (toMs >= Date.now());

    // --- 1. Historical Data (Pre-Today) ---
    let hadFetchError = false;
    if (isIntraday && requestFromStr < todayStr) {
      let historicalToDate = todayStr; // Exclusive end for API (usually)

      if (!includesToday) {
        // If purely historical request not touching today
        const reqEndDate = new Date(toMs);
        const reqEndDatePlusOne = new Date(reqEndDate.getTime() + 24 * 60 * 60 * 1000);
        historicalToDate = getISTDate(reqEndDatePlusOne.getTime());
      }

      if (historicalToDate > requestFromStr) {
        const apiCacheKey = `${instrumentKey}-${category}-${value}-${historicalToDate}-${requestFromStr}`;

        if (barsCache.has(apiCacheKey)) {
          promises.push(Promise.resolve(barsCache.get(apiCacheKey)));
        } else {
          promises.push(
            fetchHistoricalData(instrumentKey, category, value, requestFromStr, historicalToDate)
              .then(res => {
                if (isValidResponse(res)) {
                  const bars = res.data.data.candles.map(c => transformCandle(c, resolution));
                  barsCache.set(apiCacheKey, bars);
                  return bars;
                }
                return [];
              })
              .catch(err => {
                console.error("Historical API Error:", err);
                return [];
              })
          );
        }
      }
    } else if (!isIntraday) {
      // Daily/Weekly/Monthly Logic: fetch & cache full 6Y history once per symbol+resolution
      // so TradingView pan/backfill chunks never trigger repeated Upstox API calls.
      const historicalToStr = todayStr;
      const wideFromMs = Date.now() - 6 * 365 * 24 * 60 * 60 * 1000;
      const historicalFromStr = getISTDate(Math.min(fromMs, wideFromMs));
      const apiCacheKey = `${instrumentKey}-${category}-${value}-${historicalToStr}`;

      if (barsCache.has(apiCacheKey)) {
        promises.push(Promise.resolve(barsCache.get(apiCacheKey)));
      } else {
        if (!inFlightHistorical.has(apiCacheKey)) {
          const p = fetchHistoricalData(instrumentKey, category, value, historicalFromStr, historicalToStr)
            .then(res => {
              if (isValidResponse(res)) {
                const bars = res.data.data.candles.map(c => transformCandle(c, resolution));
                if (bars.length > 0) {
                  barsCache.set(apiCacheKey, bars);
                }
                return bars;
              }
              return [];
            })
            .catch(err => {
              hadFetchError = true;
              console.error("Daily API Error:", err?.response?.status || err.message);
              return [];
            })
            .finally(() => {
              inFlightHistorical.delete(apiCacheKey);
            });
          inFlightHistorical.set(apiCacheKey, p);
        }
        promises.push(inFlightHistorical.get(apiCacheKey));
      }
    }

    // --- 2. Intraday Data (Today) ---
    if (includesToday && (isIntraday || category === 'days')) {
      const intradayCacheKey = `intraday-${instrumentKey}-${category}-${value}`;
      if (!inFlightIntraday.has(intradayCacheKey)) {
        const p = fetchIntradayData(instrumentKey, category, value)
          .then(res => {
            if (isValidResponse(res)) {
              return res.data.data.candles.map(c => transformCandle(c, resolution));
            }
            return [];
          })
          .catch(err => {
            console.error("Intraday API Error:", err?.response?.status || err.message);
            return [];
          })
          .finally(() => {
            inFlightIntraday.delete(intradayCacheKey);
          });
        inFlightIntraday.set(intradayCacheKey, p);
      }
      promises.push(inFlightIntraday.get(intradayCacheKey));
    }

    // --- 3. Merge and Return ---
    const results = await Promise.all(promises);
    let bars = results.flat();

    // Filter nulls/invalid
    bars = bars.filter(b => b && b.time);

    // Sort
    bars.sort((a, b) => a.time - b.time);

    // Deduplicate (Keep last occurrence if distinct, or first. Map guarantees unique keys)
    // Using Map for O(N) dedupe
    const uniqueBarsMap = new Map();
    bars.forEach(b => uniqueBarsMap.set(b.time, b));
    bars = Array.from(uniqueBarsMap.values());

    // Filter Range
    let filteredBars = bars.filter(bar => bar.time >= fromMs && bar.time < toMs);
    if (periodParams.firstDataRequest && filteredBars.length <= 1 && bars.length > 1) {
      filteredBars = bars;
    }

    // console.log(`[getBars] Returning ${filteredBars.length} bars.`);

    const cutoffTime = new Date('2020-01-01').getTime() / 1000;
    // If we already fetched & cached the full 6Y history and filteredBars is empty (or fetch errored),
    // signal noData: true so TradingView doesn't spin in an infinite backfill loop.
    const noData = periodParams.to < cutoffTime || (filteredBars.length === 0) || hadFetchError;

    onHistoryCallback(filteredBars, { noData });

  } catch (err) {
    console.error("getBars Critical Error:", err);
    onErrorCallback(err);
  }
};

export const subscribeBars = (symbolInfo, resolution, onRealtimeCallback, subscriberUID, onResetCacheNeededCallback) => {
  subBars(symbolInfo, resolution, onRealtimeCallback, subscriberUID, onResetCacheNeededCallback);
};

export const unsubscribeBars = (subscriberUID) => {
  unsubBars(subscriberUID);
};
