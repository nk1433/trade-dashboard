import { useState } from 'react';
import PropTypes from 'prop-types';
import { Autocomplete, Box, Button, Checkbox, Chip, TextField, Typography } from '@mui/material';

const toArray = (val) => {
  if (Array.isArray(val)) return val;
  return val ? [val] : [];
};

const SectorIndustryFilter = ({
  sectors = [],
  industries = [],
  selectedSector = [],
  selectedIndustry = [],
  onSectorChange,
  onIndustryChange,
  onClear,
  filteredCount,
  totalCount,
  compact = false,
}) => {
  const [sectorInput, setSectorInput] = useState('');
  const [industryInput, setIndustryInput] = useState('');

  const sectorValues = toArray(selectedSector);
  const industryValues = toArray(selectedIndustry);
  const hasActiveFilter = sectorValues.length > 0 || industryValues.length > 0;

  const handleClearAll = () => {
    setSectorInput('');
    setIndustryInput('');
    onClear?.();
  };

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
          multiple
          disableCloseOnSelect
          clearOnBlur={false}
          limitTags={compact ? 1 : 2}
          getLimitTagsText={(more) => `+${more}`}
          size="small"
          options={sectors}
          value={sectorValues}
          inputValue={sectorInput}
          onInputChange={(_, newInputValue, reason) => {
            if (reason !== 'reset') {
              setSectorInput(newInputValue);
            }
          }}
          onChange={(_, val) => onSectorChange?.(val || [])}
          renderOption={(props, option, { selected }) => {
            const { key, ...optionProps } = props;
            return (
              <li
                key={key || option}
                {...optionProps}
                style={{ padding: '2px 8px', fontSize: compact ? '0.75rem' : '0.85rem' }}
              >
                <Checkbox
                  size="small"
                  checked={selected}
                  sx={{ p: 0.5, mr: 0.5 }}
                />
                {option}
              </li>
            );
          }}
          ChipProps={{
            size: 'small',
            sx: {
              height: compact ? 18 : 22,
              fontSize: compact ? '0.68rem' : '0.75rem',
              maxWidth: compact ? 75 : 140,
            },
          }}
          sx={{
            flex: compact ? 1 : '0 1 280px',
            minWidth: compact ? 0 : 220,
            '& .MuiInputBase-root': {
              fontSize: compact ? '0.75rem' : '0.85rem',
              py: compact ? '1px' : undefined,
            },
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder={sectorValues.length === 0 ? `Sector (${sectors.length})` : ''}
              label={compact ? undefined : 'Sector'}
              size="small"
            />
          )}
        />

        <Autocomplete
          multiple
          disableCloseOnSelect
          clearOnBlur={false}
          limitTags={compact ? 1 : 2}
          getLimitTagsText={(more) => `+${more}`}
          size="small"
          options={industries}
          value={industryValues}
          inputValue={industryInput}
          onInputChange={(_, newInputValue, reason) => {
            if (reason !== 'reset') {
              setIndustryInput(newInputValue);
            }
          }}
          onChange={(_, val) => onIndustryChange?.(val || [])}
          renderOption={(props, option, { selected }) => {
            const { key, ...optionProps } = props;
            return (
              <li
                key={key || option}
                {...optionProps}
                style={{ padding: '2px 8px', fontSize: compact ? '0.75rem' : '0.85rem' }}
              >
                <Checkbox
                  size="small"
                  checked={selected}
                  sx={{ p: 0.5, mr: 0.5 }}
                />
                {option}
              </li>
            );
          }}
          ChipProps={{
            size: 'small',
            sx: {
              height: compact ? 18 : 22,
              fontSize: compact ? '0.68rem' : '0.75rem',
              maxWidth: compact ? 75 : 140,
            },
          }}
          sx={{
            flex: compact ? 1 : '0 1 300px',
            minWidth: compact ? 0 : 240,
            '& .MuiInputBase-root': {
              fontSize: compact ? '0.75rem' : '0.85rem',
              py: compact ? '1px' : undefined,
            },
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder={industryValues.length === 0 ? `Industry (${industries.length})` : ''}
              label={compact ? undefined : 'Industry'}
              size="small"
            />
          )}
        />

        {!compact && hasActiveFilter && (
          <Button
            size="small"
            variant="text"
            onClick={handleClearAll}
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
              onClick={handleClearAll}
              onDelete={handleClearAll}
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
  selectedSector: PropTypes.oneOfType([PropTypes.arrayOf(PropTypes.string), PropTypes.string]),
  selectedIndustry: PropTypes.oneOfType([PropTypes.arrayOf(PropTypes.string), PropTypes.string]),
  onSectorChange: PropTypes.func,
  onIndustryChange: PropTypes.func,
  onClear: PropTypes.func,
  filteredCount: PropTypes.number,
  totalCount: PropTypes.number,
  compact: PropTypes.bool,
};

export default SectorIndustryFilter;
