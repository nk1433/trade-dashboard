import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
    Box,
    Typography,
    Paper,
    Chip,
    IconButton,
    Tooltip,
    TextField,
    InputAdornment,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    CircularProgress,
    Button,
    Collapse,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import {
    ResponsiveContainer,
    LineChart,
    Line,
    XAxis,
    YAxis,
    Tooltip as RechartsTooltip,
    ReferenceLine,
    CartesianGrid,
} from 'recharts';
import { BACKEND_URL } from '../../../utils/config';
import universe from '../../../index/universe.json';
import FlagMenu from '../../Watchlist/FlagMenu';

const SERIES_COLORS = [
    '#2563eb', // blue
    '#059669', // emerald
    '#db2777', // pink
    '#d97706', // amber
    '#7c3aed', // violet
    '#0891b2', // cyan
    '#dc2626', // red
    '#4f46e5', // indigo
    '#65a30d', // lime
    '#475569', // slate
];

const BENCHMARKS = [
    { id: 'NIFTY_50', label: 'Nifty 50' },
    { id: 'MIDCAP_SELECT', label: 'Midcap Select' },
    { id: 'MIDSMALL_400', label: 'MidSmall 400' },
    { id: 'SMALLCAP_250', label: 'Smallcap 250' },
    { id: 'NIFTY_500', label: 'Nifty 500' },
];

const TIMEFRAMES = ['1W', '1M', '3M', '6M'];

const fmtPct = (v) => `${v > 0 ? '+' : ''}${Number(v || 0).toFixed(2)}%`;

const SegmentedPill = ({ active, label, onClick }) => (
    <Box
        onClick={onClick}
        sx={{
            px: 1.4,
            py: 0.45,
            borderRadius: 1,
            cursor: 'pointer',
            fontSize: '0.75rem',
            fontWeight: active ? 700 : 500,
            bgcolor: active ? '#18181b' : '#fff',
            color: active ? '#fff' : '#52525b',
            border: '1px solid',
            borderColor: active ? '#18181b' : '#e4e4e7',
            userSelect: 'none',
            transition: 'all 0.15s',
            '&:hover': {
                borderColor: '#18181b',
                color: active ? '#fff' : '#18181b',
            },
        }}
    >
        {label}
    </Box>
);

const CustomChartTooltip = ({ active, payload, label, viewMode, visibleGroups, colorMap }) => {
    if (!active || !payload || payload.length === 0) return null;

    const entries = payload
        .map((p) => {
            const grp = visibleGroups.find((g) => g.name === p.dataKey);
            return {
                name: p.dataKey,
                value: p.value,
                color: colorMap[p.dataKey] || '#18181b',
                grp,
            };
        })
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    return (
        <Paper
            elevation={3}
            sx={{
                p: 1.5,
                bgcolor: 'rgba(255,255,255,0.97)',
                border: '1px solid #e4e4e7',
                borderRadius: 1.5,
                minWidth: 230,
            }}
        >
            <Typography variant="caption" sx={{ fontWeight: 700, color: '#18181b', display: 'block', mb: 0.75, fontFamily: 'Roboto Mono, monospace' }}>
                {label}
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.45 }}>
                {entries.map((e) => (
                    <Box key={e.name} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: e.color, flexShrink: 0 }} />
                            <Typography variant="caption" noWrap sx={{ color: '#27272a', fontWeight: 600, maxWidth: 165 }}>
                                {e.name}
                            </Typography>
                        </Box>
                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#18181b', fontFamily: 'Roboto Mono, monospace' }}>
                            {viewMode === 'rank' ? `R${e.value}` : Number(e.value).toFixed(1)}
                        </Typography>
                    </Box>
                ))}
            </Box>
        </Paper>
    );
};

export default function SectorLeadersRace() {
    const [groupBy, setGroupBy] = useState('sector'); // 'sector' | 'industry'
    const [viewMode, setViewMode] = useState('vsIndex'); // 'vsIndex' | 'rank'
    const [benchmark, setBenchmark] = useState('MIDSMALL_400');
    const [timeframe, setTimeframe] = useState('1M');
    const [sliceIndex, setSliceIndex] = useState(0); // 0: 1-10, 1: 11-20, 2: 21-30
    const [sortByMode, setSortByMode] = useState('rs'); // 'rs' | 'rsSlope' | 'intraday'
    const [searchQuery, setSearchQuery] = useState('');
    const [hiddenGroups, setHiddenGroups] = useState(new Set());
    const [focusedGroup, setFocusedGroup] = useState(null);
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [isFullscreen, setIsFullscreen] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [payload, setPayload] = useState(null);
    const [flaggedStocks, setFlaggedStocks] = useState({});

    useEffect(() => {
        try {
            const stored = localStorage.getItem('flaggedStocks');
            if (stored) setFlaggedStocks(JSON.parse(stored));
        } catch {
            // noop
        }
        const handleFlagsUpdated = (e) => setFlaggedStocks(e.detail || {});
        window.addEventListener('FLAGS_UPDATED_EVENT', handleFlagsUpdated);
        return () => window.removeEventListener('FLAGS_UPDATED_EVENT', handleFlagsUpdated);
    }, []);

    const handleFlagChange = (symbol, color) => {
        setFlaggedStocks((prev) => {
            const next = { ...prev };
            if (color === null || prev[symbol] === color) delete next[symbol];
            else next[symbol] = color;
            localStorage.setItem('flaggedStocks', JSON.stringify(next));
            return next;
        });
        window.dispatchEvent(new CustomEvent('TOGGLE_FLAG_EVENT', { detail: { symbol, color } }));
    };

    const handleStockClick = (stock) => {
        const found = universe.find((s) => s.tradingsymbol === stock.symbol);
        if (found) {
            window.dispatchEvent(
                new CustomEvent('SEARCH_SYMBOL_CHANGE', {
                    detail: { symbol: stock.symbol, instrumentKey: found.instrument_key },
                })
            );
        }
    };

    const fetchLeaders = useCallback(
        async (forceRefresh = false) => {
            setLoading(true);
            setError(null);
            try {
                const env = import.meta.env.VITE_ENV;
                const baseUrl = env === 'DEV' ? 'http://localhost:3015' : (import.meta.env.VITE_PROD_HOST || BACKEND_URL);
                const token = localStorage.getItem('token');
                const url = `${baseUrl}/api/sector-leaders?groupBy=${groupBy}&benchmark=${benchmark}&timeframe=${timeframe}`;
                if (forceRefresh) {
                    const syncRes = await fetch(`${baseUrl}/api/sector-leaders/sync`, {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${token}`,
                            Accept: 'application/json',
                        },
                    });
                    if (!syncRes.ok) {
                        throw new Error(`Sync failed (${syncRes.status})`);
                    }
                }
                const res = await fetch(url, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        Accept: 'application/json',
                    },
                });
                const json = await res.json();
                if (!res.ok || json.status !== 'success') {
                    throw new Error(json.error || 'Failed to load sector leaders');
                }
                setPayload(json.data);
            } catch (err) {
                setError(err.message || 'Failed to fetch sector leaders');
            } finally {
                setLoading(false);
            }
        },
        [groupBy, benchmark, timeframe]
    );

    useEffect(() => {
        setHiddenGroups(new Set());
        setSliceIndex(0);
        setSelectedGroup(null);
        setFocusedGroup(null);
        fetchLeaders(false);
    }, [fetchLeaders]);

    // If initial cache is building in background on first run, auto-check once after 5s
    useEffect(() => {
        if (!payload?.building || (payload?.dates?.length || 0) > 0) return;
        const timer = setTimeout(() => fetchLeaders(false), 5000);
        return () => clearTimeout(timer);
    }, [payload?.building, payload?.dates?.length, fetchLeaders]);

    const sortedGroups = useMemo(() => {
        const list = payload?.groups ? [...payload.groups] : [];
        if (sortByMode === 'rsSlope') {
            list.sort((a, b) => (b.rsChange5d ?? 0) - (a.rsChange5d ?? 0));
        } else if (sortByMode === 'intraday') {
            list.sort((a, b) => (b.intradayPct ?? 0) - (a.intradayPct ?? 0));
        } else if (viewMode === 'rank') {
            list.sort((a, b) => (b.currentRank ?? 0) - (a.currentRank ?? 0) || (b.currentRs ?? 0) - (a.currentRs ?? 0));
        } else {
            list.sort((a, b) => (b.currentRs ?? 0) - (a.currentRs ?? 0));
        }

        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            return list.filter((g) => g.name.toLowerCase().includes(q));
        }
        return list;
    }, [payload, sortByMode, viewMode, searchQuery]);

    const sliceRanges = useMemo(() => {
        const count = sortedGroups.length;
        const ranges = [];
        for (let start = 0; start < Math.min(count, 40); start += 10) {
            const end = Math.min(start + 10, count);
            ranges.push({ idx: start / 10, label: `${start + 1}–${end}`, start, end });
        }
        return ranges;
    }, [sortedGroups.length]);

    const activeSliceGroups = useMemo(() => {
        const start = sliceIndex * 10;
        return sortedGroups.slice(start, start + 10);
    }, [sortedGroups, sliceIndex]);

    const colorMap = useMemo(() => {
        const map = {};
        activeSliceGroups.forEach((g, idx) => {
            map[g.name] = SERIES_COLORS[idx % SERIES_COLORS.length];
        });
        return map;
    }, [activeSliceGroups]);

    const visibleGroups = useMemo(
        () => activeSliceGroups.filter((g) => !hiddenGroups.has(g.name)),
        [activeSliceGroups, hiddenGroups]
    );

    const chartData = useMemo(() => {
        const dates = payload?.dates || [];
        return dates.map((d, idx) => {
            const row = {
                date: d,
                shortDate: d.slice(5), // MM-DD
            };
            for (const g of activeSliceGroups) {
                row[g.name] = viewMode === 'rank' ? g.rankSeries?.[idx] : g.rsSeries?.[idx];
            }
            return row;
        });
    }, [payload, activeSliceGroups, viewMode]);

    const defaultLeader = visibleGroups[0]?.name || null;
    const highlightedName = focusedGroup || selectedGroup?.name || defaultLeader;
    const benchLabel = BENCHMARKS.find((b) => b.id === benchmark)?.label || 'Benchmark';

    const toggleVisibility = (groupName, e) => {
        e.stopPropagation();
        setHiddenGroups((prev) => {
            const next = new Set(prev);
            if (next.has(groupName)) next.delete(groupName);
            else next.add(groupName);
            return next;
        });
    };

    return (
        <Paper
            elevation={0}
            sx={{
                p: { xs: 1.5, sm: 2.5 },
                borderRadius: 2,
                border: '1px solid #e4e4e7',
                bgcolor: '#fff',
                ...(isFullscreen
                    ? {
                          position: 'fixed',
                          inset: 16,
                          zIndex: 1300,
                          overflowY: 'auto',
                          boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
                      }
                    : {}),
            }}
        >
            {/* Top Toolbar */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mb: 1.5 }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.25 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#09090b', letterSpacing: -0.2 }}>
                        Top {groupBy === 'sector' ? 'Sectors' : 'Industries'}: Leaders Race
                    </Typography>

                    {/* Group toggle */}
                    <Box sx={{ display: 'flex', gap: 0.5, bgcolor: '#f4f4f5', p: 0.35, borderRadius: 1.25 }}>
                        <SegmentedPill active={groupBy === 'sector'} label="Sectors" onClick={() => setGroupBy('sector')} />
                        <SegmentedPill active={groupBy === 'industry'} label="Industries" onClick={() => setGroupBy('industry')} />
                    </Box>

                    {/* Mode toggle */}
                    <Box sx={{ display: 'flex', gap: 0.5, bgcolor: '#f4f4f5', p: 0.35, borderRadius: 1.25 }}>
                        <SegmentedPill active={viewMode === 'rank'} label="Rank 0–100" onClick={() => setViewMode('rank')} />
                        <SegmentedPill active={viewMode === 'vsIndex'} label="vs Index" onClick={() => setViewMode('vsIndex')} />
                    </Box>

                    {/* Benchmark selector */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                        <Typography variant="caption" sx={{ color: '#71717a', fontWeight: 600, mx: 0.5 }}>
                            vs
                        </Typography>
                        {BENCHMARKS.map((b) => (
                            <SegmentedPill
                                key={b.id}
                                active={benchmark === b.id}
                                label={b.label}
                                onClick={() => setBenchmark(b.id)}
                            />
                        ))}
                    </Box>
                </Box>

                {/* Timeframe & Actions */}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ display: 'flex', gap: 0.5, bgcolor: '#f4f4f5', p: 0.35, borderRadius: 1.25 }}>
                        {TIMEFRAMES.map((tf) => (
                            <SegmentedPill key={tf} active={timeframe === tf} label={tf} onClick={() => setTimeframe(tf)} />
                        ))}
                    </Box>

                    <Tooltip title="Refresh daily history & live prices">
                        <span>
                            <IconButton size="small" onClick={() => fetchLeaders(true)} disabled={loading} sx={{ border: '1px solid #e4e4e7' }}>
                                <RefreshIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip>

                    <Tooltip title={isFullscreen ? 'Exit full screen' : 'Full screen'}>
                        <IconButton size="small" onClick={() => setIsFullscreen((v) => !v)} sx={{ border: '1px solid #e4e4e7' }}>
                            {isFullscreen ? <FullscreenExitIcon fontSize="small" /> : <FullscreenIcon fontSize="small" />}
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>

            {/* Second Row: Slice + Sort + Search + Helper Legend */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mb: 1.5 }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                        {sliceRanges.map((r) => (
                            <SegmentedPill key={r.idx} active={sliceIndex === r.idx} label={r.label} onClick={() => setSliceIndex(r.idx)} />
                        ))}
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, ml: 1 }}>
                        <Typography variant="caption" sx={{ color: '#71717a', fontWeight: 600 }}>
                            Sort:
                        </Typography>
                        <SegmentedPill active={sortByMode === 'rs'} label="RS Score" onClick={() => setSortByMode('rs')} />
                        <SegmentedPill active={sortByMode === 'rsSlope'} label="5D Improving" onClick={() => setSortByMode('rsSlope')} />
                        <SegmentedPill active={sortByMode === 'intraday'} label="Intraday %" onClick={() => setSortByMode('intraday')} />
                    </Box>
                </Box>

                <TextField
                    size="small"
                    placeholder={`Filter ${groupBy === 'sector' ? 'sectors' : 'industries'}...`}
                    value={searchQuery}
                    onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setSliceIndex(0);
                    }}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <SearchIcon sx={{ fontSize: 16, color: '#a1a1aa' }} />
                            </InputAdornment>
                        ),
                    }}
                    sx={{
                        width: 220,
                        '& .MuiInputBase-root': { height: 30, fontSize: '0.78rem', bgcolor: '#fafafa' },
                    }}
                />
            </Box>

            <Typography variant="caption" sx={{ display: 'block', color: '#71717a', mb: 2, lineHeight: 1.5 }}>
                {viewMode === 'vsIndex'
                    ? `RS line = group ÷ ${benchLabel}, 100 at window start (>100 = beating ${benchLabel}, rising = gaining relative strength).`
                    : `Rank 0–100: 100 = strongest 5-day RS vs ${benchLabel} among all ${groupBy === 'sector' ? 'sectors' : 'industries'}, 0 = weakest.`}{' '}
                Hover to compare a day · Click a name to inspect constituent stocks · 👁 hides a line · Bar = stocks beating {benchLabel} · ⚠ = single-stock driven.
            </Typography>

            {/* Chart Area */}
            {payload?.building && (payload?.dates?.length || 0) === 0 ? (
                <Box sx={{ height: 320, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.5 }}>
                    <CircularProgress size={26} sx={{ color: '#18181b' }} />
                    <Typography variant="body2" sx={{ fontWeight: 600, color: '#18181b' }}>
                        Syncing static daily sector history in background (one-time per day, like MM)...
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        Subsequent loads are instant. Auto-checking in 5s.
                    </Typography>
                </Box>
            ) : loading && !payload ? (
                <Box sx={{ height: 360, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.5 }}>
                    <CircularProgress size={28} sx={{ color: '#18181b' }} />
                    <Typography variant="caption" color="text.secondary">
                        Building {timeframe} relative strength curves across universe stocks...
                    </Typography>
                </Box>
            ) : error ? (
                <Box sx={{ height: 260, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.5 }}>
                    <Typography variant="body2" color="error">
                        {error}
                    </Typography>
                    <Button size="small" variant="outlined" onClick={() => fetchLeaders(false)}>
                        Retry
                    </Button>
                </Box>
            ) : (
                <>
                    <Box sx={{ width: '100%', height: isFullscreen ? 460 : 370, position: 'relative' }}>
                        {loading && (
                            <Box sx={{ position: 'absolute', top: 8, left: 12, zIndex: 2, display: 'flex', alignItems: 'center', gap: 1, bgcolor: 'rgba(255,255,255,0.9)', px: 1, py: 0.4, borderRadius: 1 }}>
                                <CircularProgress size={14} sx={{ color: '#18181b' }} />
                                <Typography variant="caption" color="text.secondary">Updating...</Typography>
                            </Box>
                        )}
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 8 }}>
                                <CartesianGrid stroke="#f4f4f5" vertical={false} />
                                <XAxis
                                    dataKey="shortDate"
                                    tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'Roboto Mono, monospace' }}
                                    axisLine={{ stroke: '#e4e4e7' }}
                                    tickLine={false}
                                    minTickGap={22}
                                />
                                <YAxis
                                    orientation="right"
                                    domain={viewMode === 'rank' ? [0, 100] : ['auto', 'auto']}
                                    tick={{ fontSize: 11, fill: '#52525b', fontFamily: 'Roboto Mono, monospace' }}
                                    axisLine={false}
                                    tickLine={false}
                                    width={48}
                                />
                                <RechartsTooltip
                                    content={
                                        <CustomChartTooltip
                                            viewMode={viewMode}
                                            visibleGroups={visibleGroups}
                                            colorMap={colorMap}
                                        />
                                    }
                                />
                                <ReferenceLine
                                    y={viewMode === 'rank' ? 50 : 100}
                                    stroke="#71717a"
                                    strokeDasharray="4 4"
                                    label={{
                                        value: viewMode === 'rank' ? 'Mid (50)' : `${benchLabel} 100`,
                                        position: 'insideBottomRight',
                                        fill: '#52525b',
                                        fontSize: 11,
                                        fontWeight: 700,
                                    }}
                                />
                                {visibleGroups.map((g) => {
                                    const isHighlighted = g.name === highlightedName;
                                    const color = colorMap[g.name] || '#2563eb';
                                    return (
                                        <Line
                                            key={g.name}
                                            type="monotone"
                                            dataKey={g.name}
                                            stroke={color}
                                            dot={false}
                                            activeDot={{ r: 4, strokeWidth: 0 }}
                                            strokeWidth={isHighlighted ? 3 : 1.5}
                                            strokeOpacity={highlightedName && !isHighlighted ? 0.25 : 0.95}
                                            isAnimationActive={false}
                                        />
                                    );
                                })}
                            </LineChart>
                        </ResponsiveContainer>
                    </Box>

                    {/* Interactive Bottom Legend (1-10 slice) */}
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mt: 1.5, pt: 1.5, borderTop: '1px solid #f4f4f5' }}>
                        {activeSliceGroups.map((g) => {
                            const color = colorMap[g.name] || '#2563eb';
                            const isHidden = hiddenGroups.has(g.name);
                            const isSelected = selectedGroup?.name === g.name;
                            const beatPct = g.totalCount > 0 ? (g.beatingCount / g.totalCount) * 100 : 0;

                            return (
                                <Box
                                    key={g.name}
                                    onMouseEnter={() => setFocusedGroup(g.name)}
                                    onMouseLeave={() => setFocusedGroup(null)}
                                    onClick={() => setSelectedGroup(isSelected ? null : g)}
                                    sx={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 0.75,
                                        px: 1,
                                        py: 0.5,
                                        borderRadius: 1,
                                        cursor: 'pointer',
                                        opacity: isHidden ? 0.4 : 1,
                                        bgcolor: isSelected ? '#f4f4f5' : 'transparent',
                                        border: '1px solid',
                                        borderColor: isSelected ? '#18181b' : '#f4f4f5',
                                        '&:hover': { bgcolor: '#fafafa', borderColor: '#d4d4d8' },
                                    }}
                                >
                                    <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            fontWeight: 700,
                                            color: '#18181b',
                                            textDecoration: isSelected ? 'underline' : 'none',
                                        }}
                                    >
                                        {g.name}
                                    </Typography>
                                    <Typography variant="caption" sx={{ fontWeight: 800, color: '#09090b', fontFamily: 'Roboto Mono, monospace' }}>
                                        {viewMode === 'rank' ? `R${g.currentRank}` : Math.round(g.currentRs)}
                                    </Typography>
                                    <IconButton size="small" onClick={(e) => toggleVisibility(g.name, e)} sx={{ p: 0.2, color: '#71717a' }}>
                                        {isHidden ? <VisibilityOffIcon sx={{ fontSize: 13 }} /> : <VisibilityIcon sx={{ fontSize: 13 }} />}
                                    </IconButton>
                                    {/* Mini breadth bar */}
                                    <Box sx={{ width: 22, height: 4, borderRadius: 2, bgcolor: '#fecaca', overflow: 'hidden', display: 'flex' }}>
                                        <Box sx={{ width: `${beatPct}%`, bgcolor: '#16a34a' }} />
                                    </Box>
                                    <Typography variant="caption" sx={{ fontSize: '0.68rem', color: '#52525b', fontFamily: 'Roboto Mono, monospace' }}>
                                        {g.beatingCount}/{g.totalCount}
                                    </Typography>
                                    {g.drivenBy && (
                                        <Tooltip title={`Single-stock concentration: driven heavily by ${g.drivenBy}`}>
                                            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.3, color: '#d97706' }}>
                                                <WarningAmberIcon sx={{ fontSize: 13 }} />
                                                <Typography variant="caption" sx={{ fontSize: '0.67rem', fontWeight: 600 }}>
                                                    driven by {g.drivenBy}
                                                </Typography>
                                            </Box>
                                        </Tooltip>
                                    )}
                                </Box>
                            );
                        })}
                    </Box>

                    {/* Selected Group Constituent Drill-down */}
                    <Collapse in={Boolean(selectedGroup)} unmountOnExit>
                        {selectedGroup && (
                            <Box sx={{ mt: 2.5, p: 2, borderRadius: 1.5, border: '1px solid #e4e4e7', bgcolor: '#fafafa' }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#09090b' }}>
                                            {selectedGroup.name} — Constituents ({selectedGroup.stocks.length})
                                        </Typography>
                                        <Chip
                                            size="small"
                                            label={`RS: ${selectedGroup.currentRs.toFixed(1)} (${selectedGroup.rsChange5d >= 0 ? '+' : ''}${selectedGroup.rsChange5d.toFixed(1)} 5D)`}
                                            sx={{ fontWeight: 700, bgcolor: '#fff', border: '1px solid #d4d4d8', height: 22, fontSize: '0.7rem' }}
                                        />
                                        <Chip
                                            size="small"
                                            label={`${timeframe} Avg: ${fmtPct(selectedGroup.periodReturnPct)}`}
                                            sx={{ fontWeight: 700, bgcolor: '#fff', border: '1px solid #d4d4d8', height: 22, fontSize: '0.7rem' }}
                                        />
                                    </Box>
                                    <Button size="small" onClick={() => setSelectedGroup(null)} sx={{ textTransform: 'none', color: '#52525b' }}>
                                        Close
                                    </Button>
                                </Box>
                                <TableContainer sx={{ maxHeight: 320, bgcolor: '#fff', borderRadius: 1, border: '1px solid #e4e4e7' }}>
                                    <Table size="small" stickyHeader>
                                        <TableHead>
                                            <TableRow>
                                                <TableCell width={44} align="center">Flag</TableCell>
                                                <TableCell>Symbol</TableCell>
                                                <TableCell align="right">LTP</TableCell>
                                                <TableCell align="right">Today %</TableCell>
                                                <TableCell align="right">{timeframe} %</TableCell>
                                                <TableCell align="right">vs {benchLabel}</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {selectedGroup.stocks.map((st) => (
                                                <TableRow
                                                    key={st.instrumentKey}
                                                    hover
                                                    onClick={() => handleStockClick(st)}
                                                    sx={{ cursor: 'pointer' }}
                                                >
                                                    <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                                                        <FlagMenu
                                                            currentFlags={flaggedStocks[st.symbol] || []}
                                                            onFlagChange={(color) => handleFlagChange(st.symbol, color)}
                                                        />
                                                    </TableCell>
                                                    <TableCell>
                                                        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.78rem' }}>
                                                            {st.symbol}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell align="right" sx={{ fontFamily: 'Roboto Mono, monospace', fontSize: '0.78rem' }}>
                                                        ₹{st.lastPrice.toFixed(2)}
                                                    </TableCell>
                                                    <TableCell
                                                        align="right"
                                                        sx={{
                                                            fontFamily: 'Roboto Mono, monospace',
                                                            fontSize: '0.78rem',
                                                            fontWeight: 700,
                                                            color: st.intradayPct >= 0 ? '#16a34a' : '#dc2626',
                                                        }}
                                                    >
                                                        {fmtPct(st.intradayPct)}
                                                    </TableCell>
                                                    <TableCell
                                                        align="right"
                                                        sx={{
                                                            fontFamily: 'Roboto Mono, monospace',
                                                            fontSize: '0.78rem',
                                                            fontWeight: 700,
                                                            color: st.periodReturnPct >= 0 ? '#16a34a' : '#dc2626',
                                                        }}
                                                    >
                                                        {fmtPct(st.periodReturnPct)}
                                                    </TableCell>
                                                    <TableCell
                                                        align="right"
                                                        sx={{
                                                            fontFamily: 'Roboto Mono, monospace',
                                                            fontSize: '0.78rem',
                                                            fontWeight: 600,
                                                            color: st.excessReturnPct >= 0 ? '#18181b' : '#71717a',
                                                        }}
                                                    >
                                                        {fmtPct(st.excessReturnPct)}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            </Box>
                        )}
                    </Collapse>

                    {/* Full Leaderboard Table (Intraday + Multi-day Relative Context together) */}
                    <Box sx={{ mt: 3 }}>
                        <Typography variant="caption" sx={{ fontWeight: 800, color: '#52525b', letterSpacing: 0.6, textTransform: 'uppercase', display: 'block', mb: 1 }}>
                            All {groupBy === 'sector' ? 'Sectors' : 'Industries'} — Relative Strength vs {benchLabel} ({timeframe}) & Intraday
                        </Typography>
                        <TableContainer sx={{ maxHeight: 360, border: '1px solid #e4e4e7', borderRadius: 1.5 }}>
                            <Table size="small" stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell width={45}>#</TableCell>
                                        <TableCell>{groupBy === 'sector' ? 'Sector' : 'Industry'}</TableCell>
                                        <TableCell align="right">RS Index</TableCell>
                                        <TableCell align="right">5D Improving</TableCell>
                                        <TableCell align="right">Rank</TableCell>
                                        <TableCell align="right">{timeframe} Return</TableCell>
                                        <TableCell align="right">Today %</TableCell>
                                        <TableCell align="right">Beating {benchLabel}</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {sortedGroups.map((g, idx) => {
                                        const isRowSelected = selectedGroup?.name === g.name;
                                        return (
                                            <TableRow
                                                key={g.name}
                                                hover
                                                selected={isRowSelected}
                                                onClick={() => setSelectedGroup(isRowSelected ? null : g)}
                                                sx={{ cursor: 'pointer' }}
                                            >
                                                <TableCell sx={{ fontFamily: 'Roboto Mono, monospace', color: '#71717a', fontSize: '0.75rem' }}>
                                                    {idx + 1}
                                                </TableCell>
                                                <TableCell>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                                        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.78rem', color: '#18181b' }}>
                                                            {g.name}
                                                        </Typography>
                                                        {g.drivenBy && (
                                                            <Chip
                                                                size="small"
                                                                label={`⚠ ${g.drivenBy}`}
                                                                sx={{ height: 18, fontSize: '0.64rem', bgcolor: '#fef3c7', color: '#92400e', fontWeight: 700 }}
                                                            />
                                                        )}
                                                    </Box>
                                                </TableCell>
                                                <TableCell align="right" sx={{ fontFamily: 'Roboto Mono, monospace', fontWeight: 700, fontSize: '0.78rem', color: g.currentRs >= 100 ? '#16a34a' : '#71717a' }}>
                                                    {g.currentRs.toFixed(1)}
                                                </TableCell>
                                                <TableCell align="right" sx={{ fontFamily: 'Roboto Mono, monospace', fontWeight: 700, fontSize: '0.78rem', color: g.rsChange5d >= 0 ? '#16a34a' : '#dc2626' }}>
                                                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25 }}>
                                                        {g.rsChange5d >= 0 ? <KeyboardArrowUpIcon sx={{ fontSize: 14 }} /> : <KeyboardArrowDownIcon sx={{ fontSize: 14 }} />}
                                                        {g.rsChange5d >= 0 ? '+' : ''}{g.rsChange5d.toFixed(1)}
                                                    </Box>
                                                </TableCell>
                                                <TableCell align="right" sx={{ fontFamily: 'Roboto Mono, monospace', fontWeight: 700, fontSize: '0.78rem' }}>
                                                    {g.currentRank}
                                                </TableCell>
                                                <TableCell align="right" sx={{ fontFamily: 'Roboto Mono, monospace', fontWeight: 600, fontSize: '0.78rem', color: g.periodReturnPct >= 0 ? '#16a34a' : '#dc2626' }}>
                                                    {fmtPct(g.periodReturnPct)}
                                                </TableCell>
                                                <TableCell align="right" sx={{ fontFamily: 'Roboto Mono, monospace', fontWeight: 600, fontSize: '0.78rem', color: g.intradayPct >= 0 ? '#16a34a' : '#dc2626' }}>
                                                    {fmtPct(g.intradayPct)}
                                                </TableCell>
                                                <TableCell align="right" sx={{ fontFamily: 'Roboto Mono, monospace', fontSize: '0.75rem', color: '#52525b' }}>
                                                    {g.beatingCount}/{g.totalCount}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Box>
                </>
            )}
        </Paper>
    );
}
