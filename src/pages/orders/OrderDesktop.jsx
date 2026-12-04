import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';

import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';

import StatCard from '../../components/ui/StatCard';
import StatusChip from '../../components/ui/StatusChip';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FilterToolbar from '../../components/ui/FilterToolbar';
import OrderDetailDialog from '../../components/orders/OrderDetailDialog';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { todayISO, formatRupiah } from '../../utils/helpers';
import { apiRequest, unwrapPaginated } from '../../utils/api';

function normalizeOrder(o) {
  return {
    ...o,
    nomor_pesanan: o.nomor_order || o.nomor_pesanan || '-',
    tanggal: String(o.tanggal_order || o.tanggal || '').slice(0, 10),
    status: String(o.status_order || o.status || 'pending').toLowerCase(),
    total: Number(o.grand_total ?? o.total ?? 0),
    outlet_nama: o.outlet?.nama_outlet || o.outlet?.nama || '-',
    sales_nama: o.sales?.nama || '-',
    item_count: Array.isArray(o.details) ? o.details.length : (o.items?.length || 0),
  };
}

export default function OrderDesktop() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canApprove = user?.role === 'supervisor' || user?.role === 'admin';

  const [orders, setOrders] = useState([]);
  const [totalRows, setTotalRows] = useState(0);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [detailId, setDetailId] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page + 1),
        per_page: String(rowsPerPage),
      });
      if (q.trim()) params.set('search', q.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (dateFilter) {
        params.set('tanggal_dari', dateFilter);
        params.set('tanggal_sampai', dateFilter);
      }

      const res = await apiRequest(`/v1/orders?${params.toString()}`);
      const { items, meta } = unwrapPaginated(res);
      setOrders(items.map(normalizeOrder));
      setTotalRows(meta.total ?? items.length);
    } catch (err) {
      toast(err?.message || 'Gagal memuat daftar sales order.', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, q, statusFilter, dateFilter, toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const today = todayISO();
  const todayOrders = orders.filter((o) => o.tanggal === today);
  const pendingOrders = orders.filter((o) => ['pending', 'submitted'].includes(o.status));
  const approvedOrders = orders.filter((o) => ['approved', 'disetujui'].includes(o.status));
  const todayRevenue = todayOrders.reduce((s, o) => s + o.total, 0);

  return (
    <Box sx={{ width: '100%', boxSizing: 'border-box' }}>
      <PageHeader
        title="Entry Order"
        subtitle={`Pemantauan transaksi & persetujuan order lapangan${canApprove ? '' : ' (Akses Lihat Saja)'}.`}
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 1.5, mb: 2.5 }}>
        <StatCard icon={<ReceiptLongRoundedIcon />} value={todayOrders.length} label="Order Hari Ini (Halaman)" />
        <StatCard icon={<ScheduleRoundedIcon />} value={pendingOrders.length} label="Menunggu Approval" color="warning" />
        <StatCard icon={<CheckCircleRoundedIcon />} value={approvedOrders.length} label="Order Disetujui" color="success" />
        <StatCard icon={<PaymentsRoundedIcon />} value={formatRupiah(todayRevenue)} label="Nilai Order Hari Ini" />
      </Box>

      <FilterToolbar
        searchValue={q}
        onSearchChange={(v) => { setQ(v); setPage(0); }}
        searchPlaceholder="Cari no. order atau outlet…"
        shownCount={orders.length}
        totalCount={totalRows}
        unitLabel="order"
        hasActiveFilter={q !== '' || statusFilter !== 'all' || dateFilter !== ''}
        onReset={() => { setQ(''); setStatusFilter('all'); setDateFilter(''); setPage(0); }}
      >
        <TextField
          size="small"
          type="date"
          label="Tanggal"
          value={dateFilter}
          InputLabelProps={{ shrink: true }}
          onChange={(e) => { setDateFilter(e.target.value); setPage(0); }}
          sx={{ width: 165 }}
        />

        <TextField
          size="small"
          select
          label="Status Order"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          sx={{ width: 175 }}
        >
          <MenuItem value="all">Semua Status</MenuItem>
          <MenuItem value="pending">Pending / Diajukan</MenuItem>
          <MenuItem value="approved">Disetujui</MenuItem>
          <MenuItem value="processing">Diproses</MenuItem>
          <MenuItem value="shipped">Dikirim</MenuItem>
          <MenuItem value="completed">Selesai</MenuItem>
          <MenuItem value="rejected">Ditolak</MenuItem>
          <MenuItem value="cancelled">Dibatalkan</MenuItem>
        </TextField>
      </FilterToolbar>

      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1.25,
          overflowX: 'auto',
          bgcolor: 'background.paper',
        }}
      >
        {loading ? (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>No. Order</TableCell>
                <TableCell>Tanggal</TableCell>
                <TableCell>Sales</TableCell>
                <TableCell>Outlet</TableCell>
                <TableCell align="right">Item</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Aksi</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {orders.length ? (
                orders.map((o) => (
                  <TableRow
                    key={o.id}
                    hover
                    sx={{ cursor: 'pointer', transition: 'background-color 0.15s ease' }}
                    onClick={() => setDetailId(o.id)}
                  >
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 700 }}>
                      {o.nomor_pesanan}
                    </TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 13 }}>
                      {o.tanggal}
                    </TableCell>
                    <TableCell>
                      <Box title={o.sales_nama} sx={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {o.sales_nama}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box title={o.outlet_nama} sx={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {o.outlet_nama}
                      </Box>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {o.item_count}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                      {formatRupiah(o.total)}
                    </TableCell>
                    <TableCell>
                      <StatusChip kind="order" status={o.status === 'pending' ? 'submitted' : o.status} />
                    </TableCell>
                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                      <Tooltip title="Lihat Detail Order">
                        <IconButton size="small" onClick={() => setDetailId(o.id)} sx={{ '&:hover': { color: 'primary.main' } }}>
                          <VisibilityRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8}>
                    <EmptyState message="Tidak ada transaksi order yang sesuai dengan filter." />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
        <TablePagination
          component="div"
          count={totalRows}
          page={page}
          onPageChange={(e, v) => setPage(v)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50]}
          labelRowsPerPage="Baris per halaman"
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} dari ${count}`}
          sx={{ borderTop: '1px solid', borderColor: 'divider' }}
        />
      </TableContainer>

      <Alert severity="info" sx={{ mt: 2 }}>
        Status order bergerak <b>linier maju</b>: Diajukan → Disetujui → Diproses → Dikirim → Selesai. Pembatalan hanya dapat dilakukan oleh Supervisor saat status masih Diajukan atau Disetujui.
      </Alert>

      <OrderDetailDialog
        open={Boolean(detailId)}
        orderId={detailId}
        onClose={() => {
          setDetailId(null);
          loadOrders();
        }}
        canApprove={canApprove}
      />
    </Box>
  );
}