import { useCallback, useEffect, useMemo, useState } from 'react';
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
  { v: 'submitted', l: 'Selesai' },
];

const FILTERS_PROSPECT = [
  { v: 'all', l: 'Semua' },
  { v: 'Prospek', l: 'Prospek' },
  { v: 'Cold Lead', l: 'Cold Lead' },
  { v: 'Warm Lead', l: 'Warm Lead' },
  { v: 'Hot Lead', l: 'Hot Lead' },
];

const DEFAULT_QUESTIONS = [
  { id: 'q1', label: 'Kebersihan & kerapian rak display produk', type: 'scale_3', required: true, weight: 1 },
  { id: 'q2', label: 'Ketersediaan & pemasangan materi promosi (POSM)', type: 'scale_3', required: true, weight: 1 },
  { id: 'q3', label: 'Penempatan produk di area strategis (eye-level)', type: 'scale_3', required: true, weight: 1 },
  { id: 'q4', label: 'Kondisi kemasan & tanggal kedaluwarsa (FEFO)', type: 'scale_3', required: true, weight: 1 },
];

const scoreColor = (s) => (s >= 75 ? 'success' : s >= 50 ? 'warning' : 'error');

function isRecordActive(status) {
  if (status === undefined || status === null || status === '') return true;
  if (typeof status === 'boolean') return status;
  if (typeof status === 'number') return status === 1;
  return ['active', 'aktif', '1', 'true', 'ya'].includes(String(status).toLowerCase().trim());
}

/* Kolom tinyint(1) dari MySQL bisa datang sebagai true/false, 1/0, atau '1'/'0' */
const isTruthyFlag = (v) => v === true || v === 1 || v === '1';
const isFalsyFlag = (v) => v === false || v === 0 || v === '0';

/**
 * Samakan nilai audit_questions.tipe_jawaban dari database dengan 4 tipe yang dikenali form
 * dan auditUtils: scale_3, yes_no, scale_5, text. Tipe yang tidak dikenal jatuh ke scale_3
 * supaya tombol jawaban tetap tampil, dan nilai aslinya dicatat di console untuk dicek.
 */
const KNOWN_TYPES = ['scale_3', 'yes_no', 'scale_5', 'text'];
const warnedTypes = new Set();

function normalizeQuestionType(rawType) {
  const t = String(rawType ?? '').toLowerCase().trim().replace(/[\s\-/]+/g, '_');
  if (KNOWN_TYPES.includes(t)) return t;
  if (['skala_3', 'skala', 'scale', 'kondisi', 'pilihan_ganda', 'multiple_choice', 'radio', 'pilihan', 'dropdown', 'select'].includes(t)) return 'scale_3';
  if (['ya_tidak', 'ya_atau_tidak', 'boolean', 'bool', 'yn', 'checkbox', 'checklist'].includes(t)) return 'yes_no';
  if (['skala_5', 'rating', 'angka', 'number', 'numeric', 'skor'].includes(t)) return 'scale_5';
  if (['teks', 'isian', 'essay', 'uraian', 'catatan', 'keterangan', 'deskripsi', 'string', 'textarea'].includes(t)) return 'text';
  if (!warnedTypes.has(t)) {
    warnedTypes.add(t);
    // eslint-disable-next-line no-console
    console.warn(`[Audit] tipe_jawaban "${rawType}" tidak dikenali, dipakai scale_3. Samakan di Form Builder atau tambahkan di normalizeQuestionType.`);
  }
  return 'scale_3';
}

const numOrNull = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

const pickField = (obj, ...keys) => {
  for (const k of keys) {
    if (obj?.[k] !== undefined && obj?.[k] !== null) return obj[k];
  }
  return undefined;
};

/**
 * Susun answers sesuai AuditSurveyRequest: { question_id, jawaban_teks, skor_diperoleh }.
 * skor_diperoleh (kolom integer) dibagi proporsional ke bobot x nilai tiap jawaban,
 * sehingga jumlah seluruh poin = skor akhir skala 100 yang tampil di layar.
 * Membaca nama field lama maupun baru dari buildChecklistSnapshot (item/type/answer/score/weight
 * atau tipe_pertanyaan/bobot/jawaban_teks/skor_diperoleh).
 */
function buildAnswerPayload(checklist, questions, totalScore) {
  const rows = checklist
    .map((c, idx) => {
      const qObj = questions[idx];
      const qid = Number(qObj?.dbQuestionId ?? c?.question_id);
      const type = pickField(c, 'tipe_pertanyaan', 'type') || qObj?.type || 'scale_3';
      const weight = Number(pickField(c, 'bobot', 'weight') ?? qObj?.weight) || 1;
      const raw = Number(pickField(c, 'skor_diperoleh', 'score')) || 0;
      return {
        qid: Number.isFinite(qid) && qid > 0 ? qid : null,
        text: String(pickField(c, 'jawaban_teks', 'answerLabel', 'answer') ?? '-'),
        weighted: type === 'text' ? 0 : Math.max(0, raw) * weight,
      };
    })
    .filter((r) => r.qid);

  const sumWeighted = rows.reduce((s, r) => s + r.weighted, 0);
  const target = Math.round(Number(totalScore) || 0);

  let assigned = 0;
  const out = rows.map((r) => {
    const pts = sumWeighted > 0 ? Math.round((r.weighted / sumWeighted) * target) : 0;
    assigned += pts;
    return { question_id: r.qid, jawaban_teks: r.text, skor_diperoleh: pts };
  });

  // Koreksi selisih pembulatan agar jumlah poin tepat sama dengan skor akhir
  const diff = target - assigned;
  if (diff !== 0 && sumWeighted > 0 && out.length > 0) {
    const bestIdx = rows.reduce((best, r, i) => (r.weighted > rows[best].weighted ? i : best), 0);
    out[bestIdx].skor_diperoleh = Math.max(0, out[bestIdx].skor_diperoleh + diff);
  }

  return out;
}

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
  name: '',
  owner: '',
  phone: '',
  address: '',
  areaId: defaultAreaId ? String(defaultAreaId) : '',
  categoryId: defaultCatId ? String(defaultCatId) : '',
  lat: '',
  lng: '',
  photos: [],
  note: '',
});

export default function AuditMobile() {
  const { user } = useAuth();
  const { online, enqueue } = useSync();
  const { toast } = useToast();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [serverData, setServerData] = useState({
    audits: [],
    prospects: [],
    outlets: [],
    sales: [],
    areas: [],
    categories: [],
    products: [],
    checkins: [],
    templates: [],
  });
  const [loading, setLoading] = useState(true);

  const [homeTab, setHomeTab] = useState(() => (
    searchParams.get('tab') === 'prospect' ? 'prospect' : 'audit'
  ));
  const [draft, setDraft] = useState(() => {
    if (location.state?.outletId) {
      return { step: 'form', outletId: location.state.outletId, answers: {}, stocks: {}, photos: [], note: '' };
    }
    if (searchParams.get('new') === '1' && searchParams.get('tab') === 'prospect') {
      return { step: 'new_lead' };
    }
    return null;
  });

  const [leadForm, setLeadForm] = useState(() => emptyLeadForm());
  const [leadErr, setLeadErr] = useState({});
  const [locLoading, setLocLoading] = useState(false);

  const [outletSearch, setOutletSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [detailId, setDetailId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [cameraErr, setCameraErr] = useState('');
  const [auditFilter, setAuditFilter] = useState('all');
  const [prospectFilter, setProspectFilter] = useState('all');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        auditList,
        prospectList,
        outletList,
        salesList,
        areaList,
        catList,
        prodList,
        visitList,
        tplList,
      ] = await Promise.all([
        fetchReferenceList('audit-surveys').catch(() => []),
        fetchReferenceList('prospek').catch(() => []),
        fetchReferenceList('outlet').catch(() => []),
        fetchReferenceList('sales').catch(() => []),
        fetchReferenceList('area-kerja').catch(() => []),
        fetchReferenceList('kategori-prospek').catch(() => []),
        fetchReferenceList('produk').catch(() => []),
        fetchReferenceList('rute-kunjungan').catch(() => []),
        fetchReferenceList('audit-templates').catch(() => []),
      ]);

      setServerData({
        audits: auditList,
        prospects: prospectList,
        outlets: outletList,
        sales: salesList,
        areas: areaList,
        categories: catList,
        products: prodList,
        checkins: visitList,
        templates: tplList,
      });
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memuat data audit dari server.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const salesId = user?.sales_id ?? user?.salesId;
  const salesProfile = useMemo(
    () => serverData.sales.find((s) => String(s.id) === String(salesId)),
    [serverData.sales, salesId]
  );
  const activeCategories = useMemo(
    () => serverData.categories.filter((c) => isRecordActive(c.status)),
    [serverData.categories]
  );
  const activeAreas = useMemo(
    () => serverData.areas.filter((a) => isRecordActive(a.status)),
    [serverData.areas]
  );

  /* Template aktif dari server (audit_form_templates + audit_questions) */
  const activeTemplate = useMemo(() => {
    const list = serverData.templates;
    const hasFlag = list.some((t) => t.is_active !== undefined && t.is_active !== null);
    const found =
      (hasFlag
        ? list.find((t) => isTruthyFlag(t.is_active))
        : list.find((t) => isRecordActive(t.status))) || list[0];

    const rawQ = (found?.questions || found?.pertanyaan || []).filter(
      (q) => q.is_active === undefined || q.is_active === null || !isFalsyFlag(q.is_active)
    );

    if (Array.isArray(rawQ) && rawQ.length > 0) {
      return {
        id: found.id,
        code: found.kode_template || found.code || `TPL-AUD-${found.id}`,
        name: found.judul_form || found.nama_template || found.name || 'Audit Display & Stock-Take',
        description: found.deskripsi || found.description || '',
        isFallback: false,
        questions: rawQ.map((q, idx) => {
          const mandatoryFlag = q.is_mandatory ?? q.wajib ?? q.required;
          const numericId = Number(q.id);
          return {
            id: q.id || `q_${idx}`,
            dbQuestionId: Number.isFinite(numericId) && numericId > 0 ? numericId : null,
            label: q.pertanyaan || q.teks_pertanyaan || q.label || `Pertanyaan ${idx + 1}`,
            type: normalizeQuestionType(q.tipe_jawaban || q.type),
            required: mandatoryFlag === undefined || mandatoryFlag === null ? true : !isFalsyFlag(mandatoryFlag),
            weight: Number(q.bobot_nilai ?? q.bobot ?? q.weight) || 1,
            bobot: Number(q.bobot_nilai ?? q.bobot ?? q.weight) || 1,
          };
        }),
      };
    }
    return {
      id: found?.id || 1,
      code: 'TPL-AUD-001',
      name: 'Audit Display & Stock-Take',
      description: '',
      isFallback: true,
      questions: DEFAULT_QUESTIONS,
    };
  }, [serverData.templates]);

  const questions = activeTemplate.questions;

  // Tangani query parameter ?tab=prospect&new=1 tanpa memicu loop render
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
  }, [searchParams, setSearchParams, salesProfile?.area_id, activeAreas, activeCategories]);

  const outlet = serverData.outlets.find((o) => String(o.id) === String(draft?.outletId));
  const step = draft ? (draft.step === 'form' && !outlet && !loading ? 'outlet' : draft.step) : null;

  const outlets = serverData.outlets
    .map((o) => ({
      ...o,
      name: o.nama_outlet || o.nama || o.name || '-',
      address: o.alamat || o.address || '-',
    }))
    .filter((o) => {
      const q = outletSearch.trim().toLowerCase();
      return isRecordActive(o.status) && (!q || o.name.toLowerCase().includes(q) || o.address.toLowerCase().includes(q));
    });

  const ckOutlets = new Set(
    serverData.checkins
      .filter((c) => {
        const cDate = String(c.tanggal_rute || c.tanggal || c.date || '').slice(0, 10);
        return String(c.sales_id ?? c.salesId) === String(salesId) && cDate === todayISO();
      })
      .map((c) => String(c.outlet_id ?? c.outletId))
  );

  /* Koordinat kunjungan: titik check-in hari ini, cadangan titik outlet */
  const coordsFor = (outletId) => {
    const t = todayISO();
    const ck = [...serverData.checkins].reverse().find(
      (c) =>
        String(c.sales_id ?? c.salesId) === String(salesId) &&
        String(c.outlet_id ?? c.outletId) === String(outletId) &&
        String(c.tanggal_rute || c.tanggal || c.date || '').slice(0, 10) === t
    );
    const o = serverData.outlets.find((x) => String(x.id) === String(outletId));
    return {
      lat: numOrNull(ck?.latitude_checkin ?? ck?.lat ?? o?.latitude ?? o?.lat),
      lng: numOrNull(ck?.longitude_checkin ?? ck?.lng ?? o?.longitude ?? o?.lng),
    };
  };

  const products = serverData.products
    .map((p) => ({
      ...p,
      name: p.nama_produk || p.nama || p.name || '-',
      stock: Array.isArray(p.stok_gudang) && p.stok_gudang.length > 0
        ? p.stok_gudang.reduce((sum, sg) => sum + (Number(sg.stok ?? sg.stok_tercatat) || 0), 0)
        : Number(p.stok ?? p.stock ?? 0),
      unit: p.satuan_dasar?.kode_satuan || p.satuan || p.unit || 'pcs',
      pcsPerUnit: Number(p.pcs_per_unit || p.isi_per_box) || 1,
    }))
    .filter((p) => {
      const q = productSearch.trim().toLowerCase();
      return isRecordActive(p.status) && (!q || p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q));
    });

  const myAudits = serverData.audits
    .filter((a) => String(a.sales_id ?? a.salesId) === String(salesId))
    .filter((a) => {
      if (auditFilter === 'all') return true;
      const st = String(a.status_audit || a.status || 'submitted').toLowerCase();
      if (auditFilter === 'done' || auditFilter === 'submitted') return ['submitted', 'done', 'selesai', 'approved'].includes(st);
      return st === auditFilter;
    })
    .slice()
    .reverse();

  const myProspects = serverData.prospects
    .filter((p) => String(p.sales_id ?? p.salesId) === String(salesId))
    .filter((p) => prospectFilter === 'all' || (p.status || 'Prospek') === prospectFilter)
    .slice()
    .reverse();

  const outletName = (a) => {
    if (a?.outlet?.nama_outlet || a?.outlet?.nama) return a.outlet.nama_outlet || a.outlet.nama;
    const found = serverData.outlets.find((o) => String(o.id) === String(a?.outlet_id ?? a?.outletId ?? a));
    return found?.nama_outlet || found?.nama || found?.name || '-';
  };

  const areaName = (id) => {
    const found = serverData.areas.find((a) => String(a.id) === String(id));
    return found?.nama_area || found?.nama || found?.name || '-';
  };

  const catOf = (id) => {
    const found = serverData.categories.find((c) => String(c.id) === String(id));
    if (!found) return null;
    return { ...found, name: found.nama_kategori || found.nama || found.name };
  };

  const findSubmittedToday = (outletId) => {
    const today = todayISO();
    return serverData.audits.find((a) => {
      const aDate = String(a.waktu_audit || a.tanggal_audit || a.tanggal || a.date || '').slice(0, 10);
      return String(a.outlet_id ?? a.outletId) === String(outletId) && aDate === today;
    }) || null;
  };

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

  const removePhoto = (idx) => setDraft((d) => ({ ...d, photos: d.photos.filter((_, i) => i !== idx) }));

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readFileAsDataURL(file, async (url, err) => {
      if (err || !url) { setCameraErr(err || 'Gagal membaca berkas.'); return; }
      setCameraErr('');
      const { lat, lng } = coordsFor(draft.outletId);
      const coords = `${Number(lat ?? 0).toFixed(5)}, ${Number(lng ?? 0).toFixed(5)}`;
      const outLabel = outlet?.nama_outlet || outlet?.nama || outlet?.name || '-';
      const marked = await addWatermark(url, [
        `Sales: ${user.nama || user.name || '-'}`,
        `Outlet: ${outLabel}`,
        `Waktu: ${nowStamp()} WIB`,
        `GPS: ${coords}`,
      ]);
      setDraft((d) => ({ ...d, photos: [...d.photos, marked].slice(0, 3) }));
    });
    e.target.value = '';
  };

  const submitAudit = async () => {
    if (!canSubmit) return;
    if (findSubmittedToday(draft.outletId)) {
      toast('Audit outlet ini sudah terkirim hari ini — form terkunci.', 'warning');
      return;
    }

    const checklist = buildChecklistSnapshot(questions, draft.answers || {});
    const score = auditScore(checklist);
    const answers = buildAnswerPayload(checklist, questions, score);

    if (activeTemplate.isFallback || answers.length === 0) {
      toast('Template audit dari server belum tersedia atau tidak punya pertanyaan aktif. Hubungi Admin.', 'error');
      return;
    }

    setSubmitting(true);

    const stocks = Object.entries(draft.stocks).map(([pid, actual]) => {
      const p = products.find((x) => String(x.id) === String(pid));
      if (!p) return null;
      const actualNum = Number(actual);
      const health = getOutletStockHealth(actualNum);
      return {
        produk_id: Number(p.id),
        stok_fisik: actualNum,          // kolom audit_stock_take.stok_fisik
        stok_aktual: actualNum,         // alias untuk request yang memakai nama ini
        stok_sistem: 0,
        selisih: 0,
        keterangan: String(health.label || '').slice(0, 100),
      };
    }).filter(Boolean);

    const t = todayISO();
    const auditNo = `AUD-${t.replace(/-/g, '')}-${String(serverData.audits.length + 1).padStart(3, '0')}`;
    const { lat, lng } = coordsFor(draft.outletId);

    const payload = {
      template_id: Number(activeTemplate.id),
      sales_id: Number(salesId),
      outlet_id: Number(draft.outletId),
      waktu_audit: `${t} ${new Date().toTimeString().slice(0, 8)}`,
      total_skor: score,
      foto_bukti: draft.photos[0] || null,
      latitude: lat,
      longitude: lng,
      catatan: draft.note.trim() || null,
      answers,
      stock_takes: stocks,
    };

    if (!online) {
      enqueue('audit', payload);
      toast('Anda sedang offline. Data & foto audit disimpan di perangkat dan tersinkron otomatis saat koneksi pulih.', 'warning', 5500);
      setDraft(null);
      setSubmitting(false);
      return;
    }

    try {
      const res = await apiRequest('/v1/audit-surveys', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const rec = res?.data ?? res;
      await loadData();
      toast(`Audit ${rec?.nomor_audit || auditNo} tersimpan — skor ${Math.round(Number(rec?.total_skor ?? score))}/100.`, 'success');
      setDraft(null);
      if (rec?.id) setDetailId(rec.id);
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menyimpan laporan audit ke server.'), 'error');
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
                  address: f.address.trim() ? f.address : data.display_name.slice(0, 200),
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
        const fallbackArea = serverData.areas.find((a) => String(a.id) === String(leadForm.areaId || salesProfile?.area_id));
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
        `Prospek Baru: ${leadForm.name.trim() || 'Toko Lapangan'}`,
        `Sales: ${user.nama || user.name || '-'}`,
        `Waktu: ${nowStamp()} WIB`,
        `GPS: ${coords}`,
      ]);
      setLeadForm((f) => ({ ...f, photos: [...f.photos, marked].slice(0, 2) }));
    });
    e.target.value = '';
  };

  const submitNewLead = async () => {
    const errs = {};
    const cleanPhone = leadForm.phone.replace(/\D/g, '');
    if (!leadForm.name.trim()) errs.name = 'Nama toko prospek wajib diisi.';
    if (!leadForm.categoryId) errs.categoryId = 'Kategori prospek wajib dipilih dari Master Data.';
    if (!leadForm.owner.trim()) errs.owner = 'Nama pemilik / PIC toko wajib diisi.';
    if (!cleanPhone || cleanPhone.length < 10 || cleanPhone.length > 15) {
      errs.phone = 'Nomor telepon wajib berupa 10–15 digit angka.';
    }
    if (!leadForm.areaId) errs.areaId = 'Area kerja wajib dipilih.';
    if (!leadForm.address.trim()) errs.address = 'Alamat lengkap toko prospek wajib diisi.';

    const dup = serverData.prospects.find(
      (p) =>
        (p.nama_prospek || p.nama || '').trim().toLowerCase() === leadForm.name.trim().toLowerCase() &&
        String(p.area_id) === String(leadForm.areaId)
    );
    if (dup) errs.name = 'Toko prospek dengan nama ini sudah terdaftar di area kerja tersebut.';

    setLeadErr(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    const latNum = leadForm.lat !== '' ? Number(leadForm.lat) : null;
    const lngNum = leadForm.lng !== '' ? Number(leadForm.lng) : null;

    const payload = {
      nama_prospek: leadForm.name.trim(),
      nama: leadForm.name.trim(),
      nama_pemilik: leadForm.owner.trim(),
      pemilik: leadForm.owner.trim(),
      telepon: cleanPhone,
      alamat: leadForm.address.trim(),
      area_id: Number(leadForm.areaId),
      sales_id: Number(salesId),
      kategori_id: Number(leadForm.categoryId),
      status: 'Prospek',
      sumber: 'mobile_sales',
      tanggal: todayISO(),
      lat: Number.isFinite(latNum) ? latNum : null,
      lng: Number.isFinite(lngNum) ? lngNum : null,
      foto: leadForm.photos,
      catatan: leadForm.note.trim() || null,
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
      await apiRequest('/v1/prospek', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await loadData();
      toast(`Toko prospek "${payload.nama_prospek}" berhasil didaftarkan.`, 'success');
      setHomeTab('prospect');
      setDraft(null);
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal mendaftarkan prospek baru.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'new_lead') {
    const selectedCat = catOf(leadForm.categoryId);
    const leadReady = Boolean(
      leadForm.name.trim() &&
      leadForm.categoryId &&
      leadForm.owner.trim() &&
      leadForm.phone.trim() &&
      leadForm.areaId &&
      leadForm.address.trim()
    ) && !submitting;

    return (
      <Stack spacing={1.25} sx={{ pb: 7 }}>
        <PageHeaderBack
          title="Akuisisi Prospek Baru"
          caption="Pendaftaran calon pelanggan baru di lapangan"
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
                value={leadForm.name}
                onChange={(e) => { setLeadForm((f) => ({ ...f, name: e.target.value })); setLeadErr((p) => ({ ...p, name: '' })); }}
                error={!!leadErr.name}
                helperText={leadErr.name || ''}
                inputProps={{ maxLength: 100 }}
                fullWidth
              />

              <TextField
                select
                size="small"
                label="Kategori Prospek (Master Data) *"
                value={leadForm.categoryId}
                onChange={(e) => { setLeadForm((f) => ({ ...f, categoryId: e.target.value })); setLeadErr((p) => ({ ...p, categoryId: '' })); }}
                error={!!leadErr.categoryId}
                helperText={leadErr.categoryId || (selectedCat?.deskripsi ? `${selectedCat.deskripsi}` : 'Pilih tingkat potensi toko prospek')}
                fullWidth
              >
                {activeCategories.length ? activeCategories.map((c) => (
                  <MenuItem key={c.id} value={String(c.id)}>
                    {c.nama_kategori || c.nama}
                  </MenuItem>
                )) : (
                  <MenuItem value="" disabled>Master Kategori Prospek belum tersedia</MenuItem>
                )}
              </TextField>

              <TextField
                size="small"
                label="Nama Pemilik / PIC Toko *"
                placeholder="mis. Bpk. Hendra"
                value={leadForm.owner}
                onChange={(e) => { setLeadForm((f) => ({ ...f, owner: e.target.value })); setLeadErr((p) => ({ ...p, owner: '' })); }}
                error={!!leadErr.owner}
                helperText={leadErr.owner || ''}
                inputProps={{ maxLength: 100 }}
                fullWidth
              />

              <TextField
                size="small"
                label="No. Telepon / WhatsApp *"
                placeholder="0812xxxxxxxx"
                value={leadForm.phone}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d+]/g, '');
                  setLeadForm((f) => ({ ...f, phone: digits }));
                  setLeadErr((p) => ({ ...p, phone: '' }));
                }}
                error={!!leadErr.phone}
                helperText={leadErr.phone || '10–15 digit angka aktif'}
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
                value={leadForm.areaId}
                onChange={(e) => { setLeadForm((f) => ({ ...f, areaId: e.target.value })); setLeadErr((p) => ({ ...p, areaId: '' })); }}
                error={!!leadErr.areaId}
                helperText={leadErr.areaId || ''}
                fullWidth
              >
                {activeAreas.map((a) => (
                  <MenuItem key={a.id} value={String(a.id)}>{a.nama_area || a.nama}</MenuItem>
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
                value={leadForm.address}
                onChange={(e) => { setLeadForm((f) => ({ ...f, address: e.target.value })); setLeadErr((p) => ({ ...p, address: '' })); }}
                error={!!leadErr.address}
                helperText={leadErr.address || ''}
                inputProps={{ maxLength: 200 }}
                fullWidth
              />
            </Stack>
          </CardContent>
        </Card>

        <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
          <CardHeader title={`3 · Foto Depan Toko & Catatan (${leadForm.photos.length}/2)`} titleTypographyProps={{ fontSize: 12, fontWeight: 700 }} />
          <CardContent sx={{ pt: 0 }}>
            <Stack spacing={1}>
              <Box>
                <input hidden id="lead-cam" type="file" accept="image/*" capture="environment" onChange={handleLeadPhoto} />
                <label htmlFor="lead-cam">
                  <Button component="span" size="small" variant="outlined" startIcon={<PhotoCameraRoundedIcon />} disabled={leadForm.photos.length >= 2} sx={{ fontSize: 11 }}>
                    Foto Tampak Depan Toko
                  </Button>
                </label>
                {cameraErr && <Typography variant="caption" display="block" sx={{ mt: 0.5, fontSize: 10 }}>{cameraErr}</Typography>}
              </Box>

              {leadForm.photos.length > 0 && (
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 0.75 }}>
                  {leadForm.photos.map((ph, i) => (
                    <Box key={i} sx={{ position: 'relative', aspectRatio: '4/3', borderRadius: 1, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
                      <Box component="img" src={ph} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <IconButton
                        size="small"
                        onClick={() => setLeadForm((f) => ({ ...f, photos: f.photos.filter((_, idx) => idx !== i) }))}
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
                value={leadForm.note}
                onChange={(e) => setLeadForm((f) => ({ ...f, note: e.target.value }))}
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
          statusText={selectedCat ? `Kategori: ${selectedCat.name} • PIC: ${user.nama || user.name || '-'}` : 'Lengkapi kolom bertanda *'}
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
              onClick={() => setDraft({ step: 'outlet', answers: {}, stocks: {}, photos: [], note: '' })}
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
            {myAudits.length ? myAudits.map((a) => {
              const skor = Math.round(Number(a.total_skor ?? a.skor_kepatuhan ?? a.skor) || 0);
              const rawFoto = a.foto_bukti ?? a.foto;
              const fotoCount = Array.isArray(rawFoto) ? rawFoto.length : rawFoto ? 1 : 0;
              return (
                <Card
                  key={a.id}
                  elevation={0}
                  onClick={() => setDetailId(a.id)}
                  sx={{ cursor: 'pointer', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
                >
                  <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography fontWeight={700} fontSize={12}>{outletName(a)}</Typography>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <Chip size="small" color={scoreColor(skor)} variant="outlined" label={`${skor}/100`} sx={{ borderRadius: 1 }} />
                      </Stack>
                    </Stack>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ fontSize: 9.5 }}>
                      {a.nomor_audit || `#AUD-${a.id}`} • {String(a.waktu_audit || a.tanggal_audit || a.tanggal || '-').slice(0, 10)} • {fotoCount} foto
                    </Typography>
                  </CardContent>
                </Card>
              );
            }) : <EmptyState message="Belum ada laporan audit." />}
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
                        <Typography fontWeight={700} fontSize={12} noWrap>{p.nama_prospek || p.nama}</Typography>
                        <Typography variant="caption" color="text.secondary" display="block" noWrap sx={{ fontSize: 9.5 }}>
                          {p.nama_pemilik || p.pemilik || '-'} • {p.telepon || '-'} • {areaName(p.area_id)}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                        {cat && <Chip size="small" color="primary" variant="outlined" label={cat.name} sx={{ height: 18, fontSize: 10, borderRadius: 1 }} />}
                      </Stack>
                    </Stack>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, fontSize: 9.5 }}>
                      {p.alamat || '-'}
                    </Typography>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 0.6 }}>
                      <Chip size="small" label={p.status || 'Prospek'} sx={{ height: 18, fontSize: 10, borderRadius: 1 }} />
                      {p.lat && p.lng && (
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: 9.5 }}>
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

        <AuditDetailDialog open={!!detailId} auditId={detailId} onClose={() => setDetailId(null)} onSaved={loadData} />
      </Stack>
    );
  }

  if (step === 'outlet') {
    return (
      <Stack spacing={1.25}>
        <PageHeaderBack
          title="Pilih Outlet Audit"
          caption={`Form Aktif: ${activeTemplate.name}`}
          onBack={() => setDraft(null)}
        />
        <TextField
          label="Cari outlet…"
          value={outletSearch}
          onChange={(e) => setOutletSearch(e.target.value)}
          InputProps={{ startAdornment: (<InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment>) }}
          size="small"
        />
        {outlets.length ? outlets.map((o) => {
          const done = findSubmittedToday(o.id);
          return (
            <Card
              key={o.id}
              elevation={0}
              onClick={() => (
                done
                  ? setDetailId(done.id)
                  : (ckOutlets.has(String(o.id))
                    ? setDraft({ step: 'form', outletId: o.id, answers: {}, stocks: {}, photos: [], note: '' })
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
                  <Typography fontWeight={700} fontSize={12} noWrap>{o.name}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 9.5 }}>{o.address}</Typography>
                </Box>
                {done && <Chip size="small" color="success" variant="outlined" label="Sudah diaudit" sx={{ fontSize: '0.65rem', borderRadius: 1 }} />}
                {!done && !ckOutlets.has(String(o.id)) && <Chip size="small" color="warning" variant="outlined" label="Belum Check-In" sx={{ fontSize: '0.65rem', borderRadius: 1 }} />}
              </CardContent>
            </Card>
          );
        }) : <EmptyState message="Outlet tidak ditemukan." />}

        <AuditDetailDialog open={!!detailId} auditId={detailId} onClose={() => setDetailId(null)} onSaved={loadData} />
      </Stack>
    );
  }

  const outLabel = outlet?.nama_outlet || outlet?.nama || outlet?.name || '-';
  const locked = outlet ? findSubmittedToday(outlet.id) : null;

  if (locked) {
    return (
      <Stack spacing={1.5}>
        <PageHeaderBack title="Audit Terkunci" caption={outLabel} onBack={() => setDraft(null)} />
        <Alert
          severity="warning"
          icon={<LockRoundedIcon fontSize="small" />}
          action={<Button size="small" onClick={() => setDetailId(locked.id)} sx={{ fontSize: 11 }}>Lihat Hasil</Button>}
          sx={{ fontSize: 11 }}
        >
          Outlet <b>{outLabel}</b> sudah diaudit hari ini — form <b>terkunci</b> untuk mencegah data ganda.
        </Alert>
        <AuditDetailDialog open={!!detailId} auditId={detailId} onClose={() => setDetailId(null)} onSaved={loadData} />
      </Stack>
    );
  }

  const setAnswer = (key, val) => {
    setDraft((d) => ({ ...d, answers: { ...(d.answers || {}), [key]: val } }));
  };

  if (loading && activeTemplate.isFallback) {
    return (
      <Stack spacing={1.25}>
        <PageHeaderBack title="Audit — Form Kunjungan" caption={outLabel} onBack={() => setDraft(null)} />
        <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress size={26} /></Box>
      </Stack>
    );
  }

  return (
    <Stack spacing={1.25} sx={{ pb: 6 }}>
      <PageHeaderBack
        title="Audit — Form Kunjungan"
        caption={outLabel}
        onBack={() => setDraft(null)}
        right={<Chip size="small" color={scoreColor(liveScore)} variant="outlined" label={`Skor ${liveScore}/100`} sx={{ borderRadius: 1 }} />}
      />

      {!online && (
        <Alert severity="warning" icon={<WifiOffRoundedIcon fontSize="small" />} sx={{ fontSize: 11 }}>
          Anda sedang <b>offline</b> — data &amp; foto akan disimpan lokal di perangkat dan tersinkron otomatis saat koneksi pulih.
        </Alert>
      )}

      {activeTemplate.isFallback && !loading && (
        <Alert severity="warning" sx={{ fontSize: 11 }}>
          Template audit dari server belum termuat — pertanyaan bawaan ditampilkan dan <b>belum dapat dikirim</b>. Muat ulang halaman atau hubungi Admin.
        </Alert>
      )}

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardHeader
          title={`1 · ${activeTemplate.name} — ${totalAnsweredCount}/${questions.length}`}
          subheader={activeTemplate.description || undefined}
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
            const actualNum = actual === '' ? null : Number(actual);
            const health = actualNum !== null ? getOutletStockHealth(actualNum) : null;
            return (
              <Box key={p.id} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, py: 0.6, borderBottom: '1px dashed', borderColor: 'divider' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={600} noWrap sx={{ fontSize: 11.5 }}>{p.name}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: 9.5 }}>
                    Gudang kita: {p.stock} pcs {p.pcsPerUnit > 1 ? ` • 1 ${p.unit} = ${p.pcsPerUnit} pcs` : ''}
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
                    <Typography variant="caption" color="text.secondary" fontSize={9.5} sx={{ textAlign: 'right' }}>
                      {formatStockMovement({ systemStock: null, actualStock: actualNum })}
                    </Typography>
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
        <CardHeader title={`3 · Foto Bukti Kunjungan — ${draft.photos.length}/3`} titleTypographyProps={{ fontSize: 12, fontWeight: 700 }} />
        <CardContent sx={{ pt: 0 }}>
          <input hidden id="audit-cam" type="file" accept="image/*" capture="environment" onChange={handlePhoto} />
          <label htmlFor="audit-cam">
            <Button component="span" variant="outlined" startIcon={<PhotoCameraRoundedIcon />} disabled={draft.photos.length >= 3} sx={{ fontSize: 11 }}>
              Ambil Foto (Kamera Langsung)
            </Button>
          </label>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, mb: 0.75, fontSize: 9.5 }}>
            Wajib kamera langsung — galeri/Camera Roll ditolak. Watermark waktu + GPS otomatis diterapkan. Maks 3 × 2MB.
          </Typography>
          {cameraErr && <Typography variant="caption" color="error" sx={{ display: 'block', mb: 0.75, fontSize: 10 }}>{cameraErr}</Typography>}
          {draft.photos.length > 0 && (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0.75 }}>
              {draft.photos.map((ph, i) => (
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
            value={draft.note}
            onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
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

      <AuditDetailDialog open={!!detailId} auditId={detailId} onClose={() => setDetailId(null)} onSaved={loadData} />
    </Stack>
  );
}