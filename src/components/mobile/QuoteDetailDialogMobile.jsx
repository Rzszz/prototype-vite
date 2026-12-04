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
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import NoteRoundedIcon from '@mui/icons-material/NoteRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';

import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import StatusChip from './StatusChipMobile';
import { formatRupiah, todayISO } from '../../utils/helpers';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { fetchReferenceList } from '../../hooks/useApiResource';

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

export default function QuoteDetailDialog({
  open,
  quoteId,
  onClose,
  onChanged,
  salesActions = false,
  canApprove = false,
}) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [quote, setQuote] = useState(null);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState('');
  const isMobile = true;

  const loadQuote = useCallback(async () => {
    if (!quoteId) {
      setQuote(null);
      return;
    }
    setLoading(true);
    try {
      const [qRes, bankList] = await Promise.all([
        apiRequest(`/v1/penawaran/${quoteId}`),
        fetchReferenceList('banks').catch(() => []),
      ]);
      setQuote(qRes?.data ?? qRes);
      setBanks(bankList);
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memuat detail quotation dari server.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [quoteId, toast]);

  useEffect(() => {
    if (open && quoteId) {
      loadQuote();
    }
  }, [open, quoteId, loadQuote]);

  useEffect(() => {
    setRejectOpen(false);
    setReason('');
    setReasonErr('');
  }, [quoteId]);

  if (!open) return null;

  const validUntil = quote?.berlaku_sampai || quote?.berlaku_hingga;
  const effStatus = quote
    ? (['sent', 'approved'].includes(quote.status) && validUntil && validUntil < todayISO()
        ? 'expired'
        : quote.status)
    : 'draft';

  const items = Array.isArray(quote?.items)
    ? quote.items
    : Array.isArray(quote?.details)
      ? quote.details
      : [];

  const isProspect = quote?.target_type === 'prospect' || Boolean(quote?.prospek_id);
  const targetName =
    quote?.customer_name ||
    quote?.outlet?.nama ||
    quote?.prospek?.nama ||
    quote?.outlet_nama ||
    '-';
  const salesName = quote?.sales?.nama || quote?.sales_nama || '-';
  const taxPct = Math.round((Number(quote?.tax_rate) || 0.11) * 100);

  const payLabel = (q) => {
    if (!q) return '-';
    switch (q.metode_pembayaran) {
      case 'transfer': {
        const b = banks.find((x) => String(x.id) === String(q.bank_id));
        return b ? `Transfer — ${b.nama} (${b.no_rekening})` : 'Transfer Bank';
      }
      case 'termin':
        return `Termin ${q.termin_hari || 14} hari`;
      case 'cicilan':
        return 'Cicilan';
      case 'konsinyasi':
        return 'Konsinyasi';
      default:
        return 'Tunai (COD)';
    }
  };

  const handleSend = async () => {
    if (acting || !quote) return;
    setActing(true);
    try {
      const res = await apiRequest(`/v1/penawaran/${quote.id}/send`, { method: 'POST' });
      await loadQuote();
      if (onChanged) onChanged();
      toast(res?.message || 'Quotation berhasil dikirim ke pelanggan.', 'success');
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal mengirim quotation.'), 'error');
    } finally {
      setActing(false);
    }
  };

  const handleApprove = async () => {
    if (acting || !quote) return;
    setActing(true);
    try {
      const res = await apiRequest(`/v1/penawaran/${quote.id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ approved_by: user?.nama }),
      });
      await loadQuote();
      if (onChanged) onChanged();
      toast(res?.message || 'Quotation berhasil disetujui.', 'success');
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menyetujui quotation.'), 'error');
    } finally {
      setActing(false);
    }
  };

  const submitReject = async () => {
    const v = reason.trim();
    if (!v) { setReasonErr('Alasan penolakan wajib diisi.'); return; }
    if (v.length < 5) { setReasonErr('Alasan minimal 5 karakter.'); return; }

    setActing(true);
    try {
      const res = await apiRequest(`/v1/penawaran/${quote.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ alasan_tolak: v, decided_by: user?.nama }),
      });
      setRejectOpen(false);
      await loadQuote();
      if (onChanged) onChanged();
      toast(res?.message || 'Quotation ditolak.', 'warning');
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menolak quotation.'), 'error');
    } finally {
      setActing(false);
    }
  };

  const handleConvertOrder = async () => {
    if (acting || !quote) return;
    setActing(true);
    try {
      const res = await apiRequest(`/v1/penawaran/${quote.id}/convert-order`, { method: 'POST' });
      await loadQuote();
      if (onChanged) onChanged();
      toast(res?.message || 'Quotation berhasil dikonversi menjadi pesanan.', 'success');
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal mengonversi quotation ke pesanan.'), 'error');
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
          Detail Quotation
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
          {loading || !quote ? (
            <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress size={28} /></Box>
          ) : (
            <>
              {effStatus === 'pending_approval' && (
                <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }}>
                  Diskon melebihi batas wewenang sales — menunggu <b>persetujuan Supervisor</b> sebelum dapat dikirim ke pelanggan.
                </Alert>
              )}
              {effStatus === 'expired' && (
                <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }}>
                  Masa berlaku quotation ini telah berakhir pada <b>{validUntil}</b>.
                </Alert>
              )}
              {(effStatus === 'approved' || effStatus === 'accepted') && (
                <Alert severity="success" icon={<CheckCircleRoundedIcon fontSize="small" />} sx={{ mb: 2, borderRadius: 1 }}>
                  Penawaran telah disetujui
                  {quote.pesanan_id ? ' dan sudah dikonversi menjadi pesanan.' : ' — siap dikirim atau dikonversi langsung menjadi Order.'}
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
                <KV label="No. Quotation" value={quote.nomor_penawaran || quote.nomor_quotation || '-'} />
                <KV label="Status Penawaran" value={<StatusChip kind="quote" status={effStatus} />} />
                <KV label="Tanggal Dibuat" value={quote.tanggal || '-'} />
                <KV label="Berlaku Sampai" value={validUntil || '-'} />
                <KV label="Sales Lapangan" value={salesName} />
                <KV label="Metode Pembayaran" value={payLabel(quote)} />
                <KV
                  label={isProspect ? 'Calon Mitra (Prospek)' : 'Outlet Tujuan'}
                  value={targetName}
                />
                {quote.kode_verifikasi && <KV label="Kode Verifikasi" value={quote.kode_verifikasi} />}
                {quote.alasan_tolak && <KV label="Alasan Ditolak" value={quote.alasan_tolak} />}
              </Box>

              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25, fontSize: '0.85rem' }}>
                Rincian Produk Penawaran ({items.length} item)
              </Typography>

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
                          {i.nama_produk || i.produk?.nama || i.name}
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
                          {pcsPerUnit > 1 ? ` (${baseQty} pcs)` : ''}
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

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1fr',
                  gap: 1.25,
                  p: 1.5,
                  borderRadius: 1,
                  bgcolor: 'action.hover',
                  border: '1px solid',
                  borderColor: 'divider',
                  mb: 2,
                }}
              >
                {(quote.diskon_total || quote.discTotal || 0) > 0 && (
                  <>
                    <Box>
                      <Typography variant="caption" color="text.secondary" fontWeight={700} display="block">SUBTOTAL KOTOR</Typography>
                      <Typography variant="body2" fontWeight={700}>{formatRupiah(quote.subtotal || 0)}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="warning.dark" fontWeight={700} display="block">TOTAL DISKON</Typography>
                      <Typography variant="body2" fontWeight={700} color="warning.dark">
                        -{formatRupiah(quote.diskon_total ?? quote.discTotal)}
                      </Typography>
                    </Box>
                  </>
                )}
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} display="block">SUBTOTAL BERSIH</Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {formatRupiah(quote.total_setelah_diskon ?? quote.subtotal ?? 0)}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} display="block">PPN {taxPct}%</Typography>
                  <Typography variant="body2" fontWeight={700}>{formatRupiah(quote.pajak ?? quote.tax ?? 0)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="primary.main" fontWeight={800} display="block">TOTAL PENAWARAN</Typography>
                  <Typography variant="subtitle1" fontWeight={850} color="primary.main" sx={{ lineHeight: 1.2 }}>
                    {formatRupiah(quote.total || 0)}
                  </Typography>
                </Box>
              </Box>

              {quote.catatan && (
                <Alert severity="info" sx={{ mt: 1.5, borderRadius: 1 }} icon={<NoteRoundedIcon fontSize="small" />}>
                  <b>Catatan:</b> {quote.catatan}
                </Alert>
              )}
              {quote.syarat_ketentuan && (
                <Alert severity="info" sx={{ mt: 1, borderRadius: 1 }} icon={<NoteRoundedIcon fontSize="small" />}>
                  <b>Syarat &amp; Ketentuan:</b> {quote.syarat_ketentuan}
                </Alert>
              )}
              <Alert severity="info" sx={{ mt: 1.5, borderRadius: 1 }} icon={<LockRoundedIcon fontSize="small" />}>
                Harga penawaran bersifat <b>snapshot</b> selama masa berlaku dokumen.
              </Alert>
            </>
          )}
        </DialogContent>

        {quote && (
          <DialogActions sx={{ flexDirection: 'column', alignItems: 'stretch', gap: 1, p: 2, px: { xs: 1.5, sm: 3 } }}>
            {canApprove && effStatus === 'pending_approval' && (
              <>
                <Button
                  variant="contained"
                  color="success"
                  disabled={acting}
                  startIcon={<CheckCircleRoundedIcon />}
                  onClick={handleApprove}
                >
                  {acting ? 'Memproses…' : 'Setujui Diskon Quotation'}
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  disabled={acting}
                  startIcon={<CancelRoundedIcon />}
                  onClick={() => { setReason(''); setReasonErr(''); setRejectOpen(true); }}
                >
                  Tolak Quotation
                </Button>
              </>
            )}

            {(salesActions || !canApprove) && effStatus === 'draft' && (
              <Button
                variant="contained"
                disabled={acting}
                startIcon={<SendRoundedIcon />}
                onClick={handleSend}
              >
                {acting ? 'Mengirim…' : 'Kirim Penawaran ke Pelanggan'}
              </Button>
            )}

            {(salesActions || !canApprove) && effStatus === 'sent' && !isProspect && (
              <>
                <Button
                  variant="contained"
                  color="success"
                  disabled={acting}
                  startIcon={<CheckCircleRoundedIcon />}
                  onClick={handleApprove}
                >
                  Tandai Disetujui Outlet
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  disabled={acting}
                  startIcon={<CancelRoundedIcon />}
                  onClick={() => { setReason(''); setReasonErr(''); setRejectOpen(true); }}
                >
                  Tandai Ditolak Outlet
                </Button>
              </>
            )}

            {['approved', 'accepted'].includes(effStatus) && !isProspect && !quote.pesanan_id && (
              <Button
                variant="contained"
                color="primary"
                disabled={acting}
                startIcon={<ReceiptLongRoundedIcon />}
                onClick={handleConvertOrder}
              >
                {acting ? 'Mengonversi…' : 'Konversi Jadi Pesanan (Order)'}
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
        <DialogTitle sx={{ fontWeight: 800 }}>
          Penolakan Quotation — {quote?.nomor_penawaran || quote?.nomor_quotation}
        </DialogTitle>
        <DialogContent dividers sx={{ overflowX: 'hidden' }}>
          <TextField
            label="Alasan penolakan (wajib)"
            multiline
            minRows={2}
            value={reason}
            onChange={(e) => { setReason(e.target.value); setReasonErr(''); }}
            error={Boolean(reasonErr)}
            helperText={reasonErr || 'Minimal 5 karakter alasan penolakan.'}
            inputProps={{ maxLength: 255 }}
            autoFocus
            fullWidth
          />
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button onClick={() => setRejectOpen(false)} disabled={acting}>Batal</Button>
          <Button variant="contained" color="error" disabled={acting} onClick={submitReject}>
            {acting ? 'Menyimpan…' : 'Simpan Penolakan'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}