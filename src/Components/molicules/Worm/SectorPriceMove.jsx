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

const getSectorIcon = (sectorName, isSelected = false) => {
    const iconSx = { color: isSelected ? '#3f3f46' : '#71717a', fontSize: '1.15rem' };
    if (!sectorName) return <BusinessIcon sx={iconSx} />;
    const name = sectorName.toLowerCase();
    if (name.includes('bank') || name.includes('finance') || name.includes('nbfc')) return <AccountBalanceIcon sx={iconSx} />;
    if (name.includes('pharma') || name.includes('health') || name.includes('hospital')) return <LocalHospitalIcon sx={iconSx} />;
    if (name.includes('auto')) return <DirectionsCarIcon sx={iconSx} />;
    if (name.includes('telecom')) return <RouterIcon sx={iconSx} />;
    if (name.includes('fmcg') || name.includes('consumer')) return <ShoppingCartIcon sx={iconSx} />;
    if (name.includes('power') || name.includes('energy')) return <BoltIcon sx={iconSx} />;
    if (name.includes('realty') || name.includes('real estate')) return <DomainIcon sx={iconSx} />;
    if (name.includes('infra') || name.includes('construction') || name.includes('cement')) return <ConstructionIcon sx={iconSx} />;
    if (name.includes('media') || name.includes('entertainment')) return <TheatersIcon sx={iconSx} />;
    if (name.includes('metal')) return <HardwareIcon sx={iconSx} />;
    if (name.includes('electrical')) return <ElectricalServicesIcon sx={iconSx} />;
    if (name.includes('distributor') || name.includes('logistics')) return <LocalShippingIcon sx={iconSx} />;
    if (name.includes('waste')) return <DeleteSweepIcon sx={iconSx} />;
    if (name.includes('plastic') || name.includes('polymer') || name.includes('chemical') || name.includes('fertilizer')) return <ScienceIcon sx={iconSx} />;
    if (name.includes('capital goods') || name.includes('manufacturing')) return <PrecisionManufacturingIcon sx={iconSx} />;
    return <BusinessIcon sx={iconSx} />;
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

    const renderFilterChip = (opt, currentVal, onSelect) => {
        const active = currentVal === opt.value;
        return (
            <Chip
                key={opt.value}
                label={opt.label}
                size="small"
                onClick={() => onSelect(opt.value)}
                sx={{
                    fontWeight: 600,
                    fontSize: '0.72rem',
                    bgcolor: active ? '#f4f4f5' : '#fff',
                    color: active ? '#18181b' : '#71717a',
                    border: '1px solid',
                    borderColor: active ? '#52525b' : '#e4e4e7',
                    '&:hover': {
                        bgcolor: '#f4f4f5',
                        borderColor: '#71717a',
                    },
                }}
            />
        );
    };

    return (
        <Box sx={{ px: { xs: 1, md: 3 }, pb: 4, pt: 2, maxWidth: 1280, mx: 'auto' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2.5 }}>
                <Box>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#27272a', letterSpacing: '-0.02em' }}>
                        Sectors trending today
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#71717a' }}>
                        Stocks inside each sector are ranked by traded value
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Typography variant="caption" sx={{ color: '#71717a', fontWeight: 600 }}>
                            Sort Sectors:
                        </Typography>
                        {SECTOR_SORT_OPTIONS.map((opt) => renderFilterChip(opt, sectorSortBy, setSectorSortBy))}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Typography variant="caption" sx={{ color: '#71717a', fontWeight: 600 }}>
                            Min Scripts:
                        </Typography>
                        {MIN_STOCK_FILTERS.map((opt) => renderFilterChip(opt, minStocks, setMinStocks))}
                    </Box>
                </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 2.5, height: 680, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
                {/* Left Sidebar - Sectors */}
                <Paper elevation={0} sx={{
                    width: { xs: '100%', md: 370 },
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: 2.5,
                    border: '1px solid #e4e4e7',
                    flexShrink: 0,
                    overflow: 'hidden',
                    bgcolor: '#fff',
                }}>
                    <Box sx={{ p: 1.5, borderBottom: '1px solid #e4e4e7', bgcolor: '#fafafa', display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.72rem', letterSpacing: '0.08em', color: '#52525b' }}>
                                SECTORS
                            </Typography>
                            <Chip
                                size="small"
                                label={visibleSectors.length}
                                sx={{ height: 20, fontSize: '0.7rem', fontWeight: 600, bgcolor: '#f4f4f5', color: '#3f3f46', border: '1px solid #e4e4e7' }}
                            />
                        </Box>
                        <TextField
                            size="small"
                            placeholder="Filter sectors..."
                            value={sectorQuery}
                            onChange={(e) => setSectorQuery(e.target.value)}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon sx={{ fontSize: 16, color: '#a1a1aa' }} />
                                    </InputAdornment>
                                ),
                            }}
                            sx={{
                                '& .MuiOutlinedInput-root': {
                                    bgcolor: '#fff',
                                    fontSize: '0.78rem',
                                    borderRadius: 1.5,
                                    height: 32,
                                    '& fieldset': { borderColor: '#e4e4e7' },
                                    '&:hover fieldset': { borderColor: '#a1a1aa' },
                                    '&.Mui-focused fieldset': { borderColor: '#52525b', borderWidth: 1 },
                                },
                            }}
                        />
                    </Box>
                    <Box sx={{ flex: 1, overflowY: 'auto' }}>
                        {visibleSectors.length === 0 ? (
                            <Box sx={{ p: 4, textAlign: 'center' }}>
                                <Typography variant="body2" sx={{ color: '#71717a', mb: minStocks > 1 ? 1.5 : 0 }}>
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
                                        sx={{
                                            textTransform: 'none',
                                            borderColor: '#52525b',
                                            color: '#27272a',
                                            '&:hover': { bgcolor: '#f4f4f5', borderColor: '#27272a' },
                                        }}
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
                                                borderBottom: '1px solid #f4f4f5',
                                                bgcolor: isSelected ? '#f4f4f5' : '#fff',
                                                '&:hover': { bgcolor: '#fafafa' },
                                                transition: 'background-color 0.15s ease',
                                                borderLeft: isSelected ? '3px solid #3f3f46' : '3px solid transparent'
                                            }}
                                        >
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: 1, minWidth: 0 }}>
                                                <Box sx={{
                                                    width: 34,
                                                    height: 34,
                                                    borderRadius: 1.5,
                                                    bgcolor: isSelected ? '#fff' : '#fafafa',
                                                    border: '1px solid',
                                                    borderColor: isSelected ? '#a1a1aa' : '#e4e4e7',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                }}>
                                                    {getSectorIcon(sector, isSelected)}
                                                </Box>
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Typography
                                                        noWrap
                                                        variant="body2"
                                                        sx={{ fontSize: '0.82rem', fontWeight: isSelected ? 700 : 600, color: '#27272a' }}
                                                    >
                                                        {sector}
                                                    </Typography>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 0.25, mb: 0.4 }}>
                                                        <Typography variant="caption" sx={{ color: '#71717a', fontSize: '0.68rem', fontWeight: 500 }}>
                                                            {stockCount} stocks • {fmtCrore(totalTradedValue)}
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ fontSize: '0.66rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                                                            <span style={{ color: '#27272a' }}>{advancers}</span>
                                                            <span style={{ color: '#d4d4d8', margin: '0 2px' }}>/</span>
                                                            <span style={{ color: '#a1a1aa' }}>{decliners}</span>
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', height: 3, borderRadius: 2, overflow: 'hidden', bgcolor: '#e4e4e7' }}>
                                                        <Box sx={{ width: `${advRatio}%`, bgcolor: '#52525b' }} />
                                                        <Box sx={{ width: `${100 - advRatio}%`, bgcolor: '#e4e4e7' }} />
                                                    </Box>
                                                </Box>
                                            </Box>
                                            <Box sx={{ ml: 1.5, textAlign: 'right', flexShrink: 0 }}>
                                                <Box
                                                    sx={{
                                                        px: 1,
                                                        py: 0.25,
                                                        borderRadius: 1,
                                                        bgcolor: isPositive ? '#f4f4f5' : '#fff',
                                                        color: isPositive ? '#18181b' : '#71717a',
                                                        border: '1px solid',
                                                        borderColor: isPositive ? '#d4d4d8' : '#e4e4e7',
                                                        fontWeight: isPositive ? 700 : 500,
                                                        fontSize: '0.75rem',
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
                    borderRadius: 2.5,
                    overflow: 'hidden',
                    border: '1px solid #e4e4e7',
                }}>
                    <Box sx={{
                        p: 2,
                        borderBottom: '1px solid #e4e4e7',
                        bgcolor: '#fafafa',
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
                                        border: '1px solid #d4d4d8'
                                    }}>
                                        {getSectorIcon(activeSectorData.sector, true)}
                                    </Box>
                                    <Box>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#18181b', lineHeight: 1.2 }}>
                                            {activeSectorData.sector}
                                        </Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mt: 0.25 }}>
                                            <Typography variant="caption" sx={{ color: '#71717a', fontWeight: 600 }}>
                                                {activeSectorData.stocks.length} Stocks
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: '#d4d4d8' }}>•</Typography>
                                            <Typography variant="caption" sx={{ color: '#27272a', fontWeight: 600 }}>
                                                Turnover: {fmtCrore(activeSectorData.totalTradedValue)}
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: '#d4d4d8' }}>•</Typography>
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    fontWeight: 600,
                                                    color: activeSectorData.avgPriceChange >= 0 ? '#27272a' : '#71717a'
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
                                                <SearchIcon sx={{ fontSize: 16, color: '#a1a1aa' }} />
                                            </InputAdornment>
                                        ),
                                    }}
                                    sx={{
                                        width: { xs: '100%', sm: 220 },
                                        '& .MuiOutlinedInput-root': {
                                            bgcolor: '#fff',
                                            fontSize: '0.78rem',
                                            borderRadius: 1.5,
                                            height: 34,
                                            '& fieldset': { borderColor: '#e4e4e7' },
                                            '&:hover fieldset': { borderColor: '#a1a1aa' },
                                            '&.Mui-focused fieldset': { borderColor: '#52525b', borderWidth: 1 },
                                        },
                                    }}
                                />
                            </>
                        ) : (
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#27272a' }}>
                                No Sector Selected
                            </Typography>
                        )}
                    </Box>

                    <TableContainer sx={{ flex: 1, overflowY: 'auto' }}>
                        <Table stickyHeader size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ bgcolor: '#fafafa', color: '#71717a', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', width: 38, borderBottom: '1px solid #e4e4e7' }} align="center">
                                        #
                                    </TableCell>
                                    <TableCell sx={{ bgcolor: '#fafafa', color: '#71717a', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', width: 42, borderBottom: '1px solid #e4e4e7' }} align="center" />
                                    <TableCell sx={{ bgcolor: '#fafafa', color: '#71717a', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', borderBottom: '1px solid #e4e4e7' }}>
                                        <TableSortLabel
                                            active={sortBy === 'symbol'}
                                            direction={sortBy === 'symbol' ? sortOrder : 'asc'}
                                            onClick={() => handleRequestSort('symbol')}
                                            sx={{ '&.Mui-active': { color: '#18181b' } }}
                                        >
                                            Stock
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell sx={{ bgcolor: '#fafafa', color: '#71717a', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', borderBottom: '1px solid #e4e4e7' }} align="right">
                                        <TableSortLabel
                                            active={sortBy === 'ltp'}
                                            direction={sortBy === 'ltp' ? sortOrder : 'desc'}
                                            onClick={() => handleRequestSort('ltp')}
                                            sx={{ '&.Mui-active': { color: '#18181b' } }}
                                        >
                                            LTP
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell sx={{ bgcolor: '#fafafa', color: '#71717a', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', borderBottom: '1px solid #e4e4e7' }} align="right">
                                        <TableSortLabel
                                            active={sortBy === 'priceChangePct'}
                                            direction={sortBy === 'priceChangePct' ? sortOrder : 'desc'}
                                            onClick={() => handleRequestSort('priceChangePct')}
                                            sx={{ '&.Mui-active': { color: '#18181b' } }}
                                        >
                                            Price Move
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell sx={{ bgcolor: '#fafafa', color: '#71717a', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', borderBottom: '1px solid #e4e4e7' }} align="right">
                                        <TableSortLabel
                                            active={sortBy === 'relativeVol'}
                                            direction={sortBy === 'relativeVol' ? sortOrder : 'desc'}
                                            onClick={() => handleRequestSort('relativeVol')}
                                            sx={{ '&.Mui-active': { color: '#18181b' } }}
                                        >
                                            R-Vol
                                        </TableSortLabel>
                                    </TableCell>
                                    <TableCell sx={{ bgcolor: '#fafafa', color: '#71717a', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', minWidth: 165, borderBottom: '1px solid #e4e4e7' }} align="right">
                                        <TableSortLabel
                                            active={sortBy === 'tradedValue'}
                                            direction={sortBy === 'tradedValue' ? sortOrder : 'desc'}
                                            onClick={() => handleRequestSort('tradedValue')}
                                            sx={{ '&.Mui-active': { color: '#18181b' } }}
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
                                                '& > td': { borderBottom: '1px solid #f4f4f5', py: 1.25 },
                                                '&:nth-of-type(even)': { bgcolor: '#fcfcfc' },
                                                '&:hover': { bgcolor: '#f4f4f5 !important' },
                                            }}
                                            onClick={(e) => { e.stopPropagation(); handleStockClick(stock); }}
                                        >
                                            <TableCell align="center">
                                                <Typography variant="caption" sx={{ color: idx < 3 ? '#27272a' : '#a1a1aa', fontWeight: idx < 3 ? 700 : 500, fontVariantNumeric: 'tabular-nums' }}>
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
                                                <Typography variant="body2" sx={{ fontWeight: 600, color: '#18181b', lineHeight: 1.25 }}>
                                                    {stock.symbol}
                                                </Typography>
                                                <Typography variant="caption" noWrap sx={{ color: '#71717a', display: 'block', maxWidth: 230, fontSize: '0.7rem' }}>
                                                    {stock.industry || stock.name}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Typography variant="body2" sx={{ fontWeight: 500, color: '#27272a', fontVariantNumeric: 'tabular-nums' }}>
                                                    ₹{fmtPrice(stock.ltp)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Box
                                                    component="span"
                                                    sx={{
                                                        display: 'inline-block',
                                                        px: 1,
                                                        py: 0.25,
                                                        borderRadius: 1,
                                                        bgcolor: isPos ? '#f4f4f5' : '#fff',
                                                        color: isPos ? '#18181b' : '#71717a',
                                                        border: '1px solid',
                                                        borderColor: isPos ? '#d4d4d8' : '#e4e4e7',
                                                        fontWeight: isPos ? 700 : 500,
                                                        fontSize: '0.76rem',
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
                                                        color: stock.relativeVol >= 120 ? '#27272a' : '#71717a',
                                                        fontVariantNumeric: 'tabular-nums',
                                                    }}
                                                >
                                                    {stock.relativeVol > 0 ? `${stock.relativeVol.toFixed(0)}%` : '—'}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.35 }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
                                                        <Typography variant="caption" sx={{ color: '#a1a1aa', fontSize: '0.67rem', fontVariantNumeric: 'tabular-nums' }}>
                                                            {sectorShare}%
                                                        </Typography>
                                                        <Typography variant="body2" sx={{ fontWeight: 600, color: '#27272a', fontVariantNumeric: 'tabular-nums' }}>
                                                            {fmtCrore(stock.tradedValue)}
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ width: 110, height: 3.5, borderRadius: 2, bgcolor: '#e4e4e7', overflow: 'hidden' }}>
                                                        <Box
                                                            sx={{
                                                                width: `${barWidth}%`,
                                                                height: '100%',
                                                                bgcolor: isPos ? '#52525b' : '#a1a1aa',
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
                                            <Typography variant="body2" sx={{ color: '#71717a' }}>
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
