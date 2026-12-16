import { useRef, useEffect, useState, useMemo, useCallback } from "react";
import { useDispatch, useSelector } from 'react-redux';
import { widget } from "../../../charting_library";
import Datafeed from "../datafeed/datafeed_custom";
import { useWatchlistFilter } from "../../../hooks/useWatchlistFilter";
import { fetchMarketBreadth } from '../../../Store/marketBreadth';
import { createBreadthStudy } from '../studies/breadthStudy';
import { createMomentumBurstStudy } from '../studies/momentumBurstStudy';
import { createTurnoverStudy } from '../studies/turnoverStudy';
import { createTI65Study } from '../studies/ti65Study';
import { createCustomDataStudy } from '../studies/customDataStudy';
import { BACKEND_URL } from '../../../utils/config';
import universe from '../../../index/universe.json';

export const LIST_METADATA = {
    all: { label: 'All Symbols', icon: null },
    holdings: { label: 'Holdings', icon: null },
    // Flags
    redList: { label: 'Red List', color: '#ff5252', icon: 'flag' },
    blueList: { label: 'Blue List', color: '#448aff', icon: 'flag' },
    greenList: { label: 'Green List', color: '#69f0ae', icon: 'flag' },
    orangeList: { label: 'Orange List', color: '#ffab40', icon: 'flag' },
    purpleList: { label: 'Purple List', color: '#e040fb', icon: 'flag' },
    // Scans
    bullishMB: { label: 'Bullish MB', shortLabel: '4%', color: 'green', icon: 'up' },
    bearishMB: { label: 'Bearish MB', shortLabel: '4%', color: 'red', icon: 'down' },
    bullishSLTB: { label: 'Bullish SLTB', shortLabel: 'SLTB', color: 'green', icon: 'up' },
    bearishSLTB: { label: 'Bearish SLTB', shortLabel: 'SLTB', color: 'red', icon: 'down' },
    bullishAnts: { label: 'Bullish Ants', shortLabel: 'Ants', color: 'green', icon: 'up' },
    bearishAnts: { label: 'Bearish Ants', shortLabel: 'Ants', color: 'red', icon: 'down' },
    dollar: { label: 'Dollar BO', shortLabel: '$', color: 'green', icon: 'up' },
    bearishDollar: { label: 'Dollar BD', shortLabel: '$', color: 'red', icon: 'down' },
    newHighs: { label: 'New Highs', shortLabel: 'NH', color: 'green', icon: 'up' },
    bullishReversal: { label: 'Bullish Reversal', shortLabel: 'Rev Bull', color: 'green', icon: 'up' }
};

export const FLAG_KEYS = ['redList', 'blueList', 'greenList', 'orangeList', 'purpleList'];
export const SCAN_KEYS = ['bullishMB', 'bearishMB', 'bullishSLTB', 'bearishSLTB', 'bullishAnts', 'dollar', 'bearishDollar', 'newHighs', 'bullishReversal'];

const AVAILABLE_COLUMNS = [
    { id: 'flag', label: 'Flag', minWidth: 50 },
    { id: 'scriptName', label: 'Script Name', minWidth: 100 },
    { id: 'ltp', label: 'LTP (Last Traded Price)', minWidth: 70 },
    { id: 'changePercentage', label: 'Change %', minWidth: 60 },
    { id: 'priceChange', label: 'Price Change', minWidth: 70 },
    { id: 'barClosingStrength', label: 'Bar Closing Strength %', minWidth: 60 },
    { id: 'relativeVolumePercentage', label: 'Relative Vol % (21D)', minWidth: 60 },
    { id: 'weeklyVolumePercentage', label: 'Vol Covered % (1W)', minWidth: 70 },
    { id: 'gapPercentage', label: 'Gap %', minWidth: 60 },
    { id: 'currentMinuteVolume', label: 'Volume ROC %', minWidth: 70 },
    { id: 'sl', label: 'Stop Loss (SL)', minWidth: 60 },
    { id: 'maxShareToBuy', label: 'Max Shares', minWidth: 60 },
    { id: 'lossInMoney', label: 'Loss in Money', minWidth: 60 },
    { id: 'avgValueVolume21d', label: 'Avg Value Vol (21D)', minWidth: 80 },
    { id: 'tradedValue', label: 'Move Value (Cr)', minWidth: 80 },
    { id: 'scanTime', label: 'Scan Time', minWidth: 75 },
    { id: 'sector', label: 'Sector', minWidth: 120 },
    { id: 'industry', label: 'Industry', minWidth: 140 },
];

export const useTVChartContainer = () => {
    const chartContainerRef = useRef();
    const tvWidgetRef = useRef(null);
    const {
        selectedIndex,
        handleSelectionChange,
        scriptsToShow,
        counts,
        flaggedStocks,
        toggleFlag,
        addSymbolsToWatchlist,
        clearFlaggedList,
        customLists,
        createCustomList,
        deleteCustomList,
        selectedSector,
        selectedIndustry,
        sectorOptions,
        industryOptions,
        handleSectorChange,
        handleIndustryChange,
        clearSectorIndustryFilters
    } = useWatchlistFilter();

    const [selectedSymbol, setSelectedSymbol] = useState(null);
    const [selectedRowId, setSelectedRowId] = useState(null);
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const userId = user._id || user.id || 'public_user_id';

    const dispatch = useDispatch();
    const breadthData = useSelector(state => state.marketBreadth.data);

    // Column Customization State
    const [visibleColumns, setVisibleColumns] = useState(['flag', 'scriptName', 'barClosingStrength', 'changePercentage', 'currentMinuteVolume', 'weeklyVolumePercentage', 'relativeVolumePercentage', 'gapPercentage', 'tradedValue', 'scanTime']); // Add 'flag' by default
    const [settingsAnchorEl, setSettingsAnchorEl] = useState(null);
    const [anchorEl, setAnchorEl] = useState(null);
    const [newsItems, setNewsItems] = useState([]);
    const [headerButton, setHeaderButton] = useState(null);

    const openMenu = Boolean(anchorEl);
    const openSettings = Boolean(settingsAnchorEl);

    // Optimize universe lookup
    const universeMap = useMemo(() => {
        return universe.reduce((acc, script) => {
            acc[script.instrument_key] = script;
            return acc;
        }, {});
    }, []);

    useEffect(() => {
        if (!selectedRowId) return;

        const fetchNews = async () => {
            try {
                const token = localStorage.getItem('token');
                if (!token) return;

                let instrumentKey = selectedRowId;
                const parts = instrumentKey.split('|');
                if (parts.length === 1) {
                    const foundScript = universeMap[instrumentKey] || universe.find(s => s.tradingsymbol === instrumentKey || s.instrument_key === instrumentKey);
                    if (foundScript) instrumentKey = foundScript.instrument_key;
                }

                const encodedKey = encodeURIComponent(instrumentKey);
                const response = await fetch(`https://api.upstox.com/v2/news?category=instrument_keys&instrument_keys=${encodedKey}`, {
                    headers: {
                        'Accept': 'application/json',
                        'Authorization': `Bearer ${import.meta.env.VITE_UPSTOXS_ANALYTICS_TOKEN}`
                    }
                });

                const result = await response.json();
                console.log('result nees', result)
                if (result?.status === 'success' && result.data && result.data[instrumentKey]) {
                    setNewsItems(result.data[instrumentKey]);
                } else {
                    setNewsItems([]);
                }
            } catch (error) {
                console.error("Failed to fetch news", error);
                setNewsItems([]);
            }
        };

        fetchNews();
    }, [selectedRowId, universeMap]);

    const scriptsRef = useRef(scriptsToShow);
    useEffect(() => {
        scriptsRef.current = scriptsToShow;
    }, [scriptsToShow]);

    useEffect(() => {
        if (!selectedRowId || !headerButton) return;

        const fetchCompanyProfile = async () => {
            try {
                const token = import.meta.env.VITE_UPSTOXS_ANALYTICS_TOKEN;
                if (!token) return;

                let instrumentKey = selectedRowId;
                const parts = instrumentKey.split('|');
                if (parts.length === 1) {
                    const foundScript = universeMap[instrumentKey] || universe.find(s => s.tradingsymbol === instrumentKey || s.instrument_key === instrumentKey);
                    if (foundScript) instrumentKey = foundScript.instrument_key;
                }

                headerButton.innerHTML = '<span style="color: grey; padding: 0 8px; font-size: 13px;">Loading profile...</span>';
                console.log('instrument key', instrumentKey.split('|')[1])

                const response = await fetch(`https://api.upstox.com/v2/fundamentals/${instrumentKey.split('|')[1]}/profile`, {
                    headers: {
                        'Accept': 'application/json',
                        'Authorization': `Bearer ${token}`
                    }
                });

                const result = await response.json();
                if (result?.status === 'success' && result.data) {
                    const { sector, sector_market_cap_inr, sector_market_cap_usd } = result.data;
                    const inr = sector_market_cap_inr?.formatted || '';
                    const usd = sector_market_cap_usd?.formatted || '';

                    let capCategory = '';
                    if (inr && inr.includes('Cr')) {
                        const valInCr = parseFloat(inr.replace(/,/g, '').replace('Cr', '').trim());
                        if (!isNaN(valInCr)) {
                            if (valInCr >= 100000) capCategory = 'Largecap';
                            else if (valInCr >= 30000) capCategory = 'Midcap';
                            else if (valInCr >= 5000) capCategory = 'Smallcap';
                            else capCategory = 'Microcap';
                        }
                    }

                    const currentScript = scriptsRef.current ? Object.values(scriptsRef.current).find(s => (s.instrumentKey || s.symbol) === selectedRowId) : null;
                    const openPrice = currentScript?.currentDayOpen || 0;
                    const closePrice = currentScript?.ltp || 0;
                    const sl = openPrice;
                    const hstop = openPrice > 0 ? (openPrice + closePrice) / 2 : 0;

                    const slHtml = sl > 0 ? `<span style="color: #F44336; font-weight: bold; border: 1px solid #F44336; padding: 2px 6px; border-radius: 4px; font-size: 11px;">SL: ₹${sl.toFixed(2)}</span>` : '';
                    const hstopHtml = hstop > 0 ? `<span style="color: #FF9800; font-weight: bold; border: 1px solid #FF9800; padding: 2px 6px; border-radius: 4px; font-size: 11px;">H-Stop: ₹${hstop.toFixed(2)}</span>` : '';

                    headerButton.innerHTML = `
                        <div style="display: flex; gap: 15px; font-size: 13px; padding: 0 10px; align-items: center; height: 100%;">
                            ${sector ? `<span style="color: #2196F3; font-weight: bold;">${sector}</span>` : ''}
                            ${inr ? `<span style="color: #4CAF50; font-weight: 500;">₹ ${inr}</span>` : ''}
                            ${capCategory ? `<span style="color: #9C27B0; font-weight: bold; background-color: #f3e5f5; padding: 2px 6px; border-radius: 4px; font-size: 11px;">${capCategory}</span>` : ''}
                            ${slHtml}
                            ${hstopHtml}
                            ${usd ? `<span style="color: #FF9800; font-weight: 500;">${usd}</span>` : ''}
                        </div>
                    `;
                } else {
                    headerButton.innerHTML = '';
                }
            } catch (error) {
                console.error("Failed to fetch company profile", error);
                headerButton.innerHTML = '';
            }
        };

        fetchCompanyProfile();
    }, [selectedRowId, headerButton, universeMap]);

    useEffect(() => {
        if (!breadthData || breadthData.length === 0) {
            dispatch(fetchMarketBreadth());
        }
    }, [dispatch, breadthData]);


    useEffect(() => {
        // Wait for breadth data to populate to ensure study works correctly
        if (!breadthData || breadthData.length === 0) return;

        const initWidget = async () => {
            // ... (existing widget init logic omitted for brevity, logic remains same)
            let savedData = null;
            let savedDataMetaInfo = null;
            let initialSymbol = "NSE_EQ|INE002A01018|RELIANCE";

            try {
                const token = localStorage.getItem('token');
                const headers = { 'Authorization': `Bearer ${token}` };

                // 1. Fetch list of charts
                const listRes = await fetch(`${BACKEND_URL}/api/tv/1.1/charts?client=trade-dashboard&user=${userId}`, { headers });
                const listData = await listRes.json();

                if (listData.status === 'ok' && listData.data && listData.data.length > 0) {
                    const latestChart = listData.data[0];
                    // initialSymbol = latestChart.symbol; // saved_data should handle symbol, but keeping as fallback

                    // 2. Fetch content of the latest chart
                    const contentRes = await fetch(`${BACKEND_URL}/api/tv/1.1/charts?client=trade-dashboard&user=${userId}&chart=${latestChart.id}`, { headers });
                    const contentData = await contentRes.json();

                    if (contentData.status === 'ok' && contentData.data && contentData.data.content) {
                        savedData = JSON.parse(contentData.data.content);
                        savedDataMetaInfo = {
                            uid: latestChart.id,
                            name: latestChart.name,
                            description: latestChart.description || "",
                            timestamp: latestChart.timestamp,
                            resolution: latestChart.resolution,
                            symbol: latestChart.symbol,
                        };
                    }
                }
            } catch (e) {
                console.error("Failed to fetch saved chart data", e);
            }

            const widgetOptions = {
                symbol: initialSymbol || "NSE_EQ|INE002A01018|RELIANCE",
                saved_data: savedData,
                saved_data_meta_info: savedDataMetaInfo,
                datafeed: Datafeed,
                interval: "1D",
                container: chartContainerRef.current,
                library_path: "/charting_library/",
                locale: "en",
                timezone: "Asia/Kolkata",
                fullscreen: false,
                autosize: true,
                auto_save_delay: 5,
                charts_storage_url: `${BACKEND_URL}/api/tv`,
                charts_storage_api_version: "1.1",
                client_id: "trade-dashboard",
                user_id: userId,
                studies_overrides: {
                    "volume.show ma": true,
                    "volume.volume ma.color": "#2196F3",
                    "volume.volume ma.linewidth": 2,
                    "volume.volume ma.visible": true,
                    "volume.volume ma.display": 15,
                },
                custom_headers: {
                    Authorization: `Bearer ${localStorage.getItem('token')}`,
                },
                symbol_search_complete: (symbol, searchResultItem) => {
                    return new Promise((resolve) => {
                        // searchResultItem.ticker is the instrument_key from our live Upstox search.
                        // searchResultItem.full_name is "instrument_key|trading_symbol".
                        // Use these directly if available, otherwise fall back to local universe lookup.
                        if (searchResultItem && searchResultItem.ticker && searchResultItem.ticker.includes('|')) {
                            // instrument_key is already in ticker (e.g. NSE_EQ|INE002A01018)
                            // Construct composite for the chart: instrumentKey|tradingSymbol
                            const instrumentKey = searchResultItem.ticker;
                            const tradingSymbol = searchResultItem.full_name?.split('|').pop() || symbol;
                            resolve({ symbol: `${instrumentKey}|${tradingSymbol}`, name: searchResultItem.description || tradingSymbol });
                            return;
                        }

                        // Fallback: search in local universe
                        const foundScript = universe.find(s => s.tradingsymbol === symbol || s.instrument_key === symbol);
                        if (foundScript) {
                            resolve({ symbol: `${foundScript.instrument_key}|${foundScript.tradingsymbol}`, name: foundScript.name });
                        } else {
                            resolve({ symbol: symbol, name: symbol });
                        }
                    });
                },
                custom_formatters: {
                    dateFormatter: {
                        format: (date) => {
                            return date.getUTCDate() + '/' + (date.getUTCMonth() + 1) + '/' + date.getUTCFullYear();
                        }
                    }
                },
                custom_indicators_getter: (PineJS) => {
                    console.log("TVChartContainer: custom_indicators_getter called");
                    return Promise.resolve([
                        createBreadthStudy({
                            field: 'up4Percent',
                            name: 'MarketBreadthUp',
                            description: 'Market Breadth Up 4%',
                            color: '#808080' // Grey
                        }, breadthData),
                        createBreadthStudy({
                            field: 'down4Percent',
                            name: 'MarketBreadthDown',
                            description: 'Market Breadth Down 4%',
                            color: '#FF0000' // Red
                        }, breadthData),
                        createMomentumBurstStudy(PineJS),
                        createTI65Study(PineJS),
                        createCustomDataStudy(PineJS),
                        createTurnoverStudy(PineJS)
                    ]);
                }
            };

            const tvWidget = new widget(widgetOptions);

            tvWidget.onChartReady(() => {
                try {
                    // 1. Add to the Top Toolbar (Header Widget)
                    tvWidget.headerReady().then(() => {
                        const button = tvWidget.createButton();
                        button.setAttribute('title', 'Company Profile');
                        button.classList.add('apply-common-tooltip');
                        setHeaderButton(button);
                    });

                    // 2. Add Custom Study to Chart automatically so it shows in the legend
                    // tvWidget.activeChart().createStudy('Custom Data Legend', false, false);
                    tvWidget.headerReady().then(() => {
                        try {
                            const studies = tvWidget.activeChart().getAllStudies();
                            // TV's getAllStudies() returns name based on the study's `description` field
                            const hasTurnover = studies.some(s =>
                                s.name === "Turnover (Cr)" || s.name === "Turnover"
                            );
                            if (!hasTurnover) {
                                tvWidget.activeChart().createStudy("Turnover (Cr)", false, false);
                            }
                        } catch (e) {
                            console.error("Failed to add Turnover study automatically", e);
                        }
                    });

                    // Get the IWatermarkApi instance
                    const watermarkApi = tvWidget.watermark();

                    if (!watermarkApi) {
                        console.error("TVChartContainer: Watermark API not available.");
                        return;
                    }

                    // Define your custom content provider function
                    const customContentProvider = (data) => {
                        if (!data || !data.symbolInfo) {
                            console.warn("TVChartContainer: Watermark content provider missing symbolInfo", data);
                            return [];
                        }
                        const { symbolInfo } = data;
                        const script = universeMap[symbolInfo.ticker];

                        return [
                            {
                                text: script ? script.tradingsymbol : symbolInfo.name,
                                fontSize: 30,
                                lineHeight: 10,
                                vertOffset: 0
                            },
                            {
                                text: script ? script.industry : '',
                                fontSize: 20,
                                lineHeight: 30,
                                vertOffset: 30
                            },
                            {
                                text: script ? script.sector : '',
                                fontSize: 20,
                                lineHeight: 30,
                                vertOffset: 30
                            }
                        ];
                    };

                    // Set the custom provider
                    watermarkApi.setContentProvider(customContentProvider);
                    watermarkApi.visibility().setValue(true);
                    watermarkApi.color().setValue("rgba(115, 125, 115, 0.5)");

                } catch (error) {
                    console.error("TVChartContainer: Error setting up watermark", error);
                }

                // Listen for symbol changes from TradingView symbol search
                tvWidget.activeChart().onSymbolChanged().subscribe(null, () => {
                    const tvSymbol = tvWidget.activeChart().symbol();
                    if (!tvSymbol) return;

                    const parts = tvSymbol.split('|');
                    const rawSymbol = parts[parts.length - 1];
                    const instrumentKey = parts.length > 1 ? `${parts[0]}|${parts[1]}` : null;

                    setSelectedSymbol(rawSymbol);
                    setSelectedRowId(instrumentKey || rawSymbol);
                });
            });
            tvWidgetRef.current = tvWidget;
        };

        initWidget();

        return () => {
            if (tvWidgetRef.current) {
                tvWidgetRef.current.remove();
                tvWidgetRef.current = null;
            }
        };
    }, [breadthData, universeMap, userId]);



    // Handlers
    const handleStockClick = useCallback((row) => {
        const symbol = row.symbol;
        let instrumentKey = row.instrumentKey;

        if (!instrumentKey) {
            const foundScript = universe.find(s => s.tradingsymbol === symbol);
            if (foundScript) {
                instrumentKey = foundScript.instrument_key;
            }
        }

        setSelectedSymbol(symbol);
        setSelectedRowId(instrumentKey || symbol);

        if (tvWidgetRef.current) {
            // Construct composite symbol: InstrumentKey|TradingSymbol
            const compositeSymbol = `${instrumentKey}|${symbol}`;

            tvWidgetRef.current.onChartReady(() => {
                tvWidgetRef.current.activeChart().setSymbol(compositeSymbol);
            });
        }
    }, []);

    const handleMenuClick = useCallback((event) => {
        setAnchorEl(event.currentTarget);
    }, []);

    const handleMenuClose = useCallback((value) => {
        setAnchorEl(null);
        if (value) {
            handleSelectionChange({ target: { value } });
        }
    }, [handleSelectionChange]);

    const handleSettingsClick = useCallback((event) => {
        setSettingsAnchorEl(event.currentTarget);
    }, []);

    const handleSettingsClose = useCallback(() => {
        setSettingsAnchorEl(null);
    }, []);

    const handleColumnToggle = useCallback((columnId) => {
        setVisibleColumns(prev => {
            if (prev.includes(columnId)) {
                return prev.filter(id => id !== columnId);
            } else {
                return [...prev, columnId];
            }
        });
    }, []);

    const getListName = useCallback((index) => {
        return LIST_METADATA[index]?.label || index;
    }, []);

    // Listen for external symbol change requests (e.g., from Industry Volume Shockers)
    useEffect(() => {
        const handleSearchSymbolChange = (event) => {
            const { symbol, instrumentKey } = event.detail;
            if (symbol && instrumentKey) {
                handleStockClick({ symbol, instrumentKey });
            }
        };

        window.addEventListener('SEARCH_SYMBOL_CHANGE', handleSearchSymbolChange);

        return () => {
            window.removeEventListener('SEARCH_SYMBOL_CHANGE', handleSearchSymbolChange);
        };
    }, [handleStockClick]);

    return {
        chartContainerRef,
        visibleColumns,
        anchorEl,
        openMenu,
        handleMenuClick,
        handleMenuClose,
        selectedIndex,
        getListName,
        counts,
        scriptsToShow,
        handleStockClick,
        selectedRowId, // Exposed for UI sync
        handleSettingsClick,
        handleSettingsClose,
        openSettings,
        settingsAnchorEl,
        handleColumnToggle,
        AVAILABLE_COLUMNS,
        flaggedStocks, // Exposed
        toggleFlag,    // Exposed
        addSymbolsToWatchlist, // Exposed
        clearFlaggedList, // Exposed
        customLists,
        createCustomList,
        deleteCustomList,
        LIST_METADATA, // Exposed for UI
        SCAN_KEYS,     // Exposed for UI
        FLAG_KEYS,     // Exposed for UI
        newsItems,
        selectedSector,
        selectedIndustry,
        sectorOptions,
        industryOptions,
        handleSectorChange,
        handleIndustryChange,
        clearSectorIndustryFilters
    };
};
