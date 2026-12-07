import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import PercentRoundedIcon from '@mui/icons-material/PercentRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';

import OrderDetailDialog from '../../components/mobile/OrderDetailDialogMobile';
import StatusChip from '../../components/mobile/StatusChipMobile';
import EmptyState from '../../components/mobile/EmptyStateMobile';
import { useAuth } from '../../store/AuthContext';
import { useSync } from '../../store/SyncContext';
import { useToast } from '../../components/ui/ToastProvider';
import { todayISO, formatRupiah, TAX_RATE } from '../../utils/helpers';
import { ORDER_PAYMENT_METHODS, ORDER_TERMIN_DAYS } from '../../utils/orderUtils';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { fetchReferenceList } from '../../hooks/useApiResource';

const FILTERS = [
  { v: 'all', l: 'Semua' }, { v: 'submitted', l: 'Diajukan' }, { v: 'approved', l: 'Disetujui' },
  { v: 'processing', l: 'Diproses' }, { v: 'shipped', l: 'Dikirim' }, { v: 'completed', l: 'Selesai' },
  { v: 'rejected', l: 'Ditolak' }, { v: 'cancelled', l: 'Dibatalkan' },
];

const QTY_ZERO_ERR = 'Jumlah pesanan tidak valid. Kuantitas minimal adalah 1.';
const DISC_RANGE_ERR = 'Diskon harus bernilai antara 0% hingga 100%.';

function normMetodeKey(val) {
  const s = String(val || '').toLowerCase().trim();
  if (s.includes('transfer')) return 'transfer';
  if (s.includes('termin') || s.includes('kredit') || s.includes('tempo')) return 'termin';
  if (s.includes('cicil')) return 'cicilan';
  if (s.includes('konsinyasi')) return 'konsinyasi';
  return 'tunai';
}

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

function StepHeader({ title, onBack, step }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1}>
      <IconButton onClick={onBack} aria-label="Kembali" sx={{ bgcolor: 'action.hover' }}>
        <ArrowBackRoundedIcon />
      </IconButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={800} noWrap sx={{ fontSize: 14 }}>{title}</Typography>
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
    <Box onClick={disabled || loading ? undefined : onClick} sx={{
      position: 'fixed', bottom: 84, left: '50%', transform: 'translateX(-50%)',
      width: 'calc(100% - 32px)', maxWidth: 398,
      bgcolor: disabled ? 'action.disabledBackground' : 'primary.main',
      color: disabled ? 'text.disabled' : '#fff',
      borderRadius: 1, px: 1.5, py: 1,
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      cursor: disabled || loading ? 'default' : 'pointer', zIndex: 1150, boxShadow: 4,
    }}>
      <Box>
        <Typography fontWeight={800} fontSize={12}>{itemCount} item</Typography>
        <Typography variant="caption" sx={{ opacity: 0.9, whiteSpace: 'nowrap', fontSize: 10.5 }}>{formatRupiah(total)}</Typography>
      </Box>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <Typography fontWeight={700} fontSize={12}>{loading ? 'Menyimpan…' : actionLabel}</Typography>
        {!loading && <ArrowForwardRoundedIcon fontSize="small" />}
      </Stack>
    </Box>
  );
}

export default function OrderMobile() {
  const { user } = useAuth();
  const { online, enqueue } = useSync();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [ordersData, setOrdersData] = useState([]);
  const [outletsData, setOutletsData] = useState([]);
  const [productsData, setProductsData] = useState([]);
  const [banksData, setBanksData] = useState([]);
  const [visitsData, setVisitsData] = useState([]);
  const [gudangData, setGudangData] = useState([]);
  const [loading, setLoading] = useState(true);

  const initOutletId = location.state?.outlet_id ?? location.state?.outletId;
  const initTaskId = location.state?.task_id ?? location.state?.taskId;
  const [filter, setFilter] = useState('all');
  const [draft, setDraft] = useState(() => (
    initOutletId
      ? { step: 'items', outletId: initOutletId, taskId: initTaskId || null, items: [] }
      : null
  ));
  const [outletSearch, setOutletSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [unitPrefs, setUnitPrefs] = useState({});
  const [note, setNote] = useState('');
  const [metode, setMetode] = useState(() => ORDER_PAYMENT_METHODS[0]?.value || 'tunai');
  const [bankId, setBankId] = useState('');
  const [terminHari, setTerminHari] = useState(() => String(ORDER_TERMIN_DAYS[0] || '14'));
  const [submitting, setSubmitting] = useState(false);
  const [successOrder, setSuccessOrder] = useState(null);
  const [detailId, setDetailId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ordList, outList, prodList, bankList, visitList, gdgList] = await Promise.all([
        fetchReferenceList('orders').catch(() => []),
        fetchReferenceList('outlet').catch(() => []),
        fetchReferenceList('produk').catch(() => []),
        fetchReferenceList('bank').catch(() => []),
        fetchReferenceList('rute-kunjungan').catch(() => []),
        fetchReferenceList('gudang').catch(() => []),
      ]);
      setOrdersData(ordList);
      setOutletsData(outList);
      setProductsData(prodList);
      setBanksData(bankList);
      setVisitsData(visitList);
      setGudangData(gdgList);
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memuat data order dari server.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getProductTotalStock = (p) => {
    if (Array.isArray(p?.stok_gudang) && p.stok_gudang.length > 0) {
      return p.stok_gudang.reduce((sum, sg) => sum + (Number(sg.stok ?? sg.stok_tercatat) || 0), 0);
    }
    return Number(p?.stok ?? 0);
  };

  const outlet = outletsData.find((o) => String(o.id) === String(draft?.outletId));
  const step = draft
    ? (((draft.step === 'items' || draft.step === 'review') && !outlet && !loading) ? 'outlet' : draft.step)
    : null;

  const products = productsData
    .filter((p) => isRecordActive(p.status))
    .map((p) => ({
      ...p,
      nama: p.nama_produk || p.nama || '-',
      stok: getProductTotalStock(p),
      kategori: p.kategori?.nama_kategori || (typeof p.kategori === 'string' ? p.kategori : '-'),
      satuan: p.satuan_dasar?.kode_satuan || p.satuan || 'pcs',
      satuan_id: p.satuan_dasar_id || p.satuan_dasar?.id || p.satuan_id || 1,
    }));

  const prodFiltered = products.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    return !q || (p.nama || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q);
  });

  const outlets = outletsData
    .map((o) => ({ ...o, nama: o.nama_outlet || o.nama || '-' }))
    .filter((o) => {
      const q = outletSearch.trim().toLowerCase();
      return isRecordActive(o.status) && (!q || (o.nama || '').toLowerCase().includes(q) || (o.alamat || '').toLowerCase().includes(q));
    });

  const banks = banksData
    .map((b) => ({
      ...b,
      nama: b.nama_bank || b.nama || '-',
      noRekening: b.nomor_rekening || b.no_rekening || b.noRekening || '-',
      atasNama: b.atas_nama || b.atasNama || '',
    }))
    .filter((b) => isRecordActive(b.status));

  const findDraftItem = (pid) => (draft?.items || []).find((i) => String(i.productId) === String(pid)) || null;

  const draftSummary = (() => {
    let validItemCount = 0;
    let totalUnits = 0;
    let totalBasePcs = 0;
    let grossSubtotal = 0;
    let discTotal = 0;
    let subtotal = 0;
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
      }
    });

    const tax = Math.round(subtotal * TAX_RATE);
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
    };
  })();

  const ckOutlets = new Set(
    visitsData
      .filter((c) => {
        const cDate = (c.tanggal_rute || c.tanggal || '').slice(0, 10);
        return String(c.sales_id) === String(user?.sales_id) && cDate === todayISO();
      })
      .map((c) => String(c.outlet_id))
  );

  const myOrders = ordersData
    .filter((o) => String(o.sales_id) === String(user?.sales_id))
    .slice()
    .reverse();
  const orderList = filter === 'all' ? myOrders : myOrders.filter((o) => (o.status_order || o.status) === filter);
  const outletName = (id) => {
    const found = outletsData.find((o) => String(o.id) === String(id));
    return found?.nama_outlet || found?.nama || '-';
  };

  const getOrderItemCount = (o) => {
    if (Array.isArray(o.details)) return o.details.length;
    if (Array.isArray(o.items)) return o.items.length;
    return Number(o.items_count) || 0;
  };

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

  const metodeKey = normMetodeKey(metode);

  const resolveGudangId = () => {
    if (user?.gudang_id) return Number(user.gudang_id);
    if (outlet?.gudang_id) return Number(outlet.gudang_id);
    const activeGdg = gudangData.find((g) => isRecordActive(g.status)) || gudangData[0];
    if (activeGdg?.id) return Number(activeGdg.id);
    const firstProdWithStock = productsData.find((p) => Array.isArray(p?.stok_gudang) && p.stok_gudang.length > 0);
    if (firstProdWithStock?.stok_gudang?.[0]?.gudang_id) {
      return Number(firstProdWithStock.stok_gudang[0].gudang_id);
    }
    return 1;
  };

  const buildUniqueOrderNumber = (extraOffset = 0) => {
    const t = todayISO();
    const ymd = t.replace(/-/g, '');
    const kodeSales = user?.sales_id ? `SAL-${String(user.sales_id).padStart(3, '0')}` : 'SFA';
    const prefix = `ORD-${ymd}-${kodeSales}-`;

    const existingNums = new Set(
      (ordersData || [])
        .map((o) => String(o.nomor_order || o.nomor_pesanan || o.no_order || '').trim())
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

    const maxId = (ordersData || []).reduce((m, o) => Math.max(m, Number(o.id) || 0), 0);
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

  const isDuplicateOrderNoError = (err) => {
    const msg = String(err?.message || '').toLowerCase();
    const errs = err?.errors || err?.data?.errors || {};
    if (Array.isArray(errs?.nomor_order) && errs.nomor_order.length > 0) return true;
    return msg.includes('nomor order') && (msg.includes('taken') || msg.includes('sudah'));
  };

  const submitOrder = async () => {
    if (submitting || draftSummary.hasError || !draftSummary.validItemCount) return;

    const details = (draft?.items || [])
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
          diskon: calc.validDisc,
          diskon_nominal: calc.discAmount,
          subtotal: calc.line,
        };
      })
      .filter(Boolean);

    if (details.length === 0) {
      toast('Produk pesanan sudah tidak tersedia atau belum valid — periksa kembali pesanan.', 'warning');
      return;
    }

    if (metodeKey === 'transfer' && !bankId) {
      toast('Pilih rekening bank tujuan untuk pembayaran transfer.', 'warning');
      return;
    }

    setSubmitting(true);

    const grossSubtotal = details.reduce((s, x) => s + (x.harga_satuan * x.kuantitas), 0);
    const discTotal = details.reduce((s, x) => s + (x.diskon_nominal || 0), 0);
    const subtotal = details.reduce((s, x) => s + x.subtotal, 0);
    const tax = Math.round(subtotal * TAX_RATE);
    const total = subtotal + tax;
    const gudangId = resolveGudangId();

    const makePayload = (nomorOrder) => ({
      nomor_order: nomorOrder,
      no_order: nomorOrder,
      tanggal_order: todayISO(),
      tanggal: todayISO(),
      sales_id: Number(user.sales_id),
      outlet_id: Number(draft.outletId),
      gudang_id: gudangId,
      details,
      items: details,
      gross_subtotal: grossSubtotal,
      diskon_total: discTotal,
      subtotal,
      tax_rate: TAX_RATE,
      pajak: tax,
      grand_total: total,
      total,
      status_order: 'submitted',
      status: 'submitted',
      metode_pembayaran: metodeKey,
      bank_id: metodeKey === 'transfer' ? Number(bankId) : null,
      termin_hari: metodeKey === 'termin' ? Number(terminHari) : null,
      catatan: note.trim() || null,
    });

    if (!online) {
      enqueue('order', makePayload(buildUniqueOrderNumber(0)));
      toast('Anda sedang offline. Order disimpan sementara di perangkat dan akan dikirim otomatis saat koneksi pulih — tanpa input ulang.', 'warning', 5500);
      setDraft(null);
      setNote('');
      setSubmitting(false);
      return;
    }

    try {
      let created = null;
      let lastErr = null;

      for (let attempt = 0; attempt < 4; attempt += 1) {
        const orderPayload = makePayload(buildUniqueOrderNumber(attempt));
        try {
          const res = await apiRequest('/v1/orders', {
            method: 'POST',
            body: JSON.stringify(orderPayload),
          });
          created = res?.data ?? res;
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (!isDuplicateOrderNoError(err) || attempt === 3) {
            throw err;
          }
        }
      }

      if (lastErr) throw lastErr;

      if (draft?.taskId) {
        await apiRequest(`/v1/tugas/${draft.taskId}`, {
          method: 'PUT',
          body: JSON.stringify({ status_tugas: 'done' }),
        }).catch(() => {});
      }

      await loadData();
      setDraft(null);
      setNote('');
      setSuccessOrder(created);
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menyimpan pesanan ke server.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!step) {
    return (
      <Stack spacing={1.5}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="body2" fontWeight={800} sx={{ fontSize: 14 }} noWrap>Entry Order</Typography>
          <Button
            variant="contained"
            size="small"
            startIcon={<AddRoundedIcon />}
            onClick={() => setDraft({ step: 'outlet', items: [] })}
            sx={{ fontSize: 11 }}
          >
            Pesanan Baru
          </Button>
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
          <Box sx={{ py: 5, textAlign: 'center' }}>
            <CircularProgress size={26} />
          </Box>
        ) : orderList.length ? orderList.map((o) => (
          <Card
            key={o.id}
            elevation={0}
            onClick={() => setDetailId(o.id)}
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
                {o.outlet?.nama_outlet || o.outlet?.nama || outletName(o.outlet_id)} • {getOrderItemCount(o)} produk • {o.tanggal_order || o.tanggal}
              </Typography>
              <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10 }}>Total</Typography>
                <Typography variant="body2" fontWeight={700} sx={{ whiteSpace: 'nowrap', fontSize: 11 }}>
                  {formatRupiah(o.grand_total ?? o.total ?? 0)}
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        )) : <EmptyState message="Belum ada pesanan pada filter ini." />}

        <OrderDetailDialog
          open={Boolean(detailId)}
          orderId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={loadData}
        />

        <Dialog
          open={Boolean(successOrder)}
          onClose={() => setSuccessOrder(null)}
          maxWidth="xs"
          fullWidth
          PaperProps={{ sx: { borderRadius: 1 } }}
        >
          <DialogTitle sx={{ fontWeight: 800, fontSize: 13 }}>Pesanan Tersimpan</DialogTitle>
          <DialogContent dividers sx={{ overflowX: 'hidden', px: 1.5, py: 1 }}>
            <Stack alignItems="center" spacing={0.75} sx={{ py: 0.75 }}>
              <Avatar sx={{ bgcolor: 'success.main', width: 48, height: 48, mb: 0.25 }}>
                <CheckCircleRoundedIcon sx={{ fontSize: 24, color: 'common.white' }} />
              </Avatar>
              <Typography fontFamily="monospace" fontWeight={800} fontSize={16}>
                {successOrder?.nomor_order || successOrder?.nomor_pesanan || successOrder?.no_order}
              </Typography>
              <StatusChip kind="order" status="submitted" />
              <Typography variant="body2" sx={{ fontSize: 11 }}>
                Total: <b>{formatRupiah(successOrder?.grand_total ?? successOrder?.total ?? 0)}</b>
              </Typography>
              <Typography variant="caption" color="text.secondary" align="center" sx={{ fontSize: 10 }}>
                Status <b>Diajukan</b> — menunggu persetujuan Supervisor. Draft bukti pesanan dapat
                diteruskan ke Modul Quotation.
              </Typography>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 1.5, py: 1, gap: 0.75 }}>
            <Button onClick={() => setSuccessOrder(null)} sx={{ fontSize: 11 }}>Selesai</Button>
            <Button
              variant="contained"
              startIcon={<ReceiptLongRoundedIcon fontSize="small" />}
              onClick={() => {
                const id = successOrder?.id;
                setSuccessOrder(null);
                navigate('/app/quotes', { state: { fromOrder: id } });
              }}
              sx={{ fontSize: 11, fontWeight: 700 }}
            >
              Buat Quotation dari Order Ini
            </Button>
          </DialogActions>
        </Dialog>
      </Stack>
    );
  }

  if (step === 'outlet') {
    return (
      <Stack spacing={1.25}>
        <StepHeader title="Pilih Outlet" onBack={() => setDraft(null)} step={0} />

        <TextField
          label="Cari outlet…"
          value={outletSearch}
          onChange={(e) => setOutletSearch(e.target.value)}
          InputProps={{ startAdornment: (<InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment>) }}
        />

        {loading ? (
          <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={24} /></Box>
        ) : outlets.length ? outlets.map((o) => (
          <Card
            key={o.id}
            elevation={0}
            onClick={() =>
              ckOutlets.has(String(o.id))
                ? setDraft({ step: 'items', outletId: o.id, items: [] })
                : toast('Outlet belum check-in hari ini — buka halaman Rute (menu bawah) untuk check-in terlebih dahulu.', 'warning')
            }
            sx={{ cursor: 'pointer', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
          >
            <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 }, display: 'flex', gap: 1, alignItems: 'center' }}>
              <Avatar variant="rounded" sx={{ bgcolor: 'primary.light', color: 'primary.dark', width: 36, height: 36, borderRadius: 1 }}>
                <StorefrontRoundedIcon fontSize="small" />
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography fontWeight={700} fontSize={12} noWrap>{o.nama}</Typography>
                <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 9.5 }}>{o.alamat}</Typography>
                {!ckOutlets.has(String(o.id)) && (
                  <Chip size="small" color="warning" variant="outlined" label="Belum Check-In" sx={{ flexShrink: 0, mt: 0.3, fontSize: '0.65rem', borderRadius: 1 }} />
                )}
              </Box>
            </CardContent>
          </Card>
        )) : <EmptyState message="Outlet tidak ditemukan." />}
      </Stack>
    );
  }

  if (step === 'items') {
    if (loading && !outlet) {
      return <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress size={26} /></Box>;
    }

    const currentOutletName = outlet?.nama_outlet || outlet?.nama || '-';

    return (
      <Stack spacing={1.25} sx={{ pb: 7 }}>
        <StepHeader title="Pilih Produk" onBack={() => setDraft({ step: 'outlet', items: [] })} step={1} />

        <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
          <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Avatar variant="rounded" sx={{ bgcolor: 'primary.light', color: 'primary.dark', width: 36, height: 36, borderRadius: 1, flexShrink: 0 }}>
                <StorefrontRoundedIcon fontSize="small" />
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography fontWeight={700} fontSize={13} noWrap>{currentOutletName}</Typography>
                <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 9.5 }}>{outlet?.alamat}</Typography>
              </Box>
            </Stack>
            <Alert severity="info" sx={{ mt: 0.75, py: 0.4 }} icon={<LockRoundedIcon fontSize="small" />}>
              Harga dasar <b>terkunci</b> dari Master Data. Pilih satuan jual (<b>Pcs / Box / Karton</b>) atau isi diskon manual (<b>0–100%</b>).
            </Alert>
          </CardContent>
        </Card>

        <TextField
          label="Cari produk / SKU…"
          value={productSearch}
          onChange={(e) => setProductSearch(e.target.value)}
          InputProps={{ startAdornment: (<InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment>) }}
        />
        {prodFiltered.length ? prodFiltered.map((p) => {
          const item = findDraftItem(p.id);
          const previewUnit = item?.unit || unitPrefs[p.id] || (p.satuan || 'pcs').toLowerCase();
          const calc = resolveItemCalc(item || { unit: previewUnit, qty: 0, rawQty: '0', disc: 0, rawDisc: '0' }, p);
          const qtyErr = item ? calc.qtyError : '';
          const discErr = item ? calc.discError : '';
          const displayQty = item ? calc.rawQty : 0;
          const short = calc.validQty > 0 && calc.baseQty > p.stok;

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
                    <Typography fontWeight={700} fontSize={12} noWrap>{p.nama}</Typography>
                    <Typography variant="caption" color="text.secondary" display="block" noWrap sx={{ fontSize: 9.5 }}>
                      {p.sku} • {p.kategori || '-'}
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
                      <Tooltip title="Hapus item dari pesanan">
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
                      borderRadius: 1.25,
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

                {short && (
                  <Alert severity="warning" sx={{ mt: 0.75, py: 0.4 }} icon={<WarningAmberRoundedIcon fontSize="small" />}>
                    Estimasi stok gudang tidak mencukupi (dibutuhkan <b>{calc.baseQty} pcs</b>, tersedia <b>{p.stok} pcs</b>). Pesanan <b>tetap dapat diajukan</b> — peringatan lunak.
                  </Alert>
                )}
              </CardContent>
            </Card>
          );
        }) : <EmptyState message="Produk tidak ditemukan." />}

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
      <StepHeader title="Review Pesanan" onBack={() => setDraft((d) => ({ ...d, step: 'items' }))} step={2} />

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
          <Typography fontWeight={700} fontSize={13}>{outlet?.nama_outlet || outlet?.nama}</Typography>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75, fontSize: 9.5 }}>
            {outlet?.alamat}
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
                      {calc.validQty} {calc.uom.value} × {formatRupiah(calc.uom.price)}
                      {calc.uom.pcsPerUnit > 1 ? ` (base_qty: ${calc.baseQty} pcs)` : ` (${calc.baseQty} pcs)`}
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
                  <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{formatRupiah(draftSummary.grossSubtotal)}</Typography>
                </Stack>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ fontSize: 11 }}>
                  <Typography variant="body2" color="warning.dark">Total Diskon Item</Typography>
                  <Typography variant="body2" color="warning.dark" fontWeight={600} sx={{ whiteSpace: 'nowrap' }}>
                    -{formatRupiah(draftSummary.discTotal)}
                  </Typography>
                </Stack>
              </>
            )}
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ fontSize: 11 }}>
              <Typography variant="body2" color="text.secondary">Subtotal Bersih</Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{formatRupiah(draftSummary.subtotal)}</Typography>
            </Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ fontSize: 11 }}>
              <Typography variant="body2" color="text.secondary">PPN {Math.round(TAX_RATE * 100)}%</Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{formatRupiah(draftSummary.tax)}</Typography>
            </Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ fontSize: 11.5 }}>
              <Typography variant="body2" fontWeight={800}>TOTAL</Typography>
              <Typography variant="body2" fontWeight={800} color="primary" sx={{ whiteSpace: 'nowrap' }}>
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
              select
              label="Metode Pembayaran *"
              value={metode}
              onChange={(e) => setMetode(e.target.value)}
              size="small"
            >
              {ORDER_PAYMENT_METHODS.map((m) => (
                <MenuItem key={m.value} value={m.value}>
                  {m.label}
                </MenuItem>
              ))}
            </TextField>

            {metodeKey === 'transfer' &&
              (banks.length ? (
                <TextField
                  select
                  label="Rekening Bank Tujuan *"
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value)}
                  helperText="Rekening resmi perusahaan untuk transfer pelanggan."
                  size="small"
                  SelectProps={{
                    MenuProps: { PaperProps: { sx: { maxHeight: 250 } } },
                  }}
                >
                  {banks.map((b) => (
                    <MenuItem key={b.id} value={String(b.id)}>
                      <Box>
                        <Typography variant="body2" fontWeight={600} sx={{ fontSize: 11.5 }}>
                          {b.nama}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10 }}>
                          {b.noRekening} {b.atasNama ? `— a.n. ${b.atasNama}` : ''}
                        </Typography>
                      </Box>
                    </MenuItem>
                  ))}
                </TextField>
              ) : (
                <Alert severity="warning" sx={{ fontSize: 11 }}>
                  Belum ada rekening bank perusahaan aktif di Master Data Bank.
                </Alert>
              ))}

            {metodeKey === 'termin' && (
              <TextField
                select
                label="Jatuh Tempo (Termin) *"
                value={terminHari}
                onChange={(e) => setTerminHari(e.target.value)}
                size="small"
              >
                {ORDER_TERMIN_DAYS.map((d) => (
                  <MenuItem key={d} value={String(d)}>
                    Termin {d} hari
                  </MenuItem>
                ))}
              </TextField>
            )}

            {metodeKey === 'cicilan' && (
              <Alert severity="info" sx={{ fontSize: 11 }}>
                Metode Cicilan: rincian kesepakatan cicilan dapat dicantumkan pada catatan pesanan.
              </Alert>
            )}

            {metodeKey === 'konsinyasi' && (
              <Alert severity="info" sx={{ fontSize: 11 }}>
                Metode Konsinyasi: barang titipan — penagihan dilakukan berkala mengikuti hasil stock-take audit.
              </Alert>
            )}
          </Stack>
        </CardContent>
      </Card>

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
          <TextField
            label="Catatan (opsional, maks 255)"
            multiline
            minRows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            inputProps={{ maxLength: 255 }}
            size="small"
          />
        </CardContent>
      </Card>

      <Typography variant="caption" color="text.secondary" align="center" sx={{ fontSize: 10 }}>
        Nomor order unik digenerate otomatis oleh sistem. Tombol terkunci saat penyimpanan — mencegah order ganda.
      </Typography>

      <BottomBar
        itemCount={draftSummary.totalUnits}
        total={draftSummary.total}
        actionLabel="Simpan & Ajukan"
        onClick={submitOrder}
        disabled={!draftSummary.validItemCount || draftSummary.hasError}
        loading={submitting}
      />
    </Stack>
  );
}