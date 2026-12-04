import { useCallback, useEffect, useMemo, useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import MyLocationRoundedIcon from '@mui/icons-material/MyLocationRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';

import LeafletMap from '../../components/mobile/LeafletMapMobile';
import CheckInDialog from '../../components/gps/CheckInDialog';
import EmptyState from '../../components/mobile/EmptyStateMobile';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { fetchReferenceList } from '../../hooks/useApiResource';
import { todayISO, dateID, formatDistance, GEOFENCE_RADIUS_M } from '../../utils/helpers';
import { optimizeRoute, SPEED_KMH } from '../../utils/gpsUtils';

const DEFAULT_POS = { lat: -7.7956, lng: 110.3695, areaName: 'Yogyakarta' };

export default function GpsMobile() {
  const { user } = useAuth();
  const { toast } = useToast();

  const salesId = user?.sales_id ?? user?.salesId;
  const today = todayISO();

  const [pos, setPos] = useState(DEFAULT_POS);
  const [hasCustomPos, setHasCustomPos] = useState(false);
  const [checkIn, setCheckIn] = useState(null);

  const [area, setArea] = useState(null);
  const [tasksAll, setTasksAll] = useState([]);
  const [outlets, setOutlets] = useState([]);
  const [checkinsAll, setCheckinsAll] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [salesList, areaList, taskList, outletList, ckList] = await Promise.all([
        salesId ? fetchReferenceList('sales').catch(() => []) : Promise.resolve([]),
        fetchReferenceList('area-kerja').catch(() => []),
        fetchReferenceList('tugas', salesId ? { sales_id: salesId } : {}).catch(() => []),
        fetchReferenceList('outlet').catch(() => []),
        fetchReferenceList('rute-kunjungan', salesId ? { sales_id: salesId } : {}).catch(() => []),
      ]);

      const foundSales = salesList.find((s) => String(s.id) === String(salesId));
      const foundArea =
        foundSales?.area_kerja ||
        areaList.find((a) => String(a.id) === String(foundSales?.area_id)) ||
        null;

      setArea(foundArea);
      setTasksAll(taskList);
      setOutlets(outletList);
      setCheckinsAll(ckList);

      if (!hasCustomPos && foundArea) {
        const aLat = Number(foundArea.latitude ?? foundArea.lat);
        const aLng = Number(foundArea.longitude ?? foundArea.lng);
        if (Number.isFinite(aLat) && Number.isFinite(aLng) && aLat !== 0 && aLng !== 0) {
          setPos({ lat: aLat, lng: aLng, areaName: foundArea.nama_area || foundArea.nama || 'Area Kerja' });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [salesId, hasCustomPos]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const tasksToday = useMemo(
    () =>
      tasksAll.filter((t) => {
        const tSales = t.sales_id ?? t.salesId;
        const tDate = (t.tanggal || t.date || '').slice(0, 10);
        return (!salesId || String(tSales) === String(salesId)) && tDate === today && !['failed', 'cancelled'].includes(t.status);
      }),
    [tasksAll, salesId, today]
  );

  const checkins = useMemo(
    () =>
      checkinsAll.filter((c) => {
        const cSales = c.sales_id ?? c.salesId;
        const cDate = (c.tanggal || c.date || '').slice(0, 10);
        return (!salesId || String(cSales) === String(salesId)) && cDate === today;
      }),
    [checkinsAll, salesId, today]
  );

  const normalizedOutlets = useMemo(
    () =>
      outlets.map((o) => ({
        ...o,
        nama: o.nama_outlet || o.nama || o.name || '-',
        alamat: o.alamat || o.address || '',
        lat: Number(o.latitude ?? o.lat ?? 0),
        lng: Number(o.longitude ?? o.lng ?? 0),
      })),
    [outlets]
  );

  const stopOutlets = [...new Set(tasksToday.map((t) => String(t.outlet_id ?? t.outletId)))]
    .map((id) => normalizedOutlets.find((o) => String(o.id) === id))
    .filter(Boolean);

  const checkedInIds = new Set(checkins.map((c) => String(c.outlet_id ?? c.outletId)));
  const openStops = stopOutlets.filter((o) => !checkedInIds.has(String(o.id)));
  const doneStops = stopOutlets.filter((o) => checkedInIds.has(String(o.id)));
  const doneTasks = tasksToday.filter((t) => t.status === 'done').length;
  const pct = tasksToday.length ? Math.round((doneTasks / tasksToday.length) * 100) : 0;

  const route = openStops.length ? optimizeRoute(pos, openStops) : [];
  const totalDist = route.reduce((s, r) => s + r.dist, 0);
  const etaMin = Math.max(5, Math.round((totalDist / 1000) / SPEED_KMH * 60));

  const useRealGps = () => {
    if (!navigator.geolocation) return toast('Geolocation API tidak tersedia di browser ini.', 'error');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setHasCustomPos(true);
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude, areaName: 'Posisi GPS nyata' });
        toast('Posisi diperbarui dari GPS perangkat — rute dihitung ulang.', 'success');
      },
      () => toast('Gagal mengambil lokasi. Periksa izin GPS perangkat Anda.', 'error'),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const areaLat = Number(area?.latitude ?? area?.lat);
  const areaLng = Number(area?.longitude ?? area?.lng);
  const areaName = area?.nama_area || area?.nama || '-';
  const areaRadiusKm = Number(area?.radius_km ?? 5) || 5;

  const markers = [
    { lat: pos.lat, lng: pos.lng, kind: 'me', tooltip: 'Posisi Anda' },
    ...route.map((r, i) => ({
      lat: r.stop.lat, lng: r.stop.lng, kind: 'num', label: String(i + 1),
      tooltip: `${i + 1}. ${r.stop.nama}`,
    })),
    ...doneStops.map((o) => ({
      lat: o.lat, lng: o.lng, kind: 'num', label: '✓', done: true,
      tooltip: `${o.nama} — sudah check-in`,
    })),
  ];
  const lines = route.length
    ? [{
        coords: [[pos.lat, pos.lng], ...route.map((r) => [r.stop.lat, r.stop.lng])],
        color: '#2563eb', weight: 3, dashArray: '7 7', tooltip: 'Rute kunjungan',
      }]
    : [];
  const circles = area && Number.isFinite(areaLat) && Number.isFinite(areaLng) && areaLat !== 0
    ? [{ lat: areaLat, lng: areaLng, radius: areaRadiusKm * 1000, color: '#2563eb', label: `Batas area: ${areaName}` }]
    : [];

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h6" fontWeight={800}>Rute Kunjungan Hari Ini</Typography>
        <Typography variant="caption" color="text.secondary">{dateID(today)}</Typography>
      </Stack>

      {stopOutlets.length > 0 && (
        <Box>
          <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
            <Typography variant="body2" color="text.secondary">
              {doneTasks} dari {tasksToday.length} tugas selesai
            </Typography>
            <Typography variant="body2" fontWeight={700} color="success.main">{pct}%</Typography>
          </Stack>
          <LinearProgress color="success" variant="determinate" value={pct} sx={{ height: 8, borderRadius: 99 }} />
        </Box>
      )}

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2">
                <b>Posisi Anda:</b>{' '}
                <Typography component="span" sx={{ fontFamily: 'monospace', fontSize: 13 }}>
                  {pos.lat.toFixed(5)}, {pos.lng.toFixed(5)}
                </Typography>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Wilayah kerja: {areaName} • radius {areaRadiusKm} km
              </Typography>
            </Box>
            <Button size="small" variant="outlined" startIcon={<MyLocationRoundedIcon />} onClick={useRealGps}>
              GPS Nyata
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <LeafletMap height={250} center={pos} markers={markers} lines={lines} circles={circles} />
      <Typography variant="caption" color="text.secondary">
        Peta: OpenStreetMap + Leaflet.js. Urutan dihitung otomatis — jarak terdekat antar titik.
        Check-In wajib dalam radius <b>{GEOFENCE_RADIUS_M} m</b> dari outlet sebelum membuka Entry Order / Quotation / Audit.
      </Typography>

      {openStops.length > 0 && (
        <>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <Chip size="small" variant="outlined" color="primary" label={`${openStops.length} tujuan`} />
            <Chip size="small" variant="outlined" label={`Total ${formatDistance(totalDist)}`} />
            <Chip size="small" variant="outlined" label={`Estimasi ± ${etaMin} menit`} />
          </Stack>

          {route.map((r, i) => {
            const task = tasksToday.find((t) => String(t.outlet_id ?? t.outletId) === String(r.stop.id) && t.status !== 'done');
            const isNext = i === 0;
            return (
              <Card key={r.stop.id} elevation={0}
                sx={{
                  borderRadius: 1,
                  border: isNext ? '2px solid' : '1px solid',
                  borderColor: isNext ? 'primary.main' : 'divider',
                }}>
                <CardContent sx={{ p: isNext ? 2 : 1.75, '&:last-child': { pb: isNext ? 2 : 1.75 } }}>
                  <Stack direction="row" spacing={1.25} alignItems="center">
                    <Avatar variant="rounded" sx={{
                      bgcolor: isNext ? 'primary.main' : 'action.selected',
                      color: isNext ? 'common.white' : 'text.primary',
                      fontWeight: 800, width: 40, height: 40, borderRadius: 1, flexShrink: 0,
                    }}>
                      {i + 1}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      {isNext && (
                        <Chip label="TUJUAN BERIKUTNYA" size="small" color="primary"
                          sx={{ mb: 0.5, height: 20, '& .MuiChip-label': { fontSize: 10, fontWeight: 800, px: 0.75 } }} />
                      )}
                      <Typography fontWeight={700} fontSize={isNext ? 15 : 14} noWrap>{r.stop.nama}</Typography>
                      <Typography variant="caption" color="text.secondary" noWrap display="block">{r.stop.alamat}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {isNext ? `± ${formatDistance(r.dist)} dari posisi Anda` : `${formatDistance(r.dist)} dari titik sebelumnya`}
                      </Typography>
                    </Box>
                    {!isNext && (
                      <Button size="small" variant="outlined" startIcon={<StorefrontRoundedIcon />}
                        onClick={() => setCheckIn({ outlet: r.stop, task })}>
                        Check-In
                      </Button>
                    )}
                  </Stack>
                  {isNext && (
                    <Button fullWidth size="large" variant="contained" startIcon={<StorefrontRoundedIcon />}
                      onClick={() => setCheckIn({ outlet: r.stop, task })} sx={{ mt: 1.5, borderRadius: 1 }}>
                      Check-In di Sini
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </>
      )}

      {doneStops.length > 0 && (
        <>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
            <CheckCircleRoundedIcon color="success" fontSize="small" />
            <Typography variant="subtitle1" fontWeight={700}>Sudah Check-In</Typography>
            <Chip size="small" label={doneStops.length} color="success" variant="outlined" />
          </Stack>
          {doneStops.map((o) => {
            const ck = [...checkins].reverse().find((c) => String(c.outlet_id ?? c.outletId) === String(o.id));
            return (
              <Card key={o.id} elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider', opacity: 0.85 }}>
                <CardContent sx={{ display: 'flex', gap: 1.25, alignItems: 'center', p: 1.75, '&:last-child': { pb: 1.75 } }}>
                  <Avatar variant="rounded" sx={{ bgcolor: 'success.main', color: 'common.white', width: 34, height: 34, borderRadius: 1, flexShrink: 0 }}>
                    <CheckCircleRoundedIcon fontSize="small" />
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography fontWeight={700} fontSize={14} noWrap>{o.nama}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap display="block">
                      Check-in {ck?.waktu_checkin || '-'} • {formatDistance(ck?.jarak_meter || 0)} dari outlet
                    </Typography>
                  </Box>
                  <Chip size="small" color="success" variant="outlined" label="OK" />
                </CardContent>
              </Card>
            );
          })}
        </>
      )}

      {!stopOutlets.length && <EmptyState message={loading ? 'Memuat rute kunjungan dari server...' : 'Tidak ada kunjungan tersisa hari ini.'} />}

      <CheckInDialog
        open={!!checkIn}
        onClose={() => setCheckIn(null)}
        outlet={checkIn?.outlet}
        task={checkIn?.task}
        onDone={loadData}
      />
    </Stack>
  );
}