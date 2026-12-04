import { useCallback, useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';

import AddBusinessRoundedIcon from '@mui/icons-material/AddBusinessRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import MyLocationRoundedIcon from '@mui/icons-material/MyLocationRounded';
import PhotoCameraRoundedIcon from '@mui/icons-material/PhotoCameraRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import TrackChangesRoundedIcon from '@mui/icons-material/TrackChangesRounded';
import WifiOffRoundedIcon from '@mui/icons-material/WifiOffRounded';

import AuditDetailDialog from '../../components/mobile/AuditDetailDialogMobile';
import EmptyState from '../../components/mobile/EmptyStateMobile';
import { useAuth } from '../../store/AuthContext';
import { useSync } from '../../store/SyncContext';
import { useToast } from '../../components/ui/ToastProvider';
import { todayISO, nowStamp } from '../../utils/helpers';
import {
  CHECK_OPTIONS,
  auditScore,
  buildChecklistSnapshot,
  findSubmittedAudit,
  getActiveAuditTemplate,
  getOutletProductRefStock,
  getOutletStockHealth,
  formatStockMovement,
} from '../../utils/auditUtils';
import { readFileAsDataURL } from '../../utils/files';
import { addWatermark } from '../../utils/watermark';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { fetchReferenceList } from '../../hooks/useApiResource';

const FILTERS_AUDIT = [
  { v: 'all', l: 'Semua' },
  { v: 'pending', l: 'Belum Terselesaikan' },
  { v: 'done', l: 'Selesai' },
];

const FILTERS_PROSPECT = [
  { v: 'all', l: 'Semua' },
  { v: 'Prospek', l: 'Prospek' },
  { v: 'Cold Lead', l: 'Cold Lead' },
  { v: 'Warm Lead', l: 'Warm Lead' },
  { v: 'Hot Lead', l: 'Hot Lead' },
];

const scoreColor = (s) => (s >= 75 ? 'success' : s >= 50 ? 'warning' : 'error');

function PageHeaderBack({ title, caption, onBack, right }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1}>
      <IconButton onClick={onBack} aria-label="Kembali" sx={{ bgcolor: 'action.hover' }}>
        <ArrowBackRoundedIcon />
      </IconButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={800} noWrap sx={{ fontSize: 14 }}>{title}</Typography>
        {caption && <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 10 }}>{caption}</Typography>}
      </Box>
      {right}
    </Stack>
  );
}

function SubmitBar({ ready, actionLabel, statusText, onClick, loading }) {
  return (
    <Box onClick={ready && !loading ? onClick : undefined} sx={{
      position: 'fixed', bottom: 84, left: '50%', transform: 'translateX(-50%)',
      width: 'calc(100% - 32px)', maxWidth: 398,
      bgcolor: ready ? 'primary.main' : 'action.disabledBackground',
      color: ready ? '#fff' : 'text.disabled',
      borderRadius: 1, px: 1.5, py: 1,
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      cursor: ready && !loading ? 'pointer' : 'default', zIndex: 1150, boxShadow: 4,
    }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography fontWeight={800} fontSize={12} noWrap>{loading ? 'Mengirim…' : actionLabel}</Typography>
        <Typography variant="caption" sx={{ opacity: 0.9, fontSize: 10.5 }} noWrap>{statusText}</Typography>
      </Box>
      {!loading && <ArrowForwardRoundedIcon fontSize="small" />}
    </Box>
  );
}

const emptyLeadForm = (defaultAreaId = '', defaultCatId = '') => ({
  nama: '',
  pemilik: '',
  telepon: '',
  alamat: '',
  area_id: defaultAreaId ? String(defaultAreaId) : '',
  kategori_id: defaultCatId ? String(defaultCatId) : '',
  lat: '',
  lng: '',
  foto: [],
  catatan: '',
});

export default function AuditMobile() {
  const { user } = useAuth();
  const { online, enqueue, queue } = useSync();
  const { toast } = useToast();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [serverData, setServerData] = useState({
    sales: [],
    kategori_prospek: [],
    areas: [],
    audit_templates: [],
    outlets: [],
    rute_kunjungan: [],
    produk: [],
    audit_survey: [],
    prospek: [],
  });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        salesList,
        catList,
        areaList,
        tplList,
        outletList,
        visitList,
        prodList,
        auditList,
        prospekList,
      ] = await Promise.all([
        fetchReferenceList('sales').catch(() => []),
        fetchReferenceList('kategori_prospek').catch(() => []),
        fetchReferenceList('areas').catch(() => []),
        fetchReferenceList('audit_templates').catch(() => []),
        fetchReferenceList('outlets').catch(() => []),
        fetchReferenceList('rute_kunjungan').catch(() => []),
        fetchReferenceList('produk').catch(() => []),
        fetchReferenceList('audit').catch(() => []),
        fetchReferenceList('prospek').catch(() => []),
      ]);

      setServerData({
        sales: salesList,
        kategori_prospek: catList,
        areas: areaList,
        audit_templates: tplList,
        outlets: outletList,
        rute_kunjungan: visitList,
        produk: prodList,
        audit_survey: auditList,
        prospek: prospekList,
      });
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memuat data audit & prospek dari server.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const dbSnapshot = {
    ...serverData,
    sync_queue: Array.isArray(queue) ? queue : [],
  };

  const salesProfile = (serverData.sales || []).find((s) => String(s.id) === String(user.sales_id));
  const activeCategories = (serverData.kategori_prospek || []).filter((c) => (c.status || 'active') === 'active');
  const activeAreas = (serverData.areas || []).filter((a) => (a.status || 'active') === 'active');
  const activeTemplate = getActiveAuditTemplate(dbSnapshot);
  const questions = activeTemplate.pertanyaan || activeTemplate.questions || [];

  const [homeTab, setHomeTab] = useState(() => (
    searchParams.get('tab') === 'prospect' ? 'prospect' : 'audit'
  ));
  const [draft, setDraft] = useState(() => {
    const initOutletId = location.state?.outlet_id ?? location.state?.outletId;
    if (initOutletId) {
      return { step: 'form', outlet_id: initOutletId, answers: {}, stocks: {}, foto: [], catatan: '' };
    }
    if (searchParams.get('new') === '1' && searchParams.get('tab') === 'prospect') {
      return { step: 'new_lead' };
    }
    return null;
  });

  const [leadForm, setLeadForm] = useState(() =>
    emptyLeadForm(salesProfile?.area_id || activeAreas[0]?.id, activeCategories[0]?.id)
  );
  const [leadErr, setLeadErr] = useState({});
  const [locLoading, setLocLoading] = useState(false);

  const [outletSearch, setOutletSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [detailId, setDetailId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [cameraErr, setCameraErr] = useState('');
  const [auditFilter, setAuditFilter] = useState('all');
  const [prospectFilter, setProspectFilter] = useState('all');

  useEffect(() => {
    if (loading) return;
    setLeadForm((prev) => ({
      ...prev,
      area_id: prev.area_id || (salesProfile?.area_id ? String(salesProfile.area_id) : (activeAreas[0]?.id ? String(activeAreas[0].id) : '')),
      kategori_id: prev.kategori_id || (activeCategories[0]?.id ? String(activeCategories[0].id) : ''),
    }));
  }, [loading, salesProfile, activeAreas, activeCategories]);

  useEffect(() => {
    const tParam = searchParams.get('tab');
    const newParam = searchParams.get('new');
    if (tParam === 'prospect') {
      setHomeTab('prospect');
      if (newParam === '1') {
        setLeadForm(emptyLeadForm(salesProfile?.area_id || activeAreas[0]?.id, activeCategories[0]?.id));
        setLeadErr({});
        setDraft({ step: 'new_lead' });
        setSearchParams({ tab: 'prospect' }, { replace: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const outlet = (serverData.outlets || []).find((o) => String(o.id) === String(draft?.outlet_id));
  const step = draft ? (draft.step === 'form' && !outlet && !loading ? 'outlet' : draft.step) : null;

  const outlets = (serverData.outlets || []).filter((o) => {
    const q = outletSearch.trim().toLowerCase();
    return (o.status || 'active') === 'active' && (!q || (o.nama || '').toLowerCase().includes(q) || (o.alamat || '').toLowerCase().includes(q));
  });
  const ckOutlets = new Set(
    (serverData.rute_kunjungan || [])
      .filter((c) => String(c.sales_id) === String(user.sales_id) && c.tanggal === todayISO())
      .map((c) => String(c.outlet_id))
  );
  const products = (serverData.produk || [])
    .map((p) => ({
      ...p,
      stok: Array.isArray(p.stok_gudang) && p.stok_gudang.length > 0
        ? p.stok_gudang.reduce((sum, sg) => sum + (Number(sg.stok ?? sg.stok_tercatat) || 0), 0)
        : Number(p.stok ?? 0),
      satuan: p.satuan_dasar?.kode_satuan || p.satuan || 'pcs',
    }))
    .filter((p) => {
      const q = productSearch.trim().toLowerCase();
      return (p.status || 'active') === 'active' && (!q || (p.nama || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q));
    });

  const myAudits = (serverData.audit_survey || [])
    .filter((a) => String(a.sales_id) === String(user.sales_id))
    .filter((a) => auditFilter === 'all' || a.status === auditFilter)
    .slice()
    .reverse();

  const queuedLeads = (dbSnapshot.sync_queue || [])
    .filter((q) => q.kind === 'prospect' && String(q.payload?.sales_id) === String(user.sales_id))
    .map((q) => ({ ...q.payload, id: `q_${q.id}`, _queued: true }));

  const myProspects = [
    ...queuedLeads,
    ...(serverData.prospek || []).filter((p) => String(p.sales_id) === String(user.sales_id)).slice().reverse(),
  ].filter((p) => prospectFilter === 'all' || p.status === prospectFilter);

  const outletName = (id) => (serverData.outlets || []).find((o) => String(o.id) === String(id))?.nama || '-';
  const areaName = (id) => (serverData.areas || []).find((a) => String(a.id) === String(id))?.nama || '-';
  const catOf = (id) => (serverData.kategori_prospek || []).find((c) => String(c.id) === String(id));

  const isQuestionAnswered = (q, idx) => {
    const val = draft?.answers?.[q.id || String(idx)];
    if (q.type === 'text') return String(val ?? '').trim().length > 0;
    return val !== undefined && val !== null && val !== '';
  };

  const requiredQuestions = questions.filter((q) => q.required !== false);
  const answeredRequiredCount = requiredQuestions.filter((q) => {
    const idx = questions.indexOf(q);
    return isQuestionAnswered(q, idx);
  }).length;
  const totalAnsweredCount = questions.filter((q, idx) => isQuestionAnswered(q, idx)).length;

  const stockCount = Object.keys(draft?.stocks || {}).length;
  const liveChecklist = buildChecklistSnapshot(questions, draft?.answers || {});
  const liveScore = auditScore(liveChecklist);
  const canSubmit = answeredRequiredCount === requiredQuestions.length && stockCount > 0 && !submitting;

  const removePhoto = (idx) => setDraft((d) => ({ ...d, foto: d.foto.filter((_, i) => i !== idx) }));

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readFileAsDataURL(file, async (url, err) => {
      if (err || !url) { setCameraErr(err || 'Gagal membaca berkas.'); return; }
      setCameraErr('');
      const lastCk = [...(serverData.rute_kunjungan || [])].reverse().find(
        (c) => String(c.sales_id) === String(user.sales_id) && String(c.outlet_id) === String(draft.outlet_id) && c.tanggal === todayISO()
      );
      const coords = lastCk && lastCk.lat != null && lastCk.lng != null
        ? `${Number(lastCk.lat).toFixed(5)}, ${Number(lastCk.lng).toFixed(5)}`
        : `${outlet?.lat || '-'}, ${outlet?.lng || '-'}`;
      const marked = await addWatermark(url, [
        `Sales: ${user.nama}`,
        `Outlet: ${outlet?.nama || '-'}`,
        `Waktu: ${nowStamp()} WIB`,
        `GPS: ${coords}`,
      ]);
      setDraft((d) => ({ ...d, foto: [...d.foto, marked].slice(0, 3) }));
    });
    e.target.value = '';
  };

  const submitAudit = async () => {
    if (!canSubmit || !outlet) return;
    if (findSubmittedAudit(dbSnapshot, draft.outlet_id)) {
      toast('Audit outlet ini sudah terkirim hari ini — form terkunci.', 'warning');
      return;
    }
    setSubmitting(true);

    const checklist = buildChecklistSnapshot(questions, draft.answers || {});
    const skor = auditScore(checklist);
    const stocks = Object.entries(draft.stocks).map(([pid, actual]) => {
      const p = (serverData.produk || []).find((x) => String(x.id) === String(pid));
      if (!p) return null;
      const refStock = getOutletProductRefStock(dbSnapshot, draft.outlet_id, p.id);
      const actualNum = Number(actual);
      const health = getOutletStockHealth(actualNum);
      return {
        produk_id: Number(p.id),
        nama_produk: p.nama,
        stok_sistem: refStock,
        stok_aktual: actualNum,
        selisih: refStock === null ? 0 : actualNum - refStock,
        status_stok: health.key,
      };
    }).filter(Boolean);

    const t = todayISO();
    const payload = {
      nomor_audit: `AUD-${t.replace(/-/g, '')}-${String(
        (serverData.audit_survey || []).length + 1 + (dbSnapshot.sync_queue || []).filter((x) => x.kind === 'audit').length
      ).padStart(3, '0')}`,
      tanggal: t,
      waktu: nowStamp().slice(11, 16) || '09:00',
      sales_id: Number(user.sales_id),
      outlet_id: Number(draft.outlet_id),
      template_id: activeTemplate.id,
      template_kode: activeTemplate.kode || 'TPL-AUD-001',
      template_nama: activeTemplate.nama,
      template_versi: 1,
      checklist,
      answers: checklist.map((ans) => ({
        pertanyaan_id: ans.id,
        pertanyaan_teks: ans.label,
        tipe_jawaban: ans.type,
        jawaban: String(ans.answer ?? ''),
        skor_poin: ans.points ?? 0,
        bobot: ans.weight ?? 1,
      })),
      skor,
      stocks,
      foto: draft.foto,
      catatan: draft.catatan.trim(),
      status: 'submitted',
    };

    if (!online) {
      enqueue('audit', payload);
      toast('Anda sedang offline. Data & foto audit disimpan di perangkat dan tersinkron otomatis saat koneksi pulih.', 'warning', 5500);
      setDraft(null);
      setSubmitting(false);
      return;
    }

    try {
      const res = await apiRequest('/v1/audit', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const rec = res?.data ?? res;
      await loadData();
      toast(res?.message || `Audit ${rec?.nomor_audit || payload.nomor_audit} tersimpan — skor ${skor}/100.`, 'success');
      setDraft(null);
      if (rec?.id) setDetailId(rec.id);
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menyimpan hasil audit ke server.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openNewLeadForm = () => {
    setCameraErr('');
    setLeadErr({});
    setLeadForm(emptyLeadForm(salesProfile?.area_id || activeAreas[0]?.id, activeCategories[0]?.id));
    setDraft({ step: 'new_lead' });
  };

  const captureLeadGps = () => {
    if (!navigator.geolocation) {
      toast('Perangkat/browser tidak mendukung Geolocation GPS.', 'warning');
      return;
    }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLeadForm((f) => ({ ...f, lat: String(lat), lng: String(lng) }));
        setLeadErr((e) => ({ ...e, coords: '' }));

        if (online) {
          try {
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id`
            );
            if (res.ok) {
              const data = await res.json();
              if (data?.display_name) {
                setLeadForm((f) => ({
                  ...f,
                  alamat: f.alamat.trim() ? f.alamat : data.display_name.slice(0, 200),
                }));
              }
            }
          } catch {
            /* Abaikan jika jaringan lambat */
          }
        }
        setLocLoading(false);
        toast('Titik koordinat GPS toko prospek berhasil dikunci.', 'success');
      },
      () => {
        const fallbackArea = (serverData.areas || []).find((a) => String(a.id) === String(leadForm.area_id || salesProfile?.area_id));
        if (fallbackArea?.lat && fallbackArea?.lng) {
          setLeadForm((f) => ({
            ...f,
            lat: String(fallbackArea.lat),
            lng: String(fallbackArea.lng),
          }));
          toast('Izin GPS browser ditolak — menggunakan koordinat referensi Area Kerja.', 'info');
        } else {
          toast('Gagal mengambil lokasi GPS. Pastikan izin lokasi diaktifkan.', 'warning');
        }
        setLocLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleLeadPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readFileAsDataURL(file, async (url, err) => {
      if (err || !url) { setCameraErr(err || 'Gagal membaca foto.'); return; }
      setCameraErr('');
      const coords = leadForm.lat && leadForm.lng ? `${leadForm.lat}, ${leadForm.lng}` : 'Belum dikunci';
      const marked = await addWatermark(url, [
        `Prospek Baru: ${leadForm.nama.trim() || 'Toko Lapangan'}`,
        `Sales: ${user.nama}`,
        `Waktu: ${nowStamp()} WIB`,
        `GPS: ${coords}`,
      ]);
      setLeadForm((f) => ({ ...f, foto: [...f.foto, marked].slice(0, 2) }));
    });
    e.target.value = '';
  };

  const submitNewLead = async () => {
    const errs = {};
    const cleanPhone = leadForm.telepon.replace(/\D/g, '');
    if (!leadForm.nama.trim()) errs.nama = 'Nama toko prospek wajib diisi.';
    if (!leadForm.kategori_id) errs.kategori_id = 'Kategori prospek wajib dipilih dari Master Data.';
    if (!leadForm.pemilik.trim()) errs.pemilik = 'Nama pemilik / PIC toko wajib diisi.';
    if (!cleanPhone || cleanPhone.length < 10 || cleanPhone.length > 15) {
      errs.telepon = 'Nomor telepon wajib berupa 10–15 digit angka.';
    }
    if (!leadForm.area_id) errs.area_id = 'Area kerja wajib dipilih.';
    if (!leadForm.alamat.trim()) errs.alamat = 'Alamat lengkap toko prospek wajib diisi.';

    const dup = (serverData.prospek || []).find(
      (p) =>
        (p.nama || '').trim().toLowerCase() === leadForm.nama.trim().toLowerCase() &&
        String(p.area_id) === String(leadForm.area_id)
    );
    if (dup) errs.nama = 'Toko prospek dengan nama ini sudah terdaftar di area kerja tersebut.';

    setLeadErr(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    const latNum = leadForm.lat !== '' ? Number(leadForm.lat) : null;
    const lngNum = leadForm.lng !== '' ? Number(leadForm.lng) : null;

    const payload = {
      nama: leadForm.nama.trim(),
      pemilik: leadForm.pemilik.trim(),
      telepon: cleanPhone,
      alamat: leadForm.alamat.trim(),
      area_id: Number(leadForm.area_id),
      sales_id: Number(user.sales_id),
      kategori_id: Number(leadForm.kategori_id),
      status: 'Prospek',
      sumber: 'mobile_sales',
      tanggal: todayISO(),
      lat: Number.isFinite(latNum) ? latNum : null,
      lng: Number.isFinite(lngNum) ? lngNum : null,
      foto: leadForm.foto,
      catatan: leadForm.catatan.trim(),
    };

    if (!online) {
      enqueue('prospect', payload);
      toast('Offline: Prospek baru disimpan di antrean lokal dan disinkronkan saat online.', 'warning', 5000);
      setSubmitting(false);
      setHomeTab('prospect');
      setDraft(null);
      return;
    }

    try {
      const res = await apiRequest('/v1/prospek', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await loadData();
      toast(res?.message || `Toko prospek "${payload.nama}" berhasil didaftarkan.`, 'success');
      setHomeTab('prospect');
      setDraft(null);
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal mendaftarkan prospek baru ke server.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'new_lead') {
    const selectedCat = catOf(leadForm.kategori_id);
    const leadReady = Boolean(
      leadForm.nama.trim() &&
      leadForm.kategori_id &&
      leadForm.pemilik.trim() &&
      leadForm.telepon.trim() &&
      leadForm.area_id &&
      leadForm.alamat.trim()
    ) && !submitting;

    return (
      <Stack spacing={1.25} sx={{ pb: 7 }}>
        <PageHeaderBack
          title="Akuisisi Prospek Baru"
          caption="Pendaftaran calon pelanggan baru di lapangan (BR-MD-LEAD-002)"
          onBack={() => setDraft(null)}
        />

        {!online && (
          <Alert severity="warning" icon={<WifiOffRoundedIcon fontSize="small" />} sx={{ fontSize: 11 }}>
            Mode <b>Offline</b> — data prospek baru akan disimpan di antrean lokal dan disinkronkan saat online.
          </Alert>
        )}

        <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
          <CardHeader title="1 · Identitas & Klasifikasi Awal" titleTypographyProps={{ fontSize: 12, fontWeight: 700 }} />
          <CardContent sx={{ pt: 0 }}>
            <Stack spacing={1.25}>
              <TextField
                size="small"
                label="Nama Toko / Prospek Baru *"
                placeholder="mis. Toko Berkah Mandiri"
                value={leadForm.nama}
                onChange={(e) => { setLeadForm((f) => ({ ...f, nama: e.target.value })); setLeadErr((p) => ({ ...p, nama: '' })); }}
                error={!!leadErr.nama}
                helperText={leadErr.nama || ''}
                inputProps={{ maxLength: 100 }}
                fullWidth
              />

              <TextField
                select
                size="small"
                label="Kategori Prospek (Master Data) *"
                value={leadForm.kategori_id}
                onChange={(e) => { setLeadForm((f) => ({ ...f, kategori_id: e.target.value })); setLeadErr((p) => ({ ...p, kategori_id: '' })); }}
                error={!!leadErr.kategori_id}
                helperText={leadErr.kategori_id || (selectedCat?.deskripsi ? `${selectedCat.deskripsi}` : 'Pilih tingkat potensi toko prospek')}
                fullWidth
              >
                {activeCategories.length ? activeCategories.map((c) => (
                  <MenuItem key={c.id} value={String(c.id)}>
                    {c.nama}{c.prioritas ? ` — Prioritas ${c.prioritas}` : ''}
                  </MenuItem>
                )) : (
                  <MenuItem value="" disabled>Master Kategori Prospek belum tersedia</MenuItem>
                )}
              </TextField>

              <TextField
                size="small"
                label="Nama Pemilik / PIC Toko *"
                placeholder="mis. Bpk. Hendra"
                value={leadForm.pemilik}
                onChange={(e) => { setLeadForm((f) => ({ ...f, pemilik: e.target.value })); setLeadErr((p) => ({ ...p, pemilik: '' })); }}
                error={!!leadErr.pemilik}
                helperText={leadErr.pemilik || ''}
                inputProps={{ maxLength: 100 }}
                fullWidth
              />

              <TextField
                size="small"
                label="No. Telepon / WhatsApp *"
                placeholder="0812xxxxxxxx"
                value={leadForm.telepon}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d+]/g, '');
                  setLeadForm((f) => ({ ...f, telepon: digits }));
                  setLeadErr((p) => ({ ...p, telepon: '' }));
                }}
                error={!!leadErr.telepon}
                helperText={leadErr.telepon || '10–15 digit angka aktif'}
                inputProps={{ maxLength: 15, inputMode: 'tel' }}
                fullWidth
              />
            </Stack>
          </CardContent>
        </Card>

        <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
          <CardHeader title="2 · Lokasi & Titik GPS Toko" titleTypographyProps={{ fontSize: 12, fontWeight: 700 }} />
          <CardContent sx={{ pt: 0 }}>
            <Stack spacing={1}>
              <TextField
                select
                size="small"
                label="Area Kerja *"
                value={leadForm.area_id}
                onChange={(e) => { setLeadForm((f) => ({ ...f, area_id: e.target.value })); setLeadErr((p) => ({ ...p, area_id: '' })); }}
                error={!!leadErr.area_id}
                helperText={leadErr.area_id || ''}
                fullWidth
              >
                {activeAreas.map((a) => (
                  <MenuItem key={a.id} value={String(a.id)}>{a.nama}</MenuItem>
                ))}
              </TextField>

              <Button
                variant="outlined"
                onClick={captureLeadGps}
                disabled={locLoading}
                startIcon={locLoading ? <CircularProgress size={16} /> : <MyLocationRoundedIcon />}
                sx={{ justifyContent: 'flex-start', textTransform: 'none', fontWeight: 700, fontSize: 11 }}
              >
                {locLoading
                  ? 'Mengambil titik GPS & alamat…'
                  : (leadForm.lat && leadForm.lng
                    ? `GPS Terkunci (${leadForm.lat}, ${leadForm.lng}) — Perbarui`
                    : 'Ambil Titik GPS & Isi Alamat Otomatis')}
              </Button>

              <TextField
                size="small"
                label="Alamat Lengkap Toko *"
                placeholder="Nama jalan, nomor ruko/toko, kelurahan…"
                multiline
                minRows={2}
                value={leadForm.alamat}
                onChange={(e) => { setLeadForm((f) => ({ ...f, alamat: e.target.value })); setLeadErr((p) => ({ ...p, alamat: '' })); }}
                error={!!leadErr.alamat}
                helperText={leadErr.alamat || ''}
                inputProps={{ maxLength: 200 }}
                fullWidth
              />
            </Stack>
          </CardContent>
        </Card>

        <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
          <CardHeader title={`3 · Foto Depan Toko & Catatan (${leadForm.foto.length}/2)`} titleTypographyProps={{ fontSize: 12, fontWeight: 700 }} />
          <CardContent sx={{ pt: 0 }}>
            <Stack spacing={1}>
              <Box>
                <input hidden id="lead-cam" type="file" accept="image/*" capture="environment" onChange={handleLeadPhoto} />
                <label htmlFor="lead-cam">
                  <Button component="span" size="small" variant="outlined" startIcon={<PhotoCameraRoundedIcon />} disabled={leadForm.foto.length >= 2} sx={{ fontSize: 11 }}>
                    Foto Tampak Depan Toko
                  </Button>
                </label>
                {cameraErr && <Typography variant="caption" display="block" sx={{ mt: 0.5, fontSize: 10 }}>{cameraErr}</Typography>}
              </Box>

              {leadForm.foto.length > 0 && (
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 0.75 }}>
                  {leadForm.foto.map((ph, i) => (
                    <Box key={i} sx={{ position: 'relative', aspectRatio: '4/3', borderRadius: 1, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
                      <Box component="img" src={ph} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <IconButton
                        size="small"
                        onClick={() => setLeadForm((f) => ({ ...f, foto: f.foto.filter((_, idx) => idx !== i) }))}
                        sx={{ position: 'absolute', top: 4, right: 4, bgcolor: 'rgba(15,23,42,0.65)', color: '#fff' }}
                      >
                        <CloseRoundedIcon sx={{ fontSize: 14 }} />
                      </IconButton>
                    </Box>
                  ))}
                </Box>
              )}

              <TextField
                size="small"
                label="Catatan Potensi / Minat Produk"
                placeholder="mis. Berminat paket minuman kemasan & sembako, minta dikunjungi pekan depan"
                multiline
                minRows={2}
                value={leadForm.catatan}
                onChange={(e) => setLeadForm((f) => ({ ...f, catatan: e.target.value }))}
                inputProps={{ maxLength: 255 }}
                fullWidth
              />
            </Stack>
          </CardContent>
        </Card>

        <SubmitBar
          ready={leadReady}
          loading={submitting}
          actionLabel="Daftarkan Prospek Baru"
          statusText={selectedCat ? `Kategori: ${selectedCat.nama} • PIC: ${user.nama}` : 'Lengkapi kolom bertanda *'}
          onClick={submitNewLead}
        />
      </Stack>
    );
  }

  if (!step) {
    return (
      <Stack spacing={1.25}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="body2" fontWeight={800} sx={{ fontSize: 14 }} noWrap>Audit &amp; Prospek</Typography>
          {homeTab === 'audit' ? (
            <Button
              variant="contained"
              size="small"
              startIcon={<FactCheckRoundedIcon fontSize="small" />}
              onClick={() => setDraft({ step: 'outlet', answers: {}, stocks: {}, foto: [], catatan: '' })}
              sx={{ fontSize: 11 }}
            >
              Mulai Audit
            </Button>
          ) : (
            <Button
              variant="contained"
              size="small"
              color="primary"
              startIcon={<AddBusinessRoundedIcon fontSize="small" />}
              onClick={openNewLeadForm}
              sx={{ fontSize: 11 }}
            >
              Prospek Baru
            </Button>
          )}
        </Stack>

        <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
          <Tabs
            value={homeTab}
            onChange={(_, v) => setHomeTab(v)}
            variant="fullWidth"
            sx={{ minHeight: 40 }}
          >
            <Tab
              value="audit"
              icon={<FactCheckRoundedIcon fontSize="small" />}
              iconPosition="start"
              label={`Audit Toko (${myAudits.length})`}
              sx={{ minHeight: 40, textTransform: 'none', fontWeight: 700, fontSize: 11.5 }}
            />
            <Tab
              value="prospect"
              icon={<TrackChangesRoundedIcon fontSize="small" />}
              iconPosition="start"
              label={`Prospek Baru (${myProspects.length})`}
              sx={{ minHeight: 40, textTransform: 'none', fontWeight: 700, fontSize: 11.5 }}
            />
          </Tabs>
        </Card>

        {loading ? (
          <Box sx={{ py: 5, textAlign: 'center' }}><CircularProgress size={26} /></Box>
        ) : homeTab === 'audit' ? (
          <>
            <Stack direction="row" spacing={0.5} sx={{ overflowX: 'auto', pb: 0.5 }}>
              {FILTERS_AUDIT.map((f) => (
                <Chip
                  key={f.v}
                  label={f.l}
                  size="small"
                  clickable
                  color={auditFilter === f.v ? 'primary' : 'default'}
                  variant={auditFilter === f.v ? 'filled' : 'outlined'}
                  onClick={() => setAuditFilter(f.v)}
                  sx={{ fontSize: '0.65rem', borderRadius: 1 }}
                />
              ))}
            </Stack>
            {myAudits.length ? myAudits.map((a) => (
              <Card
                key={a.id}
                elevation={0}
                onClick={() => setDetailId(a.id)}
                sx={{ cursor: 'pointer', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
              >
                <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography fontWeight={700} fontSize={12}>{a.outlet?.nama || outletName(a.outlet_id)}</Typography>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Chip size="small" color={scoreColor(a.skor)} variant="outlined" label={`${a.skor}/100`} sx={{ borderRadius: 1 }} />
                    </Stack>
                  </Stack>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ fontSize: 9.5 }}>
                    {a.nomor_audit} • {a.tanggal} • {a.foto?.length || 0} foto
                  </Typography>
                </CardContent>
              </Card>
            )) : <EmptyState message="Belum ada laporan audit." />}
          </>
        ) : (
          <>
            <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
              <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: 11 }}>
                  Temukan toko potensial yang belum terdaftar saat kunjungan lapangan? Daftarkan sebagai <b>Prospek Baru (New Lead)</b> beserta kategori potensi untuk ditindaklanjuti bersama Supervisor.
                </Typography>
              </CardContent>
            </Card>

            <Stack direction="row" spacing={0.5} sx={{ overflowX: 'auto', pb: 0.5 }}>
              {FILTERS_PROSPECT.map((f) => (
                <Chip
                  key={f.v}
                  label={f.l}
                  size="small"
                  clickable
                  color={prospectFilter === f.v ? 'primary' : 'default'}
                  variant={prospectFilter === f.v ? 'filled' : 'outlined'}
                  onClick={() => setProspectFilter(f.v)}
                  sx={{ fontSize: '0.65rem', borderRadius: 1 }}
                />
              ))}
            </Stack>

            {myProspects.length ? myProspects.map((p) => {
              const cat = catOf(p.kategori_id);
              return (
                <Card key={p.id} elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                  <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={0.75}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography fontWeight={700} fontSize={12} noWrap>{p.nama}</Typography>
                        <Typography variant="caption" color="text.secondary" display="block" noWrap sx={{ fontSize: 9.5 }}>
                          {p.pemilik || '-'} • {p.telepon || '-'} • {areaName(p.area_id)}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                        {p._queued && <Chip size="small" color="warning" label="Antrean Offline" sx={{ height: 18, fontSize: 10, borderRadius: 1 }} />}
                        {cat && <Chip size="small" color="primary" variant="outlined" label={cat.nama} sx={{ height: 18, fontSize: 10, borderRadius: 1 }} />}
                      </Stack>
                    </Stack>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, fontSize: 9.5 }}>
                      {p.alamat || '-'}
                    </Typography>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 0.6 }}>
                      <Chip size="small" label={p.status || 'Prospek'} sx={{ height: 18, fontSize: 10, borderRadius: 1 }} />
                      {p.lat && p.lng && (
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', fontSize: 9.5 }}>
                          GPS: {Number(p.lat).toFixed(4)}, {Number(p.lng).toFixed(4)}
                        </Typography>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              );
            }) : (
              <EmptyState message="Belum ada toko prospek yang Anda daftarkan." />
            )}
          </>
        )}

        <AuditDetailDialog open={!!detailId} auditId={detailId} onClose={() => setDetailId(null)} onChanged={loadData} />
      </Stack>
    );
  }

  if (step === 'outlet') {
    return (
      <Stack spacing={1.25}>
        <PageHeaderBack
          title="Pilih Outlet Audit"
          caption={`Form Aktif: ${activeTemplate.nama}`}
          onBack={() => setDraft(null)}
        />
        <TextField
          label="Cari outlet…"
          value={outletSearch}
          onChange={(e) => setOutletSearch(e.target.value)}
          InputProps={{ startAdornment: (<InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment>) }}
          size="small"
        />
        {loading ? (
          <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={24} /></Box>
        ) : outlets.length ? outlets.map((o) => {
          const done = findSubmittedAudit(dbSnapshot, o.id);
          return (
            <Card
              key={o.id}
              elevation={0}
              onClick={() => (
                done
                  ? setDetailId(done.id)
                  : (ckOutlets.has(String(o.id))
                    ? setDraft({ step: 'form', outlet_id: o.id, answers: {}, stocks: {}, foto: [], catatan: '' })
                    : toast('Outlet belum check-in hari ini — buka halaman Rute (menu bawah) untuk check-in terlebih dahulu.', 'warning'))
              )}
              sx={{
                cursor: 'pointer',
                borderRadius: 1,
                border: '1px solid',
                borderColor: 'divider',
                opacity: done ? 0.75 : 1,
              }}
            >
              <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 }, display: 'flex', gap: 1, alignItems: 'center' }}>
                <Avatar variant="rounded" sx={{ bgcolor: 'primary.light', color: 'primary.dark', width: 36, height: 36, borderRadius: 1 }}>
                  <StorefrontRoundedIcon fontSize="small" />
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography fontWeight={700} fontSize={12} noWrap>{o.nama}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 9.5 }}>{o.alamat}</Typography>
                </Box>
                {done && <Chip size="small" color="success" icon={<LockRoundedIcon fontSize="small" />} label="Sudah diaudit" sx={{ borderRadius: 1 }} />}
                {!done && !ckOutlets.has(String(o.id)) && <Chip size="small" color="warning" variant="outlined" label="Belum Check-In" sx={{ fontSize: '0.65rem', borderRadius: 1 }} />}
              </CardContent>
            </Card>
          );
        }) : <EmptyState message="Outlet tidak ditemukan." />}

        <AuditDetailDialog open={!!detailId} auditId={detailId} onClose={() => setDetailId(null)} onChanged={loadData} />
      </Stack>
    );
  }

  if (loading && !outlet) {
    return <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress size={26} /></Box>;
  }

  const locked = findSubmittedAudit(dbSnapshot, outlet.id);

  if (locked) {
    return (
      <Stack spacing={1.5}>
        <PageHeaderBack title="Audit Terkunci" caption={outlet.nama} onBack={() => setDraft(null)} />
        <Alert
          severity="warning"
          icon={<LockRoundedIcon fontSize="small" />}
          action={<Button size="small" onClick={() => setDetailId(locked.id)} sx={{ fontSize: 11 }}>Lihat Hasil</Button>}
          sx={{ fontSize: 11 }}
        >
          Outlet <b>{outlet.nama}</b> sudah diaudit hari ini — form <b>terkunci</b> untuk mencegah data ganda.
        </Alert>
        <AuditDetailDialog open={!!detailId} auditId={detailId} onClose={() => setDetailId(null)} onChanged={loadData} />
      </Stack>
    );
  }

  const setAnswer = (key, val) => {
    setDraft((d) => ({ ...d, answers: { ...(d.answers || {}), [key]: val } }));
  };

  return (
    <Stack spacing={1.25} sx={{ pb: 6 }}>
      <PageHeaderBack
        title="Audit — Form Kunjungan"
        caption={`${outlet.nama}`}
        onBack={() => setDraft(null)}
        right={<Chip size="small" color={scoreColor(liveScore)} variant="outlined" label={`Skor ${liveScore}/100`} sx={{ borderRadius: 1 }} />}
      />

      {!online && (
        <Alert severity="warning" icon={<WifiOffRoundedIcon fontSize="small" />} sx={{ fontSize: 11 }}>
          Anda sedang <b>offline</b> — data &amp; foto akan disimpan lokal di perangkat dan tersinkron otomatis saat koneksi pulih.
        </Alert>
      )}

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardHeader
          title={`1 · ${activeTemplate.nama} — ${totalAnsweredCount}/${questions.length}`}
          subheader={activeTemplate.deskripsi || undefined}
          titleTypographyProps={{ fontSize: 12, fontWeight: 700 }}
          subheaderTypographyProps={{ fontSize: 10 }}
        />
        <CardContent sx={{ pt: 0 }}>
          {questions.map((q, i) => {
            const qKey = q.id || String(i);
            const curVal = draft.answers?.[qKey] ?? null;
            const type = q.type || 'scale_3';

            return (
              <Box key={qKey} sx={{ mb: 1.25 }}>
                <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5, fontSize: 11.5 }}>
                  {i + 1}. {q.label}
                  {q.required !== false && <Box component="span" sx={{ color: 'error.main' }}> *</Box>}
                  {Number(q.weight) > 1 && (
                    <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.75, fontSize: 10 }}>
                      (Bobot {q.weight}x)
                    </Typography>
                  )}
                </Typography>

                {type === 'scale_3' && (
                  <ToggleButtonGroup
                    exclusive
                    fullWidth
                    size="small"
                    value={curVal}
                    onChange={(_, v) => v != null && setAnswer(qKey, v)}
                  >
                    {CHECK_OPTIONS.map((o) => (
                      <ToggleButton key={o.v} value={o.v} sx={{ py: 0.4, fontSize: 11 }}>{o.l}</ToggleButton>
                    ))}
                  </ToggleButtonGroup>
                )}

                {type === 'yes_no' && (
                  <ToggleButtonGroup
                    exclusive
                    fullWidth
                    size="small"
                    value={curVal}
                    onChange={(_, v) => v != null && setAnswer(qKey, v)}
                  >
                    <ToggleButton value="yes" sx={{ py: 0.4, fontSize: 11 }}>Ya (Sesuai)</ToggleButton>
                    <ToggleButton value="no" sx={{ py: 0.4, fontSize: 11 }}>Tidak</ToggleButton>
                  </ToggleButtonGroup>
                )}

                {type === 'scale_5' && (
                  <ToggleButtonGroup
                    exclusive
                    fullWidth
                    size="small"
                    value={curVal}
                    onChange={(_, v) => v != null && setAnswer(qKey, v)}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <ToggleButton key={n} value={n} sx={{ py: 0.4, fontSize: 11 }}>{n}</ToggleButton>
                    ))}
                  </ToggleButtonGroup>
                )}

                {type === 'text' && (
                  <TextField
                    size="small"
                    fullWidth
                    placeholder="Tulis hasil pengamatan singkat…"
                    value={curVal || ''}
                    onChange={(e) => setAnswer(qKey, e.target.value)}
                    inputProps={{ maxLength: 200 }}
                  />
                )}
              </Box>
            );
          })}
        </CardContent>
      </Card>

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardHeader title="2 · Stock-Take (Stok Aktual di Toko)" titleTypographyProps={{ fontSize: 12, fontWeight: 700 }} />
        <CardContent sx={{ pt: 0 }}>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75, fontSize: 10 }}>
            Hitung fisik sisa produk kita di rak/etalase toko ini (dalam pcs). Wajib isi minimal 1 produk. Terisi: {stockCount} produk.
          </Typography>
          <TextField
            label="Cari produk / SKU…"
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            sx={{ mb: 0.75 }}
            size="small"
            InputProps={{ startAdornment: (<InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment>) }}
          />
          {products.length ? products.map((p) => {
            const actual = draft.stocks[p.id] ?? '';
            const refStock = getOutletProductRefStock(dbSnapshot, draft.outlet_id, p.id);
            const actualNum = actual === '' ? null : Number(actual);
            const health = actualNum !== null ? getOutletStockHealth(actualNum) : null;
            return (
              <Box key={p.id} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, py: 0.6, borderBottom: '1px dashed', borderColor: 'divider' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={600} noWrap sx={{ fontSize: 11.5 }}>{p.nama}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: 9.5 }}>
                    {refStock !== null ? `Riwayat toko: ${refStock} pcs` : 'Riwayat toko: Belum ada (Stok Awal)'} • Gudang kita: {p.stok} pcs {p.pcs_per_unit > 1 ? ` • 1 ${p.satuan} = ${p.pcs_per_unit} pcs` : ''}
                  </Typography>
                </Box>
                <TextField
                  type="number"
                  placeholder="Aktual"
                  value={actual}
                  sx={{ width: 80 }}
                  size="small"
                  onChange={(e) => setDraft((d) => {
                    const stocks = { ...d.stocks };
                    if (e.target.value === '') delete stocks[p.id];
                    else stocks[p.id] = Math.max(0, Math.floor(Number(e.target.value) || 0));
                    return { ...d, stocks };
                  })}
                  inputProps={{ min: 0, style: { textAlign: 'center', fontSize: 11 } }}
                />
                {actualNum !== null && health && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, alignItems: 'flex-end' }}>
                    <Chip size="small" color={health.color} variant={health.key === 'ok' ? 'outlined' : 'filled'} label={health.label} sx={{ fontSize: '0.65rem', borderRadius: 1 }} />
                    {refStock !== null && (
                      <Typography variant="caption" color="text.secondary" fontSize={9.5} sx={{ textAlign: 'right' }}>
                        {formatStockMovement({ stok_sistem: refStock, stok_aktual: actualNum })}
                      </Typography>
                    )}
                  </Box>
                )}
              </Box>
            );
          }) : (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', py: 1, fontSize: 10.5 }}>
              Produk tidak ditemukan.
            </Typography>
          )}
        </CardContent>
      </Card>

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardHeader title={`3 · Foto Bukti Kunjungan — ${draft.foto.length}/3`} titleTypographyProps={{ fontSize: 12, fontWeight: 700 }} />
        <CardContent sx={{ pt: 0 }}>
          <input hidden id="audit-cam" type="file" accept="image/*" capture="environment" onChange={handlePhoto} />
          <label htmlFor="audit-cam">
            <Button component="span" variant="outlined" startIcon={<PhotoCameraRoundedIcon />} disabled={draft.foto.length >= 3} sx={{ fontSize: 11 }}>
              Ambil Foto (Kamera Langsung)
            </Button>
          </label>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, mb: 0.75, fontSize: 9.5 }}>
            Wajib kamera langsung — galeri/Camera Roll ditolak. Watermark waktu + GPS otomatis diterapkan. Maks 3 × 2MB.
          </Typography>
          {cameraErr && <Typography variant="caption" color="error" sx={{ display: 'block', mb: 0.75, fontSize: 10 }}>{cameraErr}</Typography>}
          {draft.foto.length > 0 && (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0.75 }}>
              {draft.foto.map((ph, i) => (
                <Box key={i} sx={{ position: 'relative', aspectRatio: '1', borderRadius: 1, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
                  <Box component="img" src={ph} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <IconButton
                    size="small"
                    onClick={() => removePhoto(i)}
                    sx={{ position: 'absolute', top: 4, right: 4, bgcolor: 'rgba(15,23,42,0.6)', color: '#fff' }}
                  >
                    <CloseRoundedIcon sx={{ fontSize: 14 }} />
                  </IconButton>
                </Box>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardHeader title="4 · Catatan Kendala (maks 500)" titleTypographyProps={{ fontSize: 12, fontWeight: 700 }} />
        <CardContent sx={{ pt: 0 }}>
          <TextField
            label="mis. toko tutup sementara / POSM usai"
            multiline
            minRows={2}
            value={draft.catatan}
            onChange={(e) => setDraft((d) => ({ ...d, catatan: e.target.value }))}
            inputProps={{ maxLength: 500 }}
            size="small"
          />
        </CardContent>
      </Card>

      <SubmitBar
        ready={canSubmit}
        loading={submitting}
        actionLabel="Kirim Hasil Audit"
        statusText={canSubmit
          ? `Skor ${liveScore}/100`
          : `Wajib ${answeredRequiredCount}/${requiredQuestions.length} • stok: ${stockCount} produk`}
        onClick={submitAudit}
      />

      <AuditDetailDialog open={!!detailId} auditId={detailId} onClose={() => setDetailId(null)} onChanged={loadData} />
    </Stack>
  );
}