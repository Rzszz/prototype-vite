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
import EventBusyRoundedIcon from '@mui/icons-material/EventBusyRounded';
import StatusChip from '../ui/StatusChip';
import { useToast } from '../ui/ToastProvider';
import { QUOTE_DISCOUNT_LIMIT, formatRupiah, todayISO } from '../../utils/helpers';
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

export default function QuoteDetailDialog({
  open,
  quoteId,
  quote: propQuote,
  onClose,
  onChanged,
  canApproveDiscount = false,
}) {
  const { toast } = useToast();

  const [quote, setQuote] = useState(propQuote || null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState('');

  const activeId = typeof quoteId === 'object' && quoteId !== null ? quoteId.id : quoteId;

  const fetchDetail = useCallback(async () => {
    if (!activeId) return;
    setLoading(true);
    try {
      const res = await apiRequest(`/v1/quotations/${activeId}`);
      setQuote(res?.data || res);
    } catch (err) {
      toast(err?.message || 'Gagal memuat detail quotation.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeId, toast]);

  useEffect(() => {
    setRejectOpen(false);
    setReason('');
    setReasonErr('');
    if (open && activeId) {
      fetchDetail();
    } else if (propQuote) {
      setQuote(propQuote);
    }
  }, [open, activeId, propQuote, fetchDetail]);

  if (!open) return null;

  const items = Array.isArray(quote?.details)
    ? quote.details
    : Array.isArray(quote?.items)
      ? quote.items
      : [];

  const getDiscPct = (it) => {
    if (it.diskon_persen != null && Number(it.diskon_persen) > 0) {
      return Number(it.diskon_persen);
    }
    if (it.disc != null && Number(it.disc) > 0) {
      return Number(it.disc);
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

  const statusRaw = String(quote?.status || quote?.status_quotation || 'draft').toLowerCase();
  const validUntil = String(quote?.masa_berlaku || quote?.berlaku_sampai || quote?.valid_until || '').slice(0, 10);
  const isExpired = Boolean(validUntil) && validUntil < todayISO();
  const maxDisc = items.reduce((m, i) => Math.max(m, getDiscPct(i)), 0);
  const overLimit = maxDisc > QUOTE_DISCOUNT_LIMIT;

  const itemsSubtotal = items.reduce((sum, it) => {
    const qty = Number(it.kuantitas ?? it.qty ?? 0);
    const harga = Number(it.harga_satuan ?? 0);
    const diskon = Number(it.diskon ?? 0);
    const rowSub = it.subtotal != null ? Number(it.subtotal) : Math.max(0, qty * harga - diskon);
    return sum + rowSub;
  }, 0);

  const dppValue = Number(quote?.total_dpp ?? quote?.subtotal ?? itemsSubtotal);
  const ppnValue = Number(quote?.nominal_ppn ?? quote?.pajak ?? 0);
  const grandTotalValue = Number(quote?.grand_total ?? quote?.total ?? (dppValue + ppnValue));

  const targetName =
    quote?.outlet?.nama_outlet ||
    quote?.outlet?.nama ||
    quote?.prospek?.nama_prospek ||
    quote?.prospek?.nama ||
    quote?.customer_name ||
    '-';

  const spvApprove = async () => {
    if (!quote?.id) return;
    setSubmitting(true);
    try {
      const res = await apiRequest(`/v1/quotations/${quote.id}/approval`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'approved' }),
      });
      toast(res?.message || 'Quotation disetujui oleh Supervisor.', 'success');
      await fetchDetail();
      onChanged?.();
    } catch (err) {
      toast(err?.message || 'Gagal menyetujui quotation.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const submitSpvReject = async () => {
    const v = reason.trim();
    if (!v || v.length < 5) {
      setReasonErr('Catatan penolakan minimal 5 karakter.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest(`/v1/quotations/${quote.id}/approval`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'rejected', catatan_penolakan: v }),
      });
      toast(res?.message || 'Quotation ditolak.', 'warning');
      setRejectOpen(false);
      await fetchDetail();
      onChanged?.();
    } catch (err) {
      toast(err?.message || 'Gagal menolak quotation.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 1.5 } }}>
        <DialogTitle sx={{ fontWeight: 800, borderBottom: '1px solid', borderColor: 'divider', px: { xs: 2, sm: 3 }, py: 2 }}>
          Detail Quotation — {quote?.nomor_quotation || quote?.nomor_penawaran || `#${activeId}`}
        </DialogTitle>

        <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
          {loading ? (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <CircularProgress size={28} />
            </Box>
          ) : !quote ? (
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
              Data quotation tidak ditemukan.
            </Typography>
          ) : (
            <>
              {isExpired && statusRaw !== 'converted' && (
                <Alert severity="error" icon={<EventBusyRoundedIcon fontSize="small" />} sx={{ mb: 2.5, borderRadius: 1.5 }}>
                  Masa berlaku penawaran telah berakhir pada <strong>{validUntil}</strong>.
                </Alert>
              )}

              {statusRaw === 'pending_approval' && (
                <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 1.5 }}>
                  Menunggu persetujuan <strong>Supervisor</strong> sebelum diajukan ke pelanggan.
                  {overLimit ? ` Diskon ${maxDisc}% melebihi batas wewenang ${QUOTE_DISCOUNT_LIMIT}%.` : ''}
                </Alert>
              )}

              {statusRaw === 'rejected' && quote.catatan_penolakan && (
                <Alert severity="error" sx={{ mb: 2.5, borderRadius: 1.5 }}>
                  <strong>Alasan Penolakan:</strong> {quote.catatan_penolakan}
                </Alert>
              )}

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 3, rowGap: 0.5, mb: 3 }}>
                <KV label="Nomor Dokumen" value={quote.nomor_quotation || quote.nomor_penawaran || '-'} />
                <KV label="Status Dokumen" value={<StatusChip kind="quote" status={statusRaw} />} />
                <KV label="Tanggal Diterbitkan" value={String(quote.tanggal_quotation || quote.tanggal || '-').slice(0, 10)} />
                <KV label="Berlaku Sampai" value={validUntil || '-'} />
                <KV label="Sales Penanggung Jawab" value={quote.sales?.nama || '-'} />
                <KV label="Outlet / Prospek Pelanggan" value={targetName} />
                <KV label="Metode Pembayaran" value={String(quote.metode_pembayaran || 'tunai').toUpperCase()} />
                <KV label="Catatan Diskon" value={overLimit ? `Diskon Tertinggi: ${maxDisc}% (Perlu Izin)` : `Diskon Normal: ${maxDisc}%`} />
              </Box>

              <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
                Rincian Item Penawaran ({items.length} produk)
              </Typography>

              <Table size="small" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, mb: 2.5 }}>
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell sx={{ fontWeight: 700 }}>Produk</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Qty</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Harga Satuan</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 700 }}>Diskon</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Subtotal</TableCell>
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
                      <TableCell align="right">{it.kuantitas ?? it.qty ?? 0} {it.satuan?.kode_satuan || it.satuan || 'pcs'}</TableCell>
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
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>{formatRupiah(dppValue)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, display: 'block' }}>PPN</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>{formatRupiah(ppnValue)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 800, display: 'block' }}>TOTAL PENAWARAN</Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 850, color: 'primary.main' }}>{formatRupiah(grandTotalValue)}</Typography>
                </Box>
              </Box>
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: 'divider', justifyContent: 'flex-end', gap: 1.5 }}>
          <Button variant="outlined" color="inherit" disabled={submitting} onClick={onClose} sx={{ borderRadius: 1 }}>
            Tutup
          </Button>
          {canApproveDiscount && statusRaw === 'pending_approval' && (
            <>
              <Button color="error" variant="outlined" disabled={submitting} onClick={() => setRejectOpen(true)} startIcon={<CancelRoundedIcon />} sx={{ borderRadius: 1 }}>
                Tolak Diskon
              </Button>
              <Button color="success" variant="contained" disabled={submitting} onClick={spvApprove} startIcon={<CheckCircleRoundedIcon />} sx={{ borderRadius: 1, fontWeight: 700 }}>
                {submitting ? 'Memproses…' : 'Setujui Diskon'}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>

      <Dialog open={rejectOpen} onClose={() => !submitting && setRejectOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 1.5 } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>Tolak Penawaran / Diskon</DialogTitle>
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
          <Button variant="contained" color="error" disabled={submitting} onClick={submitSpvReject}>
            {submitting ? 'Menolak…' : 'Tolak'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}