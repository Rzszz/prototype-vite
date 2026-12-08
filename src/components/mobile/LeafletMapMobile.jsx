import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';

export default function LeafletMap({ height = 250, center }) {
  const lat = Number(center?.lat ?? -7.7956);
  const lng = Number(center?.lng ?? 110.3695);
  const embedUrl = `https://maps.google.com/maps?q=${lat},${lng}&z=16&output=embed`;

  return (
    <Box
      sx={{
        height,
        position: 'relative',
        borderRadius: 1,
        border: '1px solid',
        borderColor: 'divider',
        overflow: 'hidden',
        bgcolor: 'grey.100',
      }}
    >
      <Box
        component="iframe"
        title="Lokasi Real Perangkat"
        src={embedUrl}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        sx={{
          width: '100%',
          height: '100%',
          border: 0,
          display: 'block',
        }}
      />
      <Chip
        size="small"
        icon={<LocationOnRoundedIcon />}
        label={`${lat.toFixed(6)}, ${lng.toFixed(6)}`}
        sx={{
          position: 'absolute',
          bottom: 8,
          left: 8,
          bgcolor: 'rgba(255,255,255,0.94)',
          fontFamily: 'monospace',
          fontWeight: 700,
          fontSize: 11,
          boxShadow: 1,
        }}
      />
    </Box>
  );
}