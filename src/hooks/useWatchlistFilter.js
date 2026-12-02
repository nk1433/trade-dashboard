import { useSelector } from 'react-redux';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import universe from '../index/universe.json';
import { BACKEND_URL } from '../utils/config';

// Simple helper to get flag counts
const getFlagCounts = (flaggedStocks) => {
  const counts = { red: 0, blue: 0, green: 0, orange: 0, purple: 0 };
  Object.values(flaggedStocks).forEach(flags => {
    const flagsArray = Array.isArray(flags) ? flags : [flags];
    flagsArray.forEach(color => {
      if (counts[color] !== undefined) {
        counts[color]++;
      } else {
        counts[color] = 1;
      }
    });
  });
  return counts;
};

export const useWatchlistFilter = () => {
  const {
    orderMetrics,
    bullishBurst,
    bearishBurst,
    bullishSLTB,
    bearishSLTB,
    bullishAnts,
    dollar,
    bearishDollar,
    newHighs,
    bullishReversal
  } = useSelector((state) => state.orders);

  const { holdings } = useSelector(state => state.paperTrade);
  // Removed dependency on state.auth.token (which is Upstox token)

  // Initialize from LocalStorage
  const [flaggedStocks, setFlaggedStocks] = useState(() => {
    try {
      const stored = localStorage.getItem('flaggedStocks');
      return stored ? JSON.parse(stored) : {}; // Format: { "RELIANCE": "red", "TCS": "blue" }
    } catch (e) {
      console.error("Failed to load flagged stocks", e);
      return {};
    }
  });

  const [customLists, setCustomLists] = useState(() => {
    try {
      const stored = localStorage.getItem('customLists');
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      console.error("Failed to load custom lists", e);
      return [];
    }
  });

  const [otherSettings, setOtherSettings] = useState({});
  const [selectedIndex, setSelectedIndex] = useState('all');
  const [selectedSector, setSelectedSector] = useState([]);
  const [selectedIndustry, setSelectedIndustry] = useState([]);

  const lastSyncedRef = useRef(JSON.stringify({
    ...otherSettings,
    flaggedStocks,
    customLists
  }));
  const isDirtyRef = useRef(localStorage.getItem('watchlistDirty') === 'true');

  const markDirty = useCallback(() => {
    isDirtyRef.current = true;
    localStorage.setItem('watchlistDirty', 'true');
  }, []);

  // 1. Fetch Settings from Backend on Mount
  useEffect(() => {
    const fetchSettings = async () => {
      const token = localStorage.getItem('token');
      if (!token) return;

      try {
        const response = await axios.get(`${BACKEND_URL}/settings`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (response.data && response.data.status === 'success') {
          const settings = response.data.data || {};
          const backendFlags = settings.flaggedStocks || {};

          const { flaggedStocks: _, customLists: backendCustomLists, ...others } = settings;

          // If local changes are still pending sync, keep local state so cleared/edited lists are not resurrected
          if (isDirtyRef.current || localStorage.getItem('watchlistDirty') === 'true') {
            setOtherSettings(others);
            return;
          }

          setFlaggedStocks(backendFlags);
          const nextLists = backendCustomLists || [];
          setCustomLists(nextLists);
          setOtherSettings(others);

          lastSyncedRef.current = JSON.stringify({
            ...others,
            flaggedStocks: backendFlags,
            customLists: nextLists
          });
        }
      } catch (error) {
        console.error("Failed to load user settings", error);
      }
    };

    fetchSettings();
  }, []);

  // Optimize universe lookup
  const { universeMap, universeByKey, sectorOptions } = useMemo(() => {
    const bySymbol = {};
    const byKey = {};
    const sectors = new Set();
    universe.forEach((script) => {
      if (script.tradingsymbol) bySymbol[script.tradingsymbol] = script;
      if (script.instrument_key) byKey[script.instrument_key] = script;
      if (script.sector) sectors.add(script.sector);
    });
    return {
      universeMap: bySymbol,
      universeByKey: byKey,
      sectorOptions: Array.from(sectors).sort((a, b) => a.localeCompare(b)),
    };
  }, []);

  const industryOptions = useMemo(() => {
    const industries = new Set();
    universe.forEach((script) => {
      if (selectedSector.length === 0 || selectedSector.includes(script.sector)) {
        if (script.industry) industries.add(script.industry);
      }
    });
    return Array.from(industries).sort((a, b) => a.localeCompare(b));
  }, [selectedSector]);

  const handleSectorChange = useCallback((sectors) => {
    const nextSectors = Array.isArray(sectors) ? sectors : (sectors ? [sectors] : []);
    setSelectedSector(nextSectors);
    if (nextSectors.length > 0 && selectedIndustry.length > 0) {
      const validIndustries = selectedIndustry.filter((ind) =>
        universe.some((s) => nextSectors.includes(s.sector) && s.industry === ind)
      );
      if (validIndustries.length !== selectedIndustry.length) {
        setSelectedIndustry(validIndustries);
      }
    }
  }, [selectedIndustry]);

  const handleIndustryChange = useCallback((industries) => {
    const nextIndustries = Array.isArray(industries) ? industries : (industries ? [industries] : []);
    setSelectedIndustry(nextIndustries);
  }, []);

  const clearSectorIndustryFilters = useCallback(() => {
    setSelectedSector([]);
    setSelectedIndustry([]);
  }, []);

  // 2. Persist to LocalStorage whenever flaggedStocks or customLists changes
  useEffect(() => {
    localStorage.setItem('flaggedStocks', JSON.stringify(flaggedStocks));
    window.dispatchEvent(new CustomEvent('FLAGS_UPDATED_EVENT', { detail: flaggedStocks }));
  }, [flaggedStocks]);

  useEffect(() => {
    localStorage.setItem('customLists', JSON.stringify(customLists));
    window.dispatchEvent(new CustomEvent('CUSTOM_LISTS_UPDATED_EVENT', { detail: customLists }));
  }, [customLists]);

  // Listen for sync events from other instances
  useEffect(() => {
    const handleFlagsUpdated = (e) => {
      setFlaggedStocks(prev => (JSON.stringify(prev) === JSON.stringify(e.detail) ? prev : e.detail));
    };
    const handleCustomListsUpdated = (e) => {
      setCustomLists(prev => (JSON.stringify(prev) === JSON.stringify(e.detail) ? prev : e.detail));
    };

    window.addEventListener('FLAGS_UPDATED_EVENT', handleFlagsUpdated);
    window.addEventListener('CUSTOM_LISTS_UPDATED_EVENT', handleCustomListsUpdated);

    return () => {
      window.removeEventListener('FLAGS_UPDATED_EVENT', handleFlagsUpdated);
      window.removeEventListener('CUSTOM_LISTS_UPDATED_EVENT', handleCustomListsUpdated);
    };
  }, []);

  // 3. Fast Debounced Sync to Backend (flushes immediately if unmounted while dirty)
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    const payload = {
      ...otherSettings,
      flaggedStocks: flaggedStocks,
      customLists: customLists
    };

    const payloadStr = JSON.stringify(payload);
    if (lastSyncedRef.current === payloadStr && !isDirtyRef.current) {
      return;
    }

    let synced = false;
    const syncToBackend = async () => {
      if (synced) return;
      synced = true;
      try {
        await axios.post(`${BACKEND_URL}/settings`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
        lastSyncedRef.current = payloadStr;
        isDirtyRef.current = false;
        localStorage.removeItem('watchlistDirty');
      } catch (error) {
        console.error("Failed to sync watchlist settings", error);
      }
    };

    const timer = setTimeout(() => {
      syncToBackend();
    }, 400);

    return () => {
      clearTimeout(timer);
      if (!synced && isDirtyRef.current) {
        syncToBackend();
      }
    };
  }, [flaggedStocks, customLists, otherSettings]);

  // 4. Listen for External Flag Toggle Events (e.g. from IndustryVolumeShockers)
  useEffect(() => {
    const handleToggleFlagEvent = (event) => {
      const { symbol, color } = event.detail;
      if (symbol) {
        markDirty();
        setFlaggedStocks(prev => {
          const next = { ...prev };
          const currentFlags = Array.isArray(prev[symbol]) ? prev[symbol] : (prev[symbol] ? [prev[symbol]] : []);
          
          if (color === null) {
            delete next[symbol];
            return next;
          }

          if (currentFlags.includes(color)) {
            const newFlags = currentFlags.filter(f => f !== color);
            if (newFlags.length === 0) delete next[symbol];
            else next[symbol] = newFlags;
          } else {
            next[symbol] = [...currentFlags, color];
          }
          return next;
        });
      }
    };

    const handleAddSymbolsEvent = (event) => {
      const { symbols, listName } = event.detail;
      if (symbols && listName) {
        setFlaggedStocks(prev => {
          const next = { ...prev };
          symbols.forEach(symbol => {
            const currentFlags = Array.isArray(prev[symbol]) ? prev[symbol] : (prev[symbol] ? [prev[symbol]] : []);
            if (!currentFlags.includes(listName)) {
              next[symbol] = [...currentFlags, listName];
            }
          });
          return next;
        });
      }
    };

    const handleCreateCustomListEvent = (event) => {
      const { listName } = event.detail;
      if (listName && listName.trim() !== '') {
        const trimmed = listName.trim();
        setCustomLists(prev => {
          if (!prev.includes(trimmed)) return [...prev, trimmed];
          return prev;
        });
      }
    };

    window.addEventListener('TOGGLE_FLAG_EVENT', handleToggleFlagEvent);
    window.addEventListener('ADD_SYMBOLS_EVENT', handleAddSymbolsEvent);
    window.addEventListener('CREATE_CUSTOM_LIST_EVENT', handleCreateCustomListEvent);
    return () => {
      window.removeEventListener('TOGGLE_FLAG_EVENT', handleToggleFlagEvent);
      window.removeEventListener('ADD_SYMBOLS_EVENT', handleAddSymbolsEvent);
      window.removeEventListener('CREATE_CUSTOM_LIST_EVENT', handleCreateCustomListEvent);
    };
  }, []);


  const handleSelectionChange = useCallback((event) => {
    setSelectedIndex(event.target.value);
  }, []);

  const toggleFlag = useCallback((symbol, color) => {
    markDirty();
    setFlaggedStocks(prev => {
      const next = { ...prev };
      const currentFlags = Array.isArray(prev[symbol]) ? prev[symbol] : (prev[symbol] ? [prev[symbol]] : []);
      
      if (color === null) {
        delete next[symbol];
        return next;
      }

      if (currentFlags.includes(color)) {
        const newFlags = currentFlags.filter(f => f !== color);
        if (newFlags.length === 0) delete next[symbol];
        else next[symbol] = newFlags;
      } else {
        next[symbol] = [...currentFlags, color];
      }
      return next;
    });
  }, [markDirty]);

  const addSymbolsToWatchlist = useCallback((symbols, listName) => {
    markDirty();
    setFlaggedStocks(prev => {
      const next = { ...prev };
      symbols.forEach(symbol => {
        const currentFlags = Array.isArray(prev[symbol]) ? prev[symbol] : (prev[symbol] ? [prev[symbol]] : []);
        if (!currentFlags.includes(listName)) {
          next[symbol] = [...currentFlags, listName];
        }
      });
      return next;
    });
  }, [markDirty]);

  const createCustomList = useCallback((name) => {
    if (!name || name.trim() === '') return;
    const trimmed = name.trim();
    if (!customLists.includes(trimmed)) {
      markDirty();
      setCustomLists(prev => [...prev, trimmed]);
    }
  }, [customLists, markDirty]);

  const deleteCustomList = useCallback((name) => {
    markDirty();
    setCustomLists(prev => prev.filter(n => n !== name));
    setFlaggedStocks(prev => {
      const next = { ...prev };
      Object.keys(next).forEach((symbol) => {
        const flagsArray = Array.isArray(next[symbol]) ? next[symbol] : [next[symbol]];
        if (flagsArray.includes(name)) {
          const newFlags = flagsArray.filter(f => f !== name);
          if (newFlags.length === 0) delete next[symbol];
          else next[symbol] = newFlags;
        }
      });
      return next;
    });
    if (selectedIndex === name) {
      setSelectedIndex('all');
    }
  }, [selectedIndex]);

  const holdingsMap = useMemo(() => holdings.reduce((acc, curr) => {
    acc[curr.symbol] = curr;
    return acc;
  }, {}), [holdings]);

  const getFlaggedList = useCallback((color) => {
    const list = {};
    Object.entries(flaggedStocks).forEach(([symbol, flagColor]) => {
      const flagsArray = Array.isArray(flagColor) ? flagColor : [flagColor];
      if (flagsArray.includes(color)) {
        const script = universeMap[symbol];
        const instrumentKey = script ? script.instrument_key : symbol;
        
        if (orderMetrics && orderMetrics[instrumentKey]) {
          list[instrumentKey] = orderMetrics[instrumentKey];
        } else {
          list[instrumentKey] = {
            symbol: symbol,
            scriptName: script ? (script.name || symbol) : symbol,
            instrumentKey: instrumentKey,
            ltp: script ? (script.last_price || 0) : 0,
            changePercentage: 0,
            priceChange: 0,
            barClosingStrength: 0,
            gapPercentage: 0,
            tradedValue: 0,
          };
        }
      }
    });
    return list;
  }, [flaggedStocks, orderMetrics, universeMap]);

  const getLiveList = useCallback((sourceList) => {
    const list = {};
    if (!sourceList) return list;
    Object.keys(sourceList).forEach(instrumentKey => {
      if (orderMetrics && orderMetrics[instrumentKey]) {
        list[instrumentKey] = orderMetrics[instrumentKey];
      } else {
        list[instrumentKey] = sourceList[instrumentKey];
      }
    });
    return list;
  }, [orderMetrics]);

  const scriptsToShow = useMemo(() => {
    switch (selectedIndex) {
      case 'bullishMB': return getLiveList(bullishBurst);
      case 'bearishMB': return getLiveList(bearishBurst);
      case 'bullishSLTB': return getLiveList(bullishSLTB);
      case 'bearishSLTB': return getLiveList(bearishSLTB);
      case 'bullishAnts': return getLiveList(bullishAnts);
      case 'dollar': return getLiveList(dollar);
      case 'bearishDollar': return getLiveList(bearishDollar);
      case 'newHighs': return getLiveList(newHighs);
      case 'bullishReversal': return getLiveList(bullishReversal);
      case 'holdings': return holdingsMap || {};
      case 'redList': return getFlaggedList('red');
      case 'blueList': return getFlaggedList('blue');
      case 'greenList': return getFlaggedList('green');
      case 'orangeList': return getFlaggedList('orange');
      case 'purpleList': return getFlaggedList('purple');
      case 'all': {
        const allScripts = orderMetrics || {};
        const hasSectorFilter = Array.isArray(selectedSector) ? selectedSector.length > 0 : Boolean(selectedSector);
        const hasIndustryFilter = Array.isArray(selectedIndustry) ? selectedIndustry.length > 0 : Boolean(selectedIndustry);
        if (!hasSectorFilter && !hasIndustryFilter) return allScripts;
        const filtered = {};
        Object.entries(allScripts).forEach(([ik, item]) => {
          const meta = universeByKey[ik] || universeMap[item?.symbol];
          const sector = item?.sector || meta?.sector || '';
          const industry = item?.industry || meta?.industry || '';
          if (hasSectorFilter && !selectedSector.includes(sector)) return;
          if (hasIndustryFilter && !selectedIndustry.includes(industry)) return;
          filtered[ik] = { ...item, sector, industry };
        });
        return filtered;
      }
      default:
        if (customLists.includes(selectedIndex)) {
          return getFlaggedList(selectedIndex);
        }
        return orderMetrics || {};
    }
  }, [
    selectedIndex, customLists, selectedSector, selectedIndustry, universeByKey, universeMap,
    bullishBurst, bearishBurst, bullishSLTB, bearishSLTB, bullishAnts, dollar, bearishDollar, newHighs, bullishReversal,
    holdingsMap, orderMetrics, getFlaggedList, getLiveList
  ]);

  const flagCounts = useMemo(() => getFlagCounts(flaggedStocks), [flaggedStocks]);

  const counts = useMemo(() => {
    const defaultCounts = {
      all: Object.keys(orderMetrics || {}).length,
      bullishMB: Object.keys(bullishBurst || {}).length,
      bearishMB: Object.keys(bearishBurst || {}).length,
      bullishSLTB: Object.keys(bullishSLTB || {}).length,
      bearishSLTB: Object.keys(bearishSLTB || {}).length,
      bullishAnts: Object.keys(bullishAnts || {}).length,
      dollar: Object.keys(dollar || {}).length,
      bearishDollar: Object.keys(bearishDollar || {}).length,
      newHighs: Object.keys(newHighs || {}).length,
      bullishReversal: Object.keys(bullishReversal || {}).length,
      holdings: holdings.length,
      redList: flagCounts.red || 0,
      blueList: flagCounts.blue || 0,
      greenList: flagCounts.green || 0,
      orangeList: flagCounts.orange || 0,
      purpleList: flagCounts.purple || 0,
    };
    
    customLists.forEach(list => {
      defaultCounts[list] = flagCounts[list] || 0;
    });
    
    return defaultCounts;
  }, [orderMetrics, bullishBurst, bearishBurst, bullishSLTB, bearishSLTB, bullishAnts, dollar, bearishDollar, newHighs, bullishReversal, holdings, flagCounts, customLists]);

  const clearFlaggedList = useCallback((color) => {
    markDirty();
    setFlaggedStocks(prev => {
      const next = { ...prev };
      Object.keys(next).forEach((symbol) => {
        const flagsArray = Array.isArray(next[symbol]) ? next[symbol] : [next[symbol]];
        if (flagsArray.includes(color)) {
          const newFlags = flagsArray.filter(f => f !== color);
          if (newFlags.length === 0) delete next[symbol];
          else next[symbol] = newFlags;
        }
      });
      return next;
    });
  }, [markDirty]);

  return {
    selectedIndex,
    handleSelectionChange,
    scriptsToShow,
    counts,
    flaggedStocks,
    customLists,
    createCustomList,
    deleteCustomList,
    toggleFlag,
    clearFlaggedList,
    addSymbolsToWatchlist,
    selectedSector,
    selectedIndustry,
    sectorOptions,
    industryOptions,
    handleSectorChange,
    handleIndustryChange,
    clearSectorIndustryFilters,
  };
};
