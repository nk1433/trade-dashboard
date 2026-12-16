import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { Tabs, Tab, Box, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import PortfolioForm from './PortfolioForm';
import AllocationIntentForm from './AllocationForm';
import SandboxTokenCard from './SandboxTokenCard';
import AnalyticsTokensCard from './AnalyticsTokensCard';
import { setTradingMode } from '../../Store/settings';

const Settings = () => {
    const [searchParams] = useSearchParams();
    const initialTab = searchParams.get('tab') === 'analytics' ? 3 : searchParams.get('tab') === 'sandbox' ? 2 : 0;
    const [value, setValue] = useState(initialTab);

    useEffect(() => {
        const tabParam = searchParams.get('tab');
        if (tabParam === 'analytics') setValue(3);
        else if (tabParam === 'sandbox') setValue(2);
    }, [searchParams]);

    const dispatch = useDispatch();
    const tradingMode = useSelector((state) => state.settings?.tradingMode || 'PAPER');

    const handleChange = (event, newValue) => {
        setValue(newValue);
    };

    const handleTradingModeChange = (event) => {
        dispatch(setTradingMode(event.target.value));
    };

    return (
        <Box sx={{ width: '100%' }}>
            <Box sx={{ mb: 1, display: 'flex', justifyContent: 'flex-end' }}>
                <FormControl size="small" sx={{ mt: 2, minWidth: 150 }}>
                    <InputLabel id="settings-trading-mode-label">Trading Mode</InputLabel>
                    <Select
                        labelId="settings-trading-mode-label"
                        value={tradingMode}
                        label="Trading Mode"
                        onChange={handleTradingModeChange}
                    >
                        <MenuItem value="PAPER">Paper Trading</MenuItem>
                        <MenuItem value="PROD">Production</MenuItem>
                    </Select>
                </FormControl>
            </Box>
            <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
                <Tabs
                    value={value}
                    onChange={handleChange}
                    aria-label="settings tabs"
                    sx={{
                        '& .MuiTabs-indicator': {
                            backgroundColor: 'black',
                        },
                        '& .MuiTab-root': {
                            color: 'gray',
                            '&.Mui-selected': {
                                color: 'black',
                            },
                        },
                    }}
                >
                    <Tab label="Configs" />
                    <Tab label="Calculator" />
                    <Tab label="Sandbox Token" />
                    <Tab label="Analytics Tokens" />
                </Tabs>
            </Box>
            <div role="tabpanel" hidden={value !== 0}>
                {value === 0 && <PortfolioForm tradingMode={tradingMode} />}
            </div>
            <div role="tabpanel" hidden={value !== 1}>
                {value === 1 && <AllocationIntentForm />}
            </div>
            <div role="tabpanel" hidden={value !== 2}>
                {value === 2 && <SandboxTokenCard />}
            </div>
            <div role="tabpanel" hidden={value !== 3}>
                {value === 3 && <AnalyticsTokensCard />}
            </div>
        </Box>
    );
};

export default Settings;
