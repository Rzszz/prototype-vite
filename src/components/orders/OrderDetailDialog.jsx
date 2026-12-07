import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import BlockRoundedIcon from '@mui/icons-material/BlockRounded';
import AutorenewRoundedIcon from '@mui/icons-material/AutorenewRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import DoneAllRoundedIcon from '@mui/icons-material/DoneAllRounded';
import StatusChip from '../ui/StatusChip';
import { useToast } from '../ui/ToastProvider';
import { formatRupiah } from '../../utils/helpers';
import { apiRequest } from '../../utils/api';

const KV = ({ label, value }) => (
  <Box sx={{ py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.675rem', textTransform: 'uppercase', display: 'block', mb: 0.25 }}>
      {label}
    </Typography>
    <Typography variant="body2" component="div" sx={{ fontWeight: 600, fontSize: '0.825rem', color: 'text.primary' }}>
      {value}
    </Typography>
  </Box>
);

export default function OrderDetailDialog({
  open,
  orderId,
  order: propOrder,
  onClose,
  canApprove = false,
}) {
  const { toast } = useToast();

  const [order, setOrder] = useState(propOrder || null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState('');

  const activeId = typeof orderId === 'object' && orderId !== null ? orderId.id : orderId;

  const fetchDetail = useCallback(async () => {
    if (!activeId) return;
    setLoading(true);
    try {
      const res = await apiRequest(`/v1/orders/${activeId}`);
      setOrder(res?.data || res);
    } catch (err) {
      toast(err?.message || 'Gagal memuat detail order.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeId, toast]);

  useEffect(() => {
    setRejectOpen(false);
    setCancelOpen(false);
    setReason('');
    setReasonErr('');
    if (open && activeId) {
      fetchDetail();
    } else if (propOrder) {
      setOrder(propOrder);
    }
  }, [open, activeId, propOrder, fetchDetail]);

  if (!open) return null;

  const statusRaw = String(order?.status_order || order?.status || 'pending').toLowerCase();
  const isSubmitted = ['pending', 'submitted', 'diajukan'].includes(statusRaw);
  const isApproved = ['approved', 'disetujui'].includes(statusRaw);
  const isProcessing = ['processing', 'diproses'].includes(statusRaw);
  const isShipped = ['shipped', 'dikirim'].includes(statusRaw);

  const items = Array.isArray(order?.details)
    ? order.details
    : Array.isArray(order?.items)
      ? order.items
      : [];

  const getDiscPct = (it) => {
    if (it.diskon_persen != null && Number(it.diskon_persen) > 0) {
      return Number(it.diskon_persen);
    }
    const qty = Number(it.kuantitas ?? it.qty ?? 0);
    const harga = Number(it.harga_satuan ?? 0);
    const bruto = qty * harga;
    const discNominal = Number(it.diskon ?? 0);
    if (bruto > 0 && discNominal > 0) {
      return Math.round((discNominal / bruto) * 10000) / 100;
    }
    return 0;
  };

  const updateOrderStatus = async (endpointOrPut, payload = {}, successMsg = 'Status order diperbarui.') => {
    if (!order?.id) return;
    setSubmitting(true);
    try {
      const res = await apiRequest(endpointOrPut.url, {
        method: endpointOrPut.method || 'POST',
        body: JSON.stringify(payload),
      });
      toast(res?.message || successMsg, 'success');
      await fetchDetail();
    } catch (err) {
      toast(err?.message || 'Gagal memperbarui status order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const approveOrder = () =>
    updateOrderStatus(
      { url: `/v1/orders/${order.id}/approve`, method: 'POST' },
      {},
      'Order disetujui — Invoice otomatis diterbitkan.'
    );

  const submitReject = async () => {
    const v = reason.trim();
    if (!v || v.length < 5) {
      setReasonErr('Alasan penolakan minimal 5 karakter.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest(`/v1/orders/${order.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ alasan_penolakan: v }),
      });
      toast(res?.message || 'Order ditolak.', 'warning');
      setRejectOpen(false);
      await fetchDetail();
    } catch (err) {
      toast(err?.message || 'Gagal menolak order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmCancelOrder = async () => {
    if (!order?.id) return;
    setSubmitting(true);
    try {
      const res = await apiRequest(`/v1/orders/${order.id}/cancel`, {
        method: 'POST',
      });
      toast(res?.message || 'Order dibatalkan.', 'warning');
      setCancelOpen(false);
      await fetchDetail();
    } catch (err) {
      toast(err?.message || 'Gagal membatalkan order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const advance = (to) =>
    updateOrderStatus(
      { url: `/v1/orders/${order.id}/status`, method: 'PATCH' },
      { status_order: to },
      `Status order berhasil diperbarui ke ${to}.`
    );

  const invPaid =
    order?.invoice?.status_pembayaran === 'paid' ||
    (Number(order?.invoice?.grand_total || 0) > 0 && Number(order?.invoice?.sisa_tagihan ?? 1) <= 0);

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 1.5 } }}>
        <DialogTitle sx={{ fontWeight: 800, borderBottom: '1px solid', borderColor: 'divider', px: { xs: 2, sm: 3 }, py: 2 }}>
          Detail Sales Order — {order?.nomor_order || order?.nomor_pesanan || `#${activeId}`}
        </DialogTitle>

        <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
          {loading ? (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <CircularProgress size={28} />
            </Box>
          ) : !order ? (
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
              Data order tidak ditemukan.
            </Typography>
          ) : (
            <>
              {isSubmitted && (
                <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 1.5 }}>
                  Menunggu persetujuan <strong>Supervisor</strong> sebelum barang diproses dan dikirimkan.
                </Alert>
              )}

              {statusRaw === 'rejected' && order.alasan_penolakan && (
                <Alert severity="error" sx={{ mb: 2.5, borderRadius: 1.5 }}>
                  <strong>Alasan Penolakan:</strong> {order.alasan_penolakan}
                </Alert>
              )}

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 3, rowGap: 0.5, mb: 3 }}>
                <KV label="Nomor Order" value={order.nomor_order || order.nomor_pesanan || '-'} />
                <KV label="Status Pesanan" value={<StatusChip kind="order" status={isSubmitted ? 'submitted' : statusRaw} />} />
                <KV label="Tanggal Transaksi" value={String(order.tanggal_order || order.tanggal || '-').slice(0, 10)} />
                <KV label="Sales Penanggung Jawab" value={order.sales?.nama || '-'} />
                <KV label="Outlet Tujuan" value={order.outlet?.nama_outlet || order.outlet?.nama || '-'} />
                <KV label="Syarat Pembayaran" value={String(order.metode_pembayaran || 'tunai').toUpperCase()} />
                <KV
                  label="Status Tagihan"
                  value={
                    !order.invoice
                      ? 'BELUM TERBIT INVOICE'
                      : invPaid
                        ? 'LUNAS'
                        : 'MENUNGGU PEMBAYARAN (BILLING)'
                  }
                />
                <KV label="Nomor Invoice" value={order.invoice?.nomor_invoice || 'Belum Terbit'} />
              </Box>

              <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
                Rincian Produk Dipesan ({items.length} item)
              </Typography>

              <Table size="small" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, mb: 2.5 }}>
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell sx={{ fontWeight: 700 }}>Produk</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Qty</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Harga</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 700 }}>Diskon</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Jumlah</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((it, idx) => (
                    <TableRow key={it.id || idx}>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 650 }}>
                          {it.produk?.nama_produk || it.nama_produk || '-'}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {it.produk?.kode_produk || it.sku || ''}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        {it.kuantitas ?? it.qty ?? 0} {it.satuan?.kode_satuan || it.satuan || 'pcs'}
                      </TableCell>
                      <TableCell align="right">{formatRupiah(it.harga_satuan ?? 0)}</TableCell>
                      <TableCell align="center">{getDiscPct(it)}%</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>{formatRupiah(it.subtotal ?? 0)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5, p: 2, borderRadius: 1, bgcolor: 'action.hover', border: '1px solid', borderColor: 'divider' }}>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, display: 'block' }}>SUBTOTAL (DPP)</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>{formatRupiah(order.total_dpp ?? order.subtotal ?? 0)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, display: 'block' }}>PPN</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>{formatRupiah(order.nominal_ppn ?? order.pajak ?? 0)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 800, display: 'block' }}>TOTAL PESANAN</Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 850, color: 'primary.main' }}>{formatRupiah(order.grand_total ?? order.total ?? 0)}</Typography>
                </Box>
              </Box>
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: 'divider', justifyContent: 'flex-end', gap: 1.5 }}>
          <Button variant="outlined" color="inherit" disabled={submitting} onClick={onClose} sx={{ borderRadius: 1 }}>
            Tutup
          </Button>
          {canApprove && (isSubmitted || isApproved) && (
            <Button color="error" variant="outlined" disabled={submitting} onClick={() => setCancelOpen(true)} startIcon={<BlockRoundedIcon />} sx={{ borderRadius: 1 }}>
              Batalkan Order
            </Button>
          )}
          {canApprove && isSubmitted && (
            <>
              <Button color="error" variant="outlined" disabled={submitting} onClick={() => setRejectOpen(true)} startIcon={<CancelRoundedIcon />} sx={{ borderRadius: 1 }}>
                Tolak Order
              </Button>
              <Button color="success" variant="contained" disabled={submitting} onClick={approveOrder} startIcon={<CheckCircleRoundedIcon />} sx={{ borderRadius: 1, fontWeight: 700 }}>
                {submitting ? 'Memproses…' : 'Setujui Order'}
              </Button>
            </>
          )}
          {canApprove && isApproved && (
            <Button variant="contained" color="primary" disabled={submitting} onClick={() => advance('processing')} startIcon={<AutorenewRoundedIcon />} sx={{ borderRadius: 1, fontWeight: 700 }}>
              Proses Order
            </Button>
          )}
          {canApprove && isProcessing && (
            <Button variant="contained" color="primary" disabled={submitting} onClick={() => advance('shipped')} startIcon={<LocalShippingRoundedIcon />} sx={{ borderRadius: 1, fontWeight: 700 }}>
              Tandai Dikirim
            </Button>
          )}
          {canApprove && isShipped && (
            <Button variant="contained" color="success" disabled={submitting} onClick={() => advance('completed')} startIcon={<DoneAllRoundedIcon />} sx={{ borderRadius: 1, fontWeight: 700 }}>
              Tandai Selesai
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <Dialog open={rejectOpen} onClose={() => !submitting && setRejectOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 1.5 } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>Tolak Sales Order</DialogTitle>
        <DialogContent dividers sx={{ p: 2.5 }}>
          <TextField
            label="Alasan Penolakan"
            value={reason}
            onChange={(e) => { setReason(e.target.value); setReasonErr(''); }}
            multiline
            rows={3}
            fullWidth
            error={Boolean(reasonErr)}
            helperText={reasonErr}
            autoFocus
          />
        </DialogContent>
        <DialogActions sx={{ p: 2, justifyContent: 'flex-end' }}>
          <Button disabled={submitting} onClick={() => setRejectOpen(false)}>Batal</Button>
          <Button variant="contained" color="error" disabled={submitting} onClick={submitReject}>
            {submitting ? 'Menolak…' : 'Tolak Order'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={cancelOpen} onClose={() => !submitting && setCancelOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 1.5 } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>Batalkan Sales Order?</DialogTitle>
        <DialogContent dividers sx={{ p: 2.5 }}>
          <Typography variant="body2">
            Yakin ingin membatalkan order <strong>{order?.nomor_order || order?.nomor_pesanan}</strong>? Stok barang akan dikembalikan ke gudang apabila order sudah disetujui.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, justifyContent: 'flex-end' }}>
          <Button disabled={submitting} onClick={() => setCancelOpen(false)}>Batal</Button>
          <Button variant="contained" color="error" disabled={submitting} onClick={confirmCancelOrder}>
            {submitting ? 'Membatalkan…' : 'Ya, Batalkan'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}