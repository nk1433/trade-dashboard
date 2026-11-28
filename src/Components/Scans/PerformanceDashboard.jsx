import React, { useState, useEffect } from 'react';
import {
    Box, Typography, Paper, CircularProgress, Chip,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    ToggleButton, ToggleButtonGroup, List, ListItem, ListItemButton,
    Button, Menu, MenuItem, ListItemIcon
} from '@mui/material';
import FlagIcon from '@mui/icons-material/Flag';
import axios from 'axios';
import { BACKEND_URL } from '../../utils/config';
import universeData from '../../index/universe.json';

    const PerformanceDashboard = ({
        selectedDate,
        addSymbolsToWatchlist,
        createCustomList,
        customLists = [],
        onNotify
    }) => {
        const [performanceData, setPerformanceData] = useState({ 3: [], 5: [] });
        const [loading, setLoading] = useState(false);
        const [metaInfo, setMetaInfo] = useState({ 3: null, 5: null });
        const [selectedLookback, setSelectedLookback] = useState(3);
        const [selectedStrategyType, setSelectedStrategyType] = useState(null);
        const [anchorEl, setAnchorEl] = useState(null);

        const universeMap = React.useMemo(() => {
            return universeData.reduce((acc, item) => {
                acc[item.tradingsymbol] = item.industry || item.sector || '-';
                return acc;
            }, {});
        }, []);

        const handleOpenMenu = (event) => setAnchorEl(event.currentTarget);
        const handleCloseMenu = () => setAnchorEl(null);

            const getSignalSymbols = () => {
                if (!activeStrategy?.signals) return [];
                return [...new Set(
                    activeStrategy.signals
                        .map((s) => s.tradingSymbol || (s.symbol?.includes('|') ? s.symbol.split('|').pop() : s.symbol))
                        .filter(Boolean)
                )];
            };

            const handleAddToWatchlist = (listName, displayName) => {
                const symbols = getSignalSymbols();
                if (symbols.length === 0) return;

                if (addSymbolsToWatchlist) {
                    addSymbolsToWatchlist(symbols, listName);
                } else {
                    window.dispatchEvent(new CustomEvent('ADD_SYMBOLS_EVENT', {
                        detail: { symbols, listName }
                    }));
                }
                onNotify?.(`Added ${symbols.length} symbols to "${displayName || listName}" watchlist!`);
                handleCloseMenu();
            };

            const fetchPerformance = async () => {
                setLoading(true);
                const token = localStorage.getItem('token');
                try {
                    const [res3, res5] = await Promise.all([
                        axios.get(`${BACKEND_URL}/api/scans/performance`, { params: { days: 3 }, headers: { Authorization: `Bearer ${token}` } }),
                        axios.get(`${BACKEND_URL}/api/scans/performance`, { params: { days: 5 }, headers: { Authorization: `Bearer ${token}` } })
                    ]);

                    const cachedHighsStr = localStorage.getItem(`historicalHighs_${selectedDate}`);
                    let historicalHighs = {};
                    if (cachedHighsStr) {
                        try {
                            historicalHighs = JSON.parse(cachedHighsStr);
                        } catch (e) { }
                    }

                    const injectHighs = (data, daysCount) => {
                        if (!data) return [];
                        return data.map(strategy => {
                            let givenBackCount = 0;

                            const newSignals = strategy.signals.map(signal => {
                                const maxHighPx = historicalHighs[signal.symbol]?.[`max${daysCount}d`];
                                let maxPctReturn = null;
                                if (maxHighPx && signal.scanPrice) {
                                    maxPctReturn = parseFloat((((maxHighPx - signal.scanPrice) / signal.scanPrice) * 100).toFixed(2));
                                }

                                if (maxPctReturn > 0 && signal.pctReturn <= 0) {
                                    givenBackCount++;
                                }

                                return {
                                    ...signal,
                                    maxHighPx,
                                    maxPctReturn
                                };
                            });

                            const givenBackRate = strategy.totalSignals > 0
                                ? ((givenBackCount / strategy.totalSignals) * 100).toFixed(2)
                                : 0;

                            return {
                                ...strategy,
                                givenBackRate,
                                signals: newSignals
                            };
                        });
                    };

                    setPerformanceData({
                        3: injectHighs(res3.data?.status === 'success' ? res3.data.data : [], 3),
                        5: injectHighs(res5.data?.status === 'success' ? res5.data.data : [], 5)
                    });

                    setMetaInfo({
                        3: res3.data?.meta || null,
                        5: res5.data?.meta || null
                    });
                } catch (error) {
                    console.error("Failed to fetch performance data:", error);
                } finally {
                    setLoading(false);
                }
            };

            useEffect(() => {
                fetchPerformance();
            }, []);

            useEffect(() => {
                const currentData = performanceData[selectedLookback];
                if (currentData && currentData.length > 0) {
                    // Check if selectedStrategyType exists in current data
                    const exists = currentData.find(s => s.scanType === selectedStrategyType);
                    if (!exists) {
                        setSelectedStrategyType(currentData[0].scanType);
                    }
                } else {
                    setSelectedStrategyType(null);
                }
            }, [performanceData, selectedLookback, selectedStrategyType]);

            const handleLookbackChange = (event, newValue) => {
                if (newValue !== null) {
                    setSelectedLookback(newValue);
                }
            };

            const currentStrategies = performanceData[selectedLookback] || [];
            const activeStrategy = currentStrategies.find(s => s.scanType === selectedStrategyType);
            const meta = metaInfo[selectedLookback];

            return (
                <Box sx={{ mt: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
                        <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em', color: 'text.primary' }}>
                            Signal Performance Tracker
                        </Typography>
                        <ToggleButtonGroup
                            value={selectedLookback}
                            exclusive
                            onChange={handleLookbackChange}
                            size="small"
                            sx={{
                                bgcolor: '#fff',
                                '& .MuiToggleButton-root': {
                                    color: '#71717a',
                                    borderColor: '#e4e4e7',
                                    '&.Mui-selected': {
                                        bgcolor: '#f4f4f5',
                                        color: '#18181b',
                                        borderColor: '#52525b',
                                    },
                                    '&.Mui-selected:hover': {
                                        bgcolor: '#e4e4e7',
                                    },
                                },
                            }}
                        >
                            <ToggleButton value={3} sx={{ px: 3, fontWeight: 600 }}>3 Days</ToggleButton>
                            <ToggleButton value={5} sx={{ px: 3, fontWeight: 600 }}>5 Days</ToggleButton>
                        </ToggleButtonGroup>
                    </Box>

                    {loading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4, flex: 1, alignItems: 'center' }}>
                            <CircularProgress sx={{ color: 'text.primary' }} />
                        </Box>
                    ) : currentStrategies.length === 0 ? (
                        <Paper sx={{ p: 4, textAlign: 'center', border: '1px solid var(--border-color)', boxShadow: 'none' }}>
                            <Typography sx={{ color: 'text.secondary', fontWeight: 500 }}>No historical scan data available for {selectedLookback} days.</Typography>
                        </Paper>
                    ) : (
                        <Box sx={{ display: 'flex', gap: 3, flex: 1, flexDirection: { xs: 'column', md: 'row' }, minHeight: 0 }}>
                            {/* Left Side: Strategy Selection */}
                            <Paper sx={{ width: { xs: '100%', md: 350 }, display: 'flex', flexDirection: 'column', border: '1px solid var(--border-color)', boxShadow: 'none', borderRadius: 2, overflow: 'hidden', bgcolor: 'var(--bg-primary)' }}>
                                <Box sx={{ p: 2, borderBottom: '1px solid var(--border-color)', bgcolor: 'var(--bg-secondary)' }}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase' }}>
                                        Scan Strategies
                                    </Typography>
                                    {meta?.targetDate && (
                                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                            Target Date: {meta.targetDate}
                                        </Typography>
                                    )}
                                </Box>
                                <List sx={{ p: 0, overflowY: 'auto', flex: 1 }}>
                                    {currentStrategies.map((strategy) => {
                                        const isSelected = strategy.scanType === selectedStrategyType;
                                        return (
                                            <ListItem key={strategy.scanType} disablePadding sx={{ borderBottom: '1px solid var(--border-color)' }}>
                                                <ListItemButton
                                                    selected={isSelected}
                                                    onClick={() => setSelectedStrategyType(strategy.scanType)}
                                                    sx={{
                                                        display: 'flex', flexDirection: 'column', alignItems: 'flex-start', py: 1.5,
                                                        borderLeft: isSelected ? '3px solid #52525b' : '3px solid transparent',
                                                        '&.Mui-selected': { bgcolor: '#f4f4f5' },
                                                        '&.Mui-selected:hover': { bgcolor: '#ececef' },
                                                    }}
                                                >
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', mb: 1 }}>
                                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: isSelected ? '#18181b' : '#3f3f46' }}>
                                                            {strategy.scanType.toUpperCase()}
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                                                            {strategy.totalSignals} signals
                                                        </Typography>
                                                    </Box>
                                                    <Box display="flex" gap={1.5} width="100%">
                                                        <Box display="flex" alignItems="center">
                                                            <Typography variant="caption" sx={{ mr: 0.5, color: 'text.secondary', fontWeight: 600 }}>Win:</Typography>
                                                            <Chip size="small" label={`${strategy.winRate}%`} variant="outlined" sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700, borderColor: 'var(--border-color)', borderRadius: '4px' }} />
                                                        </Box>
                                                        <Box display="flex" alignItems="center">
                                                            <Typography variant="caption" sx={{ mr: 0.5, color: 'text.secondary', fontWeight: 600 }}>Avg:</Typography>
                                                            <Chip size="small" label={`${strategy.avgReturn > 0 ? '+' : ''}${strategy.avgReturn}%`} variant="outlined" sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700, borderColor: 'var(--border-color)', borderRadius: '4px' }} />
                                                        </Box>
                                                        <Box display="flex" alignItems="center">
                                                            <Typography variant="caption" sx={{ mr: 0.5, color: 'text.secondary', fontWeight: 600 }}>Given Back:</Typography>
                                                            <Chip size="small" label={`${strategy.givenBackRate}%`} variant="outlined" sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700, borderColor: 'var(--border-color)', borderRadius: '4px' }} />
                                                        </Box>
                                                    </Box>
                                                </ListItemButton>
                                            </ListItem>
                                        );
                                    })}
                                </List>
                            </Paper>

                            {/* Right Side: Data Table */}
                            <Paper sx={{ flex: 1, display: 'flex', flexDirection: 'column', border: '1px solid var(--border-color)', boxShadow: 'none', borderRadius: 2, overflow: 'hidden', bgcolor: 'var(--bg-primary)' }}>
                                {activeStrategy ? (
                            <>
                                        <Box sx={{ p: 2, borderBottom: '1px solid var(--border-color)', bgcolor: 'var(--bg-secondary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'text.primary' }}>
                                                {activeStrategy.scanType.toUpperCase()} Signals
                                            </Typography>
                                            <Button
                                                variant="outlined"
                                                size="small"
                                                startIcon={<FlagIcon fontSize="small" />}
                                                onClick={handleOpenMenu}
                                                sx={{ borderColor: 'var(--border-color)', color: 'text.primary', fontWeight: 600 }}
                                            >
                                                Add to Watchlist
                                            </Button>
                                            <Menu
                                                anchorEl={anchorEl}
                                                open={Boolean(anchorEl)}
                                                onClose={handleCloseMenu}
                                                PaperProps={{
                                                    sx: { mt: 1, border: '1px solid var(--border-color)', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }
                                                }}
                                            >
                                                    <MenuItem onClick={() => handleAddToWatchlist('red', 'Red List')}>
                                                        <ListItemIcon><FlagIcon sx={{ color: '#ff5252' }} fontSize="small" /></ListItemIcon>
                                                        <Typography variant="body2" fontWeight={500}>Red List</Typography>
                                                    </MenuItem>
                                                        <MenuItem onClick={() => handleAddToWatchlist('blue', 'Blue List')}>
                                                            <ListItemIcon><FlagIcon sx={{ color: '#448aff' }} fontSize="small" /></ListItemIcon>
                                                            <Typography variant="body2" fontWeight={500}>Blue List</Typography>
                                                        </MenuItem>
                                                            <MenuItem onClick={() => handleAddToWatchlist('green', 'Green List')}>
                                                                <ListItemIcon><FlagIcon sx={{ color: '#69f0ae' }} fontSize="small" /></ListItemIcon>
                                                                <Typography variant="body2" fontWeight={500}>Green List</Typography>
                                                            </MenuItem>
                                                                <MenuItem onClick={() => handleAddToWatchlist('orange', 'Orange List')}>
                                                                    <ListItemIcon><FlagIcon sx={{ color: '#ffab40' }} fontSize="small" /></ListItemIcon>
                                                                    <Typography variant="body2" fontWeight={500}>Orange List</Typography>
                                                                </MenuItem>
                                                                    <MenuItem onClick={() => handleAddToWatchlist('purple', 'Purple List')}>
                                                                        <ListItemIcon><FlagIcon sx={{ color: '#e040fb' }} fontSize="small" /></ListItemIcon>
                                                                        <Typography variant="body2" fontWeight={500}>Purple List</Typography>
                                                                    </MenuItem>
                                                                    {customLists.map((listName) => (
                                                                        <MenuItem key={listName} onClick={() => handleAddToWatchlist(listName, listName)}>
                                                                            <ListItemIcon><FlagIcon sx={{ color: '#52525b' }} fontSize="small" /></ListItemIcon>
                                                                            <Typography variant="body2" fontWeight={500}>{listName}</Typography>
                                                                        </MenuItem>
                                                                    ))}
                                                                    <MenuItem onClick={() => {
                                                                        const name = window.prompt('Enter new watchlist name:');
                                                                            const trimmed = name?.trim();
                                                                            if (trimmed) {
                                                                                if (createCustomList) {
                                                                                    createCustomList(trimmed);
                                                                                } else {
                                                                                    window.dispatchEvent(new CustomEvent('CREATE_CUSTOM_LIST_EVENT', { detail: { listName: trimmed } }));
                                                                                }
                                                                                handleAddToWatchlist(trimmed, trimmed);
                                                                            } else {
                                                                                handleCloseMenu();
                                                                            }
                                                                        }
                                                                    }>
                                                                        <ListItemIcon><FlagIcon sx={{ color: 'text.secondary' }} fontSize="small" /></ListItemIcon>
                                                                        <Typography variant="body2" fontWeight={500}>Create Custom List...</Typography>
                                                                    </MenuItem>
                                                                </Menu>
                                                            </Box>
                                                            <TableContainer sx={{ flex: 1, overflowY: 'auto' }}>
                                                                <Table size="small" stickyHeader>
                                                                    <TableHead>
                                                                        <TableRow>
                                                                            <TableCell sx={{ fontSize: '0.75rem', py: 1.5, fontWeight: 700, textTransform: 'uppercase', color: 'text.secondary', bgcolor: 'var(--bg-secondary)' }}>Symbol</TableCell>
                                                                            <TableCell sx={{ fontSize: '0.75rem', py: 1.5, fontWeight: 700, textTransform: 'uppercase', color: 'text.secondary', bgcolor: 'var(--bg-secondary)' }}>Industry/Sector</TableCell>
                                                                            <TableCell align="right" sx={{ fontSize: '0.75rem', py: 1.5, fontWeight: 700, textTransform: 'uppercase', color: 'text.secondary', bgcolor: 'var(--bg-secondary)' }}>Scan Px</TableCell>
                                                                            <TableCell align="right" sx={{ fontSize: '0.75rem', py: 1.5, fontWeight: 700, textTransform: 'uppercase', color: 'text.primary', bgcolor: 'var(--bg-secondary)' }}>Peak Px</TableCell>
                                                                            <TableCell align="right" sx={{ fontSize: '0.75rem', py: 1.5, fontWeight: 700, textTransform: 'uppercase', color: 'text.secondary', bgcolor: 'var(--bg-secondary)' }}>Cur Px</TableCell>
                                                                            <TableCell align="right" sx={{ fontSize: '0.75rem', py: 1.5, fontWeight: 700, textTransform: 'uppercase', color: 'text.primary', bgcolor: 'var(--bg-secondary)' }}>Peak %</TableCell>
                                                                            <TableCell align="right" sx={{ fontSize: '0.75rem', py: 1.5, fontWeight: 700, textTransform: 'uppercase', color: 'text.secondary', bgcolor: 'var(--bg-secondary)' }}>Cur %</TableCell>
                                                                        </TableRow>
                                                                    </TableHead>
                                                                    <TableBody>
                                                                        {activeStrategy.signals.map((signal) => (
                                                                            <TableRow key={signal.symbol} hover sx={{ '& td': { borderColor: 'var(--border-color)' } }}>
                                                                                <TableCell component="th" scope="row" sx={{ fontSize: '0.8rem', py: 1, fontWeight: 600, color: 'text.primary' }}>
                                                                                    {signal.tradingSymbol}
                                                                                </TableCell>
                                                                                <TableCell sx={{ fontSize: '0.75rem', py: 1, color: 'text.secondary' }}>
                                                                                    {universeMap[signal.tradingSymbol] || '-'}
                                                                                </TableCell>
                                                                                <TableCell align="right" sx={{ fontSize: '0.8rem', py: 1, color: 'text.secondary', fontFamily: 'monospace' }}>
                                                                                    {signal.scanPrice?.toFixed(1)}
                                                                                </TableCell>
                                                                                <TableCell align="right" sx={{ fontSize: '0.8rem', py: 1, color: 'text.primary', fontWeight: 700, fontFamily: 'monospace' }}>
                                                                                    {signal.maxHighPx ? `${signal.maxHighPx.toFixed(1)}` : '-'}
                                                                                </TableCell>
                                                                                <TableCell align="right" sx={{ fontSize: '0.8rem', py: 1, color: 'text.secondary', fontFamily: 'monospace' }}>
                                                                                    {signal.currentPrice?.toFixed(1)}
                                                                                </TableCell>
                                                                                <TableCell align="right" sx={{ fontSize: '0.8rem', py: 1, color: 'text.primary', fontWeight: 700, fontFamily: 'monospace' }}>
                                                                                    {signal.maxPctReturn ? `${signal.maxPctReturn > 0 ? '+' : ''}${signal.maxPctReturn}%` : '-'}
                                                                                </TableCell>
                                                                                <TableCell align="right" sx={{ fontSize: '0.8rem', py: 1, color: 'text.secondary', fontWeight: 600, fontFamily: 'monospace' }}>
                                                                                    {signal.pctReturn > 0 ? '+' : ''}{signal.pctReturn}%
                                                                                </TableCell>
                                                                            </TableRow>
                                                                        ))}
                                                                    </TableBody>
                                                                </Table>
                                                            </TableContainer>
                                                        </>
                                                        ) : (
                                                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1, p: 4 }}>
                                                            <Typography sx={{ color: 'text.secondary' }}>Select a strategy from the left to view signals.</Typography>
                                                        </Box>
                        )}
                                                    </Paper>
                                                </Box>
            )}
                                        </Box>
                                        );
};

                                        export default PerformanceDashboard;
