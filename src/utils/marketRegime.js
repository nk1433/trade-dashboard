/**
 * Enrich Market Breadth history chronologically with Thrust streak (D1, D2, D3+ / -1, -2...)
 * and Cycle / Trap Regime classification.
 */
export const toIstDateKey = (val) => {
  if (!val) return '';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  }
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
};

export const isTrapRegime = (regimeRead) =>
  regimeRead === 'Extended (D3+)' ||
  regimeRead === 'Squat / Churn' ||
  regimeRead === 'Weak / Distribution' ||
  regimeRead === 'Pullback (Trends Hold)';

export const enrichMarketBreadthWithCycles = (breadthData = []) => {
  if (!Array.isArray(breadthData) || breadthData.length === 0) return [];

  const sortedAsc = [...breadthData].sort((a, b) => new Date(a.date) - new Date(b.date));
  let upStreak = 0;
  let downStreak = 0;

  const enrichedAsc = sortedAsc.map((item, idx) => {
    const up4 = Number(item.up4Percent) || 0;
    const down4 = Number(item.down4Percent) || 0;
    const scUpRatio = Number(item.strongCloseUpRatio) || 0;
    const up25M = Number(item.up25PctMonth) || 0;
    const up25Q = Number(item.up25PctQuarter) || 0;

    if (up4 > down4) {
      upStreak += 1;
      downStreak = 0;
    } else if (down4 > up4) {
      downStreak += 1;
      upStreak = 0;
    } else {
      upStreak = 0;
      downStreak = 0;
    }

    const thrustDay = upStreak > 0 ? upStreak : downStreak > 0 ? -downStreak : 0;

    const prev = idx > 0 ? sortedAsc[idx - 1] : null;
    const prevUp4 = Number(prev?.up4Percent) || 0;
    const prevUp25M = Number(prev?.up25PctMonth) || 0;
    const prevUp25Q = Number(prev?.up25PctQuarter) || 0;

    let regimeRead = 'Neutral';
    if (up4 > down4) {
      if (upStreak <= 2 && scUpRatio >= 0.5) {
        regimeRead = 'Fresh Thrust';
      } else if (scUpRatio < 0.45 || (prevUp4 > 0 && up4 < prevUp4 * 0.75)) {
        regimeRead = up25M >= prevUp25M || up25Q >= prevUp25Q ? 'Trend Holding' : 'Squat / Churn';
      } else if (upStreak >= 3) {
        regimeRead = 'Extended (D3+)';
      } else {
        regimeRead = 'Balanced Up';
      }
    } else if (down4 > up4) {
      if ((prevUp25Q > 0 && up25Q >= prevUp25Q) || (prevUp25M > 0 && up25M >= prevUp25M)) {
        regimeRead = 'Pullback (Trends Hold)';
      } else {
        regimeRead = 'Weak / Distribution';
      }
    }

    return {
      ...item,
      dateKey: toIstDateKey(item.date),
      thrustDay,
      regimeRead,
    };
  });

  return enrichedAsc.reverse();
};

/**
 * Find the MM record for a given trade date (exact match, or nearest prior trading day).
 */
export const findNearestBreadthForDate = (enrichedDesc = [], targetDate) => {
  const targetKey = toIstDateKey(targetDate);
  if (!targetKey || enrichedDesc.length === 0) return null;

  const exact = enrichedDesc.find((item) => item.dateKey === targetKey);
  if (exact) return exact;

  // enrichedDesc is sorted newest -> oldest; pick first dateKey <= targetKey
  return enrichedDesc.find((item) => item.dateKey && item.dateKey <= targetKey) || null;
};

/**
 * Classify size risk by pairing trade allocation % with Entry MM regime.
 */
export const evaluateTradeSizeRisk = (sizePct, entryMm) => {
  if (!entryMm) {
    return { level: 'UNKNOWN', label: 'No MM Data', color: '#64748b', bg: '#f1f5f9' };
  }
  const trap = isTrapRegime(entryMm.regimeRead);
  if (trap && sizePct >= 10) {
    return { level: 'HIGH', label: 'High Size Risk', color: '#dc2626', bg: '#fef2f2' };
  }
  if (trap) {
    return { level: 'CAUTION', label: 'Trap Day (Small Size)', color: '#b45309', bg: '#fffbeb' };
  }
  if (sizePct >= 15) {
    return { level: 'ELEVATED', label: 'Heavy Size', color: '#1d4ed8', bg: '#eff6ff' };
  }
  return { level: 'ALIGNED', label: 'Aligned', color: '#059669', bg: '#ecfdf5' };
};
