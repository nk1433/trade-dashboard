import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Box, Typography, Button, IconButton, Tooltip, Drawer, Chip } from '@mui/material';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { BACKEND_URL } from '../../utils/config';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import CloseIcon from '@mui/icons-material/Close';
import NotificationIcon from './NotificationIcon';
import NewWindow from './NewWindow';
import MarketHighLowWormChart from './Worm/index';
import MarketBreadthTable from './MarketBreadth.jsx';

import './Layout.css';

const Layout = ({ children, routes }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const [isWormPoppedOut, setIsWormPoppedOut] = useState(false);
    const [isMmOpen, setIsMmOpen] = useState(false);
    const [isWormOpen, setIsWormOpen] = useState(false);
    const [tokenSummary, setTokenSummary] = useState(null);

    useEffect(() => {
        const fetchTokenHealth = async () => {
            const jwt = localStorage.getItem('token');
            if (!jwt) return;
            try {
                const res = await axios.get(`${BACKEND_URL}/upstoxs/analytics-tokens`, {
                    headers: { Authorization: `Bearer ${jwt}` },
                });
                if (res.data?.success) {
                    setTokenSummary(res.data.data?.summary || null);
                }
            } catch {
                // ignore when logged out
            }
        };

        fetchTokenHealth();
        const interval = setInterval(fetchTokenHealth, 30 * 60 * 1000);
        const onUpdated = (e) => {
            if (e.detail?.summary) setTokenSummary(e.detail.summary);
        };
        window.addEventListener('ANALYTICS_TOKENS_UPDATED', onUpdated);
        return () => {
            clearInterval(interval);
            window.removeEventListener('ANALYTICS_TOKENS_UPDATED', onUpdated);
        };
    }, []);

    return (
        <div className="layout-container">
            {/* Top Navbar */}
            <header className="layout-header">
                {/* Logo */}
                <div className="layout-logo">
                    <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="logo-circle"></span>
                        <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: '-0.03em', color: 'black', fontSize: '1rem' }}>
                            TradeDash
                        </Typography>
                    </Link>
                </div>

                {/* Horizontal Navigation */}
                <nav className="layout-nav">
                    {routes.filter(route => route.linkText).map((route) => {
                        const isActive = location.pathname === route.path;
                        const isMM   = route.path === '/market-breadth';
                        const isWorm = route.path === '/worm';

                        return (
                            <Box
                                key={route.path}
                                sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}
                            >
                                <Link
                                    to={route.path}
                                    className={`nav-link ${isActive ? 'active' : 'inactive'}`}
                                >
                                    {route.linkText}
                                </Link>

                                {isMM && (
                                    <Tooltip title="Open MM in popout">
                                        <IconButton
                                            size="small"
                                            onClick={(e) => { e.preventDefault(); setIsMmOpen(true); }}
                                            sx={{
                                                p: 0.25,
                                                color: isMmOpen ? '#000' : '#bdbdbd',
                                                '&:hover': { color: '#000', bgcolor: 'transparent' },
                                            }}
                                        >
                                            <OpenInNewIcon sx={{ fontSize: '0.8rem' }} />
                                        </IconButton>
                                    </Tooltip>
                                )}

                                {isWorm && (
                                    <Tooltip title="Open Worm in popout">
                                        <IconButton
                                            size="small"
                                            onClick={(e) => { e.preventDefault(); setIsWormOpen(true); }}
                                            sx={{
                                                p: 0.25,
                                                color: isWormOpen ? '#000' : '#bdbdbd',
                                                '&:hover': { color: '#000', bgcolor: 'transparent' },
                                            }}
                                        >
                                            <OpenInNewIcon sx={{ fontSize: '0.8rem' }} />
                                        </IconButton>
                                    </Tooltip>
                                )}
                            </Box>
                        );
                    })}
                </nav>

                {/* Right Side Actions */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    {(tokenSummary?.hasExpired || tokenSummary?.hasExpiringSoon) && (
                        <Tooltip title="Click to update Upstox Analytics Tokens in Settings">
                            <Chip
                                icon={<WarningAmberIcon sx={{ fontSize: 15 }} />}
                                label={
                                    tokenSummary.hasExpired
                                        ? 'Analytics Token Expired — Replace'
                                        : `Analytics Token expires in ${tokenSummary.earliestDaysLeft}d`
                                }
                                size="small"
                                color={tokenSummary.hasExpired ? 'error' : 'warning'}
                                onClick={() => navigate('/settings?tab=analytics')}
                                sx={{ fontWeight: 700, fontSize: '0.72rem', cursor: 'pointer' }}
                            />
                        </Tooltip>
                    )}
                    <Button
                        onClick={() => {
                            localStorage.removeItem('token');
                            localStorage.removeItem('user');
                            window.location.href = '/login';
                        }}
                        variant="outlined"
                        size="small"
                        sx={{
                            color: 'black',
                            borderColor: 'var(--border-color)',
                            textTransform: 'none',
                            fontSize: '0.875rem',
                            '&:hover': {
                                borderColor: 'black',
                                bgcolor: 'rgba(0,0,0,0.05)'
                            }
                        }}
                    >
                        Logout
                    </Button>
                    <NotificationIcon />
                </Box>
            </header>

            {/* Main Content */}
            <main className="layout-main">
                {children}
            </main>

            {/* Worm separate-window popout (kept for programmatic use if needed) */}
            {isWormPoppedOut && (
                <NewWindow title="Worm Chart" onClose={() => setIsWormPoppedOut(false)}>
                    <MarketHighLowWormChart />
                </NewWindow>
            )}

            {/* MM Market Breadth — in-page fullscreen drawer */}
            <Drawer
                anchor="bottom"
                open={isMmOpen}
                onClose={() => setIsMmOpen(false)}
                PaperProps={{
                    sx: {
                        height: '90vh',
                        borderRadius: '16px 16px 0 0',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                    }
                }}
            >
                <Box sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 3,
                    py: 1.5,
                    borderBottom: '1px solid #eee',
                    flexShrink: 0,
                }}>
                    <Typography variant="overline" sx={{ fontWeight: 700, letterSpacing: 2, color: '#9e9e9e' }}>
                        MARKET BREADTH (MM)
                    </Typography>
                    <IconButton size="small" onClick={() => setIsMmOpen(false)} sx={{ color: '#000' }}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </Box>
                <Box sx={{ flex: 1, overflowY: 'auto' }}>
                    <MarketBreadthTable />
                </Box>
            </Drawer>

            {/* Worm Chart — in-page fullscreen drawer */}
            <Drawer
                anchor="bottom"
                open={isWormOpen}
                onClose={() => setIsWormOpen(false)}
                PaperProps={{
                    sx: {
                        height: '90vh',
                        borderRadius: '16px 16px 0 0',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                    }
                }}
            >
                <Box sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 3,
                    py: 1.5,
                    borderBottom: '1px solid #eee',
                    flexShrink: 0,
                }}>
                    <Typography variant="overline" sx={{ fontWeight: 700, letterSpacing: 2, color: '#9e9e9e' }}>
                        WORM CHART
                    </Typography>
                    <IconButton size="small" onClick={() => setIsWormOpen(false)} sx={{ color: '#000' }}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </Box>
                <Box sx={{ flex: 1, overflowY: 'auto' }}>
                    <MarketHighLowWormChart />
                </Box>
            </Drawer>
        </div>
    );
};

export default Layout;
