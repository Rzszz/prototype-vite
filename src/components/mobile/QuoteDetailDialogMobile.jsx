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

import { useToast } from '../../components/ui/ToastProvider';
import StatusChip from './StatusChipMobile';
import { formatRupiah, todayISO, TAX_RATE } from '../../utils/helpers';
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
        wordBreak: 'break-word',
      }}
    >
      {value}
    </Typography>
  </Box>
);

function parseItemRow(i) {
  const qty = Number(i?.kuantitas ?? i?.qty ?? i?.jumlah ?? 0);
  const price = Number(i?.harga_satuan ?? i?.harga_unit ?? i?.harga ?? i?.price ?? 0);
  const gross = Number(i?.subtotal_kotor) || qty * price;
  const rawSubtotal = Number(i?.subtotal ?? i?.line ?? 0);

  let discPct = Number(i?.diskon_persen ?? i?.persentase_diskon ?? i?.disc ?? 0);
  let discNominal = Number(i?.diskon_nominal ?? i?.nilai_diskon ?? i?.diskon ?? i?.discAmount ?? 0);
  let net = rawSubtotal;

  if (gross > 0 && rawSubtotal > 0 && rawSubtotal < gross) {
    discNominal = gross - rawSubtotal;
    if (discPct === 0) {
      discPct = Math.round((discNominal / gross) * 1000) / 10;
    }
  } else if (discPct > 0 && gross > 0) {
    discNominal = Math.round(gross * (discPct / 100));
    net = Math.max(0, gross - discNominal);
  } else if (discNominal > 0 && gross > 0) {
    discPct = Math.round((discNominal / gross) * 1000) / 10;
    net = Math.max(0, gross - discNominal);
  } else if (net === 0 && gross > 0) {
    net = gross;
  }

  return { qty, price, gross, discPct, discNominal, net };
}

export default function QuoteDetailDialog({
  open,
  quoteId,
  onClose,
  onChanged,
  salesActions = false,
  canApprove = false,
}) {
  const { toast } = useToast();

  const [quote, setQuote] = useState(null);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState('');

  const loadQuote = useCallback(async () => {
    if (!quoteId) {
      setQuote(null);
      return;
    }
    setLoading(true);
    try {
      const [qRes, bankList] = await Promise.all([
        apiRequest(`/v1/quotations/${quoteId}`),
        fetchReferenceList('bank').catch(() => []),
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

  const validUntil = String(quote?.masa_berlaku || quote?.berlaku_sampai || quote?.berlaku_hingga || '').slice(0, 10);
  const quoteStatus = String(quote?.status || quote?.status_quotation || 'draft').toLowerCase();
  const effStatus = quote
    ? (['sent', 'approved'].includes(quoteStatus) && validUntil && validUntil < todayISO()
        ? 'expired'
        : quoteStatus)
    : 'draft';

  const rawItems = Array.isArray(quote?.details) && quote.details.length
    ? quote.details
    : Array.isArray(quote?.items)
      ? quote.items
      : [];

  const parsedItems = rawItems.map((i) => ({ raw: i, ...parseItemRow(i) }));
  const maxDisc = parsedItems.reduce((m, x) => Math.max(m, x.discPct), 0);

  const isProspect = quote?.target_type === 'prospect' || Boolean(quote?.prospek_id);
  const targetName =
    quote?.customer_name ||
    quote?.outlet?.nama_outlet ||
    quote?.outlet?.nama ||
    quote?.prospek?.nama_prospek ||
    quote?.prospek?.nama ||
    '-';
  const salesName = quote?.sales?.nama || quote?.sales_nama || '-';
  const taxRate = Number(quote?.tax_rate) || TAX_RATE;
  const taxPct = Math.round(taxRate * 100);

  const payLabel = (q) => {
    if (!q) return '-';
    switch (q.metode_pembayaran) {
      case 'transfer': {
        const b = banks.find((x) => String(x.id) === String(q.bank_id)) || q.bank;
        if (!b) return 'Transfer Bank';
        const namaBank = b.nama_bank || b.nama || 'Bank';
        const noRek = b.nomor_rekening || b.no_rekening || '-';
        const atasNama = b.atas_nama || b.atasNama || '';
        return `Transfer — ${namaBank} (${noRek}${atasNama ? ` a.n. ${atasNama}` : ''})`;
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

  const itemsGross = parsedItems.reduce((s, x) => s + x.gross, 0);
  const itemsDisc = parsedItems.reduce((s, x) => s + x.discNominal, 0);

  const subtotalKotor = itemsGross > 0 ? itemsGross : Number(quote?.subtotal ?? quote?.total_dpp ?? 0);
  const diskonTotal = itemsGross > 0 ? itemsDisc : Number(quote?.diskon_total ?? quote?.total_diskon ?? quote?.discTotal ?? 0);
  const subtotalBersih = Math.max(0, subtotalKotor - diskonTotal);
  const nominalPpn = itemsGross > 0
    ? Math.round(subtotalBersih * taxRate)
    : Number(quote?.pajak ?? quote?.nominal_ppn ?? quote?.tax ?? Math.round(subtotalBersih * taxRate));
  const grandTotal = itemsGross > 0
    ? subtotalBersih + nominalPpn
    : Number(quote?.grand_total ?? quote?.total ?? (subtotalBersih + nominalPpn));

  const changeStatus = async (
    nextStatus,
    { extra = {}, okMsg, failMsg, toastType = 'success', after, endpoint } = {}
  ) => {
    if (acting || !quote) return;
    setActing(true);
    try {
      const targetUrl = endpoint || `/v1/quotations/${quote.id}/status`;
      const res = await apiRequest(targetUrl, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, ...extra }),
      });
      if (after) after();
      await loadQuote();
      if (onChanged) onChanged();
      toast(res?.message || okMsg, toastType);
    } catch (err) {
      toast(getServerErrorMessage(err, failMsg), 'error');
    } finally {
      setActing(false);
    }
  };

  const handleSubmitToSupervisor = () =>
    changeStatus('pending_approval', {
      okMsg: 'Quotation berhasil diajukan ke Supervisor.',
      failMsg: 'Gagal mengajukan quotation ke Supervisor.',
    });

  const handleSend = () =>
    changeStatus('sent', {
      okMsg: 'Quotation berhasil dikirim ke pelanggan.',
      failMsg: 'Gagal mengirim quotation.',
    });

  const handleSpvApprove = () =>
    changeStatus('approved', {
      endpoint: `/v1/quotations/${quote.id}/approval`,
      okMsg: 'Quotation berhasil disetujui oleh Supervisor.',
      failMsg: 'Gagal menyetujui quotation.',
    });

  const handleOutletAccepted = () =>
    changeStatus('accepted', {
      okMsg: 'Quotation ditandai disetujui oleh outlet.',
      failMsg: 'Gagal menandai quotation disetujui outlet.',
    });

  const submitReject = () => {
    const v = reason.trim();
    if (!v) {
      setReasonErr('Alasan penolakan wajib diisi.');
      return undefined;
    }
    if (v.length < 5) {
      setReasonErr('Alasan minimal 5 karakter.');
      return undefined;
    }
    return changeStatus('rejected', {
      endpoint: canApprove && effStatus === 'pending_approval' ? `/v1/quotations/${quote.id}/approval` : undefined,
      extra: { catatan_penolakan: v },
      okMsg: 'Quotation ditolak.',
      failMsg: 'Gagal menolak quotation.',
      toastType: 'warning',
      after: () => setRejectOpen(false),
    });
  };

  const handleConvertOrder = async () => {
    if (acting || !quote) return;
    setActing(true);
    try {
      const res = await apiRequest(`/v1/quotations/${quote.id}/convert-order`, { method: 'POST' });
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
            borderRadius: { xs: 0, sm: 2 },
            borderColor: 'divider',
          },
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, pr: 6, position: 'relative', pb: 1.5, px: { xs: 2, sm: 3 } }}>
          Detail Quotation
          <IconButton
            onClick={onClose}
            size="small"
            aria-label="Tutup"
            sx={{ position: 'absolute', right: 12, top: 12, bgcolor: 'action.hover' }}
          >
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers sx={{ overflowX: 'hidden', px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 } }}>
          {loading || !quote ? (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <CircularProgress size={28} />
            </Box>
          ) : (
            <>
              {effStatus === 'draft' && (
                <Alert severity="info" sx={{ mb: 2, borderRadius: 1.5 }}>
                  Quotation masih draft — klik <b>Ajukan ke Supervisor</b> untuk meminta persetujuan.
                </Alert>
              )}
              {effStatus === 'pending_approval' && (
                <Alert severity="warning" sx={{ mb: 2, borderRadius: 1.5 }}>
                  Menunggu <b>persetujuan Supervisor</b> sebelum dapat dikirim ke pelanggan.
                </Alert>
              )}
              {effStatus === 'approved' && (
                <Alert severity="info" icon={<CheckCircleRoundedIcon fontSize="small" />} sx={{ mb: 2, borderRadius: 1.5 }}>
                  Disetujui Supervisor — silakan <b>Kirim Penawaran ke Pelanggan</b> untuk mendapatkan persetujuan outlet.
                </Alert>
              )}
              {effStatus === 'sent' && (
                <Alert severity="info" sx={{ mb: 2, borderRadius: 1.5 }}>
                  Penawaran telah dikirim ke pelanggan — tandai hasil keputusan outlet di bawah.
                </Alert>
              )}
              {effStatus === 'expired' && (
                <Alert severity="warning" sx={{ mb: 2, borderRadius: 1.5 }}>
                  Masa berlaku quotation ini telah berakhir pada <b>{validUntil}</b>.
                </Alert>
              )}
              {effStatus === 'accepted' && (
                <Alert severity="success" icon={<CheckCircleRoundedIcon fontSize="small" />} sx={{ mb: 2, borderRadius: 1.5 }}>
                  Penawaran telah <b>disetujui outlet</b> — siap dikonversi menjadi Pesanan (Order).
                </Alert>
              )}
              {effStatus === 'converted' && (
                <Alert severity="success" icon={<CheckCircleRoundedIcon fontSize="small" />} sx={{ mb: 2, borderRadius: 1.5 }}>
                  Quotation ini telah dikonversi menjadi Sales Order.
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
                <KV label="No. Quotation" value={quote.nomor_quotation || quote.nomor_penawaran || '-'} />
                <KV label="Status Dokumen" value={<StatusChip kind="quote" status={effStatus} />} />
                <KV label="Tanggal Terbit" value={String(quote.tanggal_quotation || quote.tanggal || '-').slice(0, 10)} />
                <KV label="Masa Berlaku" value={validUntil ? `s.d. ${validUntil}` : '-'} />
                <KV label="Sales Lapangan" value={salesName} />
                <KV label="Syarat Pembayaran" value={payLabel(quote)} />
                <KV
                  label={isProspect ? 'Calon Mitra (Prospek)' : 'Outlet Tujuan'}
                  value={targetName}
                />
                <KV label="Diskon Maksimal" value={`${maxDisc}%`} />
                {quote.kode_verifikasi && <KV label="Kode Verifikasi" value={quote.kode_verifikasi} />}
                {(quote.alasan_tolak || quote.catatan_penolakan) && (
                  <KV label="Alasan Ditolak" value={quote.alasan_tolak || quote.catatan_penolakan} />
                )}
              </Box>

              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25, fontSize: '0.85rem' }}>
                Rincian Produk Dipesan ({parsedItems.length} item)
              </Typography>

              <Stack spacing={1} sx={{ mb: 2 }}>
                {parsedItems.map(({ raw: i, qty, price, gross, discPct, net }, idx) => {
                  const pcsPerUnit = Number(i.pcs_per_unit) || 1;
                  const baseQty = Number(i.base_qty) || qty * pcsPerUnit;
                  const satuanLabel = i.satuan?.kode_satuan || (typeof i.satuan === 'string' ? i.satuan : i.unit) || 'pcs';
                  return (
                    <Box
                      key={i.produk_id || i.id || idx}
                      sx={{
                        p: 1.5,
                        borderRadius: 1.5,
                        border: '1px solid',
                        borderColor: 'divider',
                        bgcolor: 'background.paper',
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
                        <Typography fontWeight={750} fontSize={13.5} noWrap sx={{ flex: 1 }}>
                          {i.produk?.nama_produk || i.nama_produk || i.produk?.nama || i.name}
                        </Typography>
                        <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                          {discPct > 0 && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ textDecoration: 'line-through', mr: 0.75, fontVariantNumeric: 'tabular-nums' }}
                            >
                              {formatRupiah(gross)}
                            </Typography>
                          )}
                          <Typography
                            component="span"
                            variant="body2"
                            fontWeight={800}
                            sx={{ fontVariantNumeric: 'tabular-nums', color: 'primary.main' }}
                          >
                            {formatRupiah(net)}
                          </Typography>
                        </Box>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          {qty} {satuanLabel} × {formatRupiah(price)}
                          {pcsPerUnit > 1 ? ` (${baseQty} pcs)` : ''}
                        </Typography>
                        {discPct > 0 && (
                          <Chip
                            size="small"
                            label={`Disc ${discPct}%`}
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
                  gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' },
                  gap: 1.5,
                  p: 1.75,
                  borderRadius: 1.5,
                  bgcolor: 'action.hover',
                  border: '1px solid',
                  borderColor: 'divider',
                  mb: 2,
                }}
              >
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} display="block">SUBTOTAL</Typography>
                  <Typography variant="body2" fontWeight={800}>{formatRupiah(subtotalKotor)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} display="block">DISKON</Typography>
                  <Typography variant="body2" fontWeight={800} color="warning.dark">
                    - {formatRupiah(diskonTotal)}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} display="block">PPN {taxPct}%</Typography>
                  <Typography variant="body2" fontWeight={800}>{formatRupiah(nominalPpn)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="primary.main" fontWeight={800} display="block">TOTAL ORDER</Typography>
                  <Typography variant="subtitle1" fontWeight={850} color="primary.main" sx={{ lineHeight: 1.2 }}>
                    {formatRupiah(grandTotal)}
                  </Typography>
                </Box>
              </Box>

              {quote.catatan && (
                <Alert severity="info" sx={{ mt: 1.5, borderRadius: 1.5 }} icon={<NoteRoundedIcon fontSize="small" />}>
                  <b>Catatan:</b> {quote.catatan}
                </Alert>
              )}
              {quote.syarat_ketentuan && (
                <Alert severity="info" sx={{ mt: 1, borderRadius: 1.5 }} icon={<NoteRoundedIcon fontSize="small" />}>
                  <b>Syarat &amp; Ketentuan:</b> {quote.syarat_ketentuan}
                </Alert>
              )}
              <Alert severity="info" sx={{ mt: 1.5, borderRadius: 1.5 }} icon={<LockRoundedIcon fontSize="small" />}>
                Harga bersifat <b>snapshot</b> saat dokumen dibuat — perubahan katalog di kemudian hari tidak mengubah nilai dokumen ini.
              </Alert>
            </>
          )}
        </DialogContent>

        {quote && (
          <DialogActions sx={{ flexDirection: 'column', alignItems: 'stretch', gap: 1, p: 2, px: { xs: 2, sm: 3 } }}>
            {canApprove && effStatus === 'pending_approval' && (
              <>
                <Button
                  variant="contained"
                  color="success"
                  disabled={acting}
                  startIcon={<CheckCircleRoundedIcon />}
                  onClick={handleSpvApprove}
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
                onClick={handleSubmitToSupervisor}
                sx={{ fontWeight: 700, py: 1.1 }}
              >
                {acting ? 'Mengajukan…' : 'Ajukan ke Supervisor'}
              </Button>
            )}

            {(salesActions || !canApprove) && effStatus === 'approved' && (
              <Button
                variant="contained"
                disabled={acting}
                startIcon={<SendRoundedIcon />}
                onClick={handleSend}
                sx={{ fontWeight: 700, py: 1.1 }}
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
                  onClick={handleOutletAccepted}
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
        PaperProps={{ sx: { borderRadius: 1.5 } }}
      >
        <DialogTitle sx={{ fontWeight: 800 }}>
          Penolakan Quotation — {quote?.nomor_quotation || quote?.nomor_penawaran}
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