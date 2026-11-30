import { useState } from 'react';
import { Box, Paper, Typography, Button } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

const DEFAULT_ROWS = [
  { period: '1M', newLows: 37, net: 40, newHighs: 77, yesterdaysNet: 0 },
  { period: '6M', newLows: 16, net: 7, newHighs: 23, yesterdaysNet: -11 },
  { period: '52W', newLows: 8, net: 13, newHighs: 21, yesterdaysNet: 2 },
];

const formatSigned = (val) => {
  if (val > 0) return `+${val}`;
  return `${val}`;
};

const FreshHighsLowsCard = ({ rows = DEFAULT_ROWS }) => {
  const [hidden, setHidden] = useState(false);

  const maxSideCount = Math.max(
    1,
    ...rows.flatMap((r) => [r.newLows, r.newHighs])
  );

  if (hidden) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button
          size="small"
          variant="text"
          onClick={() => setHidden(false)}
          sx={{ color: '#52525b', textTransform: 'none', fontWeight: 500 }}
        >
          Show Fresh Highs Against Fresh Lows
        </Button>
      </Box>
    );
  }

  return (
    <Paper
      sx={{
        p: 3,
        mb: 3,
        bgcolor: '#ffffff',
        borderRadius: 2,
        border: '1px solid #e4e4e7',
        boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
      }}
    >
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2.5 }}>
        <Box>
          <Typography
            variant="subtitle2"
            sx={{
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: '#09090b',
              textTransform: 'uppercase',
              mb: 0.5,
            }}
          >
            FRESH HIGHS AGAINST FRESH LOWS
          </Typography>
          <Typography variant="body2" sx={{ color: '#52525b', maxWidth: 820, lineHeight: 1.5 }}>
            How many stocks traded beyond their highest (right) or lowest (left) price of the last 1 and 6 months and 52 weeks. Highs and lows are intraday, so a stock counts the moment it trades past its old extreme.
          </Typography>
        </Box>
        <Button
          size="small"
          onClick={() => setHidden(true)}
          endIcon={<CloseIcon sx={{ fontSize: 15 }} />}
          sx={{
            color: '#71717a',
            textTransform: 'none',
            fontWeight: 500,
            minWidth: 'auto',
            px: 1,
            '&:hover': { bgcolor: '#f4f4f5', color: '#18181b' },
          }}
        >
          Hide
        </Button>
      </Box>

      {/* Column Labels */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '56px 1fr 72px 1fr 120px',
          alignItems: 'center',
          gap: 1.5,
          mb: 1,
        }}
      >
        <Box />
        <Typography
          variant="caption"
          sx={{ textAlign: 'right', color: '#71717a', fontWeight: 500, letterSpacing: '0.04em' }}
        >
          NEW LOWS
        </Typography>
        <Typography
          variant="caption"
          sx={{ textAlign: 'center', color: '#71717a', fontWeight: 500, letterSpacing: '0.04em' }}
        >
          NET
        </Typography>
        <Typography
          variant="caption"
          sx={{ textAlign: 'left', color: '#71717a', fontWeight: 500, letterSpacing: '0.04em' }}
        >
          NEW HIGHS
        </Typography>
        <Typography
          variant="caption"
          sx={{ textAlign: 'right', color: '#71717a', fontWeight: 500, letterSpacing: '0.04em' }}
        >
          YESTERDAY&apos;S NET
        </Typography>
      </Box>

      {/* Rows */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        {rows.map((row) => {
          const lowPct = Math.max(4, (row.newLows / maxSideCount) * 100);
          const highPct = Math.max(4, (row.newHighs / maxSideCount) * 100);

          return (
            <Box
              key={row.period}
              sx={{
                display: 'grid',
                gridTemplateColumns: '56px 1fr 72px 1fr 120px',
                alignItems: 'center',
                gap: 1.5,
                py: 0.25,
              }}
            >
              {/* Period */}
              <Typography sx={{ fontWeight: 600, fontSize: '0.95rem', color: '#09090b' }}>
                {row.period}
              </Typography>

              {/* New Lows Bar (grows right-to-left) */}
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                <Typography sx={{ fontSize: '0.85rem', color: '#52525b', fontWeight: 500, minWidth: 24, textAlign: 'right' }}>
                  {row.newLows}
                </Typography>
                <Box
                  sx={{
                    width: `${lowPct}%`,
                    height: 22,
                    bgcolor: '#a1a1aa',
                    borderRadius: '4px 2px 2px 4px',
                    transition: 'width 200ms ease',
                  }}
                />
              </Box>

              {/* Net */}
              <Typography
                sx={{
                  textAlign: 'center',
                  fontWeight: 600,
                  fontSize: '0.95rem',
                  color: row.net >= 0 ? '#09090b' : '#52525b',
                }}
              >
                {formatSigned(row.net)}
              </Typography>

              {/* New Highs Bar (grows left-to-right) */}
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 1 }}>
                <Box
                  sx={{
                    width: `${highPct}%`,
                    height: 22,
                    bgcolor: '#18181b',
                    borderRadius: '2px 4px 4px 2px',
                    transition: 'width 200ms ease',
                  }}
                />
                <Typography sx={{ fontSize: '0.85rem', color: '#18181b', fontWeight: 500, minWidth: 24 }}>
                  {row.newHighs}
                </Typography>
              </Box>

              {/* Yesterday's Net */}
              <Typography
                sx={{
                  textAlign: 'right',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  color: '#52525b',
                }}
              >
                {formatSigned(row.yesterdaysNet)}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Paper>
  );
};

export default FreshHighsLowsCard;
