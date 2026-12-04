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
      return { ...r, kode: r.kode_gudang || r.kode || '', nama: r.nama_gudang || r.nama || '', status };
    case 'supervisors':
    case 'supervisor':
      return {
        ...r,
        telepon: r.kontak || r.telepon || '',
        area_label: r.penanggung_jawab_area || '',
        area_id: r.area_kerja_id ?? r.area_id ?? r.area_id_tanggung_jawab ?? '',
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
    case 'supplier':
      return {
        ...r,
        kode: r.kode_supplier || r.kode || '',
        telepon: r.kontak || r.telepon || '',
        pic_id: r.supervisor_id ?? r.pic_id ?? '',
        produk_ids:
          r.produk_ids ??
          (Array.isArray(r.produk) ? r.produk.map((p) => p.id ?? p.produk_id ?? p) : []),
        status,
      };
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
 * Mengubah payload form UI frontend menjadi nama kolom yang diharapkan FormRequest Laravel
 */
export function toApiPayload(table, payload) {
  const p = { ...payload };

  switch (table) {
    case 'bank':
      return {
        ...p,
        nama_bank: p.nama_bank ?? p.nama,
        atas_nama_rekening: p.atas_nama_rekening ?? p.atas_nama,
      };
    case 'perusahaan':
      return {
        ...p,
        nama_perusahaan: p.nama_perusahaan ?? p.nama,
        kontak: p.kontak ?? p.telepon,
      };
    case 'areas':
    case 'area_kerja':
      return {
        ...p,
        kode_area: p.kode_area ?? p.kode,
        nama_wilayah: p.nama_wilayah ?? p.nama,
        deskripsi_area: p.deskripsi_area ?? p.deskripsi,
        latitude: p.latitude ?? p.lat,
        longitude: p.longitude ?? p.lng,
      };
    case 'supervisors':
    case 'supervisor':
      return {
        ...p,
        kontak: p.kontak ?? p.telepon,
        area_kerja_id: p.area_kerja_id ?? (p.area_id || null),
      };
    case 'sales':
      return {
        ...p,
        kontak: p.kontak ?? p.telepon,
        area_kerja_id: p.area_kerja_id ?? (p.area_id || null),
        supervisor_id: p.supervisor_id || null,
        target_sales: p.target_sales ?? p.target_penjualan ?? 0,
      };
    case 'outlet':
    case 'outlets':
      return {
        ...p,
        kode_outlet: p.kode_outlet ?? p.kode,
        nama_outlet: p.nama_outlet ?? p.nama,
        nama_pemilik: p.nama_pemilik ?? p.pemilik,
        kontak: p.kontak ?? p.telepon,
        kategori_outlet: p.kategori_outlet ?? p.kategori,
        area_kerja_id: p.area_kerja_id ?? (p.area_id || null),
        latitude: p.latitude ?? p.lat,
        longitude: p.longitude ?? p.lng,
      };
    case 'gudang':
      return {
        ...p,
        kode_gudang: p.kode_gudang ?? p.kode,
        nama_gudang: p.nama_gudang ?? p.nama,
      };
    case 'supplier':
      return {
        ...p,
        kode_supplier: p.kode_supplier ?? p.kode,
        kontak: p.kontak ?? p.telepon,
        supervisor_id: p.supervisor_id ?? (p.pic_id || null),
      };
    case 'kategori_prospek':
      return {
        ...p,
        nama_kategori: p.nama_kategori ?? p.nama,
      };
    case 'jenis_tugas':
      return {
        ...p,
        nama_tugas: p.nama_tugas ?? p.nama,
        tipe_aktivitas: p.tipe_aktivitas ?? p.tipe,
      };
    default:
      return p;
  }
}