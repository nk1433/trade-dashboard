import { useEffect, useState, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import CommonLineChart from "../CommonLineChart";
import {
    Typography,
    Container,
    Box,
    Paper,
    Chip,
} from "@mui/material";
import universe from '../../../index/universe.json';
import { appendWormPoint, fetchWormData } from '../../../Store/upstoxs';
import { computeWormSnapshot } from '../../../utils/wormMetrics';
import TopVolumeShockers from './TopVolumeShockers';
import SectorPriceMove from './SectorPriceMove';
import SectorLeadersRace from './SectorLeadersRace';

export default function MarketHighLowWormChart() {
    const dispatch = useDispatch();
    const [turnoverMode, setTurnoverMode] = useState('BOTH'); // 'BOTH' | 'TOTAL' | 'UP' | 'DOWN'
    const [chartRange, setChartRange] = useState('FULL'); // 'FULL' | '1H'
    const [shockerTab, setShockerTab] = useState('TOP'); // 'TOP' | 'SECTOR'
    const [showCharts, setShowCharts] = useState(true);

    // Access live metrics and persistent Worm series from Redux
    const { orderMetrics, wormSeries: seriesData = [], wormDate } = useSelector((state) => state.orders);

    // Always sync shared persisted Worm history & EOD quotes from backend on open
    useEffect(() => {
        dispatch(fetchWormData());
    }, [dispatch]);

    // Seed an initial point immediately if backend & App sampler haven't pushed one yet
    useEffect(() => {
        if (seriesData.length > 0) return;
        const point = computeWormSnapshot(orderMetrics, universe);
        if (point) dispatch(appendWormPoint(point));
    }, [orderMetrics, seriesData.length, dispatch]);

    const chartSeriesData = useMemo(() => {
        const sliced = chartRange === '1H' ? seriesData.slice(-240) : seriesData;
        const maxPoints = 240;
        if (sliced.length <= maxPoints) return sliced;
        const step = (sliced.length - 1) / (maxPoints - 1);
        const sampled = [];
        for (let i = 0; i < maxPoints; i++) {
            sampled.push(sliced[Math.round(i * step)]);
        }
        return sampled;
    }, [seriesData, chartRange]);

    const timePoints = useMemo(() => chartSeriesData.map(pt => (pt.time ? pt.time.slice(0, 5) : '')), [chartSeriesData]);
    const newHighSeries = useMemo(() => chartSeriesData.map(pt => pt.newHighs), [chartSeriesData]);
    const newLowSeries = useMemo(() => chartSeriesData.map(pt => pt.newLows), [chartSeriesData]);

    const xAxisConfig = useMemo(() => {
        const step = Math.max(1, Math.floor(timePoints.length / 6));
        return [{
            data: timePoints,
            scaleType: "point",
            tickInterval: (_, index) => index === 0 || index === timePoints.length - 1 || index % step === 0,
            tickLabelStyle: {
                fontSize: 10,
                fontFamily: 'Roboto Mono, monospace',
                fill: '#71717a',
            },
        }];
    }, [timePoints]);

    // Memoize series for charts (numeric Cr values)
    const turnoverSeries = useMemo(() => chartSeriesData.map(pt => Number(((pt.turnover || 0) / 10000000).toFixed(2))), [chartSeriesData]);
    const upTurnoverSeries = useMemo(() => chartSeriesData.map(pt => Number(((pt.upTurnover || 0) / 10000000).toFixed(2))), [chartSeriesData]);
    const downTurnoverSeries = useMemo(() => chartSeriesData.map(pt => Number(((pt.downTurnover || 0) / 10000000).toFixed(2))), [chartSeriesData]);

    const latestPoint = seriesData.length > 0 ? seriesData[seriesData.length - 1] : null;
    const latestHighs = latestPoint ? latestPoint.newHighs : 0;
    const latestLows = latestPoint ? latestPoint.newLows : 0;
    const latestStrongStart = latestPoint ? (latestPoint.strongStartCount || 0) : 0;
    const latestStrongStartRatio = latestPoint
        ? (latestPoint.strongStartRatio ?? (latestPoint.activeCount > 0 ? latestStrongStart / latestPoint.activeCount : 0))
        : 0;
    const latestGapUp = latestPoint ? (latestPoint.gapUpCount || 0) : 0;
    const latestGapUpRatio = latestPoint ? (latestPoint.gapUpRatio || 0) : 0;
    const latestGapDown = latestPoint ? (latestPoint.gapDownCount || 0) : 0;
    const latestGapDownRatio = latestPoint ? (latestPoint.gapDownRatio || 0) : 0;

    const latestTotal = latestPoint ? latestPoint.turnover : 0;
    const latestUp = latestPoint ? latestPoint.upTurnover : 0;
    const latestDown = latestPoint ? latestPoint.downTurnover : 0;

    // Determine whether Worm data is from Today (Live Market Hours vs Closed) or Previous Session
    const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const istNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const istDay = istNow.getDay();
    const istMins = istNow.getHours() * 60 + istNow.getMinutes();
    const isMarketHours = istDay >= 1 && istDay <= 5 && istMins >= 9 * 60 + 15 && istMins <= 15 * 60 + 30;
    const pointDateIst = latestPoint?.ts
        ? new Date(latestPoint.ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
        : null;
    const effectiveDate = pointDateIst || wormDate;
    const isToday = effectiveDate === todayIst;
    const isLive = isMarketHours && isToday && (!latestPoint?.ts || (Date.now() - latestPoint.ts) < 90000);
    const lastTimeLabel = latestPoint?.time || '--:--:--';

    let statusLabel = 'LOADING WORM DATA...';
    let statusDotColor = '#a1a1aa';
    let statusBg = '#f4f4f5';
    let statusBorder = '#e4e4e7';
    let statusTextColor = '#52525b';

    if (latestPoint) {
        if (isLive) {
            statusLabel = `LIVE MARKET • TODAY (${lastTimeLabel} IST)`;
            statusDotColor = '#16a34a';
            statusBg = '#f0fdf4';
            statusBorder = '#bbf7d0';
            statusTextColor = '#166534';
        } else if (isToday) {
            statusLabel = isMarketHours
                ? `TODAY (${effectiveDate}) • WAITING FOR LIVE TICKS (Last: ${lastTimeLabel} IST)`
                : `TODAY EOD • MARKET CLOSED (Last: ${lastTimeLabel} IST)`;
            statusDotColor = '#52525b';
            statusBg = '#f4f4f5';
            statusBorder = '#d4d4d8';
            statusTextColor = '#18181b';
        } else {
            statusLabel = `PREVIOUS SESSION (${effectiveDate || 'YESTERDAY'}) • ${isMarketHours ? 'SYNCING TODAY...' : 'MARKET CLOSED / PRE-OPEN'} (Last: ${lastTimeLabel} IST)`;
            statusDotColor = '#d97706';
            statusBg = '#fffbeb';
            statusBorder = '#fde68a';
            statusTextColor = '#92400e';
        }
    }

    // Calculate Ratio for Progress Bar
    const total = latestHighs + latestLows;
    const highRatio = total > 0 ? (latestHighs / total) * 100 : 50;

    // Format Turnover
    const formatTurnover = (val) => {
        const absVal = Math.abs(val);
        let formatted = '';
        if (!val) return '₹ 0.00';

        if (absVal >= 10000000) formatted = `₹ ${(absVal / 10000000).toFixed(2)} Cr`;
        else if (absVal >= 100000) formatted = `₹ ${(absVal / 100000).toFixed(2)} L`;
        else formatted = `₹ ${absVal.toFixed(2)}`;

        return formatted;
    };

    // Determine current values based on mode
    let currentTurnoverValue = latestTotal;
    if (turnoverMode === 'UP') {
        currentTurnoverValue = latestUp;
    } else if (turnoverMode === 'DOWN') {
        currentTurnoverValue = latestDown;
    }

    const turnoverChartSeries = useMemo(() => {
        if (turnoverMode === 'UP') {
            return [{
                label: "Buying (Cr)",
                data: upTurnoverSeries,
                curve: "monotoneX",
                color: "#18181b",
                area: true,
                showMark: false,
                width: 2,
            }];
        }
        if (turnoverMode === 'DOWN') {
            return [{
                label: "Selling (Cr)",
                data: downTurnoverSeries,
                curve: "monotoneX",
                color: "#71717a",
                area: true,
                showMark: false,
                width: 2,
            }];
        }
        if (turnoverMode === 'TOTAL') {
            return [{
                label: "Total (Cr)",
                data: turnoverSeries,
                curve: "monotoneX",
                color: "#18181b",
                area: true,
                showMark: false,
                width: 2,
            }];
        }
        // Default ('BOTH'): Buying (solid black) vs Selling (muted gray) in monochrome
        return [
            {
                label: "Buying (Cr)",
                data: upTurnoverSeries,
                curve: "monotoneX",
                color: "#18181b",
                area: true,
                showMark: false,
                width: 2.5,
            },
            {
                label: "Selling (Cr)",
                data: downTurnoverSeries,
                curve: "monotoneX",
                color: "#a1a1aa",
                area: true,
                showMark: false,
                width: 2,
            },
        ];
    }, [turnoverMode, upTurnoverSeries, downTurnoverSeries, turnoverSeries]);

    const formatTurnoverAxis = (val) => {
        if (val == null || isNaN(val)) return '';
        if (val >= 1000) return `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
        return `${val}`;
    };

    const buyingShare = (latestUp + latestDown) > 0 ? (latestUp / (latestUp + latestDown)) * 100 : 50;

    const renderPill = (mode, label) => {
        const isActive = turnoverMode === mode;
        return (
            <Box
                onClick={() => setTurnoverMode(mode)}
                sx={{
                    px: 3,
                    py: 0.5,
                    borderRadius: 10,
                    cursor: 'pointer',
                    bgcolor: isActive ? '#000' : 'transparent',
                    color: isActive ? '#fff' : '#9e9e9e',
                    border: '1px solid',
                    borderColor: isActive ? '#000' : '#e0e0e0',
                    transition: 'all 0.2s',
                    '&:hover': {
                        borderColor: '#000',
                        color: isActive ? '#fff' : '#000'
                    }
                }}
            >
                <Typography variant="button" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>{label}</Typography>
            </Box>
        );
    };

    return (
        <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
            {/* Live vs Previous-Session Status Banner */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                    <Box
                        sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 1,
                            px: 2,
                            py: 0.6,
                            borderRadius: 10,
                            bgcolor: statusBg,
                            border: '1px solid',
                            borderColor: statusBorder,
                        }}
                    >
                        <Box
                            sx={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                bgcolor: statusDotColor,
                                boxShadow: isLive ? '0 0 0 3px rgba(22, 163, 74, 0.25)' : 'none',
                            }}
                        />
                        <Typography variant="caption" sx={{ fontWeight: 700, color: statusTextColor, letterSpacing: 0.5, fontFamily: 'Roboto Mono, monospace' }}>
                            {statusLabel}
                        </Typography>
                    </Box>
                    <Box
                        onClick={() => dispatch(fetchWormData({ refresh: true }))}
                        sx={{
                            px: 1.75,
                            py: 0.6,
                            borderRadius: 10,
                            cursor: 'pointer',
                            border: '1px solid #e4e4e7',
                            bgcolor: '#fff',
                            color: '#52525b',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            '&:hover': { borderColor: '#18181b', color: '#18181b' },
                        }}
                    >
                        SYNC
                    </Box>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {showCharts && (
                        <Box sx={{ display: 'flex', border: '1px solid #e4e4e7', borderRadius: 10, overflow: 'hidden', bgcolor: '#fff' }}>
                            {[
                                { id: 'FULL', label: 'FULL DAY' },
                                { id: '1H', label: 'LAST 1H' },
                            ].map((opt) => {
                                const active = chartRange === opt.id;
                                return (
                                    <Box
                                        key={opt.id}
                                        onClick={() => setChartRange(opt.id)}
                                        sx={{
                                            px: 1.5,
                                            py: 0.6,
                                            cursor: 'pointer',
                                            bgcolor: active ? '#18181b' : 'transparent',
                                            color: active ? '#fff' : '#52525b',
                                            fontSize: '0.7rem',
                                            fontWeight: 700,
                                            transition: 'all 0.15s',
                                        }}
                                    >
                                        {opt.label}
                                    </Box>
                                );
                            })}
                        </Box>
                    )}
                    <Box
                        onClick={() => setShowCharts(!showCharts)}
                        sx={{
                            px: 2,
                            py: 0.6,
                            borderRadius: 10,
                            cursor: 'pointer',
                            bgcolor: showCharts ? '#18181b' : '#fff',
                            color: showCharts ? '#fff' : '#52525b',
                            border: '1px solid',
                            borderColor: showCharts ? '#18181b' : '#e4e4e7',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            transition: 'all 0.2s',
                            '&:hover': {
                                borderColor: '#18181b',
                                color: showCharts ? '#fff' : '#18181b'
                            }
                        }}
                    >
                        {showCharts ? 'HIDE CHARTS' : 'SHOW CHARTS'}
                    </Box>
                </Box>
            </Box>

            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' },
                    gap: 2.5,
                    alignItems: 'stretch',
                }}
            >
                {/* Left Card: Universe Market Breadth */}
                <Paper
                    elevation={0}
                    sx={{
                        p: 2.5,
                        borderRadius: 2.5,
                        border: '1px solid #e4e4e7',
                        bgcolor: '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                    }}
                >
                    <Box sx={{ textAlign: 'center', minHeight: 165, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <Typography variant="overline" sx={{ letterSpacing: 2, color: '#71717a', fontWeight: 700, display: 'block' }}>
                            UNIVERSE • MARKET BREADTH
                        </Typography>

                        {/* Comparison Block */}
                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 4, my: 1 }}>
                            <Box sx={{ textAlign: 'right' }}>
                                <Typography variant="h3" sx={{ fontWeight: 800, lineHeight: 1, color: '#18181b' }}>
                                    {latestHighs}
                                </Typography>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#18181b', letterSpacing: 0.5 }}>
                                    NEW HIGHS ({highRatio.toFixed(0)}%)
                                </Typography>
                            </Box>

                            <Typography variant="body2" sx={{ color: '#a1a1aa', fontWeight: 600 }}>
                                VS
                            </Typography>

                            <Box sx={{ textAlign: 'left' }}>
                                <Typography variant="h3" sx={{ fontWeight: 800, lineHeight: 1, color: '#71717a' }}>
                                    {latestLows}
                                </Typography>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#71717a', letterSpacing: 0.5 }}>
                                    NEW LOWS ({(100 - highRatio).toFixed(0)}%)
                                </Typography>
                            </Box>
                        </Box>

                        {/* Monochrome Split Ratio Bar */}
                        <Box sx={{ width: '100%', maxWidth: 420, mx: 'auto', mb: 1.5 }}>
                            <Box sx={{ height: 7, width: '100%', bgcolor: '#e4e4e7', borderRadius: 4, overflow: 'hidden', display: 'flex' }}>
                                <Box sx={{ width: `${highRatio}%`, bgcolor: '#18181b', transition: 'width 0.5s ease' }} />
                            </Box>
                        </Box>

                        {/* Compact Breadth Chips */}
                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <Chip
                                size="small"
                                label={`Strong Start: ${latestStrongStart} (${(latestStrongStartRatio * 100).toFixed(1)}%)`}
                                sx={{ bgcolor: '#18181b', color: '#fff', fontWeight: 700, fontSize: '0.72rem' }}
                            />
                            <Chip
                                size="small"
                                label={`Gap Up: ${latestGapUp} (${(latestGapUpRatio * 100).toFixed(1)}%)`}
                                sx={{ bgcolor: '#f4f4f5', color: '#18181b', fontWeight: 700, fontSize: '0.72rem', border: '1px solid #e4e4e7' }}
                            />
                            <Chip
                                size="small"
                                label={`Gap Dn: ${latestGapDown} (${(latestGapDownRatio * 100).toFixed(1)}%)`}
                                sx={{ bgcolor: '#f4f4f5', color: '#71717a', fontWeight: 700, fontSize: '0.72rem', border: '1px solid #e4e4e7' }}
                            />
                        </Box>
                    </Box>

                    {showCharts && (
                        <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px solid #f4f4f5', height: 270, width: '100%' }}>
                            {seriesData.length > 0 ? (
                                <CommonLineChart
                                    height={260}
                                    margin={{ left: 42, right: 16, top: 28, bottom: 26 }}
                                    series={[
                                        {
                                            label: "New Highs",
                                            data: newHighSeries,
                                            curve: "monotoneX",
                                            color: "#18181b",
                                            area: true,
                                            showMark: false,
                                            width: 2.5,
                                        },
                                        {
                                            label: "New Lows",
                                            data: newLowSeries,
                                            curve: "monotoneX",
                                            color: "#a1a1aa",
                                            area: true,
                                            showMark: false,
                                            width: 2,
                                        },
                                    ]}
                                    xAxis={xAxisConfig}
                                />
                            ) : (
                                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                                    <Typography variant="overline" color="text.secondary">Loading Live Data...</Typography>
                                </Box>
                            )}
                        </Box>
                    )}
                </Paper>

                {/* Right Card: Market Turnover */}
                <Paper
                    elevation={0}
                    sx={{
                        p: 2.5,
                        borderRadius: 2.5,
                        border: '1px solid #e4e4e7',
                        bgcolor: '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                    }}
                >
                    <Box sx={{ textAlign: 'center', minHeight: 165, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <Typography variant="overline" sx={{ letterSpacing: 2, color: '#71717a', fontWeight: 700, display: 'block' }}>
                            MARKET TURNOVER
                        </Typography>

                        {/* Comparison Block */}
                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 3, my: 1, flexWrap: 'wrap' }}>
                            <Box sx={{ textAlign: 'right' }}>
                                <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1, color: '#18181b' }}>
                                    {formatTurnover(latestUp)}
                                </Typography>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#18181b', letterSpacing: 0.5 }}>
                                    BUYING ({buyingShare.toFixed(1)}%)
                                </Typography>
                            </Box>

                            <Typography variant="body2" sx={{ color: '#a1a1aa', fontWeight: 600, alignSelf: 'center' }}>
                                VS
                            </Typography>

                            <Box sx={{ textAlign: 'left' }}>
                                <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1, color: '#71717a' }}>
                                    {formatTurnover(latestDown)}
                                </Typography>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#71717a', letterSpacing: 0.5 }}>
                                    SELLING ({(100 - buyingShare).toFixed(1)}%)
                                </Typography>
                            </Box>
                        </Box>

                        {/* Monochrome Split Ratio Bar */}
                        <Box sx={{ width: '100%', maxWidth: 420, mx: 'auto', mb: 1.5 }}>
                            <Box sx={{ height: 7, width: '100%', bgcolor: '#e4e4e7', borderRadius: 4, overflow: 'hidden', display: 'flex' }}>
                                <Box sx={{ width: `${buyingShare}%`, bgcolor: '#18181b', transition: 'width 0.5s ease' }} />
                            </Box>
                        </Box>

                        {/* Toggle Pills + Active Total */}
                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                            <Box sx={{ display: 'flex', gap: 0.75 }}>
                                {renderPill('BOTH', 'Up vs Down')}
                                {renderPill('UP', 'Up')}
                                {renderPill('DOWN', 'Down')}
                                {renderPill('TOTAL', 'Total')}
                            </Box>
                            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#18181b' }}>
                                {formatTurnover(currentTurnoverValue)}
                            </Typography>
                        </Box>
                    </Box>

                    {showCharts && (
                        <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px solid #f4f4f5', height: 270, width: '100%' }}>
                            {seriesData.length > 0 ? (
                                <CommonLineChart
                                    height={260}
                                    margin={{ left: 48, right: 16, top: 28, bottom: 26 }}
                                    series={turnoverChartSeries}
                                    xAxis={xAxisConfig}
                                    yAxis={[{
                                        valueFormatter: formatTurnoverAxis,
                                        tickLabelStyle: {
                                            fontSize: 10,
                                            fontFamily: 'Roboto Mono, monospace',
                                            fill: '#71717a',
                                        },
                                    }]}
                                />
                            ) : (
                                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                                    <Typography variant="overline" color="text.secondary">Loading Live Turnover Data...</Typography>
                                </Box>
                            )}
                        </Box>
                    )}
                </Paper>
            </Box>

            <Box sx={{ mt: 6, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, mb: 2 }}>
                    <Box
                        onClick={() => setShockerTab('TOP')}
                        sx={{
                            px: 4,
                            py: 1,
                            borderRadius: 10,
                            cursor: 'pointer',
                            bgcolor: shockerTab === 'TOP' ? '#000' : 'transparent',
                            color: shockerTab === 'TOP' ? '#fff' : '#9e9e9e',
                            border: '1px solid',
                            borderColor: shockerTab === 'TOP' ? '#000' : '#e0e0e0',
                            transition: 'all 0.2s',
                            '&:hover': {
                                borderColor: '#000',
                                color: shockerTab === 'TOP' ? '#fff' : '#000'
                            }
                        }}
                    >
                        <Typography variant="button" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>TOP VOLUME</Typography>
                    </Box>

                    <Box
                        onClick={() => setShockerTab('SECTOR')}
                        sx={{
                            px: 4,
                            py: 1,
                            borderRadius: 10,
                            cursor: 'pointer',
                            bgcolor: shockerTab === 'SECTOR' ? '#000' : 'transparent',
                            color: shockerTab === 'SECTOR' ? '#fff' : '#9e9e9e',
                            border: '1px solid',
                            borderColor: shockerTab === 'SECTOR' ? '#000' : '#e0e0e0',
                            transition: 'all 0.2s',
                            '&:hover': {
                                borderColor: '#000',
                                color: shockerTab === 'SECTOR' ? '#fff' : '#000'
                            }
                        }}
                    >
                        <Typography variant="button" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>SECTOR MOVES</Typography>
                    </Box>

                    <Box
                        onClick={() => setShockerTab('RACE')}
                        sx={{
                            px: 4,
                            py: 1,
                            borderRadius: 10,
                            cursor: 'pointer',
                            bgcolor: shockerTab === 'RACE' ? '#000' : 'transparent',
                            color: shockerTab === 'RACE' ? '#fff' : '#9e9e9e',
                            border: '1px solid',
                            borderColor: shockerTab === 'RACE' ? '#000' : '#e0e0e0',
                            transition: 'all 0.2s',
                            '&:hover': {
                                borderColor: '#000',
                                color: shockerTab === 'RACE' ? '#fff' : '#000'
                            }
                        }}
                    >
                        <Typography variant="button" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>LEADERS RACE (1W/1M/3M)</Typography>
                    </Box>
                </Box>

                {shockerTab === 'TOP' && <TopVolumeShockers />}

                {shockerTab === 'SECTOR' && <SectorPriceMove />}

                {shockerTab === 'RACE' && <SectorLeadersRace />}
            </Box>

        </Container >
    );
}
