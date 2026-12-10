const normalize = (val) => String(val || '').trim().toUpperCase();

/**
 * Bounded Levenshtein distance (returns maxDist + 1 if distance exceeds maxDist).
 */
const boundedLevenshtein = (a, b, maxDist = 2) => {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;

  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
      curr.push(val);
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    prev = curr;
  }
  return prev[n];
};

/**
 * Checks whether all characters of `needle` appear in order in `haystack`.
 */
const isSubsequence = (needle, haystack) => {
  if (!needle || needle.length > haystack.length) return false;
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (needle[i] === haystack[j]) i++;
  }
  return i === needle.length;
};

/**
 * Scores how well a query matches an instrument's symbol and company name.
 * Returns 0 when there is no match.
 */
export const scoreSymbolMatch = (query, symbol, name = '') => {
  const q = normalize(query);
  if (!q) return 1;

  const sym = normalize(symbol);
  const nm = normalize(name);

  if (sym === q) return 1000;
  if (sym.startsWith(q)) return 850 - Math.min(sym.length - q.length, 50);
  if (sym.includes(q)) return 700;

  if (nm.startsWith(q)) return 650;
  if (nm.includes(q)) return 600;

  // Multi-word token matching across symbol + name (e.g. "hdfc bank" or "tata motor")
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const combined = `${sym} ${nm}`;
    if (tokens.every((t) => combined.includes(t))) return 550;
  }

  // Subsequence match on symbol (e.g. "rlnc" -> "RELIANCE")
  if (q.length >= 3 && isSubsequence(q, sym)) {
    return 400 - Math.min(sym.length - q.length, 50);
  }

  // Typo tolerance: bounded Levenshtein on symbol or name words
  if (q.length >= 3) {
    const maxDist = q.length >= 6 ? 2 : 1;
    const symDist = boundedLevenshtein(q, sym, maxDist);
    if (symDist <= maxDist) return 320 - symDist * 60;

    const words = nm.split(/[\s\-&/]+/).filter((w) => w.length >= 3);
    let bestWordDist = maxDist + 1;
    for (const w of words) {
      const d = boundedLevenshtein(q, w, maxDist);
      if (d < bestWordDist) bestWordDist = d;
      if (bestWordDist === 1) break;
    }
    if (bestWordDist <= maxDist) return 260 - bestWordDist * 60;
  }

  return 0;
};

/**
 * Filters and ranks universe instruments by symbol and company name with typo tolerance.
 */
export const filterAndSortUniverse = (universeList, query, limit = 60) => {
  const q = normalize(query);
  if (!q) return universeList.slice(0, limit);

  const scored = [];
  for (const item of universeList) {
    const score = scoreSymbolMatch(q, item.tradingsymbol, item.name);
    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return String(a.item.tradingsymbol || '').localeCompare(String(b.item.tradingsymbol || ''));
  });

  return scored.slice(0, limit).map((s) => s.item);
};

/**
 * Fast row matcher for Watchlist Table search (symbol, name, sector, industry, plus typo fallback).
 */
export const matchesScriptQuery = (row, query) => {
  const q = normalize(query);
  if (!q) return true;

  const sym = normalize(row.symbol);
  const name = normalize(row.scriptName);
  const sector = normalize(row.sector);
  const industry = normalize(row.industry);

  if (sym.includes(q) || name.includes(q) || sector.includes(q) || industry.includes(q)) {
    return true;
  }

  return scoreSymbolMatch(q, sym, name) > 0;
};
