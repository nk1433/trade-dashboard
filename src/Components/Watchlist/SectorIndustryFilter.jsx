import PropTypes from 'prop-types';
import { Autocomplete, Box, Button, Chip, TextField, Typography } from '@mui/material';

const SectorIndustryFilter = ({
  sectors = [],
  industries = [],
  selectedSector = '',
  selectedIndustry = '',
  onSectorChange,
  onIndustryChange,
  onClear,
  filteredCount,
  totalCount,
  compact = false,
}) => {
  const hasActiveFilter = Boolean(selectedSector || selectedIndustry);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 0.75 : 1,
        px: compact ? 1 : 0,
        py: compact ? 0.75 : 0,
        mb: compact ? 0 : 1.5,
        borderBottom: compact ? '1px solid var(--border-color)' : 'none',
        bgcolor: compact ? 'var(--bg-primary)' : 'transparent',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          flexWrap: compact ? 'nowrap' : 'wrap',
        }}
      >
        <Autocomplete
          size="small"
          options={sectors}
          value={selectedSector || null}
          onChange={(_, val) => onSectorChange?.(val || '')}
          sx={{
            flex: compact ? 1 : '0 1 240px',
            minWidth: compact ? 0 : 200,
            '& .MuiInputBase-root': {
              fontSize: compact ? '0.75rem' : '0.85rem',
              py: compact ? '1px' : undefined,
            },
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder={`Sector (${sectors.length})`}
              label={compact ? undefined : 'Sector'}
              size="small"
            />
          )}
        />

        <Autocomplete
          size="small"
          options={industries}
          value={selectedIndustry || null}
          onChange={(_, val) => onIndustryChange?.(val || '')}
          sx={{
            flex: compact ? 1 : '0 1 260px',
            minWidth: compact ? 0 : 220,
            '& .MuiInputBase-root': {
              fontSize: compact ? '0.75rem' : '0.85rem',
              py: compact ? '1px' : undefined,
            },
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder={`Industry (${industries.length})`}
              label={compact ? undefined : 'Industry'}
              size="small"
            />
          )}
        />

        {!compact && hasActiveFilter && (
          <Button
            size="small"
            variant="text"
            onClick={onClear}
            sx={{ textTransform: 'none', fontSize: '0.8rem' }}
          >
            Clear filters
          </Button>
        )}
      </Box>

      {hasActiveFilter && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
            Showing {filteredCount} of {totalCount} symbols
          </Typography>
          {compact && (
            <Chip
              label="Clear"
              size="small"
              onClick={onClear}
              onDelete={onClear}
              sx={{ height: 20, fontSize: '0.7rem' }}
            />
          )}
        </Box>
      )}
    </Box>
  );
};

SectorIndustryFilter.propTypes = {
  sectors: PropTypes.arrayOf(PropTypes.string),
  industries: PropTypes.arrayOf(PropTypes.string),
  selectedSector: PropTypes.string,
  selectedIndustry: PropTypes.string,
  onSectorChange: PropTypes.func,
  onIndustryChange: PropTypes.func,
  onClear: PropTypes.func,
  filteredCount: PropTypes.number,
  totalCount: PropTypes.number,
  compact: PropTypes.bool,
};

export default SectorIndustryFilter;
