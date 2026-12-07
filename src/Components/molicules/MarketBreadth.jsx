import { useEffect, useState, useMemo } from 'react';
import { Box, FormControl, InputLabel, MenuItem, Select, Typography, Paper, Collapse, IconButton } from '@mui/material';
import { ArrowUpward, ArrowDownward } from '@mui/icons-material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import { DataGrid } from '@mui/x-data-grid';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMarketBreadth } from '../../Store/marketBreadth';
import MarketBreadthBarChart from './MarketBreadthChart';
import CombinedMarketBreadthChart from './CombinedMarketBreadthChart';
import BreadthTwoPaneChart from './TVLightChart';
import { commonSelectSx, commonInputLabelSx } from '../../utils/themeStyles';
import moment from 'moment';
import { syncMarketBreadthData, syncIntradayMarketBreadthData } from '../../Store/marketBreadth';
import { Button } from '@mui/material';
import SAInsights from './SAInsights';
import { enrichMarketBreadthWithCycles } from '../../utils/marketRegime';
import FreshHighsLowsCard from './FreshHighsLowsCard';

// Helper for Up/Down 4% Coloring
const getUpDown4Color = (params, type) => {
  const row = params.row;
  const up = row.up4Percent || 0;
  const down = row.down4Percent || 0;

  let style = { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 500 };

  // Rule 1: Extreme Activity > 300
  if (type === 'up' && up > 300) {
    return { ...style, backgroundColor: '#006400', color: '#fff' }; // Dark Green
  }
  if (type === 'down' && down > 300) {
    return { ...style, backgroundColor: '#8b0000', color: '#fff' }; // Dark Red
  }

  // Rule 2: Compare Up vs Down
  if (up > down) {
    return { ...style, backgroundColor: '#c6efce', color: '#004d00' };
  } else {
    return { ...style, backgroundColor: '#ffc7ce', color: '#800000' };
  }
};

const getStrongCloseColor = (params, type) => {
  const style = { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 500 };
  const count = params.value;
  if (count === undefined || count === null) return style;

  if (type === 'up') {
    if (count >= 60) return { ...style, backgroundColor: '#006400', color: '#fff' };
    if (count >= 35) return { ...style, backgroundColor: '#c6efce', color: '#004d00' };
    if (count <= 5) return { ...style, backgroundColor: '#8b0000', color: '#fff' };
    if (count <= 15) return { ...style, backgroundColor: '#ffc7ce', color: '#800000' };
  } else {
    if (count <= 5) return { ...style, backgroundColor: '#006400', color: '#fff' };
    if (count <= 15) return { ...style, backgroundColor: '#c6efce', color: '#004d00' };
    if (count >= 60) return { ...style, backgroundColor: '#8b0000', color: '#fff' };
    if (count >= 35) return { ...style, backgroundColor: '#ffc7ce', color: '#800000' };
  }

  return style;
};

const getStrongStartColor = (params) => {
  const style = { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 500 };
  const count = params.value;
  if (count === undefined || count === null) return style;

  if (count >= 60) return { ...style, backgroundColor: '#006400', color: '#fff' };
  if (count >= 35) return { ...style, backgroundColor: '#c6efce', color: '#004d00' };
  if (count <= 5) return { ...style, backgroundColor: '#8b0000', color: '#fff' };
  if (count <= 15) return { ...style, backgroundColor: '#ffc7ce', color: '#800000' };

  return style;
};

// Generic Helper for Threshold Coloring
const getCellStyle = (value, threshold, type) => {
  let style = { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 500 };
  if (value === undefined || value === null) return style;

  if (type === 'up' && value >= threshold) {
    return { ...style, backgroundColor: '#e8f5e9', color: '#1b5e20' };
  }
  if (type === 'down' && value >= threshold) {
    return { ...style, backgroundColor: '#ffebee', color: '#b71c1c' };
  }
  return style;
};

const cellBaseStyle = {
  width: '100%',
  height: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontVariantNumeric: 'tabular-nums',
  fontSize: '0.82rem',
  color: '#1e293b',
};

const columns = [
  {
    field: 'date',
    headerName: 'Date',
    width: 105,
    pinned: 'left',
    renderCell: (params) => {
      const value = params.value;
      let formatted = '';
      if (value) {
        if (typeof value === 'string') {
          const datePart = value.split('T')[0];
          const [year, month, day] = datePart.split('-');
          formatted = `${day}/${month}/${year}`;
        } else {
          formatted = moment(value).format('DD/MM/YYYY');
        }
      }
      return (
        <div style={{ ...cellBaseStyle, justifyContent: 'flex-start', paddingLeft: 10, fontWeight: 600, color: '#0f172a' }}>
          {formatted}
        </div>
      );
    },
    valueFormatter: (value) => {
      if (!value) return '';
      if (typeof value === 'string') {
        const datePart = value.split('T')[0];
        const [year, month, day] = datePart.split('-');
        return `${day}/${month}/${year}`;
      }
      return moment(value).format('DD/MM/YYYY');
    }
  },
  {
    field: 'thrustDay',
    headerName: 'Thrust',
    width: 80,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => {
      const val = Number(params.value) || 0;
      let label = '-';
      let bg = '#f1f5f9';
      let fg = '#64748b';
      if (val > 0) {
        label = `D${val}`;
        if (val <= 2) {
          bg = '#ecfdf5';
          fg = '#059669';
        } else {
          bg = '#fffbeb';
          fg = '#b45309';
        }
      } else if (val < 0) {
        label = `-${Math.abs(val)}`;
        bg = '#fef2f2';
        fg = '#dc2626';
      }
      return (
        <div style={{ ...cellBaseStyle }}>
          <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: '0.72rem', fontWeight: 700, backgroundColor: bg, color: fg }}>
            {label}
          </span>
        </div>
      );
    }
  },
  {
    field: 'regimeRead',
    headerName: 'Cycle Read',
    width: 145,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => {
      const val = params.value || 'Neutral';
      let bg = '#f8fafc';
      let fg = '#475569';
      if (val === 'Fresh Thrust') {
        bg = '#ecfdf5';
        fg = '#059669';
      } else if (val === 'Extended (D3+)' || val === 'Squat / Churn') {
        bg = '#fffbeb';
        fg = '#b45309';
      } else if (val === 'Trend Holding' || val === 'Pullback (Trends Hold)') {
        bg = '#eff6ff';
        fg = '#1d4ed8';
      } else if (val === 'Weak / Distribution') {
        bg = '#fef2f2';
        fg = '#dc2626';
      }
      return (
        <div style={{ ...cellBaseStyle }}>
          <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: '0.72rem', fontWeight: 600, backgroundColor: bg, color: fg, whiteSpace: 'nowrap' }}>
            {val}
          </span>
        </div>
      );
    }
  },
  {
    field: 'up4Percent',
    headerName: 'Up 4%',
    width: 85,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={getUpDown4Color(params, 'up')}>{params.value}</div>
    )
  },
  {
    field: 'down4Percent',
    headerName: 'Dn 4%',
    width: 88,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={getUpDown4Color(params, 'down')}>{params.value}</div>
    )
  },
  {
    field: 'ratio5d',
    headerName: '5D Ratio',
    width: 82,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => {
      let style = { ...cellBaseStyle, fontWeight: 500 };
      if (params.value >= 2.0) {
        style = { ...style, backgroundColor: '#c6efce', color: '#004d00' };
      } else if (params.value <= 0.5) {
        style = { ...style, backgroundColor: '#ffc7ce', color: '#800000' };
      }
      return (
        <div style={style}>{(params.value ?? 0).toFixed(2)}</div>
      );
    }
  },
  {
    field: 'ratio10d',
    headerName: '10D Ratio',
    width: 82,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => {
      let style = { ...cellBaseStyle, fontWeight: 500 };
      if (params.value >= 2.0) {
        style = { ...style, backgroundColor: '#c6efce', color: '#004d00' };
      } else if (params.value <= 0.5) {
        style = { ...style, backgroundColor: '#ffc7ce', color: '#800000' };
      }
      return (
        <div style={style}>{(params.value ?? 0).toFixed(2)}</div>
      );
    }
  },
  {
    field: 'bullishReversalCount',
    headerName: 'Bull Rev',
    width: 88,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={cellBaseStyle}>{params.value}</div>
    )
  },
  {
    field: 'strongCloseUpCount',
    headerName: 'SC Up',
    width: 95,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={getStrongCloseColor(params, 'up')}>{params.value}</div>
    )
  },
  {
    field: 'strongCloseUpRatio',
    headerName: 'SC Up %',
    width: 95,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={cellBaseStyle}>{((params.value ?? 0) * 100).toFixed(2)}%</div>
    )
  },
  {
    field: 'strongCloseDownCount',
    headerName: 'SC Dn',
    width: 95,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={getStrongCloseColor(params, 'down')}>{params.value}</div>
    )
  },
  {
    field: 'strongCloseDownRatio',
    headerName: 'SC Dn %',
    width: 95,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={cellBaseStyle}>{((params.value ?? 0) * 100).toFixed(2)}%</div>
    )
  },
  {
    field: 'strongStartCount',
    headerName: 'Strong Start',
    width: 92,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={getStrongStartColor(params)}>{params.value ?? 0}</div>
    )
  },
  {
    field: 'strongStartRatio',
    headerName: 'SS %',
    width: 82,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    valueGetter: (_value, row) => row?.strongStartRatio ?? (row?.totalStocks > 0 ? (row?.strongStartCount ?? 0) / row.totalStocks : 0),
    renderCell: (params) => (
      <div style={cellBaseStyle}>{((params.value ?? 0) * 100).toFixed(2)}%</div>
    )
  },
  {
    field: 'gapUpCount',
    headerName: 'Gap Up',
    width: 78,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={cellBaseStyle}>{params.value ?? 0}</div>
    )
  },
  {
    field: 'gapUpRatio',
    headerName: 'Gap Up %',
    width: 82,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={cellBaseStyle}>{((params.value ?? 0) * 100).toFixed(2)}%</div>
    )
  },
  {
    field: 'gapDownCount',
    headerName: 'Gap Dn',
    width: 78,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={cellBaseStyle}>{params.value ?? 0}</div>
    )
  },
  {
    field: 'gapDownRatio',
    headerName: 'Gap Dn %',
    width: 82,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={cellBaseStyle}>{((params.value ?? 0) * 100).toFixed(2)}%</div>
    )
  },
  {
    field: 'dollarBOCount',
    headerName: '$',
    width: 75,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={cellBaseStyle}>{params.value}</div>
    )
  },
  {
    field: 'up25PctQuarter',
    headerName: 'Up 25% Q',
    width: 88,
    align: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'down25PctQuarter',
    headerName: 'Dn 25% Q',
    width: 88,
    align: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'up25PctMonth',
    headerName: 'Up 25% M',
    width: 85,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'down25PctMonth',
    headerName: 'Dn 25% M',
    width: 85,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'up50PctMonth',
    headerName: 'Up 50% M',
    width: 85,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'down50PctMonth',
    headerName: 'Dn 50% M',
    width: 85,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'up13Pct34d',
    headerName: 'Up 13% 34D',
    width: 88,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'down13Pct34d',
    headerName: 'Dn 13% 34D',
    width: 88,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'up8Pct5d',
    headerName: 'Up 8% 5D',
    width: 88,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'down8Pct5d',
    headerName: 'Dn 8% 5D',
    width: 88,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'up50RsCount',
    headerName: 'Up 50Rs',
    width: 88,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'up250Rs5dCount',
    headerName: '250Rs 5D',
    width: 92,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'up80Pct52WL',
    headerName: '80% 52WL',
    width: 92,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
  {
    field: 'up20Pct5d',
    headerName: 'Up 20% 5D',
    width: 88,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={getCellStyle(params.value, 10, 'up')}>{params.value}</div>
    )
  },
  {
    field: 'down20Pct5d',
    headerName: 'Dn 20% 5D',
    width: 88,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={getCellStyle(params.value, 10, 'down')}>{params.value}</div>
    )
  },
  {
    field: 'intentScoreUp',
    headerName: 'Intent Up',
    width: 92,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={getCellStyle(params.value, 5, 'up')}>{(params.value ?? 0).toFixed(2)}</div>
    )
  },
  {
    field: 'intentScoreDown',
    headerName: 'Intent Dn',
    width: 95,
    type: 'number',
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => (
      <div style={getCellStyle(params.value, 5, 'down')}>{(params.value ?? 0).toFixed(2)}</div>
    )
  },
  {
    field: 'totalStocks',
    headerName: 'Total',
    width: 85,
    align: 'center',
    headerAlign: 'center',
    renderCell: (params) => <div style={cellBaseStyle}>{params.value}</div>
  },
];

const chartViewColumns = [
  { value: 'fourPercentage', label: '4%' },
  { value: 'eightPercentage', label: '8%' },
  { value: 'twentyPercentage', label: '20%' },
  { value: 'fourPercentAndStrongClose', label: '4% & Strong Close' },
];

const MarketBreadthTable = () => {
  const dispatch = useDispatch();
  const isAuthenticated = Boolean(localStorage.getItem('token'));
  const breadthData = useSelector(state => state.marketBreadth.data);
  const [chartType, setChartType] = useState('tv');
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [showStockbeeInsights, setShowStockbeeInsights] = useState(false);

  const [percantageChange, setPercentageChange] = useState(chartViewColumns[0].value);

  const handlePercentageChange = (event) => {
    setPercentageChange(event.target.value);
  };

  const handleChange = (event) => {
    setChartType(event.target.value);
  };

  const [timeRange, setTimeRange] = useState('1Y'); // Default to 1 Year

  const handleTimeRangeChange = (event) => {
    setTimeRange(event.target.value);
  };

  useEffect(() => {
    dispatch(fetchMarketBreadth());
  }, [dispatch]);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);

  // Daily Sync — uses intraday API to get today's breadth without waiting for cron
  const handleDailySync = async () => {
    setIsSyncing(true);
    setSyncResult(null);
    try {
      const result = await dispatch(syncIntradayMarketBreadthData()).unwrap();
      setSyncResult(result?.stats ?? null);
    } catch (error) {
      console.error('Intraday sync failed:', error);
      setSyncResult({ error: true });
    } finally {
      setIsSyncing(false);
    }
  };

  // Full/incremental sync via historical API (kept for manual use if needed)
  const handleSync = async (fullSync) => {
    setIsSyncing(true);
    try {
      await dispatch(syncMarketBreadthData(fullSync)).unwrap();
    } catch (error) {
      console.error('Sync failed:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  // Helper to filter data based on time range
  const filterDataByRange = (data, range) => {
    if (!data || data.length === 0) return { filtered: [], startDate: null };
    if (range === 'All') return { filtered: data, startDate: data[0].date };

    const now = moment();
    let subtractAmount = 0;
    let subtractUnit = 'months';

    switch (range) {
      case '1M': subtractAmount = 1; break;
      case '3M': subtractAmount = 3; break;
      case '6M': subtractAmount = 6; break;
      case '1Y': subtractAmount = 1; subtractUnit = 'years'; break;
      case '2Y': subtractAmount = 2; subtractUnit = 'years'; break;
      default: return { filtered: data, startDate: data[0].date };
    }

    const cutoffDate = now.clone().subtract(subtractAmount, subtractUnit);
    const filtered = data.filter(item => moment(item.date).isSameOrAfter(cutoffDate));
    // For TV chart, we want the visible start date to be the cutoff date formatted YYYY-MM-DD
    const startDate = cutoffDate.format('YYYY-MM-DD');
    return { filtered, startDate };
  };

  const enrichedBreadthData = useMemo(
    () => enrichMarketBreadthWithCycles(breadthData),
    [breadthData]
  );

  const { filtered: filteredBreadthData, startDate: visibleStartDate } = filterDataByRange(enrichedBreadthData, timeRange);

  const monthOptions = useMemo(() => {
    const map = new Map();
    filteredBreadthData.forEach((item) => {
      if (!item?.date) return;
      const dateStr = typeof item.date === 'string' ? item.date.split('T')[0] : moment(item.date).format('YYYY-MM-DD');
      const monthKey = dateStr.slice(0, 7);
      if (!map.has(monthKey)) {
        map.set(monthKey, {
          key: monthKey,
          label: moment(monthKey, 'YYYY-MM').format('MMM YYYY'),
          count: 0,
        });
      }
      map.get(monthKey).count += 1;
    });
    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  }, [filteredBreadthData]);

  const activeMonth = useMemo(() => {
    if (selectedMonth === 'ALL' || selectedMonth === 'RECENT') return selectedMonth;
    if (selectedMonth && monthOptions.some((m) => m.key === selectedMonth)) {
      return selectedMonth;
    }
    if (monthOptions[0] && monthOptions[0].count < 5 && filteredBreadthData.length > monthOptions[0].count) {
      return 'RECENT';
    }
    return monthOptions[0]?.key || 'ALL';
  }, [selectedMonth, monthOptions, filteredBreadthData.length]);

  const monthFilteredData = useMemo(() => {
    if (activeMonth === 'ALL') return filteredBreadthData;
    if (activeMonth === 'RECENT') return filteredBreadthData.slice(0, 30);
    return filteredBreadthData.filter((item) => {
      if (!item?.date) return false;
      const dateStr = typeof item.date === 'string' ? item.date.split('T')[0] : moment(item.date).format('YYYY-MM-DD');
      return dateStr.startsWith(activeMonth);
    });
  }, [filteredBreadthData, activeMonth]);

  // Rows for DataGrid (Table) - Grouped by selectable month
  const rows = monthFilteredData.map((item, index) => ({
    id: item.date || index,
    ...item,
  }));

  const chartPaper = (
    <Paper sx={{ p: 3, mb: 4, borderRadius: 2, boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
      {chartType === 'mui' ? (
        <>
          <Box sx={{ mb: 4 }}>
            <MarketBreadthBarChart
              data={filteredBreadthData}
              seriesKey="up4Percent"
              chartTitle="Market Breadth: Stocks Up ≥ 4% (Daily)"
              barColor="green"
            />
          </Box>
          <Box>
            <MarketBreadthBarChart
              data={filteredBreadthData}
              seriesKey="down4Percent"
              chartTitle="Market Breadth: Stocks Down ≥ 4% (Daily)"
              barColor="red"
            />
          </Box>
        </>
      ) : chartType === 'combined' ? (
        <Box sx={{ height: 550 }}>
          <CombinedMarketBreadthChart data={filteredBreadthData} field={percantageChange} />
        </Box>
      ) : (
        <Box sx={{ height: isAuthenticated ? 600 : 520 }}>
          {/* Pass FULL breadthData to TV chart so all data is loaded, 
             but pass visibleStartDate to set the initial zoom */}
          <BreadthTwoPaneChart
            data={breadthData}
            field={percantageChange}
            visibleStartDate={visibleStartDate}
          />
        </Box>
      )}
    </Paper>
  );

  const tablePaper = (
    <Paper
      sx={{
        height: activeMonth === 'ALL' ? (isAuthenticated ? 800 : 680) : 'auto',
        mb: 4,
        borderRadius: 2.5,
        border: '1px solid #e2e8f0',
        boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)',
        overflow: 'hidden',
        bgcolor: '#fff',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Selectable Month Bar (available for both logged-in & public views) */}
      {monthOptions.length > 0 && (
        <Box
          sx={{
            px: 2,
            py: 1.25,
            borderBottom: '1px solid #e2e8f0',
            bgcolor: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            overflowX: 'auto',
            flexShrink: 0,
            '&::-webkit-scrollbar': { height: 5 },
            '&::-webkit-scrollbar-thumb': { bgcolor: '#cbd5e1', borderRadius: 99 },
          }}
        >
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.6, mr: 0.5, whiteSpace: 'nowrap' }}
          >
            View:
          </Typography>
          <Box
            onClick={() => setSelectedMonth('RECENT')}
            sx={{
              px: 1.5,
              py: 0.45,
              borderRadius: 99,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              fontSize: '0.76rem',
              fontWeight: activeMonth === 'RECENT' ? 700 : 500,
              bgcolor: activeMonth === 'RECENT' ? '#0f172a' : '#fff',
              color: activeMonth === 'RECENT' ? '#fff' : '#334155',
              border: '1px solid',
              borderColor: activeMonth === 'RECENT' ? '#0f172a' : '#e2e8f0',
              transition: 'all 0.15s ease',
              '&:hover': {
                borderColor: '#0f172a',
                color: activeMonth === 'RECENT' ? '#fff' : '#0f172a',
              },
            }}
          >
            Recent (30D)
          </Box>
          <Box
            onClick={() => setSelectedMonth('ALL')}
            sx={{
              px: 1.5,
              py: 0.45,
              borderRadius: 99,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              fontSize: '0.76rem',
              fontWeight: activeMonth === 'ALL' ? 700 : 500,
              bgcolor: activeMonth === 'ALL' ? '#0f172a' : '#fff',
              color: activeMonth === 'ALL' ? '#fff' : '#334155',
              border: '1px solid',
              borderColor: activeMonth === 'ALL' ? '#0f172a' : '#e2e8f0',
              transition: 'all 0.15s ease',
              '&:hover': {
                borderColor: '#0f172a',
                color: activeMonth === 'ALL' ? '#fff' : '#0f172a',
              },
            }}
          >
            All ({filteredBreadthData.length})
          </Box>
          {monthOptions.map((m) => {
            const isSelected = activeMonth === m.key;
            return (
              <Box
                key={m.key}
                onClick={() => setSelectedMonth(m.key)}
                sx={{
                  px: 1.5,
                  py: 0.45,
                  borderRadius: 99,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  fontSize: '0.76rem',
                  fontWeight: isSelected ? 700 : 500,
                  bgcolor: isSelected ? '#0f172a' : '#fff',
                  color: isSelected ? '#fff' : '#334155',
                  border: '1px solid',
                  borderColor: isSelected ? '#0f172a' : '#e2e8f0',
                  transition: 'all 0.15s ease',
                  '&:hover': {
                    borderColor: '#0f172a',
                    color: isSelected ? '#fff' : '#0f172a',
                  },
                }}
              >
                {m.label} ({m.count})
              </Box>
            );
          })}
        </Box>
      )}
      <DataGrid
        rows={rows}
        autoHeight={activeMonth !== 'ALL'}
        hideFooter={activeMonth !== 'ALL'}
        rowHeight={42}
        columnHeaderHeight={46}
        columns={columns.map(c => ({
          ...c,
          headerClassName:
            ['thrustDay', 'regimeRead', 'up4Percent', 'down4Percent', 'ratio5d', 'ratio10d', 'up25PctQuarter', 'down25PctQuarter', 'bullishReversalCount', 'dollarBOCount', 'strongStartCount', 'strongCloseUpCount', 'strongCloseUpRatio', 'strongCloseDownCount', 'strongCloseDownRatio'].includes(c.field) ? 'primary-header' :
              ['up25PctMonth', 'down25PctMonth', 'up50PctMonth', 'down50PctMonth', 'up13Pct34d', 'down13Pct34d'].includes(c.field) ? 'secondary-header' :
                'study-header' // Default to study-header for remaining
        }))}
        columnGroupingModel={[
          {
            groupId: 'primary_group',
            headerName: 'Primary Breadth Indicators',
            headerClassName: 'primary-header-group',
            headerAlign: 'center',
            children: [
              { field: 'thrustDay' },
              { field: 'regimeRead' },
              { field: 'up4Percent' },
              { field: 'down4Percent' },
              { field: 'ratio5d' },
              { field: 'ratio10d' },
              { field: 'bullishReversalCount' },
              { field: 'dollarBOCount' },
              { field: 'strongCloseUpCount' },
              { field: 'strongCloseUpRatio' },
              { field: 'strongCloseDownCount' },
              { field: 'strongCloseDownRatio' },
              { field: 'strongStartCount' },
              { field: 'strongStartRatio' },
              { field: 'gapUpCount' },
              { field: 'gapUpRatio' },
              { field: 'gapDownCount' },
              { field: 'gapDownRatio' },
              { field: 'up25PctQuarter' },
              { field: 'down25PctQuarter' },
            ],
          },
          {
            groupId: 'secondary_group',
            headerName: 'Secondary Breadth Indicators',
            headerClassName: 'secondary-header-group',
            headerAlign: 'center',
            children: [
              { field: 'up25PctMonth' },
              { field: 'down25PctMonth' },
              { field: 'up50PctMonth' },
              { field: 'down50PctMonth' },
              { field: 'up13Pct34d' },
              { field: 'down13Pct34d' },
            ],
          },
          {
            groupId: 'study_group',
            headerName: 'Study',
            headerClassName: 'study-header-group',
            headerAlign: 'center',
            children: [
              { field: 'up8Pct5d' },
              { field: 'down8Pct5d' },
              { field: 'up50RsCount' },
              { field: 'up250Rs5dCount' },
              { field: 'up80Pct52WL' },
              { field: 'down80Pct52WH' },
              { field: 'totalStocks' },
            ],
          },
        ]}
        initialState={{
          pagination: { paginationModel: { pageSize: 31 } },
        }}
        pageSizeOptions={[15, 25, 31, 50, 100]}
        disableRowSelectionOnClick
        sx={{
          border: 0,
          '& .primary-header-group': { backgroundColor: '#f8fafc', color: '#0f172a', fontWeight: 700, borderRight: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0' },
          '& .primary-header': { backgroundColor: '#ffffff', color: '#334155', fontWeight: 600, borderRight: '1px solid #f1f5f9', borderBottom: '1px solid #e2e8f0' },
          '& .secondary-header-group': { backgroundColor: '#f8fafc', color: '#0f172a', fontWeight: 700, borderRight: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0' },
          '& .secondary-header': { backgroundColor: '#ffffff', color: '#334155', fontWeight: 600, borderRight: '1px solid #f1f5f9', borderBottom: '1px solid #e2e8f0' },
          '& .study-header-group': { backgroundColor: '#f8fafc', color: '#0f172a', fontWeight: 700, borderBottom: '1px solid #e2e8f0' },
          '& .study-header': { backgroundColor: '#ffffff', color: '#334155', fontWeight: 600, borderRight: '1px solid #f1f5f9', borderBottom: '1px solid #e2e8f0' },

          '& .MuiDataGrid-columnHeaderTitle': {
            whiteSpace: 'normal',
            lineHeight: '1.2',
            textAlign: 'center',
            fontWeight: 'bold',
          },
          '& .MuiDataGrid-columnHeader': { // Center alignment container
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          },
          '& .MuiDataGrid-cell': {
            borderBottom: '1px solid #f1f5f9',
            borderRight: '1px solid #f8fafc',
            padding: 0,
          },
          '& .MuiDataGrid-row:nth-of-type(even)': {
            backgroundColor: '#fafbfc',
          },
          '& .MuiDataGrid-row:hover': {
            backgroundColor: '#f1f5f9',
          },
          '& .MuiDataGrid-footerContainer': {
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
          }
        }}
      />
    </Paper>
  );

  return (
    <Box sx={{ width: '100%', paddingTop: '20px', pb: 4, bgcolor: '#f8f9fa', minHeight: '100vh' }}>
      <Box sx={{ maxWidth: 1400, margin: 'auto', p: 3 }}>

        {/* Header Section */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h5" sx={{ fontWeight: 600, color: '#1a1a1a' }}>
            Market Breadth
          </Typography>
          {isAuthenticated && (
            <Box sx={{ display: 'flex', gap: 2, color: '#1a1a1a' }}>
              <Button
                color="primary"
                sx={{ color: '#1a1a1a', border: "1px solid #d6d6d6", minWidth: 120 }}
                onClick={handleDailySync}
                disabled={isSyncing}
              >
                {isSyncing ? 'Syncing...' : 'Daily Sync'}
              </Button>
              <Button
                color="primary"
                sx={{ color: '#1a1a1a', border: "1px solid #d6d6d6", minWidth: 120 }}
                onClick={() => handleSync(false)}
                disabled={isSyncing}
              >
                {isSyncing ? 'Syncing...' : 'Sync Missing'}
              </Button>
              {syncResult && !syncResult.error && (
                <Typography variant="caption" sx={{ color: '#388e3c', alignSelf: 'center', fontWeight: 600 }}>
                  ↑ {syncResult.up} &nbsp; ↓ {syncResult.down} &nbsp; / {syncResult.total}
                </Typography>
              )}
              {syncResult?.error && (
                <Typography variant="caption" sx={{ color: '#d32f2f', alignSelf: 'center' }}>
                  Sync failed
                </Typography>
              )}
              {/* Time Range Selector */}
              <FormControl size="small" sx={{ minWidth: 120, bgcolor: 'white' }}>
                <InputLabel sx={commonInputLabelSx}>Time Range</InputLabel>
                <Select
                  value={timeRange}
                  label="Time Range"
                  onChange={handleTimeRangeChange}
                  sx={commonSelectSx}
                >
                  <MenuItem value="1M">1 Month</MenuItem>
                  <MenuItem value="3M">3 Months</MenuItem>
                  <MenuItem value="6M">6 Months</MenuItem>
                  <MenuItem value="1Y">1 Year</MenuItem>
                  <MenuItem value="2Y">2 Years</MenuItem>
                  <MenuItem value="All">All Time</MenuItem>
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 150, bgcolor: 'white' }}>
                <InputLabel sx={commonInputLabelSx}>Chart View</InputLabel>
                <Select
                  value={chartType}
                  label="Chart View"
                  onChange={handleChange}
                  sx={commonSelectSx}
                >
                  <MenuItem value="mui">MUI Charts</MenuItem>
                  <MenuItem value="tv">TradingView</MenuItem>
                  <MenuItem value="combined">Combined</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 180, bgcolor: 'white' }}>
                <InputLabel sx={commonInputLabelSx}>Per Change</InputLabel>
                <Select
                  value={percantageChange}
                  label="Per Change"
                  onChange={handlePercentageChange}
                  sx={commonSelectSx}
                >
                  {
                    chartViewColumns.map((option) => {
                      return (
                        <MenuItem key={option.value} value={option.value}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <ArrowUpward fontSize="small" sx={{ color: 'green' }} />
                            <Typography variant="body2" sx={{ fontWeight: 'bold' }}>{option.label}</Typography>
                          </Box>
                        </MenuItem>
                      )
                    })
                  }
                </Select>
              </FormControl>
            </Box>
          )}
        </Box>

        {isAuthenticated ? (
          <>
            {chartPaper}
            {tablePaper}

            {/* Insights Section (Foldable, closed by default) */}
            <Paper sx={{ p: 3, bgcolor: '#fff', borderRadius: 2, borderLeft: '4px solid #000', boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
              <Box
                onClick={() => setShowStockbeeInsights((prev) => !prev)}
                sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', mb: showStockbeeInsights ? 2 : 0 }}
              >
                <Typography variant="h6" sx={{ fontWeight: 600, color: '#000' }}>
                  Market Insights (Stockbee)
                </Typography>
                <IconButton size="small">
                  {showStockbeeInsights ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                </IconButton>
              </Box>
              <Collapse in={showStockbeeInsights}>
                <Box component="ul" sx={{ m: 0, pl: 2, '& li': { mb: 1, color: '#444', lineHeight: 1.6 } }}>
                  <li>You can miss few % points. Waiting for green is confirmation but can be late. Dollar cost averaging down may be one way to handle.</li>
                  <li>Readings below 20 lead to bottoms.</li>
                  <li>Extremely positive/negative breadth is used for market timing.</li>
                  <li>If you see major breadth deterioration and series of 700 plus days on 4% plus down then it is likely to develop into larger correction.</li>
                  <li>Signs of extreme bearishness in Primary indicator. If I see number of stocks up 25% in Q below 300 I will be bullish. At the moment not enough bearishness.</li>
                  <li>Yes. Abnormal strength tends to resolve in consolidation or pullback.</li>
                  <li>Excessively positive breadth is not immediately bearish. Unlikely excessively bearish breadth, which gives very good signal on bullish side , excessive positive has no good signalling record.</li>
                  <li>Extremely bearish breadth = bullish and start of a bounce or bottom. Short term extremely bullish breadth = pullback. For tops there are no reliable indicators as it is gradual process. I look for extremes in breadth on any time frames to reduce or add risks. Rest of the time breadth is not much useful.</li>
                  <li>Strong closes are inherently asymmetrical. Down days (panic selling) naturally close near their lows much more frequently (~70% baseline) than up days close near their highs (~55% baseline). True downside extremes require a &gt; 80% strong close down ratio.</li>
                  <li>Model book data collection: where do moves start from, how do they start, what is the first day move magnitude, how long they last, how much they move in that period, what capitalization, which sectors and so on.</li>
                  <li>A well defined setup will tell you: what kind of stock or etf or instrument to buy, why, where to buy it, how much to buy, where to put stops, where to exit, what kind of profit can you expect with this kind of setup, how many trades can you expect with this setup, what overall market conditions favor this setup, When should you not trade this setup, when should you risk less or more.</li>
                  <li>Study last weeks 8% up, got some ants setup, so tracking 2 weeks of 8% up in 5 days stocks can give u more ants setup and understand the market direction better. YTD stocks are getting ants setups.</li>
                </Box>
              </Collapse>
            </Paper>

            {/* Situational Awareness Insights */}
            <SAInsights />
          </>
        ) : (
          <>
            {tablePaper}
            {chartPaper}
          </>
        )}

      </Box>
    </Box>
  );
};

export default MarketBreadthTable;
