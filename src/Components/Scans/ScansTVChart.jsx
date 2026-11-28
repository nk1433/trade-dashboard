import { useEffect, useRef } from 'react';
import { createChart, LineSeries } from 'lightweight-charts';
import PropTypes from 'prop-types';
import { groupScansByTimeframe } from './chartUtils';
import { Box, Typography } from '@mui/material';

const SERIES_STYLE = {
    up4Percent: { color: '#18181b', lineWidth: 2, lineStyle: 0, label: '4% BO' },
    upSltb: { color: '#52525b', lineWidth: 2, lineStyle: 0, label: 'SLTB BO' },
    upDollar: { color: '#71717a', lineWidth: 2, lineStyle: 2, label: 'Dollar BO' },
    newHigh: { color: '#a1a1aa', lineWidth: 1.5, lineStyle: 0, label: 'New High' },
    down4Percent: { color: '#27272a', lineWidth: 2, lineStyle: 0, label: '4% BD' },
    downSltb: { color: '#71717a', lineWidth: 2, lineStyle: 0, label: 'SLTB BD' },
    downDollar: { color: '#a1a1aa', lineWidth: 2, lineStyle: 2, label: 'Dollar BD' },
};

const ScansTVChart = ({ scans, timeframe }) => {
    const chartContainerRef = useRef();
    const chartRef = useRef(null);

    const getSeriesData = (data, key) => {
        return data.map(item => ({
            time: item.time,
            value: item[key] || 0,
        }));
    };

    useEffect(() => {
        if (!scans || scans.length === 0 || !chartContainerRef.current) return;

        const groupedData = groupScansByTimeframe(scans, timeframe);
        if (groupedData.length === 0) return;

        if (chartRef.current) {
            chartRef.current.remove();
        }

        const chart = createChart(chartContainerRef.current, {
            width: chartContainerRef.current.clientWidth,
            height: 600,
            layout: {
                textColor: '#27272a',
                background: { type: 'solid', color: '#ffffff' },
                panes: {
                    separatorColor: '#e4e4e7',
                    enableResize: true,
                },
            },
            grid: {
                vertLines: { color: '#f4f4f5' },
                horzLines: { color: '#f4f4f5' },
            },
            timeScale: {
                timeVisible: true,
                secondsVisible: false,
                borderColor: '#e4e4e7',
            },
            rightPriceScale: {
                borderColor: '#e4e4e7',
            },
            crosshair: {
                mode: 1,
            },
        });
        chartRef.current = chart;

        const isMultiPane = typeof chart.addSeries === 'function';

        const addLine = (key, paneIdx) => {
            const cfg = SERIES_STYLE[key];
            const opts = {
                color: cfg.color,
                lineWidth: cfg.lineWidth,
                lineStyle: cfg.lineStyle,
                title: cfg.label,
            };
            const series = isMultiPane
                ? chart.addSeries(LineSeries, opts, paneIdx)
                : chart.addLineSeries(opts);
            series.setData(getSeriesData(groupedData, key));
            return series;
        };

        // Upside Series (Pane 0)
        addLine('up4Percent', 0);
        addLine('upSltb', 0);
        addLine('upDollar', 0);
        addLine('newHigh', 0);

        // Downside Series (Pane 1)
        addLine('down4Percent', 1);
        addLine('downSltb', 1);
        addLine('downDollar', 1);

        chart.timeScale().fitContent();

        const handleResize = () => {
            if (chartRef.current && chartContainerRef.current) {
                chartRef.current.applyOptions({ width: chartContainerRef.current.clientWidth });
            }
        };

        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            if (chartRef.current) {
                chartRef.current.remove();
                chartRef.current = null;
            }
        };
    }, [scans, timeframe]);

    const renderLegendItem = (key) => {
        const cfg = SERIES_STYLE[key];
        return (
            <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <Box
                    sx={{
                        width: 16,
                        height: 0,
                        borderTop: `${cfg.lineWidth >= 2 ? 2 : 1.5}px ${cfg.lineStyle === 2 ? 'dashed' : 'solid'} ${cfg.color}`,
                    }}
                />
                <Typography variant="body2" sx={{ color: '#27272a', fontWeight: 600, fontSize: '0.78rem' }}>
                    {cfg.label}
                </Typography>
            </Box>
        );
    };

    return (
        <Box sx={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ p: 2, display: 'flex', gap: 2.5, flexWrap: 'wrap', alignItems: 'center', borderBottom: '1px solid #e4e4e7', bgcolor: '#fafafa' }}>
                <Typography variant="body2" sx={{ fontWeight: 700, color: '#52525b', fontSize: '0.78rem' }}>Legend:</Typography>
                {renderLegendItem('up4Percent')}
                {renderLegendItem('upSltb')}
                {renderLegendItem('upDollar')}
                {renderLegendItem('newHigh')}
                <Box sx={{ width: '1px', height: 14, bgcolor: '#e4e4e7', mx: 0.5 }} />
                {renderLegendItem('down4Percent')}
                {renderLegendItem('downSltb')}
                {renderLegendItem('downDollar')}
            </Box>
            <div ref={chartContainerRef} style={{ width: '100%', flex: 1, minHeight: '600px' }} />
        </Box>
    );
};

ScansTVChart.propTypes = {
    scans: PropTypes.array.isRequired,
    timeframe: PropTypes.number.isRequired,
};

export default ScansTVChart;
