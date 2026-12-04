import { nowStamp } from './helpers';

/* Kompatibilitas dengan DbContext.jsx: tabel stok kini langsung memakai db.produk_gudang */
export function buildGudangDetails(db) {
  if (!Array.isArray(db.produk_gudang)) db.produk_gudang = [];
  return db.produk_gudang;
}

export function ensureGudangDetails(db, mutate) {
  if (Array.isArray(db.produk_gudang)) return false;
  mutate((d) => {
    d.produk_gudang = [];
  });
  return true;
}

/* Total stok aktual suatu produk di seluruh gudang (satuan dasar) */
export function totalStockOf(db, produkId) {
  return (db.produk_gudang || [])
    .filter((r) => r.produk_id === Number(produkId))
    .reduce((s, r) => s + (Number(r.stok_aktual) || 0), 0);
}

/* Peta alokasi { gudang_id: stok_aktual } milik satu produk */
export function allocMapOf(db, produkId) {
  const map = {};
  (db.produk_gudang || []).forEach((r) => {
    if (r.produk_id === Number(produkId)) map[r.gudang_id] = r.stok_aktual;
  });
  return map;
}

export const allocTotal = (map) =>
  Object.values(map || {}).reduce((s, v) => s + (Number(v) || 0), 0);

/* Catat riwayat mutasi stok dalam draft mutate */
function pushMutasiStok(d, { produk_id, gudang_id, tipe_mutasi, jumlah_dasar, saldo_akhir, referensi_dokumen, keterangan }) {
  if (!Array.isArray(d.riwayat_mutasi_stok)) d.riwayat_mutasi_stok = [];
  const nextId = d.riwayat_mutasi_stok.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;
  d.riwayat_mutasi_stok.push({
    id: nextId,
    produk_id,
    gudang_id,
    tipe_mutasi,
    jumlah_dasar,
    saldo_akhir,
    referensi_dokumen: referensi_dokumen || '-',
    keterangan: keterangan || '',
    created_at: nowStamp(),
  });
}

/* Sinkronisasi alokasi stok per gudang dari form Master Produk / Gudang */
export function syncAllocation(mutate, produkId, map, refDoc = 'ADJ-MANUAL') {
  mutate((d) => {
    if (!Array.isArray(d.produk_gudang)) d.produk_gudang = [];
    const pid = Number(produkId);

    Object.entries(map || {}).forEach(([gidStr, qtyRaw]) => {
      const gid = Number(gidStr);
      const newQty = Math.max(0, Number(qtyRaw) || 0);
      const existing = d.produk_gudang.find((r) => r.produk_id === pid && r.gudang_id === gid);

      if (existing) {
        const diff = newQty - (Number(existing.stok_aktual) || 0);
        existing.stok_aktual = newQty;
        if (diff !== 0) {
          pushMutasiStok(d, {
            produk_id: pid,
            gudang_id: gid,
            tipe_mutasi: diff > 0 ? 'Masuk' : 'Keluar',
            jumlah_dasar: Math.abs(diff),
            saldo_akhir: newQty,
            referensi_dokumen: refDoc,
            keterangan: 'Penyesuaian alokasi stok gudang',
          });
        }
      } else if (newQty > 0) {
        const nextId = d.produk_gudang.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;
        d.produk_gudang.push({
          id: nextId,
          produk_id: pid,
          gudang_id: gid,
          stok_aktual: newQty,
          stok_dipesan: 0,
        });
        pushMutasiStok(d, {
          produk_id: pid,
          gudang_id: gid,
          tipe_mutasi: 'Masuk',
          jumlah_dasar: newQty,
          saldo_akhir: newQty,
          referensi_dokumen: refDoc,
          keterangan: 'Alokasi awal stok gudang',
        });
      }
    });
  });
}

/* ============================================================
   Pengurangan stok akibat order (submit / konversi quotation):
   distribusi otomatis ke gudang — stok terbanyak menanggung duluan
   dan mencatat ke riwayat_mutasi_stok.
   ============================================================ */
export function applyStockReduction(d, items, refDoc = 'SALES-ORDER') {
  if (!Array.isArray(d.produk_gudang)) d.produk_gudang = [];
  const need = {};

  (items || []).forEach((it) => {
    const pid = Number(it.produk_id ?? it.productId);
    const dasar = Number(it.jumlah_dasar) || (Number(it.qty) || 0) * (Number(it.rasio_konversi ?? it.pcsPerUnit) || 1);
    need[pid] = (need[pid] || 0) + dasar;
  });

  Object.entries(need).forEach(([pidStr, qty]) => {
    const pid = Number(pidStr);
    let sisa = qty;
    d.produk_gudang
      .filter((r) => r.produk_id === pid)
      .sort((a, b) => b.stok_aktual - a.stok_aktual)
      .forEach((r) => {
        if (sisa <= 0) return;
        const ambil = Math.min(r.stok_aktual, sisa);
        r.stok_aktual -= ambil;
        sisa -= ambil;

        if (ambil > 0) {
          pushMutasiStok(d, {
            produk_id: pid,
            gudang_id: r.gudang_id,
            tipe_mutasi: 'Keluar',
            jumlah_dasar: ambil,
            saldo_akhir: r.stok_aktual,
            referensi_dokumen: refDoc,
            keterangan: 'Pengurangan stok dari Sales Order',
          });
        }
      });
  });
}

/* Reserved per produk = item order AKTIF dalam satuan dasar */
export function reservedByProduct(db) {
  const out = {};
  const activeOrderIds = new Set(
    (db.orders || [])
      .filter((o) => ['Submitted', 'Approved', 'Processing'].includes(o.status))
      .map((o) => o.id)
  );

  (db.order_details || []).forEach((det) => {
    if (!activeOrderIds.has(det.order_id)) return;
    const dasar = Number(det.jumlah_dasar) || (Number(det.qty) || 0) * (Number(det.rasio_konversi) || 1);
    out[det.produk_id] = (out[det.produk_id] || 0) + dasar;
  });

  return out;
}

/* Distribusi reserved ke baris produk_gudang — gudang stok terbanyak menanggung duluan */
export function reservedByRow(db) {
  const reserved = reservedByProduct(db);
  const out = {};
  Object.entries(reserved).forEach(([pidStr, qty]) => {
    const pid = Number(pidStr);
    let sisa = qty;
    (db.produk_gudang || [])
      .filter((r) => r.produk_id === pid)
      .sort((a, b) => b.stok_aktual - a.stok_aktual)
      .forEach((r) => {
        if (sisa <= 0) return;
        const ambil = Math.min(r.stok_aktual, sisa);
        out[`${r.gudang_id}-${r.produk_id}`] = ambil;
        sisa -= ambil;
      });
  });
  return out;
}

/* Wrapper transaksi online — dipanggil saat buat Order / konversi Quotation */
export function reduceStockByOrder(mutate, items, refDoc = 'SALES-ORDER') {
  mutate((d) => applyStockReduction(d, items, refDoc));
}

/* Kembalikan stok saat order ditolak/dibatalkan */
export function restoreStockByOrder(mutate, items, refDoc = 'CANCEL-ORDER') {
  mutate((d) => {
    if (!Array.isArray(d.produk_gudang)) d.produk_gudang = [];
    const back = {};

    (items || []).forEach((it) => {
      const pid = Number(it.produk_id ?? it.productId);
      const dasar = Number(it.jumlah_dasar) || (Number(it.qty) || 0) * (Number(it.rasio_konversi ?? it.pcsPerUnit) || 1);
      back[pid] = (back[pid] || 0) + dasar;
    });

    Object.entries(back).forEach(([pidStr, qty]) => {
      const pid = Number(pidStr);
      const rows = d.produk_gudang
        .filter((r) => r.produk_id === pid)
        .sort((a, b) => b.stok_aktual - a.stok_aktual);

      if (rows.length) {
        rows[0].stok_aktual += qty;
        pushMutasiStok(d, {
          produk_id: pid,
          gudang_id: rows[0].gudang_id,
          tipe_mutasi: 'Masuk',
          jumlah_dasar: qty,
          saldo_akhir: rows[0].stok_aktual,
          referensi_dokumen: refDoc,
          keterangan: 'Pengembalian stok dari pembatalan/penolakan order',
        });
      }
    });
  });
}