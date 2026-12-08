import { todayISO } from './helpers';

export const CHECKLIST_ITEMS = [
  'Kebersihan area pajangan produk',
  'Kondisi fisik toko (dinding/lantai/atap)',
  'Pencahayaan & sirkulasi udara',
  'Kerapian penataan produk',
  'Ketersediaan materi promosi (POSM)',
];

export const CHECK_OPTIONS = [
  { v: 3, l: 'Baik' },
  { v: 2, l: 'Cukup' },
  { v: 1, l: 'Kurang' },
];

export const QUESTION_TYPES = [
  { value: 'scale_3', label: 'Skala Kondisi (Baik / Cukup / Kurang)', maxScore: 3 },
  { value: 'yes_no',  label: 'Pilihan Ya / Tidak',                    maxScore: 3 },
  { value: 'scale_5', label: 'Rating Angka (1 s/d 5)',                maxScore: 5 },
  { value: 'text',    label: 'Isian Teks Singkat (Observasi)',        maxScore: 0 },
];

export const DEFAULT_AUDIT_TEMPLATE = {
  id: 1,
  kode: 'TPL-AUD-001',
  nama: 'Standar Audit Kondisi & Display Toko',
  deskripsi: 'Kuesioner standar evaluasi kebersihan, fisik bangunan, kerapian display, dan ketersediaan POSM di outlet.',
  versi: 1,
  status: 'active',
  created_by: 'Sistem (Default FSD)',
  created_at: '2025-01-01 08:00:00',
  questions: CHECKLIST_ITEMS.map((pertanyaan, idx) => ({
    id: idx + 1,
    pertanyaan,
    tipe_pertanyaan: 'scale_3',
    bobot_nilai: 1,
    bobot: 1,
    wajib: true,
    urutan: idx + 1,
  })),
};

export const checkLabel = (score) => ({ 3: 'Baik', 2: 'Cukup', 1: 'Kurang' }[score] || '-');

export const PROSPECT_STATUSES = [
  'Prospek',
  'Follow Up',
  'Negosiasi',
  'Disetujui',
  'Ditolak',
];

export const PROSPECT_STATUS_STYLES = {
  'Prospek':   { bg: '#f8fafc', color: '#475569', border: '#cbd5e1' },
  'Follow Up': { bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff' },
  'Negosiasi': { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  'Disetujui': { bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
  'Ditolak':   { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
};

export function normalizeProspectStatus(status) {
  if (status === 'Closing') return 'Disetujui';
  return PROSPECT_STATUSES.includes(status) ? status : 'Prospek';
}

export function getAuditTemplates(db) {
  const rawList = Array.isArray(db?.audit_templates) && db.audit_templates.length
    ? db.audit_templates
    : [DEFAULT_AUDIT_TEMPLATE];

  const allQuestions = Array.isArray(db?.audit_questions) ? db.audit_questions : [];

  return rawList
    .map((tpl) => {
      const relQuestions = allQuestions
        .filter((q) => Number(q.template_id) === Number(tpl.id))
        .sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
      return {
        ...tpl,
        questions: relQuestions.length ? relQuestions : (tpl.questions || DEFAULT_AUDIT_TEMPLATE.questions),
      };
    })
    .sort((a, b) => (b.versi || 1) - (a.versi || 1));
}

export function getActiveAuditTemplate(db) {
  const list = getAuditTemplates(db);
  return list.find((t) => t.status === 'active') || list[0] || DEFAULT_AUDIT_TEMPLATE;
}

export function isTemplateLocked(db, tpl) {
  if (!tpl) return { locked: false, auditCount: 0, taskCount: 0 };
  const audits = db?.audit_survey || [];
  const tasks = db?.tugas_sales || [];

  const auditCount = audits.filter((a) => Number(a.template_id) === Number(tpl.id)).length;
  const taskCount = tasks.filter((t) => {
    if (t.tipe !== 'audit') return false;
    if (t.template_id != null) return Number(t.template_id) === Number(tpl.id);
    return tpl.status === 'active' && (t.status === 'pending' || t.status === 'in_progress');
  }).length;

  return {
    locked: auditCount > 0 || taskCount > 0,
    auditCount,
    taskCount,
  };
}

export function formatChecklistAnswer(item) {
  if (!item) return '-';
  if (item.answerLabel && item.answerLabel !== '-') return item.answerLabel;
  const type = item.tipe_pertanyaan || item.tipe_jawaban || item.type || 'scale_3';
  const val = item.jawaban_teks ?? item.value ?? item.answer;
  const score = item.skor_diperoleh ?? item.score;
  if (type === 'text') return String(val ?? '').trim() || '-';
  if (type === 'yes_no') {
    const low = String(val ?? '').toLowerCase();
    return low === 'yes' || low === 'ya' || Number(score) >= 3 ? 'Ya' : 'Tidak';
  }
  if (type === 'scale_5') {
    const num = Number(String(val ?? score ?? 0).split('/')[0]) || 0;
    return `${num}/5`;
  }
  if (val && ['Baik', 'Cukup', 'Kurang'].includes(String(val))) return String(val);
  return checkLabel(Number(score));
}

/* Susun snapshot jawaban checklist dengan dukungan bobot_nilai / bobot / weight */
export function buildChecklistSnapshot(questions = [], answers = {}) {
  return questions.map((q, idx) => {
    const key = q.id || String(idx);
    const raw = answers[key] ?? answers[idx];
    const type = q.tipe_pertanyaan || q.tipe_jawaban || q.type || 'scale_3';
    const label = q.pertanyaan || q.label || '';
    const weight = Math.max(1, Number(q.bobot_nilai ?? q.bobot ?? q.weight) || 1);
    const required = (q.is_mandatory ?? q.wajib ?? q.required) !== false;

    if (type === 'text') {
      const val = String(raw ?? '').trim();
      return {
        question_id: key,
        pertanyaan: label,
        tipe_pertanyaan: type,
        bobot: weight,
        bobot_nilai: weight,
        wajib: required,
        jawaban_teks: val,
        skor_diperoleh: 0,
        maxScore: 0,
        answerLabel: val || '-',
      };
    }

    if (type === 'yes_no') {
      const isYes = raw === 'yes' || raw === 'Ya' || raw === 3 || raw === true;
      const score = raw == null || raw === '' ? 0 : (isYes ? 3 : 1);
      return {
        question_id: key,
        pertanyaan: label,
        tipe_pertanyaan: type,
        bobot: weight,
        bobot_nilai: weight,
        wajib: required,
        jawaban_teks: raw == null || raw === '' ? '' : (isYes ? 'Ya' : 'Tidak'),
        skor_diperoleh: score,
        maxScore: 3,
        answerLabel: raw == null || raw === '' ? '-' : (isYes ? 'Ya' : 'Tidak'),
      };
    }

    if (type === 'scale_5') {
      const num = Math.min(5, Math.max(0, Number(raw) || 0));
      return {
        question_id: key,
        pertanyaan: label,
        tipe_pertanyaan: type,
        bobot: weight,
        bobot_nilai: weight,
        wajib: required,
        jawaban_teks: num ? String(num) : '',
        skor_diperoleh: num,
        maxScore: 5,
        answerLabel: num ? `${num}/5` : '-',
      };
    }

    const num = Number(raw) || 0;
    return {
      question_id: key,
      pertanyaan: label,
      tipe_pertanyaan: 'scale_3',
      bobot: weight,
      bobot_nilai: weight,
      wajib: required,
      jawaban_teks: checkLabel(num),
      skor_diperoleh: num,
      maxScore: 3,
      answerLabel: checkLabel(num),
    };
  });
}

/* Hitung skor 0–100 berbobot */
export function auditScore(checklist) {
  if (!checklist?.length) return 0;
  const scoredItems = checklist.filter((c) => (c.tipe_pertanyaan || c.tipe_jawaban || c.type || 'scale_3') !== 'text');
  if (!scoredItems.length) {
    const filled = checklist.filter((c) => String(c.jawaban_teks ?? c.value ?? '').trim().length > 0).length;
    return Math.round((filled / checklist.length) * 100);
  }

  let earnedWeighted = 0;
  let maxWeighted = 0;
  scoredItems.forEach((c) => {
    const w = Math.max(1, Number(c.bobot_nilai ?? c.bobot ?? c.weight) || 1);
    const maxS = Number(c.maxScore) || 3;
    const curS = Math.max(0, Number(c.skor_diperoleh ?? c.score) || 0);
    earnedWeighted += (curS / maxS) * w;
    maxWeighted += w;
  });

  if (!maxWeighted) return 0;
  return Math.round((earnedWeighted / maxWeighted) * 100);
}

export function findSubmittedAudit(db, outletId, date = todayISO()) {
  return (db?.audit_survey || []).find((a) => a.outlet_id === outletId && a.tanggal === date);
}

export function getOutletProductRefStock(db, outletId, produkId) {
  if (!outletId || !produkId) return null;

  const prevAudits = (db.audit_survey || [])
    .filter((a) => Number(a.outlet_id) === Number(outletId))
    .slice()
    .sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')) || (b.id || 0) - (a.id || 0));

  let lastAuditDate = null;
  let baseFromAudit = null;
  for (const aud of prevAudits) {
    const found = (db.audit_stock_take || []).find(
      (s) => Number(s.survey_id) === Number(aud.id) && Number(s.produk_id) === Number(produkId)
    );
    if (found && found.stok_aktual != null) {
      baseFromAudit = Number(found.stok_aktual);
      lastAuditDate = aud.tanggal || null;
      break;
    }
  }

  const deliveredOrders = (db.orders || []).filter(
    (o) =>
      Number(o.outlet_id) === Number(outletId) &&
      ['Approved', 'Completed'].includes(o.status) &&
      (!lastAuditDate || String(o.tanggal || '') > String(lastAuditDate))
  );

  let orderedDasar = 0;
  let hasOrderHistory = false;
  for (const ord of deliveredOrders) {
    const details = (db.order_details || []).filter((d) => Number(d.order_id) === Number(ord.id));
    for (const it of details) {
      if (Number(it.produk_id) === Number(produkId)) {
        hasOrderHistory = true;
        const qtyDasar = Number(it.jumlah_dasar) || (Number(it.qty || 0) * (Number(it.rasio_konversi) || 1));
        orderedDasar += qtyDasar;
      }
    }
  }

  if (baseFromAudit === null && !hasOrderHistory) return null;
  return (baseFromAudit ?? 0) + orderedDasar;
}

export function getOutletStockHealth(actualStock) {
  const n = Number(actualStock ?? 0);
  if (n <= 0) return { key: 'empty', label: 'Habis (0)', color: 'error' };
  if (n <= 10) return { key: 'low', label: 'Menipis', color: 'warning' };
  return { key: 'ok', label: 'Aman', color: 'success' };
}

export function formatStockMovement(stockRow) {
  if (!stockRow) return '-';
  const ref = stockRow.stok_sistem ?? stockRow.systemStock;
  const actual = Number(stockRow.stok_aktual ?? stockRow.actualStock ?? 0);
  if (ref === null || ref === undefined) return 'Stok Awal';
  const diff = actual - Number(ref);
  if (diff === 0) return 'Tetap (0)';
  if (diff < 0) return `Terjual ${Math.abs(diff)} unit`;
  return `+${diff} unit`;
}

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const xmlEsc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function exportAuditsCsv(db, rowsOverride = null) {
  const rows = Array.isArray(rowsOverride) ? rowsOverride : [...(db.audit_survey || [])].reverse();
  if (!rows.length) return 0;

  const salesName = (id) => (db.sales || []).find((s) => s.id === id)?.nama || '-';
  const outletOf = (id) => (db.outlets || []).find((o) => o.id === id) || {};
  const areaName = (id) => (db.areas || []).find((a) => a.id === id)?.nama || '-';
  const catName = (id) => (db.kategori_prospek || []).find((c) => c.id === id)?.nama || '-';
  const tplOf = (id) => (db.audit_templates || []).find((t) => t.id === id) || DEFAULT_AUDIT_TEMPLATE;
  const qLabel = (qid) => (db.audit_questions || []).find((q) => q.id === qid)?.pertanyaan || `Pertanyaan #${qid}`;

  const header = [
    'No Audit', 'Tanggal', 'Versi Form', 'Nama Template', 'Sales', 'Outlet', 'Area',
    'Skor', 'Jumlah Foto', 'Temuan Stok Kritis/Habis', 'Kategori Prospek', 'Status Prospek',
    'Ringkasan Kuesioner', 'Catatan',
  ];

  const lines = rows.map((a) => {
    const o = outletOf(a.outlet_id);
    const tpl = tplOf(a.template_id);
    const stocks = a.stocks || (db.audit_stock_take || []).filter((s) => s.survey_id === a.id);
    const answers = a.answers || (db.audit_answers || []).filter((ans) => ans.survey_id === a.id);
    const dev = stocks.filter((x) => Number(x.stok_fisik ?? x.stok_aktual) <= 10).length;
    const summary = answers
      .map((c) => `${c.question?.pertanyaan || qLabel(c.question_id)}: ${c.jawaban_teks || checkLabel(c.skor_diperoleh)}`)
      .join(' | ');

    return [
      a.nomor_audit || a.no_audit,
      a.tanggal,
      `v${tpl.versi || 1}`,
      a.template?.judul_form || tpl.nama,
      a.sales_nama || salesName(a.sales_id),
      a.outlet_nama || o.nama_outlet || o.nama || '-',
      areaName(o.area_kerja_id ?? o.area_id),
      `${a.skor ?? a.total_skor ?? 0}/100`,
      (a.foto || a.photos || []).length,
      dev,
      a.kategori_nama || catName(a.kategori_prospek_id),
      a.status_prospek || 'Prospek',
      summary,
      (a.catatan || '').replace(/[\r\n;]+/g, ' '),
    ].map(csvCell).join(';');
  });

  const csv = '\uFEFF' + [header.map(csvCell).join(';'), ...lines].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `audit-survey-${todayISO()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  return rows.length;
}

export function exportAuditsExcel(db, rowsOverride = null) {
  const rows = Array.isArray(rowsOverride) ? rowsOverride : [...(db.audit_survey || [])].reverse();
  if (!rows.length) return 0;

  const salesName = (id) => (db.sales || []).find((s) => s.id === id)?.nama || '-';
  const outletOf = (id) => (db.outlets || []).find((o) => o.id === id) || {};
  const areaName = (id) => (db.areas || []).find((a) => a.id === id)?.nama || '-';
  const catName = (id) => (db.kategori_prospek || []).find((c) => c.id === id)?.nama || '-';
  const tplOf = (id) => (db.audit_templates || []).find((t) => t.id === id) || DEFAULT_AUDIT_TEMPLATE;
  const qLabel = (qid) => (db.audit_questions || []).find((q) => q.id === qid)?.pertanyaan || `Pertanyaan #${qid}`;
  const prodName = (pid) => (db.produk || []).find((p) => p.id === pid)?.nama_produk || `Produk #${pid}`;

  const cellStr = (v, style = 'sBody') => `<Cell ss:StyleID="${style}"><Data ss:Type="String">${xmlEsc(v)}</Data></Cell>`;
  const cellNum = (v, style = 'sNum') => `<Cell ss:StyleID="${style}"><Data ss:Type="Number">${Number(v) || 0}</Data></Cell>`;

  const summaryHeader = [
    'No Audit', 'Tanggal', 'Versi Form', 'Nama Template', 'Sales', 'Outlet', 'Area',
    'Skor (/100)', 'Jumlah Foto', 'Temuan Stok Kritis/Habis (Unit)', 'Kategori Prospek', 'Status Prospek', 'Catatan',
  ].map((h) => cellStr(h, 'sHead')).join('');

  const summaryRows = rows.map((a) => {
    const o = outletOf(a.outlet_id);
    const tpl = tplOf(a.template_id);
    const stocks = a.stocks || (db.audit_stock_take || []).filter((s) => s.survey_id === a.id);
    const dev = stocks.filter((x) => Number(x.stok_fisik ?? x.stok_aktual) <= 10).length;
    return `<Row>${[
      cellStr(a.nomor_audit || a.no_audit),
      cellStr(a.tanggal),
      cellStr(`v${tpl.versi || 1}`),
      cellStr(a.template?.judul_form || tpl.nama),
      cellStr(a.sales_nama || salesName(a.sales_id)),
      cellStr(a.outlet_nama || o.nama_outlet || o.nama || '-'),
      cellStr(areaName(o.area_kerja_id ?? o.area_id)),
      cellNum(a.skor ?? a.total_skor),
      cellNum((a.foto || a.photos || []).length),
      cellNum(dev),
      cellStr(a.kategori_nama || catName(a.kategori_prospek_id)),
      cellStr(a.status_prospek || 'Prospek'),
      cellStr((a.catatan || '').replace(/[\r\n]+/g, ' ')),
    ].join('')}</Row>`;
  }).join('');

  const detailHeader = [
    'No Audit', 'Tanggal', 'Versi Form', 'Outlet', 'Jenis Item', 'Pertanyaan / Produk', 'Jawaban / Aktual', 'Keterangan / Selisih',
  ].map((h) => cellStr(h, 'sHead')).join('');

  const detailRows = [];
  rows.forEach((a) => {
    const oName = a.outlet_nama || outletOf(a.outlet_id).nama_outlet || '-';
    const tpl = tplOf(a.template_id);
    const ver = `v${tpl.versi || 1}`;
    const answers = a.answers || (db.audit_answers || []).filter((ans) => ans.survey_id === a.id);
    const stocks = a.stocks || (db.audit_stock_take || []).filter((s) => s.survey_id === a.id);

    answers.forEach((c) => {
      detailRows.push(`<Row>${[
        cellStr(a.nomor_audit || a.no_audit),
        cellStr(a.tanggal),
        cellStr(ver),
        cellStr(oName),
        cellStr('Checklist Kuesioner'),
        cellStr(c.question?.pertanyaan || qLabel(c.question_id)),
        cellStr(c.jawaban_teks || checkLabel(c.skor_diperoleh)),
        cellStr(`Skor Berbobot: ${c.skor_diperoleh ?? 0}`),
      ].join('')}</Row>`);
    });
    stocks.forEach((s) => {
      const actual = Number(s.stok_fisik ?? s.stok_aktual ?? 0);
      detailRows.push(`<Row>${[
        cellStr(a.nomor_audit || a.no_audit),
        cellStr(a.tanggal),
        cellStr(ver),
        cellStr(oName),
        cellStr('Stock-Take Produk'),
        cellStr(s.produk?.nama_produk || prodName(s.produk_id)),
        cellStr(`Stok Fisik: ${actual} unit`),
        cellStr(s.keterangan || '-'),
      ].join('')}</Row>`);
    });
  });

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="sHead">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1E3A8A" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="sBody">
   <Alignment ss:Vertical="Top" ss:WrapText="1"/>
  </Style>
  <Style ss:ID="sNum">
   <Alignment ss:Horizontal="Right" ss:Vertical="Top"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Rekapitulasi Audit">
  <Table>
   <Row>${summaryHeader}</Row>
   ${summaryRows}
  </Table>
 </Worksheet>
 <Worksheet ss:Name="Detail Checklist dan Stok">
  <Table>
   <Row>${detailHeader}</Row>
   ${detailRows.join('')}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rekap-audit-survey-${todayISO()}.xls`;
  link.click();
  URL.revokeObjectURL(url);
  return rows.length;
}