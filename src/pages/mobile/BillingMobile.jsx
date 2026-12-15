import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import PrintRoundedIcon from '@mui/icons-material/PrintRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

import EmptyState from '../../components/mobile/EmptyStateMobile';
import StatusChip from '../../components/mobile/StatusChipMobile';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { formatRupiah, nowStamp, todayISO } from '../../utils/helpers';
import { openInvoicePdf, shareInvoiceWhatsApp } from '../../utils/invoicePdf';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { fetchReferenceList } from '../../hooks/useApiResource';

const DELIVERED_STORAGE_KEY = 'sfa_delivered_invoices_v1';

function readDeliveredCache() {
  try {
    return JSON.parse(localStorage.getItem(DELIVERED_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeDeliveredCache(id, info) {
  try {
    const prev = readDeliveredCache();
    prev[String(id)] = info;
    localStorage.setItem(DELIVERED_STORAGE_KEY, JSON.stringify(prev));
  } catch {
    /* Abaikan jika storage penuh */
  }
}

export default function BillingMobile() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [invoices, setInvoices] = useState([]);
  const [outlets, setOutlets] = useState([]);
  const [salesList, setSalesList] = useState([]);
  const [banks, setBanks] = useState([]);
  const [produkList, setProdukList] = useState([]);
  const [companyList, setCompanyList] = useState([]);
  const [deliveredCache, setDeliveredCache] = useState(() => readDeliveredCache());
  const [loading, setLoading] = useState(true);
  const [deliveringId, setDeliveringId] = useState(null);

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [detailId, setDetailId] = useState(null);

  const today = todayISO();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [invList, outList, sList, bList, pList, cList] = await Promise.all([
        fetchReferenceList('invoices').catch(() => []),
        fetchReferenceList('outlet').catch(() => []),
        fetchReferenceList('sales').catch(() => []),
        fetchReferenceList('bank').catch(() => []),
        fetchReferenceList('produk').catch(() => []),
        fetchReferenceList('perusahaan').catch(() => []),
      ]);
      setInvoices(invList);
      setOutlets(outList);
      setSalesList(sList);
      setBanks(bList);
      setProdukList(pList);
      setCompanyList(cList);
      setDeliveredCache(readDeliveredCache());
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memuat data tagihan dari server.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isCancelled = (i) =>
    ['batal', 'dibatalkan', 'cancelled'].includes(
      String(i?.status_dokumen || i?.status || '').toLowerCase()
    );

  const isPaid = (i) =>
    ['lunas', 'paid'].includes(
      String(i?.status_pembayaran || i?.status || '').toLowerCase()
    );

  const totalOf = (i) => Number(i?.grand_total ?? i?.total_tagihan ?? i?.total ?? 0);
  const noOf = (i) => i?.nomor_invoice || i?.no_invoice || i?.no || '-';
  const dateOf = (i) => String(i?.tanggal_terbit || i?.tanggal || i?.date || '').slice(0, 10) || '-';
  const dueOf = (i) => (i?.jatuh_tempo || i?.jatuhTempo ? String(i?.jatuh_tempo || i?.jatuhTempo).slice(0, 10) : null);
  const metodeOf = (i) => String(i?.metode_pembayaran || i?.metodePembayaran || 'Cash').toLowerCase();

  const orderNoOf = (i) =>
    i?.orderNo ||
    i?.order?.nomor_order ||
    i?.pesanan?.nomor_pesanan ||
    i?.order?.no_order ||
    i?.nomor_pesanan ||
    i?.order_id ||
    '-';

  const getDeliveryState = (inv) => {
    if (!inv) return { delivered: false, at: '-', by: 'Sales' };
    const cached = deliveredCache[String(inv.id)];
    const serverDelivered = Boolean(inv.faktur_delivered ?? inv.fakturDelivered);
    if (serverDelivered) {
      return {
        delivered: true,
        at: inv.faktur_delivered_at || inv.fakturDeliveredAt || cached?.at || '-',
        by: inv.faktur_delivered_by || inv.fakturDeliveredBy || cached?.by || 'Sales',
      };
    }
    if (cached?.delivered) {
      return {
        delivered: true,
        at: cached.at || '-',
        by: cached.by || 'Sales',
      };
    }
    return { delivered: false, at: '-', by: 'Sales' };
  };

  const paidOf = (i) => {
    if (!i) return 0;
    const total = totalOf(i);
    if (isPaid(i)) return total;
    if (i.sisa_tagihan != null) {
      return Math.max(0, total - Number(i.sisa_tagihan));
    }
    if (i.jumlah_terbayar != null) return Number(i.jumlah_terbayar) || 0;
    const rows = Array.isArray(i.pembayaran) ? i.pembayaran : [];
    if (rows.length > 0) {
      return rows
        .filter((p) => ['lunas', 'paid'].includes(String(p.status || 'Lunas').toLowerCase()))
        .reduce((s, p) => s + (Number(p.jumlah_bayar ?? p.nominal) || 0), 0);
    }
    return 0;
  };

  const salesId = user?.sales_id ?? user?.salesId;
  const salesProfile = salesList.find((s) => String(s.id) === String(salesId));
  const areaOutletIds = useMemo(
    () =>
      new Set(
        outlets
          .filter((o) => salesProfile && String(o.area_id) === String(salesProfile.area_id))
          .map((o) => String(o.id))
      ),
    [outlets, salesProfile]
  );

  const areaInvoices = useMemo(
    () =>
      [...invoices]
        .filter(
          (i) =>
            areaOutletIds.has(String(i.outlet_id)) ||
            String(i.sales_id) === String(salesId)
        )
        .reverse(),
    [invoices, areaOutletIds, salesId]
  );

  const outletOf = (invOrId) => {
    if (invOrId && typeof invOrId === 'object') {
      if (invOrId.outlet) return invOrId.outlet;
      return outlets.find((o) => String(o.id) === String(invOrId.outlet_id)) || {};
    }
    return outlets.find((o) => String(o.id) === String(invOrId)) || {};
  };

  const outletLabel = (invOrId) => {
    const o = outletOf(invOrId);
    return o.nama_outlet || o.nama || o.name || '-';
  };

  const isOverdue = (i) => !isPaid(i) && !isCancelled(i) && Boolean(dueOf(i) && dueOf(i) < today);

  const syaratLabel = (i) => {
    const m = metodeOf(i);
    if (Array.isArray(i?.banks) && i.banks.length > 0) {
      return `Transfer — ${i.banks[0].nama_bank || i.banks[0].nama || 'Bank'}`;
    }
    switch (m) {
      case 'transfer':
      case 'transfer bank': {
        const b = i?.bank || banks.find((x) => String(x.id) === String(i.bank_id));
        const bName = b?.nama_bank || b?.nama;
        return bName ? `Transfer — ${bName}` : 'Transfer Bank';
      }
      case 'termin':
        return `Termin ${i.termin_hari || 14} hari`;
      case 'cicilan':
        return 'Cicilan';
      case 'konsinyasi':
        return 'Konsinyasi';
      default:
        return i?.metode_pembayaran || 'Tunai (COD)';
    }
  };

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return areaInvoices.filter((i) => {
      if (statusFilter === 'belum' && (isPaid(i) || isCancelled(i))) return false;
      if (statusFilter === 'overdue' && !isOverdue(i)) return false;
      if (statusFilter === 'lunas' && !isPaid(i)) return false;
      if (statusFilter === 'dibatalkan' && !isCancelled(i)) return false;
      if (term) {
        const outName = outletLabel(i);
        if (!`${noOf(i)} ${orderNoOf(i)} ${outName}`.toLowerCase().includes(term)) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areaInvoices, statusFilter, q, outlets, today]);

  const totalPiutang = areaInvoices
    .filter((i) => !isPaid(i) && !isCancelled(i))
    .reduce((s, i) => s + Math.max(0, totalOf(i) - paidOf(i)), 0);
  const overdueCount = areaInvoices.filter(isOverdue).length;

  const detailInvoice = areaInvoices.find((i) => String(i.id) === String(detailId)) || null;

  const detailItems = useMemo(() => {
    if (!detailInvoice) return [];
    const rel = Array.isArray(detailInvoice.details)
      ? detailInvoice.details
      : Array.isArray(detailInvoice.items)
        ? detailInvoice.items
        : [];
    return rel.map((it) => {
      const prod = it.produk || produkList.find((p) => String(p.id) === String(it.produk_id)) || {};
      const qty = Number(it.kuantitas ?? it.qty ?? 0);
      const harga = Number(it.harga_satuan ?? it.harga ?? 0);
      return {
        ...it,
        qty,
        nama_produk: it.nama_produk || prod.nama_produk || prod.nama || '-',
        satuan_nama:
          it.satuan?.kode_satuan ||
          (typeof it.satuan === 'string' ? it.satuan : it.satuan_nama) ||
          prod.satuan_dasar?.kode_satuan ||
          prod.satuan ||
          'pcs',
        subtotal: Number(it.subtotal ?? harga * qty),
      };
    });
  }, [detailInvoice, produkList]);

  const pdfContext = useMemo(
    () => ({
      outlets,
      sales: salesList,
      bank: banks,
      banks,
      produk: produkList,
      perusahaan: companyList,
    }),
    [outlets, salesList, banks, produkList, companyList]
  );

  const markInvoiceDelivered = async (inv) => {
    if (!inv || deliveringId === inv.id) return;
    setDeliveringId(inv.id);
    const stamp = nowStamp();
    const actor = user?.nama || user?.name || 'Sales';

    try {
      const res = await apiRequest(`/v1/invoices/${inv.id}/deliver`, {
        method: 'PATCH',
        body: JSON.stringify({
          faktur_delivered: true,
          faktur_delivered_at: stamp,
          faktur_delivered_by: actor,
        }),
      });

      writeDeliveredCache(inv.id, { delivered: true, at: stamp, by: actor });
      setDeliveredCache(readDeliveredCache());
      await loadData();
      toast(res?.message || `Faktur ${noOf(inv)} ditandai telah diserahkan ke pelanggan.`, 'success');
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memperbarui status penyerahan faktur.'), 'error');
    } finally {
      setDeliveringId(null);
    }
  };

  const detailDelivery = getDeliveryState(detailInvoice);

  return (
    <Stack spacing={1.5} sx={{ pb: 4 }}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <IconButton onClick={() => navigate('/app')} aria-label="Kembali" sx={{ bgcolor: 'action.hover' }}>
          <ArrowBackRoundedIcon />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight={800} noWrap sx={{ fontSize: 15 }}>Billing Pelanggan</Typography>
          <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 10 }}>
            Daftar tagihan &amp; piutang outlet area Anda (Read-Only)
          </Typography>
        </Box>
        <Chip size="small" color="primary" variant="outlined" label={`${filtered.length} faktur`} sx={{ fontSize: '0.65rem' }} />
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
          <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ fontSize: 9.5 }}>
              Sisa Piutang Area
            </Typography>
            <Typography fontWeight={800} fontSize={13.5} color="warning.main" sx={{ mt: 0.2 }}>
              {formatRupiah(totalPiutang)}
            </Typography>
          </CardContent>
        </Card>
        <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
          <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
            <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ fontSize: 9.5 }}>
              Jatuh Tempo
            </Typography>
            <Typography fontWeight={800} fontSize={13.5} color={overdueCount > 0 ? 'error.main' : 'success.main'} sx={{ mt: 0.2 }}>
              {overdueCount} faktur
            </Typography>
          </CardContent>
        </Card>
      </Box>

      <Alert severity="info" icon={<LockRoundedIcon fontSize="small" />} sx={{ py: 0.4, '& .MuiAlert-message': { fontSize: 11 } }}>
        Verifikasi pelunasan dikelola oleh <b>Finance</b>. Sales dapat memantau piutang, mengunduh PDF faktur, dan menandai penyerahan faktur di outlet.
      </Alert>

      <Stack spacing={1}>
        <TextField
          size="small"
          fullWidth
          placeholder="Cari no. invoice atau nama outlet…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
        <TextField
          select
          size="small"
          label="Status Tagihan"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          fullWidth
        >
          <MenuItem value="all">Semua Status</MenuItem>
          <MenuItem value="belum">Belum Lunas</MenuItem>
          <MenuItem value="overdue">Jatuh Tempo</MenuItem>
          <MenuItem value="lunas">Lunas</MenuItem>
          <MenuItem value="dibatalkan">Dibatalkan</MenuItem>
        </TextField>
      </Stack>

      {loading ? (
        <Box sx={{ py: 5, textAlign: 'center' }}>
          <CircularProgress size={26} />
        </Box>
      ) : filtered.length ? (
        filtered.map((inv) => {
          const sisa = Math.max(0, totalOf(inv) - paidOf(inv));
          const over = isOverdue(inv);
          const delivery = getDeliveryState(inv);
          const chipStatus = isPaid(inv)
            ? 'yes'
            : isCancelled(inv)
              ? 'cancelled'
              : over
                ? 'overdue'
                : paidOf(inv) > 0
                  ? 'partial'
                  : 'no';

          return (
            <Card
              key={inv.id}
              elevation={0}
              onClick={() => setDetailId(inv.id)}
              sx={{
                cursor: 'pointer',
                borderRadius: 1,
                border: '1px solid',
                borderColor: over ? 'error.light' : 'divider',
              }}
            >
              <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <Avatar variant="rounded" sx={{ bgcolor: isPaid(inv) ? 'success.main' : 'info.main', width: 34, height: 34, borderRadius: 1 }}>
                    <PaymentsRoundedIcon fontSize="small" sx={{ color: 'common.white' }} />
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={0.5}>
                      <Typography fontFamily="monospace" fontWeight={800} fontSize={11} noWrap>
                        {noOf(inv)}
                      </Typography>
                      <StatusChip kind="paid" status={chipStatus} />
                    </Stack>
                    <Typography fontWeight={700} fontSize={12} noWrap sx={{ mt: 0.2 }}>
                      {outletLabel(inv)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block" noWrap sx={{ fontSize: 9.5 }}>
                      {syaratLabel(inv)} • Jatuh tempo: {dueOf(inv) || 'Sesuai angsuran'}
                    </Typography>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 0.6 }}>
                      <Typography variant="caption" color={delivery.delivered ? 'success.main' : 'text.secondary'} fontWeight={600} sx={{ fontSize: 10 }}>
                        {delivery.delivered ? '✓ Faktur diserahkan' : 'Faktur belum diserahkan'}
                      </Typography>
                      <Typography fontWeight={800} fontSize={11.5} color={isPaid(inv) ? 'success.main' : 'text.primary'}>
                        {isPaid(inv) ? formatRupiah(totalOf(inv)) : `Sisa ${formatRupiah(sisa)}`}
                      </Typography>
                    </Stack>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          );
        })
      ) : (
        <EmptyState message="Tidak ada tagihan pelanggan pada filter yang dipilih." />
      )}

      <Dialog
        open={Boolean(detailInvoice)}
        onClose={() => setDetailId(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 1, m: 1 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, fontSize: 14 }}>
          Detail Tagihan — {noOf(detailInvoice)}
        </DialogTitle>
        <DialogContent dividers sx={{ px: 1.5, py: 1.5 }}>
          {detailInvoice && (
            <Stack spacing={1.25}>
              <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
                {[
                  { l: 'Outlet', v: outletLabel(detailInvoice) },
                  { l: 'No. Order', v: String(orderNoOf(detailInvoice)) },
                  { l: 'Tanggal Terbit', v: dateOf(detailInvoice) },
                  { l: 'Jatuh Tempo', v: dueOf(detailInvoice) || 'Sesuai jadwal angsuran' },
                  { l: 'Metode Bayar', v: syaratLabel(detailInvoice) },
                  { l: 'Total Faktur', v: formatRupiah(totalOf(detailInvoice)) },
                  { l: 'Sudah Dibayar', v: formatRupiah(paidOf(detailInvoice)) },
                  {
                    l: 'Sisa Tagihan',
                    v: isPaid(detailInvoice)
                      ? 'Rp 0 (Lunas)'
                      : formatRupiah(Math.max(0, totalOf(detailInvoice) - paidOf(detailInvoice))),
                  },
                  {
                    l: 'Status Faktur Fisik',
                    v: detailDelivery.delivered
                      ? `Diserahkan (${detailDelivery.at})`
                      : 'Belum diserahkan ke toko',
                  },
                ].map((row, idx, arr) => (
                  <Box
                    key={row.l}
                    sx={{
                      px: 1.25,
                      py: 0.8,
                      borderBottom: idx === arr.length - 1 ? 'none' : '1px solid',
                      borderColor: 'divider',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 1,
                    }}
                  >
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: 10 }}>
                      {row.l}
                    </Typography>
                    <Typography variant="body2" fontWeight={700} fontSize={11} textAlign="right">
                      {row.v}
                    </Typography>
                  </Box>
                ))}
              </Box>

              <Box>
                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', display: 'block', mb: 0.5, fontSize: 10 }}>
                  Rincian Produk
                </Typography>
                <Table size="small" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'action.hover' }}>
                      <TableCell sx={{ fontSize: 10.5, fontWeight: 700 }}>Item</TableCell>
                      <TableCell align="right" sx={{ fontSize: 10.5, fontWeight: 700 }}>Qty</TableCell>
                      <TableCell align="right" sx={{ fontSize: 10.5, fontWeight: 700 }}>Subtotal</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {detailItems.map((it, idx) => (
                      <TableRow key={it.id || idx}>
                        <TableCell sx={{ fontSize: 11 }}>{it.nama_produk}</TableCell>
                        <TableCell align="right" sx={{ fontSize: 11 }}>{it.qty} {it.satuan_nama}</TableCell>
                        <TableCell align="right" sx={{ fontSize: 11, fontWeight: 700 }}>{formatRupiah(it.subtotal)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>

              {!detailDelivery.delivered ? (
                <Button
                  variant="contained"
                  color="primary"
                  disabled={deliveringId === detailInvoice.id}
                  startIcon={<LocalShippingRoundedIcon />}
                  onClick={() => markInvoiceDelivered(detailInvoice)}
                  sx={{ borderRadius: 1, textTransform: 'none', fontWeight: 700, fontSize: 12 }}
                >
                  {deliveringId === detailInvoice.id
                    ? 'Menyimpan…'
                    : 'Tandai Faktur Telah Diserahkan ke Pelanggan'}
                </Button>
              ) : (
                <Alert severity="success" icon={<CheckCircleRoundedIcon fontSize="small" />} sx={{ py: 0.4 }}>
                  Faktur telah diserahkan oleh <b>{detailDelivery.by}</b> pada {detailDelivery.at}.
                </Alert>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 1.5, py: 1, flexWrap: 'wrap', gap: 0.75 }}>
          {detailInvoice && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<PrintRoundedIcon />}
              onClick={() => {
                const ok = openInvoicePdf(detailInvoice, pdfContext);
                if (!ok) toast('Izinkan popup browser untuk mencetak PDF.', 'warning');
              }}
              sx={{ fontSize: 11 }}
            >
              PDF
            </Button>
          )}
          {detailInvoice && (
            <Button size="small" variant="outlined" onClick={() => shareInvoiceWhatsApp(detailInvoice, pdfContext)} sx={{ fontSize: 11 }}>
              WhatsApp
            </Button>
          )}
          <Button size="small" variant="contained" onClick={() => setDetailId(null)} sx={{ ml: 'auto', fontSize: 11 }}>
            Tutup
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}