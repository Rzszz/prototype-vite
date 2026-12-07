/* =====================================================
   Konfigurasi entitas Master Data — dipakai EntityPage.jsx
   Diselaraskan 100% dengan skema ERD v1.6 & API Laravel.
===================================================== */

/* Robust Getters untuk mencocokkan kolom MySQL & API Laravel */
const getPhone = (r) => r.telepon || r.kontak || r.no_telepon || r.no_telp || '-';
const getAreaId = (r) => r.area_id ?? r.area_kerja_id;

const areaName = (r, db) => {
  if (r.penanggung_jawab_area) return r.penanggung_jawab_area;
  const aid = getAreaId(r);
  const area = (db.areas || db.area_kerja || []).find((a) => String(a.id) === String(aid));
  return area?.nama || area?.nama_wilayah || '-';
};

const getSupervisorId = (r) => r.supervisor_id ?? r.pic_id;

const spvName = (r, db) => {
  const sid = getSupervisorId(r);
  const s = (db.supervisor || db.supervisors || []).find((x) => String(x.id) === String(sid));
  return s?.nama || s?.nama_supervisor || '-';
};

const salesName = (r, db) => {
  const sid = r.penanggung_jawab_sales_id ?? r.sales_id;
  const s = (db.sales || []).find((x) => String(x.id) === String(sid));
  return s?.nama || '-';
};

const spvPic = (r, db) => spvName(r, db);
const bankKategori = (r) =>
  String(r.kategori || '').toLowerCase() === 'supplier'
    ? 'Rekening Supplier'
    : 'Rekening Perusahaan';

const supProducts = (r, db) => {
  if (Array.isArray(r.produk_labels) && r.produk_labels.length) {
    return r.produk_labels.join(', ');
  }
  const rels = (db.supplier_produk || []).filter(
    (sp) => String(sp.supplier_id) === String(r.id)
  );
  const ids = rels.length ? rels.map((sp) => sp.produk_id) : (r.produk_ids || []);
  if (!ids.length) return '-';
  return ids
    .map((id) => {
      const p = (db.produk || []).find((x) => String(x.id) === String(id));
      return p ? p.sku || p.kode_produk || p.nama : `#${id}`;
    })
    .join(', ');
};

export const MASTER_CONFIG = {
  /* 1 — PERUSAHAAN (Table 9 ERD v1.6) */
  perusahaan: {
    title: 'Master Data — Perusahaan',
    sub: 'Identitas legal perusahaan untuk kop dokumen Quotation & Invoice (satu profil).',
    table: 'perusahaan',
    single: true,
    columns: [
      { k: 'nama', l: 'Nama Perusahaan', render: (r) => r.nama || r.nama_perusahaan || '-' },
      { k: 'npwp', l: 'NPWP' },
      { k: 'telepon', l: 'Kontak', render: getPhone },
      { k: 'email', l: 'Email' },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'nama', l: 'Nama Perusahaan', type: 'text', required: true, max: 100 },
      { k: 'npwp', l: 'NPWP', type: 'text', max: 25 },
      { k: 'nama_npwp', l: 'Nama Wajib Pajak (NPWP)', type: 'text', max: 150 },
      { k: 'alamat_npwp', l: 'Alamat NPWP', type: 'textarea', max: 250 },
      { k: 'alamat', l: 'Alamat Kantor Pusat', type: 'textarea', required: true, max: 250 },
      { k: 'telepon', l: 'Nomor Kontak', type: 'text', max: 20 },
      { k: 'email', l: 'Email Resmi', type: 'text', required: true, email: true, max: 100 },
      { k: 'logo', l: 'Logo (.JPG/.PNG maks 2 MB)', type: 'file' },
    ],
    search: ['nama', 'nama_perusahaan', 'npwp'],
  },

  /* 2 — BANK (Table 21 ERD v1.6) */
  bank: {
    title: 'Master Data — Bank',
    sub: 'Daftar rekening bank perusahaan & supplier — referensi pembayaran transfer dan tagihan.',
    table: 'bank',
    addLabel: 'Rekening Bank',
    columns: [
      { k: 'kategori', l: 'Kategori', render: bankKategori },
      { k: 'nama', l: 'Nama Bank', render: (r) => r.nama || r.nama_bank || '-' },
      { k: 'no_rekening', l: 'No. Rekening' },
      { k: 'atas_nama', l: 'Atas Nama', render: (r) => r.atas_nama || r.atas_nama_rekening || '-' },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      {
        k: 'kategori',
        l: 'Kategori Rekening',
        type: 'select',
        required: true,
        default: 'Perusahaan',
        options: [
          { v: 'Perusahaan', l: 'Rekening Perusahaan' },
          { v: 'Supplier', l: 'Rekening Supplier' },
        ],
      },
      { k: 'nama', l: 'Nama Bank', type: 'text', required: true, max: 100 },
      { k: 'no_rekening', l: 'No. Rekening', type: 'text', required: true, max: 50 },
      { k: 'atas_nama', l: 'Atas Nama Rekening', type: 'text', required: true, max: 100 },
    ],
    search: ['nama', 'nama_bank', 'no_rekening', 'atas_nama', 'atas_nama_rekening', 'kategori'],
  },

  /* 3 — GUDANG (Table 10 ERD v1.6) */
  gudang: {
    title: 'Master Data — Gudang',
    sub: 'Lokasi fisik penyimpanan barang.',
    table: 'gudang',
    addLabel: 'Gudang',
    detailPage: '/dashboard/master/gudang',
    uniques: ['kode', 'kode_gudang'],
    columns: [
      { k: 'kode', l: 'Kode', render: (r) => r.kode || r.kode_gudang || '-' },
      { k: 'nama', l: 'Nama Gudang', render: (r) => r.nama || r.nama_gudang || '-' },
      { k: 'is_utama', l: 'Tipe Gudang', render: (r) => (r.is_utama && r.is_utama !== '0' ? 'Gudang Utama' : 'Gudang Cabang') },
      { k: 'alamat', l: 'Alamat' },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'kode', l: 'Kode Gudang', type: 'text', required: true, max: 20 },
      { k: 'nama', l: 'Nama Gudang', type: 'text', required: true, max: 100 },
      {
        k: 'is_utama',
        l: 'Status Gudang Utama',
        type: 'select',
        default: '0',
        options: [
          { v: '1', l: 'Ya — Gudang Utama' },
          { v: '0', l: 'Tidak — Gudang Cabang' },
        ],
      },
      { k: 'alamat', l: 'Alamat', type: 'textarea', max: 200 },
      {
        k: 'status',
        l: 'Status Gudang',
        type: 'select',
        required: true,
        default: 'active',
        options: [
          { v: 'active', l: 'Aktif' },
          { v: 'inactive', l: 'Nonaktif' },
        ],
      },
    ],
    search: ['kode', 'kode_gudang', 'nama', 'nama_gudang'],
  },

  /* 4 — SUPPLIER (Table 12 & 13 ERD v1.6) */
  supplier: {
    title: 'Master Data — Supplier',
    sub: 'Vendor pemasok barang ke gudang.',
    table: 'supplier',
    addLabel: 'Supplier',
    uniques: ['kode', 'kode_supplier'],
    filterRefs: [{ table: 'supervisor', field: 'pic_id', label: 'PIC' }],
    columns: [
      { k: 'kode', l: 'Kode', render: (r) => r.kode || r.kode_supplier || '-' },
      { k: 'nama', l: 'Nama Supplier', render: (r) => r.nama || r.nama_supplier || '-' },
      { k: 'pic_id', l: 'PIC Supervisor', render: spvPic },
      { k: 'telepon', l: 'Telepon', render: getPhone },
      { k: 'produk_ids', l: 'Daftar Produk Dipasok', render: supProducts },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'kode', l: 'Kode Supplier', type: 'text', required: true, max: 20 },
      { k: 'nama', l: 'Nama Supplier', type: 'text', required: true, max: 100 },
      { k: 'pic_id', l: 'Nama PIC (Supervisor)', type: 'select', required: true, optionsFrom: { table: 'supervisor', onlyActive: true } },
      { k: 'telepon', l: 'No. Telepon', type: 'text', required: true, max: 20 },
      { k: 'email', l: 'Email Supplier', type: 'text', email: true, max: 100 },
      {
        k: 'bank_id',
        l: 'Rekening Bank Supplier',
        type: 'select',
        optionsFrom: {
          table: 'bank',
          onlyActive: true,
          filterFn: (b) => String(b.kategori || '').toLowerCase() === 'supplier',
          labelFn: (b) => `${b.nama_bank || b.nama} — ${b.no_rekening} (${b.atas_nama_rekening || b.atas_nama})`,
        },
      },
      { k: 'alamat', l: 'Alamat', type: 'textarea', max: 200 },
      {
        k: 'produk_ids',
        l: 'Daftar Produk Dipasok',
        type: 'multiSelect',
        required: true,
        junctionTable: 'supplier_produk',
        selfKey: 'supplier_id',
        foreignKey: 'produk_id',
        optionsFrom: { table: 'produk', onlyActive: true },
      },
    ],
    search: ['kode', 'kode_supplier', 'nama', 'nama_supplier', 'email'],
  },

  /* 5 — AREA KERJA (Table 16 ERD v1.6) */
  'area-kerja': {
    title: 'Master Data — Area Kerja',
    sub: 'Zona geografis batas wilayah kerja sales (acuan geofencing & GPS Route Planning).',
    table: 'area_kerja',
    addLabel: 'Area',
    uniques: ['kode', 'kode_area'],
    columns: [
      { k: 'kode', l: 'Kode Area', render: (r) => r.kode || r.kode_area || '-' },
      { k: 'nama', l: 'Nama Area', render: (r) => r.nama || r.nama_wilayah || '-' },
      { k: 'kategori_area', l: 'Kategori', render: (r) => r.kategori_area || 'Urban' },
      { k: 'deskripsi', l: 'Deskripsi', render: (r) => r.deskripsi || r.deskripsi_area || '-' },
      { k: 'radius_km', l: 'Radius', fmt: 'km' },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'kode', l: 'Kode Area', type: 'text', required: true, max: 20 },
      { k: 'nama', l: 'Nama Wilayah / Area', type: 'text', required: true, max: 100 },
      {
        k: 'kategori_area',
        l: 'Kategori Area',
        type: 'select',
        required: true,
        default: 'Urban',
        options: [
          { v: 'Urban', l: 'Urban' },
          { v: 'Sub-urban', l: 'Sub-urban' },
          { v: 'Rural', l: 'Rural' },
        ],
      },
      { k: 'radius_km', l: 'Radius (km)', type: 'number', required: true, min: 0.1, max: 100, step: 0.1 },
      { k: 'lat', l: 'Titik Tengah — Latitude', type: 'number', required: true, min: -90, max: 90, step: 0.000001, notZero: true },
      { k: 'lng', l: 'Titik Tengah — Longitude', type: 'number', required: true, min: -180, max: 180, step: 0.000001, notZero: true },
      { k: 'deskripsi', l: 'Deskripsi Area', type: 'textarea', max: 250 },
    ],
    search: ['kode', 'kode_area', 'nama', 'nama_wilayah', 'kategori_area'],
  },

  /* 6 — SALES (Table 14 ERD v1.6) */
  sales: {
    title: 'Master Data — Sales',
    sub: 'Tenaga penjualan lapangan & struktur penugasan (wajib terhubung Supervisor + Area Kerja).',
    table: 'sales',
    addLabel: 'Sales',
    uniques: ['nik', 'email'],
    filterRefs: [
      { table: 'supervisor', field: 'supervisor_id', label: 'Supervisor' },
      { table: 'area_kerja', field: 'area_id', label: 'Area' },
    ],
    columns: [
      { k: 'nik', l: 'NIK' },
      { k: 'nama', l: 'Nama Lengkap', render: (r) => r.nama || r.name || '-' },
      { k: 'email', l: 'Email' },
      { k: 'telepon', l: 'Telepon', render: getPhone },
      { k: 'supervisor_id', l: 'Supervisor', render: spvName },
      { k: 'area_id', l: 'Area Kerja', render: areaName },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'nik', l: 'NIK', type: 'text', required: true, max: 20 },
      { k: 'nama', l: 'Nama Lengkap', type: 'text', required: true, max: 100 },
      { k: 'email', l: 'Email (untuk login)', type: 'text', required: true, email: true, max: 100 },
      { k: 'telepon', l: 'No. HP', type: 'text', required: true, max: 20 },
      { k: 'supervisor_id', l: 'Supervisor', type: 'select', required: true, optionsFrom: { table: 'supervisor', onlyActive: true } },
      { k: 'area_id', l: 'Area Kerja', type: 'select', required: true, optionsFrom: { table: 'area_kerja', onlyActive: true } },
      { k: 'target_penjualan', l: 'Target Penjualan (Rp)', type: 'number', min: 0, fmt: 'rupiah' },
    ],
    search: ['nik', 'nama', 'email'],
  },

  /* 7 — SUPERVISOR (Table 15 ERD v1.6 — kolom teks VARCHAR penanggung_jawab_area) */
  supervisor: {
    title: 'Master Data — Supervisor',
    sub: 'Struktur atasan & hierarki pengawasan tim sales.',
    table: 'supervisor',
    addLabel: 'Supervisor',
    uniques: ['nik', 'email'],
    columns: [
      { k: 'nik', l: 'NIK' },
      { k: 'nama', l: 'Nama Supervisor', render: (r) => r.nama || r.nama_supervisor || '-' },
      { k: 'email', l: 'Email' },
      { k: 'telepon', l: 'Telepon', render: getPhone },
      { k: 'penanggung_jawab_area', l: 'Area Tanggung Jawab', render: areaName },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'nik', l: 'NIK', type: 'text', required: true, max: 20 },
      { k: 'nama', l: 'Nama Lengkap', type: 'text', required: true, max: 100 },
      { k: 'email', l: 'Email', type: 'text', required: true, email: true, max: 100 },
      { k: 'telepon', l: 'No. Telepon', type: 'text', required: true, max: 20 },
      {
        k: 'penanggung_jawab_area',
        l: 'Area Tanggung Jawab',
        type: 'select',
        required: true,
        optionsFrom: {
          table: 'area_kerja',
          onlyActive: true,
          valueField: 'nama',
          labelField: 'nama',
        },
      },
    ],
    search: ['nik', 'nama', 'nama_supervisor', 'email', 'penanggung_jawab_area'],
  },

  /* 8 — OUTLET (Table 17 ERD v1.6) */
  outlet: {
    title: 'Master Data — Outlet',
    sub: 'Toko/pelanggan ritel lengkap dengan titik peta GPS & alamat otomatis.',
    table: 'outlet',
    addLabel: 'Outlet',
    uniques: ['kode', 'kode_outlet'],
    filterRefs: [{ table: 'area_kerja', field: 'area_id', label: 'Area' }],
    codeGen: { field: 'kode', prefix: 'OUT' },
    mapPicker: { latField: 'lat', lngField: 'lng', addressField: 'alamat', areaField: 'area_id' },
    columns: [
      { k: 'kode', l: 'Kode', render: (r) => r.kode || r.kode_outlet || '-' },
      { k: 'nama', l: 'Nama Outlet', render: (r) => r.nama || r.nama_outlet || '-' },
      { k: 'kategori', l: 'Kategori', render: (r) => r.kategori || r.kategori_outlet || 'Retail' },
      { k: 'sales_id', l: 'Sales PIC', render: salesName },
      { k: '_coords', l: 'Koordinat GPS', fmt: 'coords' },
      { k: 'area_id', l: 'Area', render: areaName },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'kode', l: 'Kode Outlet', type: 'text', required: true, max: 30 },
      { k: 'nama', l: 'Nama Outlet', type: 'text', required: true, max: 100 },
      { k: 'pemilik', l: 'Nama Pemilik', type: 'text', max: 100 },
      {
        k: 'kategori',
        l: 'Kategori Outlet',
        type: 'select',
        required: true,
        default: 'Retail',
        options: [
          { v: 'Retail', l: 'Retail' },
          { v: 'Warung', l: 'Warung' },
          { v: 'Minimarket', l: 'Minimarket' },
          { v: 'Grosir', l: 'Grosir' },
        ],
      },
      { k: 'area_id', l: 'Area Kerja', type: 'select', required: true, optionsFrom: { table: 'area_kerja', onlyActive: true } },
      { k: 'sales_id', l: 'Sales Penanggung Jawab', type: 'select', optionsFrom: { table: 'sales', onlyActive: true } },
      { k: 'lat', l: 'Latitude (-90 s.d 90)', type: 'number', required: true, min: -90, max: 90, step: 0.000001 },
      { k: 'lng', l: 'Longitude (-180 s.d 180)', type: 'number', required: true, min: -180, max: 180, step: 0.000001 },
      { k: 'telepon', l: 'Telepon', type: 'text', max: 20 },
      { k: 'alamat', l: 'Alamat', type: 'textarea', required: true, max: 250 },
    ],
    search: ['kode', 'kode_outlet', 'nama', 'nama_outlet', 'pemilik', 'alamat'],
  },

  /* 9 — KATEGORI PROSPEK (Table 18 ERD v1.6) */
  'kategori-prospek': {
    title: 'Master Data — Kategori Prospek',
    sub: 'Klasifikasi tingkatan potensi calon pelanggan (Hot/Warm/Cold Lead).',
    table: 'kategori_prospek',
    addLabel: 'Kategori',
    uniques: ['nama', 'nama_kategori'],
    columns: [
      { k: 'nama', l: 'Nama Kategori', render: (r) => r.nama || r.nama_kategori || '-' },
      { k: 'deskripsi', l: 'Deskripsi' },
      { k: 'prioritas', l: 'Prioritas' },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'nama', l: 'Nama Kategori', type: 'text', required: true, max: 100 },
      {
        k: 'prioritas',
        l: 'Prioritas',
        type: 'select',
        required: true,
        options: [
          { v: 'Tinggi', l: 'Tinggi' },
          { v: 'Sedang', l: 'Sedang' },
          { v: 'Rendah', l: 'Rendah' },
        ],
      },
      { k: 'deskripsi', l: 'Deskripsi / Syarat Kelayakan', type: 'textarea', max: 250 },
    ],
    search: ['nama', 'nama_kategori'],
  },

  /* 10 — JENIS TUGAS (Table 20 ERD v1.6) */
  tugas: {
    title: 'Master Data — Jenis Tugas',
    sub: 'Standarisasi aktivitas lapangan — menentukan formulir dinamis di Web Mobile.',
    table: 'jenis_tugas',
    addLabel: 'Jenis Tugas',
    uniques: ['nama'],
    columns: [
      { k: 'nama', l: 'Nama Tugas', render: (r) => r.nama || r.nama_tugas || '-' },
      { k: 'tipe', l: 'Tipe Aktivitas', fmt: 'tasktype' },
      { k: 'deskripsi', l: 'Deskripsi' },
      { k: 'estimasi_menit', l: 'Estimasi (menit)' },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'nama', l: 'Nama Tugas', type: 'text', required: true, max: 100 },
      {
        k: 'tipe',
        l: 'Tipe Aktivitas',
        type: 'select',
        required: true,
        options: [
          { v: 'order', l: 'Entry Order' },
          { v: 'audit', l: 'Audit Stok' },
          { v: 'display', l: 'Display Visual' },
          { v: 'billing', l: 'Penagihan' },
        ],
      },
      { k: 'deskripsi', l: 'Deskripsi', type: 'textarea', max: 250 },
      { k: 'estimasi_menit', l: 'Estimasi Durasi (menit)', type: 'number', required: true, min: 1, default: 15 },
    ],
    search: ['nama', 'nama_tugas', 'tipe', 'tipe_aktivitas'],
  },
};