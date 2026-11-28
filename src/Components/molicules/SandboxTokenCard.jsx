import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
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

const getDaysRemaining = (expiresAt) => {
  if (!expiresAt) return null;
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
};

const SandboxTokenCard = () => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [snackbar, setSnackbar] = useState({ open: false, message: '' });

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const authToken = localStorage.getItem('token');
      const res = await axios.get(`${BACKEND_URL}/upstoxs/sandbox-token`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.data?.success) {
        setStatus(res.data.data);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || err.message || 'Failed to load sandbox token status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;

    setSaving(true);
    setErrorMsg('');
    try {
      const authToken = localStorage.getItem('token');
      const res = await axios.put(
        `${BACKEND_URL}/upstoxs/sandbox-token`,
        { accessToken: tokenInput.trim() },
        { headers: { Authorization: `Bearer ${authToken}` } }
      );
      if (res.data?.success) {
        setStatus(res.data.data);
        setTokenInput('');
        setSnackbar({ open: true, message: 'Sandbox token updated successfully!' });
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || err.message || 'Failed to update sandbox token');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const authToken = localStorage.getItem('token');
      const res = await axios.delete(`${BACKEND_URL}/upstoxs/sandbox-token`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.data?.success) {
        setStatus(res.data.data);
        setSnackbar({ open: true, message: 'Reverted to server .env sandbox token' });
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || err.message || 'Failed to reset sandbox token');
    } finally {
      setSaving(false);
    }
  };

  const daysLeft = getDaysRemaining(status?.expiresAt);

  const renderStatusChip = () => {
    if (!status?.configured) {
      return <Chip label="Not Configured" size="small" color="warning" />;
    }
    if (status.isExpired) {
      return <Chip label="Expired" size="small" color="error" />;
    }
    if (daysLeft !== null && daysLeft <= 5) {
      return <Chip label={`Expiring in ${daysLeft}d`} size="small" color="warning" />;
    }
    return (
      <Chip
        label={daysLeft !== null ? `Active (${daysLeft}d left)` : 'Active'}
        size="small"
        color="success"
      />
    );
  };

  return (
    <div className="geist-card" style={{ maxWidth: '600px', margin: '0 auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Typography variant="h6" sx={{ fontWeight: 600, letterSpacing: '-0.02em' }}>
          Upstox Sandbox Token
        </Typography>
        {!loading && renderStatusChip()}
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Upstox sandbox tokens are valid for 30 days and must be generated from the{' '}
        <Link
          href="https://account.upstox.com/developer/apps"
          target="_blank"
          rel="noopener noreferrer"
          underline="always"
          sx={{ color: 'inherit', fontWeight: 500 }}
        >
          Upstox Developer Console
        </Link>{' '}
        (Sandbox → Generate Token). Saving here overrides the server <code>.env</code> token without a restart.
      </Typography>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
          <CircularProgress size={24} sx={{ color: 'black' }} />
        </Box>
      ) : (
        <>
          {status?.configured && (
            <Box
              sx={{
                p: 1.5,
                mb: 2,
                borderRadius: 1,
                border: '1px solid #e0e0e0',
                bgcolor: '#fafafa',
                fontSize: '0.85rem',
                display: 'grid',
                gap: 0.5,
              }}
            >
              <Box>
                <strong>Source:</strong> {status.source === 'db' ? 'Database (Dynamic)' : 'Server .env Fallback'}
              </Box>
              <Box>
                <strong>Token:</strong> <code>{status.maskedToken}</code>
              </Box>
              {status.upstoxUserId && (
                <Box>
                  <strong>Upstox User:</strong> {status.upstoxUserId}
                </Box>
              )}
              <Box>
                <strong>Issued:</strong> {formatDateTime(status.issuedAt)}
              </Box>
              <Box>
                <strong>Expires:</strong> {formatDateTime(status.expiresAt)}
              </Box>
            </Box>
          )}

          {errorMsg && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMsg}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSave} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="New Sandbox Access Token"
              placeholder="Paste your 30-day Upstox sandbox JWT..."
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              fullWidth
              size="small"
              multiline
              minRows={2}
              required
              {...commonInputProps}
            />

            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
              <Button
                type="submit"
                variant="contained"
                disableElevation
                disabled={saving || !tokenInput.trim()}
                sx={{
                  backgroundColor: 'black',
                  color: 'white',
                  textTransform: 'none',
                  '&:hover': { backgroundColor: '#333' },
                }}
              >
                {saving ? 'Saving...' : 'Save Sandbox Token'}
              </Button>

              {status?.source === 'db' && (
                <Button
                  type="button"
                  variant="outlined"
                  disabled={saving}
                  onClick={handleReset}
                  sx={{
                    color: 'black',
                    borderColor: '#ccc',
                    textTransform: 'none',
                    '&:hover': { borderColor: 'black' },
                  }}
                >
                  Revert to .env
                </Button>
              )}
            </Box>
          </Box>
        </>
      )}

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ open: false, message: '' })}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar({ open: false, message: '' })}
          severity="success"
          sx={{ width: '100%', bgcolor: '#333', color: '#fff', '& .MuiAlert-icon': { color: '#4caf50' } }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </div>
  );
};

export default SandboxTokenCard;
