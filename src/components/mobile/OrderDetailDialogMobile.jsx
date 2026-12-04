import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import AutorenewRoundedIcon from '@mui/icons-material/AutorenewRounded';
import BlockRoundedIcon from '@mui/icons-material/BlockRounded';
import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DoneAllRoundedIcon from '@mui/icons-material/DoneAllRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import NoteRoundedIcon from '@mui/icons-material/NoteRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';

import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import ConfirmDialog from './ConfirmDialogMobile';
import StatusChip from './StatusChipMobile';
import { formatRupiah } from '../../utils/helpers';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { fetchReferenceList } from '../../hooks/useApiResource';

const STATUS_LABEL = {
  submitted: 'Diajukan',
  approved: 'Disetujui',
  processing: 'Diproses',
  shipped: 'Dikirim',
  completed: 'Selesai',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
};

const KV = ({ label, value }) => (
  <Box sx={{ py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
    <Typography
      variant="caption"
      sx={{
        fontWeight: 700,
        color: 'text.secondary',
        fontSize: '0.675rem',
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
        display: 'block',
        mb: 0.25,
      }}
    >
      {label}
    </Typography>
    <Typography
      variant="body2"
      component="div"
      sx={{
        fontWeight: 600,
        fontSize: '0.825rem',
        color: 'text.primary',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}
    >
      {value}
    </Typography>
  </Box>
);

export default function OrderDetailDialog({ open, orderId, onClose, canApprove = false, onChanged }) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [order, setOrder] = useState(null);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const isMobile = true;

  const loadOrder = useCallback(async () => {
    if (!orderId) {
      setOrder(null);
      return;
    }
    setLoading(true);
    try {
      const [ordRes, bankList] = await Promise.all([
        apiRequest(`/v1/pesanan/${orderId}`),
        fetchReferenceList('banks').catch(() => []),
      ]);
      setOrder(ordRes?.data ?? ordRes);
      setBanks(bankList);
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memuat detail order dari server.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [orderId, toast]);

  useEffect(() => {
    if (open && orderId) {
      loadOrder();
    }
  }, [open, orderId, loadOrder]);

  useEffect(() => {
    setRejectOpen(false);
    setReason('');
    setReasonErr('');
    setConfirmCancel(false);
  }, [orderId]);

  useEffect(() => {
    if (!open) {
      setRejectOpen(false);
      setConfirmCancel(false);
    }
  }, [open]);

  if (!open) return null;

  const items = Array.isArray(order?.items)
    ? order.items
    : Array.isArray(order?.details)
      ? order.details
      : [];

  const outletName = order?.outlet?.nama || order?.outlet_nama || '-';
  const salesName = order?.sales?.nama || order?.sales_nama || '-';
  const taxPct = Math.round((Number(order?.tax_rate) || 0.11) * 100);

  const payLabel = (o) => {
    if (!o) return '-';
    switch (o.metode_pembayaran) {
      case 'transfer': {
        const b = banks.find((x) => String(x.id) === String(o.bank_id));
        return b ? `Transfer — ${b.nama} (${b.no_rekening})` : 'Transfer Bank';
      }
      case 'termin':
        return `Termin ${o.termin_hari || 14} hari`;
      case 'cicilan':
        return 'Cicilan';
      case 'konsinyasi':
        return 'Konsinyasi';
      default:
        return 'Tunai (COD)';
    }
  };

  /* Aksi Supervisor melalui API V1 */
  const approveOrder = async () => {
    if (acting) return;
    setActing(true);
    try {
      const res = await apiRequest(`/v1/pesanan/${order.id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ approved_by: user?.nama }),
      });
      await loadOrder();
      if (onChanged) onChanged();
      toast(res?.message || 'Order disetujui.', 'success');
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menyetujui order.'), 'error');
    } finally {
      setActing(false);
    }
  };

  const submitReject = async () => {
    const v = reason.trim();
    if (!v) { setReasonErr('Alasan penolakan wajib diisi.'); return; }
    if (v.length < 10) { setReasonErr('Alasan penolakan minimal 10 karakter.'); return; }

    setActing(true);
    try {
      const res = await apiRequest(`/v1/pesanan/${order.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ alasan_tolak: v, decided_by: user?.nama }),
      });
      setRejectOpen(false);
      await loadOrder();
      if (onChanged) onChanged();
      toast(res?.message || 'Order ditolak.', 'warning');
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menolak order.'), 'error');
    } finally {
      setActing(false);
    }
  };

  const cancelOrder = async () => {
    if (!canApprove || !['submitted', 'approved'].includes(order?.status)) {
      setConfirmCancel(false);
      return;
    }
    setActing(true);
    try {
      const res = await apiRequest(`/v1/pesanan/${order.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ cancelled_by: user?.nama }),
      });
      setConfirmCancel(false);
      await loadOrder();
      if (onChanged) onChanged();
      toast(res?.message || 'Order dibatalkan.', 'warning');
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal membatalkan order.'), 'error');
    } finally {
      setActing(false);
    }
  };

  const advance = async (to) => {
    if (acting) return;
    setActing(true);
    try {
      const res = await apiRequest(`/v1/pesanan/${order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: to }),
      });
      await loadOrder();
      if (onChanged) onChanged();
      toast(res?.message || `Status ${order.nomor_pesanan || order.no_order} → ${STATUS_LABEL[to]}.`, 'success');
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memperbarui status order.'), 'error');
    } finally {
      setActing(false);
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            m: { xs: 0, sm: 2 },
            width: { xs: '100%', sm: 'auto' },
            maxWidth: { xs: '100%', sm: 'md' },
            borderRadius: { xs: 0, sm: 1 },
            borderTop: '1px solid',
            borderBottom: '1px solid',
            borderLeft: { xs: 'none', sm: '1px solid' },
            borderRight: { xs: 'none', sm: '1px solid' },
            borderColor: 'divider',
            boxShadow: { xs: 'none', sm: '0 12px 40px rgba(15,23,42,0.1)' },
          },
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, pr: isMobile ? 6 : 3, position: 'relative', pb: 1, px: { xs: 2, sm: 3 } }}>
          Detail Order
          {isMobile && (
            <IconButton
              onClick={onClose}
              size="small"
              aria-label="Tutup"
              sx={{ position: 'absolute', right: 12, top: 12, bgcolor: 'action.hover' }}
            >
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          )}
        </DialogTitle>

        <DialogContent dividers sx={{ overflowX: 'hidden', px: { xs: 1.5, sm: 3 }, py: { xs: 2, sm: 3 } }}>
          {loading || !order ? (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <CircularProgress size={28} />
            </Box>
          ) : (
            <>
              {order.status === 'submitted' && (
                <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 1 }}>
                  Menunggu persetujuan <b>Supervisor</b> — Admin &amp; Finance hanya dapat memantau data.
                </Alert>
              )}
              {order.status === 'rejected' && (
                <Alert severity="error" sx={{ mb: 2.5, borderRadius: 1 }}>
                  Order ditolak Supervisor — proses tidak dilanjutkan.
                </Alert>
              )}
              {order.status === 'cancelled' && (
                <Alert severity="error" icon={<BlockRoundedIcon fontSize="small" />} sx={{ mb: 2.5, borderRadius: 1 }}>
                  Order dibatalkan — stok barang telah dikembalikan ke gudang penyimpanan.
                </Alert>
              )}
              {order.status === 'completed' && (
                <Alert severity="success" icon={<CheckCircleRoundedIcon fontSize="small" />} sx={{ mb: 2.5, borderRadius: 1 }}>
                  Order selesai{order.is_paid ? ' dan pembayaran sudah lunas.' : ' — menunggu penyelesaian tagihan di modul Billing.'}
                </Alert>
              )}

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  columnGap: 3,
                  rowGap: 0.5,
                  mb: 3,
                }}
              >
                <KV label="No. Pesanan" value={order.nomor_pesanan || order.no_order} />
                <KV label="Status Pesanan" value={<StatusChip kind="order" status={order.status} />} />
                <KV label="Tanggal Order" value={order.tanggal} />
                <KV
                  label="Status Pembayaran"
                  value={
                    order.is_paid ? (
                      <Chip
                        size="small"
                        color="success"
                        icon={<PaymentsRoundedIcon />}
                        label={`Lunas — ${order.paid_method || 'Terverifikasi'}`}
                        sx={{ height: 22, fontWeight: 700, borderRadius: 1 }}
                      />
                    ) : (
                      <Chip size="small" variant="outlined" label="Belum Lunas (Modul Billing)" sx={{ height: 22, borderRadius: 1 }} />
                    )
                  }
                />
                <KV label="Sales Lapangan" value={salesName} />
                <KV label="Syarat Pembayaran" value={payLabel(order)} />
                <KV label="Outlet Tujuan" value={outletName} />
                {order.approved_by ? (
                  <KV label="Disetujui Oleh" value={`${order.approved_by} • ${order.approved_at || ''}`} />
                ) : order.alasan_tolak ? (
                  <KV label="Alasan Ditolak" value={order.alasan_tolak} />
                ) : (
                  <KV label="Alur Approval" value="Menunggu verifikasi supervisor" />
                )}
              </Box>

              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25, fontSize: '0.85rem' }}>
                Rincian Produk Dipesan ({items.length} item)
              </Typography>

              {isMobile ? (
                <Stack spacing={1} sx={{ mb: 2 }}>
                  {items.map((i, idx) => {
                    const disc = Number(i.diskon_persen ?? i.disc) || 0;
                    const pcsPerUnit = Number(i.pcs_per_unit) || 1;
                    const baseQty = Number(i.base_qty) || (Number(i.qty) || 0) * pcsPerUnit;
                    return (
                      <Box
                        key={i.produk_id || i.id || idx}
                        sx={{
                          p: 1.25,
                          borderRadius: 1,
                          border: '1px solid',
                          borderColor: 'divider',
                          bgcolor: 'background.paper',
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
                          <Typography fontWeight={750} fontSize={13.5} noWrap sx={{ flex: 1 }}>
                            {i.nama_produk || i.produk?.nama_produk || i.name}
                          </Typography>
                          <Typography
                            variant="body2"
                            fontWeight={800}
                            sx={{ fontVariantNumeric: 'tabular-nums', color: 'primary.main', flexShrink: 0 }}
                          >
                            {formatRupiah(i.subtotal ?? i.line)}
                          </Typography>
                        </Stack>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                            {i.qty} {i.satuan || i.unit} × {formatRupiah(i.harga_satuan ?? i.price)}
                            {pcsPerUnit > 1 ? ` (base_qty: ${baseQty} pcs)` : ''}
                          </Typography>
                          {disc > 0 && (
                            <Chip
                              size="small"
                              label={`Disc ${disc}%`}
                              color="warning"
                              sx={{ height: 20, fontSize: '0.675rem', fontWeight: 700, borderRadius: '4px' }}
                            />
                          )}
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
              ) : (
                <Table size="small" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, mb: 2.5 }}>
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'action.hover' }}>
                      <TableCell sx={{ fontWeight: 700 }}>Produk</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Qty</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Harga</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 700 }}>Disc</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Jumlah</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {items.map((i, idx) => {
                      const pcsPerUnit = Number(i.pcs_per_unit) || 1;
                      const baseQty = Number(i.base_qty) || (Number(i.qty) || 0) * pcsPerUnit;
                      return (
                        <TableRow key={i.produk_id || i.id || idx}>
                          <TableCell>
                            <Typography variant="body2" fontWeight={650}>{i.nama_produk || i.name}</Typography>
                            <Typography variant="caption" color="text.secondary">{i.sku}</Typography>
                          </TableCell>
                          <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                            {i.qty} {i.satuan || i.unit}
                            {pcsPerUnit > 1 && (
                              <Typography variant="caption" color="text.secondary" display="block">
                                Setara {baseQty} pcs
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatRupiah(i.harga_satuan ?? i.price)}
                          </TableCell>
                          <TableCell align="center">{i.diskon_persen ?? i.disc ?? 0}%</TableCell>
                          <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                            <b>{formatRupiah(i.subtotal ?? i.line)}</b>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: (order.diskon_total || order.discTotal || 0) > 0 ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)',
                  },
                  gap: 1.5,
                  p: 1.5,
                  borderRadius: 1,
                  bgcolor: 'action.hover',
                  border: '1px solid',
                  borderColor: 'divider',
                  mb: 2,
                }}
              >
                {(order.diskon_total || order.discTotal || 0) > 0 && (
                  <Box>
                    <Typography variant="caption" color="warning.dark" fontWeight={700} display="block">TOTAL DISKON</Typography>
                    <Typography variant="body2" fontWeight={700} color="warning.dark" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      -{formatRupiah(order.diskon_total ?? order.discTotal)}
                    </Typography>
                  </Box>
                )}
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} display="block">SUBTOTAL</Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(order.subtotal || 0)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} display="block">PPN {taxPct}%</Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(order.pajak ?? order.tax ?? 0)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="primary.main" fontWeight={800} display="block">TOTAL ORDER</Typography>
                  <Typography variant="subtitle1" fontWeight={850} color="primary.main" sx={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1.2 }}>{formatRupiah(order.total || 0)}</Typography>
                </Box>
              </Box>

              {order.catatan && (
                <Alert severity="info" sx={{ mt: 1.5, borderRadius: 1 }} icon={<NoteRoundedIcon fontSize="small" />}>
                  <b>Catatan Pesanan:</b> {order.catatan}
                </Alert>
              )}
              <Alert severity="info" sx={{ mt: 1.5, borderRadius: 1 }} icon={<LockRoundedIcon fontSize="small" />}>
                Harga bersifat <b>snapshot</b> saat dokumen dibuat — perubahan katalog di kemudian hari tidak mengubah nilai pesanan ini.
              </Alert>
            </>
          )}
        </DialogContent>

        {order && (
          <DialogActions
            sx={
              isMobile
                ? { flexDirection: 'column', alignItems: 'stretch', gap: 1, p: 2, px: { xs: 1.5, sm: 3 } }
                : { gap: 1, p: 2, px: { xs: 1.5, sm: 3 } }
            }
          >
            {!isMobile && <Button onClick={onClose}>Tutup</Button>}

            {canApprove && (order.status === 'submitted' || order.status === 'approved') && (
              <Button
                color="error"
                variant="outlined"
                disabled={acting}
                startIcon={<BlockRoundedIcon />}
                onClick={() => setConfirmCancel(true)}
              >
                Batalkan
              </Button>
            )}
            {canApprove && order.status === 'submitted' && (
              <>
                <Button
                  color="error"
                  disabled={acting}
                  startIcon={<CancelRoundedIcon />}
                  onClick={() => { setReason(''); setReasonErr(''); setRejectOpen(true); }}
                >
                  Tolak Order
                </Button>
                <Button
                  color="success"
                  variant="contained"
                  disabled={acting}
                  startIcon={<CheckCircleRoundedIcon />}
                  onClick={approveOrder}
                >
                  Setujui Order
                </Button>
              </>
            )}
            {canApprove && order.status === 'approved' && (
              <Button variant="contained" disabled={acting} startIcon={<AutorenewRoundedIcon />} onClick={() => advance('processing')}>
                Proses Order
              </Button>
            )}
            {canApprove && order.status === 'processing' && (
              <Button variant="contained" disabled={acting} startIcon={<LocalShippingRoundedIcon />} onClick={() => advance('shipped')}>
                Tandai Dikirim
              </Button>
            )}
            {canApprove && order.status === 'shipped' && (
              <Button variant="contained" color="success" disabled={acting} startIcon={<DoneAllRoundedIcon />} onClick={() => advance('completed')}>
                Tandai Selesai
              </Button>
            )}
          </DialogActions>
        )}
      </Dialog>

      <Dialog
        open={rejectOpen}
        onClose={() => !acting && setRejectOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 1 } }}
      >
        <DialogTitle sx={{ fontWeight: 800 }}>Tolak Order — {order?.nomor_pesanan || order?.no_order}</DialogTitle>
        <DialogContent dividers sx={{ overflowX: 'hidden' }}>
          <TextField
            label="Alasan penolakan (wajib)"
            multiline
            minRows={2}
            value={reason}
            onChange={(e) => { setReason(e.target.value); setReasonErr(''); }}
            error={Boolean(reasonErr)}
            helperText={reasonErr || 'Minimal 10 karakter alasan penolakan.'}
            inputProps={{ maxLength: 255 }}
            autoFocus
            fullWidth
          />
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button onClick={() => setRejectOpen(false)} disabled={acting}>Batal</Button>
          <Button variant="contained" color="error" disabled={acting} onClick={submitReject}>
            {acting ? 'Memproses…' : 'Tolak Order'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => !acting && setConfirmCancel(false)}
        onConfirm={cancelOrder}
        title="Batalkan Order"
        message={`Batalkan ${order?.nomor_pesanan || order?.no_order}? Pembatalan hanya diizinkan Supervisor saat status Submitted/Approved. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel={acting ? 'Membatalkan…' : 'Ya, Batalkan'}
        confirmColor="error"
      />
    </>
  );
}