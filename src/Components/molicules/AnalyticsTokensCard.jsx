import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Grid,
  Link,
  Snackbar,
  TextField,
  Typography,
} from '@mui/material';
import { BACKEND_URL } from '../../utils/config';
import { commonInputProps } from '../../utils/themeStyles';

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
};

const SlotTokenPanel = ({ slotData, onSave, onReset, savingSlot }) => {
  const [tokenInput, setTokenInput] = useState('');
  const slot = slotData?.slot;
  const isSaving = savingSlot === slot;

  const renderStatusChip = () => {
    if (!slotData?.configured) {
      return <Chip label="Not Configured" size="small" color="warning" />;
    }
    if (slotData.isExpired) {
      return <Chip label="Expired" size="small" color="error" />;
    }
    if (slotData.inCooldown) {
      return <Chip label={`429 Cooldown (${slotData.cooldownRemainingSec}s)`} size="small" color="warning" />;
    }
    if (slotData.expiringSoon) {
      return <Chip label={`Expiring in ${slotData.daysLeft}d`} size="small" color="warning" />;
    }
    return (
      <Chip
        label={slotData.daysLeft !== null ? `Active (${slotData.daysLeft}d left)` : 'Active'}
        size="small"
        color="success"
      />
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    const ok = await onSave(slot, tokenInput.trim());
    if (ok) setTokenInput('');
  };

  return (
    <div className="geist-card" style={{ height: '100%' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, gap: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
          {slot === 1 ? 'Slot #1 · Primary Analytics Token' : 'Slot #2 · Secondary Analytics Token'}
        </Typography>
        {renderStatusChip()}
      </Box>

      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
        {slot === 1
          ? 'Used for primary WebSocket & REST market data calls.'
          : 'Used in round-robin & automatic 429 failover when Slot #1 is rate-limited.'}
      </Typography>

      {slotData?.isExpired && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Analytics Token #{slot} has expired. Generate a new token and paste it below.
        </Alert>
      )}
      {!slotData?.isExpired && slotData?.expiringSoon && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Expires in {slotData.daysLeft} day(s) ({formatDateTime(slotData.expiresAt)}). Replace before expiry to avoid interruption.
        </Alert>
      )}

      <Box
        sx={{
          p: 1.5,
          mb: 2,
          borderRadius: 1.5,
          border: '1px solid #eaeaea',
          bgcolor: '#fafafa',
          display: 'grid',
          gridTemplateColumns: '130px 1fr',
          rowGap: 0.75,
          fontSize: '0.82rem',
        }}
      >
        <Typography variant="body2" color="text.secondary">Source</Typography>
        <Typography variant="body2" fontWeight={500}>
          {slotData?.source === 'db'
            ? 'Database (UI Override)'
            : slotData?.source === 'env'
              ? `Server .env (${slot === 1 ? 'UPSTOXS_ANALYTICS_TOKEN' : 'UPSTOXS_ANALYTICS_TOKEN_2'})`
              : 'None'}
        </Typography>

        <Typography variant="body2" color="text.secondary">Upstox User</Typography>
        <Typography variant="body2" fontWeight={500}>{slotData?.upstoxUserId || '—'}</Typography>

        <Typography variant="body2" color="text.secondary">Issued At</Typography>
        <Typography variant="body2">{formatDateTime(slotData?.issuedAt)}</Typography>

        <Typography variant="body2" color="text.secondary">Expires At</Typography>
        <Typography variant="body2" fontWeight={500}>{formatDateTime(slotData?.expiresAt)}</Typography>

        <Typography variant="body2" color="text.secondary">Token</Typography>
        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.76rem' }}>
          {slotData?.maskedToken || '—'}
        </Typography>
      </Box>

      <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <TextField
          label={`New Analytics Token #${slot}`}
          placeholder="Paste Upstox Analytics JWT token..."
          value={tokenInput}
          onChange={(e) => setTokenInput(e.target.value)}
          multiline
          minRows={2}
          maxRows={4}
          fullWidth
          disabled={isSaving}
          {...commonInputProps}
        />

        <Box sx={{ display: 'flex', gap: 1.25 }}>
          <Button
            type="submit"
            variant="contained"
            disabled={isSaving || !tokenInput.trim()}
            sx={{
              flex: 1,
              bgcolor: '#111',
              color: '#fff',
              '&:hover': { bgcolor: '#333' },
            }}
          >
            {isSaving ? 'Saving...' : `Save Token #${slot}`}
          </Button>
          {slotData?.source === 'db' && (
            <Button
              type="button"
              variant="outlined"
              disabled={isSaving}
              onClick={() => onReset(slot)}
              sx={{ borderColor: '#eaeaea', color: '#444', '&:hover': { borderColor: '#000', color: '#000' } }}
            >
              Reset
            </Button>
          )}
        </Box>
      </Box>
    </div>
  );
};

const AnalyticsTokensCard = () => {
  const [pool, setPool] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingSlot, setSavingSlot] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [snackbar, setSnackbar] = useState({ open: false, message: '' });

  const broadcastUpdate = (data) => {
    window.dispatchEvent(new CustomEvent('ANALYTICS_TOKENS_UPDATED', { detail: data }));
  };

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const authToken = localStorage.getItem('token');
      const res = await axios.get(`${BACKEND_URL}/upstoxs/analytics-tokens`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.data?.success) {
        setPool(res.data.data);
        broadcastUpdate(res.data.data);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || err.message || 'Failed to load analytics token status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleSave = async (slot, accessToken) => {
    setSavingSlot(slot);
    setErrorMsg('');
    try {
      const authToken = localStorage.getItem('token');
      const res = await axios.put(
        `${BACKEND_URL}/upstoxs/analytics-tokens/${slot}`,
        { accessToken },
        { headers: { Authorization: `Bearer ${authToken}` } }
      );
      if (res.data?.success) {
        setPool(res.data.data);
        broadcastUpdate(res.data.data);
        setSnackbar({ open: true, message: `Analytics Token #${slot} saved & activated immediately!` });
        return true;
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || err.message || `Failed to save token #${slot}`);
    } finally {
      setSavingSlot(null);
    }
    return false;
  };

  const handleReset = async (slot) => {
    setSavingSlot(slot);
    setErrorMsg('');
    try {
      const authToken = localStorage.getItem('token');
      const res = await axios.delete(`${BACKEND_URL}/upstoxs/analytics-tokens/${slot}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.data?.success) {
        setPool(res.data.data);
        broadcastUpdate(res.data.data);
        setSnackbar({ open: true, message: `Slot #${slot} reverted to .env fallback.` });
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || err.message || `Failed to reset token #${slot}`);
    } finally {
      setSavingSlot(null);
    }
  };

  return (
    <Box sx={{ maxWidth: 1000, mx: 'auto' }}>
      <Box sx={{ mb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
          Upstox Analytics Tokens (Dual Pool &amp; 429 Failover)
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Configure up to two Upstox Analytics tokens from{' '}
          <Link href="https://account.upstox.com/developer/apps" target="_blank" rel="noopener noreferrer" underline="always" sx={{ color: 'inherit', fontWeight: 600 }}>
            Upstox Apps
          </Link>
          . When both are active, requests load-balance across them and automatically fail over on <code>429</code> rate limits without server restart. You&apos;ll be alerted in the header 15 days before any token expires.
        </Typography>
      </Box>

      {errorMsg && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErrorMsg('')}>
          {errorMsg}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
          <CircularProgress size={26} />
        </Box>
      ) : (
        <Grid container spacing={2.5}>
          {(pool?.tokens || []).map((slotData) => (
            <Grid item xs={12} md={6} key={slotData.slot}>
              <SlotTokenPanel
                slotData={slotData}
                onSave={handleSave}
                onReset={handleReset}
                savingSlot={savingSlot}
              />
            </Grid>
          ))}
        </Grid>
      )}

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ open: false, message: '' })}
        message={snackbar.message}
      />
    </Box>
  );
};

export default AnalyticsTokensCard;
