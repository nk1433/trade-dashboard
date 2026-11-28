import { useMemo, useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
    Box,
    Typography,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TableSortLabel,
    Chip,
    Button,
    TextField,
    InputAdornment,
} from '@mui/material';

// Icons
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import RouterIcon from '@mui/icons-material/Router';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import BoltIcon from '@mui/icons-material/Bolt';
import DomainIcon from '@mui/icons-material/Domain';
import ConstructionIcon from '@mui/icons-material/Construction';
import TheatersIcon from '@mui/icons-material/Theaters';
import HardwareIcon from '@mui/icons-material/Hardware';
import BusinessIcon from '@mui/icons-material/Business';
import ElectricalServicesIcon from '@mui/icons-material/ElectricalServices';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import ScienceIcon from '@mui/icons-material/Science';
import PrecisionManufacturingIcon from '@mui/icons-material/PrecisionManufacturing';
import SearchIcon from '@mui/icons-material/Search';

import universe from '../../../index/universe.json';
import FlagMenu from '../../Watchlist/FlagMenu';

const fmtPct = (n) => (n > 0 ? '+' : '') + n.toFixed(2) + '%';
const fmtPrice = (n) =>
    n?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? '—';
const fmtCrore = (val) => {
    if (!val || val === 0) return '—';
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`;
    return `₹${val.toFixed(0)}`;
};

const MIN_STOCK_FILTERS = [
    { label: 'All', value: 1 },
    { label: '5+ Stocks', value: 5 },
    { label: '10+ Stocks', value: 10 },
];

const SECTOR_SORT_OPTIONS = [
    { label: 'Move %', value: 'move' },
    { label: 'Turnover', value: 'turnover' },
];

const getSectorIcon = (sectorName) => {
    if (!sectorName) return <BusinessIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    const name = sectorName.toLowerCase();
    if (name.includes('bank') || name.includes('finance') || name.includes('nbfc')) return <AccountBalanceIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('pharma') || name.includes('health') || name.includes('hospital')) return <LocalHospitalIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('auto')) return <DirectionsCarIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('telecom')) return <RouterIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('fmcg') || name.includes('consumer')) return <ShoppingCartIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('power') || name.includes('energy')) return <BoltIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('realty') || name.includes('real estate')) return <DomainIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('infra') || name.includes('construction') || name.includes('cement')) return <ConstructionIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('media') || name.includes('entertainment')) return <TheatersIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('metal')) return <HardwareIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('electrical')) return <ElectricalServicesIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('distributor') || name.includes('logistics')) return <LocalShippingIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('waste')) return <DeleteSweepIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('plastic') || name.includes('polymer') || name.includes('chemical') || name.includes('fertilizer')) return <ScienceIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    if (name.includes('capital goods') || name.includes('manufacturing')) return <PrecisionManufacturingIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
    return <BusinessIcon sx={{ color: '#64748b', fontSize: '1.15rem' }} />;
};

export default function SectorPriceMove() {
    const [selectedSector, setSelectedSector] = useState(null);
    const [minStocks, setMinStocks] = useState(10);
    const [sectorSortBy, setSectorSortBy] = useState('move'); // 'move' | 'turnover'
    const [sectorQuery, setSectorQuery] = useState('');
    const [stockQuery, setStockQuery] = useState('');
    const [sortBy, setSortBy] = useState('tradedValue'); // 'tradedValue' | 'priceChangePct' | 'ltp' | 'relativeVol' | 'symbol'
    const [sortOrder, setSortOrder] = useState('desc');
    const [flaggedStocks, setFlaggedStocks] = useState({});

    const { orderMetrics } = useSelector((state) => state.orders);

    useEffect(() => {
        try {
            const stored = localStorage.getItem('flaggedStocks');
            if (stored) setFlaggedStocks(JSON.parse(stored));
        } catch (e) { /* noop */ }

        const handleFlagsUpdated = (e) => setFlaggedStocks(e.detail || {});
        window.addEventListener('FLAGS_UPDATED_EVENT', handleFlagsUpdated);
        return () => window.removeEventListener('FLAGS_UPDATED_EVENT', handleFlagsUpdated);
    }, []);

    const handleFlagChange = (symbol, color) => {
        setFlaggedStocks(prev => {
            const next = { ...prev };
            if (color === null || prev[symbol] === color) delete next[symbol];
            else next[symbol] = color;
            localStorage.setItem('flaggedStocks', JSON.stringify(next));
            return next;
        });
        window.dispatchEvent(new CustomEvent('TOGGLE_FLAG_EVENT', { detail: { symbol, color } }));
    };

    const handleStockClick = (stock) => {
        const found = universe.find(s => s.tradingsymbol === stock.symbol);
        if (found) {
            window.dispatchEvent(new CustomEvent('SEARCH_SYMBOL_CHANGE', {
                detail: { symbol: stock.symbol, instrumentKey: found.instrument_key }
            }));
        }
    };

    const handleRequestSort = (field) => {
        if (sortBy === field) {
            setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortBy(field);
            setSortOrder(field === 'symbol' ? 'asc' : 'desc');
        }
    };

    const sectorData = useMemo(() => {
        const sectorMap = {};

        universe.forEach(script => {
            const metric = orderMetrics?.[script.instrument_key];
            if (!metric) return;

            const ltp = metric.ltp || 0;
            const open = metric.currentDayOpen || metric.open || ltp;
            const volume = metric.dayVolume || 0;
            if (ltp === 0) return;

            const priceChangePct = open > 0 ? ((ltp - open) / open) * 100 : 0;
            const tradedValue = volume * ltp;
            const relativeVol = parseFloat(metric.relativeVolumePercentage) || 0;
            const sector = script.sector || 'Unknown';

            if (!sectorMap[sector]) {
                sectorMap[sector] = { stocks: [], totalPriceChange: 0, totalTradedValue: 0, count: 0 };
            }

            sectorMap[sector].stocks.push({
                symbol: script.tradingsymbol,
                name: script.name || script.tradingsymbol,
                instrumentKey: script.instrument_key,
                industry: script.industry || '',
                ltp,
                open,
                priceChangePct,
                tradedValue,
                relativeVol,
            });

            sectorMap[sector].totalPriceChange += priceChangePct;
            sectorMap[sector].totalTradedValue += tradedValue;
            sectorMap[sector].count++;
        });

        const arrayData = Object.entries(sectorMap).map(([sector, data]) => {
            // Default ordering within each sector is strictly by Traded Value (highest first)
            const sortedStocks = [...data.stocks].sort((a, b) => b.tradedValue - a.tradedValue);
            const avgPriceChange = data.count > 0 ? data.totalPriceChange / data.count : 0;
            const advancers = data.stocks.filter(s => s.priceChangePct >= 0).length;
            const decliners = data.stocks.filter(s => s.priceChangePct < 0).length;

            return {
                sector,
                avgPriceChange,
                totalTradedValue: data.totalTradedValue,
                stocks: sortedStocks,
                advancers,
                decliners,
                stockCount: data.count,
            };
        });

        return arrayData
            .filter(s => s.stockCount >= minStocks)
            .sort((a, b) =>
                sectorSortBy === 'turnover'
                    ? b.totalTradedValue - a.totalTradedValue
                    : b.avgPriceChange - a.avgPriceChange
            );
    }, [orderMetrics, minStocks, sectorSortBy]);

    const visibleSectors = useMemo(() => {
        const q = sectorQuery.trim().toLowerCase();
        if (!q) return sectorData;
        return sectorData.filter(s => s.sector.toLowerCase().includes(q));
    }, [sectorData, sectorQuery]);

    // Select first sector initially or recover if filtered out
    useEffect(() => {
        if (sectorData.length > 0 && !selectedSector) {
            setSelectedSector(sectorData[0].sector);
        } else if (sectorData.length > 0 && selectedSector) {
            const exists = sectorData.find(s => s.sector === selectedSector);
            if (!exists) setSelectedSector(sectorData[0].sector);
        }
    }, [sectorData, selectedSector]);

    const activeSectorData = useMemo(() => {
        if (!selectedSector || !sectorData.length) return null;
        return sectorData.find(s => s.sector === selectedSector) || null;
    }, [selectedSector, sectorData]);

    const displayedStocks = useMemo(() => {
        if (!activeSectorData) return [];
        const q = stockQuery.trim().toLowerCase();
        const base = q
            ? activeSectorData.stocks.filter(
                s =>
                    s.symbol.toLowerCase().includes(q) ||
                    s.name.toLowerCase().includes(q) ||
                    s.industry.toLowerCase().includes(q)
            )
            : activeSectorData.stocks;

        return [...base].sort((a, b) => {
            const dir = sortOrder === 'asc' ? 1 : -1;
            if (sortBy === 'symbol') return a.symbol.localeCompare(b.symbol) * dir;
            return ((a[sortBy] ?? 0) - (b[sortBy] ?? 0)) * dir;
        });
    }, [activeSectorData, stockQuery, sortBy, sortOrder]);

    const maxSectorStockValue = useMemo(() => {
        if (!activeSectorData?.stocks?.length) return 1;
        return Math.max(...activeSectorData.stocks.map(s => s.tradedValue || 0), 1);
    }, [activeSectorData]);

    return (
        <Box sx={{ px: { xs: 1, md: 3 }, pb: 4, pt: 2, maxWidth: 1280, mx: 'auto' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2.5 }}>
                <Box>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#0f172a', letterSpacing: '-0.01em' }}>
                        Sectors trending today
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#64748b' }}>
                        Stocks inside each sector are ranked by traded value so high-turnover leaders stand out
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600 }}>
                            Sort Sectors:
                        </Typography>
                        {SECTOR_SORT_OPTIONS.map((opt) => {
                            const active = sectorSortBy === opt.value;
                            return (
                                <Chip
                                    key={opt.value}
                                    label={opt.label}
                                    size="small"
                                    onClick={() => setSectorSortBy(opt.value)}
                                    sx={{
                                        fontWeight: 600,
                                        fontSize: '0.72rem',
                                        bgcolor: active ? '#0f172a' : '#f1f5f9',
                                        color: active ? '#fff' : '#475569',
                                        '&:hover': { bgcolor: active ? '#1e293b' : '#e2e8f0' },
                                    }}
                                />
                            );
                        })}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600 }}>
                            Min Scripts:
                        </Typography>
                        {MIN_STOCK_FILTERS.map((opt) => {
                            const active = minStocks === opt.value;
                            return (
                                <Chip
                                    key={opt.value}
                                    label={opt.label}
                                    size="small"
                                    onClick={() => setMinStocks(opt.value)}
                                    sx={{
                                        fontWeight: 600,
                                        fontSize: '0.72rem',
                                        bgcolor: active ? '#0f172a' : '#f1f5f9',
                                        color: active ? '#fff' : '#475569',
                                        '&:hover': { bgcolor: active ? '#1e293b' : '#e2e8f0' },
                                    }}
                                />
                            );
                        })}
                    </Box>
                </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 2.5, height: 680, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
                {/* Left Sidebar - Sectors */}
                <Paper elevation={0} sx={{
                    width: { xs: '100%', md: 370 },
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: 3,
                    border: '1px solid #e2e8f0',
                    flexShrink: 0,
                    overflow: 'hidden',
                    bgcolor: '#fff',
                    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)'
                }}>
                    <Box sx={{ p: 1.5, borderBottom: '1px solid #e2e8f0', bgcolor: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.75rem', letterSpacing: '0.06em', color: '#475569' }}>
                                SECTORS
                            </Typography>
                            <Chip size="small" label={visibleSectors.length} sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700, bgcolor: '#e2e8f0', color: '#0f172a' }} />
                        </Box>
                        <TextField
                            size="small"
                            placeholder="Filter sectors..."
                            value={sectorQuery}
                            onChange={(e) => setSectorQuery(e.target.value)}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon sx={{ fontSize: 16, color: '#94a3b8' }} />
                                    </InputAdornment>
                                ),
                            }}
                            sx={{
                                '& .MuiInputBase-root': {
                                    bgcolor: '#fff',
                                    fontSize: '0.78rem',
                                    borderRadius: 1.5,
                                    height: 32,
                                },
                            }}
                        />
                    </Box>
                    <Box sx={{ flex: 1, overflowY: 'auto' }}>
                        {visibleSectors.length === 0 ? (
                            <Box sx={{ p: 4, textAlign: 'center' }}>
                                <Typography variant="body2" color="text.secondary" sx={{ mb: minStocks > 1 ? 1.5 : 0 }}>
                                    {sectorQuery
                                        ? 'No matching sectors found.'
                                        : minStocks > 1
                                            ? `No sectors with at least ${minStocks} active stocks yet.`
                                            : 'Waiting for live market data to compute sector moves...'}
                                </Typography>
                                {minStocks > 1 && !sectorQuery && (
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        onClick={() => setMinStocks(1)}
                                        sx={{ textTransform: 'none' }}
                                    >
                                        Show all sectors
                                    </Button>
                                )}
                            </Box>
                        ) : (
                            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                {visibleSectors.map((row) => {
                                    const { sector, avgPriceChange, totalTradedValue, advancers, decliners, stockCount } = row;
                                    const isSelected = selectedSector === sector;
                                    const isPositive = avgPriceChange >= 0;
                                    const total = advancers + decliners;
                                    const advRatio = total > 0 ? (advancers / total) * 100 : 50;

                                    return (
                                        <Box
                                            key={sector}
                                            onClick={() => setSelectedSector(sector)}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                p: '11px 14px',
                                                cursor: 'pointer',
                                                borderBottom: '1px solid #f1f5f9',
                                                bgcolor: isSelected ? 'rgba(15, 23, 42, 0.04)' : 'transparent',
                                                '&:hover': { bgcolor: isSelected ? 'rgba(15, 23, 42, 0.06)' : '#f8fafc' },
                                                transition: 'all 0.15s ease',
                                                borderLeft: isSelected ? '3px solid #0f172a' : '3px solid transparent'
                                            }}
                                        >
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: 1, minWidth: 0 }}>
                                                <Box sx={{
                                                    width: 34,
                                                    height: 34,
                                                    borderRadius: 2,
                                                    bgcolor: isSelected ? '#fff' : '#f1f5f9',
                                                    border: '1px solid',
                                                    borderColor: isSelected ? '#cbd5e1' : 'transparent',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                }}>
                                                    {getSectorIcon(sector)}
                                                </Box>
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
                                                        <Typography
                                                            noWrap
                                                            variant="body2"
                                                            sx={{ fontSize: '0.82rem', fontWeight: isSelected ? 700 : 600, color: isSelected ? '#0f172a' : '#334155' }}
                                                        >
                                                            {sector}
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 0.25, mb: 0.4 }}>
                                                        <Typography variant="caption" sx={{ color: '#64748b', fontSize: '0.68rem', fontWeight: 500 }}>
                                                            {stockCount} stocks • {fmtCrore(totalTradedValue)}
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ fontSize: '0.66rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                                                            <span style={{ color: '#059669' }}>{advancers}</span>
                                                            <span style={{ color: '#cbd5e1', margin: '0 2px' }}>/</span>
                                                            <span style={{ color: '#dc2626' }}>{decliners}</span>
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', height: 3.5, borderRadius: 2, overflow: 'hidden', bgcolor: '#f1f5f9' }}>
                                                        <Box sx={{ width: `${advRatio}%`, bgcolor: '#10b981' }} />
                                                        <Box sx={{ width: `${100 - advRatio}%`, bgcolor: '#ef4444' }} />
                                                    </Box>
                                                </Box>
                                            </Box>
                                            <Box sx={{ ml: 1.5, textAlign: 'right', flexShrink: 0 }}>
                                                <Box
                                                    sx={{
                                                        px: 1,
                                                        py: 0.35,
                                                        borderRadius: 1.5,
                                                        bgcolor: isPositive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                                                        color: isPositive ? '#059669' : '#dc2626',
                                                        fontWeight: 700,
                                                        fontSize: '0.78rem',
                                                        fontVariantNumeric: 'tabular-nums',
                                                    }}
                                                >
                                                    {fmtPct(avgPriceChange)}
                                                </Box>
                                            </Box>
                                        </Box>
                                    );
                                })}
                            </Box>
                        )}
                    </Box>
                </Paper>

                {/* Right Side - Stocks Table */}
                <Paper elevation={0} sx={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: { xs: 420, md: 0 },
                    minWidth: 0,
                    bgcolor: '#fff',
                    borderRadius: 3,
                    overflow: 'hidden',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)'
                }}>
                    <Box sx={{
                        p: 2,
                        borderBottom: '1px solid #e2e8f0',
                        bgcolor: '#f8fafc',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 1.5
                    }}>
                        {activeSectorData ? (
                            <>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Box sx={{
                                        width: 40,
                                        height: 40,
                                        borderRadius: 2,
                                        bgcolor: '#fff',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        border: '1px solid #e2e8f0'
                                    }}>
                                        {getSectorIcon(activeSectorData.sector)}
                                    </Box>
                                    <Box>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
                                            {activeSectorData.sector}
                                        </Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mt: 0.25 }}>
                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600 }}>
                                                {activeSectorData.stocks.length} Stocks
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: '#cbd5e1' }}>•</Typography>
                                            <Typography variant="caption" sx={{ color: '#0f172a', fontWeight: 700 }}>
                                                Turnover: {fmtCrore(activeSectorData.totalTradedValue)}
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: '#cbd5e1' }}>•</Typography>
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    fontWeight: 700,
                                                    color: activeSectorData.avgPriceChange >= 0 ? '#059669' : '#dc2626'
                                                }}
                                            >
                                                Avg {fmtPct(activeSectorData.avgPriceChange)}
                                            </Typography>
                                        </Box>
                                    </Box>
                                </Box>
                                <TextField
                                    size="small"
                                    placeholder="Search symbol or industry..."
                                    value={stockQuery}
                                    onChange={(e) => setStockQuery(e.target.value)}
                                    InputProps={{
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <SearchIcon sx={{ fontSize: 16, color: '#94a3b8' }} />
                                            </InputAdornment>
                                        ),
                                    }}
                                    sx={{
                                        width: { xs: '100%', sm: 220 },
                                        '& .MuiInputBase-root': {
                                            bgcolor: '#fff',
                                            fontSize: '0.78rem',
                                            borderRadius: 1.5,
                                            height: 34,
                                        },
                                    }}
                                />
                            </>
                        ) : (
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#0f172a' }}>
                                No Sector Selected
                            </Typography>
                        )}
                    </Box>

                    <TableContainer sx={{ flex: 1, overflowY: 'auto' }}>
                        <Table stickyHeader size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ bgcolor: '#f8fafc', color: '#64748b', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', width: 38 }} align="center">
                                        #
                                    </TableCell>
                                    <TableCell sx={{ bgcolor: '#f8fafc', color: '#64748b', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', width: 42 }} align="center" />
                                    <TableCell sx={{ bgcolor: '#f8fafc', color: '#64748b', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase' }}>
                                        <TableSortLabel
                                            active={sortBy === 'symbol'}
                                            direction={sortBy === 'symbol' ? sortOrder : 'asc'}
                                            onClick={() => handleRequestSort('symbol')}
                                        >
                                            Stock
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell sx={{ bgcolor: '#f8fafc', color: '#64748b', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase' }} align="right">
                                        <TableSortLabel
                                            active={sortBy === 'ltp'}
                                            direction={sortBy === 'ltp' ? sortOrder : 'desc'}
                                            onClick={() => handleRequestSort('ltp')}
                                        >
                                            LTP
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell sx={{ bgcolor: '#f8fafc', color: '#64748b', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase' }} align="right">
                                        <TableSortLabel
                                            active={sortBy === 'priceChangePct'}
                                            direction={sortBy === 'priceChangePct' ? sortOrder : 'desc'}
                                            onClick={() => handleRequestSort('priceChangePct')}
                                        >
                                            Price Move
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell sx={{ bgcolor: '#f8fafc', color: '#64748b', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase' }} align="right">
                                        <TableSortLabel
                                            active={sortBy === 'relativeVol'}
                                            direction={sortBy === 'relativeVol' ? sortOrder : 'desc'}
                                            onClick={() => handleRequestSort('relativeVol')}
                                        >
                                            R-Vol
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell sx={{ bgcolor: '#f8fafc', color: '#64748b', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', minWidth: 165 }} align="right">
                                        <TableSortLabel
                                            active={sortBy === 'tradedValue'}
                                            direction={sortBy === 'tradedValue' ? sortOrder : 'desc'}
                                            onClick={() => handleRequestSort('tradedValue')}
                                        >
                                            Traded Value
                                        </TableSortLabel>
                                    </TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {displayedStocks.map((stock, idx) => {
                                    const isPos = stock.priceChangePct >= 0;
                                    const barWidth = maxSectorStockValue > 0 ? Math.min(100, (stock.tradedValue / maxSectorStockValue) * 100) : 0;
                                    const sectorShare = activeSectorData?.totalTradedValue > 0
                                        ? ((stock.tradedValue / activeSectorData.totalTradedValue) * 100).toFixed(1)
                                        : '0.0';

                                    return (
                                        <TableRow
                                            key={stock.symbol}
                                            hover
                                            sx={{
                                                cursor: 'pointer',
                                                '& > td': { borderBottom: '1px solid #f1f5f9', py: 1.25 },
                                                '&:nth-of-type(even)': { bgcolor: 'rgba(248, 250, 252, 0.5)' },
                                                '&:hover': { bgcolor: '#f1f5f9 !important' },
                                            }}
                                            onClick={(e) => { e.stopPropagation(); handleStockClick(stock); }}
                                        >
                                            <TableCell align="center">
                                                <Typography variant="caption" sx={{ color: idx < 3 ? '#0f172a' : '#94a3b8', fontWeight: idx < 3 ? 700 : 500, fontVariantNumeric: 'tabular-nums' }}>
                                                    {idx + 1}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                                                <FlagMenu
                                                    currentFlags={flaggedStocks[stock.symbol] || []}
                                                    onFlagChange={(color) => handleFlagChange(stock.symbol, color)}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2" sx={{ fontWeight: 700, color: '#0f172a', lineHeight: 1.25 }}>
                                                    {stock.symbol}
                                                </Typography>
                                                <Typography variant="caption" noWrap sx={{ color: '#64748b', display: 'block', maxWidth: 230, fontSize: '0.7rem' }}>
                                                    {stock.industry || stock.name}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Typography variant="body2" sx={{ fontWeight: 600, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>
                                                    ₹{fmtPrice(stock.ltp)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Box
                                                    component="span"
                                                    sx={{
                                                        display: 'inline-block',
                                                        px: 1,
                                                        py: 0.3,
                                                        borderRadius: 1.25,
                                                        bgcolor: isPos ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                                                        color: isPos ? '#059669' : '#dc2626',
                                                        fontWeight: 700,
                                                        fontSize: '0.78rem',
                                                        fontVariantNumeric: 'tabular-nums',
                                                    }}
                                                >
                                                    {fmtPct(stock.priceChangePct)}
                                                </Box>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Typography
                                                    variant="body2"
                                                    sx={{
                                                        fontWeight: stock.relativeVol >= 120 ? 700 : 500,
                                                        fontSize: '0.8rem',
                                                        color: stock.relativeVol >= 120 ? '#2563eb' : '#64748b',
                                                        fontVariantNumeric: 'tabular-nums',
                                                    }}
                                                >
                                                    {stock.relativeVol > 0 ? `${stock.relativeVol.toFixed(0)}%` : '—'}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.35 }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
                                                        <Typography variant="caption" sx={{ color: '#94a3b8', fontSize: '0.67rem', fontVariantNumeric: 'tabular-nums' }}>
                                                            {sectorShare}%
                                                        </Typography>
                                                        <Typography variant="body2" sx={{ fontWeight: 700, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                                                            {fmtCrore(stock.tradedValue)}
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ width: 110, height: 4, borderRadius: 2, bgcolor: '#e2e8f0', overflow: 'hidden' }}>
                                                        <Box
                                                            sx={{
                                                                width: `${barWidth}%`,
                                                                height: '100%',
                                                                bgcolor: isPos ? '#10b981' : '#ef4444',
                                                                borderRadius: 2,
                                                            }}
                                                        />
                                                    </Box>
                                                </Box>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                                {displayedStocks.length === 0 && sectorData.length > 0 && (
                                    <TableRow>
                                        <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                                            <Typography variant="body2" color="text.secondary">
                                                {stockQuery ? 'No matching stocks in this sector.' : 'No stocks to display.'}
                                            </Typography>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Paper>
            </Box>
        </Box>
    );
}
