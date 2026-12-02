export const computeWormSnapshot = (currentMetrics, scripts) => {
  if (!currentMetrics || Object.keys(currentMetrics).length === 0) return null;

  let newHighCount = 0;
  let newLowCount = 0;
  let strongStartCount = 0;
  let totalTurnover = 0;
  let upTurnover = 0;
  let downTurnover = 0;
  let activeCount = 0;

  for (const script of scripts) {
    const metric = currentMetrics[script.instrument_key];
    if (!metric) continue;

    const ltp = metric.ltp || 0;
    const high = metric.dayHigh || 0;
    const low = metric.dayLow || 0;
    const vol = metric.dayVolume || 0;
    const open = metric.currentDayOpen || metric.open || ltp;

    if (ltp > 0 && vol > 0) {
      activeCount++;
      if (ltp === high) newHighCount++;
      if (ltp === low) newLowCount++;
      if (open > 0 && low >= open * 0.99) strongStartCount++;

      const turnover = ltp * vol;
      totalTurnover += turnover;
      if (ltp >= open) upTurnover += turnover;
      else downTurnover += turnover;
    }
  }

  if (activeCount === 0) return null;

  return {
    time: new Date().toLocaleTimeString([], {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    newHighs: newHighCount,
    newLows: newLowCount,
    strongStartCount,
    turnover: totalTurnover,
    upTurnover,
    downTurnover,
  };
};
