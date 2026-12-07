import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import NotificationsActiveRoundedIcon from '@mui/icons-material/NotificationsActiveRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import ShoppingCartRoundedIcon from '@mui/icons-material/ShoppingCartRounded';
import WifiOffRoundedIcon from '@mui/icons-material/WifiOffRounded';

import StatusChip from '../../components/mobile/StatusChipMobile';
import EmptyState from '../../components/mobile/EmptyStateMobile';
import { useAuth } from '../../store/AuthContext';
import { useSync } from '../../store/SyncContext';
import { fetchReferenceList } from '../../hooks/useApiResource';
import { todayISO, dateID, formatRupiah, TASK_TYPE_LABEL } from '../../utils/helpers';

const QUICK = [
  { path: '/app/order',  label: 'Entry Order', desc: 'Pesanan di outlet',   icon: ShoppingCartRoundedIcon, color: 'primary' },
  { path: '/app/quotes', label: 'Quotation',   desc: 'Penawaran PDF',       icon: DescriptionRoundedIcon,  color: 'info' },
  { path: '/app/audit',  label: 'Audit',       desc: 'Survey & stok',       icon: FactCheckRoundedIcon,    color: 'success' },
  { path: '/app/gps',    label: 'Rute GPS',    desc: 'Optimasi & check-in', icon: MapRoundedIcon,          color: 'warning' },
];

const HOME_REFS = [
  { path: '/app/catalog', label: 'Katalog Produk',    desc: 'Harga jual & stok',      icon: Inventory2RoundedIcon, color: 'secondary' },
  { path: '/app/billing', label: 'Billing Pelanggan', desc: 'Tagihan & piutang area', icon: PaymentsRoundedIcon,   color: 'error' },
];

function getTaskLabel(t) {
  if (!t) return 'Kunjungan';
  if (typeof t.jenis_tugas === 'object' && t.jenis_tugas !== null) {
    return (
      t.jenis_tugas.nama_tugas ||
      t.jenis_tugas.nama ||
      TASK_TYPE_LABEL[t.jenis_tugas.tipe_aktivitas] ||
      t.jenis_tugas.tipe_aktivitas ||
      'Kunjungan'
    );
  }
  const key = t.jenis_tugas || t.tipe || t.type;
  return TASK_TYPE_LABEL[key] || key || 'Kunjungan';
}

function normTaskStatus(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (['in_progress', 'berlangsung', 'ongoing', 'proses'].includes(s)) return 'in_progress';
  if (['pending', 'belum_mulai', 'belum mulai', 'baru', 'open'].includes(s)) return 'pending';
  if (['done', 'selesai', 'completed'].includes(s)) return 'done';
  if (['failed', 'gagal', 'cancelled', 'batal', 'dibatalkan'].includes(s)) return 'failed';
  return s || 'pending';
}

export default function Home() {
  const { user } = useAuth();
  const { online, pendingCount } = useSync();
  const navigate = useNavigate();
  const today = todayISO();
  const salesId = user?.sales_id ?? user?.salesId;

  const [allTasks, setAllTasks] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [outlets, setOutlets] = useState([]);
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [taskList, orderList, outletList, notifList] = await Promise.all([
        fetchReferenceList('tugas', salesId ? { sales_id: salesId } : {}).catch(() => []),
        fetchReferenceList('orders', salesId ? { sales_id: salesId } : {}).catch(() => []),
        fetchReferenceList('outlet').catch(() => []),
        fetchReferenceList('notifikasi').catch(() => []),
      ]);
      if (!active) return;
      setAllTasks(taskList);
      setAllOrders(orderList);
      setOutlets(outletList);
      setNotifs(notifList);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [salesId]);

  const tasks = useMemo(
    () =>
      allTasks.filter((t) => {
        const tSales = t.sales_id ?? t.salesId;
        const tDate = (t.tanggal_tugas || t.tanggal || t.date || '').slice(0, 10);
        return (!salesId || String(tSales) === String(salesId)) && tDate === today;
      }),
    [allTasks, salesId, today]
  );

  const recentOrders = useMemo(
    () =>
      [...allOrders]
        .filter((o) => !salesId || String(o.sales_id ?? o.salesId) === String(salesId))
        .slice(0, 3),
    [allOrders, salesId]
  );

  const doneCount = tasks.filter((t) => normTaskStatus(t.status_tugas ?? t.status) === 'done').length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  const serverNotif = [...notifs.filter((n) => String(n.user_id) === String(user?.id))].pop();
  const bannerNotif = serverNotif
    ? {
        title: serverNotif.judul || serverNotif.title,
        body: serverNotif.pesan || serverNotif.body,
      }
    : tasks.length > 0
      ? {
          title: 'Pengingat Jadwal (07:00 WIB)',
          body: `Anda memiliki ${tasks.length} kunjungan toko hari ini. Jangan lupa persiapkan katalog Anda!`,
        }
      : null;

  const outletOf = (id) => outlets.find((o) => String(o.id) === String(id)) || {};
  const outletLabel = (obj) => obj.nama_outlet || obj.nama || obj.name || '-';
  const outletAddr = (obj) => obj.alamat || obj.address || '';

  const nextTask =
    tasks.find((t) => normTaskStatus(t.status_tugas ?? t.status) === 'in_progress') ||
    tasks.find((t) => normTaskStatus(t.status_tugas ?? t.status) === 'pending');
  const isNextInProgress = nextTask && normTaskStatus(nextTask.status_tugas ?? nextTask.status) === 'in_progress';

  return (
    <Stack spacing={1.5}>
      <Alert
        severity={online ? (pendingCount > 0 ? 'info' : 'success') : 'warning'}
        icon={online ? <CheckCircleRoundedIcon fontSize="small" /> : <WifiOffRoundedIcon fontSize="small" />}
        sx={{ py: 0.6, '& .MuiAlert-message': { fontSize: 11.5 } }}
      >
        {online
          ? (pendingCount > 0
            ? `${pendingCount} data menunggu sinkronisasi — akan terkirim otomatis.`
            : 'Sinkronisasi berhasil — data tugas hari ini sudah terbaru.')
          : 'Mode offline aktif — transaksi tersimpan lokal dan tersinkron otomatis saat koneksi pulih.'}
      </Alert>

      {bannerNotif && (
        <Box
          onClick={() => navigate('/app/notifications')}
          sx={{
            background: 'linear-gradient(120deg,#2563eb,#3b82f6)', color: '#fff',
            borderRadius: 2, p: 1.5, display: 'flex', gap: 1, alignItems: 'flex-start', cursor: 'pointer',
          }}
        >
          <NotificationsActiveRoundedIcon sx={{ fontSize: 18, mt: 0.2 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" fontWeight={700} sx={{ fontSize: 12.5 }}>{bannerNotif.title}</Typography>
            <Typography variant="caption" sx={{ opacity: 0.9, fontSize: 10.5 }}>{bannerNotif.body}</Typography>
          </Box>
        </Box>
      )}

      <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary"
                sx={{ textTransform: 'uppercase', letterSpacing: '.5px', fontWeight: 700, fontSize: 9.5, display: 'block' }}>
                Progres hari ini • {dateID(today)}
              </Typography>
              <Typography variant="body2" fontWeight={800} sx={{ fontSize: 15, mt: 0.1 }}>
                {loading ? 'Memuat progres...' : `${doneCount}/${tasks.length} tugas selesai`}
              </Typography>
            </Box>
            <Box sx={{ position: 'relative', display: 'inline-flex' }}>
              <CircularProgress variant="determinate" value={pct} size={44} thickness={4} />
              <Box sx={{ inset: 0, position: 'absolute', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Typography variant="caption" fontWeight={800} sx={{ fontSize: 10 }}>{pct}%</Typography>
              </Box>
            </Box>
          </Stack>

          {nextTask ? (
            <Box sx={{ mt: 1.5, p: 1.25, borderRadius: 1.5, bgcolor: 'action.hover' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ fontSize: 10.5 }}>
                {isNextInProgress ? 'Lanjutkan kunjungan' : 'Kunjungan berikutnya'}
              </Typography>
              <Typography fontWeight={700} noWrap sx={{ fontSize: 12.5 }}>
                {outletLabel(nextTask.outlet || outletOf(nextTask.outlet_id ?? nextTask.outletId))}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 10 }}>
                {getTaskLabel(nextTask)} • {outletAddr(nextTask.outlet || outletOf(nextTask.outlet_id ?? nextTask.outletId))}
              </Typography>
              <Button
                fullWidth variant="contained" size="small"
                endIcon={<ArrowForwardRoundedIcon />}
                onClick={() => navigate(`/app/tasks/${nextTask.id}`)}
                sx={{ mt: 1, borderRadius: 1.5, fontSize: 11.5, fontWeight: 700, px: 1, py: 0.75 }}
              >
                {isNextInProgress ? 'Lanjutkan' : 'Mulai Kunjungan'}
              </Button>
            </Box>
          ) : tasks.length ? (
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 1.5 }}>
              <CheckCircleRoundedIcon fontSize="small" color="success" />
              <Typography variant="body2" fontWeight={700} color="success.main" sx={{ fontSize: 12 }}>
                Semua tugas hari ini selesai. Kerja bagus!
              </Typography>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, fontSize: 12 }}>
              {loading ? 'Mengambil jadwal kunjungan dari server...' : 'Belum ada jadwal kunjungan hari ini.'}
            </Typography>
          )}
        </CardContent>
      </Card>

      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        {QUICK.map((q) => (
          <Card key={q.path} elevation={0} onClick={() => navigate(q.path)}
            sx={{ cursor: 'pointer', borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Avatar variant="rounded" sx={{ bgcolor: `${q.color}.main`, borderRadius: 1.5, width: 36, height: 36 }}>
                <q.icon sx={{ color: 'common.white' }} fontSize="small" />
              </Avatar>
              <Typography fontWeight={700} fontSize={12.5} sx={{ mt: 0.75 }}>{q.label}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10 }}>{q.desc}</Typography>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Stack spacing={1}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ fontSize: 13 }}>Informasi &amp; Referensi</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
          {HOME_REFS.map((r) => (
            <Card key={r.path} elevation={0} onClick={() => navigate(r.path)}
              sx={{ cursor: 'pointer', borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
              <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Avatar variant="rounded" sx={{ bgcolor: `${r.color}.main`, borderRadius: 1.5, width: 36, height: 36 }}>
                  <r.icon sx={{ color: 'common.white' }} fontSize="small" />
                </Avatar>
                <Typography fontWeight={700} fontSize={12.5} sx={{ mt: 0.75 }}>{r.label}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10 }}>{r.desc}</Typography>
              </CardContent>
            </Card>
          ))}
        </Box>
      </Stack>

      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ fontSize: 13 }}>Tugas Hari Ini</Typography>
        <Link component={RouterLink} to="/app/tasks" variant="body2" underline="hover" sx={{ fontSize: 11.5 }}>Lihat Semua</Link>
      </Stack>
      {tasks.length ? tasks.slice(0, 3).map((t) => {
        const out = t.outlet || outletOf(t.outlet_id ?? t.outletId);
        return (
          <Card key={t.id} elevation={0} onClick={() => navigate(`/app/tasks/${t.id}`)}
            sx={{ cursor: 'pointer', borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 }, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography fontWeight={700} fontSize={12.5} noWrap>{outletLabel(out)}</Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: 10 }}>
                  {getTaskLabel(t)} • {outletAddr(out)}
                </Typography>
              </Box>
              <StatusChip kind="task" status={normTaskStatus(t.status_tugas ?? t.status)} />
            </CardContent>
          </Card>
        );
      }) : <EmptyState message={loading ? 'Memuat tugas...' : 'Tidak ada tugas hari ini. Nikmati harimu!'} />}

      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5, mb: 0.5 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ fontSize: 13 }}>Aktivitas Terakhir</Typography>
        <Link component={RouterLink} to="/app/activity" variant="body2" underline="hover" sx={{ fontSize: 11.5 }}>Lihat Semua</Link>
      </Stack>
      {recentOrders.length ? recentOrders.map((o) => {
        const out = o.outlet || outletOf(o.outlet_id ?? o.outletId);
        return (
          <Card key={o.id} elevation={0} sx={{ borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 }, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography fontFamily="monospace" fontWeight={700} fontSize={11} noWrap>
                  {o.nomor_order || o.no_order || o.nomor_pesanan || `ORD-${o.id}`}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 9.5 }}>
                  {outletLabel(out)} • {o.tanggal_order || o.tanggal || '-'}
                </Typography>
              </Box>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Typography variant="body2" fontWeight={700} sx={{ whiteSpace: 'nowrap', fontSize: 11.5 }}>
                  {formatRupiah(o.grand_total ?? o.total_akhir ?? o.total ?? 0)}
                </Typography>
                <StatusChip kind="order" status={o.status_order || o.status} />
              </Stack>
            </CardContent>
          </Card>
        );
      }) : <EmptyState message={loading ? 'Memuat aktivitas...' : 'Belum ada order tercatat.'} />}
    </Stack>
  );
}