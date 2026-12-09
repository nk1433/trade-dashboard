import { useEffect, useState, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import CommonLineChart from "../CommonLineChart";
import {
    Typography,
    Container,
    Box,
    Paper,
    useTheme,
    Grid,
} from "@mui/material";
import universe from '../../../index/universe.json';
import { appendWormPoint, fetchWormData } from '../../../Store/upstoxs';
import { computeWormSnapshot } from '../../../utils/wormMetrics';
import IndustryVolumeShockers from './IndustryVolumeShockers';
import TopVolumeShockers from './TopVolumeShockers';
import SectorPriceMove from './SectorPriceMove';
import SectorLeadersRace from './SectorLeadersRace';

export default function MarketHighLowWormChart() {
    const dispatch = useDispatch();
    const [turnoverMode, setTurnoverMode] = useState('TOTAL'); // 'TOTAL' | 'UP' | 'DOWN'
    const [shockerTab, setShockerTab] = useState('TOP'); // 'TOP' | 'SECTOR'
    const [showCharts, setShowCharts] = useState(false);
    const theme = useTheme();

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

    const timePoints = useMemo(() => seriesData.map(pt => pt.time), [seriesData]);
    const newHighSeries = useMemo(() => seriesData.map(pt => pt.newHighs), [seriesData]);
    const newLowSeries = useMemo(() => seriesData.map(pt => pt.newLows), [seriesData]);
    const strongStartSeries = useMemo(() => seriesData.map(pt => pt.strongStartCount || 0), [seriesData]);
    const strongStartPctSeries = useMemo(() => seriesData.map(pt => {
        const ratio = pt.strongStartRatio ?? (pt.activeCount > 0 ? (pt.strongStartCount || 0) / pt.activeCount : 0);
        return Number((ratio * 100).toFixed(2));
    }), [seriesData]);
    const gapUpPctSeries = useMemo(() => seriesData.map(pt => Number((((pt.gapUpRatio ?? 0) * 100)).toFixed(2))), [seriesData]);
    const gapDownPctSeries = useMemo(() => seriesData.map(pt => Number((((pt.gapDownRatio ?? 0) * 100)).toFixed(2))), [seriesData]);

    // Memoize series for charts
    const turnoverSeries = useMemo(() => seriesData.map(pt => (pt.turnover / 10000000).toFixed(2)), [seriesData]);
    const upTurnoverSeries = useMemo(() => seriesData.map(pt => (pt.upTurnover / 10000000).toFixed(2)), [seriesData]);
    const downTurnoverSeries = useMemo(() => seriesData.map(pt => (pt.downTurnover / 10000000).toFixed(2)), [seriesData]);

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
    const totalGaps = latestGapUp + latestGapDown;
    const gapUpShare = totalGaps > 0 ? (latestGapUp / totalGaps) * 100 : 50;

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
    let currentSeries = turnoverSeries;
    let currentColor = "#212121";
    let currentLabel = "Turnover (Cr)";

    if (turnoverMode === 'UP') {
        currentTurnoverValue = latestUp;
        currentSeries = upTurnoverSeries;
        currentColor = "#4caf50"; // Green
        currentLabel = "Buying Turnover (Cr)";
    } else if (turnoverMode === 'DOWN') {
        currentTurnoverValue = latestDown;
        currentSeries = downTurnoverSeries;
        currentColor = "#ef5350"; // Red
        currentLabel = "Selling Turnover (Cr)";
    }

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
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1.5, mb: 3 }}>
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
                        px: 1.5,
                        py: 0.55,
                        borderRadius: 10,
                        cursor: 'pointer',
                        border: '1px solid #e4e4e7',
                        bgcolor: '#fff',
                        color: '#52525b',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        '&:hover': { borderColor: '#18181b', color: '#18181b' },
                    }}
                >
                    SYNC
                </Box>
            </Box>

            <Grid container spacing={4} justifyContent="center" alignItems="center">
                <Grid item xs={12} lg={6}>
                    {/* Minimal Header Section */}
                    <Box sx={{ mb: 4, textAlign: 'center', minHeight: 180, display: 'flex', flexDirection: 'column', justifyContent: 'flex-start' }}>
                        <Typography variant="overline" sx={{ letterSpacing: 2, color: '#9e9e9e', fontWeight: 600, display: 'block', mb: 2 }}>
                            UNIVERSE • MARKET BREADTH
                        </Typography>

                        {/* Comparison Block */}
                        <Box sx={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            gap: 4
                        }}>
                            <Box sx={{ textAlign: 'right', }}>
                                <Typography variant="h3" sx={{ fontWeight: 800, lineHeight: 1, color: '#000' }}>
                                    {latestHighs}
                                </Typography>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#000' }}>NEW HIGHS</Typography>
                            </Box>

                            <Typography variant="h6" sx={{ color: '#bdbdbd', fontWeight: 300, alignSelf: 'center' }}>
                                VS
                            </Typography>

                            <Box sx={{ textAlign: 'left' }}>
                                <Typography variant="h3" sx={{ fontWeight: 800, lineHeight: 1, color: '#000' }}>
                                    {latestLows}
                                </Typography>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#000' }}>NEW LOWS</Typography>
                            </Box>
                        </Box>

                        {/* Ratio Bar */}
                        <Box sx={{ width: '100%', maxWidth: 400, mx: 'auto', mt: 2 }}>
                            <Box sx={{ height: 6, width: '100%', bgcolor: '#eee', borderRadius: 3, overflow: 'hidden', display: 'flex' }}>
                                <Box sx={{ width: `${highRatio}%`, bgcolor: '#000', transition: 'width 0.5s ease' }} />
                            </Box>
                        </Box>

                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1, mt: 2 }}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#16a34a' }} />
                            <Typography variant="caption" sx={{ fontWeight: 700, color: '#0f172a', letterSpacing: 0.5 }}>
                                STRONG START: {latestStrongStart} ({(latestStrongStartRatio * 100).toFixed(1)}%)
                            </Typography>
                        </Box>

                        {/* Gap Up vs Gap Down (% of Universe) */}
                        <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.75 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2.5 }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#0f172a', letterSpacing: 0.4 }}>
                                    GAP UP: {latestGapUp} ({(latestGapUpRatio * 100).toFixed(1)}%)
                                </Typography>
                                <Typography variant="caption" sx={{ color: '#bdbdbd', fontWeight: 400 }}>vs</Typography>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#71717a', letterSpacing: 0.4 }}>
                                    GAP DN: {latestGapDown} ({(latestGapDownRatio * 100).toFixed(1)}%)
                                </Typography>
                            </Box>
                            <Box sx={{ width: '100%', maxWidth: 320, height: 4, bgcolor: '#e4e4e7', borderRadius: 2, overflow: 'hidden', display: 'flex' }}>
                                <Box sx={{ width: `${gapUpShare}%`, bgcolor: '#18181b', transition: 'width 0.5s ease' }} />
                            </Box>
                        </Box>
                    </Box>

                </Grid>

                <Grid item xs={12} lg={6}>
                    {/* Turnover Chart Section */}
                    <Box sx={{ textAlign: 'center', minHeight: 180, display: 'flex', flexDirection: 'column', justifyContent: 'flex-start' }}>
                        <Typography variant="overline" sx={{ letterSpacing: 2, color: '#9e9e9e', fontWeight: 600, display: 'block', mb: 2 }}>
                            MARKET TURNOVER
                        </Typography>

                        {/* Comparison Block */}
                        <Box sx={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'baseline',
                            gap: 4
                        }}>
                            <Box sx={{ textAlign: 'right' }}>
                                <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1 }}>
                                    {formatTurnover(latestUp)}
                                </Typography>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#000' }}>BUYING</Typography>
                            </Box>

                            <Typography variant="h6" sx={{ color: '#e0e0e0', fontWeight: 300, alignSelf: 'center' }}>
                                VS
                            </Typography>

                            <Box sx={{ textAlign: 'left' }}>
                                <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1 }}>
                                    {formatTurnover(latestDown)}
                                </Typography>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#9e9e9e' }}>SELLING</Typography>
                            </Box>
                        </Box>

                        {/* Ratio Bar */}
                        <Box sx={{ width: '100%', maxWidth: 400, mx: 'auto', mt: 2, mb: 2 }}>
                            <Box sx={{ height: 6, width: '100%', bgcolor: '#e0e0e0', borderRadius: 3, overflow: 'hidden', display: 'flex' }}>
                                <Box sx={{ width: `${(latestUp + latestDown) > 0 ? (latestUp / (latestUp + latestDown)) * 100 : 50}%`, bgcolor: '#000000', transition: 'width 0.5s ease' }} />
                            </Box>
                        </Box>

                        {/* Toggle Pills */}
                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2, mb: 1 }}>
                            <Box sx={{ display: 'flex', gap: 1 }}>
                                {renderPill('TOTAL', 'Total')}
                                {renderPill('UP', 'Up')}
                                {renderPill('DOWN', 'Down')}
                            </Box>
                            <Typography variant="h6" sx={{ fontWeight: 800, color: '#000', transition: 'color 0.3s' }}>
                                {formatTurnover(currentTurnoverValue)}
                            </Typography>
                        </Box>
                    </Box>
                </Grid>
            </Grid>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                <Box
                    onClick={() => setShowCharts(!showCharts)}
                    sx={{
                        px: 2,
                        py: 0.5,
                        borderRadius: 1,
                        cursor: 'pointer',
                        color: showCharts ? '#000' : '#9e9e9e',
                        border: '1px solid',
                        borderColor: showCharts ? '#000' : '#e0e0e0',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        transition: 'all 0.2s',
                        '&:hover': {
                            borderColor: '#000',
                            color: '#000'
                        }
                    }}
                >
                    {showCharts ? 'HIDE CHARTS' : 'SHOW CHARTS'}
                </Box>
            </Box>

            {showCharts && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4, mt: 2 }}>
                    {/* High/Low Chart Section */}
                    <Paper elevation={0} sx={{
                        p: 2,
                        borderRadius: 0,
                        border: '1px solid #eee',
                        height: 350,
                        width: '100%',
                        overflow: 'hidden'
                    }}>
                        <Box sx={{ width: '100%', height: '100%' }}>
                            {seriesData.length > 0 ? (
                                <CommonLineChart
                                    height={300}
                                    margin={{ left: 50, right: 20, top: 20, bottom: 30 }}
                                    series={[
                                        {
                                            label: "New Highs",
                                            data: newHighSeries,
                                            curve: "monotoneX",
                                            color: "#000000", // Solid Black
                                            area: true,
                                            showMark: false,
                                            width: 2,
                                        },
                                        {
                                            label: "New Lows",
                                            data: newLowSeries,
                                            curve: "monotoneX",
                                            color: "#e0e0e0", // Light Gray for contrast
                                            area: true,
                                            showMark: false,
                                            width: 2,
                                        },
                                        {
                                            label: "Strong Start",
                                            data: strongStartSeries,
                                            curve: "monotoneX",
                                            color: "#16a34a",
                                            showMark: false,
                                            width: 2,
                                        },
                                    ]}
                                    xAxis={[
                                        {
                                            data: timePoints,
                                            label: "Time",
                                            scaleType: "point",
                                            tickLabelStyle: {
                                                angle: -45,
                                                textAnchor: 'end',
                                                fontSize: 10,
                                                fontFamily: 'Roboto Mono'
                                            }
                                        }
                                    ]}
                                />
                            ) : (
                                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                                    <Typography variant="overline" color="text.secondary">Loading Live Data...</Typography>
                                </Box>
                            )}
                        </Box>
                    </Paper>

                    <Paper elevation={0} sx={{
                        p: 2,
                        borderRadius: 0,
                        border: '1px solid #eee',
                        height: 320,
                        width: '100%',
                        overflow: 'hidden'
                    }}>
                        <Box sx={{ width: '100%', height: '100%' }}>
                            {seriesData.length > 0 ? (
                                <CommonLineChart
                                    height={270}
                                    margin={{ left: 50, right: 20, top: 20, bottom: 30 }}
                                    series={[
                                        {
                                            label: "SS %",
                                            data: strongStartPctSeries,
                                            curve: "monotoneX",
                                            color: "#16a34a",
                                            showMark: false,
                                            width: 2,
                                        },
                                        {
                                            label: "Gap Up %",
                                            data: gapUpPctSeries,
                                            curve: "monotoneX",
                                            color: "#000000",
                                            showMark: false,
                                            width: 2,
                                        },
                                        {
                                            label: "Gap Dn %",
                                            data: gapDownPctSeries,
                                            curve: "monotoneX",
                                            color: "#9e9e9e",
                                            showMark: false,
                                            width: 2,
                                        },
                                    ]}
                                    xAxis={[
                                        {
                                            data: timePoints,
                                            label: "Time",
                                            scaleType: "point",
                                            tickLabelStyle: {
                                                angle: -45,
                                                textAnchor: 'end',
                                                fontSize: 10,
                                                fontFamily: 'Roboto Mono'
                                            }
                                        }
                                    ]}
                                />
                            ) : (
                                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                                    <Typography variant="overline" color="text.secondary">Loading Live Data...</Typography>
                                </Box>
                            )}
                        </Box>
                    </Paper>

                    <Paper elevation={0} sx={{
                        p: 2,
                        borderRadius: 0,
                        border: '1px solid #eee',
                        height: 350,
                        width: '100%',
                        overflow: 'hidden'
                    }}>
                        <Box sx={{ width: '100%', height: '100%' }}>
                            {seriesData.length > 0 ? (
                                <CommonLineChart
                                    height={300}
                                    margin={{ left: 60, right: 20, top: 20, bottom: 30 }}
                                    series={[
                                        {
                                            label: currentLabel,
                                            data: currentSeries,
                                            curve: "monotoneX",
                                            color: currentColor,
                                            area: true,
                                            showMark: false,
                                            width: 2,
                                        },
                                    ]}
                                    xAxis={[
                                        {
                                            data: timePoints,
                                            label: "Time",
                                            scaleType: "point",
                                            tickLabelStyle: {
                                                angle: -45,
                                                textAnchor: 'end',
                                                fontSize: 10,
                                                fontFamily: 'Roboto Mono'
                                            }
                                        }
                                    ]}
                                />
                            ) : (
                                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                                    <Typography variant="overline" color="text.secondary">Loading Live Turnover Data...</Typography>
                                </Box>
                            )}
                        </Box>
                    </Paper>
                </Box>
            )}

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
