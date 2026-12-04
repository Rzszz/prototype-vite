import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Card,
  CircularProgress,
  Grid,
  IconButton,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined';
import StoreOutlinedIcon from '@mui/icons-material/StoreOutlined';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import ArrowForwardOutlinedIcon from '@mui/icons-material/ArrowForwardOutlined';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import StatCard from '../../components/ui/StatCard';
import StatusChip from '../../components/ui/StatusChip';
import { CardSectionHeader } from '../../components/ui/DetailGrid';
import { apiRequest, unwrapPaginated } from '../../utils/api';

export default function Dashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    omzet: 0,
    orderCount: 0,
    orderSuccessRate: 0,
    taskProgress: 0,
    totalToko: 0,
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [recentAudits, setRecentAudits] = useState([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [ordRes, tskRes, audRes, prsRes] = await Promise.all([
        apiRequest('/v1/orders?per_page=50').catch(() => []),
        apiRequest('/v1/tugas').catch(() => []),
        apiRequest('/v1/audit-surveys?per_page=20').catch(() => []),
        apiRequest('/v1/prospek').catch(() => []),
      ]);

      const { items: orders, meta: ordMeta } = unwrapPaginated(ordRes);
      const { items: tasks } = unwrapPaginated(tskRes);
      const { items: audits, meta: audMeta } = unwrapPaginated(audRes);
      const { items: prospects, meta: prsMeta } = unwrapPaginated(prsRes);

      const totalOrderCount = ordMeta.total ?? orders.length;
      const totalOmzet = orders.reduce((acc, o) => acc + Number(o.grand_total ?? o.total ?? 0), 0);
      const orderSelesai = orders.filter((o) =>
        ['completed', 'selesai'].includes(String(o.status_order || o.status || '').toLowerCase())
      ).length;
      const taskSelesai = tasks.filter((t) =>
        ['done', 'selesai'].includes(String(t.status_tugas || t.status || '').toLowerCase())
      ).length;

      setStats({
        omzet: totalOmzet,
        orderCount: totalOrderCount,
        orderSuccessRate: orders.length ? Math.round((orderSelesai / orders.length) * 100) : 0,
        taskProgress: tasks.length ? Math.round((taskSelesai / tasks.length) * 100) : 0,
        totalToko: (prsMeta.total ?? prospects.length) + (audMeta.total ?? audits.length),
      });

      setRecentOrders(
        orders.slice(0, 5).map((o) => ({
          id: o.id,
          no_order: o.nomor_order || o.nomor_pesanan || `ORD-${o.id}`,
          outlet_nama: o.outlet?.nama_outlet || o.outlet?.nama || '-',
          sales_nama: o.sales?.nama || '-',
          tanggal: String(o.tanggal_order || o.tanggal || '').slice(0, 10) || '-',
          total: Number(o.grand_total ?? o.total ?? 0),
          status: String(o.status_order || o.status || 'submitted').toLowerCase(),
        }))
      );

      setRecentAudits(
        audits.slice(0, 5).map((a) => ({
          id: a.id,
          outlet_nama: a.outlet?.nama_outlet || a.outlet?.nama || a.prospek?.nama_prospek || '-',
          sales_nama: a.sales?.nama || '-',
          skor: Number(a.skor_audit ?? a.skor ?? 0),
          status_prospek: a.status_prospek || 'Prospek',
        }))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <Box sx={{ width: '100%' }}>
      <PageHeader
        title="Ringkasan Operasional Sales"
        subtitle="Pantau kinerja penjualan, progres kunjungan lapangan, dan pemantauan toko secara terpusat"
      />

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            icon={<TrendingUpOutlinedIcon />}
            value={`Rp ${stats.omzet.toLocaleString('id-ID')}`}
            label="Total Estimasi Omzet"
            subtitle="Akumulasi seluruh Sales Order aktif"
            color="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            icon={<ShoppingCartOutlinedIcon />}
            value={stats.orderCount}
            label="Total Sales Order"
            subtitle={`${stats.orderSuccessRate}% pesanan telah terselesaikan`}
            color="success"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            icon={<AssignmentOutlinedIcon />}
            value={`${stats.taskProgress}%`}
            label="Tugas & Kunjungan Sales"
            subtitle="Persentase penyelesaian agenda rute"
            color="info"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            icon={<StoreOutlinedIcon />}
            value={stats.totalToko}
            label="Basis Toko & Prospek"
            subtitle="Total toko teraudit & prospek baru"
            color="warning"
          />
        </Grid>
      </Grid>

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} lg={8}>
          <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardSectionHeader
              title="Sales Order Terbaru"
              action={
                <Tooltip title="Buka Halaman Transaksi Order">
                  <IconButton
                    size="small"
                    color="primary"
                    onClick={() => navigate('/dashboard/orders')}
                    sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                  >
                    <ArrowForwardOutlinedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              }
            />
            {loading ? (
              <Box sx={{ py: 6, textAlign: 'center' }}>
                <CircularProgress size={26} />
              </Box>
            ) : (
              <TableContainer sx={{ flexGrow: 1 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>No. Order / Toko</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Sales / Waktu</TableCell>
                      <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Total Nilai</TableCell>
                      <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recentOrders.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>
                          Belum ada transaksi sales order yang tercatat.
                        </TableCell>
                      </TableRow>
                    ) : (
                      recentOrders.map((ord) => (
                        <TableRow key={ord.id} hover>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{ord.no_order}</Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>{ord.outlet_nama}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{ord.sales_nama}</Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>{ord.tanggal}</Typography>
                          </TableCell>
                          <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>
                            Rp {ord.total.toLocaleString('id-ID')}
                          </TableCell>
                          <TableCell sx={{ textAlign: 'center' }}>
                            <StatusChip kind="order" status={ord.status === 'pending' ? 'submitted' : ord.status} />
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Card>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <CardSectionHeader
              title="Aktivitas Audit Toko Terakhir"
              action={
                <Tooltip title="Lihat Seluruh Audit">
                  <IconButton
                    size="small"
                    color="primary"
                    onClick={() => navigate('/dashboard/audit')}
                    sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                  >
                    <ArrowForwardOutlinedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              }
            />
            <Box sx={{ p: 2, flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {loading ? (
                <Box sx={{ py: 6, textAlign: 'center' }}>
                  <CircularProgress size={26} />
                </Box>
              ) : recentAudits.length === 0 ? (
                <Box sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
                  <Typography variant="body2">Belum ada data audit toko fisik.</Typography>
                </Box>
              ) : (
                recentAudits.map((item) => (
                  <Box
                    key={item.id}
                    sx={{
                      p: 1.5,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 0.75,
                      bgcolor: 'background.paper',
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.outlet_nama}</Typography>
                      <StatusChip kind="prospect" status={item.status_prospek} />
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>Auditor: {item.sales_nama}</Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: 'primary.main' }}>
                        Skor: {item.skor}/100
                      </Typography>
                    </Box>
                    <LinearProgress variant="determinate" value={Math.min(item.skor, 100)} sx={{ height: 4, borderRadius: 2 }} />
                  </Box>
                ))
              )}
            </Box>
          </Card>
        </Grid>
      </Grid>

      <Card sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
          <WarningAmberOutlinedIcon color="warning" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Informasi Kepatuhan Rute &amp; Geofencing Sales
          </Typography>
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Seluruh koordinat GPS sales diperbarui setiap 30 detik saat jam operasional. Petugas lapangan yang berada di luar toleransi radius kunjungan (200 meter dari toko) akan otomatis ditandai sebagai deviasi rute pada modul Live Monitoring.
        </Typography>
      </Card>
    </Box>
  );
}