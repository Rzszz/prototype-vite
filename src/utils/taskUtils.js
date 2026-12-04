import { todayISO, nowStamp } from './helpers';

/* Hitung total pembayaran yang sudah masuk pada sebuah invoice dari tabel pembayaran_invoice */
export function calcInvoicePaid(inv, db = null) {
  if (!inv) return 0;
  if (db && Array.isArray(db.pembayaran_invoice)) {
    return db.pembayaran_invoice
      .filter((p) => p.invoice_id === inv.id && p.status === 'Lunas')
      .reduce((s, p) => s + (Number(p.nominal) || 0), 0);
  }
  return 0;
}

/* Terapkan transaksi penagihan ke draft database (dipakai saat Online maupun flushQueue Offline) */
export function applyBillingPaymentInDraft(d, payload) {
  const invoiceId = payload.invoice_id ?? payload.invoiceId;
  const inv = (d.invoices || []).find((x) => x.id === invoiceId);
  if (!inv) return null;

  if (!Array.isArray(d.pembayaran_invoice)) d.pembayaran_invoice = [];

  const ts = payload.completed_at || payload.completedAt || nowStamp();
  const tglBayar = payload.tanggal_bayar || todayISO();
  const method = payload.metode_pembayaran || payload.metode || 'Cash';
  const bankId = payload.bank_id ?? payload.bankId ?? null;
  const angsuranKe = Number(payload.angsuran_ke ?? payload.installmentKe ?? 0);

  if (inv.metode_pembayaran === 'Cicilan' && angsuranKe > 0) {
    const targetInst = d.pembayaran_invoice.find(
      (a) => a.invoice_id === inv.id && a.angsuran_ke === angsuranKe
    );
    if (!targetInst || targetInst.status === 'Lunas') return inv;

    targetInst.status = 'Lunas';
    targetInst.tanggal_bayar = tglBayar;
    targetInst.metode_pembayaran = method;
    targetInst.bank_id = bankId;
    targetInst.keterangan =
      payload.catatan || payload.note
        ? `Angsuran ${angsuranKe} (${payload.catatan || payload.note})`
        : `Angsuran ${angsuranKe} — Penagihan Sales`;
  } else {
    const amt = Number(payload.nominal) || 0;
    if (amt <= 0) return null;

    const existingCount = d.pembayaran_invoice.filter((p) => p.invoice_id === inv.id).length;
    const nextId = d.pembayaran_invoice.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;

    d.pembayaran_invoice.push({
      id: nextId,
      invoice_id: inv.id,
      angsuran_ke: existingCount + 1,
      tanggal_bayar: tglBayar,
      jatuh_tempo: inv.jatuh_tempo || tglBayar,
      nominal: amt,
      metode_pembayaran: method,
      bank_id: bankId,
      status: 'Lunas',
      keterangan: payload.catatan || payload.note ? `Penagihan (${payload.catatan || payload.note})` : 'Penagihan Lapangan',
      created_at: ts,
    });
  }

  const totalPaid = d.pembayaran_invoice
    .filter((p) => p.invoice_id === inv.id && p.status === 'Lunas')
    .reduce((s, p) => s + (Number(p.nominal) || 0), 0);

  const lunas = totalPaid >= (Number(inv.total_tagihan) || 0);
  inv.status_pembayaran = lunas ? 'Lunas' : totalPaid > 0 ? 'Sebagian' : 'Belum Lunas';

  return inv;
}

/* BR-TASK-004: tugas Pending/In Progress yang melewati hari penugasan otomatis menjadi Failed */
export function expireTasks(db, mutate) {
  const today = todayISO();
  const stale = (db.tugas_sales || []).filter(
    (t) => t.tanggal < today && (t.status === 'pending' || t.status === 'in_progress')
  );
  if (!stale.length) return 0;

  mutate((d) => {
    if (!Array.isArray(d.tugas_sales)) return;
    d.tugas_sales.forEach((t) => {
      if (t.tanggal < today && (t.status === 'pending' || t.status === 'in_progress')) {
        t.status = 'failed';
      }
    });
  });
  return stale.length;
}

/* BR-TASK-003 & BR-TASK-006: auto-complete tugas saat aktivitas lapangan tersimpan */
export function completeTaskAuto(_db, mutate, { outletId, outlet_id, type, tipe, salesId, sales_id, date, tanggal, completedAt, completed_at, extra }) {
  const day = tanggal || date || todayISO();
  const targetOutlet = outlet_id ?? outletId;
  const targetTipe = tipe || type;
  const targetSales = sales_id ?? salesId;
  let completedTask = null;

  mutate((d) => {
    const t = (d.tugas_sales || []).find(
      (x) =>
        x.tanggal === day &&
        x.outlet_id === targetOutlet &&
        x.tipe === targetTipe &&
        (targetSales ? x.sales_id === targetSales : true) &&
        x.status === 'in_progress'
    );
    if (t) {
      t.status = 'done';
      t.completed_at = completed_at || completedAt || nowStamp();
      if (extra && typeof extra === 'object') {
        Object.assign(t, extra);
      }
      completedTask = { ...t };
    }
  });
  return completedTask;
}