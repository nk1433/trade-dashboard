import React, { useState, useMemo, useEffect } from 'react';
import { Box, IconButton, Tooltip, Snackbar, Alert, Typography, Popover, Button, Chip, Drawer, Tabs, Tab, TextField, Divider, Select, MenuItem } from '@mui/material';
import { DataGrid, GridLogicOperator, useGridApiRef } from '@mui/x-data-grid';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import InputAdornment from '@mui/material/InputAdornment';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';
import { updatePaperHoldingsLTP, executePaperOrder, updatePaperHoldingAsync } from '../../Store/paperTradeSlice';
import { formatToIndianUnits } from '../../utils';
import { matchesScriptQuery } from '../../utils/symbolSearch';
import universe from '../../index/universe.json';
import OrderPanel from './OrderPanel';
import TradingViewFinancialsWidget from '../molicules/TradingViewFinancialsWidget';
import FlagMenu from './FlagMenu';

const UP_COLOR = '#26a69a'; // Lighter Teal/Green
const DOWN_COLOR = '#ef5350'; // Lighter Red

const columnMapping = {
  Flag: 'flag',
  LTP: 'ltp',
  SL: 'sl',
  Shares: 'maxShareToBuy',
  'Max Alloc': 'maxAllocationPercentage',
  'R-vol % / 21 D': 'relativeVolumePercentage',
  'Vol % (1W)': 'weeklyVolumePercentage',
  'Gap %': 'gapPercentage',
  'Strong Start': 'strongStart',
  'Strict Strong Start': 'strictStrongStart',
  Size: 'allocPer',
  Risk: 'riskPercentage',
  BarClosingStrength: 'barClosingStrength',
  'Change %': 'changePercentage',
  'Price Change': 'priceChange',
  'Loss': 'lossInMoney',
  'avgValueVolume21d': 'avgValueVolume21d',
  currentMinuteVolume: 'currentMinuteVolume',
  'Move Value (Cr)': 'tradedValue',
  'Scan Time': 'scanTime',
};

const initialfilterModel = {
  items: [],
  logicOperator: GridLogicOperator.And,
};

const WatchList = ({
  scripts,
  type = 'dashboard',
  visibleColumns,
  onRowClick,
  compact = false,
  flaggedStocks = {},
  onFlagChange,
  selectedRowId
}) => {
  const [filterModel, setFilterModel] = useState(initialfilterModel);
  const [searchQuery, setSearchQuery] = useState('');
  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 25 });
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [orderPanelOpen, setOrderPanelOpen] = useState(false);
  const [selectedScript, setSelectedScript] = useState(null);

  // Info Popover State
  const [infoAnchorEl, setInfoAnchorEl] = useState(null);
  const [hoveredSymbol, setHoveredSymbol] = useState(null);

  const apiRef = useGridApiRef();

  // Manage Position Drawer state
  const [manageDrawerOpen, setManageDrawerOpen] = useState(false);
  const [selectedHolding, setSelectedHolding] = useState(null);
  const [manageTab, setManageTab] = useState(0); // 0: Modify SL, 1: Add (Buy), 2: Sell / Exit, 3: Note

  // Tab 0: SL inputs
  const [newSlPrice, setNewSlPrice] = useState('');

  // Tab 1: Buy inputs
  const [buyQty, setBuyQty] = useState(1);
  const [buyPrice, setBuyPrice] = useState('');
  const [buyOrderType, setBuyOrderType] = useState('MARKET'); // MARKET / LIMIT
  const [buySlPrice, setBuySlPrice] = useState('');

  // Tab 2: Sell inputs
  const [sellQty, setSellQty] = useState(1);
  const [sellPrice, setSellPrice] = useState('');
  const [sellOrderType, setSellOrderType] = useState('MARKET'); // MARKET / LIMIT

  // Tab 3: Note input
  const [noteInput, setNoteInput] = useState('');

  const handleOpenManage = (row, initialTab = 0) => {
    setSelectedHolding(row);
    setNewSlPrice(row.sl || '');

    setBuyQty(1);
    setBuyPrice(row.ltp || '');
    setBuyOrderType('MARKET');
    setBuySlPrice(row.sl ? Number(row.sl).toFixed(2) : '');

    setSellQty(row.quantity || 1);
    setSellPrice(row.ltp || '');
    setSellOrderType('MARKET');

    setNoteInput(row.note || '');

    setManageTab(initialTab);
    setManageDrawerOpen(true);
  };

  const handleCloseManage = () => {
    setManageDrawerOpen(false);
    setSelectedHolding(null);
  };

  const handleManageSlSubmit = async () => {
    try {
      const action = await dispatch(updatePaperHoldingAsync({
        symbol: selectedHolding.symbol,
        sl: Number(newSlPrice)
      }));
      if (updatePaperHoldingAsync.fulfilled.match(action)) {
        setSnackbarMessage(`Stop Loss updated to ₹${Number(newSlPrice).toFixed(2)} for ${selectedHolding.symbol}`);
        setSnackbarOpen(true);
        handleCloseManage();
      } else {
        setSnackbarMessage(`Failed to update Stop Loss: ${action.payload || "Unknown error"}`);
        setSnackbarOpen(true);
      }
    } catch (err) {
      setSnackbarMessage(`Error: ${err.message}`);
      setSnackbarOpen(true);
    }
  };

  const handleManageNoteSubmit = async (overrideNote) => {
    try {
      const finalNote = (overrideNote !== undefined ? overrideNote : noteInput).trim();
      const action = await dispatch(updatePaperHoldingAsync({
        symbol: selectedHolding.symbol,
        note: finalNote
      }));
      if (updatePaperHoldingAsync.fulfilled.match(action)) {
        setNoteInput(finalNote);
        setSnackbarMessage(finalNote ? `Note saved for ${selectedHolding.symbol}` : `Note cleared for ${selectedHolding.symbol}`);
        setSnackbarOpen(true);
        handleCloseManage();
      } else {
        setSnackbarMessage(`Failed to save note: ${action.payload || "Unknown error"}`);
        setSnackbarOpen(true);
      }
    } catch (err) {
      setSnackbarMessage(`Error: ${err.message}`);
      setSnackbarOpen(true);
    }
  };

  const handleManageSellSubmit = async () => {
    try {
      const finalPrice = sellOrderType === 'MARKET' ? (selectedHolding.ltp || 0) : Number(sellPrice);
      const action = await dispatch(executePaperOrder({
        symbol: selectedHolding.symbol,
        quantity: Number(sellQty),
        price: finalPrice,
        type: 'SELL',
        timestamp: Date.now(),
        sl: selectedHolding.sl || 0,
        slPrice: selectedHolding.sl || 0,
        riskAmount: 0,
        riskPercentage: 0,
        slStrategy: 'custom',
        slPercentage: 0,
        risk: 0
      }));
      if (executePaperOrder.fulfilled.match(action)) {
        setSnackbarMessage(`Sold ${sellQty} shares of ${selectedHolding.symbol}`);
        setSnackbarOpen(true);
        handleCloseManage();
      } else {
        setSnackbarMessage(`Sell order failed: ${action.payload || "Unknown error"}`);
        setSnackbarOpen(true);
      }
    } catch (err) {
      setSnackbarMessage(`Error: ${err.message}`);
      setSnackbarOpen(true);
    }
  };

  // Keyboard navigation: Space to move to next row
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore if user is typing in an input
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName) || e.target.isContentEditable) return;

      if (e.code === 'Space') {
        e.preventDefault(); // Prevent page scroll
        if (!selectedRowId || !onRowClick) return;

        try {
          const sortedRowIds = apiRef.current.getSortedRowIds();
          const currentIndex = sortedRowIds.indexOf(selectedRowId);

          if (currentIndex !== -1) {
            let targetIndex = -1;

            if (e.shiftKey) {
              // Go backwards
              if (currentIndex > 0) targetIndex = currentIndex - 1;
            } else {
              // Go forwards
              if (currentIndex < sortedRowIds.length - 1) targetIndex = currentIndex + 1;
            }

            if (targetIndex !== -1) {
              const targetRowId = sortedRowIds[targetIndex];
              const targetRow = apiRef.current.getRow(targetRowId);
              if (targetRow) {
                onRowClick(targetRow);
                // Scroll to keep the newly selected row in view
                apiRef.current.scrollToIndexes({ rowIndex: targetIndex });
              }
            }
          }
        } catch (err) {
          console.warn("Could not navigate to next/prev row", err);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedRowId, onRowClick, apiRef]);

  const dispatch = useDispatch();
  const tradingMode = useSelector((state) => state.settings?.tradingMode || 'PAPER');
  const token = useSelector((state) => state.auth?.token);
  const { capital, holdings } = useSelector((state) => state.paperTrade || { capital: 1000000, holdings: [] });

  const totalCurrentValue = useMemo(() => holdings.reduce((acc, curr) => acc + (curr.currentValue || (curr.ltp * curr.quantity) || 0), 0), [holdings]);
  const totalPortfolioValue = capital + totalCurrentValue;

  const buyImpact = useMemo(() => {
    if (!selectedHolding) {
      return {
        currentQty: 0,
        currentAvg: 0,
        currentLtp: 0,
        existingSl: 0,
        addQty: 0,
        execPrice: 0,
        addCost: 0,
        newTotalQty: 0,
        newAvgPrice: 0,
        targetSl: 0,
        currentRisk: 0,
        currentRiskPercent: 0,
        addRisk: 0,
        addRiskPercent: 0,
        newTotalRisk: 0,
        newTotalRiskPercent: 0,
        riskDelta: 0,
        riskDeltaPercent: 0,
      };
    }

    const currentQty = Number(selectedHolding.quantity) || 0;
    const currentAvg = Number(selectedHolding.avgPrice) || 0;
    const currentLtp = Number(selectedHolding.ltp) || currentAvg;
    const existingSl = Number(selectedHolding.sl) || 0;

    const addQty = Number(buyQty) || 0;
    const execPrice = buyOrderType === 'MARKET' ? currentLtp : (Number(buyPrice) || currentLtp);
    const addCost = addQty * execPrice;
    const newTotalQty = currentQty + addQty;
    const newAvgPrice = newTotalQty > 0 ? (currentQty * currentAvg + addCost) / newTotalQty : currentAvg;

    const targetSl = buySlPrice !== '' ? Number(buySlPrice) : existingSl;
    const pfSize = totalPortfolioValue > 0 ? totalPortfolioValue : 100000;

    const currentRisk = existingSl > 0 && currentAvg > existingSl ? (currentAvg - existingSl) * currentQty : 0;
    const currentRiskPercent = (currentRisk / pfSize) * 100;

    const addRisk = targetSl > 0 && execPrice > targetSl ? (execPrice - targetSl) * addQty : 0;
    const addRiskPercent = (addRisk / pfSize) * 100;

    const newTotalRisk = targetSl > 0 && newAvgPrice > targetSl ? (newAvgPrice - targetSl) * newTotalQty : 0;
    const newTotalRiskPercent = (newTotalRisk / pfSize) * 100;

    const riskDelta = Math.max(0, newTotalRisk - currentRisk);
    const riskDeltaPercent = (riskDelta / pfSize) * 100;

    return {
      currentQty,
      currentAvg,
      currentLtp,
      existingSl,
      addQty,
      execPrice,
      addCost,
      newTotalQty,
      newAvgPrice,
      targetSl,
      currentRisk,
      currentRiskPercent,
      addRisk,
      addRiskPercent,
      newTotalRisk,
      newTotalRiskPercent,
      riskDelta,
      riskDeltaPercent,
    };
  }, [selectedHolding, buyQty, buyPrice, buyOrderType, buySlPrice, totalPortfolioValue]);

  const handleManageBuySubmit = async () => {
    try {
      const finalPrice = buyOrderType === 'MARKET' ? (selectedHolding.ltp || 0) : Number(buyPrice);
      const targetSl = buySlPrice !== '' ? Number(buySlPrice) : Number(selectedHolding.sl || 0);

      const action = await dispatch(executePaperOrder({
        symbol: selectedHolding.symbol,
        instrument_token: selectedHolding.instrument_token,
        quantity: Number(buyQty),
        price: finalPrice,
        order_type: buyOrderType,
        currentLtp: selectedHolding.ltp || 0,
        type: 'BUY',
        timestamp: Date.now(),
        sl: targetSl,
        slPrice: targetSl,
        riskAmount: Number(buyImpact.riskDelta.toFixed(2)),
        riskPercentage: Number(buyImpact.riskDeltaPercent.toFixed(2)),
        slStrategy: 'custom',
        slPercentage: targetSl > 0 && finalPrice > 0 ? ((Math.abs(finalPrice - targetSl) / finalPrice) * 100) : 0,
        risk: Number(buyImpact.riskDelta.toFixed(2))
      }));
      if (executePaperOrder.fulfilled.match(action)) {
        setSnackbarMessage(
          action.payload?.pending
            ? `Pending ${buyOrderType} buy order placed for ${selectedHolding.symbol} @ ₹${finalPrice}`
            : `Bought ${buyQty} shares of ${selectedHolding.symbol} (New total: ${buyImpact.newTotalQty} shares protected @ ₹${targetSl.toFixed(2)})`
        );
        setSnackbarOpen(true);
        handleCloseManage();
      } else {
        setSnackbarMessage(`Buy order failed: ${action.payload || "Unknown error"}`);
        setSnackbarOpen(true);
      }
    } catch (err) {
      setSnackbarMessage(`Error: ${err.message}`);
      setSnackbarOpen(true);
    }
  };

  const handleCloseSnackbar = (event, reason) => {
    if (reason === 'clickaway') {
      return;
    }
    setSnackbarOpen(false);
  };

  // Update Paper Holdings LTP whenever scripts change
  useEffect(() => {
    if (scripts) {
      const ltpMap = {};
      Object.values(scripts).forEach(script => {
        ltpMap[script.symbol] = script.ltp;
      });
      dispatch(updatePaperHoldingsLTP(ltpMap));
    }
  }, [scripts, dispatch]);

  const columnsConfig = useMemo(() => ({
    dashboard: [
      {
        field: "flag",
        headerName: "", // Icon only header? Or empty
        width: 40, // Reduced from 50
        renderCell: (params) => {
          const symbol = params.row.symbol;
          const currentFlags = flaggedStocks[symbol] || [];

          /* 
             Handle Flag Change:
             We need to update the parent state.
             We prevent row click propagation.
          */
          const handleFlagChange = (color) => {
            if (onFlagChange) {
              onFlagChange(symbol, color);
            }
          };

          return (
            <Box onClick={(e) => e.stopPropagation()}>
              <FlagMenu
                currentFlags={currentFlags}
                onFlagChange={handleFlagChange}
              />
            </Box>
          );
        }
      },
      {
        field: "scriptName",
        headerName: "Script",
        width: 270, // This will be overridden by compact mode in makeColumns
        renderCell: (params) => {
          const isUp = params.row.isUpDay;
          const color = isUp ? UP_COLOR : DOWN_COLOR;

          // Copy to clipboard handler
          const handleCopy = (e) => {
            e.stopPropagation(); // prevent row select on click
            navigator.clipboard.writeText(params.row.symbol)
              .then(() => { /* optionally show a success message */ })
              .catch(() => { /* optionally handle errors */ });
          };

          const isStrictStrongStart = Boolean(params.row.strictStrongStart);
          const isStrongStart = Boolean(params.row.strongStart || isStrictStrongStart);

          return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              {isStrongStart && (
                <Tooltip title={isStrictStrongStart ? 'Strict Strong Start (Low ≥ Open)' : 'Strong Start (Low within 1% of Open)'} arrow>
                  <Box
                    component="span"
                    sx={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      flexShrink: 0,
                      bgcolor: isStrictStrongStart ? '#16a34a' : '#4ade80',
                      boxShadow: isStrictStrongStart ? '0 0 0 2px rgba(22, 163, 74, 0.22)' : 'none',
                    }}
                  />
                </Tooltip>
              )}
              <span style={{
                fontSize: compact ? '0.75rem' : 'inherit',
                fontWeight: compact ? 500 : 'inherit',
                textDecoration: params.row.trendIntensity > 1.05 ? 'underline' : 'none'
              }}>{params.row.symbol}</span>
              <Tooltip title="Copy script name">
                <IconButton
                  size="small"
                  onClick={handleCopy}
                  aria-label="copy script name"
                >
                  <ContentCopyIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          );
        },
      },

      { field: "barClosingStrength", headerName: "Closing Strength %", type: 'number', width: 85 }, // Set specific width
      {
        field: "changePercentage",
        headerName: "Change %",
        width: 65, // slightly adjusted
        renderCell: (params) => {
          const isUp = params.row.isUpDay;
          const color = isUp ? UP_COLOR : DOWN_COLOR;
          const value = params.value != null ? Number(params.value).toFixed(2) : '-';

          return <span style={{ color }}>{value}</span>;
        }
      },
      {
        field: "priceChange",
        headerName: "Change",
        width: 65, // slightly adjusted
        renderCell: (params) => {
          const value = params.value;
          const color = value > 0 ? UP_COLOR : DOWN_COLOR;
          const displayValue = value != null ? Number(value).toFixed(2) : '-';

          return <span style={{ color }}>{displayValue}</span>;
        }
      },
      {
        field: "relativeVolumePercentage",
        headerName: "R-vol % / 21 D",
        width: 95,
        type: 'number',
        valueGetter: (_v, row) => {
          const n = parseFloat(row?.relativeVolumePercentage);
          return Number.isFinite(n) ? n : 0;
        },
        renderCell: (params) => {
          const val = Number(params.value) || 0;
          const color = val >= 100 ? '#16a34a' : val >= 50 ? '#18181b' : '#71717a';
          return <span style={{ color, fontWeight: val >= 50 ? 600 : 400 }}>{val.toFixed(1)}%</span>;
        }
      },
      {
        field: "weeklyVolumePercentage",
        headerName: "Vol % (1W)",
        width: 95,
        type: 'number',
        valueGetter: (_v, row) => {
          const n = parseFloat(row?.weeklyVolumePercentage);
          return Number.isFinite(n) ? n : 0;
        },
        renderCell: (params) => {
          const val = Number(params.value) || 0;
          const color = val >= 100 ? '#16a34a' : val >= 50 ? '#18181b' : '#71717a';
          return <span style={{ color, fontWeight: val >= 50 ? 600 : 400 }}>{val.toFixed(1)}%</span>;
        }
      },
      {
        field: "gapPercentage",
        headerName: "Gap %",
        renderCell: (params) => {
          const gapupPer = params.row.gapPercentage;
          const color = gapupPer > 0 ? UP_COLOR : DOWN_COLOR;

          return <span style={{ color }}>{params.value}</span>;
        }
      },
      {
        field: "currentMinuteVolume",
        headerName: "Volume ROC %",
        width: 130,
        renderCell: (params) => {
          const color = params.value > 0 ? UP_COLOR : DOWN_COLOR;
          return <span style={{ color }}>{params.value?.toFixed(2)}</span>;
        }
      },
      {
        field: "strongStart",
        headerName: "Strong Start",
        renderCell: (params) => <>{params.row.strongStart ? "Yes" : "-"}</>,
      },
      {
        field: "strictStrongStart",
        headerName: "Strict Strong Start",
        renderCell: (params) => <>{params.row.strictStrongStart ? "Yes" : "-"}</>,
      },
      { field: "sl", headerName: "SL" },
      { field: "maxShareToBuy", headerName: "Shares" },
      { field: "maxAllocationPercentage", headerName: "Max Alloc" },
      { field: "lossInMoney", headerName: "Loss" },
      {
        field: "ltp",
        headerName: "LTP",
        renderCell: (params) => {
          const isUp = params.row.isUpDay;
          const color = isUp ? UP_COLOR : DOWN_COLOR;
          const value = params.value != null ? Number(params.value).toFixed(2) : '-';

          return <span style={{ color }}>{value}</span>;
        },
      },
      {
        field: "avgValueVolume21d",
        headerName: "Avg Value Vol (21 D)",
        width: 150,
        type: 'number',
        valueGetter: (_v, row) => {
          const n = parseFloat(row?.avgValueVolume21d);
          return Number.isFinite(n) ? n : 0;
        },
        renderCell: (params) => {
          return <span>{formatToIndianUnits(params.value)}</span>;
        }
      },
      {
        field: "tradedValue",
        headerName: "Move Value (Cr)",
        width: 120,
        renderCell: (params) => {
          const val = params.value;
          return <span>{val > 0 ? val.toFixed(2) : '-'}</span>;
        }
      },
      {
        field: "scanTime",
        headerName: "Scan Time",
        width: 90,
        type: 'number',
        valueGetter: (_value, row) => {
          if (!row?.scanTime) return null;
          const d = new Date(row.scanTime);
          if (Number.isNaN(d.getTime())) return null;
          return d.getHours() * 100 + d.getMinutes();
        },
        renderCell: (params) => {
          if (params.value == null) return <span>-</span>;
          const hh = String(Math.floor(params.value / 100)).padStart(2, '0');
          const mm = String(params.value % 100).padStart(2, '0');
          return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{hh}:{mm}</span>;
        }
      },
      { field: "sector", headerName: "Sector", width: 160 },
      { field: "industry", headerName: "Industry", width: 180 },
    ],
    // Holdings columns
    holdings: [
      {
        field: "symbol",
        headerName: "Company",
        width: 150,
        renderCell: (params) => (
          <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%' }}>
            <Typography variant="body2" sx={{ fontWeight: 500, lineHeight: 1.2 }}>
              {params.value}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
              {params.row.quantity} • Avg. ₹{params.row.avgPrice?.toFixed(2)}
            </Typography>
          </Box>
        ),
      },
      {
        field: "ltp",
        headerName: "Market Price",
        type: 'number',
        width: 120,
        renderCell: (params) => (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            <Typography variant="body2" sx={{ fontWeight: 400 }}>
              ₹{params.value?.toFixed(2)}
            </Typography>
          </Box>
        ),
      },
      {
        field: "pnl",
        headerName: "Returns (%)",
        width: 140,
        renderCell: (params) => {
          const invested = params.row.invested || (params.row.avgPrice * params.row.quantity);
          const currentVal = params.row.currentValue || (params.row.ltp * params.row.quantity);
          const pnl = currentVal - invested;
          const pnlPercentage = invested > 0 ? (pnl / invested) * 100 : 0;
          const isProfit = pnl >= 0;
          return (
            <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-end', height: '100%' }}>
              <Typography variant="body2" sx={{ fontWeight: 400, color: isProfit ? UP_COLOR : DOWN_COLOR }}>
                {isProfit ? '+' : ''}₹{formatToIndianUnits(pnl)}
              </Typography>
              <Typography variant="caption" sx={{ fontSize: '0.7rem', color: isProfit ? UP_COLOR : DOWN_COLOR }}>
                ({pnlPercentage.toFixed(2)}%)
              </Typography>
            </Box>
          );
        },
      },
      {
        field: "currentValue",
        headerName: "Current / Alloc",
        width: 140,
        renderCell: (params) => {
          const currentVal = params.row.currentValue || (params.row.ltp * params.row.quantity);
          return (
            <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-end', height: '100%' }}>
              <Typography variant="body2" sx={{ fontWeight: 400 }}>
                ₹{formatToIndianUnits(currentVal)}
              </Typography>
            </Box>
          );
        }
      },
      {
        field: "risk",
        headerName: "Risk / SL",
        width: 140,
        renderCell: (params) => {
          const risk = params.row.sl ? (params.row.avgPrice - params.row.sl) * params.row.quantity : null;
          const hasRisk = risk > 0;
          const color = hasRisk ? DOWN_COLOR : 'inherit';
          const riskPercentage = risk !== null && totalPortfolioValue > 0 ? (risk / totalPortfolioValue) * 100 : null;
          const slPercentage = params.row.sl && params.row.avgPrice ? ((params.row.avgPrice - params.row.sl) / params.row.avgPrice) * 100 : null;

          return (
            <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-end', height: '100%' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {riskPercentage !== null && (
                  <Typography variant="caption" sx={{ fontSize: '0.65rem', color: color, bgcolor: hasRisk ? '#fef2f2' : 'transparent', px: 0.5, py: 0.2, borderRadius: 1, fontWeight: 600 }}>
                    {riskPercentage.toFixed(2)}%
                  </Typography>
                )}
                <Typography variant="body2" sx={{ fontWeight: 400, color: color }}>
                  {risk !== null ? `₹${formatToIndianUnits(risk)}` : '-'}
                </Typography>
              </Box>
              {params.row.sl > 0 && (
                <Typography variant="caption" sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>
                  SL: ₹{params.row.sl.toFixed(2)} {slPercentage !== null && `(${slPercentage.toFixed(2)}%)`}
                </Typography>
              )}
            </Box>
          );
        }
      },
      {
        field: "note",
        headerName: "Note",
        width: 160,
        sortable: false,
        renderCell: (params) => {
          const noteText = params.row.note || '';
          return (
            <Box
              onClick={(e) => {
                e.stopPropagation();
                handleOpenManage(params.row, 3);
              }}
              sx={{
                display: 'flex',
                alignItems: 'center',
                height: '100%',
                width: '100%',
                cursor: 'pointer',
              }}
            >
              {noteText ? (
                <Tooltip title={noteText} arrow placement="top">
                  <Box
                    sx={{
                      px: 1,
                      py: 0.35,
                      borderRadius: 1,
                      bgcolor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      fontSize: '0.75rem',
                      color: '#334155',
                      '&:hover': { bgcolor: '#f1f5f9', borderColor: '#cbd5e1' }
                    }}
                  >
                    {noteText}
                  </Box>
                </Tooltip>
              ) : (
                <Typography
                  variant="caption"
                  sx={{
                    color: '#94a3b8',
                    fontSize: '0.72rem',
                    '&:hover': { color: '#475569', textDecoration: 'underline' }
                  }}
                >
                  + Add note
                </Typography>
              )}
            </Box>
          );
        }
      },
      {
        field: "placeOrder",
        headerName: "Actions",
        width: 120,
        sortable: false,
        renderCell: (params) => (
          <Button
            variant="outlined"
            size="small"
            onClick={(e) => { e.stopPropagation(); handleOpenManage(params.row); }}
            sx={{
              fontSize: '0.75rem',
              py: 0.5,
              px: 1.5,
              fontWeight: 600,
              textTransform: 'none',
              borderRadius: 1.5,
              color: '#000',
              borderColor: '#e2e8f0',
              '&:hover': {
                bgcolor: '#f8fafc',
                borderColor: '#cbd5e1'
              }
            }}
          >
            Manage
          </Button>
        )
      }
    ],
    allocationSuggestions: [
      { field: "allocPer", headerName: "Size" },
      { field: "riskPercentage", headerName: "Risk" },
    ],
  }), [tradingMode, token, dispatch, flaggedStocks, onFlagChange, totalPortfolioValue]); // Props dependencies

  const columns = makeColumns(columnsConfig[type]);

  // Helper to process columns logic
  function makeColumns(colConfig) {
    if (!colConfig) return [];
    return colConfig
      .map(col => {
        let field = '';
        let headerName = '';
        let width, renderCell, filterable, type, valueGetter, valueFormatter, sortComparator;

        if (col.name) {
          field = columnMapping[col.name] || '';
          headerName = col.name;
          width = col.width;
          renderCell = col.renderCell ?? (col.value && col.name === "Script" ? (params) => col.value(params.row) : undefined);
          filterable = col.filterable;
          type = col.type;
          valueGetter = col.valueGetter;
          valueFormatter = col.valueFormatter;
          sortComparator = col.sortComparator;
        } else if (col.field && (col.headerName !== undefined)) { // Use !== undefined just in case headerName is empty string
          ({ field, headerName, width, renderCell, filterable, type, valueGetter, valueFormatter, sortComparator } = col);
        }

        if (field === 'scriptName') {
          let flex;
          if (compact) {
            flex = 1;
            width = undefined;
          }
          renderCell = (params) => {
            const isUp = params.row.isUpDay;
            // ... logic
            const handleCopy = (e) => {
              e.stopPropagation();
              navigator.clipboard.writeText(params.row.symbol);
            };
            const isStrictStrongStart = Boolean(params.row.strictStrongStart);
            const isStrongStart = Boolean(params.row.strongStart || isStrictStrongStart);

            return (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                {isStrongStart && (
                  <Tooltip title={isStrictStrongStart ? 'Strict Strong Start (Low ≥ Open)' : 'Strong Start (Low within 1% of Open)'} arrow>
                    <Box
                      component="span"
                      sx={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        flexShrink: 0,
                        bgcolor: isStrictStrongStart ? '#16a34a' : '#4ade80',
                        boxShadow: isStrictStrongStart ? '0 0 0 2px rgba(22, 163, 74, 0.22)' : 'none',
                      }}
                    />
                  </Tooltip>
                )}
                <span style={{
                  fontSize: compact ? '0.75rem' : 'inherit',
                  fontWeight: compact ? 500 : 'inherit',
                  textDecoration: params.row.trendIntensity > 1.05 ? 'underline' : 'none'
                }}>{params.row.symbol}</span>
                {!compact && (
                  <Tooltip title="Copy script name">
                    <IconButton size="small" onClick={handleCopy}>
                      <ContentCopyIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
            );
          };

          const getRowByParam = (param) => param?.api?.getRow?.(param.id) || apiRef.current?.getRow?.(param?.id);
          const getStrongStartRank = (row) => (row?.strictStrongStart ? 2 : row?.strongStart ? 1 : 0);

          return {
            field,
            headerName,
            ...(width && { width }),
            ...(flex && { flex }),
            ...(renderCell && { renderCell }),
            ...(filterable !== undefined && { filterable }),
            ...(type && { type }),
            sortComparator: (v1, v2, param1, param2) => {
              const rank1 = getStrongStartRank(getRowByParam(param1));
              const rank2 = getStrongStartRank(getRowByParam(param2));
              if (rank1 !== rank2) return rank2 - rank1;
              return String(v1 || '').localeCompare(String(v2 || ''));
            },
          };
        }

        if (!field || (headerName === undefined)) return null;

        return {
          field,
          headerName,
          ...(width && { width }),
          ...(renderCell && { renderCell }),
          ...(filterable !== undefined && { filterable }),
          ...(type && { type }),
          ...(valueGetter && { valueGetter }),
          ...(valueFormatter && { valueFormatter }),
          ...(sortComparator && { sortComparator }),
        };
      })
      .filter(Boolean);
  }

  const { universeByKey, universeBySymbol } = useMemo(() => {
    const byKey = {};
    const bySymbol = {};
    universe.forEach((script) => {
      if (script.instrument_key) byKey[script.instrument_key] = script;
      if (script.tradingsymbol) bySymbol[script.tradingsymbol] = script;
    });
    return { universeByKey: byKey, universeBySymbol: bySymbol };
  }, []);

  const rows = useMemo(() => {
    const mapped = Object.values(scripts).map(metric => {
      const meta = universeByKey[metric.instrumentKey] || universeBySymbol[metric.symbol];
      return {
        id: metric.instrumentKey || metric.symbol,
        ...metric,
        sector: metric.sector || meta?.sector || '-',
        industry: metric.industry || meta?.industry || '-',
      };
    });
    if (!searchQuery.trim()) return mapped;
    return mapped.filter((row) => matchesScriptQuery(row, searchQuery));
  }, [scripts, universeByKey, universeBySymbol, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(rows.length / paginationModel.pageSize));
  const safePage = Math.min(paginationModel.page, totalPages - 1);
  const startRow = rows.length === 0 ? 0 : safePage * paginationModel.pageSize + 1;
  const endRow = Math.min((safePage + 1) * paginationModel.pageSize, rows.length);

  useEffect(() => {
    setPaginationModel((prev) => (prev.page === 0 ? prev : { ...prev, page: 0 }));
  }, [searchQuery]);

  // Handle column visibility
  // Force 'flag' to be visible if it exists in columns.
  const columnVisibilityModel = visibleColumns
    ? columns.reduce((acc, col) => {
      // Always show 'flag'
      acc[col.field] = visibleColumns.includes(col.field) || col.field === 'flag';
      return acc;
    }, {})
    : undefined;

  return (
    <div className="geist-card" style={{ padding: 0, overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Box sx={{
        px: compact ? 1 : 1.5,
        py: compact ? 0.6 : 1,
        borderBottom: '1px solid var(--border-color)',
        bgcolor: 'var(--bg-primary)',
        display: 'flex',
        alignItems: 'center',
        gap: 1,
      }}>
        <TextField
          size="small"
          fullWidth
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search symbol or company name..."
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
              </InputAdornment>
            ),
            endAdornment: searchQuery ? (
              <InputAdornment position="end">
                <IconButton size="small" onClick={() => setSearchQuery('')} edge="end" aria-label="clear search">
                  <CloseIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </InputAdornment>
            ) : null,
          }}
          sx={{
            '& .MuiInputBase-root': {
              fontSize: compact ? '0.75rem' : '0.85rem',
              height: compact ? 28 : 34,
            },
          }}
        />
        {searchQuery && (
          <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap', fontSize: '0.72rem' }}>
            {rows.length}
          </Typography>
        )}
      </Box>
      <DataGrid
        apiRef={apiRef}
        filterModel={filterModel}
        onFilterModelChange={setFilterModel}
        paginationModel={{ ...paginationModel, page: safePage }}
        onPaginationModelChange={setPaginationModel}
        hideFooter
        rows={rows}
        columns={columns}
        getRowId={row => row.id}
        pageSizeOptions={[5, 10, 25, 50, 100]}
        columnVisibilityModel={columnVisibilityModel}
        getRowClassName={(params) => params.row.id === selectedRowId ? 'selected-row' : ''}
        onRowClick={onRowClick ? (params) => onRowClick(params.row) : undefined}
        density={compact ? "compact" : "standard"}
        sx={{
          flex: 1,
          minHeight: 0,
          border: 'none',
          fontSize: '0.8rem', // Slimmer text
          '& .MuiDataGrid-cell': {
            borderColor: 'var(--border-color)',
            paddingTop: '2px', // Reduce padding slightly to fit slim rows better if needed
            paddingBottom: '2px',
          },
          '& .MuiDataGrid-columnHeaders': {
            backgroundColor: 'var(--bg-secondary)',
            borderBottom: '1px solid var(--border-color)',
            fontWeight: 500, // Reduced weight here
            textTransform: 'uppercase',
            fontSize: '0.7rem', // Smaller header text
            letterSpacing: '0.05em',
            color: 'var(--text-secondary)'
          },
          '& .MuiDataGrid-row:hover': {
            backgroundColor: 'var(--bg-secondary)',
            cursor: onRowClick ? 'pointer' : 'default',
          },
          '& .selected-row': {
            backgroundColor: 'rgba(25, 118, 210, 0.08) !important',
          }
        }}
      />
      {/* Dedicated pagination bar separated from DataGrid horizontal scrollbar */}
      <Box
        sx={{
          px: compact ? 1 : 1.5,
          py: 0.75,
          borderTop: '1px solid var(--border-color)',
          bgcolor: 'var(--bg-primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Select
            size="small"
            value={paginationModel.pageSize}
            onChange={(e) => setPaginationModel({ page: 0, pageSize: Number(e.target.value) })}
            sx={{
              fontSize: '0.72rem',
              height: 28,
              '& .MuiSelect-select': { py: 0.25, px: 1 },
            }}
          >
            {[10, 25, 50, 100].map((size) => (
              <MenuItem key={size} value={size} sx={{ fontSize: '0.78rem' }}>
                {size} / pg
              </MenuItem>
            ))}
          </Select>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
            {startRow}–{endRow} of {rows.length}
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Button
            size="small"
            variant="outlined"
            disabled={safePage <= 0}
            onClick={() => setPaginationModel((prev) => ({ ...prev, page: Math.max(0, safePage - 1) }))}
            aria-label="Previous page"
            sx={{
              minWidth: 34,
              height: 30,
              px: 0.5,
              borderColor: 'var(--border-color)',
              color: 'text.primary',
            }}
          >
            <ChevronLeftIcon fontSize="small" />
          </Button>
          <Typography variant="caption" sx={{ fontSize: '0.72rem', fontWeight: 600, px: 0.5, whiteSpace: 'nowrap' }}>
            {safePage + 1} / {totalPages}
          </Typography>
          <Button
            size="small"
            variant="outlined"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPaginationModel((prev) => ({ ...prev, page: Math.min(totalPages - 1, safePage + 1) }))}
            aria-label="Next page"
            sx={{
              minWidth: 34,
              height: 30,
              px: 0.5,
              borderColor: 'var(--border-color)',
              color: 'text.primary',
            }}
          >
            <ChevronRightIcon fontSize="small" />
          </Button>
        </Box>
      </Box>
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={5000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert onClose={handleCloseSnackbar} severity="success" sx={{ width: '100%', bgcolor: '#333', color: '#fff', '& .MuiAlert-icon': { color: '#4caf50' } }}>
          {snackbarMessage}
        </Alert>
      </Snackbar>
      <OrderPanel
        open={orderPanelOpen}
        onClose={() => setOrderPanelOpen(false)}
        script={selectedScript ? (scripts[selectedScript.instrumentKey || selectedScript.symbol] || selectedScript) : null}
        currentPrice={selectedScript ? (scripts[selectedScript.instrumentKey || selectedScript.symbol]?.ltp || selectedScript.ltp) : 0}
        tradingMode={tradingMode}
        token={token}
      />
      {/* Manage Position Drawer */}
      <Drawer
        anchor="right"
        open={manageDrawerOpen}
        onClose={handleCloseManage}
        PaperProps={{ sx: { width: 420, p: 3, display: 'flex', flexDirection: 'column', gap: 3 } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Manage Position
            </Typography>
            <Typography variant="subtitle2" color="text.secondary">
              {selectedHolding?.symbol} • Avg: ₹{selectedHolding?.avgPrice?.toFixed(2)}
            </Typography>
          </Box>
          <IconButton onClick={handleCloseManage} size="small">
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        <Box sx={{ p: 2, bgcolor: '#f8fafc', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="body2" color="text.secondary">Current Price (LTP)</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>₹{selectedHolding?.ltp?.toFixed(2)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="body2" color="text.secondary">Current Position</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{selectedHolding?.quantity} shares</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="body2" color="text.secondary">Returns</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, color: (selectedHolding?.pnl >= 0) ? '#059669' : '#dc2626' }}>
              {selectedHolding?.pnl >= 0 ? '+' : ''}₹{formatToIndianUnits(selectedHolding?.pnl || 0)} ({selectedHolding?.pnlPercentage?.toFixed(2)}%)
            </Typography>
          </Box>
        </Box>

        <Tabs
          value={manageTab}
          onChange={(e, val) => setManageTab(val)}
          variant="fullWidth"
          sx={{
            borderBottom: '1px solid #e2e8f0',
            '& .MuiTabs-indicator': { backgroundColor: '#000 !important' },
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.85rem',
              color: '#64748b',
              '&.Mui-selected': { color: '#000 !important' }
            }
          }}
        >
          <Tab label="Modify SL" />
          <Tab label="Buy More" />
          <Tab label="Sell / Exit" />
          <Tab label={selectedHolding?.note ? "Note •" : "Note"} />
        </Tabs>

        {/* Tab 0: Modify SL */}
        {manageTab === 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, flexGrow: 1 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Stop Loss Price</Typography>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => setNewSlPrice(selectedHolding?.avgPrice?.toFixed(2))}
                  sx={{
                    py: 0.25,
                    fontSize: '0.7rem',
                    textTransform: 'none',
                    color: '#000',
                    borderColor: '#000',
                    '&:hover': { bgcolor: '#f8fafc', borderColor: '#000' }
                  }}
                >
                  Set to BE (₹{selectedHolding?.avgPrice?.toFixed(2)})
                </Button>
              </Box>
              <TextField
                type="number"
                fullWidth
                size="small"
                value={newSlPrice}
                onChange={(e) => setNewSlPrice(e.target.value)}
                placeholder="Enter Stop Loss Price"
                InputProps={{
                  startAdornment: <Typography sx={{ mr: 1, color: 'text.secondary' }}>₹</Typography>
                }}
              />
            </Box>
            <Button
              variant="contained"
              fullWidth
              onClick={handleManageSlSubmit}
              disabled={!newSlPrice || Number(newSlPrice) <= 0}
              sx={{
                mt: 'auto',
                py: 1.2,
                fontWeight: 600,
                textTransform: 'none',
                bgcolor: '#000 !important',
                color: '#fff !important',
                '&:hover': { bgcolor: '#222 !important' },
                '&.Mui-disabled': { bgcolor: '#f1f5f9 !important', color: '#94a3b8 !important' }
              }}
            >
              Update Stop Loss
            </Button>
          </Box>
        )}

        {/* Tab 1: Buy More */}
        {manageTab === 1 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, flexGrow: 1 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Button
                  fullWidth
                  variant="contained"
                  onClick={() => setBuyOrderType('MARKET')}
                  sx={{
                    py: 0.75,
                    textTransform: 'none',
                    fontWeight: 600,
                    bgcolor: buyOrderType === 'MARKET' ? '#000 !important' : 'transparent',
                    color: buyOrderType === 'MARKET' ? '#fff !important' : '#000',
                    border: '1px solid #000',
                    '&:hover': { bgcolor: buyOrderType === 'MARKET' ? '#222 !important' : '#f8fafc' }
                  }}
                >
                  Market
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  onClick={() => setBuyOrderType('LIMIT')}
                  sx={{
                    py: 0.75,
                    textTransform: 'none',
                    fontWeight: 600,
                    bgcolor: buyOrderType === 'LIMIT' ? '#000 !important' : 'transparent',
                    color: buyOrderType === 'LIMIT' ? '#fff !important' : '#000',
                    border: '1px solid #000',
                    '&:hover': { bgcolor: buyOrderType === 'LIMIT' ? '#222 !important' : '#f8fafc' }
                  }}
                >
                  Limit
                </Button>
              </Box>

              <TextField
                label="Additional Shares to Buy"
                type="number"
                fullWidth
                size="small"
                value={buyQty}
                onChange={(e) => setBuyQty(e.target.value)}
              />

              {buyOrderType === 'LIMIT' && (
                <TextField
                  label="Price"
                  type="number"
                  fullWidth
                  size="small"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  InputProps={{
                    startAdornment: <Typography sx={{ mr: 1, color: 'text.secondary' }}>₹</Typography>
                  }}
                />
              )}

              <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 0.5 }}>
                <Typography variant="body2" color="text.secondary">Estimated Cost</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  ₹{formatToIndianUnits(buyImpact.addCost)}
                </Typography>
              </Box>

              {/* Stop Loss Input for Position */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Stop Loss for Position
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 0.5 }}>
                    {buyImpact.existingSl > 0 && (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => setBuySlPrice(buyImpact.existingSl.toFixed(2))}
                        sx={{
                          py: 0.2,
                          px: 0.75,
                          fontSize: '0.68rem',
                          textTransform: 'none',
                          color: '#000',
                          borderColor: '#cbd5e1',
                          '&:hover': { bgcolor: '#f8fafc', borderColor: '#000' }
                        }}
                      >
                        Keep Existing (₹{buyImpact.existingSl.toFixed(2)})
                      </Button>
                    )}
                    {buyImpact.newAvgPrice > 0 && (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => setBuySlPrice(buyImpact.newAvgPrice.toFixed(2))}
                        sx={{
                          py: 0.2,
                          px: 0.75,
                          fontSize: '0.68rem',
                          textTransform: 'none',
                          color: '#000',
                          borderColor: '#cbd5e1',
                          '&:hover': { bgcolor: '#f8fafc', borderColor: '#000' }
                        }}
                      >
                        New BE (₹{buyImpact.newAvgPrice.toFixed(2)})
                      </Button>
                    )}
                  </Box>
                </Box>
                <TextField
                  type="number"
                  fullWidth
                  size="small"
                  value={buySlPrice}
                  onChange={(e) => setBuySlPrice(e.target.value)}
                  placeholder="Stop Loss Price"
                  InputProps={{
                    startAdornment: <Typography sx={{ mr: 1, color: 'text.secondary' }}>₹</Typography>
                  }}
                />
              </Box>

              {/* Position & Risk Impact Card */}
              <Box sx={{ p: 2, bgcolor: '#f8fafc', borderRadius: 2, border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Position & Risk Impact
                </Typography>

                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Total Position</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {buyImpact.currentQty} → <strong>{buyImpact.newTotalQty} shares</strong> (+{buyQty || 0})
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Est. New Avg Price</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    ₹{buyImpact.currentAvg.toFixed(2)} → ₹{buyImpact.newAvgPrice.toFixed(2)}
                  </Typography>
                </Box>

                <Divider sx={{ my: 0.5 }} />

                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">Current Position Risk</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    ₹{buyImpact.currentRisk.toFixed(2)} ({buyImpact.currentRiskPercent.toFixed(2)}%)
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'space-between', color: '#dc2626' }}>
                  <Typography variant="body2" color="inherit" sx={{ fontWeight: 600 }}>
                    Risk Increase (Delta)
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: 'inherit' }}>
                    +₹{buyImpact.riskDelta.toFixed(2)} (+{buyImpact.riskDeltaPercent.toFixed(2)}%)
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'space-between', color: '#b91c1c' }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} color="inherit">
                    New Total Risk
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: 'inherit' }}>
                    ₹{buyImpact.newTotalRisk.toFixed(2)} ({buyImpact.newTotalRiskPercent.toFixed(2)}%)
                  </Typography>
                </Box>

                <Box sx={{ mt: 0.5, p: 1, bgcolor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 1.5 }}>
                  <Typography variant="caption" sx={{ color: '#1e40af', fontWeight: 600, display: 'block', lineHeight: 1.35 }}>
                    🛡️ <strong>SL Exit Quantity:</strong> When Stop Loss (₹{Number(buyImpact.targetSl || 0).toFixed(2)}) is hit, all <strong>{buyImpact.newTotalQty} shares</strong> (current {buyImpact.currentQty} + new {buyQty || 0}) will be sold.
                  </Typography>
                </Box>
              </Box>
            </Box>

            <Button
              variant="contained"
              fullWidth
              onClick={handleManageBuySubmit}
              disabled={Number(buyQty) <= 0 || (buyOrderType === 'LIMIT' && (!buyPrice || Number(buyPrice) <= 0))}
              sx={{
                mt: 'auto',
                py: 1.2,
                fontWeight: 600,
                textTransform: 'none',
                bgcolor: '#000 !important',
                color: '#fff !important',
                '&:hover': { bgcolor: '#222 !important' },
                '&.Mui-disabled': { bgcolor: '#f1f5f9 !important', color: '#94a3b8 !important' }
              }}
            >
              Place Buy Order ({buyImpact.newTotalQty} Total Shares)
            </Button>
          </Box>
        )}

        {/* Tab 2: Sell / Exit */}
        {manageTab === 2 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, flexGrow: 1 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Button
                  fullWidth
                  variant="contained"
                  onClick={() => setSellOrderType('MARKET')}
                  sx={{
                    py: 0.75,
                    textTransform: 'none',
                    fontWeight: 600,
                    bgcolor: sellOrderType === 'MARKET' ? '#000 !important' : 'transparent',
                    color: sellOrderType === 'MARKET' ? '#fff !important' : '#000',
                    border: '1px solid #000',
                    '&:hover': { bgcolor: sellOrderType === 'MARKET' ? '#222 !important' : '#f8fafc' }
                  }}
                >
                  Market
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  onClick={() => setSellOrderType('LIMIT')}
                  sx={{
                    py: 0.75,
                    textTransform: 'none',
                    fontWeight: 600,
                    bgcolor: sellOrderType === 'LIMIT' ? '#000 !important' : 'transparent',
                    color: sellOrderType === 'LIMIT' ? '#fff !important' : '#000',
                    border: '1px solid #000',
                    '&:hover': { bgcolor: sellOrderType === 'LIMIT' ? '#222 !important' : '#f8fafc' }
                  }}
                >
                  Limit
                </Button>
              </Box>

              <Box sx={{ display: 'flex', gap: 1 }}>
                {[0.25, 0.50, 0.75, 1.00].map((pct) => (
                  <Button
                    key={pct}
                    variant="outlined"
                    size="small"
                    onClick={() => setSellQty(Math.floor((selectedHolding?.quantity || 0) * pct) || 1)}
                    sx={{
                      py: 0.25,
                      flex: 1,
                      fontSize: '0.75rem',
                      textTransform: 'none',
                      color: '#000',
                      borderColor: '#cbd5e1',
                      '&:hover': { bgcolor: '#f8fafc', borderColor: '#000' }
                    }}
                  >
                    {pct === 1 ? '100%' : `${pct * 100}%`}
                  </Button>
                ))}
              </Box>

              <TextField
                label="Quantity to Sell"
                type="number"
                fullWidth
                size="small"
                value={sellQty}
                onChange={(e) => setSellQty(e.target.value)}
              />

              {sellOrderType === 'LIMIT' && (
                <TextField
                  label="Price"
                  type="number"
                  fullWidth
                  size="small"
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  InputProps={{
                    startAdornment: <Typography sx={{ mr: 1, color: 'text.secondary' }}>₹</Typography>
                  }}
                />
              )}

              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1, px: 0.5 }}>
                <Typography variant="body2" color="text.secondary">Estimated Credits</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  ₹{formatToIndianUnits(Number(sellQty) * (sellOrderType === 'MARKET' ? (selectedHolding?.ltp || 0) : Number(sellPrice || 0)))}
                </Typography>
              </Box>
            </Box>
            <Button
              variant="contained"
              fullWidth
              onClick={handleManageSellSubmit}
              disabled={Number(sellQty) <= 0 || Number(sellQty) > (selectedHolding?.quantity || 0) || (sellOrderType === 'LIMIT' && (!sellPrice || Number(sellPrice) <= 0))}
              sx={{
                mt: 'auto',
                py: 1.2,
                fontWeight: 600,
                textTransform: 'none',
                bgcolor: '#000 !important',
                color: '#fff !important',
                '&:hover': { bgcolor: '#222 !important' },
                '&.Mui-disabled': { bgcolor: '#f1f5f9 !important', color: '#94a3b8 !important' }
              }}
            >
              Place Sell Order
            </Button>
          </Box>
        )}

        {/* Tab 3: Note */}
        {manageTab === 3 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, flexGrow: 1 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Position Note / Thoughts
                </Typography>
                {selectedHolding?.note && (
                  <Button
                    size="small"
                    color="error"
                    onClick={() => handleManageNoteSubmit('')}
                    sx={{ textTransform: 'none', fontSize: '0.75rem', py: 0, minWidth: 0 }}
                  >
                    Clear
                  </Button>
                )}
              </Box>
              <TextField
                multiline
                minRows={5}
                maxRows={10}
                fullWidth
                placeholder="Write your thoughts, thesis, entry reason, or exit plan for this holding..."
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    fontSize: '0.85rem',
                    bgcolor: '#fafafa',
                  }
                }}
              />
              <Typography variant="caption" color="text.secondary">
                Visible in both your Holdings page and Home page holdings table.
              </Typography>
            </Box>

            <Button
              variant="contained"
              fullWidth
              onClick={() => handleManageNoteSubmit()}
              sx={{
                mt: 'auto',
                py: 1.2,
                fontWeight: 600,
                textTransform: 'none',
                bgcolor: '#000 !important',
                color: '#fff !important',
                '&:hover': { bgcolor: '#222 !important' }
              }}
            >
              Save Note
            </Button>
          </Box>
        )}
      </Drawer>
      <Popover
        id="mouse-over-popover"
        sx={{
          pointerEvents: 'none',
        }}
        open={Boolean(infoAnchorEl)}
        anchorEl={infoAnchorEl}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'left',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'left',
        }}
        onClose={() => {
          setInfoAnchorEl(null);
          setHoveredSymbol(null);
        }}
        disableRestoreFocus
      >
        <Box
          sx={{ width: 400, height: 450, bgcolor: 'background.paper', border: '1px solid #ccc', p: 1 }}
          onMouseLeave={() => {
            setInfoAnchorEl(null);
            setHoveredSymbol(null);
          }}
          style={{ pointerEvents: 'auto' }} // Enable interaction within the popover
        >
          {hoveredSymbol && <TradingViewFinancialsWidget symbol={hoveredSymbol} />}
        </Box>
      </Popover>
    </div>
  );
};

WatchList.propTypes = {
  scripts: PropTypes.object,
  type: PropTypes.string,
  visibleColumns: PropTypes.arrayOf(PropTypes.string),
  onRowClick: PropTypes.func,
  compact: PropTypes.bool,
  flaggedStocks: PropTypes.object,
  onFlagChange: PropTypes.func,
  selectedRowId: PropTypes.string
};

export default WatchList;