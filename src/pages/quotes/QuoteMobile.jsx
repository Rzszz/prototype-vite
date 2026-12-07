import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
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
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import PersonSearchRoundedIcon from '@mui/icons-material/PersonSearchRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import PercentRoundedIcon from '@mui/icons-material/PercentRounded';

import QuoteDetailDialog from '../../components/mobile/QuoteDetailDialogMobile';
import EmptyState from '../../components/mobile/EmptyStateMobile';
import StatusChip from '../../components/mobile/StatusChipMobile';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { todayISO, formatRupiah, TAX_RATE, QUOTE_DISCOUNT_LIMIT } from '../../utils/helpers';
import { quoteStatusForDiscount } from '../../utils/quoteUtils';
import { resolveQuoteTarget } from '../../utils/quotePdf';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { fetchReferenceList } from '../../hooks/useApiResource';

const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};

const FILTERS = [
  { v: 'all', l: 'Semua' },
  { v: 'draft', l: 'Draft' },
  { v: 'pending_approval', l: 'Menunggu Approval' },
  { v: 'sent', l: 'Terkirim' },
  { v: 'approved', l: 'Disetujui' },
  { v: 'rejected', l: 'Ditolak' },
  { v: 'expired', l: 'Kadaluarsa' },
  { v: 'converted', l: 'Jadi Order' },
];

const METODE_BAYAR = [
  { v: 'tunai', l: 'Tunai (COD)' },
  { v: 'transfer', l: 'Transfer Bank' },
  { v: 'termin', l: 'Termin (Tempo)' },
  { v: 'cicilan', l: 'Cicilan' },
  { v: 'konsinyasi', l: 'Konsinyasi (bayar sesuai terjual)' },
];
const TERMIN_OPTS = [7, 14, 30];

const payShort = (q) => {
  const mp = q.metode_pembayaran || 'tunai';
  if (mp === 'termin') return `Termin ${q.termin_hari || 14} hr`;
  return (
    { tunai: 'Tunai', transfer: 'Transfer', cicilan: 'Cicilan', konsinyasi: 'Konsinyasi' }[mp] || 'Tunai'
  );
};

const QTY_ZERO_ERR = 'Jumlah pesanan tidak valid. Kuantitas minimal adalah 1.';
const DISC_RANGE_ERR = 'Diskon harus bernilai antara 0% hingga 100%.';

function isRecordActive(status) {
  if (status === undefined || status === null || status === '') return true;
  if (typeof status === 'boolean') return status;
  if (typeof status === 'number') return status === 1;
  const s = String(status).toLowerCase().trim();
  return ['active', 'aktif', '1', 'true', 'ya'].includes(s);
}

function getUomOptions(p) {
  if (!p) return [];
  const masterUnit = (p.satuan || 'pcs').toLowerCase();
  const masterFactor = Math.max(1, Number(p.pcs_per_unit || p.isi_per_box) || 1);
  const hargaJual = Number(p.harga_jual) || 0;

  if (masterUnit === 'box') {
    const boxFactor = masterFactor > 1 ? masterFactor : 12;
    const pcsPrice = Math.max(1, Math.round(hargaJual / boxFactor));
    const kartonFactor = Number(p.pcs_per_karton) || boxFactor * 2;
    return [
      { value: 'pcs', label: 'Pcs (1 pcs)', pcsPerUnit: 1, price: pcsPrice },
      { value: 'box', label: `Box (${boxFactor} pcs)`, pcsPerUnit: boxFactor, price: hargaJual },
      { value: 'karton', label: `Karton (${kartonFactor} pcs)`, pcsPerUnit: kartonFactor, price: Math.round((hargaJual / boxFactor) * kartonFactor) },
    ];
  }

  if (masterUnit === 'karton') {
    const kartonFactor = masterFactor > 1 ? masterFactor : 24;
    const pcsPrice = Math.max(1, Math.round(hargaJual / kartonFactor));
    const boxFactor = Number(p.pcs_per_box) || Math.max(1, Math.round(kartonFactor / 2));
    return [
      { value: 'pcs', label: 'Pcs (1 pcs)', pcsPerUnit: 1, price: pcsPrice },
      { value: 'box', label: `Box (${boxFactor} pcs)`, pcsPerUnit: boxFactor, price: pcsPrice * boxFactor },
      { value: 'karton', label: `Karton (${kartonFactor} pcs)`, pcsPerUnit: kartonFactor, price: hargaJual },
    ];
  }

  const pcsPrice = hargaJual;
  const boxFactor = Math.max(2, Number(p.pcs_per_box) || (masterFactor > 1 ? masterFactor : 12));
  const kartonFactor = Math.max(boxFactor, Number(p.pcs_per_karton) || boxFactor * 2);
  return [
    { value: 'pcs', label: 'Pcs (1 pcs)', pcsPerUnit: 1, price: pcsPrice },
    { value: 'box', label: `Box (${boxFactor} pcs)`, pcsPerUnit: boxFactor, price: pcsPrice * boxFactor },
    { value: 'karton', label: `Karton (${kartonFactor} pcs)`, pcsPerUnit: kartonFactor, price: pcsPrice * kartonFactor },
  ];
}

function resolveItemCalc(item, product) {
  const opts = getUomOptions(product);
  const selectedUnit = item?.unit || (product?.satuan || 'pcs').toLowerCase();
  const uom = opts.find((o) => o.value === selectedUnit) || opts[0] || {
    value: 'pcs', label: 'Pcs (1 pcs)', pcsPerUnit: 1, price: Number(product?.harga_jual) || 0,
  };

  const rawQty = item ? String(item.rawQty ?? item.qty ?? '') : '';
  const parsedQty = rawQty === '' ? NaN : Number(rawQty);
  const qtyInvalid = Boolean(item) && (rawQty.trim() === '' || Number.isNaN(parsedQty) || !Number.isInteger(parsedQty) || parsedQty < 1);
  const validQty = qtyInvalid || !item ? 0 : parsedQty;

  const rawDisc = item ? String(item.rawDisc ?? item.disc ?? '0') : '0';
  const parsedDisc = rawDisc.trim() === '' ? 0 : Number(rawDisc);
  const discInvalid = Boolean(item) && (Number.isNaN(parsedDisc) || parsedDisc < 0 || parsedDisc > 100);
  const validDisc = discInvalid ? 0 : parsedDisc;

  const baseQty = validQty * uom.pcsPerUnit;
  const gross = uom.price * validQty;
  const discAmount = Math.round(gross * (validDisc / 100));
  const line = Math.max(0, gross - discAmount);

  return {
    uom,
    opts,
    rawQty,
    validQty,
    qtyError: qtyInvalid ? QTY_ZERO_ERR : '',
    rawDisc,
    validDisc,
    discError: discInvalid ? DISC_RANGE_ERR : '',
    baseQty,
    gross,
    discAmount,
    line,
  };
}

function extractItemDiscountPct(i) {
  const direct = i?.diskon_persen ?? i?.persentase_diskon ?? i?.diskon ?? i?.disc;
  if (direct !== undefined && direct !== null && Number(direct) > 0) {
    return Number(direct);
  }
  const qty = Number(i?.kuantitas ?? i?.qty ?? i?.jumlah ?? 0);
  const price = Number(i?.harga_satuan ?? i?.harga_unit ?? i?.harga ?? i?.price ?? 0);
  const gross = qty * price;
  const sub = Number(i?.subtotal ?? i?.line ?? gross);
  if (gross > 0 && sub < gross) {
    return Math.round(((gross - sub) / gross) * 10000) / 100;
  }
  return 0;
}

function StepHeader({ title, onBack, step }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1}>
      <IconButton onClick={onBack} aria-label="Kembali" sx={{ bgcolor: 'action.hover' }}>
        <ArrowBackRoundedIcon />
      </IconButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={800} noWrap sx={{ fontSize: 14 }}>
          {title}
        </Typography>
        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.2 }}>
          {[0, 1, 2].map((i) => (
            <Box key={i} sx={{ width: 16, height: 3, borderRadius: 99, bgcolor: i <= step ? 'primary.main' : 'divider' }} />
          ))}
          <Typography variant="caption" color="text.secondary" sx={{ ml: 0.5, fontSize: 9.5 }}>
            Langkah {step + 1} dari 3
          </Typography>
        </Stack>
      </Box>
    </Stack>
  );
}

function BottomBar({ itemCount, total, actionLabel, onClick, disabled, loading }) {
  return (
    <Box
      onClick={disabled || loading ? undefined : onClick}
      sx={{
        position: 'fixed',
        bottom: 84,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'calc(100% - 32px)',
        maxWidth: 398,
        bgcolor: disabled ? 'action.disabledBackground' : 'primary.main',
        color: disabled ? 'text.disabled' : '#fff',
        borderRadius: 1,
        px: 1.5,
        py: 1,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        cursor: disabled || loading ? 'default' : 'pointer',
        zIndex: 1150,
        boxShadow: 4,
      }}
    >
      <Box>
        <Typography fontWeight={800} fontSize={12}>
          {itemCount} item
        </Typography>
        <Typography variant="caption" sx={{ opacity: 0.9, whiteSpace: 'nowrap', fontSize: 10.5 }}>
          {formatRupiah(total)}
        </Typography>
      </Box>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <Typography fontWeight={700} fontSize={12}>
          {loading ? 'Menyimpan…' : actionLabel}
        </Typography>
        {!loading && <ArrowForwardRoundedIcon fontSize="small" />}
      </Stack>
    </Box>
  );
}

export default function QuoteMobile() {
  const { user } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const today = todayISO();
  const maxAllowedDate = addDays(today, 30);

  const [serverData, setServerData] = useState({
    penawaran: [],
    pesanan: [],
    outlets: [],
    prospek: [],
    kategori_prospek: [],
    rute_kunjungan: [],
    produk: [],
    banks: [],
    sales: [],
  });
  const [loading, setLoading] = useState(true);

  const [filter, setFilter] = useState('all');
  const [targetTab, setTargetTab] = useState('outlet');
  const [draft, setDraft] = useState(null);
  const [outletSearch, setOutletSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [unitPrefs, setUnitPrefs] = useState({});
  const [validUntil, setValidUntil] = useState(() => addDays(todayISO(), 14));
  const [note, setNote] = useState('');
  const [syarat, setSyarat] = useState('');
  const [metode, setMetode] = useState('tunai');
  const [bankId, setBankId] = useState('');
  const [terminHari, setTerminHari] = useState('14');
  const [submitting, setSubmitting] = useState(false);
  const [successQuote, setSuccessQuote] = useState(null);
  const [detailId, setDetailId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        quoteList,
        orderList,
        outletList,
        prospekList,
        catList,
        visitList,
        prodList,
        bankList,
        salesList,
      ] = await Promise.all([
        fetchReferenceList('quotations').catch(() => []),
        fetchReferenceList('orders').catch(() => []),
        fetchReferenceList('outlet').catch(() => []),
        fetchReferenceList('prospek').catch(() => []),
        fetchReferenceList('kategori-prospek').catch(() => []),
        fetchReferenceList('rute-kunjungan').catch(() => []),
        fetchReferenceList('produk').catch(() => []),
        fetchReferenceList('bank').catch(() => []),
        fetchReferenceList('sales').catch(() => []),
      ]);

      setServerData({
        penawaran: quoteList,
        pesanan: orderList,
        outlets: outletList,
        prospek: prospekList,
        kategori_prospek: catList,
        rute_kunjungan: visitList,
        produk: prodList,
        banks: bankList,
        sales: salesList,
      });
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memuat data quotation dari server.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getOrderItems = (o) => {
    if (Array.isArray(o?.details) && o.details.length) return o.details;
    if (Array.isArray(o?.items) && o.items.length) return o.items;
    return [];
  };

  const getQuoteItems = (q) => {
    if (Array.isArray(q?.details) && q.details.length) return q.details;
    if (Array.isArray(q?.items) && q.items.length) return q.items;
    return [];
  };

  // Konversi otomatis jika masuk dari Entry Order (location.state.fromOrder)
  useEffect(() => {
    const srcOrderId = location.state?.fromOrder;
    if (!srcOrderId) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await apiRequest(`/v1/orders/${srcOrderId}`);
        const fromOrd = res?.data ?? res;
        if (cancelled || !fromOrd) return;

        const ordItems = getOrderItems(fromOrd);
        const orderNo = fromOrd.nomor_order || fromOrd.nomor_pesanan || fromOrd.no_order || `#${fromOrd.id}`;
        setDraft({
          step: 'items',
          targetType: 'outlet',
          outletId: fromOrd.outlet_id,
          prospectId: null,
          fromOrderNo: orderNo,
          items: ordItems.map((it) => {
            const unit = (it.satuan?.kode_satuan || (typeof it.satuan === 'string' ? it.satuan : 'pcs')).toLowerCase();
            const qty = Number(it.kuantitas ?? it.qty ?? it.jumlah) || 1;
            const disc = extractItemDiscountPct(it);
            return {
              productId: it.produk_id,
              unit,
              qty,
              rawQty: String(qty),
              disc,
              rawDisc: String(disc),
            };
          }),
        });
        setMetode(fromOrd.metode_pembayaran || 'tunai');
        setBankId(fromOrd.metode_pembayaran === 'transfer' && fromOrd.bank_id != null ? String(fromOrd.bank_id) : '');
        setTerminHari(fromOrd.termin_hari != null ? String(fromOrd.termin_hari) : '14');
      } catch (err) {
        if (!cancelled) {
          toast(getServerErrorMessage(err, 'Gagal memuat template dari order.'), 'warning');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [location.state, toast]);

  const isProspectDraft = draft?.targetType === 'prospect';
  const selectedOutlet = !isProspectDraft
    ? (serverData.outlets || []).find((o) => String(o.id) === String(draft?.outletId))
    : null;
  const selectedProspect = isProspectDraft
    ? (serverData.prospek || []).find((p) => String(p.id) === String(draft?.prospectId))
    : null;
  const selectedTarget = isProspectDraft
    ? (selectedProspect ? { ...selectedProspect, nama: selectedProspect.nama_prospek || selectedProspect.nama || '-' } : null)
    : (selectedOutlet ? { ...selectedOutlet, nama: selectedOutlet.nama_outlet || selectedOutlet.nama || '-' } : null);

  const step = draft
    ? (draft.step === 'items' || draft.step === 'review') && !selectedTarget && !loading
      ? 'outlet'
      : draft.step
    : null;

  const mySalesProfile = (serverData.sales || []).find((s) => String(s.id) === String(user.sales_id));

  const outlets = (serverData.outlets || [])
    .map((o) => ({ ...o, nama: o.nama_outlet || o.nama || '-' }))
    .filter((o) => {
      const q = outletSearch.trim().toLowerCase();
      return (
        isRecordActive(o.status) &&
        (!q ||
          (o.nama || '').toLowerCase().includes(q) ||
          (o.alamat || '').toLowerCase().includes(q) ||
          (o.pemilik || '').toLowerCase().includes(q))
      );
    });

  const prospects = (serverData.prospek || [])
    .map((p) => ({ ...p, nama: p.nama_prospek || p.nama || '-' }))
    .filter((p) => {
      if (p.status === 'Ditolak') return false;
      const allowedForSales =
        !p.sales_id ||
        String(p.sales_id) === String(user.sales_id) ||
        (mySalesProfile?.area_id && String(p.area_id) === String(mySalesProfile.area_id));
      if (!allowedForSales) return false;
      const q = outletSearch.trim().toLowerCase();
      return (
        !q ||
        (p.nama || '').toLowerCase().includes(q) ||
        (p.alamat || '').toLowerCase().includes(q) ||
        (p.pemilik || '').toLowerCase().includes(q)
      );
    });

  const prospectCategoryName = (cid) => {
    const found = (serverData.kategori_prospek || []).find((c) => String(c.id) === String(cid));
    return found?.nama_kategori || found?.nama || 'Prospek';
  };

  const ckOutlets = new Set(
    (serverData.rute_kunjungan || [])
      .filter((c) => {
        const cDate = (c.tanggal_rute || c.tanggal || '').slice(0, 10);
        return String(c.sales_id) === String(user.sales_id) && cDate === todayISO();
      })
      .map((c) => String(c.outlet_id))
  );

  const products = (serverData.produk || [])
    .map((p) => ({
      ...p,
      nama: p.nama_produk || p.nama || '-',
      stok: Array.isArray(p.stok_gudang) && p.stok_gudang.length > 0
        ? p.stok_gudang.reduce((sum, sg) => sum + (Number(sg.stok ?? sg.stok_tercatat) || 0), 0)
        : Number(p.stok ?? 0),
      kategori: p.kategori?.nama_kategori || (typeof p.kategori === 'string' ? p.kategori : '-'),
      satuan: p.satuan_dasar?.kode_satuan || p.satuan || 'pcs',
      satuan_id: p.satuan_dasar_id || p.satuan_dasar?.id || p.satuan_id || 1,
    }))
    .filter((p) => {
      const q = productSearch.trim().toLowerCase();
      return (
        isRecordActive(p.status) &&
        (!q || (p.nama || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q))
      );
    });

  const banks = (serverData.banks || [])
    .map((b) => ({
      ...b,
      nama: b.nama_bank || b.nama || '-',
      noRekening: b.nomor_rekening || b.no_rekening || b.noRekening || '-',
      atasNama: b.atas_nama || b.atasNama || '',
    }))
    .filter((b) => isRecordActive(b.status));

  const effectiveQuoteStatus = (q) => {
    const st = q.status_quotation || q.status;
    const expDate = q.masa_berlaku || q.berlaku_sampai;
    return ['sent', 'approved'].includes(st) && expDate && expDate < today
      ? 'expired'
      : st;
  };

  const myQuotes = (serverData.penawaran || [])
    .filter((q) => String(q.sales_id) === String(user.sales_id))
    .slice()
    .reverse();
  const quoteList = filter === 'all' ? myQuotes : myQuotes.filter((q) => effectiveQuoteStatus(q) === filter);

  const validUntilError = (() => {
    if (!validUntil) return 'Tanggal masa berlaku penawaran wajib diisi.';
    if (validUntil < today) return 'Tanggal masa berlaku tidak boleh kurang dari hari ini.';
    if (validUntil > maxAllowedDate) return 'Masa berlaku maksimal 30 hari ke depan dari hari ini.';
    return '';
  })();

  const findDraftItem = (pid) => (draft?.items || []).find((i) => String(i.productId) === String(pid)) || null;

  const upsertDraftItem = (product, patch) => {
    setDraft((d) => {
      if (!d) return d;
      const existing = d.items.find((i) => String(i.productId) === String(product.id));
      const defaultUnit = unitPrefs[product.id] || (product.satuan || 'pcs').toLowerCase();
      const baseItem = existing || {
        productId: product.id,
        unit: defaultUnit,
        qty: 0,
        rawQty: '0',
        disc: 0,
        rawDisc: '0',
      };
      const updated = { ...baseItem, ...patch };
      const items = existing
        ? d.items.map((i) => (String(i.productId) === String(product.id) ? updated : i))
        : [...d.items, updated];
      return { ...d, items };
    });
  };

  const handleQtyInput = (product, rawValue) => {
    const cleaned = String(rawValue);
    const parsed = cleaned.trim() === '' ? 0 : Math.floor(Number(cleaned));
    upsertDraftItem(product, {
      rawQty: cleaned,
      qty: Number.isNaN(parsed) ? 0 : parsed,
    });
  };

  const handleQtyStep = (product, delta) => {
    const existing = findDraftItem(product.id);
    const current = existing ? (Math.floor(Number(existing.rawQty ?? existing.qty)) || 0) : 0;
    const next = Math.max(0, current + delta);
    upsertDraftItem(product, {
      rawQty: String(next),
      qty: next,
    });
  };

  const handleUnitChange = (product, nextUnit) => {
    setUnitPrefs((prev) => ({ ...prev, [product.id]: nextUnit }));
    const existing = findDraftItem(product.id);
    if (existing) {
      upsertDraftItem(product, { unit: nextUnit });
    }
  };

  const handleDiscInput = (product, rawValue) => {
    const cleaned = String(rawValue);
    const parsed = cleaned.trim() === '' ? 0 : Number(cleaned);
    upsertDraftItem(product, {
      rawDisc: cleaned,
      disc: Number.isNaN(parsed) ? 0 : parsed,
    });
  };

  const removeDraftItem = (productId) => {
    setDraft((d) => {
      if (!d) return d;
      return { ...d, items: d.items.filter((i) => String(i.productId) !== String(productId)) };
    });
  };

  const draftSummary = (() => {
    let validItemCount = 0;
    let totalUnits = 0;
    let totalBasePcs = 0;
    let grossSubtotal = 0;
    let discTotal = 0;
    let subtotal = 0;
    let tax = 0;
    let maxDisc = 0;
    let hasError = false;

    (draft?.items || []).forEach((it) => {
      const p = products.find((x) => String(x.id) === String(it.productId));
      if (!p) return;
      const calc = resolveItemCalc(it, p);
      if (calc.qtyError || calc.discError) {
        hasError = true;
        return;
      }
      if (calc.validQty >= 1) {
        validItemCount += 1;
        totalUnits += calc.validQty;
        totalBasePcs += calc.baseQty;
        grossSubtotal += calc.gross;
        discTotal += calc.discAmount;
        subtotal += calc.line;
        maxDisc = Math.max(maxDisc, calc.validDisc);
      }
    });

    tax = Math.round(subtotal * TAX_RATE);
    return {
      validItemCount,
      totalUnits,
      totalBasePcs,
      grossSubtotal,
      discTotal,
      subtotal,
      tax,
      total: subtotal + tax,
      hasError,
      maxDisc,
    };
  })();

  const resetDraft = () => {
    setDraft(null);
    setOutletSearch('');
    setProductSearch('');
    setNote('');
    setSyarat('');
    setValidUntil(addDays(todayISO(), 14));
    setMetode('tunai');
    setBankId('');
    setTerminHari('14');
  };

  const applyFromOrder = async (o) => {
    let orderObj = o;
    if (!getOrderItems(o).length && o.id) {
      try {
        const res = await apiRequest(`/v1/orders/${o.id}`);
        orderObj = res?.data ?? res ?? o;
      } catch {
        /* Gunakan object list yang tersedia */
      }
    }

    const oItems = getOrderItems(orderObj);
    const orderNo = orderObj.nomor_order || orderObj.nomor_pesanan || orderObj.no_order || `#${orderObj.id}`;
    setDraft({
      step: 'items',
      targetType: 'outlet',
      outletId: orderObj.outlet_id,
      prospectId: null,
      fromOrderNo: orderNo,
      items: oItems.map((it) => {
        const p = products.find((x) => String(x.id) === String(it.produk_id));
        const unit = (it.satuan?.kode_satuan || (typeof it.satuan === 'string' ? it.satuan : (p?.satuan || 'pcs'))).toLowerCase();
        const qty = Number(it.kuantitas ?? it.qty ?? it.jumlah) || 1;
        const disc = extractItemDiscountPct(it);
        return {
          productId: it.produk_id,
          unit,
          qty,
          rawQty: String(qty),
          disc,
          rawDisc: String(disc),
        };
      }),
    });
    setMetode(orderObj.metode_pembayaran || 'tunai');
    setBankId(orderObj.metode_pembayaran === 'transfer' && orderObj.bank_id != null ? String(orderObj.bank_id) : '');
    setTerminHari(orderObj.termin_hari != null ? String(orderObj.termin_hari) : '14');
    toast(`Template dimuat dari order ${orderNo} — periksa kembali item, satuan & diskon sebelum menyimpan.`, 'info');
  };

  const buildUniqueQuoteNumber = (extraOffset = 0) => {
    const t = todayISO();
    const ymd = t.replace(/-/g, '');
    const kodeSales = user?.sales_id ? `SAL-${String(user.sales_id).padStart(3, '0')}` : 'SFA';
    const prefix = `QUO-${ymd}-${kodeSales}-`;

    const existingNums = new Set(
      (serverData.penawaran || [])
        .map((q) => String(q.nomor_quotation || q.nomor_penawaran || '').trim())
        .filter(Boolean)
    );

    let maxSeq = 0;
    existingNums.forEach((no) => {
      if (no.startsWith(prefix)) {
        const tail = no.slice(prefix.length).split('-')[0];
        const n = parseInt(tail, 10);
        if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
      }
    });

    const maxId = (serverData.penawaran || []).reduce((m, q) => Math.max(m, Number(q.id) || 0), 0);
    let candidateSeq = Math.max(maxSeq, maxId) + 1 + extraOffset;
    let candidate = `${prefix}${String(candidateSeq).padStart(3, '0')}`;

    while (existingNums.has(candidate)) {
      candidateSeq += 1;
      candidate = `${prefix}${String(candidateSeq).padStart(3, '0')}`;
    }

    if (extraOffset > 0) {
      const suffix = Date.now().toString(36).slice(-3).toUpperCase();
      candidate = `${candidate}-${suffix}`;
    }

    return candidate;
  };

  const isDuplicateQuoteNoError = (err) => {
    const msg = String(err?.message || '').toLowerCase();
    const errs = err?.errors || err?.data?.errors || {};
    if (Array.isArray(errs?.nomor_quotation) && errs.nomor_quotation.length > 0) return true;
    return msg.includes('nomor quotation') && (msg.includes('taken') || msg.includes('sudah'));
  };

  const genVerCode = () => Math.random().toString(36).slice(2, 8).toUpperCase();

  const submitQuote = async () => {
    if (submitting || !draft?.items.length || draftSummary.hasError || Boolean(validUntilError)) return;
    if (metode === 'transfer' && !bankId) {
      toast('Pilih rekening bank tujuan untuk pembayaran transfer.', 'warning');
      return;
    }

    const details = draft.items
      .filter((i) => products.some((x) => String(x.id) === String(i.productId)))
      .map((i) => {
        const p = products.find((x) => String(x.id) === String(i.productId));
        if (!p) return null;
        const calc = resolveItemCalc(i, p);
        if (calc.qtyError || calc.discError || calc.validQty < 1) return null;
        return {
          produk_id: Number(p.id),
          satuan_id: Number(p.satuan_id || 1),
          sku: p.sku,
          nama_produk: p.nama,
          satuan: calc.uom.value,
          kuantitas: calc.validQty,
          qty: calc.validQty,
          jumlah: calc.validQty,
          pcs_per_unit: calc.uom.pcsPerUnit,
          base_qty: calc.baseQty,
          harga_satuan: calc.uom.price,
          harga_unit: calc.uom.price,
          harga: calc.uom.price,
          diskon_persen: calc.validDisc,
          persentase_diskon: calc.validDisc,
          diskon: calc.validDisc,
          disc: calc.validDisc,
          diskon_nominal: calc.discAmount,
          nilai_diskon: calc.discAmount,
          subtotal_kotor: calc.gross,
          subtotal: calc.line,
        };
      })
      .filter(Boolean);

    if (details.length === 0) {
      toast('Produk penawaran sudah tidak tersedia di Master Data — buat ulang quotation.', 'warning');
      return;
    }

    setSubmitting(true);

    const grossSubtotal = details.reduce((s, i) => s + i.harga_satuan * i.kuantitas, 0);
    const afterSubtotal = details.reduce((s, i) => s + i.subtotal, 0);
    const discTotal = grossSubtotal - afterSubtotal;
    const tax = Math.round(afterSubtotal * TAX_RATE);
    const grandTotal = afterSubtotal + tax;
    const status = quoteStatusForDiscount(details);
    const verCode = genVerCode();

    const makePayload = (quoteNo) => ({
      nomor_quotation: quoteNo,
      nomor_penawaran: quoteNo,
      tanggal_quotation: todayISO(),
      tanggal: todayISO(),
      sales_id: Number(user.sales_id),
      target_type: isProspectDraft ? 'prospect' : 'outlet',
      outlet_id: isProspectDraft ? null : Number(draft.outletId),
      prospek_id: isProspectDraft ? Number(draft.prospectId) : null,
      customer_name: selectedTarget?.nama || '',
      customer_owner: selectedTarget?.pemilik || '',
      customer_phone: selectedTarget?.telepon || '',
      customer_address: selectedTarget?.alamat || '',
      customer_email: selectedTarget?.email || '',
      details,
      items: details,
      subtotal: grossSubtotal,
      total_dpp: afterSubtotal,
      diskon_total: discTotal,
      total_diskon: discTotal,
      total_setelah_diskon: afterSubtotal,
      tax_rate: TAX_RATE,
      pajak: tax,
      nominal_ppn: tax,
      grand_total: grandTotal,
      total: grandTotal,
      status_quotation: status,
      status,
      masa_berlaku: validUntil,
      berlaku_sampai: validUntil,
      kode_verifikasi: verCode,
      catatan: note.trim() || null,
      syarat_ketentuan: syarat.trim() || null,
      metode_pembayaran: metode,
      bank_id: metode === 'transfer' ? Number(bankId) : null,
      termin_hari: metode === 'termin' ? Number(terminHari) : null,
    });

    try {
      let rec = null;
      let lastErr = null;

      for (let attempt = 0; attempt < 4; attempt += 1) {
        const payload = makePayload(buildUniqueQuoteNumber(attempt));
        try {
          const res = await apiRequest('/v1/quotations', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          rec = res?.data ?? res;
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (!isDuplicateQuoteNoError(err) || attempt === 3) {
            throw err;
          }
        }
      }

      if (lastErr) throw lastErr;

      if (isProspectDraft && selectedProspect && selectedProspect.status === 'Prospek') {
        await apiRequest(`/v1/prospek/${selectedProspect.id}`, {
          method: 'PUT',
          body: JSON.stringify({ status: 'Negosiasi' }),
        }).catch(() => {});
      }

      await loadData();
      resetDraft();
      setSuccessQuote(rec);
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menyimpan quotation ke server.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!step) {
    return (
      <Stack spacing={1.5}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="body2" fontWeight={800} sx={{ fontSize: 14 }} noWrap>Quotation</Typography>
          <Stack direction="row" spacing={0.5}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<ReceiptLongRoundedIcon fontSize="small" />}
              onClick={() => setDraft({ step: 'order', items: [] })}
              sx={{ fontSize: 11 }}
            >
              Dari Entry Order
            </Button>
            <Button
              variant="contained"
              size="small"
              startIcon={<AddRoundedIcon fontSize="small" />}
              onClick={() => {
                setTargetTab('outlet');
                setOutletSearch('');
                setDraft({ step: 'outlet', targetType: 'outlet', items: [] });
              }}
              sx={{ fontSize: 11 }}
            >
              Buat Baru
            </Button>
          </Stack>
        </Stack>

        <Stack direction="row" spacing={0.5} sx={{ overflowX: 'auto', pb: 0.5 }}>
          {FILTERS.map((f) => (
            <Chip
              key={f.v}
              label={f.l}
              size="small"
              clickable
              color={filter === f.v ? 'primary' : 'default'}
              variant={filter === f.v ? 'filled' : 'outlined'}
              onClick={() => setFilter(f.v)}
              sx={{ fontSize: '0.65rem', borderRadius: 1 }}
            />
          ))}
        </Stack>

        {loading ? (
          <Box sx={{ py: 5, textAlign: 'center' }}><CircularProgress size={26} /></Box>
        ) : quoteList.length ? (
          quoteList.map((q) => {
            const qItems = getQuoteItems(q);
            const md = qItems.length ? Math.max(...qItems.map((i) => extractItemDiscountPct(i))) : 0;
            const target = resolveQuoteTarget(q, serverData);
            const effSt = effectiveQuoteStatus(q);
            const expDate = q.masa_berlaku || q.berlaku_sampai;
            return (
              <Card
                key={q.id}
                elevation={0}
                onClick={() => setDetailId(q.id)}
                sx={{ cursor: 'pointer', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
              >
                <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography fontFamily="monospace" fontWeight={700} fontSize={10.5} noWrap>
                      {q.nomor_quotation || q.nomor_penawaran}
                    </Typography>
                    <StatusChip kind="quote" status={effSt} />
                  </Stack>
                  <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.2 }}>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: 9.5 }}>
                      {target.name} • {payShort(q)} • berlaku s.d {expDate}
                      {md > 0 ? ` • disc maks ${md}%` : ''}
                    </Typography>
                    {target.isProspect && (
                      <Chip
                        size="small"
                        color="info"
                        variant="outlined"
                        label="Prospek"
                        sx={{ height: 18, fontSize: '0.625rem', fontWeight: 700, flexShrink: 0, borderRadius: 1 }}
                      />
                    )}
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10 }}>
                      Total
                    </Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ whiteSpace: 'nowrap', fontSize: 11 }}>
                      {formatRupiah(q.grand_total ?? q.total ?? 0)}
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <EmptyState message="Belum ada quotation pada filter ini." />
        )}

        <QuoteDetailDialog
          open={!!detailId}
          quoteId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={loadData}
          salesActions
        />

        <Dialog
          open={!!successQuote}
          onClose={() => setSuccessQuote(null)}
          maxWidth="xs"
          fullWidth
          PaperProps={{ sx: { borderRadius: 1 } }}
        >
          <DialogTitle sx={{ fontWeight: 800, fontSize: 13 }}>Quotation Tersimpan</DialogTitle>
          <DialogContent dividers sx={{ overflowX: 'hidden', px: 1.5, py: 1 }}>
            <Stack alignItems="center" spacing={0.75} sx={{ py: 0.75 }}>
              <Avatar sx={{ bgcolor: 'success.main', width: 48, height: 48, mb: 0.25 }}>
                <CheckCircleRoundedIcon sx={{ fontSize: 24, color: 'common.white' }} />
              </Avatar>
              <Typography fontFamily="monospace" fontWeight={800} fontSize={16}>
                {successQuote?.nomor_quotation || successQuote?.nomor_penawaran}
              </Typography>
              <StatusChip kind="quote" status={successQuote?.status_quotation || successQuote?.status} />
              <Typography variant="body2" sx={{ fontSize: 11 }}>
                Total: <b>{formatRupiah(successQuote?.grand_total ?? successQuote?.total ?? 0)}</b>
              </Typography>
              <Typography variant="caption" color="text.secondary" align="center" sx={{ fontSize: 10 }}>
                {(successQuote?.status_quotation || successQuote?.status) === 'pending_approval' ? (
                  <>
                    Diskon melebihi wewenang — menunggu <b>persetujuan Supervisor</b> sebelum dapat
                    dikirim/diunduh.
                  </>
                ) : (
                  <>
                    Berlaku s.d {successQuote?.masa_berlaku || successQuote?.berlaku_sampai}. Buka detail untuk mengajukan, mencetak
                    PDF, berbagi Web Share/WhatsApp, atau mengirim Email.
                  </>
                )}
              </Typography>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 1.5, py: 1, gap: 0.75 }}>
            <Button onClick={() => setSuccessQuote(null)} sx={{ fontSize: 11 }}>Tutup</Button>
            <Button
              variant="contained"
              startIcon={<DescriptionRoundedIcon fontSize="small" />}
              onClick={() => {
                const id = successQuote?.id;
                setSuccessQuote(null);
                setDetailId(id);
              }}
              sx={{ fontSize: 11, fontWeight: 700 }}
            >
              Lihat Detail
            </Button>
          </DialogActions>
        </Dialog>
      </Stack>
    );
  }

  if (step === 'outlet') {
    return (
      <Stack spacing={1.25}>
        <StepHeader title="Pilih Tujuan Penawaran" onBack={resetDraft} step={0} />

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 0.75,
            p: 0.5,
            bgcolor: 'action.hover',
            borderRadius: 1,
          }}
        >
          <Button
            size="small"
            variant={targetTab === 'outlet' ? 'contained' : 'text'}
            startIcon={<StorefrontRoundedIcon fontSize="small" />}
            onClick={() => {
              setTargetTab('outlet');
              setOutletSearch('');
            }}
            sx={{ borderRadius: 1, fontWeight: 700, textTransform: 'none', boxShadow: 'none', fontSize: 11 }}
          >
            Outlet Terdaftar
          </Button>
          <Button
            size="small"
            variant={targetTab === 'prospect' ? 'contained' : 'text'}
            startIcon={<PersonSearchRoundedIcon fontSize="small" />}
            onClick={() => {
              setTargetTab('prospect');
              setOutletSearch('');
            }}
            sx={{ borderRadius: 1, fontWeight: 700, textTransform: 'none', boxShadow: 'none', fontSize: 11 }}
          >
            Calon Mitra (Prospek)
          </Button>
        </Box>

        <TextField
          label={
            targetTab === 'outlet'
              ? 'Cari outlet terdaftar / alamat…'
              : 'Cari nama toko prospek / pemilik…'
          }
          value={outletSearch}
          onChange={(e) => setOutletSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
          size="small"
        />

        {loading ? (
          <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={24} /></Box>
        ) : targetTab === 'outlet' ? (
          outlets.length ? (
            outlets.map((o) => (
              <Card
                key={o.id}
                elevation={0}
                onClick={() =>
                  ckOutlets.has(String(o.id))
                    ? setDraft({
                        step: 'items',
                        targetType: 'outlet',
                        outletId: o.id,
                        prospectId: null,
                        items: [],
                      })
                    : toast(
                        'Outlet belum check-in hari ini — buka halaman Rute (menu bawah) untuk check-in terlebih dahulu.',
                        'warning'
                      )
                }
                sx={{
                  cursor: 'pointer',
                  borderRadius: 1,
                  border: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <CardContent
                  sx={{
                    p: 1.25,
                    '&:last-child': { pb: 1.25 },
                    display: 'flex',
                    gap: 1,
                    alignItems: 'center',
                  }}
                >
                  <Avatar
                    variant="rounded"
                    sx={{
                      bgcolor: 'primary.light',
                      color: 'primary.dark',
                      width: 36,
                      height: 36,
                      borderRadius: 1,
                      flexShrink: 0,
                    }}
                  >
                    <StorefrontRoundedIcon fontSize="small" />
                  </Avatar>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography fontWeight={700} fontSize={12} noWrap>
                      {o.nama}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 9.5 }}>
                      {o.alamat}
                    </Typography>
                    {!ckOutlets.has(String(o.id)) && (
                      <Chip
                        size="small"
                        color="warning"
                        variant="outlined"
                        label="Belum Check-In"
                        sx={{ mt: 0.3, height: 18, fontSize: '0.625rem', fontWeight: 700 }}
                      />
                    )}
                  </Box>
                </CardContent>
              </Card>
            ))
          ) : (
            <EmptyState message="Outlet terdaftar tidak ditemukan." />
          )
        ) : prospects.length ? (
          prospects.map((p) => (
            <Card
              key={p.id}
              elevation={0}
              onClick={() =>
                setDraft({
                  step: 'items',
                  targetType: 'prospect',
                  outletId: null,
                  prospectId: p.id,
                  items: [],
                })
              }
              sx={{
                cursor: 'pointer',
                borderRadius: 1,
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <CardContent
                sx={{
                  p: 1.25,
                  '&:last-child': { pb: 1.25 },
                  display: 'flex',
                  gap: 1,
                  alignItems: 'center',
                }}
              >
                <Avatar
                  variant="rounded"
                  sx={{
                    bgcolor: 'info.light',
                    color: 'info.dark',
                    width: 36,
                    height: 36,
                    borderRadius: 1,
                    flexShrink: 0,
                  }}
                >
                  <PersonSearchRoundedIcon fontSize="small" />
                </Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <Typography fontWeight={700} fontSize={12} noWrap sx={{ flex: 1 }}>
                      {p.nama}
                    </Typography>
                    <Chip
                      size="small"
                      color="info"
                      variant="outlined"
                      label={prospectCategoryName(p.kategori_id)}
                      sx={{ height: 18, fontSize: '0.625rem', fontWeight: 700, flexShrink: 0 }}
                    />
                  </Stack>
                  <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 9.5 }}>
                    {p.pemilik ? `${p.pemilik} • ` : ''}
                    {p.alamat || '-'}
                  </Typography>
                  <Typography variant="caption" color="primary.main" fontWeight={600} sx={{ fontSize: 10 }}>
                    Status: {p.status || 'Prospek'}
                    {p.telepon ? ` • ${p.telepon}` : ''}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          ))
        ) : (
          <EmptyState message="Belum ada data calon mitra (prospek) yang sesuai pencarian." />
        )}
      </Stack>
    );
  }

  if (step === 'order') {
    const tplOrders = (serverData.pesanan || [])
      .filter((o) => String(o.sales_id) === String(user.sales_id) && !['rejected', 'cancelled'].includes(o.status_order || o.status))
      .slice()
      .reverse();
    const outletNameOf = (id) => {
      const found = (serverData.outlets || []).find((o) => String(o.id) === String(id));
      return found?.nama_outlet || found?.nama || '-';
    };
    return (
      <Stack spacing={1.25}>
        <StepHeader title="Pilih Entry Order" onBack={() => setDraft(null)} step={0} />
        <Typography variant="body2" color="text.secondary" sx={{ fontSize: 11 }}>
          Quotation terisi otomatis mengikuti order terpilih — outlet, produk, dan metode pembayaran
          yang sudah dipilih saat order dibuat.
        </Typography>
        {loading ? (
          <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={24} /></Box>
        ) : tplOrders.length ? (
          tplOrders.map((o) => {
            const oItems = getOrderItems(o);
            return (
              <Card
                key={o.id}
                elevation={0}
                onClick={() => applyFromOrder(o)}
                sx={{ cursor: 'pointer', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
              >
                <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography fontFamily="monospace" fontWeight={700} fontSize={10.5} noWrap>
                      {o.nomor_order || o.nomor_pesanan || o.no_order}
                    </Typography>
                    <StatusChip kind="order" status={o.status_order || o.status} />
                  </Stack>
                  <Typography variant="caption" color="text.secondary" display="block" noWrap sx={{ fontSize: 9.5 }}>
                    {o.outlet?.nama_outlet || o.outlet?.nama || outletNameOf(o.outlet_id)} • {oItems.length || o.items_count || 0} produk • {payShort(o)} • {o.tanggal_order || o.tanggal}
                  </Typography>
                  <Stack direction="row" justifyContent="flex-end" sx={{ mt: 0.5 }}>
                    <Typography variant="body2" fontWeight={700} sx={{ whiteSpace: 'nowrap', fontSize: 11 }}>
                      {formatRupiah(o.grand_total ?? o.total ?? 0)}
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <EmptyState message="Belum ada entry order yang bisa dijadikan template." />
        )}
      </Stack>
    );
  }

  if (step === 'items') {
    if (loading && !selectedTarget) {
      return <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress size={26} /></Box>;
    }

    return (
      <Stack spacing={1.25} sx={{ pb: 6 }}>
        <StepHeader
          title="Pilih Produk & Diskon"
          onBack={() =>
            setDraft({
              step: 'outlet',
              targetType: isProspectDraft ? 'prospect' : 'outlet',
              items: [],
            })
          }
          step={1}
        />

        {draft.fromOrderNo && (
          <Alert severity="info" icon={<DescriptionRoundedIcon fontSize="small" />}>
            Draft diteruskan dari Order <b>{draft.fromOrderNo}</b> — periksa kembali qty &amp; atur
            diskon sebelum menyimpan.
          </Alert>
        )}

        <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
          <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Avatar
                variant="rounded"
                sx={{
                  bgcolor: isProspectDraft ? 'info.light' : 'primary.light',
                  color: isProspectDraft ? 'info.dark' : 'primary.dark',
                  width: 36,
                  height: 36,
                  borderRadius: 1,
                  flexShrink: 0,
                }}
              >
                {isProspectDraft ? (
                  <PersonSearchRoundedIcon fontSize="small" />
                ) : (
                  <StorefrontRoundedIcon fontSize="small" />
                )}
              </Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Typography fontWeight={700} fontSize={13} noWrap>
                    {selectedTarget?.nama}
                  </Typography>
                  {isProspectDraft && (
                    <Chip
                      size="small"
                      color="info"
                      label="Prospek"
                      sx={{ height: 18, fontSize: '0.625rem', fontWeight: 700 }}
                    />
                  )}
                </Stack>
                <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 9.5 }}>
                  {selectedTarget?.alamat || '-'}
                </Typography>
              </Box>
            </Stack>
            <Alert severity="info" sx={{ mt: 0.75, py: 0.4 }} icon={<LockRoundedIcon fontSize="small" />}>
              Harga <b>terkunci dari Master Data</b> — tersimpan otomatis saat dokumen dibuat; hanya
              diskon yang bisa diatur.
            </Alert>
          </CardContent>
        </Card>

        <TextField
          label="Cari produk / SKU…"
          value={productSearch}
          onChange={(e) => setProductSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
          size="small"
        />

        {products.length ? (
          products.map((p) => {
            const item = findDraftItem(p.id);
            const previewUnit = item?.unit || unitPrefs[p.id] || (p.satuan || 'pcs').toLowerCase();
            const calc = resolveItemCalc(item || { unit: previewUnit, qty: 0, rawQty: '0', disc: 0, rawDisc: '0' }, p);
            const qtyErr = item ? calc.qtyError : '';
            const discErr = item ? calc.discError : '';
            const displayQty = item ? calc.rawQty : 0;
            const short = item && calc.validQty > 0 && calc.baseQty > p.stok;
            const overDisc = item && calc.validQty > 0 && calc.validDisc > QUOTE_DISCOUNT_LIMIT;

            return (
              <Card
                key={p.id}
                elevation={0}
                sx={{
                  borderRadius: 1,
                  border: '1px solid',
                  borderColor: (qtyErr || discErr) ? 'error.main' : (calc.validQty > 0 ? 'primary.main' : 'divider'),
                }}
              >
                <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={0.75}>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography fontWeight={700} fontSize={12} noWrap>
                        {p.nama}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block" noWrap sx={{ fontSize: 9.5 }}>
                        {p.sku} • {p.kategori || '-'} • {p.satuan}
                      </Typography>
                      <Typography variant="body2" fontWeight={700} sx={{ fontSize: 11 }}>
                        {formatRupiah(calc.uom.price)}{' '}
                        <Typography component="span" variant="caption" color="text.secondary" fontWeight={500} sx={{ fontSize: 9.5 }}>
                          / {calc.uom.value}
                        </Typography>
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ fontSize: 9.5 }}>
                        Stok gudang: {p.stok} pcs
                        {calc.uom.pcsPerUnit > 1 ? ` • 1 ${calc.uom.value} = ${calc.uom.pcsPerUnit} pcs` : ''}
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0, pt: 0.25 }}>
                      <IconButton
                        size="small"
                        disabled={!item || calc.validQty === 0}
                        onClick={() => handleQtyStep(p, -1)}
                        sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                      >
                        <RemoveRoundedIcon fontSize="small" />
                      </IconButton>
                      <TextField
                        size="small"
                        type="number"
                        value={displayQty}
                        error={Boolean(qtyErr)}
                        onChange={(e) => handleQtyInput(p, e.target.value)}
                        sx={{ width: 60 }}
                        inputProps={{ min: 0, style: { textAlign: 'center', fontWeight: 700, fontSize: 11 } }}
                      />
                      <IconButton
                        size="small"
                        onClick={() => handleQtyStep(p, 1)}
                        sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                      >
                        <AddRoundedIcon fontSize="small" />
                      </IconButton>
                      {item && (
                        <Tooltip title="Hapus item dari penawaran">
                          <IconButton size="small" color="error" onClick={() => removeDraftItem(p.id)}>
                            <DeleteOutlineRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  </Stack>

                  {qtyErr && (
                    <Typography variant="caption" color="error" fontWeight={600} display="block" sx={{ mt: 0.6, fontSize: 10 }}>
                      {qtyErr}
                    </Typography>
                  )}

                  <Stack direction="row" spacing={0.75} sx={{ mt: 1 }}>
                    <TextField
                      select
                      size="small"
                      label="Satuan Jual (UoM)"
                      value={calc.uom.value}
                      onChange={(e) => handleUnitChange(p, e.target.value)}
                      sx={{ flex: 1.25 }}
                    >
                      {calc.opts.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </MenuItem>
                      ))}
                    </TextField>

                    <TextField
                      size="small"
                      type="number"
                      label="Diskon Manual"
                      value={item ? calc.rawDisc : '0'}
                      disabled={!item}
                      error={Boolean(discErr)}
                      onChange={(e) => handleDiscInput(p, e.target.value)}
                      sx={{ flex: 0.95 }}
                      inputProps={{ min: 0, max: 100, step: 'any' }}
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position="end">
                            <PercentRoundedIcon sx={{ fontSize: 13, color: 'text.secondary' }} />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Stack>

                  {discErr && (
                    <Typography variant="caption" color="error" fontWeight={600} display="block" sx={{ mt: 0.4, fontSize: 10 }}>
                      {discErr}
                    </Typography>
                  )}

                  {item && !qtyErr && calc.validQty >= 1 && (
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{
                        mt: 0.75,
                        px: 1,
                        py: 0.5,
                        borderRadius: 1,
                        bgcolor: 'action.hover',
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ fontSize: 9.5 }}>
                        Kuantitas dasar (base_qty): <b>{calc.baseQty} pcs</b>
                      </Typography>
                      <Box sx={{ textAlign: 'right' }}>
                        {calc.validDisc > 0 && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ textDecoration: 'line-through', mr: 0.5, fontSize: 9.5 }}
                          >
                            {formatRupiah(calc.gross)}
                          </Typography>
                        )}
                        <Typography component="span" variant="caption" fontWeight={800} color="primary.main" sx={{ fontSize: 10.5 }}>
                          {formatRupiah(calc.line)}
                        </Typography>
                      </Box>
                    </Stack>
                  )}

                  {overDisc && (
                    <Alert severity="warning" sx={{ mt: 0.75, py: 0.4 }} icon={<WarningAmberRoundedIcon fontSize="small" />}>
                      Diskon melebihi wewenang {QUOTE_DISCOUNT_LIMIT}% — dokumen akan menunggu{' '}
                      <b>persetujuan Supervisor</b>.
                    </Alert>
                  )}

                  {short && (
                    <Alert severity="warning" sx={{ mt: 0.75, py: 0.4 }} icon={<WarningAmberRoundedIcon fontSize="small" />}>
                      Estimasi stok gudang tidak mencukupi (dibutuhkan <b>{calc.baseQty} pcs</b>, tersedia <b>{p.stok} pcs</b>). Penawaran <b>tetap dapat diajukan</b> — peringatan lunak.
                    </Alert>
                  )}
                </CardContent>
              </Card>
            );
          })
        ) : (
          <EmptyState message="Produk tidak ditemukan." />
        )}

        {(draft?.items?.length || 0) > 0 && (
          <BottomBar
            itemCount={draftSummary.totalUnits}
            total={draftSummary.total}
            actionLabel={draftSummary.hasError ? 'Perbaiki Isian Item' : 'Lanjut ke Review'}
            disabled={draftSummary.hasError || draftSummary.validItemCount === 0}
            onClick={() => setDraft((d) => ({ ...d, step: 'review' }))}
          />
        )}
      </Stack>
    );
  }

  return (
    <Stack spacing={1.25} sx={{ pb: 7 }}>
      <StepHeader title="Review Penawaran" onBack={() => setDraft((d) => ({ ...d, step: 'items' }))} step={2} />

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
          <Typography fontWeight={700} fontSize={13}>{selectedTarget?.nama}</Typography>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75, fontSize: 9.5 }}>
            {selectedTarget?.alamat || '-'}
          </Typography>

          <Stack spacing={0.75}>
            {(draft?.items || []).map((i) => {
              const p = products.find((x) => String(x.id) === String(i.productId));
              if (!p) return null;
              const calc = resolveItemCalc(i, p);
              if (calc.validQty < 1) return null;
              return (
                <Box key={i.productId} sx={{ borderBottom: '1px dashed', borderColor: 'divider', pb: 0.75, '&:last-child': { borderBottom: 0, pb: 0 } }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={0.5}>
                    <Typography fontWeight={700} fontSize={11.5} noWrap sx={{ mb: 0.2, flex: 1 }}>{p.nama}</Typography>
                    {calc.validDisc > 0 && (
                      <Chip
                        size="small"
                        color="warning"
                        label={`Disc ${calc.validDisc}%`}
                        sx={{ height: 18, fontSize: '0.625rem', fontWeight: 700 }}
                      />
                    )}
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10 }}>
                      {calc.validQty} {calc.uom.value} × {formatRupiah(calc.uom.price)} ({calc.baseQty} pcs)
                    </Typography>
                    <Box sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {calc.validDisc > 0 && (
                        <Typography variant="caption" color="text.secondary" sx={{ textDecoration: 'line-through', mr: 0.5, fontSize: 9.5 }}>
                          {formatRupiah(calc.gross)}
                        </Typography>
                      )}
                      <Typography component="span" variant="body2" fontWeight={700} sx={{ fontSize: 11 }}>
                        {formatRupiah(calc.line)}
                      </Typography>
                    </Box>
                  </Stack>
                </Box>
              );
            })}
          </Stack>

          <Stack spacing={0.4} sx={{ mt: 1.25, pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
            {draftSummary.discTotal > 0 && (
              <>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ fontSize: 11 }}>
                  <Typography variant="body2" color="text.secondary">Subtotal Kotor</Typography>
                  <Typography variant="body2">{formatRupiah(draftSummary.grossSubtotal)}</Typography>
                </Stack>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ fontSize: 11 }}>
                  <Typography variant="body2" color="warning.dark">Total Diskon</Typography>
                  <Typography variant="body2" color="warning.dark" fontWeight={600}>
                    -{formatRupiah(draftSummary.discTotal)}
                  </Typography>
                </Stack>
              </>
            )}
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ fontSize: 11 }}>
              <Typography variant="body2" color="text.secondary">Subtotal Bersih</Typography>
              <Typography variant="body2">{formatRupiah(draftSummary.subtotal)}</Typography>
            </Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ fontSize: 11 }}>
              <Typography variant="body2" color="text.secondary">PPN {Math.round(TAX_RATE * 100)}%</Typography>
              <Typography variant="body2">{formatRupiah(draftSummary.tax)}</Typography>
            </Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ fontSize: 11.5 }}>
              <Typography variant="body2" fontWeight={800}>TOTAL PENAWARAN</Typography>
              <Typography variant="body2" fontWeight={800} color="primary">
                {formatRupiah(draftSummary.total)}
              </Typography>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
          <Stack spacing={1}>
            <TextField
              type="date"
              label="Berlaku Sampai *"
              value={validUntil}
              InputLabelProps={{ shrink: true }}
              inputProps={{ min: today, max: maxAllowedDate }}
              error={Boolean(validUntilError)}
              helperText={validUntilError || 'Maksimal 30 hari dari hari ini'}
              onChange={(e) => setValidUntil(e.target.value)}
              size="small"
            />
            <TextField
              select
              label="Metode Pembayaran *"
              value={metode}
              onChange={(e) => setMetode(e.target.value)}
              size="small"
            >
              {METODE_BAYAR.map((m) => (
                <MenuItem key={m.v} value={m.v}>{m.l}</MenuItem>
              ))}
            </TextField>
            {metode === 'transfer' &&
              (banks.length ? (
                <TextField
                  select
                  label="Rekening Bank Tujuan *"
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value)}
                  size="small"
                >
                  {banks.map((b) => (
                    <MenuItem key={b.id} value={String(b.id)}>
                      {b.nama} — {b.noRekening}
                    </MenuItem>
                  ))}
                </TextField>
              ) : (
                <Alert severity="warning" sx={{ fontSize: 11 }}>
                  Belum ada rekening bank perusahaan aktif di Master Data Bank.
                </Alert>
              ))}
            {metode === 'termin' && (
              <TextField
                select
                label="Jatuh Tempo (Termin) *"
                value={terminHari}
                onChange={(e) => setTerminHari(e.target.value)}
                size="small"
              >
                {TERMIN_OPTS.map((d) => (
                  <MenuItem key={d} value={String(d)}>Termin {d} hari</MenuItem>
                ))}
              </TextField>
            )}
            <TextField
              label="Catatan Penawaran (opsional)"
              multiline
              minRows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              inputProps={{ maxLength: 255 }}
              size="small"
            />
            <TextField
              label="Syarat & Ketentuan (opsional)"
              multiline
              minRows={2}
              value={syarat}
              onChange={(e) => setSyarat(e.target.value)}
              inputProps={{ maxLength: 255 }}
              size="small"
            />
          </Stack>
        </CardContent>
      </Card>

      <BottomBar
        itemCount={draftSummary.totalUnits}
        total={draftSummary.total}
        actionLabel="Simpan Quotation"
        onClick={submitQuote}
        disabled={!draftSummary.validItemCount || draftSummary.hasError || Boolean(validUntilError)}
        loading={submitting}
      />
    </Stack>
  );
}