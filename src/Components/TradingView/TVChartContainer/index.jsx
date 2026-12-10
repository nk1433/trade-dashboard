import React from "react";
import {
    Box, Typography, Divider, IconButton, Menu, MenuItem, Checkbox, FormControlLabel,
    Popover, FormGroup, Button, Dialog, DialogTitle, DialogContent, DialogActions,
    TextField, Autocomplete, Chip, Tabs, Tab, InputAdornment, Select, FormControl, InputLabel
} from '@mui/material';
import { useSelector } from 'react-redux';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import AddIcon from '@mui/icons-material/Add';
import SettingsIcon from '@mui/icons-material/Settings';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import FlagIcon from '@mui/icons-material/Flag';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import CheckIcon from '@mui/icons-material/Check';

import WatchList from "../../Watchlist/Table";
import OrderPanel from '../../Watchlist/OrderPanel';
import FlagMenu from '../../Watchlist/FlagMenu';
import SectorIndustryFilter from '../../Watchlist/SectorIndustryFilter';
import { useTVChartContainer } from './useTVChartContainer';
import { styles } from './styles';
import { ArrowUpward, ArrowDownward } from '@mui/icons-material';
import moment from "moment";
import universe from '../../../index/universe.json';
import { filterAndSortUniverse } from '../../../utils/symbolSearch';

// Colors for the menu items are now handled via LIST_METADATA in useTVChartContainer

const TVChartContainer = () => {
    const {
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
        selectedRowId,
        handleSettingsClick,
        handleSettingsClose,
        openSettings,
        settingsAnchorEl,
        handleColumnToggle,
        AVAILABLE_COLUMNS,
        flaggedStocks,
        toggleFlag,
        addSymbolsToWatchlist,
        clearFlaggedList,
        customLists,
        createCustomList,
        deleteCustomList,
        LIST_METADATA,
        SCAN_KEYS,
        FLAG_KEYS,
        newsItems,
        selectedSector,
        selectedIndustry,
        sectorOptions,
        industryOptions,
        handleSectorChange,
        handleIndustryChange,
        clearSectorIndustryFilters
    } = useTVChartContainer();

    const tradingMode = useSelector((state) => state.settings?.tradingMode || 'PAPER');
    const token = useSelector((state) => state.auth?.token);
    const [orderPanelOpen, setOrderPanelOpen] = React.useState(false);
    const [moreAnchorEl, setMoreAnchorEl] = React.useState(null);

    // Switcher Popover state
    const [listSearch, setListSearch] = React.useState('');
    const [switcherTab, setSwitcherTab] = React.useState(0); // 0: Scans, 1: Watchlists

    // Add Symbol Dialog state
    const [addDialogOpen, setAddDialogOpen] = React.useState(false);
    const [targetWatchlist, setTargetWatchlist] = React.useState('');
    const [selectedInstruments, setSelectedInstruments] = React.useState([]);
    const [symbolInput, setSymbolInput] = React.useState('');

    // Resizer state
    const [sidePanelWidth, setSidePanelWidth] = React.useState(380);

    const handleMouseMove = React.useCallback((e) => {
        const newWidth = window.innerWidth - e.clientX;
        if (newWidth > 200 && newWidth < 800) {
            setSidePanelWidth(newWidth);
        }
    }, []);

    const handleMouseUp = React.useCallback(() => {
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';
    }, [handleMouseMove]);

    const handleMouseDown = (e) => {
        e.preventDefault();
        document.addEventListener("mousemove", handleMouseMove);
        document.addEventListener("mouseup", handleMouseUp);
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
    };

    const activeScript = React.useMemo(() => {
        if (!selectedRowId || !scriptsToShow) return null;
        return Object.values(scriptsToShow).find(s => (s.instrumentKey || s.symbol) === selectedRowId);
    }, [selectedRowId, scriptsToShow]);

    const safeFormat = (val, toFixed = 2) => {
        if (val == null || isNaN(Number(val))) return '-';
        return Number(val).toFixed(toFixed);
    };

    const formatTurnover = (val) => {
        if (!val || isNaN(val)) return '-';
        if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)}Cr`;
        if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L`;
        return `₹${val.toLocaleString()}`;
    };

    const isFlagList = FLAG_KEYS.includes(selectedIndex) || customLists.includes(selectedIndex);

    const resolveListName = React.useCallback((key) => (
        customLists.includes(key) ? key : key.replace('List', '')
    ), [customLists]);

    const availableWatchlists = React.useMemo(() => [
        ...FLAG_KEYS.map((key) => ({
            value: key.replace('List', ''),
            label: LIST_METADATA[key]?.label || key,
            color: LIST_METADATA[key]?.color || 'gray',
            isCustom: false,
        })),
        ...customLists.map((name) => ({
            value: name,
            label: name,
            color: 'gray',
            isCustom: true,
        })),
    ], [customLists, LIST_METADATA, FLAG_KEYS]);

    React.useEffect(() => {
        if (openMenu) {
            setListSearch('');
            setSwitcherTab(isFlagList ? 1 : 0);
        }
    }, [openMenu, isFlagList]);

    const handleAddScript = () => {
        const defaultTarget = isFlagList
            ? resolveListName(selectedIndex)
            : (customLists[0] || 'red');
        setTargetWatchlist(defaultTarget);
        setSelectedInstruments([]);
        setSymbolInput('');
        setAddDialogOpen(true);
    };

    const handleConfirmAddScripts = () => {
        if (!targetWatchlist || selectedInstruments.length === 0) return;
        const symbols = selectedInstruments
            .map((inst) => inst.tradingsymbol)
            .filter(Boolean);
        if (symbols.length > 0) {
            addSymbolsToWatchlist(symbols, targetWatchlist);
        }
        setAddDialogOpen(false);
        setSelectedInstruments([]);
        setSymbolInput('');
    };

    const universeOptions = React.useMemo(() => {
        return filterAndSortUniverse(universe, symbolInput, 60);
    }, [symbolInput]);

    const handleClearList = () => {
        if (isFlagList) {
            const listName = customLists.includes(selectedIndex) ? selectedIndex : selectedIndex.replace('List', '');
            if (window.confirm(`Are you sure you want to clear all scripts from the ${listName} list?`)) {
                clearFlaggedList(listName);
            }
        }
    };

    const handleMoreClick = (event) => {
        setMoreAnchorEl(event.currentTarget);
    };

    const handleMoreClose = () => {
        setMoreAnchorEl(null);
    };

    const handleCreateCustomList = () => {
        const name = window.prompt("Enter new watchlist name:");
        if (name) {
            createCustomList(name);
        }
        handleMoreClose();
    };

    const handleDeleteCustomList = () => {
        if (customLists.includes(selectedIndex)) {
            if (window.confirm(`Are you sure you want to delete the watchlist "${selectedIndex}"?`)) {
                deleteCustomList(selectedIndex);
            }
        }
        handleMoreClose();
    };

    const renderScanLabel = (key, showCount = true) => {
        const count = counts[key] || 0;
        const countElement = showCount ? <span style={{ color: 'black', marginLeft: '4px' }}>{count}</span> : null;
        const labelStyle = { display: 'flex', alignItems: 'center', fontWeight: 'bold', gap: 0.5 };

        if (customLists.includes(key)) {
            return (
                <Box sx={{ ...labelStyle }}>
                    <FlagIcon sx={{ color: 'gray', fontSize: 18, mr: 0.5 }} />
                    <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                        {key}
                    </Typography>
                    {countElement}
                </Box>
            );
        }

        const metadata = LIST_METADATA[key];
        if (!metadata) return null;

        if (metadata.icon === 'up' || metadata.icon === 'down') {
            const Icon = metadata.icon === 'up' ? ArrowUpward : ArrowDownward;
            return (
                <Box sx={{ ...labelStyle, color: metadata.color }}>
                    <Icon fontSize="small" /> {metadata.shortLabel} {countElement}
                </Box>
            );
        } else if (metadata.icon === 'flag') {
            return (
                <Box sx={{ ...labelStyle }}>
                    <FlagIcon sx={{ color: metadata.color, fontSize: 18, mr: 0.5 }} />
                    <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                        {key.replace('List', '')} List
                    </Typography>
                    {countElement}
                </Box>
            );
        }

        return (
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Typography variant="subtitle2" fontWeight={600}>{metadata.label}</Typography>
                {showCount && key !== 'all' && countElement}
                {showCount && key === 'all' && <span style={{ color: 'black', marginLeft: '4px' }}>({count})</span>}
            </Box>
        );
    };

    const sortedNewsItems = React.useMemo(() => {
        if (!newsItems || !Array.isArray(newsItems)) return [];
        return [...newsItems].sort((a, b) => b.published_time - a.published_time);
    }, [newsItems]);

    return (
        <Box sx={styles.container}>
            {sortedNewsItems && sortedNewsItems.length > 0 && (
                <Box sx={{
                    // bgcolor: '#000000',

                    py: 0.5,
                    px: 2,
                    // borderBottom: '1px solid #333333',
                    fontSize: '0.85rem',
                    fontWeight: 500,
                    display: 'flex',
                    alignItems: 'center'
                }}>
                    <strong style={{ marginRight: '15px', whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: '1px' }}>LATEST NEWS:</strong>
                    <marquee behavior="scroll" direction="left" scrollamount="5" style={{ display: 'flex', alignItems: 'center' }}>
                        {sortedNewsItems.map((news, idx) => (
                            <span key={idx} style={{ marginRight: '30px' }}>
                                <a href={news.article_link} target="_blank" rel="noreferrer" style={{ color: '#000000', textDecoration: 'none' }}>
                                    {moment(news.published_time).format('D MMMM YYYY H:mm')} - {news.heading}
                                </a>
                                {idx < sortedNewsItems.length - 1 && (
                                    <span style={{ marginLeft: '30px', color: '#888888' }}>{' • '}</span>
                                )}
                            </span>
                        ))}
                    </marquee>
                </Box>
            )}
            <Box sx={styles.mainRow}>
                {/* Chart Area */}
                <Box sx={{ ...styles.chartWrapper, display: 'flex', flexDirection: 'column' }}>
                    {activeScript && (
                        <Box sx={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            px: 2, py: 1, bgcolor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)',
                            minHeight: '40px'
                        }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    <FlagMenu
                                        currentFlags={flaggedStocks[activeScript.symbol] || flaggedStocks[activeScript.instrumentKey] || []}
                                        onFlagChange={(flag) => toggleFlag(activeScript.symbol, flag)}
                                    />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{activeScript.symbol}</Typography>
                                </Box>
                                <Typography variant="body2" sx={{ color: activeScript.isUpDay ? '#26a69a' : '#ef5350', fontWeight: 500 }}>
                                    ₹{safeFormat(activeScript.ltp)}
                                </Typography>
                                <Typography variant="body2" sx={{ color: activeScript.isUpDay ? '#26a69a' : '#ef5350' }}>
                                    {activeScript.changePercentage > 0 ? '+' : ''}{safeFormat(activeScript.changePercentage)}%
                                </Typography>
                                <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />

                                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                    Turnover: <span style={{ fontWeight: 600 }}>{formatTurnover((activeScript.dayVolume || 0) * (activeScript.ltp || 0))}</span>
                                </Typography>
                                <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />

                                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                    Vol ROC: <span style={{ color: activeScript.currentMinuteVolume > 0 ? '#26a69a' : '#ef5350', fontWeight: 600 }}>
                                        {safeFormat(activeScript.currentMinuteVolume)}%
                                    </span>
                                </Typography>
                                <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />

                                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                    R-Vol: <span style={{ fontWeight: 600 }}>{safeFormat(activeScript.relativeVolumePercentage)}%</span>
                                </Typography>
                                <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />

                                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                    Gap: <span style={{ fontWeight: 600 }}>{safeFormat(activeScript.gapPercentage)}%</span>
                                </Typography>
                                <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />

                                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                    Close Str: <span style={{ fontWeight: 600 }}>{safeFormat(activeScript.barClosingStrength)}%</span>
                                </Typography>
                                {activeScript.sl > 0 && (
                                    <>
                                        <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
                                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                            SL: <span style={{ fontWeight: 600 }}>₹{safeFormat(activeScript.sl)}</span>
                                        </Typography>
                                    </>
                                )}
                            </Box>
                            <Button
                                variant="contained"
                                size="small"
                                sx={{
                                    height: 28,
                                    fontSize: '0.75rem',
                                    textTransform: 'none',
                                    bgcolor: '#000',
                                    color: '#fff',
                                    '&:hover': { bgcolor: '#333' }
                                }}
                                onClick={() => setOrderPanelOpen(true)}
                            >
                                Trade {activeScript.symbol}
                            </Button>
                        </Box>
                    )}
                    <div ref={chartContainerRef} style={{ ...styles.chartContainer, flex: 1 }} />
                </Box>

                {/* Resizer Handle */}
                <Box
                    onMouseDown={handleMouseDown}
                    sx={{
                        width: '5px',
                        cursor: 'col-resize',
                        backgroundColor: 'var(--border-color)',
                        zIndex: 10,
                        transition: 'background-color 0.2s',
                        '&:hover': {
                            backgroundColor: '#2196f3'
                        },
                        '&:active': {
                            backgroundColor: '#2196f3'
                        }
                    }}
                />

                {/* Side Panel */}
                <Box sx={{ ...styles.sidePanel, width: sidePanelWidth }}>
                    {/* Header with Dropdown */}
                    <Box sx={styles.sidePanelHeader}>
                        <Box
                            onClick={handleMenuClick}
                            sx={styles.watchlistDropdown}
                        >
                            <Box sx={styles.watchlistTitle}>
                                {renderScanLabel(selectedIndex, false)}
                            </Box>
                            <KeyboardArrowDownIcon fontSize="small" color="action" />
                        </Box>
                        <Popover
                            anchorEl={anchorEl}
                            open={openMenu}
                            onClose={() => handleMenuClose(null)}
                            anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                            transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                            PaperProps={{
                                sx: {
                                    width: 340,
                                    maxHeight: 460,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    borderRadius: 2,
                                    overflow: 'hidden',
                                }
                            }}
                        >
                            {/* Quick Search */}
                            <Box sx={{ p: 1, borderBottom: '1px solid var(--border-color)' }}>
                                <TextField
                                    size="small"
                                    fullWidth
                                    autoFocus
                                    value={listSearch}
                                    onChange={(e) => setListSearch(e.target.value)}
                                    placeholder="Filter scans & watchlists..."
                                    InputProps={{
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <SearchIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                                            </InputAdornment>
                                        ),
                                        endAdornment: listSearch ? (
                                            <InputAdornment position="end">
                                                <IconButton size="small" onClick={() => setListSearch('')}>
                                                    <CloseIcon sx={{ fontSize: 14 }} />
                                                </IconButton>
                                            </InputAdornment>
                                        ) : null,
                                    }}
                                    sx={{ '& .MuiInputBase-root': { fontSize: '0.8rem', height: 32 } }}
                                />
                                {/* Pinned Quick Views */}
                                <Box sx={{ display: 'flex', gap: 0.75, mt: 1 }}>
                                    <Chip
                                        label={`All Symbols (${counts.all || 0})`}
                                        size="small"
                                        clickable
                                        onClick={() => handleMenuClose('all')}
                                        color={selectedIndex === 'all' ? 'primary' : 'default'}
                                        variant={selectedIndex === 'all' ? 'filled' : 'outlined'}
                                        sx={{ flex: 1, fontSize: '0.75rem', fontWeight: 600 }}
                                    />
                                    <Chip
                                        label={`Holdings (${counts.holdings || 0})`}
                                        size="small"
                                        clickable
                                        onClick={() => handleMenuClose('holdings')}
                                        color={selectedIndex === 'holdings' ? 'primary' : 'default'}
                                        variant={selectedIndex === 'holdings' ? 'filled' : 'outlined'}
                                        sx={{ flex: 1, fontSize: '0.75rem', fontWeight: 600 }}
                                    />
                                </Box>
                            </Box>

                            {listSearch.trim() ? (
                                <Box sx={{ overflowY: 'auto', py: 0.5, maxHeight: 330 }}>
                                    {[...SCAN_KEYS, ...FLAG_KEYS, ...customLists]
                                        .filter((key) => {
                                            const label = LIST_METADATA[key]?.label || LIST_METADATA[key]?.shortLabel || key;
                                            return label.toLowerCase().includes(listSearch.trim().toLowerCase());
                                        })
                                        .map((key) => (
                                            <MenuItem
                                                key={key}
                                                selected={selectedIndex === key}
                                                onClick={() => handleMenuClose(key)}
                                                sx={{ py: 0.75, display: 'flex', justifyContent: 'space-between' }}
                                            >
                                                {renderScanLabel(key)}
                                                {selectedIndex === key && <CheckIcon fontSize="small" color="primary" />}
                                            </MenuItem>
                                        ))}
                                </Box>
                            ) : (
                                <>
                                    <Tabs
                                        value={switcherTab}
                                        onChange={(_, val) => setSwitcherTab(val)}
                                        variant="fullWidth"
                                        sx={{ minHeight: 34, borderBottom: '1px solid var(--border-color)' }}
                                    >
                                        <Tab label={`Scans (${SCAN_KEYS.length})`} sx={{ minHeight: 34, py: 0.5, fontSize: '0.75rem', textTransform: 'none', fontWeight: 600 }} />
                                        <Tab label={`Watchlists (${FLAG_KEYS.filter(k => counts[k] >= 1).length + customLists.length})`} sx={{ minHeight: 34, py: 0.5, fontSize: '0.75rem', textTransform: 'none', fontWeight: 600 }} />
                                    </Tabs>

                                    <Box sx={{ overflowY: 'auto', py: 0.5, maxHeight: 300 }}>
                                        {switcherTab === 0 ? (
                                            SCAN_KEYS.map((key) => (
                                                <MenuItem
                                                    key={key}
                                                    selected={selectedIndex === key}
                                                    onClick={() => handleMenuClose(key)}
                                                    sx={{ py: 0.75, display: 'flex', justifyContent: 'space-between' }}
                                                >
                                                    {renderScanLabel(key)}
                                                    {selectedIndex === key && <CheckIcon fontSize="small" color="primary" />}
                                                </MenuItem>
                                            ))
                                        ) : (
                                            <>
                                                {FLAG_KEYS.filter(listKey => counts[listKey] >= 1).map((listKey) => (
                                                    <MenuItem
                                                        key={listKey}
                                                        selected={selectedIndex === listKey}
                                                        onClick={() => handleMenuClose(listKey)}
                                                        sx={{ py: 0.75, display: 'flex', justifyContent: 'space-between' }}
                                                    >
                                                        {renderScanLabel(listKey)}
                                                        {selectedIndex === listKey && <CheckIcon fontSize="small" color="primary" />}
                                                    </MenuItem>
                                                ))}
                                                {customLists.length > 0 && FLAG_KEYS.some(k => counts[k] >= 1) && <Divider sx={{ my: 0.5 }} />}
                                                {customLists.map((listKey) => (
                                                    <MenuItem
                                                        key={listKey}
                                                        selected={selectedIndex === listKey}
                                                        onClick={() => handleMenuClose(listKey)}
                                                        sx={{ py: 0.75, display: 'flex', justifyContent: 'space-between' }}
                                                    >
                                                        {renderScanLabel(listKey)}
                                                        {selectedIndex === listKey && <CheckIcon fontSize="small" color="primary" />}
                                                    </MenuItem>
                                                ))}
                                                <Divider sx={{ my: 0.5 }} />
                                                <MenuItem
                                                    onClick={() => {
                                                        handleMenuClose(null);
                                                        handleCreateCustomList();
                                                    }}
                                                    sx={{ py: 0.75, color: 'primary.main', fontWeight: 600, fontSize: '0.82rem' }}
                                                >
                                                    <AddIcon fontSize="small" sx={{ mr: 0.75 }} /> Create New Watchlist
                                                </MenuItem>
                                            </>
                                        )}
                                    </Box>
                                </>
                            )}
                        </Popover>

                        <Box>
                            {isFlagList && (
                                <IconButton size="small" onClick={handleClearList} title={`Clear ${customLists.includes(selectedIndex) ? selectedIndex : selectedIndex.replace('List', '')} list`}>
                                    <DeleteOutlineIcon fontSize="small" />
                                </IconButton>
                            )}
                            <IconButton size="small" onClick={handleSettingsClick} title="Settings">
                                <SettingsIcon fontSize="small" />
                            </IconButton>
                            <Popover
                                open={openSettings}
                                anchorEl={settingsAnchorEl}
                                onClose={handleSettingsClose}
                                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                            >
                                <Box sx={styles.popoverContent}>
                                    <Typography variant="subtitle2" sx={styles.subtitle}>Columns</Typography>
                                    <FormGroup>
                                        {AVAILABLE_COLUMNS.map((col) => (
                                            <FormControlLabel
                                                key={col.id}
                                                control={
                                                    <Checkbox
                                                        size="small"
                                                        checked={visibleColumns.includes(col.id)}
                                                        onChange={() => handleColumnToggle(col.id)}
                                                    />
                                                }
                                                label={<Typography variant="body2">{col.label}</Typography>}
                                            />
                                        ))}
                                    </FormGroup>
                                </Box>
                            </Popover>
                            <IconButton size="small" onClick={handleAddScript} title="Add script">
                                <AddIcon fontSize="small" />
                            </IconButton>

                            <IconButton size="small" onClick={handleMoreClick} title="More Options">
                                <MoreHorizIcon fontSize="small" />
                            </IconButton>
                            <Menu
                                anchorEl={moreAnchorEl}
                                open={Boolean(moreAnchorEl)}
                                onClose={handleMoreClose}
                            >
                                <MenuItem onClick={handleCreateCustomList}>Create New Watchlist</MenuItem>
                                {customLists.includes(selectedIndex) && (
                                    <MenuItem onClick={handleDeleteCustomList}>Delete Current Watchlist</MenuItem>
                                )}
                            </Menu>
                        </Box>
                    </Box>

                    {/* Watchlist Table */}
                    <Box sx={styles.watchlistTableWrapper}>
                        {selectedIndex === 'all' && (
                            <SectorIndustryFilter
                                sectors={sectorOptions}
                                industries={industryOptions}
                                selectedSector={selectedSector}
                                selectedIndustry={selectedIndustry}
                                onSectorChange={handleSectorChange}
                                onIndustryChange={handleIndustryChange}
                                onClear={clearSectorIndustryFilters}
                                filteredCount={Object.keys(scriptsToShow || {}).length}
                                totalCount={counts.all || 0}
                                compact={true}
                            />
                        )}
                        <WatchList
                            scripts={scriptsToShow}
                            type={selectedIndex === 'holdings' ? 'holdings' : 'dashboard'}
                            visibleColumns={selectedIndex === 'holdings' ? undefined : visibleColumns}
                            onRowClick={handleStockClick}
                            compact={true}
                            flaggedStocks={flaggedStocks}
                            onFlagChange={toggleFlag}
                            selectedRowId={selectedRowId}
                        />
                    </Box>
                </Box>
            </Box>

            {/* Order Panel for the Active Banner */}
            <OrderPanel
                open={orderPanelOpen}
                onClose={() => setOrderPanelOpen(false)}
                script={activeScript}
                currentPrice={activeScript?.ltp}
                tradingMode={tradingMode}
                token={token}
            />

            {/* Add Symbol Dialog (supports symbol + company name + typo tolerance) */}
            <Dialog
                open={addDialogOpen}
                onClose={() => setAddDialogOpen(false)}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle sx={{ pb: 1, fontWeight: 700, fontSize: '1rem' }}>
                    Add Symbols to Watchlist
                </DialogTitle>
                <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>
                    <FormControl size="small" fullWidth>
                        <InputLabel>Target Watchlist</InputLabel>
                        <Select
                            value={targetWatchlist}
                            label="Target Watchlist"
                            onChange={(e) => setTargetWatchlist(e.target.value)}
                        >
                            {availableWatchlists.map((wl) => (
                                <MenuItem key={wl.value} value={wl.value}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <FlagIcon sx={{ color: wl.color, fontSize: 16 }} />
                                        <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                                            {wl.label}
                                        </Typography>
                                    </Box>
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <Autocomplete
                        multiple
                        autoHighlight
                        options={universeOptions}
                        filterOptions={(x) => x}
                        value={selectedInstruments}
                        inputValue={symbolInput}
                        onInputChange={(_, val, reason) => {
                            if (reason !== 'reset') setSymbolInput(val);
                        }}
                        onChange={(_, val) => setSelectedInstruments(val)}
                        getOptionLabel={(opt) => `${opt.tradingsymbol} — ${opt.name || ''}`}
                        isOptionEqualToValue={(opt, val) => opt.tradingsymbol === val.tradingsymbol}
                        noOptionsText="No matching symbol or company name"
                        renderTags={(value, getTagProps) =>
                            value.map((option, index) => (
                                <Chip
                                    key={option.tradingsymbol}
                                    size="small"
                                    label={option.tradingsymbol}
                                    {...getTagProps({ index })}
                                />
                            ))
                        }
                        renderOption={(props, option) => {
                            const optionProps = { ...props };
                            delete optionProps.key;
                            const existingFlags = flaggedStocks[option.tradingsymbol] || [];
                            const alreadyInList = Array.isArray(existingFlags)
                                ? existingFlags.includes(targetWatchlist)
                                : existingFlags === targetWatchlist;
                            return (
                                <li key={option.tradingsymbol} {...optionProps}>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 1 }}>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                                                {option.tradingsymbol}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                                                {option.name}{option.sector ? ` • ${option.sector}` : ''}
                                            </Typography>
                                        </Box>
                                        {alreadyInList && (
                                            <Chip label="In list" size="small" sx={{ height: 20, fontSize: '0.68rem' }} />
                                        )}
                                    </Box>
                                </li>
                            );
                        }}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                autoFocus
                                size="small"
                                label="Search by symbol or company name"
                                placeholder="e.g. Reliance, Tata Motors, ANTHEM..."
                            />
                        )}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setAddDialogOpen(false)} size="small" color="inherit">
                        Cancel
                    </Button>
                    <Button
                        onClick={handleConfirmAddScripts}
                        variant="contained"
                        size="small"
                        disabled={!targetWatchlist || selectedInstruments.length === 0}
                        sx={{ bgcolor: '#000', '&:hover': { bgcolor: '#333' } }}
                    >
                        Add {selectedInstruments.length > 0 ? `(${selectedInstruments.length})` : ''}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default TVChartContainer;
