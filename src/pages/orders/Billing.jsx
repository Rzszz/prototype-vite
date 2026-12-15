import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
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

import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import PrintRoundedIcon from '@mui/icons-material/PrintRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import ShareRoundedIcon from '@mui/icons-material/ShareRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';

import StatCard from '../../components/ui/StatCard';
import StatusChip from '../../components/ui/StatusChip';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FilterToolbar from '../../components/ui/FilterToolbar';
import DetailGrid, { FormSection, ModalHeader } from '../../components/ui/DetailGrid';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { formatRupiah, todayISO } from '../../utils/helpers';
import { openInvoicePdf, shareInvoiceWhatsApp } from '../../utils/invoicePdf';
import { apiRequest, unwrapPaginated } from '../../utils/api';
import { fetchReferenceList } from '../../hooks/useApiResource';

export default function Billing() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isFinance = user?.role === 'finance';

  const [invoices, setInvoices] = useState([]);
  const [companyList, setCompanyList] = useState([]);
  const [bankList, setBankList] = useState([]);
  const [totalRows, setTotalRows] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [payId, setPayId] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [method, setMethod] = useState('Transfer Bank');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchReferenceList('perusahaan').catch(() => []),
      fetchReferenceList('bank').catch(() => []),
    ]).then(([comps, banks]) => {
      if (!active) return;
      setCompanyList(comps);
      setBankList(banks);
    });
    return () => {
      active = false;
    };
  }, []);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page + 1),
        per_page: String(rowsPerPage),
      });
      if (q.trim()) params.set('search', q.trim());
      if (statusFilter === 'lunas') params.set('status_pembayaran', 'paid');
      if (statusFilter === 'belum') params.set('status_pembayaran', 'unpaid');
      if (statusFilter === 'dibatalkan') params.set('status_dokumen', 'cancelled');
      if (dateFilter) params.set('tanggal', dateFilter);

      const res = await apiRequest(`/v1/invoices?${params.toString()}`);
      const { items, meta } = unwrapPaginated(res);
      setInvoices(items);
      setTotalRows(meta.total ?? items.length);
    } catch (e) {
      toast(e?.message || 'Gagal memuat daftar invoice.', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, q, statusFilter, dateFilter, toast]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const pdfContext = useMemo(
    () => ({
      perusahaan: companyList,
      bank: bankList,
    }),
    [companyList, bankList]
  );

  const isCancelled = (i) =>
    ['batal', 'dibatalkan', 'cancelled'].includes(String(i?.status_dokumen || '').toLowerCase());

  const totalOf = (i) => Number(i?.grand_total ?? i?.total_tagihan ?? i?.total ?? 0);
  const noOf = (i) => i?.nomor_invoice || i?.no_invoice || '-';
  const dateOf = (i) => String(i?.tanggal_terbit || i?.tanggal_invoice || i?.created_at || '').slice(0, 10) || '-';
  const dueOf = (i) => (i?.jatuh_tempo ? String(i.jatuh_tempo).slice(0, 10) : null);
  const orderNoOf = (i) => i?.order?.nomor_order || i?.order_id || '-';
  const outletName = (i) => i?.outlet?.nama_outlet || i?.outlet?.nama || '-';
  const salesName = (i) => i?.sales?.nama || '-';

  const paymentsOf = (i) => (Array.isArray(i?.pembayaran) ? i.pembayaran : []);

  const paidOf = (i) => {
    if (!i) return 0;
    const total = totalOf(i);
    if (i.is_lunas === true) return total;
    if (['lunas', 'paid'].includes(String(i?.status_pembayaran || '').toLowerCase())) {
      return total;
    }
    if (i.jumlah_terbayar != null) {
      return Math.min(total, Math.max(0, Number(i.jumlah_terbayar)));
    }
    if (i.sisa_tagihan != null) {
      return Math.min(total, Math.max(0, total - Number(i.sisa_tagihan)));
    }
    return paymentsOf(i).reduce((s, p) => s + Number(p.jumlah_bayar ?? p.nominal ?? 0), 0);
  };

  const isPaid = (i) => {
    if (!i || isCancelled(i)) return false;
    if (i.is_lunas === true) return true;
    if (['lunas', 'paid'].includes(String(i?.status_pembayaran || '').toLowerCase())) return true;
    const total = totalOf(i);
    if (total > 0) {
      if (i.sisa_tagihan != null && Number(i.sisa_tagihan) <= 0) return true;
      if (paidOf(i) >= total) return true;
    }
    return false;
  };

  const sisaOf = (i) => (isPaid(i) ? 0 : Math.max(0, totalOf(i) - paidOf(i)));

  const overdue = (i) => !isPaid(i) && !isCancelled(i) && Boolean(dueOf(i)) && dueOf(i) < todayISO();

  const unpaid = invoices.filter((i) => !isPaid(i) && !isCancelled(i));
  const paidList = invoices.filter((i) => isPaid(i));
  const overdueList = invoices.filter((i) => overdue(i));

  const payInvoice = invoices.find((i) => i.id === payId);
  const detailInvoice = invoices.find((i) => i.id === detailId);
  const sisaBayar = payInvoice ? sisaOf(payInvoice) : 0;

  useEffect(() => {
    if (payId && payInvoice) {
      const sisa = sisaOf(payInvoice);
      setAmount(String(sisa));
      setMethod('Transfer Bank');
      setNotes('');
      setErr('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payId]);

  const progressLabel = (i) => {
    const p = paidOf(i);
    if (isPaid(i)) return 'Lunas';
    if (p === 0) return 'Belum dibayar';
    return `${formatRupiah(p)} / ${formatRupiah(totalOf(i))}`;
  };

  const syaratLabel = (i) => {
    if (Array.isArray(i?.banks) && i.banks.length > 0) {
      return `Transfer — ${i.banks[0].nama_bank || i.banks[0].nama || 'Bank'}`;
    }
    return i?.metode_pembayaran || 'Transfer Bank / Tunai';
  };

  const submitPay = async () => {
    if (sisaBayar <= 0) {
      setErr('Invoice ini sudah lunas (sisa tagihan Rp 0).');
      return;
    }
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      setErr('Nominal diterima wajib diisi.');
      return;
    }
    if (amt > sisaBayar) {
      setErr(`Nominal pembayaran melebihi sisa tagihan (${formatRupiah(sisaBayar)}).`);
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest('/v1/pembayaran-invoice', {
        method: 'POST',
        body: JSON.stringify({
          invoice_id: payInvoice.id,
          nomor_pembayaran: `PAY-${Date.now().toString().slice(-6)}`,
          tanggal_bayar: todayISO(),
          jumlah_bayar: amt,
          metode_bayar: method,
          metode_pembayaran: method,
          catatan: notes.trim() || 'Pembayaran Tagihan',
          keterangan: notes.trim() || 'Pembayaran Tagihan',
        }),
      });

      await loadInvoices();
      toast(res?.message || `Pembayaran ${formatRupiah(amt)} untuk ${noOf(payInvoice)} berhasil dicatat.`, 'success');
      setPayId(null);
    } catch (e) {
      setErr(e?.message || 'Gagal mencatat pembayaran.');
      toast(e?.message || 'Gagal mencatat pembayaran.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const detailItems = Array.isArray(detailInvoice?.details)
    ? detailInvoice.details.map((it) => ({
        ...it,
        nama_produk: it.produk?.nama_produk || it.produk?.nama || '-',
        sku: it.produk?.kode_produk || it.produk?.sku || '-',
        qty: it.kuantitas ?? it.qty ?? 0,
      }))
    : [];

  const detailMetadata = detailInvoice
    ? [
        { label: 'Nomor Invoice', value: noOf(detailInvoice), mono: true },
        { label: 'Nomor Order Acuan', value: String(orderNoOf(detailInvoice)), mono: true },
        { label: 'Tanggal Terbit', value: dateOf(detailInvoice), mono: true },
        { label: 'Jatuh Tempo', value: dueOf(detailInvoice) || '-', mono: true },
        { label: 'Outlet Pelanggan', value: outletName(detailInvoice) },
        { label: 'Sales Pengampu', value: salesName(detailInvoice) },
        { label: 'Metode Pembayaran', value: syaratLabel(detailInvoice) },
        {
          label: 'Status Tagihan',
          customNode: (
            <StatusChip
              kind="paid"
              status={
                isPaid(detailInvoice)
                  ? 'yes'
                  : isCancelled(detailInvoice)
                    ? 'cancelled'
                    : paidOf(detailInvoice) > 0
                      ? 'partial'
                      : 'no'
              }
            />
          ),
        },
      ]
    : [];

  return (
    <Box>
      <PageHeader
        title="Billing / Penagihan"
        subtitle={`Invoice diterbitkan saat Supervisor menyetujui order. ${isFinance ? 'Anda memiliki akses mencatat pembayaran & verifikasi tagihan.' : 'Akses pemantauan (Lihat Saja).'}`}
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 1.5, mb: 2.5 }}>
        <StatCard icon={<ReceiptLongRoundedIcon />} value={totalRows} label="Total Invoice" />
        <StatCard
          icon={<ScheduleRoundedIcon />}
          value={formatRupiah(unpaid.reduce((s, i) => s + sisaOf(i), 0))}
          label="Sisa Tagihan (Halaman)"
          color="warning"
        />
        <StatCard icon={<WarningAmberRoundedIcon />} value={overdueList.length} label="Jatuh Tempo" color="error" />
        <StatCard
          icon={<PaymentsRoundedIcon />}
          value={formatRupiah(paidList.reduce((s, i) => s + paidOf(i), 0))}
          label="Dana Diterima"
          color="success"
        />
      </Box>

      <FilterToolbar
        searchValue={q}
        onSearchChange={(v) => { setQ(v); setPage(0); }}
        searchPlaceholder="Cari no. invoice atau outlet…"
        shownCount={invoices.length}
        totalCount={totalRows}
        unitLabel="invoice"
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
          label="Status Tagihan"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          sx={{ width: 165 }}
        >
          <MenuItem value="all">Semua Status</MenuItem>
          <MenuItem value="belum">Belum Lunas</MenuItem>
          <MenuItem value="lunas">Lunas</MenuItem>
          <MenuItem value="dibatalkan">Dibatalkan</MenuItem>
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
          <Table size="small" sx={{ minWidth: 1080 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>No. Invoice</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>Tanggal</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>Outlet</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>Sales</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>Total</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>Syarat</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>Progress Bayar</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>Status</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>Aksi</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoices.length ? (
                invoices.map((i) => (
                  <TableRow
                    key={i.id}
                    hover
                    onClick={() => setDetailId(i.id)}
                    sx={{ cursor: 'pointer', opacity: isCancelled(i) ? 0.6 : 1 }}
                  >
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Typography sx={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {noOf(i)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', display: 'block', whiteSpace: 'nowrap' }}>
                        {orderNoOf(i)}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 13, whiteSpace: 'nowrap' }}>
                      {dateOf(i)}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Box sx={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {outletName(i)}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Box sx={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {salesName(i)}
                      </Box>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 700 }}>
                      {formatRupiah(totalOf(i))}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Box sx={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5 }}>
                        {syaratLabel(i)}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Typography variant="caption" fontWeight={700} color={isPaid(i) ? 'success.main' : paidOf(i) > 0 ? 'info.main' : 'text.secondary'} sx={{ whiteSpace: 'nowrap' }}>
                        {progressLabel(i)}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ whiteSpace: 'nowrap' }}>
                        <StatusChip
                          kind="paid"
                          status={isPaid(i) ? 'yes' : isCancelled(i) ? 'cancelled' : paidOf(i) > 0 ? 'partial' : 'no'}
                        />
                        {overdue(i) && (
                          <StatusChip
                            kind="paid"
                            status="overdue"
                            label={`Jatuh Tempo ${dueOf(i)}`}
                            icon={<WarningAmberRoundedIcon sx={{ fontSize: 13, mr: 0.3 }} />}
                          />
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title="Detail">
                          <IconButton size="small" onClick={() => setDetailId(i.id)}>
                            <VisibilityRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {!isPaid(i) && !isCancelled(i) && isFinance && (
                          <Button
                            size="small"
                            variant="outlined"
                            color="success"
                            sx={{ borderRadius: 1, fontWeight: 650, fontSize: 12, textTransform: 'none', px: 1.25, py: 0.35, whiteSpace: 'nowrap' }}
                            onClick={() => setPayId(i.id)}
                          >
                            Bayar
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={9}>
                    <EmptyState message="Tidak ada dokumen invoice yang sesuai dengan filter." />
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

      {/* Modal Catat Pembayaran */}
      <Dialog open={Boolean(payId)} onClose={() => !saving && setPayId(null)} maxWidth="sm" fullWidth>
        <ModalHeader
          title={`Penerimaan Dana — ${noOf(payInvoice)}`}
          subtitle={`Outlet ${outletName(payInvoice)} • Tagihan ${formatRupiah(totalOf(payInvoice))}`}
          onClose={saving ? undefined : () => setPayId(null)}
        />
        <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1.25,
              p: 1.5,
              mb: 2.5,
            }}
          >
            <Box sx={{ pr: 1.5, borderRight: '1px solid', borderColor: 'divider' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>TOTAL TAGIHAN</Typography>
              <Typography variant="subtitle1" fontWeight={800}>{formatRupiah(totalOf(payInvoice))}</Typography>
            </Box>
            <Box sx={{ px: 1.5, borderRight: '1px solid', borderColor: 'divider' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>SUDAH DITERIMA</Typography>
              <Typography variant="subtitle1" fontWeight={800} color="success.main">{formatRupiah(paidOf(payInvoice))}</Typography>
            </Box>
            <Box sx={{ pl: 1.5 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>SISA TAGIHAN</Typography>
              <Typography variant="subtitle1" fontWeight={800} color="warning.main">{formatRupiah(sisaBayar)}</Typography>
            </Box>
          </Box>

          <Stack spacing={2}>
            <FormSection title="Formulir Penerimaan Pembayaran" />
            {err && <Alert severity="error">{err}</Alert>}
            <TextField select fullWidth label="Metode Pembayaran *" value={method} onChange={(e) => setMethod(e.target.value)}>
              <MenuItem value="Transfer Bank">Transfer Bank</MenuItem>
              <MenuItem value="Tunai">Tunai / Cash</MenuItem>
              <MenuItem value="Giro / Cek">Giro / Cek</MenuItem>
            </TextField>
            <TextField
              fullWidth
              type="number"
              label="Nominal Pembayaran Diterima (Rp) *"
              value={amount}
              onChange={(e) => { setAmount(e.target.value); setErr(''); }}
              helperText={`Sisa tagihan aktif: ${formatRupiah(sisaBayar)}`}
              inputProps={{ min: 1, max: sisaBayar }}
            />
            <TextField
              fullWidth
              label="Catatan / Referensi"
              placeholder="Contoh: Transfer BCA a.n. Toko Surya Kencana"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button variant="outlined" color="inherit" disabled={saving} onClick={() => setPayId(null)}>Tutup</Button>
          <Button variant="contained" disabled={saving || sisaBayar <= 0} onClick={submitPay}>
            {saving ? 'Menyimpan…' : 'Simpan Pembayaran'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modal Detail Invoice */}
      <Dialog open={Boolean(detailId)} onClose={() => setDetailId(null)} maxWidth="md" fullWidth>
        <ModalHeader
          title={`Detail Tagihan — ${noOf(detailInvoice)}`}
          subtitle={`Lembar invoice resmi transaksi order ${orderNoOf(detailInvoice)}`}
          onClose={() => setDetailId(null)}
        />
        <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
          {detailInvoice && (
            <Stack spacing={2.5}>
              <DetailGrid items={detailMetadata} columns={2} />

              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1 }}>Rincian Barang Tagihan</Typography>
                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.25 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Nama Barang</TableCell>
                        <TableCell align="right">Qty</TableCell>
                        <TableCell align="right">Harga</TableCell>
                        <TableCell align="right">Total</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {detailItems.map((it, idx) => (
                        <TableRow key={it.id || idx}>
                          <TableCell>
                            <Typography variant="body2" fontWeight={650}>{it.nama_produk}</Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{it.sku}</Typography>
                          </TableCell>
                          <TableCell align="right">{it.qty}</TableCell>
                          <TableCell align="right">{formatRupiah(it.harga_satuan)}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>
                            {formatRupiah(it.subtotal || it.harga_satuan * it.qty)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>

              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1 }}>Riwayat Pembayaran Diterima</Typography>
                {paymentsOf(detailInvoice).length ? (
                  <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.25 }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Waktu</TableCell>
                          <TableCell>Metode</TableCell>
                          <TableCell>Keterangan</TableCell>
                          <TableCell align="right">Nominal</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {paymentsOf(detailInvoice).map((p, idx) => (
                          <TableRow key={p.id || idx}>
                            <TableCell sx={{ fontFamily: 'monospace', fontSize: 12, whiteSpace: 'nowrap' }}>
                              {String(p.tanggal_bayar || p.created_at || '-').slice(0, 10)}
                            </TableCell>
                            <TableCell>{p.metode_bayar || p.metode_pembayaran || '-'}</TableCell>
                            <TableCell>{p.catatan || p.keterangan || '-'}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700, color: 'success.main', whiteSpace: 'nowrap' }}>
                              {formatRupiah(p.jumlah_bayar ?? p.nominal ?? 0)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                    Belum ada riwayat pembayaran tercatat untuk tagihan ini.
                  </Typography>
                )}
              </Box>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button variant="outlined" color="inherit" onClick={() => setDetailId(null)}>Tutup</Button>
          <Button
            variant="outlined"
            startIcon={<PrintRoundedIcon />}
            onClick={() => {
              const ok = openInvoicePdf(detailInvoice, pdfContext);
              if (!ok) toast('Izinkan popup browser untuk mencetak PDF.', 'warning');
            }}
          >
            Cetak PDF
          </Button>
          <Button
            variant="outlined"
            color="success"
            startIcon={<ShareRoundedIcon />}
            onClick={() => shareInvoiceWhatsApp(detailInvoice, pdfContext)}
          >
            Kirim WhatsApp
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}