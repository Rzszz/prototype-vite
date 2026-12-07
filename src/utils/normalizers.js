const pick = (...vals) => vals.find((v) => v !== undefined && v !== null && v !== '');

export function normalizeRecord(table, r) {
  if (!r || typeof r !== 'object') return r;
  const status =
    r.status || (r.is_active === false || r.is_active === 0 ? 'inactive' : 'active');

  switch (table) {
    case 'produk':
      return {
        ...r,
        sku: r.kode_produk || r.sku || '',
        nama: r.nama_produk || r.nama || '',
        kategori_id: r.kategori_id ?? r.kategori_produk_id ?? '',
        satuan_id: r.satuan_dasar_id ?? r.satuan_id ?? '',
        status,
      };
    case 'kategori_produk':
      return { ...r, kode: r.kode_kategori || r.kode || '', nama: r.nama_kategori || r.nama || '', status };
    case 'satuan_produk':
    case 'satuan':
      return { ...r, kode: r.kode_satuan || r.kode || '', nama: r.nama_satuan || r.nama || '', status };
    case 'kategori_prospek':
      return { ...r, nama: r.nama_kategori || r.nama || '', status };
    case 'outlet':
    case 'outlets':
      return {
        ...r,
        kode: r.kode_outlet || r.kode || '',
        nama: r.nama_outlet || r.nama || '',
        pemilik: r.nama_pemilik || r.pemilik || '',
        telepon: r.kontak || r.telepon || '',
        kategori: r.kategori_outlet || r.kategori || '',
        area_id: r.area_kerja_id ?? r.area_id ?? '',
        sales_id: r.penanggung_jawab_sales_id ?? r.sales_id ?? '',
        lat: Number(r.latitude ?? r.lat ?? 0),
        lng: Number(r.longitude ?? r.lng ?? 0),
        status,
      };
    case 'areas':
    case 'area_kerja':
      return {
        ...r,
        kode: r.kode_area || r.kode || '',
        nama: r.nama_wilayah || r.nama || '',
        deskripsi: r.deskripsi_area || r.deskripsi || '',
        lat: Number(r.latitude ?? r.lat ?? 0),
        lng: Number(r.longitude ?? r.lng ?? 0),
        status,
      };
    case 'gudang':
      return {
        ...r,
        kode: r.kode_gudang || r.kode || '',
        nama: r.nama_gudang || r.nama || '',
        is_utama: r.is_utama ? '1' : '0',
        status,
      };
    case 'supervisors':
    case 'supervisor':
      return {
        ...r,
        telepon: r.kontak || r.telepon || '',
        penanggung_jawab_area: r.penanggung_jawab_area || '',
        status,
      };
    case 'sales':
      return {
        ...r,
        telepon: r.kontak || r.telepon || '',
        area_id: r.area_kerja_id ?? r.area_id ?? '',
        supervisor_id: r.supervisor_id ?? r.pic_id ?? '',
        target_penjualan: Number(r.target_sales ?? r.target_penjualan ?? 0),
        status,
      };
    case 'supplier': {
      const items = Array.isArray(r.produk_items)
        ? r.produk_items
        : Array.isArray(r.produk)
          ? r.produk
          : [];
      const produkIds =
        Array.isArray(r.produk_ids) && r.produk_ids.length
          ? r.produk_ids.map((id) => Number(id))
          : items.map((item) => Number(item.produk_id ?? item.id ?? item));
      const produkLabels = items
        .map((item) => {
          const prod = item?.produk ?? item;
          if (!prod || typeof prod !== 'object') return null;
          return prod.kode_produk || prod.sku || prod.nama_produk || prod.nama || null;
        })
        .filter(Boolean);

      return {
        ...r,
        kode: r.kode_supplier || r.kode || '',
        telepon: r.kontak || r.telepon || '',
        pic_id: r.supervisor_id ?? r.pic_id ?? '',
        produk_ids: produkIds,
        produk_labels: produkLabels,
        status,
      };
    }
    case 'bank':
      return { ...r, nama: r.nama_bank || r.nama || '', atas_nama: r.atas_nama_rekening || r.atas_nama || '', status };
    case 'perusahaan':
      return { ...r, nama: r.nama_perusahaan || r.nama || '', telepon: r.kontak || r.telepon || '', status };
    case 'prospek':
      return {
        ...r,
        nama: r.nama_toko || r.nama || '',
        pemilik: r.nama_pemilik || r.pemilik || '',
        telepon: r.kontak || r.telepon || '',
        area_id: r.area_kerja_id ?? r.area_id ?? '',
        sales_id: r.penanggung_jawab_sales_id ?? r.sales_id ?? '',
        kategori_id: r.kategori_prospek_id ?? r.kategori_id ?? '',
        lat: r.latitude ?? r.lat ?? null,
        lng: r.longitude ?? r.lng ?? null,
        status,
      };
    case 'jenis_tugas':
      return { ...r, nama: r.nama_tugas || r.nama || '', tipe: r.tipe_aktivitas || r.tipe || 'order', status };
    case 'tugas':
    case 'tugas_sales':
      return {
        ...r,
        sales_id: r.sales_id ?? r.user_id ?? '',
        tanggal: r.tanggal_tugas || r.tanggal || '',
        status: r.status_tugas || r.status || 'Pending',
        tipe: r.jenis_tugas?.tipe_aktivitas || r.tipe || 'order',
      };
    case 'quotations':
      return {
        ...r,
        no_quotation: r.nomor_quotation || r.no_quotation || '',
        total_akhir: Number(r.grand_total ?? r.total_akhir ?? 0),
        berlaku_sampai: r.masa_berlaku || r.berlaku_sampai || r.valid_until || '',
        diskon_maks: Number(r.diskon_maks ?? r.max_diskon ?? r.diskon ?? 0),
        tanggal: r.tanggal_quotation || r.tanggal || '',
      };
    case 'orders':
      return {
        ...r,
        no_order: r.nomor_order || r.no_order || '',
        total_akhir: Number(r.grand_total ?? r.total_akhir ?? 0),
        status: r.status_order || r.status || '',
        tanggal: r.tanggal_order || r.tanggal || '',
      };
    case 'invoices':
      return {
        ...r,
        no_invoice: r.nomor_invoice || r.no_invoice || '',
        total_tagihan: Number(r.grand_total ?? r.total_tagihan ?? 0),
        tanggal: r.tanggal_invoice || r.tanggal || '',
      };
    case 'audit_survey':
    case 'audit_surveys': {
      const wa = String(pick(r.waktu_audit, r.tanggal_audit, r.created_at, '')).replace('T', ' ');
      return { ...r, tanggal: wa.slice(0, 10), waktu: wa.slice(11, 16) };
    }
    case 'audit_form_templates':
    case 'audit_templates':
      return { ...r, nama: r.judul_form || r.nama || '' };
    default:
      return { ...r, status };
  }
}

/**
 * Mengubah payload form UI frontend menjadi nama kolom yang diharapkan FormRequest Laravel.
 * Selalu prioritaskan field hasil edit UI (alias) di depan field lama dari server agar tidak tertimpa nilai lama.
 */
export function toApiPayload(table, payload) {
  const p = { ...payload };

  switch (table) {
    case 'produk':
      return {
        ...p,
        kode_produk: p.sku ?? p.kode_produk,
        nama_produk: p.nama ?? p.nama_produk,
        kategori_id: p.kategori_id ?? p.kategori_produk_id,
        satuan_dasar_id: p.satuan_id ?? p.satuan_dasar_id,
        is_active: p.is_active !== undefined ? p.is_active : p.status !== 'inactive',
      };
    case 'kategori_produk':
      return {
        ...p,
        kode_kategori: p.kode ?? p.kode_kategori,
        nama_kategori: p.nama ?? p.nama_kategori,
        is_active: p.is_active !== undefined ? p.is_active : p.status !== 'inactive',
      };
    case 'satuan_produk':
    case 'satuan':
      return {
        ...p,
        kode_satuan: p.kode ?? p.kode_satuan,
        nama_satuan: p.nama ?? p.nama_satuan,
        is_active: p.is_active !== undefined ? p.is_active : p.status !== 'inactive',
      };
    case 'bank':
      return {
        ...p,
        nama_bank: p.nama ?? p.nama_bank,
        atas_nama_rekening: p.atas_nama ?? p.atas_nama_rekening,
        is_active: p.is_active !== undefined ? p.is_active : p.status !== 'inactive',
      };
    case 'perusahaan':
      return {
        ...p,
        nama_perusahaan: p.nama ?? p.nama_perusahaan,
        kontak: p.telepon ?? p.kontak,
      };
    case 'areas':
    case 'area_kerja':
      return {
        ...p,
        kode_area: p.kode ?? p.kode_area,
        nama_wilayah: p.nama ?? p.nama_wilayah,
        deskripsi_area: p.deskripsi ?? p.deskripsi_area,
        latitude: p.lat ?? p.latitude,
        longitude: p.lng ?? p.longitude,
      };
    case 'supervisors':
    case 'supervisor': {
      const out = {
        ...p,
        kontak: p.telepon ?? p.kontak,
        penanggung_jawab_area: p.penanggung_jawab_area ?? p.area_label ?? '',
      };
      delete out.area_id;
      delete out.area_kerja_id;
      delete out.area_label;
      return out;
    }
    case 'sales':
      return {
        ...p,
        kontak: p.telepon ?? p.kontak,
        area_kerja_id: (p.area_id !== undefined ? p.area_id : p.area_kerja_id) || null,
        supervisor_id: p.supervisor_id || null,
        target_sales: p.target_penjualan ?? p.target_sales ?? 0,
      };
    case 'outlet':
    case 'outlets':
      return {
        ...p,
        kode_outlet: p.kode ?? p.kode_outlet,
        nama_outlet: p.nama ?? p.nama_outlet,
        nama_pemilik: p.pemilik ?? p.nama_pemilik,
        kontak: p.telepon ?? p.kontak,
        kategori_outlet: p.kategori ?? p.kategori_outlet,
        area_kerja_id: (p.area_id !== undefined ? p.area_id : p.area_kerja_id) || null,
        penanggung_jawab_sales_id: (p.sales_id !== undefined ? p.sales_id : p.penanggung_jawab_sales_id) || null,
        latitude: p.lat ?? p.latitude,
        longitude: p.lng ?? p.longitude,
      };
    case 'gudang':
      return {
        ...p,
        kode_gudang: p.kode ?? p.kode_gudang,
        nama_gudang: p.nama ?? p.nama_gudang,
        is_utama: p.is_utama === true || p.is_utama === 1 || p.is_utama === '1',
      };
    case 'supplier': {
      const out = {
        ...p,
        kode_supplier: p.kode ?? p.kode_supplier,
        kontak: p.telepon ?? p.kontak,
        supervisor_id: (p.pic_id !== undefined ? p.pic_id : p.supervisor_id) || null,
        bank_id: p.bank_id || null,
      };
      delete out.produk_labels;
      delete out.produk_items;
      return out;
    }
    case 'kategori_prospek':
      return {
        ...p,
        nama_kategori: p.nama ?? p.nama_kategori,
      };
    case 'prospek':
      return {
        ...p,
        nama_toko: p.nama ?? p.nama_toko,
        nama_pemilik: p.pemilik ?? p.nama_pemilik,
        kontak: p.telepon ?? p.kontak,
        area_kerja_id: (p.area_id !== undefined ? p.area_id : p.area_kerja_id) || null,
        penanggung_jawab_sales_id: (p.sales_id !== undefined ? p.sales_id : p.penanggung_jawab_sales_id) || null,
        kategori_prospek_id: (p.kategori_id !== undefined ? p.kategori_id : p.kategori_prospek_id) || null,
        latitude: p.lat ?? p.latitude,
        longitude: p.lng ?? p.longitude,
      };
    case 'jenis_tugas':
      return {
        ...p,
        nama_tugas: p.nama ?? p.nama_tugas,
        tipe_aktivitas: p.tipe ?? p.tipe_aktivitas,
      };
    case 'tugas':
    case 'tugas_sales':
      return {
        ...p,
        tanggal_tugas: p.tanggal ?? p.tanggal_tugas,
        status_tugas: p.status ?? p.status_tugas,
      };
    case 'audit_form_templates':
    case 'audit_templates':
      return {
        ...p,
        judul_form: p.nama ?? p.judul_form,
      };
    default:
      return p;
  }
}