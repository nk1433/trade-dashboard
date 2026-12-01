import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from 'axios';
import { BACKEND_URL } from '../utils/config';

// Async Thunks

// Place a paper order (persisted in backend)
export const executePaperOrder = createAsyncThunk(
    'paperTrade/executePaperOrder',
    async (orderData, { rejectWithValue }) => {
        try {
            const userStr = localStorage.getItem('user');
            if (!userStr) throw new Error('User not found');
            const user = JSON.parse(userStr);

            const token = localStorage.getItem('token');
            const response = await axios.post(`${BACKEND_URL}/api/paper-trade/place-order`, {
                ...orderData,
                userId: user.id || user._id
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data; // Returns { trade, portfolio }
        } catch (error) {
            return rejectWithValue(error.response?.data?.error || error.message);
        }
    }
);

// Fetch paper trades and portfolio state
export const fetchPaperTradesAsync = createAsyncThunk(
    'paperTrade/fetchPaperTrades',
    async (_, { rejectWithValue }) => {
        try {
            const userStr = localStorage.getItem('user');
            if (!userStr) throw new Error('User not found');
            const user = JSON.parse(userStr);

            const token = localStorage.getItem('token');
            const [tradesResponse, portfolioResponse] = await Promise.all([
                axios.get(`${BACKEND_URL}/api/paper-trade/trades`, {
                    params: { userId: user.id || user._id },
                    headers: { Authorization: `Bearer ${token}` }
                }),
                axios.get(`${BACKEND_URL}/api/paper-trade/portfolio`, {
                    params: { userId: user.id || user._id },
                    headers: { Authorization: `Bearer ${token}` }
                })
            ]);

            return {
                trades: tradesResponse.data.data,
                portfolio: portfolioResponse.data.data
            };
        } catch (error) {
            return rejectWithValue(error.response?.data?.error || error.message);
        }
    }
);

// Update a specific holding (e.g. SL or note)
export const updatePaperHoldingAsync = createAsyncThunk(
    'paperTrade/updatePaperHolding',
    async ({ symbol, sl, note }, { rejectWithValue }) => {
        try {
            const userStr = localStorage.getItem('user');
            if (!userStr) throw new Error('User not found');
            const user = JSON.parse(userStr);

            const token = localStorage.getItem('token');
            const payload = {
                userId: user.id || user._id,
                symbol,
            };
            if (sl !== undefined) payload.sl = sl;
            if (note !== undefined) payload.note = note;

            const response = await axios.put(`${BACKEND_URL}/api/paper-trade/holdings`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data; // Returns portfolio
        } catch (error) {
            return rejectWithValue(error.response?.data?.error || error.message);
        }
    }
);

// Cancel a pending paper order
export const cancelPendingOrderAsync = createAsyncThunk(
    'paperTrade/cancelPendingOrder',
    async (orderId, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.delete(`${BACKEND_URL}/api/paper-trade/orders/${orderId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.error || error.message);
        }
    }
);

// Modify a pending paper order
export const modifyPendingOrderAsync = createAsyncThunk(
    'paperTrade/modifyPendingOrder',
    async ({ orderId, ...payload }, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.put(`${BACKEND_URL}/api/paper-trade/orders/${orderId}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.error || error.message);
        }
    }
);

// Evaluate pending orders & active SL holdings against live prices
export const evaluatePaperOrdersAsync = createAsyncThunk(
    'paperTrade/evaluatePaperOrders',
    async (prices = {}, { rejectWithValue }) => {
        try {
            const userStr = localStorage.getItem('user');
            if (!userStr) throw new Error('User not found');
            const user = JSON.parse(userStr);
            const token = localStorage.getItem('token');
            const response = await axios.post(`${BACKEND_URL}/api/paper-trade/evaluate`, {
                userId: user.id || user._id,
                prices,
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.error || error.message);
        }
    }
);

// Fetch Sandbox Order Book
export const fetchSandboxOrdersAsync = createAsyncThunk(
    'paperTrade/fetchSandboxOrders',
    async (_, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get(`${BACKEND_URL}/sandbox/order-book`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.error || error.message);
        }
    }
);

// Modify Sandbox Order
export const modifySandboxOrderAsync = createAsyncThunk(
    'paperTrade/modifySandboxOrder',
    async (modifyData, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.put(`${BACKEND_URL}/sandbox/modify-order`, modifyData, {
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.error || error.message);
        }
    }
);

// Cancel Sandbox Order
export const cancelSandboxOrderAsync = createAsyncThunk(
    'paperTrade/cancelSandboxOrder',
    async (orderId, { rejectWithValue }) => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.delete(`${BACKEND_URL}/sandbox/cancel-order`, {
                params: { order_id: orderId },
                headers: { Authorization: `Bearer ${token}` }
            });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.error || error.message);
        }
    }
);

const initialState = {
    capital: 1000000, // Default, will be updated from backend
    holdings: [],
    orders: [],
    sandboxOrders: [],
    loading: false,
    error: null,
};

const paperTradeSlice = createSlice({
    name: "paperTrade",
    initialState,
    reducers: {
        updatePaperHoldingsLTP: (state, action) => {
            const ltpMap = action.payload;
            state.holdings.forEach(holding => {
                if (ltpMap[holding.symbol]) {
                    holding.ltp = ltpMap[holding.symbol];
                    holding.currentValue = holding.quantity * holding.ltp;
                    holding.pnl = holding.currentValue - holding.invested;
                    holding.pnlPercentage = (holding.pnl / holding.invested) * 100;
                }
            });
        },
        resetPaperAccount: (state) => {
            state.capital = 1000000;
            state.holdings = [];
            state.orders = [];
        },
        setPaperCapital: (state, action) => {
            state.capital = action.payload;
        }
    },
    extraReducers: (builder) => {
        builder
            // Execute Order
            .addCase(executePaperOrder.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(executePaperOrder.fulfilled, (state, action) => {
                state.loading = false;
                const { trade, portfolio } = action.payload;

                // Update capital and holdings from backend response
                if (portfolio) {
                    state.capital = portfolio.capital;
                    state.holdings = (portfolio.holdings || []).map(h => {
                        const existing = state.holdings.find(eh => eh.symbol === h.symbol);
                        const ltp = existing ? existing.ltp : (h.ltp || h.avgPrice);
                        return {
                            ...h,
                            ltp,
                            currentValue: h.quantity * ltp,
                            pnl: (h.quantity * ltp) - h.invested,
                            pnlPercentage: h.invested > 0 ? (((h.quantity * ltp) - h.invested) / h.invested * 100) : 0
                        };
                    });
                }
                state.orders.unshift({
                    id: trade._id || trade.id,
                    ...trade
                });
            })
            .addCase(executePaperOrder.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            .addCase(fetchPaperTradesAsync.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchPaperTradesAsync.fulfilled, (state, action) => {
                const { trades, portfolio } = action.payload;

                state.loading = false;
                state.capital = portfolio.capital;
                state.orders = trades.map(t => ({ id: t._id, ...t }));
                state.holdings = portfolio.holdings
            })
            .addCase(fetchPaperTradesAsync.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })

            // Update Holding (e.g. SL)
            .addCase(updatePaperHoldingAsync.fulfilled, (state, action) => {
                const portfolio = action.payload;
                state.capital = portfolio.capital;

                // update holdings with new SL, preserving LTP
                state.holdings = portfolio.holdings.map(h => {
                    const existing = state.holdings.find(eh => eh.symbol === h.symbol);
                    const ltp = existing ? existing.ltp : h.avgPrice;
                    return {
                        ...h,
                        ltp,
                        currentValue: h.quantity * ltp,
                        pnl: (h.quantity * ltp) - h.invested,
                        pnlPercentage: ((h.quantity * ltp) - h.invested) / h.invested * 100
                    };
                });
            })

            // Fetch Sandbox Orders
            .addCase(fetchSandboxOrdersAsync.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchSandboxOrdersAsync.fulfilled, (state, action) => {
                state.loading = false;
                state.sandboxOrders = action.payload || [];
            })
            .addCase(fetchSandboxOrdersAsync.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            .addCase(cancelPendingOrderAsync.fulfilled, (state, action) => {
                const updated = action.payload;
                const targetId = updated?._id || updated?.id;
                state.orders = state.orders.map(o =>
                    (o._id === targetId || o.id === targetId) ? { ...o, ...updated, id: targetId } : o
                );
            })
            .addCase(modifyPendingOrderAsync.fulfilled, (state, action) => {
                const updated = action.payload;
                const targetId = updated?._id || updated?.id;
                state.orders = state.orders.map(o =>
                    (o._id === targetId || o.id === targetId) ? { ...o, ...updated, id: targetId } : o
                );
            })
            .addCase(evaluatePaperOrdersAsync.fulfilled, (state, action) => {
                const { portfolio, orders } = action.payload || {};
                if (portfolio) {
                    state.capital = portfolio.capital;
                    state.holdings = (portfolio.holdings || []).map(h => {
                        const existing = state.holdings.find(eh => eh.symbol === h.symbol);
                        const ltp = existing ? existing.ltp : (h.ltp || h.avgPrice);
                        return {
                            ...h,
                            ltp,
                            currentValue: h.quantity * ltp,
                            pnl: (h.quantity * ltp) - h.invested,
                            pnlPercentage: h.invested > 0 ? (((h.quantity * ltp) - h.invested) / h.invested * 100) : 0
                        };
                    });
                }
                if (Array.isArray(orders)) {
                    state.orders = orders.map(t => ({ id: t._id || t.id, ...t }));
                }
            });
    }
});

export const { updatePaperHoldingsLTP, resetPaperAccount, setPaperCapital } = paperTradeSlice.actions;
export const { savePaperTradeAsync } = paperTradeSlice.actions; // Deprecated but kept for export compatibility if needed
export default paperTradeSlice.reducer;
