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
  Stack,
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
import { formatDistance } from '../../utils/helpers';
import { fetchOsrmRoute } from '../../utils/gpsUtils';

export default function GpsDesktop() {
  const { toast } = useToast();

  const [salesList, setSalesList] = useState([]);
  const [areas, setAreas] = useState([]);
  const [outlets, setOutlets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [selectedSalesId, setSelectedSalesId] = useState(null);
  const [focusTick, setFocusTick] = useState(0);
  const [activeRoute, setActiveRoute] = useState({
    coords: [],
    distanceM: 0,
    durationSec: 0,
    isFallback: true,
  });

  const loadGps = useCallback(async (showToast = false) => {
    setLoading(true);
    try {
      const [gpsRes, salesMasterRes, areaRes, outletRes] = await Promise.all([
        apiRequest('/v1/gps-monitoring'),
        apiRequest('/v1/sales', { params: { all: 1 } }).catch(() => []),
        apiRequest('/v1/area-kerja', { params: { all: 1 } }).catch(() => []),
        apiRequest('/v1/outlet', { params: { all: 1 } }).catch(() => []),
      ]);

      const salesMasterItems = unwrapPaginated(salesMasterRes).items;
      const areaItems = unwrapPaginated(areaRes).items;
      const outletItems = unwrapPaginated(outletRes).items;
      setAreas(areaItems);
      setOutlets(outletItems);

      const salesMasterMap = new Map(
        salesMasterItems.map((sm) => [Number(sm.id), sm])
      );

      const rawItems = Array.isArray(gpsRes?.data)
        ? gpsRes.data
        : unwrapPaginated(gpsRes).items;

      // Deduplikasi berdasarkan sales_id/id agar 1 sales hanya memiliki 1 entri terbaru
      const uniqueSalesMap = new Map();

      rawItems.forEach((s, idx) => {
        const rawId = s.sales_id ?? s.sales?.id ?? s.id ?? `unknown-${idx}`;
        const uniqueId = `sales-${rawId}`;
        const masterSales = salesMasterMap.get(Number(rawId)) || {};
        const nestedSales = s.sales || {};

        const areaId =
          s.area_kerja_id ??
          s.area_id ??
          nestedSales.area_kerja_id ??
          masterSales.area_kerja_id;

        const areaObj =
          s.area_kerja ||
          nestedSales.area_kerja ||
          masterSales.area_kerja ||
          areaItems.find((a) => Number(a.id) === Number(areaId)) ||
          {};

        const resolvedName =
          s.nama_sales ||
          nestedSales.nama ||
          masterSales.nama ||
          s.nama ||
          `Sales #${rawId}`;

        const resolvedNik =
          s.nik || nestedSales.nik || masterSales.nik || '-';

        const lat = Number(s.latitude ?? s.lat ?? areaObj.latitude ?? -7.7956);
        const lng = Number(s.longitude ?? s.lng ?? areaObj.longitude ?? 110.3695);
        const isMock = Boolean(s.is_mock_location);
        const dalamRadius =
          s.dalam_radius !== undefined
            ? Boolean(s.dalam_radius)
            : !s.is_pelanggaran && !s.is_out_of_bounds;

        const status = isMock
          ? 'Fake GPS'
          : !dalamRadius
          ? 'Di Luar Radius'
          : s.status_gps || s.status || 'Standby';

        const targetOutlet = outletItems.find(
          (o) =>
            Number(o.id) === Number(s.outlet_tujuan_id ?? s.outlet_id) ||
            (s.outlet_tujuan && (o.nama_outlet || o.nama) === s.outlet_tujuan)
        );

        const timestampStr = s.recorded_at || s.updated_at || '';
        const timestampMs = timestampStr ? Date.parse(timestampStr) || 0 : 0;

        const normalizedItem = {
          id: uniqueId,
          rawSalesId: rawId,
          nik: resolvedNik,
          nama: resolvedName,
          wilayah: areaObj.nama_wilayah || areaObj.nama || '-',
          status,
          lat,
          lng,
          battery: s.battery_level != null ? `${s.battery_level}%` : '-',
          network: s.network_status || '-',
          lastUpdate: timestampStr || 'Standby GPS',
          _timestampMs: timestampMs,
          tokoTujuan:
            s.outlet_tujuan ||
            s.toko_tujuan ||
            targetOutlet?.nama_outlet ||
            'Standby di area kerja',
          targetOutlet:
            targetOutlet && Number(targetOutlet.latitude) && Number(targetOutlet.longitude)
              ? {
                  lat: Number(targetOutlet.latitude),
                  lng: Number(targetOutlet.longitude),
                  nama: targetOutlet.nama_outlet || targetOutlet.nama,
                }
              : null,
          dalamRadius: dalamRadius && !isMock,
        };

        const existing = uniqueSalesMap.get(uniqueId);
        // Simpan yang pertama muncul atau yang memiliki timestamp lebih baru
        if (!existing || normalizedItem._timestampMs >= existing._timestampMs) {
          uniqueSalesMap.set(uniqueId, normalizedItem);
        }
      });

      const normalized = Array.from(uniqueSalesMap.values());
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
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        s.nama.toLowerCase().includes(q) ||
        s.nik.toLowerCase().includes(q) ||
        s.wilayah.toLowerCase().includes(q);

      const matchStatus =
        filterStatus === 'Semua' ||
        (filterStatus === 'Aktif' &&
          ['Bergerak', 'Kunjungan Toko', 'Standby'].includes(s.status)) ||
        (filterStatus === 'Pelanggaran' && !s.dalamRadius) ||
        (filterStatus === 'Offline' && s.status === 'Offline');

      return matchSearch && matchStatus;
    });
  }, [salesList, search, filterStatus]);

  const selectedSales =
    salesList.find((s) => s.id === selectedSalesId) || filteredSales[0] || null;

  // Hitung rute OSRM jika sales terpilih sedang menuju suatu outlet tujuan
  useEffect(() => {
    if (!selectedSales?.targetOutlet) {
      setActiveRoute({ coords: [], distanceM: 0, durationSec: 0, isFallback: true });
      return undefined;
    }

    const controller = new AbortController();
    fetchOsrmRoute(
      [
        { lat: selectedSales.lat, lng: selectedSales.lng },
        { lat: selectedSales.targetOutlet.lat, lng: selectedSales.targetOutlet.lng },
      ],
      controller.signal
    ).then((res) => {
      if (!controller.signal.aborted) setActiveRoute(res);
    });

    return () => controller.abort();
  }, [selectedSales]);

  const mapMarkers = useMemo(() => {
    // 1. Semua pin sales lapangan (1 pin unik per sales)
    const salesMarkers = filteredSales.map((s) => ({
      id: s.id,
      lat: s.lat,
      lng: s.lng,
      kind: 'num',
      label: s.nama.charAt(0).toUpperCase(),
      title: s.nama,
      subtitle: `${s.status} • ${s.wilayah}`,
      tooltip: `${s.nama} — ${s.status}`,
      details: {
        NIK: s.nik,
        'Toko Tujuan': s.tokoTujuan,
        'Baterai / Sinyal': `${s.battery} • ${s.network}`,
        'Pembaruan Terakhir': s.lastUpdate,
        'Kepatuhan Rute': s.dalamRadius ? 'Dalam Radius (Aman)' : `${s.status}!`,
      },
      color: !s.dalamRadius
        ? 'error'
        : s.status === 'Offline'
        ? 'default'
        : s.status === 'Bergerak'
        ? 'primary'
        : 'success',
    }));

    // 2. Semua pin outlet terdaftar (deduplikasi ID outlet)
    const seenOutlets = new Set();
    const outletMarkers = outlets
      .filter((o) => {
        const hasCoords =
          Number(o.latitude ?? o.lat) && Number(o.longitude ?? o.lng);
        const key = `outlet-${o.id}`;
        if (!hasCoords || seenOutlets.has(key)) return false;
        seenOutlets.add(key);
        return true;
      })
      .map((o) => ({
        id: `outlet-${o.id}`,
        lat: Number(o.latitude ?? o.lat),
        lng: Number(o.longitude ?? o.lng),
        kind: 'outlet',
        title: o.nama_outlet || o.nama || 'Outlet',
        subtitle: o.kode_outlet || 'Outlet Terdaftar',
        tooltip: `Outlet: ${o.nama_outlet || o.nama}`,
        details: {
          Alamat: o.alamat || '-',
          Kategori: o.kategori_outlet || '-',
        },
      }));

    return [...outletMarkers, ...salesMarkers];
  }, [filteredSales, outlets]);

  const mapLines = useMemo(() => {
    if (!activeRoute.coords || activeRoute.coords.length < 2) return [];
    const etaMin = Math.max(1, Math.round(activeRoute.durationSec / 60));
    return [
      {
        coords: activeRoute.coords,
        color: '#2563eb',
        weight: 5,
        dashArray: activeRoute.isFallback ? '7 7' : undefined,
        tooltip: `Rute ke ${selectedSales?.tokoTujuan} (${formatDistance(activeRoute.distanceM)} • ± ${etaMin} menit)`,
      },
    ];
  }, [activeRoute, selectedSales]);

  const mapCircles = useMemo(() => {
    return areas
      .filter(
        (a) =>
          (a.status || 'active') === 'active' &&
          (a.latitude ?? a.lat) &&
          (a.longitude ?? a.lng)
      )
      .map((a, idx) => ({
        id: `area-${a.id ?? idx}`,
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
              action={
                <Chip
                  label={`${filteredSales.length} Petugas`}
                  size="small"
                  sx={{ fontWeight: 700, borderRadius: '6px' }}
                />
              }
            />

            <Box
              sx={{
                p: 2,
                borderBottom: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
              }}
            >
              <TextField
                size="small"
                placeholder="Cari nama sales, NIK, atau wilayah..."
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
                        onClick={() => {
                          setSelectedSalesId(s.id);
                          setFocusTick((n) => n + 1);
                        }}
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
                        <Box
                          sx={{
                            width: '100%',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {s.nama}
                          </Typography>
                          <StatusChip kind="gps" status={s.status} size="small" />
                        </Box>

                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          Wilayah: <strong>{s.wilayah}</strong> • Menuju: {s.tokoTujuan}
                        </Typography>

                        <Box
                          sx={{
                            width: '100%',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            pt: 0.5,
                          }}
                        >
                          <Typography
                            variant="caption"
                            sx={{ color: 'text.secondary', fontSize: '0.7rem' }}
                          >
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
                <Stack direction="row" spacing={1} alignItems="center">
                  {activeRoute.distanceM > 0 && (
                    <Chip
                      size="small"
                      color="info"
                      variant="outlined"
                      label={`${formatDistance(activeRoute.distanceM)} • ± ${Math.max(1, Math.round(activeRoute.durationSec / 60))} mnt`}
                    />
                  )}
                  {selectedSales && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<MyLocationOutlinedIcon />}
                      onClick={() => setFocusTick((n) => n + 1)}
                      sx={{ borderRadius: 1 }}
                    >
                      Fokus: {selectedSales.nama}
                    </Button>
                  )}
                </Stack>
              }
            />
            <Box sx={{ flexGrow: 1, position: 'relative' }}>
              <LeafletMap
                center={center}
                zoom={13}
                markers={mapMarkers}
                lines={mapLines}
                circles={mapCircles}
                selectedId={selectedSales?.id}
                focusTick={focusTick}
                onSelectMarker={(id) => {
                  if (String(id).startsWith('sales-')) {
                    setSelectedSalesId(id);
                  }
                }}
                height="100%"
              />
            </Box>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}