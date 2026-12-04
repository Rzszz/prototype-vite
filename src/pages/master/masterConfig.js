/* =====================================================
   Konfigurasi entitas Master Data — dipakai EntityPage.jsx
   Dilengkapi dengan normalisasi kolom database MySQL & API Laravel.
===================================================== */

const ALNUM = /^[A-Za-z0-9-]+$/;
const PHONE = /^[0-9+()\-\s]{8,20}$/;

const NPWP_RE = /^\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}$/;
const TELP_RE = /^[0-9+()\-\s]{8,20}$/;
const REK_RE = /^[0-9]{5,50}$/;

/* Robust Getters untuk mencocokkan kolom MySQL & API Laravel */
const getPhone = (r) => r.telepon || r.kontak || r.no_telepon || r.no_telp || '-';
const getAreaId = (r) => r.area_id ?? r.area_kerja_id;

const areaName = (r, db) => {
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

const spvPic = (r, db) => spvName(r, db);
const bankKategori = (r) => (r.kategori === 'supplier' ? 'Rekening Supplier' : 'Rekening Perusahaan');

const supProducts = (r, db) => {
  const rels = (db.supplier_produk || []).filter((sp) => sp.supplier_id === r.id);
  const ids = rels.length ? rels.map((sp) => sp.produk_id) : (r.produk_ids || []);
  if (!ids.length) return '-';
  return ids.map((id) => {
    const p = (db.produk || []).find((x) => x.id === id);
    return p ? (p.sku || p.kode_produk) : `#${id}`;
  }).join(', ');
};

export const MASTER_CONFIG = {
  /* 1 — PERUSAHAAN */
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
      { k: 'npwp', l: 'NPWP', type: 'text', max: 20 },
      { k: 'alamat', l: 'Alamat', type: 'textarea', required: true, max: 200 },
      { k: 'telepon', l: 'Nomor Kontak', type: 'text', max: 16 },
      { k: 'email', l: 'Email Resmi', type: 'text', required: true, email: true, max: 100 },
      { k: 'logo', l: 'Logo (.JPG/.PNG maks 2 MB)', type: 'file' },
    ],
    search: ['nama', 'nama_perusahaan', 'npwp'],
  },

  /* 2 — BANK */
  bank: {
    title: 'Master Data — Bank',
    sub: 'Daftar rekening bank perusahaan & supplier — referensi pembayaran transfer dan tagihan.',
    table: 'bank',
    addLabel: 'Rekening Bank',
    autoGen: { field: 'kode', prefix: 'BNK' },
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
        default: 'perusahaan',
        options: [
          { v: 'perusahaan', l: 'Rekening Perusahaan' },
          { v: 'supplier', l: 'Rekening Supplier' },
        ],
      },
      { k: 'nama', l: 'Nama Bank', type: 'text', required: true, max: 100 },
      { k: 'no_rekening', l: 'No. Rekening', type: 'text', required: true, max: 50 },
      { k: 'atas_nama', l: 'Atas Nama', type: 'text', required: true, max: 100 },
    ],
    search: ['nama', 'nama_bank', 'no_rekening', 'atas_nama', 'atas_nama_rekening', 'kategori'],
  },

  /* 3 — GUDANG */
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
      { k: 'alamat', l: 'Alamat' },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'kode', l: 'Kode Gudang', type: 'text', required: true, max: 20 },
      { k: 'nama', l: 'Nama Gudang', type: 'text', required: true, max: 100 },
      { k: 'pic_id', l: 'Penanggung Jawab (PIC)', type: 'select', optionsFrom: { table: 'supervisor', onlyActive: true } },
      { k: 'alamat', l: 'Alamat', type: 'text', max: 200 },
      { k: 'status', l: 'Status Gudang', type: 'select', required: true, default: 'active',
        options: [{ v: 'active', l: 'Aktif' }, { v: 'inactive', l: 'Nonaktif' }] },
    ],
    search: ['kode', 'kode_gudang', 'nama', 'nama_gudang'],
  },

  /* 4 — SUPPLIER */
  supplier: {
    title: 'Master Data — Supplier',
    sub: 'Vendor pemasok barang ke gudang.',
    table: 'supplier',
    addLabel: 'Supplier',
    uniques: ['kode', 'kode_supplier'],
    filterRefs: [
      { table: 'supervisor', field: 'pic_id', label: 'PIC' },
    ],
    columns: [
      { k: 'kode', l: 'Kode', render: (r) => r.kode || r.kode_supplier || '-' },
      { k: 'nama', l: 'Nama Supplier', render: (r) => r.nama || r.nama_supplier || '-' },
      { k: 'pic_id', l: 'PIC', render: spvPic },
      { k: 'telepon', l: 'Telepon', render: getPhone },
      { k: 'produk_ids', l: 'Daftar Produk Dipasok', render: supProducts },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'kode', l: 'Kode Supplier', type: 'text', required: true, max: 20 },
      { k: 'nama', l: 'Nama Supplier', type: 'text', required: true, max: 100 },
      { k: 'pic_id', l: 'Nama PIC (Supervisor)', type: 'select', required: true, optionsFrom: { table: 'supervisor', onlyActive: true } },
      { k: 'telepon', l: 'No. Telepon', type: 'text', required: true },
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
    search: ['kode', 'kode_supplier', 'nama', 'nama_supplier'],
  },

  /* 5 — AREA KERJA */
  'area-kerja': {
    title: 'Master Data — Area Kerja',
    sub: 'Zona geografis batas wilayah kerja sales (acuan geofencing & GPS Route Planning).',
    table: 'area_kerja',
    addLabel: 'Area',
    uniques: ['kode', 'kode_area'],
    columns: [
      { k: 'kode', l: 'Kode Area', render: (r) => r.kode || r.kode_area || '-' },
      { k: 'nama', l: 'Nama Area', render: (r) => r.nama || r.nama_wilayah || '-' },
      { k: 'deskripsi', l: 'Deskripsi', render: (r) => r.deskripsi || r.deskripsi_area || '-' },
      { k: 'radius_km', l: 'Radius', fmt: 'km' },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'kode', l: 'Kode Area', type: 'text', required: true, max: 20 },
      { k: 'nama', l: 'Nama Area', type: 'text', required: true, max: 100 },
      { k: 'deskripsi', l: 'Deskripsi', type: 'textarea', max: 200 },
      { k: 'lat', l: 'Titik Tengah — Latitude', type: 'number', required: true, min: -90, max: 90, step: 0.0001, notZero: true },
      { k: 'lng', l: 'Titik Tengah — Longitude', type: 'number', required: true, min: -180, max: 180, step: 0.0001, notZero: true },
      { k: 'radius_km', l: 'Radius (km)', type: 'number', required: true, min: 1, max: 100 },
    ],
    search: ['kode', 'kode_area', 'nama', 'nama_wilayah'],
  },

  /* 6 — SALES */
  sales: {
    title: 'Master Data — Sales',
    sub: 'Tenaga penjualan lapangan & struktur penugasan (wajib terhubung Supervisor + Area Kerja).',
    table: 'sales',
    addLabel: 'Sales',
    uniques: ['nik', 'email'],
    filterRefs: [
      { table: 'supervisor', field: 'supervisor_id', label: 'Supervisor' },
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
      { k: 'nik', l: 'NIK', type: 'text', required: true, max: 16 },
      { k: 'nama', l: 'Nama Lengkap', type: 'text', required: true, max: 100 },
      { k: 'email', l: 'Email (untuk login)', type: 'text', required: true, email: true, max: 100 },
      { k: 'telepon', l: 'No. HP', type: 'text', required: true },
      { k: 'supervisor_id', l: 'Supervisor', type: 'select', required: true, optionsFrom: { table: 'supervisor', onlyActive: true } },
      { k: 'area_id', l: 'Area Kerja', type: 'select', required: true, optionsFrom: { table: 'area_kerja', onlyActive: true } },
      { k: 'target_penjualan', l: 'Target Penjualan (Rp)', type: 'number', min: 0, fmt: 'rupiah' },
    ],
    search: ['nik', 'nama', 'email'],
  },

  /* 7 — SUPERVISOR */
  supervisor: {
    title: 'Master Data — Supervisor',
    sub: 'Struktur atasan & hierarki pengawasan tim sales.',
    table: 'supervisor',
    addLabel: 'Supervisor',
    uniques: ['nik', 'email'],
    filterRefs: [
      { table: 'area_kerja', field: 'area_id', label: 'Area' },
    ],
    columns: [
      { k: 'nik', l: 'NIK' },
      { k: 'nama', l: 'Nama Supervisor', render: (r) => r.nama || r.nama_supervisor || '-' },
      { k: 'email', l: 'Email' },
      { k: 'telepon', l: 'Telepon', render: getPhone },
      { k: 'area_id', l: 'Area Tanggung Jawab', render: areaName },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'nik', l: 'NIK', type: 'text', required: true, max: 16 },
      { k: 'nama', l: 'Nama Lengkap', type: 'text', required: true, max: 100 },
      { k: 'email', l: 'Email', type: 'text', required: true, email: true, max: 100 },
      { k: 'telepon', l: 'No. Telepon', type: 'text', required: true },
      { k: 'area_id', l: 'Area Tanggung Jawab', type: 'select', required: true, optionsFrom: { table: 'area_kerja', onlyActive: true } },
    ],
    search: ['nik', 'nama', 'nama_supervisor', 'email'],
  },

  /* 8 — OUTLET */
  outlet: {
    title: 'Master Data — Outlet',
    sub: 'Toko/pelanggan ritel lengkap dengan titik peta GPS & alamat otomatis.',
    table: 'outlet',
    addLabel: 'Outlet',
    uniques: ['kode', 'kode_outlet'],
    filterRefs: [
      { table: 'area_kerja', field: 'area_id', label: 'Area' },
    ],
    codeGen: { field: 'kode', prefix: 'OUT' },
    mapPicker: { latField: 'lat', lngField: 'lng', addressField: 'alamat', areaField: 'area_id' },
    columns: [
      { k: 'kode', l: 'Kode', render: (r) => r.kode || r.kode_outlet || '-' },
      { k: 'nama', l: 'Nama Outlet', render: (r) => r.nama || r.nama_outlet || '-' },
      { k: '_coords', l: 'Koordinat GPS', fmt: 'coords' },
      { k: 'area_id', l: 'Area', render: areaName },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'kode', l: 'Kode Outlet', type: 'text', required: true, max: 30 },
      { k: 'nama', l: 'Nama Outlet', type: 'text', required: true, max: 100 },
      { k: 'pemilik', l: 'Nama Pemilik', type: 'text', max: 100 },
      { k: 'area_id', l: 'Area Kerja', type: 'select', required: true, optionsFrom: { table: 'area_kerja', onlyActive: true } },
      { k: 'lat', l: 'Latitude (-90 s.d 90)', type: 'number', required: true, min: -90, max: 90, step: 0.000001 },
      { k: 'lng', l: 'Longitude (-180 s.d 180)', type: 'number', required: true, min: -180, max: 180, step: 0.000001 },
      { k: 'alamat', l: 'Alamat', type: 'textarea', required: true, max: 200 },
      { k: 'telepon', l: 'Telepon', type: 'text', max: 15 },
      { k: 'kategori', l: 'Kategori Outlet', type: 'select', options: [
        { v: 'Retail', l: 'Retail' }, { v: 'Warung', l: 'Warung' },
        { v: 'Minimarket', l: 'Minimarket' }, { v: 'Grosir', l: 'Grosir' },
      ] },
    ],
    search: ['kode', 'kode_outlet', 'nama', 'nama_outlet', 'pemilik', 'alamat'],
  },

  /* 9 — KATEGORI PROSPEK */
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
      { k: 'nama', l: 'Nama Kategori', type: 'text', required: true, max: 50 },
      { k: 'prioritas', l: 'Prioritas', type: 'select', required: true, options: [
        { v: 'Tinggi', l: 'Tinggi' }, { v: 'Sedang', l: 'Sedang' }, { v: 'Rendah', l: 'Rendah' },
      ] },
      { k: 'deskripsi', l: 'Deskripsi / Syarat Kelayakan', type: 'textarea', max: 200 },
    ],
    search: ['nama', 'nama_kategori'],
  },

  /* 10 — JENIS TUGAS */
  tugas: {
    title: 'Master Data — Jenis Tugas',
    sub: 'Standarisasi aktivitas lapangan — menentukan formulir dinamis di Web Mobile.',
    table: 'jenis_tugas',
    addLabel: 'Jenis Tugas',
    uniques: ['nama'],
    columns: [
      { k: 'nama', l: 'Nama Tugas' },
      { k: 'tipe', l: 'Tipe Aktivitas', fmt: 'tasktype' },
      { k: 'deskripsi', l: 'Deskripsi' },
      { k: 'estimasi_menit', l: 'Estimasi (menit)' },
      { k: 'status', l: 'Status', fmt: 'status' },
    ],
    fields: [
      { k: 'nama', l: 'Nama Tugas', type: 'text', required: true, max: 100 },
      { k: 'tipe', l: 'Tipe Aktivitas', type: 'select', required: true, options: [
        { v: 'order', l: 'Entry Order' }, { v: 'audit', l: 'Audit Stok' },
        { v: 'display', l: 'Display Visual' }, { v: 'billing', l: 'Penagihan' },
      ] },
      { k: 'deskripsi', l: 'Deskripsi', type: 'textarea', max: 200 },
      { k: 'estimasi_menit', l: 'Estimasi Durasi (menit)', type: 'number', required: true, min: 1, default: 15 },
    ],
    search: ['nama', 'tipe'],
  },
};