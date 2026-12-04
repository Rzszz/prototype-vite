import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Grid,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  TextField,
  Typography,
} from '@mui/material';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import MyLocationOutlinedIcon from '@mui/icons-material/MyLocationOutlined';
import PageHeader from '../../components/ui/PageHeader';
import { CardSectionHeader } from '../../components/ui/DetailGrid';
import LeafletMap from '../../components/map/LeafletMap';
import StatusChip from '../../components/ui/StatusChip';
import { useToast } from '../../components/ui/ToastProvider';
import { apiRequest, unwrapPaginated } from '../../utils/api';

export default function GpsDesktop() {
  const { toast } = useToast();

  const [salesList, setSalesList] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [selectedSalesId, setSelectedSalesId] = useState(null);

  const loadGps = useCallback(async (showToast = false) => {
    setLoading(true);
    try {
      const [gpsRes, areaRes] = await Promise.all([
        apiRequest('/v1/gps-monitoring'),
        apiRequest('/v1/area-kerja').catch(() => []),
      ]);

      const areaItems = unwrapPaginated(areaRes).items;
      setAreas(areaItems);

      const rawItems = Array.isArray(gpsRes?.data)
        ? gpsRes.data
        : unwrapPaginated(gpsRes).items;

      const normalized = rawItems.map((s) => {
        const areaObj = s.area_kerja || areaItems.find((a) => Number(a.id) === Number(s.area_kerja_id ?? s.area_id)) || {};
        const lat = Number(s.latitude ?? s.lat ?? areaObj.latitude ?? -7.7956);
        const lng = Number(s.longitude ?? s.lng ?? areaObj.longitude ?? 110.3695);
        const dalamRadius = s.dalam_radius !== undefined ? Boolean(s.dalam_radius) : !s.is_pelanggaran;
        const status = !dalamRadius
          ? 'Di Luar Radius'
          : s.status_gps || s.status || 'Standby';

        return {
          id: s.sales_id ?? s.id,
          nik: s.nik || '-',
          nama: s.nama_sales || s.nama || 'Sales',
          wilayah: areaObj.nama_wilayah || areaObj.nama || '-',
          status,
          lat,
          lng,
          lastUpdate: s.recorded_at || s.updated_at || 'Standby GPS',
          tokoTujuan: s.outlet_tujuan || s.toko_tujuan || 'Standby di area kerja',
          dalamRadius,
        };
      });

      setSalesList(normalized);
      if (showToast) toast('Koordinat GPS lapangan diperbarui.', 'info');
    } catch (err) {
      toast(err?.message || 'Gagal memuat pemantauan GPS.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadGps(false);
  }, [loadGps]);

  useEffect(() => {
    if (!salesList.length) {
      setSelectedSalesId(null);
    } else if (!salesList.some((s) => s.id === selectedSalesId)) {
      setSelectedSalesId(salesList[0].id);
    }
  }, [salesList, selectedSalesId]);

  const filteredSales = useMemo(() => {
    return salesList.filter((s) => {
      const matchSearch =
        !search ||
        s.nama.toLowerCase().includes(search.toLowerCase()) ||
        s.wilayah.toLowerCase().includes(search.toLowerCase());

      const matchStatus =
        filterStatus === 'Semua' ||
        (filterStatus === 'Aktif' && ['Bergerak', 'Kunjungan Toko', 'Standby'].includes(s.status)) ||
        (filterStatus === 'Pelanggaran' && !s.dalamRadius) ||
        (filterStatus === 'Offline' && s.status === 'Offline');

      return matchSearch && matchStatus;
    });
  }, [salesList, search, filterStatus]);

  const selectedSales = salesList.find((s) => s.id === selectedSalesId) || filteredSales[0] || null;

  const mapMarkers = useMemo(() => {
    return filteredSales.map((s) => ({
      id: s.id,
      lat: s.lat,
      lng: s.lng,
      kind: s.dalamRadius ? (s.status === 'Bergerak' ? 'num' : 'outlet') : 'num',
      label: s.nama.charAt(0),
      title: s.nama,
      subtitle: `${s.status} • ${s.wilayah}`,
      tooltip: `${s.nama} — ${s.status}`,
      details: {
        'Toko Tujuan': s.tokoTujuan,
        'Pembaruan Terakhir': s.lastUpdate,
        'Kepatuhan Rute': s.dalamRadius ? 'Dalam Radius (Aman)' : 'Di Luar Radius Toleransi!',
      },
      color: !s.dalamRadius ? 'error' : s.status === 'Offline' ? 'default' : s.status === 'Bergerak' ? 'primary' : 'success',
    }));
  }, [filteredSales]);

  const mapCircles = useMemo(() => {
    return areas
      .filter((a) => (a.status || 'active') === 'active' && (a.latitude ?? a.lat) && (a.longitude ?? a.lng))
      .map((a) => ({
        lat: Number(a.latitude ?? a.lat),
        lng: Number(a.longitude ?? a.lng),
        radius: Number(a.radius_km || 5) * 1000,
        color: '#2563eb',
        label: `Area Kerja: ${a.nama_wilayah || a.nama} (${a.radius_km || 5} km)`,
      }));
  }, [areas]);

  const center = selectedSales
    ? { lat: selectedSales.lat, lng: selectedSales.lng }
    : { lat: -7.7956, lng: 110.3695 };

  return (
    <Box sx={{ width: '100%' }}>
      <PageHeader
        title="Live GPS Tracking & Geofencing"
        subtitle="Pemantauan posisi waktu-nyata sales lapangan, rute perjalanan, dan verifikasi radius kunjungan toko"
        action={
          <Button
            size="small"
            variant="outlined"
            startIcon={<RefreshOutlinedIcon />}
            onClick={() => loadGps(true)}
            sx={{ borderRadius: 1 }}
          >
            Segarkan Data
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={4.5} lg={4}>
          <Card sx={{ height: '720px', display: 'flex', flexDirection: 'column' }}>
            <CardSectionHeader
              title="Daftar Sales Lapangan"
              action={<Chip label={`${filteredSales.length} Petugas`} size="small" sx={{ fontWeight: 700, borderRadius: '6px' }} />}
            />

            <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <TextField
                size="small"
                placeholder="Cari nama sales atau wilayah..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                }}
                fullWidth
              />

              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                {['Semua', 'Aktif', 'Pelanggaran', 'Offline'].map((st) => (
                  <Chip
                    key={st}
                    label={st}
                    size="small"
                    onClick={() => setFilterStatus(st)}
                    color={filterStatus === st ? 'primary' : 'default'}
                    variant={filterStatus === st ? 'filled' : 'outlined'}
                    sx={{ fontWeight: 600, borderRadius: '6px', cursor: 'pointer' }}
                  />
                ))}
              </Box>
            </Box>

            {loading ? (
              <Box sx={{ py: 6, textAlign: 'center' }}>
                <CircularProgress size={26} />
              </Box>
            ) : (
              <List sx={{ flexGrow: 1, overflowY: 'auto', p: 0 }}>
                {filteredSales.map((s) => {
                  const isSelected = selectedSales?.id === s.id;
                  return (
                    <ListItem key={s.id} disablePadding divider>
                      <ListItemButton
                        onClick={() => setSelectedSalesId(s.id)}
                        selected={isSelected}
                        sx={{
                          p: 2,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: 1,
                          bgcolor: isSelected ? 'action.selected' : 'inherit',
                        }}
                      >
                        <Box sx={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.nama}</Typography>
                          <StatusChip kind="gps" status={s.status} size="small" />
                        </Box>

                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          Wilayah: <strong>{s.wilayah}</strong> • Menuju: {s.tokoTujuan}
                        </Typography>

                        <Box sx={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 0.5 }}>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                            Terakhir: {s.lastUpdate}
                          </Typography>
                        </Box>
                      </ListItemButton>
                    </ListItem>
                  );
                })}
              </List>
            )}
          </Card>
        </Grid>

        <Grid item xs={12} md={7.5} lg={8}>
          <Card sx={{ height: '720px', display: 'flex', flexDirection: 'column' }}>
            <CardSectionHeader
              title="Peta Sebaran Real-Time & Geofencing"
              action={
                selectedSales && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<MyLocationOutlinedIcon />}
                    onClick={() => setSelectedSalesId(selectedSales.id)}
                    sx={{ borderRadius: 1 }}
                  >
                    Fokus: {selectedSales.nama}
                  </Button>
                )
              }
            />
            <Box sx={{ flexGrow: 1, position: 'relative' }}>
              <LeafletMap center={center} zoom={13} markers={mapMarkers} circles={mapCircles} height="100%" />
            </Box>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}