import { addDays, nowStamp, todayISO } from './helpers';

/* Filter khusus Rekening Aktif milik Perusahaan */
export function isCompanyBank(bank) {
  if (!bank) return false;
  if (bank.status && bank.status !== 'active') return false;
  return true;
}

export function getActiveCompanyBanks(db) {
  return (db?.bank || []).filter(isCompanyBank);
}

/* Resolusi daftar ID rekening perusahaan aktif untuk sebuah invoice dari tabel invoice_bank */
export function resolveInvoiceBankIds(invoice, db) {
  const companyBanks = getActiveCompanyBanks(db);
  const validSet = new Set(companyBanks.map((b) => String(b.id)));

  if (invoice && Array.isArray(db?.invoice_bank)) {
    const linked = db.invoice_bank
      .filter((ib) => ib.invoice_id === invoice.id && validSet.has(String(ib.bank_id)))
      .map((ib) => ib.bank_id);
    if (linked.length > 0) return linked;
  }

  return companyBanks.map((b) => b.id);
}

/* Validasi jatuh_tempo >= tanggal_terbit invoice */
export function isValidInvoiceDueDate(invoiceDate, dueDate) {
  if (!dueDate) return false;
  if (!invoiceDate) return true;
  return String(dueDate) >= String(invoiceDate);
}

/* Cari invoice milik sebuah order — anti invoice ganda */
export function findInvoiceByOrder(db, orderId) {
  return (db.invoices || []).find((i) => i.order_id === orderId) || null;
}

/* Nomor invoice unik: INV-YYYYMMDD-XXX */
export function genInvoiceNo(db) {
  const t = todayISO();
  const count = (db.invoices || []).filter((i) => i.tanggal_terbit === t).length + 1;
  return `INV-${t.replace(/-/g, '')}-${String(count).padStart(3, '0')}`;
}

/* Bangun objek header invoice dari order */
export function buildInvoiceFromOrder(order, db = null) {
  const metode = order.metode_pembayaran || 'Cash';
  const tglTerbit = order.tanggal || todayISO();
  const terminHari = metode === 'Termin' ? (Number(order.termin_hari) || 14) : null;
  const jumlahCicilan = metode === 'Cicilan' ? (Number(order.jumlah_cicilan) || 3) : null;

  let jatuhTempo = addDays(tglTerbit, 7);
  if (metode === 'Termin') jatuhTempo = addDays(tglTerbit, terminHari);
  else if (metode === 'Konsinyasi') jatuhTempo = addDays(tglTerbit, Number(order.konsinyasi_hari) || 30);
  else if (metode === 'Cicilan') jatuhTempo = addDays(tglTerbit, 30 * Math.max(1, jumlahCicilan));

  return {
    no_invoice: db ? genInvoiceNo(db) : `INV-${tglTerbit.replace(/-/g, '')}-001`,
    order_id: order.id,
    tanggal_terbit: tglTerbit,
    sales_id: order.sales_id,
    outlet_id: order.outlet_id,
    total_dpp: Number(order.total_dpp) || 0,
    persentase_ppn: Number(order.persentase_ppn) || 11,
    nominal_ppn: Number(order.nominal_ppn) || 0,
    total_tagihan: Number(order.total_akhir) || 0,
    metode_pembayaran: metode,
    termin_hari: terminHari,
    jatuh_tempo: jatuhTempo,
    status_dokumen: 'Terbit',
    status_pembayaran: 'Belum Lunas',
    created_at: nowStamp(),
  };
}

/* Buat lengkap Invoice + invoice_details + invoice_bank + jadwal pembayaran_invoice dalam draft mutate */
export function createInvoiceFromOrderInDraft(d, order) {
  const existing = findInvoiceByOrder(d, order.id);
  if (existing) return existing;

  if (!Array.isArray(d.invoices)) d.invoices = [];
  if (!Array.isArray(d.invoice_details)) d.invoice_details = [];
  if (!Array.isArray(d.invoice_bank)) d.invoice_bank = [];
  if (!Array.isArray(d.pembayaran_invoice)) d.pembayaran_invoice = [];

  const invId = d.invoices.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;
  const inv = { id: invId, ...buildInvoiceFromOrder(order, d) };
  d.invoices.push(inv);

  // Salin item dari order_details ke invoice_details
  const orderItems = (d.order_details || []).filter((od) => od.order_id === order.id);
  orderItems.forEach((od) => {
    const detId = d.invoice_details.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;
    d.invoice_details.push({
      id: detId,
      invoice_id: invId,
      produk_id: od.produk_id,
      satuan_id: od.satuan_id,
      qty: od.qty,
      harga_satuan: od.harga_satuan,
      diskon_persen: od.diskon_persen || 0,
      subtotal: od.subtotal,
    });
  });

  // Tautkan rekening bank aktif ke invoice_bank
  const companyBanks = getActiveCompanyBanks(d);
  const targetBanks = order.bank_id
    ? companyBanks.filter((b) => b.id === order.bank_id)
    : companyBanks;
  targetBanks.forEach((b) => {
    const ibId = d.invoice_bank.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;
    d.invoice_bank.push({ id: ibId, invoice_id: invId, bank_id: b.id });
  });

  // Jika metode Cicilan, buat jadwal angsuran di pembayaran_invoice
  if (inv.metode_pembayaran === 'Cicilan') {
    const n = Math.max(1, Number(order.jumlah_cicilan) || 3);
    const base = Math.floor(inv.total_tagihan / n);
    for (let ke = 1; ke <= n; ke++) {
      const payId = d.pembayaran_invoice.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;
      d.pembayaran_invoice.push({
        id: payId,
        invoice_id: invId,
        angsuran_ke: ke,
        tanggal_bayar: null,
        jatuh_tempo: addDays(inv.tanggal_terbit, 30 * ke),
        nominal: ke === n ? inv.total_tagihan - base * (n - 1) : base,
        metode_pembayaran: 'Cicilan',
        bank_id: null,
        status: 'Belum Bayar',
        keterangan: `Jadwal Angsuran ${ke}`,
        created_at: nowStamp(),
      });
    }
  }

  return inv;
}