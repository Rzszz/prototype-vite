import { useCallback, useEffect, useMemo, useState } from 'react';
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
import Typography from '@mui/material/Typography';

import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';

import StatCard from '../../components/ui/StatCard';
import StatusChip from '../../components/ui/StatusChip';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FilterToolbar from '../../components/ui/FilterToolbar';
import QuoteDetailDialog from '../../components/quotes/QuoteDetailDialog';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { formatRupiah } from '../../utils/helpers';
import { maxDiscountOf } from '../../utils/quoteUtils';
import { apiRequest, unwrapPaginated } from '../../utils/api';

function normalizeQuote(qt) {
  return {
    ...qt,
    nomor_penawaran: qt.nomor_quotation || qt.nomor_penawaran || '-',
    tanggal: String(qt.tanggal_quotation || qt.tanggal || qt.created_at || '').slice(0, 10),
    berlaku_sampai: String(qt.berlaku_sampai || qt.valid_until || '-').slice(0, 10),
    status: String(qt.status_quotation || qt.status || 'draft').toLowerCase(),
    total: Number(qt.grand_total ?? qt.total ?? 0),
    sales_nama: qt.sales?.nama || '-',
    target_nama:
      qt.outlet?.nama_outlet ||
      qt.outlet?.nama ||
      qt.prospek?.nama_prospek ||
      qt.prospek?.nama ||
      qt.customer_name ||
      '-',
    items_list: Array.isArray(qt.details) ? qt.details : Array.isArray(qt.items) ? qt.items : [],
  };
}

export default function QuoteDesktop() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canApproveDiscount = user?.role === 'supervisor' || user?.role === 'admin';

  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [detailId, setDetailId] = useState(null);

  const loadQuotes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/v1/quotations');
      const { items } = unwrapPaginated(res);
      setQuotes(items.map(normalizeQuote));
    } catch (err) {
      toast(err?.message || 'Gagal memuat daftar quotation.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadQuotes();
  }, [loadQuotes]);

  const filtered = useMemo(() => {
    return quotes.filter(
      (qt) =>
        (statusFilter === 'all' || qt.status === statusFilter) &&
        (!dateFilter || qt.tanggal === dateFilter) &&
        (!q.trim() ||
          qt.nomor_penawaran.toLowerCase().includes(q.trim().toLowerCase()) ||
          qt.target_nama.toLowerCase().includes(q.trim().toLowerCase()))
    );
  }, [quotes, statusFilter, dateFilter, q]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const curPage = Math.min(page, pageCount - 1);
  const paginated = filtered.slice(curPage * rowsPerPage, curPage * rowsPerPage + rowsPerPage);

  const approvedQuotes = quotes.filter((x) => x.status === 'approved');
  const approvedTotal = approvedQuotes.reduce((s, x) => s + x.total, 0);

  return (
    <Box sx={{ width: '100%', boxSizing: 'border-box' }}>
      <PageHeader
        title="Quotation"
        subtitle={`Monitoring riwayat penawaran resmi${canApproveDiscount ? ' & persetujuan diskon supervisor' : ' (Akses Lihat Saja)'}.`}
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 1.5, mb: 2.5 }}>
        <StatCard icon={<DescriptionRoundedIcon />} value={quotes.length} label="Total Penawaran" />
        <StatCard icon={<ScheduleRoundedIcon />} value={quotes.filter((x) => x.status === 'draft').length} label="Draft" />
        <StatCard icon={<WarningAmberRoundedIcon />} value={quotes.filter((x) => x.status === 'pending_approval').length} label="Menunggu Approval" color="warning" />
        <StatCard icon={<SendRoundedIcon />} value={quotes.filter((x) => x.status === 'sent').length} label="Terkirim" color="info" />
        <StatCard icon={<CheckCircleRoundedIcon />} value={approvedQuotes.length} label="Disetujui" color="success" />
        <StatCard icon={<PaymentsRoundedIcon />} value={formatRupiah(approvedTotal)} label="Nilai Disetujui" />
      </Box>

      <FilterToolbar
        searchValue={q}
        onSearchChange={(v) => { setQ(v); setPage(0); }}
        searchPlaceholder="Cari no. quotation atau outlet…"
        shownCount={filtered.length}
        totalCount={quotes.length}
        unitLabel="quotation"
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
          label="Status Penawaran"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          sx={{ width: 185 }}
        >
          <MenuItem value="all">Semua Status</MenuItem>
          <MenuItem value="draft">Draft</MenuItem>
          <MenuItem value="pending_approval">Menunggu Approval</MenuItem>
          <MenuItem value="sent">Terkirim</MenuItem>
          <MenuItem value="approved">Disetujui</MenuItem>
          <MenuItem value="rejected">Ditolak</MenuItem>
          <MenuItem value="expired">Kadaluarsa</MenuItem>
          <MenuItem value="converted">Jadi Order</MenuItem>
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
                <TableCell>No. Quotation</TableCell>
                <TableCell>Tanggal</TableCell>
                <TableCell>Sales</TableCell>
                <TableCell>Outlet / Prospek</TableCell>
                <TableCell>Berlaku s.d</TableCell>
                <TableCell align="center">Diskon Maks</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Aksi</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginated.length ? (
                paginated.map((qt) => {
                  const md = maxDiscountOf(qt.items_list);
                  return (
                    <TableRow
                      key={qt.id}
                      hover
                      sx={{ cursor: 'pointer', transition: 'background-color 0.15s ease' }}
                      onClick={() => setDetailId(qt.id)}
                    >
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 700 }}>
                        {qt.nomor_penawaran}
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: 13 }}>{qt.tanggal}</TableCell>
                      <TableCell>{qt.sales_nama}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{qt.target_nama}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: 13 }}>{qt.berlaku_sampai}</TableCell>
                      <TableCell align="center">
                        {md > 0 ? (
                          <StatusChip kind="quote" status={md > 10 ? 'pending_approval' : 'draft'} label={`${md}%`} />
                        ) : (
                          <Typography variant="caption" color="text.secondary">—</Typography>
                        )}
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {formatRupiah(qt.total)}
                      </TableCell>
                      <TableCell>
                        <StatusChip kind="quote" status={qt.status} />
                      </TableCell>
                      <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                        <Tooltip title="Lihat Detail Quotation">
                          <IconButton size="small" onClick={() => setDetailId(qt.id)}>
                            <VisibilityRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={9}>
                    <EmptyState message="Tidak ada dokumen quotation yang sesuai dengan filter." />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
        <TablePagination
          component="div"
          count={filtered.length}
          page={curPage}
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

      <Alert severity="info" sx={{ mt: 2 }} icon={<LockRoundedIcon fontSize="small" />}>
        Harga quotation merupakan <b>snapshot harga terkunci</b> saat penawaran dibuat. Perubahan harga pada master data produk tidak akan mengubah nominal dokumen yang telah terbit.
      </Alert>

      <QuoteDetailDialog
        open={Boolean(detailId)}
        quoteId={detailId}
        onClose={() => {
          setDetailId(null);
          loadQuotes();
        }}
        canApproveDiscount={canApproveDiscount}
      />
    </Box>
  );
}