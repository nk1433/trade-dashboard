import React, { useState, useEffect, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Box, Typography, Paper, Chip, Button, Select, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Collapse, IconButton, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Snackbar, Alert, Drawer, Tabs, Tab, Divider, Tooltip } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import CloseIcon from '@mui/icons-material/Close';
import { DataGrid } from '@mui/x-data-grid';
import { formatToIndianUnits } from '../../utils/index';
import { executePaperOrder, updatePaperHoldingAsync, fetchSandboxOrdersAsync, modifySandboxOrderAsync, cancelSandboxOrderAsync, cancelPendingOrderAsync, evaluatePaperOrdersAsync } from '../../Store/paperTradeSlice';
import { fetchMarketBreadth } from '../../Store/marketBreadth';
import { enrichMarketBreadthWithCycles, findNearestBreadthForDate, evaluateTradeSizeRisk, isTrapRegime } from '../../utils/marketRegime';
import OrderPanel from '../Watchlist/OrderPanel';
import { LineChart } from '@mui/x-charts/LineChart';

const PaperHoldings = () => {
    const dispatch = useDispatch();
    const { capital, holdings, orders = [], sandboxOrders = [] } = useSelector((state) => state.paperTrade);
    const pendingOrders = orders.filter((o) => o.status === 'PENDING');
    const tradingMode = useSelector((state) => state.settings?.tradingMode || 'PAPER');
    const token = useSelector((state) => state.auth?.token);

    const [orderPanelOpen, setOrderPanelOpen] = useState(false);
    const [selectedScript, setSelectedScript] = useState(null);
    const [orderSide, setOrderSide] = useState('BUY');

    // View state
    const [viewMode, setViewMode] = useState('DASHBOARD'); // 'DASHBOARD', 'SUMMARY', or 'SANDBOX_ORDERS'

    // Modify Order state
    const [modifyDialogOpen, setModifyDialogOpen] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [modifyQuantity, setModifyQuantity] = useState('');
    const [modifyPrice, setModifyPrice] = useState('');
    const [modifyTriggerPrice, setModifyTriggerPrice] = useState('');
    const [modifyOrderType, setModifyOrderType] = useState('LIMIT');

    // Snackbar state
    const [snackbarOpen, setSnackbarOpen] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState('');
    const [snackbarSeverity, setSnackbarSeverity] = useState('success');

    // Fetch sandbox orders when in sandbox view
    useEffect(() => {
        if (viewMode === 'SANDBOX_ORDERS') {
            dispatch(fetchSandboxOrdersAsync());
        }
    }, [viewMode, dispatch]);

    const handleOpenModify = (order) => {
        setSelectedOrder(order);
        setModifyQuantity(order.quantity);
        setModifyPrice(order.price || 0);
        setModifyTriggerPrice(order.trigger_price || 0);
        setModifyOrderType(order.order_type || 'LIMIT');
        setModifyDialogOpen(true);
    };

    const handleCloseModify = () => {
        setModifyDialogOpen(false);
        setSelectedOrder(null);
    };

    const handleModifySubmit = async () => {
        try {
            const action = await dispatch(modifySandboxOrderAsync({
                order_id: selectedOrder.order_id,
                quantity: Number(modifyQuantity),
                order_type: modifyOrderType,
                price: Number(modifyPrice),
                trigger_price: Number(modifyTriggerPrice)
            }));
            if (modifySandboxOrderAsync.fulfilled.match(action)) {
                setSnackbarMessage("Sandbox order modified successfully!");
                setSnackbarSeverity("success");
                setSnackbarOpen(true);
                handleCloseModify();
                dispatch(fetchSandboxOrdersAsync());
            } else {
                setSnackbarMessage(`Failed to modify order: ${action.payload || "Unknown error"}`);
                setSnackbarSeverity("error");
                setSnackbarOpen(true);
            }
        } catch (err) {
            setSnackbarMessage(`Error: ${err.message}`);
            setSnackbarSeverity("error");
            setSnackbarOpen(true);
        }
    };

    const handleCancelOrder = async (orderId) => {
        if (window.confirm(`Are you sure you want to cancel sandbox order ${orderId}?`)) {
            try {
                const action = await dispatch(cancelSandboxOrderAsync(orderId));
                if (cancelSandboxOrderAsync.fulfilled.match(action)) {
                    setSnackbarMessage("Sandbox order cancelled successfully!");
                    setSnackbarSeverity("success");
                    setSnackbarOpen(true);
                    dispatch(fetchSandboxOrdersAsync());
                } else {
                    setSnackbarMessage(`Failed to cancel order: ${action.payload || "Unknown error"}`);
                    setSnackbarSeverity("error");
                    setSnackbarOpen(true);
                }
            } catch (err) {
                setSnackbarMessage(`Error: ${err.message}`);
                setSnackbarSeverity("error");
                setSnackbarOpen(true);
            }
        }
    };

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
                setSnackbarSeverity("success");
                setSnackbarOpen(true);
                handleCloseManage();
            } else {
                setSnackbarMessage(`Failed to update Stop Loss: ${action.payload || "Unknown error"}`);
                setSnackbarSeverity("error");
                setSnackbarOpen(true);
            }
        } catch (err) {
            setSnackbarMessage(`Error: ${err.message}`);
            setSnackbarSeverity("error");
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
                setSnackbarSeverity("success");
                setSnackbarOpen(true);
                handleCloseManage();
            } else {
                setSnackbarMessage(`Failed to save note: ${action.payload || "Unknown error"}`);
                setSnackbarSeverity("error");
                setSnackbarOpen(true);
            }
        } catch (err) {
            setSnackbarMessage(`Error: ${err.message}`);
            setSnackbarSeverity("error");
            setSnackbarOpen(true);
        }
    };

    const handleManageSellSubmit = async () => {
        try {
            const finalPrice = sellOrderType === 'MARKET' ? (selectedHolding.ltp || 0) : Number(sellPrice);
            const action = await dispatch(executePaperOrder({
                symbol: selectedHolding.symbol,
                instrument_token: selectedHolding.instrument_token,
                quantity: Number(sellQty),
                price: finalPrice,
                order_type: sellOrderType,
                currentLtp: selectedHolding.ltp || 0,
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
                setSnackbarMessage(
                    action.payload?.pending
                        ? `Pending ${sellOrderType} sell order placed for ${selectedHolding.symbol} @ ₹${finalPrice}`
                        : `Sold ${sellQty} shares of ${selectedHolding.symbol}`
                );
                setSnackbarSeverity("success");
                setSnackbarOpen(true);
                handleCloseManage();
            } else {
                setSnackbarMessage(`Sell order failed: ${action.payload || "Unknown error"}`);
                setSnackbarSeverity("error");
                setSnackbarOpen(true);
            }
        } catch (err) {
            setSnackbarMessage(`Error: ${err.message}`);
            setSnackbarSeverity("error");
            setSnackbarOpen(true);
        }
    };

    const handleCancelPendingOrder = async (orderId) => {
        const action = await dispatch(cancelPendingOrderAsync(orderId));
        if (cancelPendingOrderAsync.fulfilled.match(action)) {
            setSnackbarMessage('Pending order cancelled');
            setSnackbarSeverity('success');
        } else {
            setSnackbarMessage(`Cancel failed: ${action.payload || 'Unknown error'}`);
            setSnackbarSeverity('error');
        }
        setSnackbarOpen(true);
    };

    const handleEvaluatePending = async () => {
        const action = await dispatch(evaluatePaperOrdersAsync({}));
        if (evaluatePaperOrdersAsync.fulfilled.match(action)) {
            const count = action.payload?.executedTrades?.length || 0;
            setSnackbarMessage(count > 0 ? `${count} order(s) filled into Holdings!` : 'Checked live prices — no triggers hit yet');
            setSnackbarSeverity('success');
        } else {
            setSnackbarMessage(`Evaluation failed: ${action.payload || 'Unknown error'}`);
            setSnackbarSeverity('error');
        }
        setSnackbarOpen(true);
    };

    // LTP updates are handled globally in App.jsx:
    //  • Market CLOSED/UNKNOWN → fetches fresh LTP from Upstox market-quote/ltp API
    //  • Market OPEN → live WS tickers flow through orderMetrics → updatePaperHoldingsLTP

    const totalInvested = holdings.reduce((acc, curr) => acc + curr.invested, 0);
    const totalCurrentValue = holdings.reduce((acc, curr) => acc + curr.currentValue, 0);
    const totalInvestedPercentage = (totalInvested / (capital + totalInvested)) * 100;
    const totalPnL = totalCurrentValue - totalInvested;
    const totalPnLPercentage = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;
    const totalProfitPercentage = Math.abs(totalPnLPercentage);
    const isProfit = totalPnL >= 0;

    // Calculate Total Portfolio Risk
    const totalRiskAmount = holdings.reduce((acc, curr) => {
        if (curr.sl && curr.sl > 0) {
            const risk = (curr.avgPrice - curr.sl) * curr.quantity;
            return acc + (risk > 0 ? risk : 0);
        }
        return acc;
    }, 0);

    const totalPortfolioValue = capital + totalCurrentValue;
    const totalRiskPercentage = totalPortfolioValue > 0 ? (totalRiskAmount / totalPortfolioValue) * 100 : 0;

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

        // Current Risk on existing position
        const currentRisk = existingSl > 0 && currentAvg > existingSl ? (currentAvg - existingSl) * currentQty : 0;
        const currentRiskPercent = (currentRisk / pfSize) * 100;

        // Additional Risk added by the new shares at target SL
        const addRisk = targetSl > 0 && execPrice > targetSl ? (execPrice - targetSl) * addQty : 0;
        const addRiskPercent = (addRisk / pfSize) * 100;

        // New Combined Risk across entire position
        const newTotalRisk = targetSl > 0 && newAvgPrice > targetSl ? (newAvgPrice - targetSl) * newTotalQty : 0;
        const newTotalRiskPercent = (newTotalRisk / pfSize) * 100;

        // Risk Increase (Delta)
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
                setSnackbarSeverity("success");
                setSnackbarOpen(true);
                handleCloseManage();
            } else {
                setSnackbarMessage(`Buy order failed: ${action.payload || "Unknown error"}`);
                setSnackbarSeverity("error");
                setSnackbarOpen(true);
            }
        } catch (err) {
            setSnackbarMessage(`Error: ${err.message}`);
            setSnackbarSeverity("error");
            setSnackbarOpen(true);
        }
    };

    const calculateBarRatio = (returnPerc, riskPerc) => {
        const total = returnPerc + riskPerc;
        if (total === 0) return 50; // Default center
        return (returnPerc / total) * 100;
    };

    const rows = holdings.map((item) => {
        const risk = item.sl ? (item.avgPrice - item.sl) * item.quantity : null;
        return {
            id: item.symbol,
            ...item,
            risk,
            riskPercentage: risk !== null && totalPortfolioValue > 0 ? (risk / totalPortfolioValue) * 100 : null,
            reqMovePercentage: risk !== null && item.currentValue > 0 ? (risk / item.currentValue) * 100 : null,
            rrRatio: risk !== null && risk > 0 ? (item.pnl / risk) : null,
            alloc: (item.invested / (capital + totalInvested)) * 100
        };
    });

    // Remove unused handlers

    const columns = [
        {
            field: 'symbol',
            headerName: 'Company',
            flex: 1.5,
            minWidth: 150,
            renderCell: (params) => (
                <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%' }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                        {params.value}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                        {params.row.quantity} • Avg. ₹{params.row.avgPrice.toFixed(2)}
                    </Typography>
                </Box>
            ),
        },
        {
            field: 'pnl',
            headerName: 'Returns (%)',
            flex: 1.2,
            minWidth: 120,
            type: 'number',
            align: 'left',
            headerAlign: 'left',
            renderCell: (params) => {
                const isProfit = params.value >= 0;
                const textColor = isProfit ? '#059669' : '#dc2626'; // success green or error red
                const bgcolor = isProfit ? '#ecfdf5' : '#fef2f2';

                return (
                    <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', height: '100%' }}>
                        <Typography variant="body2" sx={{ color: textColor }}>
                            {params.value > 0 ? '+' : ''}{formatToIndianUnits(params.value)}
                        </Typography>
                        <Chip
                            label={`${params.row.pnlPercentage.toFixed(2)}%`}
                            size="small"
                            sx={{
                                height: 20,
                                fontSize: '0.7rem',
                                color: textColor,
                                bgcolor: bgcolor,
                                fontWeight: 600,
                                mt: 0.5
                            }}
                        />
                    </Box>
                );
            },
        },
        {
            field: 'currentValue',
            headerName: 'Current / Alloc',
            flex: 1.2,
            minWidth: 120,
            type: 'number',
            align: 'left',
            headerAlign: 'left',
            renderCell: (params) => (
                <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', height: '100%' }}>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        ₹{formatToIndianUnits(params.value)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                        ({params.row.alloc.toFixed(1)}%)
                    </Typography>
                </Box>
            ),
        },
        {
            field: 'risk',
            headerName: 'Risk / SL',
            flex: 1.2,
            minWidth: 110,
            type: 'number',
            align: 'left',
            headerAlign: 'left',
            renderCell: (params) => {
                const hasRisk = params.value > 0;
                const color = hasRisk ? '#dc2626' : 'text.primary';
                const chipColor = hasRisk ? '#dc2626' : 'text.primary';
                const chipBg = hasRisk ? '#fef2f2' : '#f5f5f5';
                const slPercentage = params.row.sl && params.row.avgPrice ? ((params.row.avgPrice - params.row.sl) / params.row.avgPrice) * 100 : null;

                return (
                    <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', height: '100%' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="body2" sx={{ color: color, fontWeight: 400 }}>
                                {params.value !== null ? `₹${formatToIndianUnits(params.value)}` : '-'}
                            </Typography>
                            {params.row.riskPercentage !== null && (
                                <Chip
                                    label={`${params.row.riskPercentage.toFixed(2)}%`}
                                    size="small"
                                    sx={{ height: 18, fontSize: '0.65rem', color: chipColor, bgcolor: chipBg, fontWeight: 600 }}
                                />
                            )}
                        </Box>
                        {params.row.sl > 0 && (
                            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                                SL: ₹{params.row.sl.toFixed(2)} {slPercentage !== null && `(${slPercentage.toFixed(2)}%)`}
                            </Typography>
                        )}
                    </Box>
                );
            },
        },
        {
            field: 'reqMovePercentage',
            headerName: 'Req. Move %',
            flex: 1,
            minWidth: 100,
            type: 'number',
            align: 'left',
            headerAlign: 'left',
            renderCell: (params) => (
                <Box sx={{ display: 'flex', alignItems: 'center', height: '100%' }}>
                    <Typography variant="body2" sx={{ fontWeight: 500, color: 'text.secondary' }}>
                        {params.value !== null ? `${params.value.toFixed(2)}%` : '-'}
                        {params.row.rrRatio !== null && (
                            <Typography component="span" sx={{ ml: 1, fontSize: '0.75rem', color: params.row.rrRatio >= 0 ? '#059669' : '#dc2626' }}>
                                (1:{params.row.rrRatio.toFixed(1)})
                            </Typography>
                        )}
                    </Typography>
                </Box>
            ),
        },
        {
            field: 'note',
            headerName: 'Note',
            flex: 1.4,
            minWidth: 150,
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
            },
        },
        {
            field: 'actions',
            headerName: 'Actions',
            flex: 1.2,
            minWidth: 120,
            sortable: false,
            renderCell: (params) => (
                <Button
                    variant="outlined"
                    size="small"
                    color="primary"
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
            ),
        },
    ];

    const sandboxColumns = [
        { field: 'trading_symbol', headerName: 'Symbol', flex: 1, minWidth: 100 },
        {
            field: 'transaction_type',
            headerName: 'Type',
            flex: 0.8,
            minWidth: 80,
            renderCell: (params) => {
                const isBuy = params.value === 'BUY';
                return (
                    <Chip
                        label={params.value}
                        size="small"
                        sx={{
                            bgcolor: isBuy ? '#ecfdf5' : '#fef2f2',
                            color: isBuy ? '#059669' : '#dc2626',
                            fontWeight: 600,
                            height: 22
                        }}
                    />
                );
            }
        },
        { field: 'order_type', headerName: 'Order Type', flex: 1, minWidth: 100 },
        {
            field: 'price',
            headerName: 'Price',
            flex: 1,
            minWidth: 100,
            type: 'number',
            renderCell: (params) => `₹${params.value?.toFixed(2)}`
        },
        {
            field: 'trigger_price',
            headerName: 'Trigger Price',
            flex: 1,
            minWidth: 110,
            type: 'number',
            renderCell: (params) => params.value > 0 ? `₹${params.value?.toFixed(2)}` : '-'
        },
        { field: 'quantity', headerName: 'Qty', flex: 0.8, minWidth: 80, type: 'number' },
        {
            field: 'status',
            headerName: 'Status',
            flex: 1.2,
            minWidth: 120,
            renderCell: (params) => {
                const status = params.value?.toLowerCase() || '';
                let color = '#64748b'; // grey
                let bgcolor = '#f1f5f9';
                if (status === 'complete' || status === 'filled') {
                    color = '#059669'; // green
                    bgcolor = '#ecfdf5';
                } else if (status === 'rejected' || status === 'cancelled') {
                    color = '#dc2626'; // red
                    bgcolor = '#fef2f2';
                } else if (status.includes('pending') || status === 'open') {
                    color = '#d97706'; // amber
                    bgcolor = '#fffbeb';
                }
                return (
                    <Chip
                        label={params.value}
                        size="small"
                        sx={{ bgcolor, color, fontWeight: 600, fontSize: '0.75rem', height: 22 }}
                    />
                );
            }
        },
        { field: 'status_message', headerName: 'Message', flex: 1.5, minWidth: 180 },
        {
            field: 'actions',
            headerName: 'Actions',
            flex: 1.5,
            minWidth: 160,
            sortable: false,
            renderCell: (params) => {
                const status = params.row.status?.toLowerCase() || '';
                const isFinal = status === 'complete' || status === 'filled' || status === 'rejected' || status === 'cancelled';
                if (isFinal) return null;

                return (
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', height: '100%' }}>
                        <Button
                            variant="outlined"
                            size="small"
                            onClick={(e) => { e.stopPropagation(); handleOpenModify(params.row); }}
                            sx={{ fontSize: '0.7rem', py: 0.5, minWidth: 'auto' }}
                        >
                            Modify
                        </Button>
                        <Button
                            variant="outlined"
                            size="small"
                            color="error"
                            onClick={(e) => { e.stopPropagation(); handleCancelOrder(params.row.order_id); }}
                            sx={{ fontSize: '0.7rem', py: 0.5, minWidth: 'auto' }}
                        >
                            Cancel
                        </Button>
                    </Box>
                );
            }
        }
    ];

    return (
        <Box sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#fff', color: '#000' }}>

            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexShrink: 0 }}>
                <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
                    {viewMode === 'DASHBOARD' ? `Holdings (${holdings.length})` :
                        viewMode === 'SANDBOX_ORDERS' ? `Active Sandbox Orders (${sandboxOrders.length})` :
                            'Trading Summary'}
                </Typography>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Select
                        value={viewMode}
                        onChange={(e) => setViewMode(e.target.value)}
                        size="small"
                        MenuProps={{
                            PaperProps: {
                                sx: {
                                    '& .MuiMenuItem-root:hover': {
                                        bgcolor: '#f5f5f5'
                                    }
                                }
                            }
                        }}
                        sx={{
                            minWidth: 180,
                            bgcolor: '#f8fafc',
                            '& .MuiSelect-select': { py: 0.5, fontWeight: 600, fontSize: '0.875rem' },
                            '& fieldset': { border: '1px solid #e2e8f0' }
                        }}
                    >
                        <MenuItem value="DASHBOARD">Live Dashboard</MenuItem>
                        <MenuItem value="SANDBOX_ORDERS">Active Sandbox Orders</MenuItem>
                        <MenuItem value="SUMMARY">Trading Summary</MenuItem>
                    </Select>
                </Box>
            </Box>

            {viewMode === 'DASHBOARD' && (
                <>
                    {/* Summary Card - Improved UI */}
                    <Paper
                        elevation={0}
                        sx={{
                            p: 3,
                            mb: 3,
                            border: '1px solid #edf2f7',
                            borderRadius: 4,
                            bgcolor: '#fff',
                            boxShadow: '0 2px 10px rgba(0,0,0,0.02)',
                            flexShrink: 0
                        }}
                    >
                        {/* Top Row: Metrics */}
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 6, rowGap: 3, mb: 4, alignItems: 'center' }}>
                            <Box>
                                <Typography variant="body2" sx={{ color: '#64748b', mb: 0.5, fontWeight: 500 }}>
                                    Available Funds
                                </Typography>
                                <Typography variant="h5" sx={{ fontWeight: 550, color: '#1e293b' }}>
                                    ₹{formatToIndianUnits(capital)}
                                </Typography>
                            </Box>

                            <Box sx={{ width: '1px', height: 40, bgcolor: '#e2e8f0', display: { xs: 'none', md: 'block' } }} />

                            <Box>
                                <Typography variant="body2" sx={{ color: '#64748b', mb: 0.5, fontWeight: 500 }}>
                                    Total Risk %
                                </Typography>
                                <Typography variant="h5" sx={{ fontWeight: 550, color: '#1e293b' }}>
                                    {totalRiskPercentage.toFixed(2)}
                                </Typography>
                            </Box>

                            <Box sx={{ width: '1px', height: 40, bgcolor: '#e2e8f0', display: { xs: 'none', md: 'block' } }} />

                            <Box>
                                <Typography variant="body2" sx={{ color: '#64748b', mb: 0.5, fontWeight: 500 }}>
                                    Invested Value
                                </Typography>
                                <Typography variant="h5" sx={{ fontWeight: 550, color: '#1e293b' }}>
                                    ₹{formatToIndianUnits(totalInvested)}
                                    <Typography component="span" variant="body2" sx={{ color: '#94a3b8', ml: 1 }}>
                                        ({(!isNaN(totalInvestedPercentage) ? totalInvestedPercentage.toFixed(2) : "0.00")}%)
                                    </Typography>
                                </Typography>
                            </Box>

                            <Box sx={{ width: '1px', height: 40, bgcolor: '#e2e8f0', display: { xs: 'none', md: 'block' } }} />

                            <Box>
                                <Typography variant="body2" sx={{ color: '#64748b', mb: 0.5, fontWeight: 500 }}>
                                    Current Value
                                </Typography>
                                <Typography variant="h5" sx={{ fontWeight: 550, color: '#1e293b' }}>
                                    ₹{formatToIndianUnits(totalCurrentValue)}
                                </Typography>
                            </Box>
                        </Box>

                        {/* Bottom Row: Portfolio Health */}
                        <Box sx={{ width: '100%', textAlign: 'center', mt: 4 }}>
                            <Typography variant="overline" sx={{ letterSpacing: 2, color: '#9e9e9e', fontWeight: 600 }}>
                                PORTFOLIO HEALTH
                            </Typography>

                            <Box sx={{
                                mt: 2,
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'baseline',
                                gap: 4
                            }}>
                                {/* P&L Message */}
                                <Box sx={{ textAlign: 'right' }}>
                                    <Typography variant="h4" sx={{ fontWeight: 700, lineHeight: 1, color: '#000' }}>
                                        {`₹${isProfit ? formatToIndianUnits(totalPnL) : 0}`}
                                    </Typography>
                                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#000' }}>
                                        {isProfit ? "GAINED" : "LOSS"}
                                    </Typography>
                                </Box>

                                <Typography variant="h6" sx={{ color: '#bdbdbd', fontWeight: 500, alignSelf: 'center' }}>
                                    VS
                                </Typography>

                                {/* Risk Message */}
                                <Box sx={{ textAlign: 'left' }}>
                                    <Typography variant="h4" sx={{ fontWeight: 700, lineHeight: 1, color: '#000' }}>
                                        ₹{formatToIndianUnits(totalRiskAmount)}
                                    </Typography>
                                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#000' }}>RISK</Typography>
                                </Box>
                            </Box>

                            {/* Ratio Bar */}
                            <Box sx={{ width: '100%', maxWidth: 400, mx: 'auto', mt: 2 }}>
                                <Box sx={{ height: 6, width: '100%', bgcolor: '#eee', borderRadius: 3, overflow: 'hidden', display: 'flex' }}>
                                    <Box sx={{
                                        width: `${calculateBarRatio(Math.abs(totalPnL), totalRiskAmount)}%`,
                                        bgcolor: '#000',
                                        transition: 'width 0.5s ease'
                                    }} />
                                </Box>
                            </Box>
                        </Box>
                    </Paper >

                    {/* DataGrid */}
                    < Box sx={{ flexGrow: 1, width: '100%', overflow: 'hidden' }}>
                        <DataGrid
                            rows={rows}
                            columns={columns}
                            rowHeight={72}
                            disableRowSelectionOnClick
                            hideFooter
                            sx={{
                                border: 'none',
                                '& .MuiDataGrid-columnHeaders': {
                                    bgcolor: '#f8fafc',
                                    color: '#64748b',
                                    fontWeight: 600,
                                    borderBottom: '1px solid #f1f5f9'
                                },
                                '& .MuiDataGrid-cell': {
                                    borderBottom: '1px solid #f1f5f9'
                                },
                                '& .MuiDataGrid-row:hover': {
                                    bgcolor: '#f8fafc'
                                }
                            }}
                        />
                    </Box >

                    {pendingOrders.length > 0 && (
                        <Paper
                            elevation={0}
                            sx={{
                                mt: 3,
                                p: 2.5,
                                border: '1px solid #e2e8f0',
                                borderRadius: 3,
                                bgcolor: '#fff',
                                flexShrink: 0
                            }}
                        >
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                    Pending Breakout / Limit Orders ({pendingOrders.length})
                                </Typography>
                                <Button
                                    size="small"
                                    variant="outlined"
                                    onClick={handleEvaluatePending}
                                    sx={{ textTransform: 'none', color: '#000', borderColor: '#cbd5e1', fontSize: '0.75rem' }}
                                >
                                    Check Live Price Now
                                </Button>
                            </Box>
                            <TableContainer>
                                <Table size="small">
                                    <TableHead sx={{ bgcolor: '#f8fafc' }}>
                                        <TableRow>
                                            <TableCell sx={{ fontWeight: 600 }}>Symbol</TableCell>
                                            <TableCell sx={{ fontWeight: 600 }}>Side</TableCell>
                                            <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                                            <TableCell align="right" sx={{ fontWeight: 600 }}>Qty</TableCell>
                                            <TableCell align="right" sx={{ fontWeight: 600 }}>Trigger / Limit</TableCell>
                                            <TableCell align="right" sx={{ fontWeight: 600 }}>Attached SL</TableCell>
                                            <TableCell sx={{ fontWeight: 600 }}>Sandbox ID</TableCell>
                                            <TableCell align="right" sx={{ fontWeight: 600 }}>Action</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {pendingOrders.map((po) => {
                                            const target = po.triggerPrice > 0 ? po.triggerPrice : po.price;
                                            const op = po.triggerCondition === 'GTE' ? '≥' : '≤';
                                            return (
                                                <TableRow key={po.id || po._id}>
                                                    <TableCell sx={{ fontWeight: 600 }}>{po.symbol}</TableCell>
                                                    <TableCell>
                                                        <Chip
                                                            label={po.type}
                                                            size="small"
                                                            sx={{
                                                                height: 20,
                                                                fontSize: '0.7rem',
                                                                fontWeight: 600,
                                                                bgcolor: po.type === 'BUY' ? '#ecfdf5' : '#fef2f2',
                                                                color: po.type === 'BUY' ? '#059669' : '#dc2626',
                                                            }}
                                                        />
                                                    </TableCell>
                                                    <TableCell>{po.orderType || 'LIMIT'}</TableCell>
                                                    <TableCell align="right">{po.quantity}</TableCell>
                                                    <TableCell align="right">LTP {op} ₹{Number(target).toFixed(2)}</TableCell>
                                                    <TableCell align="right">{po.slPrice > 0 ? `₹${Number(po.slPrice).toFixed(2)}` : '—'}</TableCell>
                                                    <TableCell sx={{ fontSize: '0.75rem', color: '#64748b' }}>
                                                        {Array.isArray(po.sandboxOrderIds) && po.sandboxOrderIds.length > 0 ? po.sandboxOrderIds.join(', ') : '—'}
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Button
                                                            size="small"
                                                            color="error"
                                                            variant="outlined"
                                                            onClick={() => handleCancelPendingOrder(po._id || po.id)}
                                                            sx={{ textTransform: 'none', fontSize: '0.7rem', py: 0.25 }}
                                                        >
                                                            Cancel
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Paper>
                    )}
                </>
            )}

            {viewMode === 'SANDBOX_ORDERS' && (
                <Box sx={{ flexGrow: 1, width: '100%', overflow: 'hidden' }}>
                    <DataGrid
                        rows={sandboxOrders.map((o) => ({ id: o.order_id, ...o }))}
                        columns={sandboxColumns}
                        rowHeight={60}
                        disableRowSelectionOnClick
                        hideFooter
                        sx={{
                            border: 'none',
                            '& .MuiDataGrid-columnHeaders': {
                                bgcolor: '#f8fafc',
                                color: '#64748b',
                                fontWeight: 600,
                                borderBottom: '1px solid #f1f5f9'
                            },
                            '& .MuiDataGrid-cell': {
                                borderBottom: '1px solid #f1f5f9'
                            },
                            '& .MuiDataGrid-row:hover': {
                                bgcolor: '#f8fafc'
                            }
                        }}
                    />
                </Box>
            )}

            {viewMode === 'SUMMARY' && (
                <MonthlyTracker />
            )}

            <OrderPanel
                open={orderPanelOpen}
                onClose={() => setOrderPanelOpen(false)}
                script={selectedScript}
                currentPrice={selectedScript?.ltp}
                tradingMode={tradingMode}
                token={token}
                initialSide={orderSide}
            />

            {/* Modify Order Dialog */}
            <Dialog open={modifyDialogOpen} onClose={handleCloseModify} fullWidth maxWidth="xs">
                <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>Modify Sandbox Order</DialogTitle>
                <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                        Modify active order for <strong>{selectedOrder?.trading_symbol}</strong> (ID: {selectedOrder?.order_id})
                    </Typography>

                    <TextField
                        label="Quantity"
                        type="number"
                        value={modifyQuantity}
                        onChange={(e) => setModifyQuantity(e.target.value)}
                        fullWidth
                        size="small"
                        margin="dense"
                    />

                    <Select
                        value={modifyOrderType}
                        onChange={(e) => setModifyOrderType(e.target.value)}
                        size="small"
                        fullWidth
                        margin="dense"
                    >
                        <MenuItem value="LIMIT">LIMIT</MenuItem>
                        <MenuItem value="MARKET">MARKET</MenuItem>
                        <MenuItem value="SL">STOP LOSS LIMIT (SL)</MenuItem>
                        <MenuItem value="SL-M">STOP LOSS MARKET (SL-M)</MenuItem>
                    </Select>

                    {modifyOrderType !== 'MARKET' && modifyOrderType !== 'SL-M' && (
                        <TextField
                            label="Limit Price"
                            type="number"
                            value={modifyPrice}
                            onChange={(e) => setModifyPrice(e.target.value)}
                            fullWidth
                            size="small"
                            margin="dense"
                        />
                    )}

                    {(modifyOrderType === 'SL' || modifyOrderType === 'SL-M') && (
                        <TextField
                            label="Trigger Price"
                            type="number"
                            value={modifyTriggerPrice}
                            onChange={(e) => setModifyTriggerPrice(e.target.value)}
                            fullWidth
                            size="small"
                            margin="dense"
                        />
                    )}
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={handleCloseModify} color="inherit" size="small">Cancel</Button>
                    <Button onClick={handleModifySubmit} variant="contained" color="primary" size="small" disabled={Number(modifyQuantity) <= 0}>
                        Submit Modification
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Global Snackbar notifications */}
            <Snackbar
                open={snackbarOpen}
                autoHideDuration={4000}
                onClose={() => setSnackbarOpen(false)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert severity={snackbarSeverity} sx={{ width: '100%' }} onClose={() => setSnackbarOpen(false)}>
                    {snackbarMessage}
                </Alert>
            </Snackbar>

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
        </Box >
    );
};

const getRegimeChipStyle = (regime) => {
    if (regime === 'Fresh Thrust') return { bgcolor: '#ecfdf5', color: '#059669' };
    if (regime === 'Extended (D3+)' || regime === 'Squat / Churn') return { bgcolor: '#fffbeb', color: '#b45309' };
    if (regime === 'Trend Holding' || regime === 'Pullback (Trends Hold)') return { bgcolor: '#eff6ff', color: '#1d4ed8' };
    if (regime === 'Weak / Distribution') return { bgcolor: '#fef2f2', color: '#dc2626' };
    return { bgcolor: '#f1f5f9', color: '#475569' };
};

const formatThrustLabel = (thrustDay) => {
    const val = Number(thrustDay) || 0;
    if (val > 0) return `D${val}`;
    if (val < 0) return `-${Math.abs(val)}`;
    return '-';
};

const MonthlyRow = ({ row }) => {
    const [open, setOpen] = useState(false);

    return (
        <React.Fragment>
            <TableRow sx={{ '& > *': { borderBottom: 'unset' } }}>
                <TableCell>
                    <IconButton aria-label="expand row" size="small" onClick={() => setOpen(!open)}>
                        {open ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                    </IconButton>
                </TableCell>
                <TableCell component="th" scope="row" sx={{ fontWeight: 'bold' }}>{row.month}</TableCell>
                <TableCell align="right">{row.avgGain > 0 ? row.avgGain.toFixed(2) + '%' : '-'}</TableCell>
                <TableCell align="right">{row.avgLoss > 0 ? row.avgLoss.toFixed(2) + '%' : '-'}</TableCell>
                <TableCell align="right">{row.winPercentage.toFixed(2)}%</TableCell>
                <TableCell align="right">{row.totalTrades}</TableCell>
                <TableCell align="right">{row.avgSizePct > 0 ? `${row.avgSizePct.toFixed(1)}%` : '-'}</TableCell>
                <TableCell align="right" sx={{ color: '#0f172a', fontWeight: 500 }}>
                    {row.totalPnl > 0 ? '+' : ''}₹{formatToIndianUnits(row.totalPnl)}
                </TableCell>
                <TableCell align="right" sx={{ color: '#0f172a', fontWeight: 500 }}>
                    {row.totalPfImpact > 0 ? '+' : ''}{row.totalPfImpact.toFixed(2)}%
                </TableCell>
                <TableCell align="right">{row.lgGain > 0 ? row.lgGain.toFixed(2) + '%' : '-'}</TableCell>
                <TableCell align="right">{row.lgLoss > 0 ? row.lgLoss.toFixed(2) + '%' : '-'}</TableCell>
                <TableCell align="right">{Math.round(row.avgDaysGain)}</TableCell>
                <TableCell align="right">{Math.round(row.avgDaysLoss)}</TableCell>
            </TableRow>
            <TableRow>
                <TableCell style={{ paddingBottom: 0, paddingTop: 0 }} colSpan={13}>
                    <Collapse in={open} timeout="auto" unmountOnExit>
                        <Box sx={{ margin: 1, bgcolor: '#fdfdfd', p: 2, borderRadius: 1, border: '1px solid #e0e0e0' }}>
                            <Typography variant="subtitle2" gutterBottom component="div" sx={{ fontWeight: 600 }}>
                                Trade Details - {row.month}
                            </Typography>
                            <Table size="small" aria-label="trades">
                                <TableHead>
                                    <TableRow sx={{ bgcolor: '#f1f5f9' }}>
                                        <TableCell sx={{ fontWeight: 600 }}>Buy Time</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Sell Time</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Entry Type</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Intraday</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Symbol</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>Qty</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>Size</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>Buy Avg</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>Sell Price</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>Profit/Loss</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>Returns %</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>PF Impact</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600 }}>Days Held</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Entry MM</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Size Risk</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Exit (Sell) MM</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {row.trades.map((trade) => (
                                        <TableRow key={trade.id}>
                                            <TableCell sx={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                                                {new Date(trade.buyDate).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })}
                                            </TableCell>
                                            <TableCell sx={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                                                {new Date(trade.sellDate).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })}
                                            </TableCell>
                                            <TableCell>
                                                <Box component="span" sx={{
                                                    px: 1, py: 0.5, borderRadius: 1, fontSize: '0.7rem', fontWeight: 'bold',
                                                    bgcolor: trade.entryType === 'Peak' ? '#fff7ed' : trade.entryType === 'Edge' ? '#f3e8ff' : trade.entryType === 'Subtile' ? '#f0fdf4' : '#f1f5f9',
                                                    color: trade.entryType === 'Peak' ? '#ea580c' : trade.entryType === 'Edge' ? '#9333ea' : trade.entryType === 'Subtile' ? '#16a34a' : '#64748b'
                                                }}>
                                                    {trade.entryType}
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                <Box component="span" sx={{ px: 1, py: 0.5, borderRadius: 1, fontSize: '0.75rem', fontWeight: 'bold', bgcolor: trade.isIntraday ? '#e0f2fe' : '#f1f5f9', color: trade.isIntraday ? '#0284c7' : '#64748b' }}>
                                                    {trade.isIntraday ? 'Yes' : 'No'}
                                                </Box>
                                            </TableCell>
                                            <TableCell>{trade.symbol}</TableCell>
                                            <TableCell align="right">{trade.quantity}</TableCell>
                                            <TableCell align="right">
                                                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                                                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8rem' }}>
                                                        {trade.sizePct.toFixed(1)}%
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                                                        ₹{formatToIndianUnits(trade.invested)}
                                                    </Typography>
                                                </Box>
                                            </TableCell>
                                            <TableCell align="right">₹{trade.avgPrice.toFixed(2)}</TableCell>
                                            <TableCell align="right">₹{trade.ltp.toFixed(2)}</TableCell>
                                            <TableCell align="right" sx={{ color: trade.pnl > 0 ? '#059669' : '#dc2626', fontWeight: 500 }}>
                                                {trade.pnl > 0 ? '+' : ''}₹{formatToIndianUnits(trade.pnl)}
                                            </TableCell>
                                            <TableCell align="right" sx={{ color: trade.pnlPercentage > 0 ? '#059669' : '#dc2626', fontWeight: 500 }}>
                                                {trade.pnlPercentage > 0 ? '+' : ''}{trade.pnlPercentage.toFixed(2)}%
                                            </TableCell>
                                            <TableCell align="right" sx={{ color: trade.pfImpact > 0 ? '#059669' : '#dc2626', fontWeight: 500 }}>
                                                {trade.pfImpact > 0 ? '+' : ''}{trade.pfImpact.toFixed(2)}%
                                            </TableCell>
                                            <TableCell align="right">{trade.daysHeld}</TableCell>
                                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                                {trade.entryMm ? (
                                                    <Tooltip title={`MM ${trade.entryMm.dateKey}: Up4 ${trade.entryMm.up4Percent || 0} / Down4 ${trade.entryMm.down4Percent || 0} | SC Up ${((trade.entryMm.strongCloseUpRatio || 0) * 100).toFixed(0)}%`} arrow>
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                            <Chip
                                                                label={trade.entryMm.regimeRead}
                                                                size="small"
                                                                sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, ...getRegimeChipStyle(trade.entryMm.regimeRead) }}
                                                            />
                                                            <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', fontSize: '0.68rem' }}>
                                                                {formatThrustLabel(trade.entryMm.thrustDay)}
                                                            </Typography>
                                                        </Box>
                                                    </Tooltip>
                                                ) : (
                                                    <Typography variant="caption" color="text.secondary">-</Typography>
                                                )}
                                            </TableCell>
                                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                                <Chip
                                                    label={trade.sizeRisk?.label || '-'}
                                                    size="small"
                                                    sx={{
                                                        height: 20,
                                                        fontSize: '0.68rem',
                                                        fontWeight: 700,
                                                        bgcolor: trade.sizeRisk?.bg || '#f1f5f9',
                                                        color: trade.sizeRisk?.color || '#64748b',
                                                    }}
                                                />
                                            </TableCell>
                                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                                {trade.exitMm ? (
                                                    <Tooltip title={`Sell MM ${trade.exitMm.dateKey}: Up4 ${trade.exitMm.up4Percent || 0} / Down4 ${trade.exitMm.down4Percent || 0} | SC Up ${((trade.exitMm.strongCloseUpRatio || 0) * 100).toFixed(0)}%`} arrow>
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                            <Chip
                                                                label={trade.exitMm.regimeRead}
                                                                size="small"
                                                                sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, ...getRegimeChipStyle(trade.exitMm.regimeRead) }}
                                                            />
                                                            <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', fontSize: '0.68rem' }}>
                                                                {formatThrustLabel(trade.exitMm.thrustDay)}
                                                            </Typography>
                                                        </Box>
                                                    </Tooltip>
                                                ) : (
                                                    <Typography variant="caption" color="text.secondary">-</Typography>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                    <TableRow sx={{ bgcolor: '#f8fafc', '& td': { fontWeight: 500, color: '#0f172a', borderTop: '1px solid #cbd5e1' } }}>
                                        <TableCell colSpan={6}>
                                            Total ({row.totalTrades} {row.totalTrades === 1 ? 'trade' : 'trades'})
                                        </TableCell>
                                        <TableCell align="right">
                                            {row.avgSizePct > 0 ? `${row.avgSizePct.toFixed(1)}% (avg)` : '-'}
                                        </TableCell>
                                        <TableCell colSpan={2} />
                                        <TableCell align="right">
                                            {row.totalPnl > 0 ? '+' : ''}₹{formatToIndianUnits(row.totalPnl)}
                                        </TableCell>
                                        <TableCell align="right">
                                            {row.avgReturnPct > 0 ? '+' : ''}{row.avgReturnPct.toFixed(2)}% (avg)
                                        </TableCell>
                                        <TableCell align="right">
                                            {row.totalPfImpact > 0 ? '+' : ''}{row.totalPfImpact.toFixed(2)}%
                                        </TableCell>
                                        <TableCell align="right">{row.avgDaysHeld.toFixed(1)}</TableCell>
                                        <TableCell colSpan={3} />
                                    </TableRow>
                                </TableBody>
                            </Table>
                        </Box>
                    </Collapse>
                </TableCell>
            </TableRow>
        </React.Fragment>
    );
};

const MonthlyTracker = () => {
    const dispatch = useDispatch();
    const orders = useSelector((state) => state.paperTrade.orders);
    const capital = useSelector((state) => state.paperTrade.capital);
    const holdings = useSelector((state) => state.paperTrade.holdings);
    const configuredPaperSize = useSelector((state) => state.portfolio?.paper?.portfolioSize);
    const breadthData = useSelector((state) => state.marketBreadth?.data || []);

    useEffect(() => {
        if (!breadthData || breadthData.length === 0) {
            dispatch(fetchMarketBreadth());
        }
    }, [breadthData, dispatch]);

    const enrichedBreadth = React.useMemo(
        () => enrichMarketBreadthWithCycles(breadthData),
        [breadthData]
    );

    const accountSize = React.useMemo(() => {
        const holdingsVal = (holdings || []).reduce(
            (acc, h) => acc + (Number(h.currentValue) || Number(h.invested) || 0),
            0
        );
        const total = (Number(capital) || 0) + holdingsVal;
        return total > 0 ? total : (Number(configuredPaperSize) || 1000000);
    }, [capital, holdings, configuredPaperSize]);

    const completedTrades = React.useMemo(() => {
        const trades = [];
        const activePositions = {};
        const executedOrders = orders.filter(o => !o.status || o.status === 'EXECUTED');
        const chronologicalOrders = [...executedOrders].reverse();

        chronologicalOrders.forEach(order => {
            if (order.type === 'BUY') {
                if (!activePositions[order.symbol]) {
                    activePositions[order.symbol] = { quantity: 0, cost: 0, buyDates: [] };
                }
                activePositions[order.symbol].quantity += order.quantity;
                activePositions[order.symbol].cost += order.quantity * order.price;
                activePositions[order.symbol].buyDates.push(new Date(order.timestamp));
            } else if (order.type === 'SELL') {
                if (activePositions[order.symbol] && activePositions[order.symbol].quantity > 0) {
                    const avgBuyPrice = activePositions[order.symbol].cost / activePositions[order.symbol].quantity;
                    const pnl = (order.price - avgBuyPrice) * order.quantity;
                    const invested = avgBuyPrice * order.quantity;
                    const pnlPercentage = invested > 0 ? (pnl / invested) * 100 : 0;

                    const earliestBuyDate = activePositions[order.symbol].buyDates[0] || new Date();
                    const sellDate = new Date(order.timestamp);
                    const daysHeld = Math.max(1, Math.ceil((sellDate - earliestBuyDate) / (1000 * 60 * 60 * 24)));
                    const isIntraday = earliestBuyDate.toDateString() === sellDate.toDateString();

                    // Calculate Entry Type
                    const hours = earliestBuyDate.getHours();
                    const minutes = earliestBuyDate.getMinutes();
                    const timeInMinutes = hours * 60 + minutes;

                    let entryType = 'Unknown';
                    if (timeInMinutes >= 9 * 60 + 15 && timeInMinutes < 9 * 60 + 45) {
                        entryType = 'Peak';
                    } else if (timeInMinutes >= 9 * 60 + 45 && timeInMinutes < 15 * 60) {
                        entryType = 'Subtile';
                    } else if (timeInMinutes >= 15 * 60 && timeInMinutes <= 15 * 60 + 30) {
                        entryType = 'Edge';
                    } else if (timeInMinutes < 9 * 60 + 15) {
                        entryType = 'Pre-market';
                    } else if (timeInMinutes > 15 * 60 + 30) {
                        entryType = 'Post-market';
                    }

                    const sizePct = accountSize > 0 ? (invested / accountSize) * 100 : 0;
                    const entryMm = findNearestBreadthForDate(enrichedBreadth, earliestBuyDate);
                    const exitMm = findNearestBreadthForDate(enrichedBreadth, sellDate);
                    const sizeRisk = evaluateTradeSizeRisk(sizePct, entryMm);

                    trades.push({
                        id: order.id || order._id,
                        symbol: order.symbol,
                        quantity: order.quantity,
                        avgPrice: avgBuyPrice,
                        ltp: order.price,
                        pnl,
                        pnlPercentage,
                        invested,
                        sizePct,
                        currentValue: order.price * order.quantity,
                        pfImpact: accountSize > 0 ? (pnl / accountSize) * 100 : 0,
                        daysHeld,
                        status: pnl > 0 ? 'WIN' : 'LOSS',
                        timestamp: order.timestamp,
                        buyDate: earliestBuyDate,
                        sellDate: sellDate,
                        isIntraday,
                        entryType,
                        entryMm,
                        exitMm,
                        sizeRisk,
                        isTrapEntry: isTrapRegime(entryMm?.regimeRead),
                    });

                    activePositions[order.symbol].quantity -= order.quantity;
                    activePositions[order.symbol].cost -= avgBuyPrice * order.quantity;
                    if (activePositions[order.symbol].quantity <= 0) {
                        delete activePositions[order.symbol];
                    }
                }
            }
        });
        return trades;
    }, [orders, accountSize, enrichedBreadth]);

    const last6MonthsMmComparison = React.useMemo(() => {
        const sixMonthsAgo = Date.now() - 183 * 24 * 60 * 60 * 1000;
        const recentTrades = completedTrades.filter((t) => new Date(t.timestamp).getTime() >= sixMonthsAgo);

        const summarize = (list) => {
            const count = list.length;
            const wins = list.filter((t) => t.pnl > 0);
            const winPct = count > 0 ? (wins.length / count) * 100 : 0;
            const avgSizePct = count > 0 ? list.reduce((a, b) => a + (b.sizePct || 0), 0) / count : 0;
            const avgRetPct = count > 0 ? list.reduce((a, b) => a + (b.pnlPercentage || 0), 0) / count : 0;
            const netPnl = list.reduce((a, b) => a + (b.pnl || 0), 0);
            return { count, winPct, avgSizePct, avgRetPct, netPnl };
        };

        const cleanEntries = recentTrades.filter((t) => t.entryMm && !t.isTrapEntry);
        const trapEntries = recentTrades.filter((t) => t.isTrapEntry);
        const highSizeRiskTrades = recentTrades.filter((t) => t.sizeRisk?.level === 'HIGH');

        const byEntryRegime = {};
        const byExitRegime = {};
        recentTrades.forEach((t) => {
            const entryKey = t.entryMm?.regimeRead || 'No MM Data';
            if (!byEntryRegime[entryKey]) byEntryRegime[entryKey] = [];
            byEntryRegime[entryKey].push(t);

            const exitKey = t.exitMm?.regimeRead || 'No MM Data';
            if (!byExitRegime[exitKey]) byExitRegime[exitKey] = [];
            byExitRegime[exitKey].push(t);
        });

        return {
            totalCount: recentTrades.length,
            clean: summarize(cleanEntries),
            trap: summarize(trapEntries),
            highSizeRisk: summarize(highSizeRiskTrades),
            entryRegimeRows: Object.entries(byEntryRegime).map(([regime, list]) => ({ regime, ...summarize(list) })),
            exitRegimeRows: Object.entries(byExitRegime).map(([regime, list]) => ({ regime, ...summarize(list) })),
        };
    }, [completedTrades]);

    const tradesByMonth = React.useMemo(() => {
        return completedTrades.reduce((acc, trade) => {
            const month = new Date(trade.timestamp).toLocaleString('default', { month: 'short', year: 'numeric' }).toUpperCase();
            if (!acc[month]) acc[month] = [];
            acc[month].push(trade);
            return acc;
        }, {});
    }, [completedTrades]);

    const monthlyStats = React.useMemo(() => {
        return Object.keys(tradesByMonth).map(monthStr => {
            const trades = tradesByMonth[monthStr];
            const winningTrades = trades.filter(t => t.pnl > 0);
            const losingTrades = trades.filter(t => t.pnl <= 0);

            const totalTrades = trades.length;
            const winPercentage = totalTrades > 0 ? (winningTrades.length / totalTrades) * 100 : 0;

            const avgGain = winningTrades.length > 0 ? winningTrades.reduce((a, b) => a + b.pnlPercentage, 0) / winningTrades.length : 0;
            const avgLoss = losingTrades.length > 0 ? Math.abs(losingTrades.reduce((a, b) => a + b.pnlPercentage, 0)) / losingTrades.length : 0;

            const lgGain = winningTrades.length > 0 ? Math.max(...winningTrades.map(t => t.pnlPercentage)) : 0;
            const lgLoss = losingTrades.length > 0 ? Math.min(...losingTrades.map(t => t.pnlPercentage)) : 0;

            const avgDaysGain = winningTrades.length > 0 ? winningTrades.reduce((a, b) => a + b.daysHeld, 0) / winningTrades.length : 0;
            const avgDaysLoss = losingTrades.length > 0 ? losingTrades.reduce((a, b) => a + b.daysHeld, 0) / losingTrades.length : 0;
            const totalPnl = trades.reduce((a, b) => a + b.pnl, 0);
            const totalPfImpact = trades.reduce((a, b) => a + b.pfImpact, 0);
            const avgReturnPct = totalTrades > 0 ? trades.reduce((a, b) => a + b.pnlPercentage, 0) / totalTrades : 0;
            const avgDaysHeld = totalTrades > 0 ? trades.reduce((a, b) => a + b.daysHeld, 0) / totalTrades : 0;
            const avgSizePct = totalTrades > 0 ? trades.reduce((a, b) => a + (b.sizePct || 0), 0) / totalTrades : 0;

            return {
                month: monthStr,
                trades,
                avgGain,
                avgLoss,
                winPercentage,
                totalTrades,
                avgSizePct,
                totalPnl,
                totalPfImpact,
                avgReturnPct,
                avgDaysHeld,
                lgGain,
                lgLoss: Math.abs(lgLoss),
                avgDaysGain,
                avgDaysLoss
            };
        });
    }, [tradesByMonth]);

    const totalStats = React.useMemo(() => {
        const winningTrades = completedTrades.filter(t => t.pnl > 0);
        const losingTrades = completedTrades.filter(t => t.pnl <= 0);

        const totalTrades = completedTrades.length;
        const winPercentage = totalTrades > 0 ? (winningTrades.length / totalTrades) * 100 : 0;

        const avgGain = winningTrades.length > 0 ? winningTrades.reduce((a, b) => a + b.pnlPercentage, 0) / winningTrades.length : 0;
        const avgLoss = losingTrades.length > 0 ? Math.abs(losingTrades.reduce((a, b) => a + b.pnlPercentage, 0)) / losingTrades.length : 0;

        const lgGain = winningTrades.length > 0 ? Math.max(...winningTrades.map(t => t.pnlPercentage)) : 0;
        const lgLoss = losingTrades.length > 0 ? Math.min(...losingTrades.map(t => t.pnlPercentage)) : 0;

        const avgDaysGain = winningTrades.length > 0 ? winningTrades.reduce((a, b) => a + b.daysHeld, 0) / winningTrades.length : 0;
        const avgDaysLoss = losingTrades.length > 0 ? losingTrades.reduce((a, b) => a + b.daysHeld, 0) / losingTrades.length : 0;

        const totalGainVal = winningTrades.reduce((acc, curr) => acc + curr.pnl, 0);
        const totalLossVal = Math.abs(losingTrades.reduce((acc, curr) => acc + curr.pnl, 0));

        const avgGainVal = winningTrades.length > 0 ? totalGainVal / winningTrades.length : 0;
        const avgLossVal = losingTrades.length > 0 ? totalLossVal / losingTrades.length : 0;

        const winLossRatio = avgLossVal > 0 ? avgGainVal / avgLossVal : 0;
        const adjustedWinLossRatio = totalLossVal > 0 ? totalGainVal / totalLossVal : 0;
        const totalPnl = completedTrades.reduce((acc, curr) => acc + curr.pnl, 0);
        const totalPfImpact = completedTrades.reduce((acc, curr) => acc + curr.pfImpact, 0);

        const avgSizePct = totalTrades > 0 ? completedTrades.reduce((acc, curr) => acc + (curr.sizePct || 0), 0) / totalTrades : 0;
        const avgInvested = totalTrades > 0 ? completedTrades.reduce((acc, curr) => acc + (curr.invested || 0), 0) / totalTrades : 0;
        const avgWinSizePct = winningTrades.length > 0 ? winningTrades.reduce((acc, curr) => acc + (curr.sizePct || 0), 0) / winningTrades.length : 0;
        const avgWinInvested = winningTrades.length > 0 ? winningTrades.reduce((acc, curr) => acc + (curr.invested || 0), 0) / winningTrades.length : 0;
        const avgLossSizePct = losingTrades.length > 0 ? losingTrades.reduce((acc, curr) => acc + (curr.sizePct || 0), 0) / losingTrades.length : 0;
        const avgLossInvested = losingTrades.length > 0 ? losingTrades.reduce((acc, curr) => acc + (curr.invested || 0), 0) / losingTrades.length : 0;

        return {
            winPercentage,
            avgGain,
            avgLoss,
            totalTrades,
            totalPnl,
            totalPfImpact,
            lgGain,
            lgLoss: Math.abs(lgLoss),
            avgDaysGain,
            avgDaysLoss,
            winLossRatio,
            adjustedWinLossRatio,
            avgSizePct,
            avgInvested,
            avgWinSizePct,
            avgWinInvested,
            avgLossSizePct,
            avgLossInvested,
        };
    }, [completedTrades]);

    const equityCurveData = React.useMemo(() => {
        let cumulative = 0;
        return completedTrades.map((t, index) => {
            cumulative += t.pnl;
            return {
                id: index,
                label: new Date(t.timestamp).toLocaleDateString(),
                equity: cumulative,
            };
        });
    }, [completedTrades]);

    return (
        <Box sx={{ mt: 4 }}>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 700 }}>
                Monthly Tracker
            </Typography>

            <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e0e0e0', mb: 4, borderRadius: 2 }}>
                <Table aria-label="monthly tracker">
                    <TableHead sx={{ bgcolor: '#f8fafc' }}>
                        <TableRow>
                            <TableCell />
                            <TableCell sx={{ fontWeight: 'bold' }}>MONTH</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>AVG GAIN</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>AVG LOSS</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>WIN %</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>TOTAL TRADES</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>AVG SIZE</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>NET P&L</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>PF IMPACT</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>LG GAIN</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>LG LOSS</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>AVG DAYS GAINS</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>AVG DAYS LOSS</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {monthlyStats.map((row) => (
                            <MonthlyRow key={row.month} row={row} />
                        ))}
                        {monthlyStats.length > 0 && (
                            <TableRow sx={{ bgcolor: '#f8fafc', '& td': { fontWeight: 500, color: '#0f172a' } }}>
                                <TableCell />
                                <TableCell>AVG. / TOTAL</TableCell>
                                <TableCell align="right">{totalStats.avgGain.toFixed(2)}%</TableCell>
                                <TableCell align="right">{totalStats.avgLoss.toFixed(2)}%</TableCell>
                                <TableCell align="right">{totalStats.winPercentage.toFixed(2)}%</TableCell>
                                <TableCell align="right">{totalStats.totalTrades}</TableCell>
                                <TableCell align="right">{totalStats.avgSizePct > 0 ? `${totalStats.avgSizePct.toFixed(1)}%` : '-'}</TableCell>
                                <TableCell align="right">
                                    {totalStats.totalPnl > 0 ? '+' : ''}₹{formatToIndianUnits(totalStats.totalPnl)}
                                </TableCell>
                                <TableCell align="right">
                                    {totalStats.totalPfImpact > 0 ? '+' : ''}{totalStats.totalPfImpact.toFixed(2)}%
                                </TableCell>
                                <TableCell align="right">{totalStats.lgGain > 0 ? totalStats.lgGain.toFixed(2) + '%' : '-'}</TableCell>
                                <TableCell align="right">{totalStats.lgLoss > 0 ? totalStats.lgLoss.toFixed(2) + '%' : '-'}</TableCell>
                                <TableCell align="right">{Math.round(totalStats.avgDaysGain)}</TableCell>
                                <TableCell align="right">{Math.round(totalStats.avgDaysLoss)}</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>

            <Typography variant="h6" sx={{ mb: 2, fontWeight: 700 }}>
                Trading Summary
            </Typography>

            <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e0e0e0', mb: 4, borderRadius: 2, width: { xs: '100%', md: '50%' } }}>
                <Table size="small">
                    <TableBody>
                        <TableRow>
                            <TableCell component="th" scope="row" sx={{ fontWeight: 'bold', borderRight: '1px solid #e0e0e0' }}>Winning Percentage</TableCell>
                            <TableCell align="right">{totalStats.winPercentage.toFixed(2)}%</TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell component="th" scope="row" sx={{ fontWeight: 'bold', borderRight: '1px solid #e0e0e0' }}>Average Gain</TableCell>
                            <TableCell align="right">{totalStats.avgGain.toFixed(2)}%</TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell component="th" scope="row" sx={{ fontWeight: 'bold', borderRight: '1px solid #e0e0e0' }}>Average Loss</TableCell>
                            <TableCell align="right">{totalStats.avgLoss.toFixed(2)}%</TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell component="th" scope="row" sx={{ fontWeight: 'bold', borderRight: '1px solid #e0e0e0' }}>Win / Loss Ratio</TableCell>
                            <TableCell align="right">{totalStats.winLossRatio.toFixed(2)}</TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell component="th" scope="row" sx={{ fontWeight: 'bold', borderRight: '1px solid #e0e0e0' }}>Adjusted Win / Loss Ratio</TableCell>
                            <TableCell align="right">{totalStats.adjustedWinLossRatio.toFixed(2)}</TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell component="th" scope="row" sx={{ fontWeight: 'bold', borderRight: '1px solid #e0e0e0' }}>Avg Position Size (All Trades)</TableCell>
                            <TableCell align="right">
                                {totalStats.totalTrades > 0
                                    ? `${totalStats.avgSizePct.toFixed(2)}% (₹${formatToIndianUnits(totalStats.avgInvested)})`
                                    : '-'}
                            </TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell component="th" scope="row" sx={{ fontWeight: 'bold', borderRight: '1px solid #e0e0e0' }}>Avg Size — Winning Trades</TableCell>
                            <TableCell align="right" sx={{ color: '#059669', fontWeight: 600 }}>
                                {totalStats.avgWinSizePct > 0
                                    ? `${totalStats.avgWinSizePct.toFixed(2)}% (₹${formatToIndianUnits(totalStats.avgWinInvested)})`
                                    : '-'}
                            </TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell component="th" scope="row" sx={{ fontWeight: 'bold', borderRight: '1px solid #e0e0e0' }}>Avg Size — Losing Trades</TableCell>
                            <TableCell align="right" sx={{ color: '#dc2626', fontWeight: 600 }}>
                                {totalStats.avgLossSizePct > 0
                                    ? `${totalStats.avgLossSizePct.toFixed(2)}% (₹${formatToIndianUnits(totalStats.avgLossInvested)})`
                                    : '-'}
                            </TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </TableContainer>

            {/* Last 6 Months MM Trap, Size Risk & Sell-Side Comparison */}
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 700 }}>
                Last 6 Months — MM Trap &amp; Size Risk Comparison ({last6MonthsMmComparison.totalCount} Trades)
            </Typography>

            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, gap: 3, mb: 4 }}>
                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e0e0e0', borderRadius: 2, flex: 1 }}>
                    <Table size="small">
                        <TableHead sx={{ bgcolor: '#f8fafc' }}>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>Entry MM Situation</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Trades</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Win %</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Avg Size</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Avg Ret %</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Net P&amp;L</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            <TableRow sx={{ bgcolor: '#f0fdf4' }}>
                                <TableCell sx={{ fontWeight: 700, color: '#059669' }}>Clean MM Entries (Fresh Thrust / Balanced)</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.clean.count}</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.clean.winPct.toFixed(1)}%</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.clean.avgSizePct.toFixed(1)}%</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.clean.avgRetPct.toFixed(2)}%</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 600, color: last6MonthsMmComparison.clean.netPnl >= 0 ? '#059669' : '#dc2626' }}>
                                    {last6MonthsMmComparison.clean.netPnl >= 0 ? '+' : ''}₹{formatToIndianUnits(last6MonthsMmComparison.clean.netPnl)}
                                </TableCell>
                            </TableRow>
                            <TableRow sx={{ bgcolor: '#fffbeb' }}>
                                <TableCell sx={{ fontWeight: 700, color: '#b45309' }}>Trap / Caution MM (D3+ / Squat / Weak)</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.trap.count}</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.trap.winPct.toFixed(1)}%</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.trap.avgSizePct.toFixed(1)}%</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.trap.avgRetPct.toFixed(2)}%</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 600, color: last6MonthsMmComparison.trap.netPnl >= 0 ? '#059669' : '#dc2626' }}>
                                    {last6MonthsMmComparison.trap.netPnl >= 0 ? '+' : ''}₹{formatToIndianUnits(last6MonthsMmComparison.trap.netPnl)}
                                </TableCell>
                            </TableRow>
                            <TableRow sx={{ bgcolor: '#fef2f2' }}>
                                <TableCell sx={{ fontWeight: 700, color: '#dc2626' }}>High Size Risk (≥10% Size in Trap MM)</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.highSizeRisk.count}</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.highSizeRisk.winPct.toFixed(1)}%</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.highSizeRisk.avgSizePct.toFixed(1)}%</TableCell>
                                <TableCell align="right">{last6MonthsMmComparison.highSizeRisk.avgRetPct.toFixed(2)}%</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700, color: last6MonthsMmComparison.highSizeRisk.netPnl >= 0 ? '#059669' : '#dc2626' }}>
                                    {last6MonthsMmComparison.highSizeRisk.netPnl >= 0 ? '+' : ''}₹{formatToIndianUnits(last6MonthsMmComparison.highSizeRisk.netPnl)}
                                </TableCell>
                            </TableRow>
                            {last6MonthsMmComparison.entryRegimeRows.map((r) => (
                                <TableRow key={`entry_${r.regime}`}>
                                    <TableCell sx={{ pl: 3, fontSize: '0.8rem', color: '#475569' }}>↳ {r.regime}</TableCell>
                                    <TableCell align="right">{r.count}</TableCell>
                                    <TableCell align="right">{r.winPct.toFixed(1)}%</TableCell>
                                    <TableCell align="right">{r.avgSizePct.toFixed(1)}%</TableCell>
                                    <TableCell align="right">{r.avgRetPct.toFixed(2)}%</TableCell>
                                    <TableCell align="right" sx={{ color: r.netPnl >= 0 ? '#059669' : '#dc2626' }}>
                                        {r.netPnl >= 0 ? '+' : ''}₹{formatToIndianUnits(r.netPnl)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>

                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e0e0e0', borderRadius: 2, flex: 1 }}>
                    <Table size="small">
                        <TableHead sx={{ bgcolor: '#f8fafc' }}>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>Sell-Side (Exit) MM Context</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Trades</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Win %</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Avg Size</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Avg Ret %</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Net P&amp;L</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {last6MonthsMmComparison.exitRegimeRows.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} align="center" sx={{ py: 3, color: '#64748b' }}>
                                        No completed trades in the last 6 months.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                last6MonthsMmComparison.exitRegimeRows.map((r) => (
                                    <TableRow key={`exit_${r.regime}`}>
                                        <TableCell>
                                            <Chip label={r.regime} size="small" sx={{ height: 22, fontSize: '0.72rem', fontWeight: 600, ...getRegimeChipStyle(r.regime) }} />
                                        </TableCell>
                                        <TableCell align="right">{r.count}</TableCell>
                                        <TableCell align="right">{r.winPct.toFixed(1)}%</TableCell>
                                        <TableCell align="right">{r.avgSizePct.toFixed(1)}%</TableCell>
                                        <TableCell align="right">{r.avgRetPct.toFixed(2)}%</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 600, color: r.netPnl >= 0 ? '#059669' : '#dc2626' }}>
                                            {r.netPnl >= 0 ? '+' : ''}₹{formatToIndianUnits(r.netPnl)}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>

            {/* {equityCurveData.length > 0 && (
                <Box sx={{ mt: 4, p: 2, border: '1px solid #e0e0e0', borderRadius: 2, bgcolor: '#fff' }}>
                    <Typography variant="h6" sx={{ mb: 2, fontWeight: 700 }}>
                        Equity Curve
                    </Typography>
                    <Box sx={{ height: 350, width: '100%' }}>
                        <LineChart
                            dataset={equityCurveData}
                            xAxis={[{ 
                                dataKey: 'id',
                                valueFormatter: (val) => equityCurveData.find(d => d.id === val)?.label || val
                            }]}
                            series={[{
                                dataKey: 'equity',
                                area: true,
                                color: '#059669',
                                showMark: false
                            }]}
                            margin={{ left: 60, right: 20, top: 20, bottom: 30 }}
                        />
                    </Box>
                </Box>
            )} */}
        </Box>
    );
};

export default PaperHoldings;
