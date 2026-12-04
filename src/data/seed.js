import { todayISO, addDays, nowStamp, TAX_RATE } from '../utils/helpers';

export function seed() {
  const t = todayISO();
  const y = addDays(t, -1);
  const d2 = addDays(t, -2);
  const d3 = addDays(t, -3);
  const d5 = addDays(t, -5);
  const d7 = addDays(t, -7);
  const d10 = addDays(t, -10);
  const d14 = addDays(t, -14);
  const ymd = (d) => d.replace(/-/g, '');
  const yr = new Date().getFullYear();

  return {
    /* ============================================================
       1. PENGGUNA SISTEM (RBAC: Admin, Supervisor, Sales, Finance)
       ============================================================ */
    users: [
      { id: 1, name: 'Raka Pratama (Admin)',   email: 'admin@sfa.co.id',      password: 'Admin123',   role: 'admin',      phone: '081200000001', status: 'active' },
      { id: 2, name: 'Budi Santoso (SPV 1)',   email: 'supervisor@sfa.co.id', password: 'Super123',   role: 'supervisor', phone: '081200000002', status: 'active' },
      { id: 3, name: 'Andi Wijaya',            email: 'sales1@sfa.co.id',     password: 'Sales123',   role: 'sales',      phone: '081200000003', status: 'active', salesId: 1 },
      { id: 14, name: 'Sales Umum',            email: 'sales@sfa.co.id',      password: 'Sales123',   role: 'sales',      phone: '081200000014', status: 'active', salesId: 1 },
      { id: 4, name: 'Cindy Claudia (Finance)',email: 'finance@sfa.co.id',    password: 'Finance123', role: 'finance',    phone: '081200000004', status: 'active' },
      { id: 5, name: 'Sari Wulandari (SPV 2)', email: 'sari.spv@sfa.co.id',   password: 'Super123',   role: 'supervisor', phone: '081200000005', status: 'active' },
      { id: 6, name: 'Rina Kusuma',            email: 'sales2@sfa.co.id',     password: 'Sales123',   role: 'sales',      phone: '081200000006', status: 'active', salesId: 2 },
      { id: 7, name: 'Dimas Prakoso',          email: 'sales3@sfa.co.id',     password: 'Sales123',   role: 'sales',      phone: '081200000007', status: 'active', salesId: 3 },
      { id: 8, name: 'Eko Prasetyo',           email: 'sales4@sfa.co.id',     password: 'Sales123',   role: 'sales',      phone: '081200000008', status: 'active', salesId: 4 },
      { id: 9, name: 'Maya Sari Dewi',         email: 'sales5@sfa.co.id',     password: 'Sales123',   role: 'sales',      phone: '081200000009', status: 'active', salesId: 5 },
      { id: 10, name: 'Fajar Hidayat',         email: 'sales6@sfa.co.id',     password: 'Sales123',   role: 'sales',      phone: '081200000010', status: 'active', salesId: 6 },
      { id: 11, name: 'Linda Kurniawan',       email: 'sales7@sfa.co.id',     password: 'Sales123',   role: 'sales',      phone: '081200000011', status: 'active', salesId: 7 },
      { id: 12, name: 'Hendra Setiawan',       email: 'finance2@sfa.co.id',   password: 'Finance123', role: 'finance',    phone: '081200000012', status: 'active' },
      { id: 13, name: 'Aulia Rahma',           email: 'spv3@sfa.co.id',       password: 'Super123',   role: 'supervisor', phone: '081200000013', status: 'active' },
    ],

    /* ============================================================
       2.SUPERVISOR & SALES LAPANGAN
       ============================================================ */
    area_kerja: [
      { id: 1, kode: 'AR-YK1', nama: 'Area Jogja Pusat & Malioboro',    deskripsi: 'Danurejan, Gondokusuman, Kraton, Malioboro', kategori_area: 'Urban',     latitude: -7.7956, longitude: 110.3695, radius_km: 5, status: 'active' },
      { id: 2, kode: 'AR-YK2', nama: 'Area Sleman Timur & Kampus',      deskripsi: 'Gejayan, Seturan, Condongcatur, Kaliurang',  kategori_area: 'Urban',     latitude: -7.7681, longitude: 110.3789, radius_km: 6, status: 'active' },
      { id: 3, kode: 'AR-YK3', nama: 'Area Bantul & Wisata Selatan',    deskripsi: 'Bantul Kota, Sewon, Imogiri, Parangtritis',  kategori_area: 'Sub-urban', latitude: -7.8680, longitude: 110.3380, radius_km: 7, status: 'active' },
      { id: 4, kode: 'AR-YK4', nama: 'Area Sleman Barat & Kulon Progo', deskripsi: 'Godean, Mlati Barat, Wates, Sentolo',        kategori_area: 'Sub-urban', latitude: -7.7850, longitude: 110.2850, radius_km: 8, status: 'active' },
      { id: 5, kode: 'AR-YK5', nama: 'Area Gunungkidul & Wonosari',     deskripsi: 'Wonosari, Panggang, Tanjungsari, Playen',    kategori_area: 'Rural',     latitude: -7.8050, longitude: 110.5980, radius_km: 9, status: 'active' },
      { id: 6, kode: 'AR-YK6', nama: 'Area Sleman Utara & Klaten',      deskripsi: 'Klidon, Ngaglik, Sleman Utara, Prambanan',   kategori_area: 'Sub-urban', latitude: -7.7180, longitude: 110.4180, radius_km: 7, status: 'active' },
    ],

    supervisor: [
      { id: 1, nik: '3201012307850001', nama: 'Budi Santoso',   email: 'supervisor@sfa.co.id', telepon: '081200000002', area_id: 1, status: 'active' },
      { id: 2, nik: '3201024808900002', nama: 'Sari Wulandari', email: 'sari.spv@sfa.co.id',   telepon: '081200000005', area_id: 3, status: 'active' },
      { id: 3, nik: '3201031109850003', nama: 'Aulia Rahma',    email: 'spv3@sfa.co.id',       telepon: '081200000013', area_id: 5, status: 'active' },
    ],

    sales: [
      { id: 1, nik: '3201012509980001', nama: 'Andi Wijaya',     email: 'sales1@sfa.co.id', telepon: '081200000003', supervisor_id: 1, area_id: 1, target_penjualan: 60000000, status: 'active' },
      { id: 2, nik: '3201024509950002', nama: 'Rina Kusuma',     email: 'sales2@sfa.co.id', telepon: '081200000006', supervisor_id: 1, area_id: 2, target_penjualan: 55000000, status: 'active' },
      { id: 3, nik: '3201031709970003', nama: 'Dimas Prakoso',   email: 'sales3@sfa.co.id', telepon: '081200000007', supervisor_id: 2, area_id: 3, target_penjualan: 50000000, status: 'active' },
      { id: 4, nik: '3201041108960004', nama: 'Eko Prasetyo',    email: 'sales4@sfa.co.id', telepon: '081200000008', supervisor_id: 2, area_id: 4, target_penjualan: 45000000, status: 'active' },
      { id: 5, nik: '3201052109990005', nama: 'Maya Sari Dewi',  email: 'sales5@sfa.co.id', telepon: '081200000009', supervisor_id: 3, area_id: 5, target_penjualan: 40000000, status: 'active' },
      { id: 6, nik: '3201061409960006', nama: 'Fajar Hidayat',   email: 'sales6@sfa.co.id', telepon: '081200000010', supervisor_id: 3, area_id: 6, target_penjualan: 38000000, status: 'active' },
      { id: 7, nik: '3201070909940007', nama: 'Linda Kurniawan', email: 'sales7@sfa.co.id', telepon: '081200000011', supervisor_id: 1, area_id: 2, target_penjualan: 42000000, status: 'active' },
    ],

    /* ============================================================
       3. IDENTITAS LEGAL PERUSAHAAN & BANK PEMBAYARAN
       ============================================================ */
    perusahaan: [
      {
        id: 1,
        nama: 'PT Distribusi Nusantara Mandiri',
        npwp: '01.234.567.8-901.000',
        alamat: 'Kawasan Industri Sleman, Jl. Magelang KM 9.5, Mlati, Sleman, D.I. Yogyakarta 55285',
        telepon: '0274-885912',
        email: 'corporate@distribusinusantara.co.id',
        logo: '',
        status: 'active'
      },
    ],

    bank: [
      { id: 1, kode: 'BCA-01', nama: 'Bank Central Asia (BCA)',      no_rekening: '8465019283',      atas_nama: 'PT Distribusi Nusantara Mandiri', status: 'active' },
      { id: 2, kode: 'BRI-01', nama: 'Bank Rakyat Indonesia (BRI)',  no_rekening: '012301002345508', atas_nama: 'PT Distribusi Nusantara Mandiri', status: 'active' },
      { id: 3, kode: 'MDR-01', nama: 'Bank Mandiri',                 no_rekening: '1370019827364',   atas_nama: 'PT Distribusi Nusantara Mandiri', status: 'active' },
      { id: 4, kode: 'BNI-01', nama: 'Bank Negara Indonesia (BNI)',  no_rekening: '0981726354',      atas_nama: 'PT Distribusi Nusantara Mandiri', status: 'active' },
      { id: 5, kode: 'BSI-01', nama: 'Bank Syariah Indonesia (BSI)', no_rekening: '7100829182',      atas_nama: 'PT Distribusi Nusantara Mandiri', status: 'active' },
    ],

    /* ============================================================
       4. GUDANG LOGISTIK & SUPPLIER
       ============================================================ */
    gudang: [
      { id: 1,  kode: 'GDG-SLM', nama: 'Gudang Pusat Logistik Sleman',     alamat: 'Jl. Magelang KM 9.5, Mlati, Sleman',              is_utama: true,  status: 'active' },
      { id: 2,  kode: 'GDG-YK1', nama: 'Gudang Hub Yogyakarta Kota',       alamat: 'Jl. Solo KM 4.5, Gondokusuman, Yogyakarta',      is_utama: false, status: 'active' },
      { id: 3,  kode: 'GDG-BTL', nama: 'Gudang Distribusi Bantul Hub',     alamat: 'Kawasan Industri Piyungan, Bantul',              is_utama: false, status: 'active' },
      { id: 4,  kode: 'GDG-KP',  nama: 'Gudang Cabang Kulon Progo',        alamat: 'Jl. Wates KM 12, Sentolo, Kulon Progo',          is_utama: false, status: 'active' },
      { id: 5,  kode: 'GDG-GK',  nama: 'Gudang Cabang Gunungkidul',        alamat: 'Jl. Wonosari KM 28, Playen, Gunungkidul',        is_utama: false, status: 'active' },
      { id: 6,  kode: 'GDG-MGL', nama: 'Gudang Transit Magelang Selatan',  alamat: 'Jl. Soekarno-Hatta No. 42, Mertoyudan, Magelang', is_utama: false, status: 'active' },
      { id: 7,  kode: 'GDG-KLT', nama: 'Gudang Distribusi Klaten Raya',    alamat: 'Jl. Jogja-Solo KM 24, Delanggu, Klaten',         is_utama: false, status: 'active' },
      { id: 8,  kode: 'GDG-SLO', nama: 'Gudang Regional Solo & Sukoharjo', alamat: 'Kompleks Pergudangan Palur Blok C4, Sukoharjo',  is_utama: false, status: 'active' },
      { id: 9,  kode: 'GDG-PWR', nama: 'Gudang Sub-Hub Purworejo',         alamat: 'Jl. Tentara Pelajar No. 18, Banyuurip, Purworejo', is_utama: false, status: 'active' },
      { id: 10, kode: 'GDG-CLD', nama: 'Gudang Cold Storage Ringroad',     alamat: 'Jl. Ringroad Utara No. 88, Depok, Sleman',       is_utama: false, status: 'active' },
    ],

    supplier: [
      { id: 1,  kode: 'SUP-001', nama: 'PT Indofood CBP Sukses Makmur Tbk', supervisor_id: 1, bank_id: 1, no_rekening: '0019283746', atas_nama: 'PT Indofood CBP Sukses Makmur',   telepon: '024-7601234', alamat: 'Kawasan Industri Candi, Semarang',           status: 'active' },
      { id: 2,  kode: 'SUP-002', nama: 'PT Unilever Indonesia Distribusi',  supervisor_id: 1, bank_id: 3, no_rekening: '1400098172', atas_nama: 'PT Unilever Indonesia Tbk',       telepon: '031-8912345', alamat: 'Rungkut Industri Kav. 12, Surabaya',         status: 'active' },
      { id: 3,  kode: 'SUP-003', nama: 'PT Mayora Indah Distribusi Tbk',    supervisor_id: 2, bank_id: 1, no_rekening: '5270192834', atas_nama: 'PT Mayora Indah Tbk',             telepon: '021-5912345', alamat: 'Jl. Daan Mogot KM 18, Tangerang',            status: 'active' },
      { id: 4,  kode: 'SUP-004', nama: 'PT Wings Surya Distribusi Jogja',   supervisor_id: 2, bank_id: 2, no_rekening: '0123010098', atas_nama: 'PT Wings Surya',                  telepon: '0274-489123', alamat: 'Jl. Ring Road Timur, Banguntapan, Bantul',   status: 'active' },
      { id: 5,  kode: 'SUP-005', nama: 'CV Sumber Pangan Makmur Abadi',     supervisor_id: 1, bank_id: 4, no_rekening: '0887123456', atas_nama: 'CV Sumber Pangan Makmur Abadi',   telepon: '0271-654321', alamat: 'Kompleks Pergudangan Palur, Sukoharjo',      status: 'active' },
      { id: 6,  kode: 'SUP-006', nama: 'PT Nestlé Indonesia Distribusi',    supervisor_id: 3, bank_id: 3, no_rekening: '1240087654', atas_nama: 'PT Nestlé Indonesia',             telepon: '021-3041234', alamat: 'Kawasan Industri Karawang, Jawa Barat',      status: 'active' },
      { id: 7,  kode: 'SUP-007', nama: 'PT Garudafood Putra Putri Jaya',    supervisor_id: 3, bank_id: 1, no_rekening: '2180091827', atas_nama: 'PT Garudafood Putra Putri Jaya',  telepon: '021-7591234', alamat: 'Jl. Tanjung Barat, Jakarta Selatan',         status: 'active' },
      { id: 8,  kode: 'SUP-008', nama: 'PT Santos Jaya Abadi (Kapal Api)',  supervisor_id: 1, bank_id: 2, no_rekening: '0098123477', atas_nama: 'PT Santos Jaya Abadi',            telepon: '031-7882345', alamat: 'Jl. Raya Gilang No. 159, Taman, Sidoarjo',   status: 'active' },
      { id: 9,  kode: 'SUP-009', nama: 'PT Tirta Investama (Danone Aqua)',  supervisor_id: 2, bank_id: 3, no_rekening: '1370009912', atas_nama: 'PT Tirta Investama',              telepon: '0272-321456', alamat: 'Jl. Raya Klaten-Solo KM 11, Polanharjo',     status: 'active' },
      { id: 10, kode: 'SUP-010', nama: 'PT Sinar Sosro Kantor Wilayah DIY', supervisor_id: 2, bank_id: 1, no_rekening: '4560192831', atas_nama: 'PT Sinar Sosro',                  telepon: '0274-512890', alamat: 'Jl. Magelang KM 7.2, Mlati, Sleman',         status: 'active' },
      { id: 11, kode: 'SUP-011', nama: 'PT Frisian Flag Indonesia Jateng',  supervisor_id: 3, bank_id: 3, no_rekening: '1350088123', atas_nama: 'PT Frisian Flag Indonesia',       telepon: '024-8412900', alamat: 'Jl. Majapahit No. 210, Pedurungan, Semarang', status: 'active' },
      { id: 12, kode: 'SUP-012', nama: 'PT Kalbe Farma Consumer Health',    supervisor_id: 1, bank_id: 1, no_rekening: '6010928374', atas_nama: 'PT Kalbe Farma Tbk',              telepon: '021-4287388', alamat: 'Kawasan Industri Delta Silicon, Cikarang',   status: 'active' },
      { id: 13, kode: 'SUP-013', nama: 'PT Kino Indonesia Distribusi DIY',  supervisor_id: 3, bank_id: 4, no_rekening: '0441928375', atas_nama: 'PT Kino Indonesia Tbk',           telepon: '0274-623411', alamat: 'Jl. Godean KM 6.5, Gamping, Sleman',         status: 'active' },
      { id: 14, kode: 'SUP-014', nama: 'PT Ultra Prima Abadi (OT Group)',   supervisor_id: 2, bank_id: 2, no_rekening: '0188273645', atas_nama: 'PT Ultra Prima Abadi',            telepon: '021-5839777', alamat: 'Jl. Lingkar Luar Barat Kav. 35, Jakarta',    status: 'active' },
      { id: 15, kode: 'SUP-015', nama: 'CV Mitra Sembako Nusantara Jogja',  supervisor_id: 1, bank_id: 4, no_rekening: '0772819203', atas_nama: 'CV Mitra Sembako Nusantara',      telepon: '0274-378910', alamat: 'Jl. Parangtritis KM 5, Sewon, Bantul',       status: 'active' },
    ],

    supplier_produk: [
      // SUP-001: PT Indofood CBP Sukses Makmur Tbk
      { id: 1,  supplier_id: 1,  produk_id: 1,  harga_beli_supplier: 2542  },
      { id: 2,  supplier_id: 1,  produk_id: 2,  harga_beli_supplier: 1180  },
      { id: 3,  supplier_id: 1,  produk_id: 7,  harga_beli_supplier: 68500 },
      { id: 4,  supplier_id: 1,  produk_id: 8,  harga_beli_supplier: 30667 },
      { id: 27, supplier_id: 1,  produk_id: 3,  harga_beli_supplier: 1550  },
      { id: 28, supplier_id: 1,  produk_id: 18, harga_beli_supplier: 11650 },

      // SUP-002: PT Unilever Indonesia Distribusi
      { id: 5,  supplier_id: 2,  produk_id: 10, harga_beli_supplier: 17800 },
      { id: 6,  supplier_id: 2,  produk_id: 11, harga_beli_supplier: 22000 },
      { id: 7,  supplier_id: 2,  produk_id: 12, harga_beli_supplier: 12100 },
      { id: 8,  supplier_id: 2,  produk_id: 16, harga_beli_supplier: 16500 },
      { id: 29, supplier_id: 2,  produk_id: 14, harga_beli_supplier: 10950 },

      // SUP-003: PT Mayora Indah Distribusi Tbk
      { id: 9,  supplier_id: 3,  produk_id: 4,  harga_beli_supplier: 6400  },
      { id: 10, supplier_id: 3,  produk_id: 5,  harga_beli_supplier: 6500  },
      { id: 11, supplier_id: 3,  produk_id: 6,  harga_beli_supplier: 13200 },
      { id: 12, supplier_id: 3,  produk_id: 17, harga_beli_supplier: 10167 },
      { id: 30, supplier_id: 3,  produk_id: 24, harga_beli_supplier: 20200 },
      { id: 31, supplier_id: 3,  produk_id: 25, harga_beli_supplier: 20900 },

      // SUP-004: PT Wings Surya Distribusi Jogja
      { id: 13, supplier_id: 4,  produk_id: 13, harga_beli_supplier: 14000 },
      { id: 14, supplier_id: 4,  produk_id: 14, harga_beli_supplier: 10800 },
      { id: 15, supplier_id: 4,  produk_id: 15, harga_beli_supplier: 9700  },
      { id: 32, supplier_id: 4,  produk_id: 1,  harga_beli_supplier: 2510  },
      { id: 33, supplier_id: 4,  produk_id: 10, harga_beli_supplier: 17650 },
      { id: 34, supplier_id: 4,  produk_id: 12, harga_beli_supplier: 11950 },

      // SUP-005: CV Sumber Pangan Makmur Abadi
      { id: 16, supplier_id: 5,  produk_id: 3,  harga_beli_supplier: 1583  },
      { id: 17, supplier_id: 5,  produk_id: 9,  harga_beli_supplier: 15500 },
      { id: 18, supplier_id: 5,  produk_id: 18, harga_beli_supplier: 11800 },
      { id: 19, supplier_id: 5,  produk_id: 19, harga_beli_supplier: 2600  },
      { id: 20, supplier_id: 5,  produk_id: 20, harga_beli_supplier: 8542  },
      { id: 35, supplier_id: 5,  produk_id: 7,  harga_beli_supplier: 69000 },

      // SUP-006: PT Nestlé Indonesia Distribusi
      { id: 21, supplier_id: 6,  produk_id: 21, harga_beli_supplier: 19800 },
      { id: 22, supplier_id: 6,  produk_id: 22, harga_beli_supplier: 3950  },
      { id: 23, supplier_id: 6,  produk_id: 23, harga_beli_supplier: 66000 },
      { id: 36, supplier_id: 6,  produk_id: 5,  harga_beli_supplier: 6450  },

      // SUP-007: PT Garudafood Putra Putri Jaya
      { id: 24, supplier_id: 7,  produk_id: 24, harga_beli_supplier: 20500 },
      { id: 25, supplier_id: 7,  produk_id: 25, harga_beli_supplier: 21200 },
      { id: 26, supplier_id: 7,  produk_id: 26, harga_beli_supplier: 4800  },
      { id: 37, supplier_id: 7,  produk_id: 6,  harga_beli_supplier: 13050 },

      // SUP-008: PT Santos Jaya Abadi (Kapal Api)
      { id: 38, supplier_id: 8,  produk_id: 5,  harga_beli_supplier: 6350  },
      { id: 39, supplier_id: 8,  produk_id: 17, harga_beli_supplier: 9950  },
      { id: 40, supplier_id: 8,  produk_id: 22, harga_beli_supplier: 3890  },

      // SUP-009: PT Tirta Investama (Danone Aqua)
      { id: 41, supplier_id: 9,  produk_id: 2,  harga_beli_supplier: 1150  },
      { id: 42, supplier_id: 9,  produk_id: 3,  harga_beli_supplier: 1540  },
      { id: 43, supplier_id: 9,  produk_id: 19, harga_beli_supplier: 2520  },

      // SUP-010: PT Sinar Sosro Kantor Wilayah DIY
      { id: 44, supplier_id: 10, produk_id: 4,  harga_beli_supplier: 6280  },
      { id: 45, supplier_id: 10, produk_id: 19, harga_beli_supplier: 2550  },
      { id: 46, supplier_id: 10, produk_id: 20, harga_beli_supplier: 8400  },

      // SUP-011: PT Frisian Flag Indonesia Jateng
      { id: 47, supplier_id: 11, produk_id: 21, harga_beli_supplier: 19500 },
      { id: 48, supplier_id: 11, produk_id: 23, harga_beli_supplier: 65200 },

      // SUP-012: PT Kalbe Farma Consumer Health
      { id: 49, supplier_id: 12, produk_id: 16, harga_beli_supplier: 16200 },
      { id: 50, supplier_id: 12, produk_id: 22, harga_beli_supplier: 3900  },

      // SUP-013: PT Kino Indonesia Distribusi DIY
      { id: 51, supplier_id: 13, produk_id: 11, harga_beli_supplier: 21600 },
      { id: 52, supplier_id: 13, produk_id: 13, harga_beli_supplier: 13850 },
      { id: 53, supplier_id: 13, produk_id: 15, harga_beli_supplier: 9550  },

      // SUP-014: PT Ultra Prima Abadi (OT Group)
      { id: 54, supplier_id: 14, produk_id: 6,  harga_beli_supplier: 12950 },
      { id: 55, supplier_id: 14, produk_id: 26, harga_beli_supplier: 4700  },

      // SUP-015: CV Mitra Sembako Nusantara Jogja
      { id: 56, supplier_id: 15, produk_id: 8,  harga_beli_supplier: 30400 },
      { id: 57, supplier_id: 15, produk_id: 9,  harga_beli_supplier: 15300 },
      { id: 58, supplier_id: 15, produk_id: 18, harga_beli_supplier: 11600 },
    ],

    /* ============================================================
       5. KATALOG PRODUK FMCG LENGKAP (30 Item)
       ============================================================ */
    kategori_produk: [
      { id: 1, kode: 'KAT-01', nama: 'Minuman',             deskripsi: 'Produk minuman kemasan & sachet',      status: 'active' },
      { id: 2, kode: 'KAT-02', nama: 'Snack',               deskripsi: 'Makanan ringan, biskuit, wafer',       status: 'active' },
      { id: 3, kode: 'KAT-03', nama: 'Sembako',             deskripsi: 'Kebutuhan pokok harian',               status: 'active' },
      { id: 4, kode: 'KAT-04', nama: 'Perawatan Diri',      deskripsi: 'Sabun, sampo, pasta gigi, kebersihan', status: 'active' },
      { id: 5, kode: 'KAT-05', nama: 'Bumbu Dapur',         deskripsi: 'Kecap, saus, penyedap',                status: 'active' },
      { id: 6, kode: 'KAT-06', nama: 'Rokok',               deskripsi: 'Produk tembakau',                      status: 'active' },
      { id: 7, kode: 'KAT-07', nama: 'Susu & Makanan Bayi', deskripsi: 'Susu bubuk & nutrisi',                 status: 'active' },
    ],

    satuan_produk: [
      { id: 1, kode: 'PCS', nama: 'Pcs',     deskripsi: 'Satuan eceran terkecil', status: 'active' },
      { id: 2, kode: 'KTN', nama: 'Karton',  deskripsi: 'Kemasan dus besar',      status: 'active' },
      { id: 3, kode: 'RCG', nama: 'Renceng', deskripsi: 'Kemasan renteng sachet', status: 'active' },
      { id: 4, kode: 'BOX', nama: 'Box',     deskripsi: 'Kemasan kotak kecil',    status: 'active' },
      { id: 5, kode: 'SAK', nama: 'Sak',     deskripsi: 'Kemasan karung',         status: 'active' },
      { id: 6, kode: 'BKS', nama: 'Bungkus', deskripsi: 'Kemasan bungkus rokok',  status: 'active' },
    ],

    // Catatan: Harga beli & jual di tabel utama mengacu pada satuan dasar (terkecil)
    produk: [
      { id: 1,  sku: 'PRD-001', nama: 'Teh Kotak Jasmine 250ml',         kategori_id: 1, satuan_dasar_id: 1, harga_beli: 2542,  harga_jual: 3000,  stok_minimum: 240, status: 'active' },
      { id: 2,  sku: 'PRD-002', nama: 'Kopi Susu Espresso Sachet 20gr',  kategori_id: 1, satuan_dasar_id: 1, harga_beli: 1180,  harga_jual: 1450,  stok_minimum: 200, status: 'active' },
      { id: 3,  sku: 'PRD-003', nama: 'Air Mineral Gunung 600ml',        kategori_id: 1, satuan_dasar_id: 1, harga_beli: 1583,  harga_jual: 1917,  stok_minimum: 240, status: 'active' },
      { id: 4,  sku: 'PRD-004', nama: 'Keripik Singkong Pedas Manis',    kategori_id: 2, satuan_dasar_id: 1, harga_beli: 6400,  harga_jual: 8500,  stok_minimum: 50,  status: 'active' },
      { id: 5,  sku: 'PRD-005', nama: 'Biskuit Coklat Sandwich 120gr',   kategori_id: 2, satuan_dasar_id: 1, harga_beli: 6500,  harga_jual: 7667,  stok_minimum: 60,  status: 'active' },
      { id: 6,  sku: 'PRD-006', nama: 'Wafer Keju Crispy Box 150gr',     kategori_id: 2, satuan_dasar_id: 4, harga_beli: 13200, harga_jual: 16500, stok_minimum: 40,  status: 'active' },
      { id: 7,  sku: 'PRD-007', nama: 'Beras Pandan Wangi Super 5kg',    kategori_id: 3, satuan_dasar_id: 5, harga_beli: 68500, harga_jual: 76000, stok_minimum: 50,  status: 'active' },
      { id: 8,  sku: 'PRD-008', nama: 'Minyak Goreng Sawit Pouch 2L',    kategori_id: 3, satuan_dasar_id: 1, harga_beli: 30667, harga_jual: 34000, stok_minimum: 60,  status: 'active' },
      { id: 9,  sku: 'PRD-009', nama: 'Gula Pasir Tebu Kristal 1kg',     kategori_id: 3, satuan_dasar_id: 1, harga_beli: 15500, harga_jual: 17000, stok_minimum: 100, status: 'active' },
      { id: 10, sku: 'PRD-010', nama: 'Sabun Mandi Cair Refill 450ml',   kategori_id: 4, satuan_dasar_id: 1, harga_beli: 17800, harga_jual: 22500, stok_minimum: 50,  status: 'active' },
      { id: 11, sku: 'PRD-011', nama: 'Sampo Anti Ketombe Menthol 160ml',kategori_id: 4, satuan_dasar_id: 1, harga_beli: 22000, harga_jual: 27500, stok_minimum: 40,  status: 'active' },
      { id: 12, sku: 'PRD-012', nama: 'Pasta Gigi Fresh White 190gr',    kategori_id: 4, satuan_dasar_id: 1, harga_beli: 12100, harga_jual: 15500, stok_minimum: 50,  status: 'active' },
      { id: 13, sku: 'PRD-013', nama: 'Deterjen Bubuk Konsentrat 800gr', kategori_id: 4, satuan_dasar_id: 1, harga_beli: 14000, harga_jual: 16250, stok_minimum: 60,  status: 'active' },
      { id: 14, sku: 'PRD-014', nama: 'Pencuci Piring Jeruk Nipis 750ml',kategori_id: 4, satuan_dasar_id: 1, harga_beli: 10800, harga_jual: 14000, stok_minimum: 60,  status: 'active' },
      { id: 15, sku: 'PRD-015', nama: 'Pembersih Lantai Lavender 750ml', kategori_id: 4, satuan_dasar_id: 1, harga_beli: 9700,  harga_jual: 12500, stok_minimum: 50,  status: 'active' },
      { id: 16, sku: 'PRD-016', nama: 'Kecap Manis Kedelai Hitam 550ml', kategori_id: 5, satuan_dasar_id: 1, harga_beli: 16500, harga_jual: 19000, stok_minimum: 60,  status: 'active' },
      { id: 17, sku: 'PRD-017', nama: 'Saus Sambal Extra Pedas 335ml',   kategori_id: 5, satuan_dasar_id: 1, harga_beli: 10167, harga_jual: 12000, stok_minimum: 60,  status: 'active' },
      { id: 18, sku: 'PRD-018', nama: 'Tepung Terigu Serbaguna 1kg',     kategori_id: 3, satuan_dasar_id: 1, harga_beli: 11800, harga_jual: 13500, stok_minimum: 100, status: 'active' },
      { id: 19, sku: 'PRD-019', nama: 'Mie Instan Goreng Spesial',       kategori_id: 3, satuan_dasar_id: 1, harga_beli: 2600,  harga_jual: 2950,  stok_minimum: 400, status: 'active' },
      { id: 20, sku: 'PRD-020', nama: 'Susu Kental Manis Putih 370gr',   kategori_id: 1, satuan_dasar_id: 1, harga_beli: 8542,  harga_jual: 9688,  stok_minimum: 240, status: 'active' },
      { id: 21, sku: 'PRD-021', nama: 'Bubuk Coklat Milo 220gr',         kategori_id: 1, satuan_dasar_id: 1, harga_beli: 19800, harga_jual: 24500, stok_minimum: 40,  status: 'active' },
      { id: 22, sku: 'PRD-022', nama: 'Kopi Kapal Api Sachet 18gr',      kategori_id: 1, satuan_dasar_id: 1, harga_beli: 3950,  harga_jual: 4625,  stok_minimum: 400, status: 'active' },
      { id: 23, sku: 'PRD-023', nama: 'Susu Bubuk Dancow 400gr',         kategori_id: 7, satuan_dasar_id: 1, harga_beli: 66000, harga_jual: 78500, stok_minimum: 30,  status: 'active' },
      { id: 24, sku: 'PRD-024', nama: 'Rokok Surya Mild 16 btng',        kategori_id: 6, satuan_dasar_id: 6, harga_beli: 20500, harga_jual: 24500, stok_minimum: 50,  status: 'active' },
      { id: 25, sku: 'PRD-025', nama: 'Rokok Gudang Garam Merah',        kategori_id: 6, satuan_dasar_id: 6, harga_beli: 21200, harga_jual: 25500, stok_minimum: 50,  status: 'active' },
      { id: 26, sku: 'PRD-026', nama: 'Permen Kopi Kapsul 40gr',         kategori_id: 2, satuan_dasar_id: 1, harga_beli: 4800,  harga_jual: 6500,  stok_minimum: 100, status: 'active' },
      { id: 27, sku: 'PRD-027', nama: 'Minyak Kelapa Sawit 1L Botol',    kategori_id: 3, satuan_dasar_id: 1, harga_beli: 18900, harga_jual: 22500, stok_minimum: 50,  status: 'active' },
      { id: 28, sku: 'PRD-028', nama: 'Teh Celup Kotak 25 sachet',       kategori_id: 1, satuan_dasar_id: 4, harga_beli: 14200, harga_jual: 18500, stok_minimum: 50,  status: 'active' },
      { id: 29, sku: 'PRD-029', nama: 'Sarden Kaleng 155gr',             kategori_id: 3, satuan_dasar_id: 1, harga_beli: 10500, harga_jual: 13500, stok_minimum: 50,  status: 'active' },
      { id: 30, sku: 'PRD-030', nama: 'Biskuit Marie 250gr',             kategori_id: 2, satuan_dasar_id: 1, harga_beli: 7200,  harga_jual: 9500,  stok_minimum: 50,  status: 'active' },
    ],

    // Konversi satuan bertingkat (misal: 1 Karton PRD-001 = 24 Pcs)
    produk_satuan: [
      { id: 1,  produk_id: 1,  satuan_id: 2, rasio_konversi: 24, harga_jual_satuan: 72000,  is_default: true },
      { id: 2,  produk_id: 2,  satuan_id: 3, rasio_konversi: 10, harga_jual_satuan: 14500,  is_default: true },
      { id: 3,  produk_id: 3,  satuan_id: 2, rasio_konversi: 24, harga_jual_satuan: 46000,  is_default: true },
      { id: 4,  produk_id: 5,  satuan_id: 2, rasio_konversi: 12, harga_jual_satuan: 92000,  is_default: true },
      { id: 5,  produk_id: 8,  satuan_id: 2, rasio_konversi: 6,  harga_jual_satuan: 204000, is_default: true },
      { id: 6,  produk_id: 9,  satuan_id: 2, rasio_konversi: 20, harga_jual_satuan: 340000, is_default: true },
      { id: 7,  produk_id: 13, satuan_id: 2, rasio_konversi: 12, harga_jual_satuan: 195000, is_default: true },
      { id: 8,  produk_id: 16, satuan_id: 2, rasio_konversi: 12, harga_jual_satuan: 228000, is_default: true },
      { id: 9,  produk_id: 17, satuan_id: 2, rasio_konversi: 12, harga_jual_satuan: 144000, is_default: true },
      { id: 10, produk_id: 18, satuan_id: 2, rasio_konversi: 10, harga_jual_satuan: 135000, is_default: true },
      { id: 11, produk_id: 19, satuan_id: 2, rasio_konversi: 40, harga_jual_satuan: 118000, is_default: true },
      { id: 12, produk_id: 20, satuan_id: 2, rasio_konversi: 48, harga_jual_satuan: 465000, is_default: true },
      { id: 13, produk_id: 22, satuan_id: 2, rasio_konversi: 40, harga_jual_satuan: 185000, is_default: true },
    ],

    // Stok disimpan dalam satuan dasar (Pcs/Sak/Box/Bks) per Gudang
    produk_gudang: [
      { id: 1,  produk_id: 1,  gudang_id: 1, stok_aktual: 10800, stok_dipesan: 360  },
      { id: 2,  produk_id: 2,  gudang_id: 1, stok_aktual: 12000, stok_dipesan: 300  },
      { id: 3,  produk_id: 3,  gudang_id: 1, stok_aktual: 14400, stok_dipesan: 0    },
      { id: 4,  produk_id: 4,  gudang_id: 1, stok_aktual: 580,   stok_dipesan: 100  },
      { id: 5,  produk_id: 5,  gudang_id: 1, stok_aktual: 2640,  stok_dipesan: 96   },
      { id: 6,  produk_id: 6,  gudang_id: 1, stok_aktual: 400,   stok_dipesan: 25   },
      { id: 7,  produk_id: 7,  gudang_id: 1, stok_aktual: 350,   stok_dipesan: 155  },
      { id: 8,  produk_id: 8,  gudang_id: 1, stok_aktual: 1680,  stok_dipesan: 330  },
      { id: 9,  produk_id: 9,  gudang_id: 1, stok_aktual: 3800,  stok_dipesan: 400  },
      { id: 10, produk_id: 10, gudang_id: 1, stok_aktual: 520,   stok_dipesan: 40   },
      { id: 11, produk_id: 11, gudang_id: 1, stok_aktual: 310,   stok_dipesan: 0    },
      { id: 12, produk_id: 12, gudang_id: 1, stok_aktual: 480,   stok_dipesan: 30   },
      { id: 13, produk_id: 13, gudang_id: 1, stok_aktual: 1800,  stok_dipesan: 0    },
      { id: 14, produk_id: 14, gudang_id: 1, stok_aktual: 640,   stok_dipesan: 0    },
      { id: 15, produk_id: 15, gudang_id: 1, stok_aktual: 380,   stok_dipesan: 0    },
      { id: 16, produk_id: 16, gudang_id: 1, stok_aktual: 2040,  stok_dipesan: 120  },
      { id: 17, produk_id: 17, gudang_id: 1, stok_aktual: 2520,  stok_dipesan: 0    },
      { id: 18, produk_id: 18, gudang_id: 1, stok_aktual: 2400,  stok_dipesan: 250  },
      { id: 19, produk_id: 19, gudang_id: 1, stok_aktual: 20000, stok_dipesan: 1680 },
      { id: 20, produk_id: 20, gudang_id: 1, stok_aktual: 6240,  stok_dipesan: 480  },
      { id: 21, produk_id: 21, gudang_id: 1, stok_aktual: 320,   stok_dipesan: 0    },
      { id: 22, produk_id: 22, gudang_id: 1, stok_aktual: 11600, stok_dipesan: 400  },
      { id: 23, produk_id: 23, gudang_id: 1, stok_aktual: 210,   stok_dipesan: 0    },
      { id: 24, produk_id: 24, gudang_id: 1, stok_aktual: 500,   stok_dipesan: 50   },
      { id: 25, produk_id: 25, gudang_id: 1, stok_aktual: 420,   stok_dipesan: 0    },
      { id: 26, produk_id: 26, gudang_id: 1, stok_aktual: 700,   stok_dipesan: 0    },
      { id: 27, produk_id: 27, gudang_id: 1, stok_aktual: 410,   stok_dipesan: 0    },
      { id: 28, produk_id: 28, gudang_id: 1, stok_aktual: 360,   stok_dipesan: 0    },
      { id: 29, produk_id: 29, gudang_id: 1, stok_aktual: 450,   stok_dipesan: 0    },
      { id: 30, produk_id: 30, gudang_id: 1, stok_aktual: 500,   stok_dipesan: 0    },
    ],

    // Log awal masuknya stok ke gudang
    riwayat_mutasi_stok: [
      { id: 1,  produk_id: 1,  gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 10800, saldo_akhir: 10800, referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 2,  produk_id: 2,  gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 12000, saldo_akhir: 12000, referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 3,  produk_id: 3,  gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 14400, saldo_akhir: 14400, referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 4,  produk_id: 4,  gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 580,   saldo_akhir: 580,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 5,  produk_id: 5,  gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 2640,  saldo_akhir: 2640,  referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 6,  produk_id: 6,  gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 400,   saldo_akhir: 400,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 7,  produk_id: 7,  gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 350,   saldo_akhir: 350,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 8,  produk_id: 8,  gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 1680,  saldo_akhir: 1680,  referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 9,  produk_id: 9,  gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 3800,  saldo_akhir: 3800,  referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 10, produk_id: 10, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 520,   saldo_akhir: 520,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 11, produk_id: 11, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 310,   saldo_akhir: 310,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 12, produk_id: 12, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 480,   saldo_akhir: 480,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 13, produk_id: 13, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 1800,  saldo_akhir: 1800,  referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 14, produk_id: 14, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 640,   saldo_akhir: 640,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 15, produk_id: 15, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 380,   saldo_akhir: 380,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 16, produk_id: 16, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 2040,  saldo_akhir: 2040,  referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 17, produk_id: 17, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 2520,  saldo_akhir: 2520,  referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 18, produk_id: 18, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 2400,  saldo_akhir: 2400,  referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 19, produk_id: 19, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 20000, saldo_akhir: 20000, referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 20, produk_id: 20, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 6240,  saldo_akhir: 6240,  referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 21, produk_id: 21, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 320,   saldo_akhir: 320,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 22, produk_id: 22, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 11600, saldo_akhir: 11600, referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 23, produk_id: 23, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 210,   saldo_akhir: 210,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 24, produk_id: 24, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 500,   saldo_akhir: 500,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 25, produk_id: 25, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 420,   saldo_akhir: 420,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 26, produk_id: 26, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 700,   saldo_akhir: 700,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 27, produk_id: 27, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 410,   saldo_akhir: 410,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 28, produk_id: 28, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 360,   saldo_akhir: 360,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 29, produk_id: 29, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 450,   saldo_akhir: 450,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
      { id: 30, produk_id: 30, gudang_id: 1, tipe_mutasi: 'Masuk', jumlah_dasar: 500,   saldo_akhir: 500,   referensi_dokumen: 'INIT-SEED', keterangan: 'Saldo awal sistem', created_at: nowStamp() },
    ],

    /* ============================================================
       6. MASTER OUTLET PELANGGAN (40 Outlet di 6 Area)
       ============================================================ */
    outlet: [
      { id: 1,  kode: `OUT-${yr}-001`, nama: 'Toko Kelontong Barokah',          pemilik: 'Bpk. H. Slamet',      alamat: 'Jl. Malioboro No. 24, Danurejan',            latitude: -7.7942, longitude: 110.3661, telepon: '081310000001', area_id: 1, penanggung_jawab_sales_id: 1, kategori_outlet: 'Retail',     status: 'active' },
      { id: 2,  kode: `OUT-${yr}-002`, nama: 'Minimarket Prawiro Jaya',          pemilik: 'Ibu Hj. Yuli',        alamat: 'Jl. Prawirotaman No. 18, Mergangsan',        latitude: -7.8185, longitude: 110.3702, telepon: '081310000002', area_id: 1, penanggung_jawab_sales_id: 1, kategori_outlet: 'Minimarket', status: 'active' },
      { id: 3,  kode: `OUT-${yr}-003`, nama: 'Grosir Sembako Sinar Makmur',      pemilik: 'Bpk. Hendrawan',      alamat: 'Jl. Brigjen Katamso No. 88, Gondomanan',     latitude: -7.8052, longitude: 110.3715, telepon: '081310000003', area_id: 1, penanggung_jawab_sales_id: 1, kategori_outlet: 'Grosir',     status: 'active' },
      { id: 4,  kode: `OUT-${yr}-004`, nama: 'Warung Rejeki Bu Tini',           pemilik: 'Ibu Tini Hartati',    alamat: 'Jl. Sosrowijayan No. 42, Gedongtengen',      latitude: -7.7915, longitude: 110.3644, telepon: '081310000004', area_id: 1, penanggung_jawab_sales_id: 1, kategori_outlet: 'Warung',     status: 'active' },
      { id: 5,  kode: `OUT-${yr}-005`, nama: 'Toko Surya Kencana',               pemilik: 'Bpk. Agus Santoso',   alamat: 'Jl. Sultan Agung No. 54, Gunungketur',       latitude: -7.8021, longitude: 110.3768, telepon: '081310000005', area_id: 1, penanggung_jawab_sales_id: 1, kategori_outlet: 'Retail',     status: 'active' },
      { id: 6,  kode: `OUT-${yr}-006`, nama: 'Minimarket Seturan Sejahtera',     pemilik: 'Ibu Melani',          alamat: 'Jl. Seturan Raya No. 12, Depok, Sleman',     latitude: -7.7712, longitude: 110.4085, telepon: '081310000006', area_id: 2, penanggung_jawab_sales_id: 2, kategori_outlet: 'Minimarket', status: 'active' },
      { id: 7,  kode: `OUT-${yr}-007`, nama: 'Toko Berkah Gejayan',              pemilik: 'Bpk. Dwi Cahyo',      alamat: 'Jl. Affandi (Gejayan) No. 30, Sleman',       latitude: -7.7681, longitude: 110.3889, telepon: '081310000007', area_id: 2, penanggung_jawab_sales_id: 7, kategori_outlet: 'Retail',     status: 'active' },
      { id: 8,  kode: `OUT-${yr}-008`, nama: 'Grosir Kaliurang Mandiri',         pemilik: 'Bpk. Rahmat Subroto', alamat: 'Jl. Kaliurang KM 6.2, Kentungan, Sleman',    latitude: -7.7523, longitude: 110.3812, telepon: '081310000008', area_id: 2, penanggung_jawab_sales_id: 2, kategori_outlet: 'Grosir',     status: 'active' },
      { id: 9,  kode: `OUT-${yr}-009`, nama: 'Warung Mahasiswa Bu Dewi',         pemilik: 'Ibu Dewi Sartika',    alamat: 'Jl. Moses Gatotkaca No. 8, Caturtunggal',    latitude: -7.7794, longitude: 110.3921, telepon: '081310000009', area_id: 2, penanggung_jawab_sales_id: 2, kategori_outlet: 'Warung',     status: 'active' },
      { id: 10, kode: `OUT-${yr}-010`, nama: 'Toko Rejeki Condongcatur',         pemilik: 'Bpk. Gunawan',        alamat: 'Jl. Anggajaya 1 No. 45, Condongcatur',       latitude: -7.7592, longitude: 110.4011, telepon: '081310000010', area_id: 2, penanggung_jawab_sales_id: 7, kategori_outlet: 'Retail',     status: 'active' },
      { id: 11, kode: `OUT-${yr}-011`, nama: 'Toko Maju Makmur Bantul',         pemilik: 'Ibu Sri Rahayu',      alamat: 'Jl. Jend. Sudirman No. 30, Bantul Kota',     latitude: -7.8891, longitude: 110.3294, telepon: '081310000011', area_id: 3, penanggung_jawab_sales_id: 3, kategori_outlet: 'Retail',     status: 'active' },
      { id: 12, kode: `OUT-${yr}-012`, nama: 'Grosir Sembako Parangtritis',     pemilik: 'Bpk. H. Marzuki',     alamat: 'Jl. Parangtritis KM 7, Sewon, Bantul',       latitude: -7.8482, longitude: 110.3615, telepon: '081310000012', area_id: 3, penanggung_jawab_sales_id: 3, kategori_outlet: 'Grosir',     status: 'active' },
      { id: 13, kode: `OUT-${yr}-013`, nama: 'Warung Berkah Imogiri',           pemilik: 'Ibu Narti',           alamat: 'Jl. Imogiri Timur KM 10, Jetis, Bantul',     latitude: -7.8724, longitude: 110.3842, telepon: '081310000013', area_id: 3, penanggung_jawab_sales_id: 3, kategori_outlet: 'Warung',     status: 'active' },
      { id: 14, kode: `OUT-${yr}-014`, nama: 'Minimarket Kasihan Sehat',        pemilik: 'Bpk. Tri Wibowo',     alamat: 'Jl. Bibis Raya, Kasihan, Bantul',            latitude: -7.8285, longitude: 110.3341, telepon: '081310000014', area_id: 3, penanggung_jawab_sales_id: 3, kategori_outlet: 'Minimarket', status: 'active' },
      { id: 15, kode: `OUT-${yr}-015`, nama: 'Toko Sumber Rejeki Bantul',       pemilik: 'Bpk. Darto',          alamat: 'Jl. Bantul KM 5, Dongkelan, Sewon',          latitude: -7.8212, longitude: 110.3541, telepon: '081310000015', area_id: 3, penanggung_jawab_sales_id: 3, kategori_outlet: 'Retail',     status: 'active' },
      { id: 16, kode: `OUT-${yr}-016`, nama: 'Toko Sembako Godean Jaya',        pemilik: 'Ibu Ratna Susanti',   alamat: 'Jl. Godean KM 8.5, Sidokarto, Sleman',       latitude: -7.7694, longitude: 110.3012, telepon: '081310000016', area_id: 4, penanggung_jawab_sales_id: 4, kategori_outlet: 'Retail',     status: 'active' },
      { id: 17, kode: `OUT-${yr}-017`, nama: 'Minimarket Sentolo Sentosa',      pemilik: 'Bpk. Joko Purnomo',   alamat: 'Jl. Wates KM 15, Sentolo, Kulon Progo',      latitude: -7.8592, longitude: 110.2284, telepon: '081310000017', area_id: 4, penanggung_jawab_sales_id: 4, kategori_outlet: 'Minimarket', status: 'active' },
      { id: 18, kode: `OUT-${yr}-018`, nama: 'Grosir Berkah Kulon Progo',       pemilik: 'Bpk. H. Supardi',     alamat: 'Jl. Diponegoro No. 22, Wates Kota',          latitude: -7.8598, longitude: 110.1584, telepon: '081310000018', area_id: 4, penanggung_jawab_sales_id: 4, kategori_outlet: 'Grosir',     status: 'active' },
      { id: 19, kode: `OUT-${yr}-019`, nama: 'Warung Sederhana Bu Warsi',       pemilik: 'Ibu Warsini',         alamat: 'Jl. Kebon Agung No. 14, Seyegan, Sleman',    latitude: -7.7345, longitude: 110.3120, telepon: '081310000019', area_id: 4, penanggung_jawab_sales_id: 4, kategori_outlet: 'Warung',     status: 'active' },
      { id: 20, kode: `OUT-${yr}-020`, nama: 'Toko Kelontong Mlati Makmur',     pemilik: 'Bpk. Teguh Wibisono', alamat: 'Jl. Magelang KM 7.5, Mlati, Sleman',         latitude: -7.7420, longitude: 110.3620, telepon: '081310000020', area_id: 4, penanggung_jawab_sales_id: 4, kategori_outlet: 'Retail',     status: 'active' },
      { id: 21, kode: `OUT-${yr}-021`, nama: 'Toko Karya Wonosari',             pemilik: 'Ibu Sri Murni',       alamat: 'Jl. Sudirman No. 10, Wonosari, Gunungkidul', latitude: -7.8050, longitude: 110.5980, telepon: '081310000021', area_id: 5, penanggung_jawab_sales_id: 5, kategori_outlet: 'Retail',     status: 'active' },
      { id: 22, kode: `OUT-${yr}-022`, nama: 'Minimarket Tanjungsari Sejahtera',pemilik: 'Bpk. H. Bambang',     alamat: 'Jl. Raya Tanjungsari KM 3, Gunungkidul',     latitude: -7.7820, longitude: 110.6120, telepon: '081310000022', area_id: 5, penanggung_jawab_sales_id: 5, kategori_outlet: 'Minimarket', status: 'active' },
      { id: 23, kode: `OUT-${yr}-023`, nama: 'Warung Panggang Abadi',           pemilik: 'Ibu Ratna',           alamat: 'Jl. Raya Panggang No. 8, Gunungkidul',       latitude: -7.8520, longitude: 110.6340, telepon: '081310000023', area_id: 5, penanggung_jawab_sales_id: 5, kategori_outlet: 'Warung',     status: 'active' },
      { id: 24, kode: `OUT-${yr}-024`, nama: 'Grosir Sembako Playen',           pemilik: 'Bpk. Sugeng',         alamat: 'Jl. Raya Playen No. 45, Gunungkidul',        latitude: -7.7520, longitude: 110.5680, telepon: '081310000024', area_id: 5, penanggung_jawab_sales_id: 5, kategori_outlet: 'Grosir',     status: 'active' },
      { id: 25, kode: `OUT-${yr}-025`, nama: 'Toko Rahayu Klaten',              pemilik: 'Bpk. Rahmat',         alamat: 'Jl. Raya Solo No. 67, Klaten',               latitude: -7.7180, longitude: 110.5980, telepon: '081310000025', area_id: 6, penanggung_jawab_sales_id: 6, kategori_outlet: 'Retail',     status: 'active' },
      { id: 26, kode: `OUT-${yr}-026`, nama: 'Minimarket Prambanan Indah',      pemilik: 'Ibu Sri',             alamat: 'Jl. Raya Magelang No. 12, Prambanan',        latitude: -7.7050, longitude: 110.5020, telepon: '081310000026', area_id: 6, penanggung_jawab_sales_id: 6, kategori_outlet: 'Minimarket', status: 'active' },
      { id: 27, kode: `OUT-${yr}-027`, nama: 'Warung Klaten Jaya',              pemilik: 'Bpk. Joko',           alamat: 'Jl. Ahmad Yani No. 34, Klaten',              latitude: -7.7250, longitude: 110.5850, telepon: '081310000027', area_id: 6, penanggung_jawab_sales_id: 6, kategori_outlet: 'Warung',     status: 'active' },
      { id: 28, kode: `OUT-${yr}-028`, nama: 'Toko Sejahtera Klaten',           pemilik: 'Ibu Tri',             alamat: 'Jl. MT Haryono No. 19, Klaten',              latitude: -7.7320, longitude: 110.5980, telepon: '081310000028', area_id: 6, penanggung_jawab_sales_id: 6, kategori_outlet: 'Retail',     status: 'active' },
      { id: 29, kode: `OUT-${yr}-029`, nama: 'Grosir Sembako Ngawen',           pemilik: 'Bpk. Wibowo',         alamat: 'Jl. Raya Ngawen No. 12, Klaten',             latitude: -7.6850, longitude: 110.5450, telepon: '081310000029', area_id: 6, penanggung_jawab_sales_id: 6, kategori_outlet: 'Grosir',     status: 'active' },
      { id: 30, kode: `OUT-${yr}-030`, nama: 'Warung Bu Sri Rejeki',            pemilik: 'Ibu Sri Rejeki',      alamat: 'Jl. Solo-Klaten No. 8, Klaten',              latitude: -7.7450, longitude: 110.6020, telepon: '081310000030', area_id: 6, penanggung_jawab_sales_id: 6, kategori_outlet: 'Warung',     status: 'active' },
      { id: 31, kode: `OUT-${yr}-031`, nama: 'Toko Anugrah Sejahtera',          pemilik: 'Bpk. Anugrah',        alamat: 'Jl. Kaliurang KM 10, Cangkringan, Sleman',   latitude: -7.6920, longitude: 110.4120, telepon: '081310000031', area_id: 2, penanggung_jawab_sales_id: 7, kategori_outlet: 'Retail',     status: 'active' },
      { id: 32, kode: `OUT-${yr}-032`, nama: 'Minimarket Cangkringan Indah',    pemilik: 'Ibu Ratna Dewi',      alamat: 'Jl. Kaliurang KM 12, Cangkringan',           latitude: -7.6850, longitude: 110.4180, telepon: '081310000032', area_id: 2, penanggung_jawab_sales_id: 7, kategori_outlet: 'Minimarket', status: 'active' },
      { id: 33, kode: `OUT-${yr}-033`, nama: 'Warung Bu Sulastri',              pemilik: 'Ibu Sulastri',        alamat: 'Jl. Maguwoharjo No. 23, Depok, Sleman',      latitude: -7.7650, longitude: 110.3980, telepon: '081310000033', area_id: 2, penanggung_jawab_sales_id: 2, kategori_outlet: 'Warung',     status: 'active' },
      { id: 34, kode: `OUT-${yr}-034`, nama: 'Toko Mandiri Wates',              pemilik: 'Bpk. Wibisono',       alamat: 'Jl. Diponegoro No. 5, Wates, Kulon Progo',   latitude: -7.8550, longitude: 110.1950, telepon: '081310000034', area_id: 4, penanggung_jawab_sales_id: 4, kategori_outlet: 'Retail',     status: 'active' },
      { id: 35, kode: `OUT-${yr}-035`, nama: 'Minimarket Kulon Progo Sejahtera',pemilik: 'Ibu Yanti',           alamat: 'Jl. Wates KM 8, Temon, Kulon Progo',         latitude: -7.8250, longitude: 110.2150, telepon: '081310000035', area_id: 4, penanggung_jawab_sales_id: 4, kategori_outlet: 'Minimarket', status: 'active' },
      { id: 36, kode: `OUT-${yr}-036`, nama: 'Grosir Sembako Sentolo',          pemilik: 'Bpk. Hadi',           alamat: 'Jl. Wates KM 10, Sentolo',                   latitude: -7.8450, longitude: 110.2250, telepon: '081310000036', area_id: 4, penanggung_jawab_sales_id: 4, kategori_outlet: 'Grosir',     status: 'active' },
      { id: 37, kode: `OUT-${yr}-037`, nama: 'Warung Bu Mardi',                 pemilik: 'Ibu Mardi',           alamat: 'Jl. Magelang KM 10, Mlati, Sleman',          latitude: -7.7350, longitude: 110.3750, telepon: '081310000037', area_id: 4, penanggung_jawab_sales_id: 4, kategori_outlet: 'Warung',     status: 'active' },
      { id: 38, kode: `OUT-${yr}-038`, nama: 'Toko Berkat Imogiri',             pemilik: 'Bpk. Mardi',          alamat: 'Jl. Imogiri No. 15, Jetis, Bantul',          latitude: -7.8750, longitude: 110.3820, telepon: '081310000038', area_id: 3, penanggung_jawab_sales_id: 3, kategori_outlet: 'Retail',     status: 'active' },
      { id: 39, kode: `OUT-${yr}-039`, nama: 'Minimarket Sewon Makmur',         pemilik: 'Ibu Sartini',         alamat: 'Jl. Parangtritis KM 5, Sewon, Bantul',       latitude: -7.8650, longitude: 110.3550, telepon: '081310000039', area_id: 3, penanggung_jawab_sales_id: 3, kategori_outlet: 'Minimarket', status: 'active' },
      { id: 40, kode: `OUT-${yr}-040`, nama: 'Toko Abadi Parangtritis',         pemilik: 'Bpk. H. Imam',        alamat: 'Jl. Parangtritis KM 8, Sanden, Bantul',      latitude: -7.8850, longitude: 110.3720, telepon: '081310000040', area_id: 3, penanggung_jawab_sales_id: 3, kategori_outlet: 'Retail',     status: 'active' },
    ],

    /* ============================================================
       7. KATEGORI PROSPEK & JENIS TUGAS
       ============================================================ */
    kategori_prospek: [
      { id: 1, nama: 'Hot Lead (Prioritas Tinggi)',  deskripsi: 'Potensi omzet > Rp 25 Juta/bulan, closing ≤ 3 hari',              prioritas: 'Tinggi', status: 'active' },
      { id: 2, nama: 'Warm Lead (Prioritas Sedang)', deskripsi: 'Potensi omzet Rp 10–25 Juta/bulan, butuh presentasi & negosiasi', prioritas: 'Sedang', status: 'active' },
      { id: 3, nama: 'Cold Lead (Prospek Awal)',     deskripsi: 'Toko baru buka atau baru terdata oleh tim survey',                prioritas: 'Rendah', status: 'active' },
    ],

    jenis_tugas: [
      { id: 1, nama: 'Penjualan / Entry Order',  tipe: 'order',   deskripsi: 'Pencatatan pesanan produk dan restock toko',       estimasi_menit: 20, status: 'active' },
      { id: 2, nama: 'Audit Fisik & Stok Toko',  tipe: 'audit',   deskripsi: 'Verifikasi kondisi toko fisik dan stok fisik',     estimasi_menit: 25, status: 'active' },
      { id: 3, nama: 'Dokumentasi Foto Display', tipe: 'display', deskripsi: 'Pemotretan pajangan produk & materi promosi POSM', estimasi_menit: 10, status: 'active' },
      { id: 4, nama: 'Penagihan Piutang Toko',   tipe: 'billing', deskripsi: 'Penagihan invoice tempo & tanda terima pembayaran',estimasi_menit: 15, status: 'active' },
    ],

    /* ============================================================
       8. AGENDA TUGAS RUTE SALES (24 Tugas across multiple dates)
       ============================================================ */
    tugas_sales: [
      { id: 1,  tanggal: t,  sales_id: 1, outlet_id: 1,  tipe: 'order',   status: 'in_progress', catatan: 'Restock produk teh kotak & biskuit.',                     created_at: nowStamp(), completed_at: null },
      { id: 2,  tanggal: t,  sales_id: 1, outlet_id: 3,  tipe: 'order',   status: 'pending',     catatan: 'Prioritas grosir, tawarkan promo karton minyak.',         created_at: nowStamp(), completed_at: null },
      { id: 3,  tanggal: t,  sales_id: 1, outlet_id: 2,  tipe: 'audit',   status: 'pending',     catatan: 'Audit display rak depan dan stock-take.',                 created_at: nowStamp(), completed_at: null },
      { id: 4,  tanggal: t,  sales_id: 2, outlet_id: 6,  tipe: 'order',   status: 'in_progress', catatan: 'Minimarket minta pengiriman pagi.',                       created_at: nowStamp(), completed_at: null },
      { id: 5,  tanggal: t,  sales_id: 2, outlet_id: 8,  tipe: 'billing', status: 'pending',     catatan: 'Tagihan termin 14 hari invoice INV-001.',                 created_at: nowStamp(), completed_at: null },
      { id: 6,  tanggal: t,  sales_id: 3, outlet_id: 11, tipe: 'order',   status: 'pending',     catatan: 'Pesanan beras & minyak goreng.',                          created_at: nowStamp(), completed_at: null },
      { id: 7,  tanggal: t,  sales_id: 3, outlet_id: 12, tipe: 'audit',   status: 'pending',     catatan: 'Audit fisik grosir Sembako Parangtritis.',                created_at: nowStamp(), completed_at: null },
      { id: 8,  tanggal: t,  sales_id: 4, outlet_id: 16, tipe: 'order',   status: 'pending',     catatan: 'Restock toko sembako Godean.',                            created_at: nowStamp(), completed_at: null },
      { id: 9,  tanggal: t,  sales_id: 4, outlet_id: 17, tipe: 'billing', status: 'pending',     catatan: 'Tagihan piutang termin 30 hari.',                         created_at: nowStamp(), completed_at: null },
      { id: 10, tanggal: t,  sales_id: 5, outlet_id: 21, tipe: 'order',   status: 'pending',     catatan: 'Order beras dan gula Wonosari.',                          created_at: nowStamp(), completed_at: null },
      { id: 11, tanggal: t,  sales_id: 5, outlet_id: 22, tipe: 'order',   status: 'pending',     catatan: 'Minimarket Tanjungsari butuh restock.',                   created_at: nowStamp(), completed_at: null },
      { id: 12, tanggal: t,  sales_id: 6, outlet_id: 25, tipe: 'order',   status: 'pending',     catatan: 'Order rutin toko Klaten.',                                created_at: nowStamp(), completed_at: null },
      { id: 13, tanggal: t,  sales_id: 6, outlet_id: 26, tipe: 'order',   status: 'pending',     catatan: 'Restock minimarket Prambanan.',                           created_at: nowStamp(), completed_at: null },
      { id: 14, tanggal: t,  sales_id: 7, outlet_id: 7,  tipe: 'order',   status: 'pending',     catatan: 'Restock Toko Berkah Gejayan.',                            created_at: nowStamp(), completed_at: null },
      { id: 15, tanggal: t,  sales_id: 7, outlet_id: 10, tipe: 'order',   status: 'pending',     catatan: 'Order toko Condongcatur.',                                created_at: nowStamp(), completed_at: null },
      { id: 16, tanggal: y,  sales_id: 1, outlet_id: 4,  tipe: 'order',   status: 'done',        catatan: 'Selesai entry order Rp 1.480.000.',                       created_at: nowStamp(), completed_at: nowStamp() },
      { id: 17, tanggal: y,  sales_id: 1, outlet_id: 5,  tipe: 'display', status: 'done',        catatan: 'Foto display rak depan sudah diunggah.',                  created_at: nowStamp(), completed_at: nowStamp() },
      { id: 18, tanggal: y,  sales_id: 2, outlet_id: 7,  tipe: 'audit',   status: 'done',        catatan: 'Audit toko skor 88, layak plafon kredit.',                created_at: nowStamp(), completed_at: nowStamp() },
      { id: 19, tanggal: y,  sales_id: 2, outlet_id: 9,  tipe: 'billing', status: 'done',        catatan: 'Penagihan lunas via transfer bank.',                      created_at: nowStamp(), completed_at: nowStamp() },
      { id: 20, tanggal: d2, sales_id: 3, outlet_id: 13, tipe: 'order',   status: 'done',        catatan: 'Selesai order sederhana.',                                created_at: nowStamp(), completed_at: nowStamp() },
      { id: 21, tanggal: d2, sales_id: 3, outlet_id: 14, tipe: 'audit',   status: 'done',        catatan: 'Audit fisik dan POSM.',                                   created_at: nowStamp(), completed_at: nowStamp() },
      { id: 22, tanggal: d2, sales_id: 4, outlet_id: 18, tipe: 'order',   status: 'failed',      catatan: 'Toko tutup saat sales berkunjung (hari libur keluarga).', created_at: nowStamp(), completed_at: null },
      { id: 23, tanggal: d3, sales_id: 4, outlet_id: 19, tipe: 'billing', status: 'done',        catatan: 'Tagihan lunas tunai.',                                    created_at: nowStamp(), completed_at: nowStamp() },
      { id: 24, tanggal: d3, sales_id: 1, outlet_id: 2,  tipe: 'order',   status: 'done',        catatan: 'Restock teh kotak 40 karton.',                            created_at: nowStamp(), completed_at: nowStamp() },
    ],

    /* ============================================================
      9. PENAWARAN HARGA (QUOTATIONS & QUOTATION_DETAILS)
       ============================================================ */
    quotations: [
      { id: 1,  no_quotation: `QUO-${ymd(t)}-SAL-001-001`,   tanggal: t,   sales_id: 1, outlet_id: 3,  total_dpp: 3475200, diskon_total: 64800,   persentase_ppn: TAX_RATE, nominal_ppn: 382272, total_akhir: 3857472, status: 'Draft',             berlaku_sampai: addDays(t, 14),   metode_pembayaran: 'Termin',   termin_hari: 14,   catatan: 'Penawaran paket bundling awal bulan.',                                         created_at: nowStamp() },
      { id: 2,  no_quotation: `QUO-${ymd(t)}-SAL-002-001`,   tanggal: t,   sales_id: 2, outlet_id: 6,  total_dpp: 6936000, diskon_total: 1224000, persentase_ppn: TAX_RATE, nominal_ppn: 762960, total_akhir: 7698960, status: 'Menunggu Approval', berlaku_sampai: addDays(t, 7),    metode_pembayaran: 'Transfer', termin_hari: null, catatan: 'Diskon 15% untuk pembukaan minimarket cabang baru (perlu izin supervisor).', created_at: nowStamp() },
      { id: 3,  no_quotation: `QUO-${ymd(t)}-SAL-003-001`,   tanggal: t,   sales_id: 3, outlet_id: 11, total_dpp: 3610000, diskon_total: 190000,  persentase_ppn: TAX_RATE, nominal_ppn: 397100, total_akhir: 4007100, status: 'Terkirim',          berlaku_sampai: addDays(t, 10),   metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Diskon 5% grosir beras 50 sak.',                                             created_at: nowStamp() },
      { id: 4,  no_quotation: `QUO-${ymd(t)}-SAL-004-001`,   tanggal: t,   sales_id: 4, outlet_id: 16, total_dpp: 6750000, diskon_total: 0,       persentase_ppn: TAX_RATE, nominal_ppn: 742500, total_akhir: 7492500, status: 'Draft',             berlaku_sampai: addDays(t, 7),    metode_pembayaran: 'Termin',   termin_hari: 14,   catatan: 'Penawaran tepung terigu 50 karton.',                                           created_at: nowStamp() },
      { id: 5,  no_quotation: `QUO-${ymd(y)}-SAL-001-002`,   tanggal: y,   sales_id: 1, outlet_id: 2,  total_dpp: 1450000, diskon_total: 0,       persentase_ppn: TAX_RATE, nominal_ppn: 159500, total_akhir: 1609500, status: 'Terkirim',          berlaku_sampai: addDays(t, 7),    metode_pembayaran: 'Transfer', termin_hari: null, catatan: 'Dokumen penawaran telah dikirim via WhatsApp ke pemilik.',                    created_at: nowStamp() },
      { id: 6,  no_quotation: `QUO-${ymd(y)}-SAL-003-001`,   tanggal: y,   sales_id: 3, outlet_id: 11, total_dpp: 2918400, diskon_total: 121600,  persentase_ppn: TAX_RATE, nominal_ppn: 321024, total_akhir: 3239424, status: 'Disetujui',         berlaku_sampai: addDays(t, 10),   metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Diskon 4% disetujui Supervisor — siap konversi ke order.',                     created_at: nowStamp() },
      { id: 7,  no_quotation: `QUO-${ymd(y)}-SAL-005-001`,   tanggal: y,   sales_id: 5, outlet_id: 21, total_dpp: 2209200, diskon_total: 68400,   persentase_ppn: TAX_RATE, nominal_ppn: 243012, total_akhir: 2452212, status: 'Disetujui',         berlaku_sampai: addDays(t, 7),    metode_pembayaran: 'Transfer', termin_hari: null, catatan: 'Diskon 3% grosir beras Wonosari.',                                            created_at: nowStamp() },
      { id: 8,  no_quotation: `QUO-${ymd(d5)}-SAL-004-001`,  tanggal: d5,  sales_id: 4, outlet_id: 18, total_dpp: 6750000, diskon_total: 0,       persentase_ppn: TAX_RATE, nominal_ppn: 742500, total_akhir: 7492500, status: 'Kedaluwarsa',       berlaku_sampai: y,                metode_pembayaran: 'Termin',   termin_hari: 14,   catatan: 'Masa berlaku penawaran berakhir sebelum konfirmasi.',                          created_at: nowStamp() },
      { id: 9,  no_quotation: `QUO-${ymd(d5)}-SAL-006-001`,  tanggal: d5,  sales_id: 6, outlet_id: 25, total_dpp: 5000000, diskon_total: 0,       persentase_ppn: TAX_RATE, nominal_ppn: 550000, total_akhir: 5550000, status: 'Dikonversi',        berlaku_sampai: addDays(t, 3),    metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Sudah dikonversi menjadi order.',                                              created_at: nowStamp() },
      { id: 10, no_quotation: `QUO-${ymd(d7)}-SAL-002-002`,  tanggal: d7,  sales_id: 2, outlet_id: 7,  total_dpp: 1656000, diskon_total: 184000,  persentase_ppn: TAX_RATE, nominal_ppn: 182160, total_akhir: 1838160, status: 'Ditolak',           berlaku_sampai: d7,               metode_pembayaran: 'Termin',   termin_hari: 7,    catatan: 'Ditolak karena target diskon terlalu tinggi.',                                 created_at: nowStamp() },
      { id: 11, no_quotation: `QUO-${ymd(d10)}-SAL-007-001`, tanggal: d10, sales_id: 7, outlet_id: 10, total_dpp: 3225000, diskon_total: 0,       persentase_ppn: TAX_RATE, nominal_ppn: 354750, total_akhir: 3579750, status: 'Menunggu Approval', berlaku_sampai: addDays(d10, 5),  metode_pembayaran: 'Transfer', termin_hari: null, catatan: 'Permintaan diskon 8% untuk order air mineral.',                                created_at: nowStamp() },
      { id: 12, no_quotation: `QUO-${ymd(d14)}-SAL-005-002`, tanggal: d14, sales_id: 5, outlet_id: 23, total_dpp: 3220000, diskon_total: 0,       persentase_ppn: TAX_RATE, nominal_ppn: 354200, total_akhir: 3574200, status: 'Draft',             berlaku_sampai: addDays(d14, 10), metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Penawaran sembako awal bulan.',                                                created_at: nowStamp() },
    ],

    quotation_details: [
      { id: 1,  quotation_id: 1,  produk_id: 1,  satuan_id: 2, qty: 30,  harga_satuan: 72000,  diskon_persen: 3,  subtotal: 2095200 },
      { id: 2,  quotation_id: 1,  produk_id: 5,  satuan_id: 2, qty: 15,  harga_satuan: 92000,  diskon_persen: 0,  subtotal: 1380000 },
      { id: 3,  quotation_id: 2,  produk_id: 8,  satuan_id: 2, qty: 40,  harga_satuan: 204000, diskon_persen: 15, subtotal: 6936000 },
      { id: 4,  quotation_id: 3,  produk_id: 7,  satuan_id: 5, qty: 50,  harga_satuan: 76000,  diskon_persen: 5,  subtotal: 3610000 },
      { id: 5,  quotation_id: 4,  produk_id: 18, satuan_id: 2, qty: 50,  harga_satuan: 135000, diskon_persen: 0,  subtotal: 6750000 },
      { id: 6,  quotation_id: 5,  produk_id: 2,  satuan_id: 3, qty: 100, harga_satuan: 14500,  diskon_persen: 0,  subtotal: 1450000 },
      { id: 7,  quotation_id: 6,  produk_id: 7,  satuan_id: 5, qty: 40,  harga_satuan: 76000,  diskon_persen: 4,  subtotal: 2918400 },
      { id: 8,  quotation_id: 7,  produk_id: 7,  satuan_id: 5, qty: 30,  harga_satuan: 76000,  diskon_persen: 3,  subtotal: 2209200 },
      { id: 9,  quotation_id: 8,  produk_id: 18, satuan_id: 2, qty: 50,  harga_satuan: 135000, diskon_persen: 0,  subtotal: 6750000 },
      { id: 10, quotation_id: 9,  produk_id: 24, satuan_id: 6, qty: 100, harga_satuan: 24500,  diskon_persen: 0,  subtotal: 2450000 },
      { id: 11, quotation_id: 9,  produk_id: 25, satuan_id: 6, qty: 100, harga_satuan: 25500,  diskon_persen: 0,  subtotal: 2550000 },
      { id: 12, quotation_id: 10, produk_id: 5,  satuan_id: 2, qty: 20,  harga_satuan: 92000,  diskon_persen: 10, subtotal: 1656000 },
      { id: 13, quotation_id: 11, produk_id: 3,  satuan_id: 2, qty: 50,  harga_satuan: 46000,  diskon_persen: 0,  subtotal: 2300000 },
      { id: 14, quotation_id: 11, produk_id: 22, satuan_id: 2, qty: 5,   harga_satuan: 185000, diskon_persen: 0,  subtotal: 925000  },
      { id: 15, quotation_id: 12, produk_id: 7,  satuan_id: 5, qty: 20,  harga_satuan: 76000,  diskon_persen: 0,  subtotal: 1520000 },
      { id: 16, quotation_id: 12, produk_id: 9,  satuan_id: 2, qty: 5,   harga_satuan: 340000, diskon_persen: 0,  subtotal: 1700000 },
    ],

    /* ============================================================
      10. SALES ORDERS & ORDER_DETAILS (20 Transaksi)
       ============================================================ */
    orders: [
      { id: 1,  no_order: `ORD-${ymd(t)}-SAL-001-001`,   tanggal: t,   sales_id: 1, outlet_id: 3,  gudang_id: 1, total_dpp: 4798400, persentase_ppn: TAX_RATE, nominal_ppn: 527824, total_akhir: 5326224, status: 'Submitted',  status_sinkron_erp: 'Belum Sinkron', metode_pembayaran: 'Termin',   termin_hari: 14,   catatan: 'Pengiriman via truk gudang Sleman.',                                        created_at: nowStamp() },
      { id: 2,  no_order: `ORD-${ymd(t)}-SAL-002-001`,   tanggal: t,   sales_id: 2, outlet_id: 6,  gudang_id: 1, total_dpp: 1148500, persentase_ppn: TAX_RATE, nominal_ppn: 126335, total_akhir: 1274835, status: 'Submitted',  status_sinkron_erp: 'Belum Sinkron', metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Menunggu approval diskon promo.',                                            created_at: nowStamp() },
      { id: 3,  no_order: `ORD-${ymd(t)}-SAL-003-001`,   tanggal: t,   sales_id: 3, outlet_id: 11, gudang_id: 1, total_dpp: 6246000, persentase_ppn: TAX_RATE, nominal_ppn: 687060, total_akhir: 6933060, status: 'Submitted',  status_sinkron_erp: 'Belum Sinkron', metode_pembayaran: 'Transfer', termin_hari: 14,   catatan: 'Order grosir beras dan minyak.',                                             created_at: nowStamp() },
      { id: 4,  no_order: `ORD-${ymd(t)}-SAL-004-001`,   tanggal: t,   sales_id: 4, outlet_id: 16, gudang_id: 1, total_dpp: 6915000, persentase_ppn: TAX_RATE, nominal_ppn: 760650, total_akhir: 7675650, status: 'Submitted',  status_sinkron_erp: 'Belum Sinkron', metode_pembayaran: 'Termin',   termin_hari: 14,   catatan: 'Pengiriman ke gudang Godean.',                                               created_at: nowStamp() },
      { id: 5,  no_order: `ORD-${ymd(t)}-SAL-005-001`,   tanggal: t,   sales_id: 5, outlet_id: 21, gudang_id: 1, total_dpp: 2840000, persentase_ppn: TAX_RATE, nominal_ppn: 312400, total_akhir: 3152400, status: 'Submitted',  status_sinkron_erp: 'Belum Sinkron', metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Order sembako Wonosari.',                                                    created_at: nowStamp() },
      { id: 6,  no_order: `ORD-${ymd(t)}-SAL-006-001`,   tanggal: t,   sales_id: 6, outlet_id: 25, gudang_id: 1, total_dpp: 3075000, persentase_ppn: TAX_RATE, nominal_ppn: 338250, total_akhir: 3413250, status: 'Submitted',  status_sinkron_erp: 'Belum Sinkron', metode_pembayaran: 'Transfer', termin_hari: null, catatan: 'Order rokok dan kopi.',                                                      created_at: nowStamp() },
      { id: 7,  no_order: `ORD-${ymd(t)}-SAL-007-001`,   tanggal: t,   sales_id: 7, outlet_id: 7,  gudang_id: 1, total_dpp: 1285000, persentase_ppn: TAX_RATE, nominal_ppn: 141350, total_akhir: 1426350, status: 'Submitted',  status_sinkron_erp: 'Belum Sinkron', metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Minuman dan snack.',                                                         created_at: nowStamp() },
      { id: 8,  no_order: `ORD-${ymd(y)}-SAL-001-002`,   tanggal: y,   sales_id: 1, outlet_id: 1,  gudang_id: 1, total_dpp: 2936000, persentase_ppn: TAX_RATE, nominal_ppn: 322960, total_akhir: 3258960, status: 'Approved',   status_sinkron_erp: 'Tersinkron',    metode_pembayaran: 'Transfer', termin_hari: null, catatan: 'Disetujui oleh Budi Santoso.',                                               created_at: nowStamp() },
      { id: 9,  no_order: `ORD-${ymd(y)}-SAL-002-002`,   tanggal: y,   sales_id: 2, outlet_id: 8,  gudang_id: 1, total_dpp: 7227000, persentase_ppn: TAX_RATE, nominal_ppn: 794970, total_akhir: 8021970, status: 'Processing', status_sinkron_erp: 'Tersinkron',    metode_pembayaran: 'Termin',   termin_hari: 30,   catatan: 'Sedang diproses di gudang.',                                                 created_at: nowStamp() },
      { id: 10, no_order: `ORD-${ymd(y)}-SAL-003-001`,   tanggal: y,   sales_id: 3, outlet_id: 12, gudang_id: 1, total_dpp: 2395000, persentase_ppn: TAX_RATE, nominal_ppn: 263450, total_akhir: 2658450, status: 'Shipped',    status_sinkron_erp: 'Tersinkron',    metode_pembayaran: 'Transfer', termin_hari: null, catatan: 'Dalam pengiriman armada logistik.',                                          created_at: nowStamp() },
      { id: 11, no_order: `ORD-${ymd(d2)}-SAL-001-003`,  tanggal: d2,  sales_id: 1, outlet_id: 2,  gudang_id: 1, total_dpp: 2565000, persentase_ppn: TAX_RATE, nominal_ppn: 282150, total_akhir: 2847150, status: 'Completed',  status_sinkron_erp: 'Tersinkron',    metode_pembayaran: 'Transfer', termin_hari: null, catatan: 'Selesai diterima outlet.',                                                   created_at: nowStamp() },
      { id: 12, no_order: `ORD-${ymd(d2)}-SAL-004-001`,  tanggal: d2,  sales_id: 4, outlet_id: 17, gudang_id: 1, total_dpp: 1122000, persentase_ppn: TAX_RATE, nominal_ppn: 123420, total_akhir: 1245420, status: 'Completed',  status_sinkron_erp: 'Tersinkron',    metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Tunai COD selesai.',                                                         created_at: nowStamp() },
      { id: 13, no_order: `ORD-${ymd(d3)}-SAL-003-002`,  tanggal: d3,  sales_id: 3, outlet_id: 13, gudang_id: 1, total_dpp: 7010000, persentase_ppn: TAX_RATE, nominal_ppn: 771100, total_akhir: 7781100, status: 'Approved',   status_sinkron_erp: 'Tersinkron',    metode_pembayaran: 'Cicilan',  termin_hari: null, catatan: 'Skema cicilan 3x angsuran.',                                                 created_at: nowStamp() },
      { id: 14, no_order: `ORD-${ymd(d3)}-SAL-005-001`,  tanggal: d3,  sales_id: 5, outlet_id: 22, gudang_id: 1, total_dpp: 4860000, persentase_ppn: TAX_RATE, nominal_ppn: 534600, total_akhir: 5394600, status: 'Completed',  status_sinkron_erp: 'Tersinkron',    metode_pembayaran: 'Transfer', termin_hari: null, catatan: 'Selesai diterima outlet.',                                                   created_at: nowStamp() },
      { id: 15, no_order: `ORD-${ymd(d3)}-SAL-002-003`,  tanggal: d3,  sales_id: 2, outlet_id: 10, gudang_id: 1, total_dpp: 170000,  persentase_ppn: TAX_RATE, nominal_ppn: 18700,  total_akhir: 188700,  status: 'Cancelled',  status_sinkron_erp: 'Belum Sinkron', metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Dibatalkan oleh outlet karena kendala ruang simpan.',                        created_at: nowStamp() },
      { id: 16, no_order: `ORD-${ymd(d5)}-SAL-004-002`,  tanggal: d5,  sales_id: 4, outlet_id: 18, gudang_id: 1, total_dpp: 3564000, persentase_ppn: TAX_RATE, nominal_ppn: 392040, total_akhir: 3956040, status: 'Rejected',   status_sinkron_erp: 'Belum Sinkron', metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Diskon 12% melebihi margin minimum yang diperkenankan kantor pusat.',        created_at: nowStamp() },
      { id: 17, no_order: `ORD-${ymd(d5)}-SAL-001-004`,  tanggal: d5,  sales_id: 1, outlet_id: 5,  gudang_id: 1, total_dpp: 4650000, persentase_ppn: TAX_RATE, nominal_ppn: 511500, total_akhir: 5161500, status: 'Approved',   status_sinkron_erp: 'Tersinkron',    metode_pembayaran: 'Termin',   termin_hari: 14,   catatan: 'Disetujui oleh Budi Santoso.',                                               created_at: nowStamp() },
      { id: 18, no_order: `ORD-${ymd(d7)}-SAL-006-001`,  tanggal: d7,  sales_id: 6, outlet_id: 28, gudang_id: 1, total_dpp: 1855000, persentase_ppn: TAX_RATE, nominal_ppn: 204050, total_akhir: 2059050, status: 'Completed',  status_sinkron_erp: 'Tersinkron',    metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Selesai tunai.',                                                             created_at: nowStamp() },
      { id: 19, no_order: `ORD-${ymd(d10)}-SAL-005-002`, tanggal: d10, sales_id: 5, outlet_id: 24, gudang_id: 1, total_dpp: 3040000, persentase_ppn: TAX_RATE, nominal_ppn: 334400, total_akhir: 3374400, status: 'Approved',   status_sinkron_erp: 'Tersinkron',    metode_pembayaran: 'Transfer', termin_hari: 30,   catatan: 'Disetujui oleh Aulia Rahma.',                                                created_at: nowStamp() },
      { id: 20, no_order: `ORD-${ymd(d14)}-SAL-003-003`, tanggal: d14, sales_id: 3, outlet_id: 14, gudang_id: 1, total_dpp: 1365000, persentase_ppn: TAX_RATE, nominal_ppn: 150150, total_akhir: 1515150, status: 'Submitted',  status_sinkron_erp: 'Belum Sinkron', metode_pembayaran: 'Cash',     termin_hari: null, catatan: 'Order perlengkapan mandi.',                                                   created_at: nowStamp() },
    ],

    order_details: [
      { id: 1,  order_id: 1,  produk_id: 1,  satuan_id: 2, qty: 15,  rasio_konversi: 24, jumlah_dasar: 360,  harga_satuan: 72000,  diskon_persen: 2,  subtotal: 1058400 },
      { id: 2,  order_id: 1,  produk_id: 8,  satuan_id: 2, qty: 10,  rasio_konversi: 6,  jumlah_dasar: 60,   harga_satuan: 204000, diskon_persen: 0,  subtotal: 2040000 },
      { id: 3,  order_id: 1,  produk_id: 9,  satuan_id: 2, qty: 5,   rasio_konversi: 20, jumlah_dasar: 100,  harga_satuan: 340000, diskon_persen: 0,  subtotal: 1700000 },
      { id: 4,  order_id: 2,  produk_id: 5,  satuan_id: 2, qty: 8,   rasio_konversi: 12, jumlah_dasar: 96,   harga_satuan: 92000,  diskon_persen: 0,  subtotal: 736000  },
      { id: 5,  order_id: 2,  produk_id: 6,  satuan_id: 4, qty: 25,  rasio_konversi: 1,  jumlah_dasar: 25,   harga_satuan: 16500,  diskon_persen: 0,  subtotal: 412500  },
      { id: 6,  order_id: 3,  produk_id: 7,  satuan_id: 5, qty: 30,  rasio_konversi: 1,  jumlah_dasar: 30,   harga_satuan: 76000,  diskon_persen: 5,  subtotal: 2166000 },
      { id: 7,  order_id: 3,  produk_id: 8,  satuan_id: 2, qty: 20,  rasio_konversi: 6,  jumlah_dasar: 120,  harga_satuan: 204000, diskon_persen: 0,  subtotal: 4080000 },
      { id: 8,  order_id: 4,  produk_id: 18, satuan_id: 2, qty: 25,  rasio_konversi: 10, jumlah_dasar: 250,  harga_satuan: 135000, diskon_persen: 0,  subtotal: 3375000 },
      { id: 9,  order_id: 4,  produk_id: 19, satuan_id: 2, qty: 30,  rasio_konversi: 40, jumlah_dasar: 1200, harga_satuan: 118000, diskon_persen: 0,  subtotal: 3540000 },
      { id: 10, order_id: 5,  produk_id: 7,  satuan_id: 5, qty: 15,  rasio_konversi: 1,  jumlah_dasar: 15,   harga_satuan: 76000,  diskon_persen: 0,  subtotal: 1140000 },
      { id: 11, order_id: 5,  produk_id: 9,  satuan_id: 2, qty: 5,   rasio_konversi: 20, jumlah_dasar: 100,  harga_satuan: 340000, diskon_persen: 0,  subtotal: 1700000 },
      { id: 12, order_id: 6,  produk_id: 22, satuan_id: 2, qty: 10,  rasio_konversi: 40, jumlah_dasar: 400,  harga_satuan: 185000, diskon_persen: 0,  subtotal: 1850000 },
      { id: 13, order_id: 6,  produk_id: 24, satuan_id: 6, qty: 50,  rasio_konversi: 1,  jumlah_dasar: 50,   harga_satuan: 24500,  diskon_persen: 0,  subtotal: 1225000 },
      { id: 14, order_id: 7,  produk_id: 2,  satuan_id: 3, qty: 30,  rasio_konversi: 10, jumlah_dasar: 300,  harga_satuan: 14500,  diskon_persen: 0,  subtotal: 435000  },
      { id: 15, order_id: 7,  produk_id: 4,  satuan_id: 1, qty: 100, rasio_konversi: 1,  jumlah_dasar: 100,  harga_satuan: 8500,   diskon_persen: 0,  subtotal: 850000  },
      { id: 16, order_id: 8,  produk_id: 7,  satuan_id: 5, qty: 20,  rasio_konversi: 1,  jumlah_dasar: 20,   harga_satuan: 76000,  diskon_persen: 0,  subtotal: 1520000 },
      { id: 17, order_id: 8,  produk_id: 19, satuan_id: 2, qty: 12,  rasio_konversi: 40, jumlah_dasar: 480,  harga_satuan: 118000, diskon_persen: 0,  subtotal: 1416000 },
      { id: 18, order_id: 9,  produk_id: 8,  satuan_id: 2, qty: 25,  rasio_konversi: 6,  jumlah_dasar: 150,  harga_satuan: 204000, diskon_persen: 3,  subtotal: 4947000 },
      { id: 19, order_id: 9,  produk_id: 16, satuan_id: 2, qty: 10,  rasio_konversi: 12, jumlah_dasar: 120,  harga_satuan: 228000, diskon_persen: 0,  subtotal: 2280000 },
      { id: 20, order_id: 10, produk_id: 10, satuan_id: 1, qty: 30,  rasio_konversi: 1,  jumlah_dasar: 30,   harga_satuan: 22500,  diskon_persen: 0,  subtotal: 675000  },
      { id: 21, order_id: 10, produk_id: 11, satuan_id: 1, qty: 20,  rasio_konversi: 1,  jumlah_dasar: 20,   harga_satuan: 27500,  diskon_persen: 0,  subtotal: 550000  },
      { id: 22, order_id: 10, produk_id: 13, satuan_id: 2, qty: 6,   rasio_konversi: 12, jumlah_dasar: 72,   harga_satuan: 195000, diskon_persen: 0,  subtotal: 1170000 },
      { id: 23, order_id: 11, produk_id: 3,  satuan_id: 2, qty: 40,  rasio_konversi: 24, jumlah_dasar: 960,  harga_satuan: 46000,  diskon_persen: 0,  subtotal: 1840000 },
      { id: 24, order_id: 11, produk_id: 2,  satuan_id: 3, qty: 50,  rasio_konversi: 10, jumlah_dasar: 500,  harga_satuan: 14500,  diskon_persen: 0,  subtotal: 725000  },
      { id: 25, order_id: 12, produk_id: 14, satuan_id: 1, qty: 48,  rasio_konversi: 1,  jumlah_dasar: 48,   harga_satuan: 14000,  diskon_persen: 0,  subtotal: 672000  },
      { id: 26, order_id: 12, produk_id: 15, satuan_id: 1, qty: 36,  rasio_konversi: 1,  jumlah_dasar: 36,   harga_satuan: 12500,  diskon_persen: 0,  subtotal: 450000  },
      { id: 27, order_id: 13, produk_id: 7,  satuan_id: 5, qty: 50,  rasio_konversi: 1,  jumlah_dasar: 50,   harga_satuan: 76000,  diskon_persen: 5,  subtotal: 3610000 },
      { id: 28, order_id: 13, produk_id: 9,  satuan_id: 2, qty: 10,  rasio_konversi: 20, jumlah_dasar: 200,  harga_satuan: 340000, diskon_persen: 0,  subtotal: 3400000 },
      { id: 29, order_id: 14, produk_id: 18, satuan_id: 2, qty: 30,  rasio_konversi: 10, jumlah_dasar: 300,  harga_satuan: 135000, diskon_persen: 0,  subtotal: 4050000 },
      { id: 30, order_id: 14, produk_id: 29, satuan_id: 1, qty: 60,  rasio_konversi: 1,  jumlah_dasar: 60,   harga_satuan: 13500,  diskon_persen: 0,  subtotal: 810000  },
      { id: 31, order_id: 15, produk_id: 4,  satuan_id: 1, qty: 20,  rasio_konversi: 1,  jumlah_dasar: 20,   harga_satuan: 8500,   diskon_persen: 0,  subtotal: 170000  },
      { id: 32, order_id: 16, produk_id: 18, satuan_id: 2, qty: 30,  rasio_konversi: 10, jumlah_dasar: 300,  harga_satuan: 135000, diskon_persen: 12, subtotal: 3564000 },
      { id: 33, order_id: 17, produk_id: 20, satuan_id: 2, qty: 10,  rasio_konversi: 48, jumlah_dasar: 480,  harga_satuan: 465000, diskon_persen: 0,  subtotal: 4650000 },
      { id: 34, order_id: 18, produk_id: 25, satuan_id: 6, qty: 60,  rasio_konversi: 1,  jumlah_dasar: 60,   harga_satuan: 25500,  diskon_persen: 0,  subtotal: 1530000 },
      { id: 35, order_id: 18, produk_id: 26, satuan_id: 1, qty: 50,  rasio_konversi: 1,  jumlah_dasar: 50,   harga_satuan: 6500,   diskon_persen: 0,  subtotal: 325000  },
      { id: 36, order_id: 19, produk_id: 7,  satuan_id: 5, qty: 40,  rasio_konversi: 1,  jumlah_dasar: 40,   harga_satuan: 76000,  diskon_persen: 0,  subtotal: 3040000 },
      { id: 37, order_id: 20, produk_id: 12, satuan_id: 1, qty: 30,  rasio_konversi: 1,  jumlah_dasar: 30,   harga_satuan: 15500,  diskon_persen: 0,  subtotal: 465000  },
      { id: 38, order_id: 20, produk_id: 10, satuan_id: 1, qty: 40,  rasio_konversi: 1,  jumlah_dasar: 40,   harga_satuan: 22500,  diskon_persen: 0,  subtotal: 900000  },
    ],

    /* ============================================================
      11. FAKTUR & PENAGIHAN (INVOICES, DETAILS, BANK & PEMBAYARAN)
       ============================================================ */
    invoices: [
      { id: 1, no_invoice: `INV-${ymd(y)}-001`,  order_id: 8,  tanggal_terbit: y,  sales_id: 1, outlet_id: 1,  total_dpp: 2936000, persentase_ppn: TAX_RATE, nominal_ppn: 322960, total_tagihan: 3258960, metode_pembayaran: 'Transfer', termin_hari: null, jatuh_tempo: addDays(y, 7),  status_dokumen: 'Terbit', status_pembayaran: 'Belum Lunas', created_at: nowStamp() },
      { id: 2, no_invoice: `INV-${ymd(y)}-002`,  order_id: 9,  tanggal_terbit: y,  sales_id: 2, outlet_id: 8,  total_dpp: 7227000, persentase_ppn: TAX_RATE, nominal_ppn: 794970, total_tagihan: 8021970, metode_pembayaran: 'Termin',   termin_hari: 30,   jatuh_tempo: addDays(y, 30), status_dokumen: 'Terbit', status_pembayaran: 'Belum Lunas', created_at: nowStamp() },
      { id: 3, no_invoice: `INV-${ymd(y)}-003`,  order_id: 10, tanggal_terbit: y,  sales_id: 3, outlet_id: 12, total_dpp: 2395000, persentase_ppn: TAX_RATE, nominal_ppn: 263450, total_tagihan: 2658450, metode_pembayaran: 'Transfer', termin_hari: null, jatuh_tempo: addDays(y, 14), status_dokumen: 'Terbit', status_pembayaran: 'Lunas',       created_at: nowStamp() },
      { id: 4, no_invoice: `INV-${ymd(d2)}-001`, order_id: 11, tanggal_terbit: d2, sales_id: 1, outlet_id: 2,  total_dpp: 2565000, persentase_ppn: TAX_RATE, nominal_ppn: 282150, total_tagihan: 2847150, metode_pembayaran: 'Transfer', termin_hari: null, jatuh_tempo: d2,             status_dokumen: 'Terbit', status_pembayaran: 'Lunas',       created_at: nowStamp() },
      { id: 5, no_invoice: `INV-${ymd(d2)}-002`, order_id: 12, tanggal_terbit: d2, sales_id: 4, outlet_id: 17, total_dpp: 1122000, persentase_ppn: TAX_RATE, nominal_ppn: 123420, total_tagihan: 1245420, metode_pembayaran: 'Cash',     termin_hari: null, jatuh_tempo: d2,             status_dokumen: 'Terbit', status_pembayaran: 'Lunas',       created_at: nowStamp() },
      { id: 6, no_invoice: `INV-${ymd(d3)}-001`, order_id: 13, tanggal_terbit: d3, sales_id: 3, outlet_id: 13, total_dpp: 7010000, persentase_ppn: TAX_RATE, nominal_ppn: 771100, total_tagihan: 7781100, metode_pembayaran: 'Cicilan',  termin_hari: null, jatuh_tempo: addDays(d3, 90),status_dokumen: 'Terbit', status_pembayaran: 'Sebagian',    created_at: nowStamp() },
      { id: 7, no_invoice: `INV-${ymd(d3)}-002`, order_id: 14, tanggal_terbit: d3, sales_id: 5, outlet_id: 22, total_dpp: 4860000, persentase_ppn: TAX_RATE, nominal_ppn: 534600, total_tagihan: 5394600, metode_pembayaran: 'Transfer', termin_hari: null, jatuh_tempo: addDays(d3, 7), status_dokumen: 'Terbit', status_pembayaran: 'Lunas',       created_at: nowStamp() },
      { id: 8, no_invoice: `INV-${ymd(d5)}-001`, order_id: 17, tanggal_terbit: d5, sales_id: 1, outlet_id: 5,  total_dpp: 4650000, persentase_ppn: TAX_RATE, nominal_ppn: 511500, total_tagihan: 5161500, metode_pembayaran: 'Termin',   termin_hari: 14,   jatuh_tempo: addDays(d5, 14),status_dokumen: 'Terbit', status_pembayaran: 'Belum Lunas', created_at: nowStamp() },
    ],

    invoice_details: [
      { id: 1,  invoice_id: 1, produk_id: 7,  satuan_id: 5, qty: 20, harga_satuan: 76000,  diskon_persen: 0, subtotal: 1520000 },
      { id: 2,  invoice_id: 1, produk_id: 19, satuan_id: 2, qty: 12, harga_satuan: 118000, diskon_persen: 0, subtotal: 1416000 },
      { id: 3,  invoice_id: 2, produk_id: 8,  satuan_id: 2, qty: 25, harga_satuan: 204000, diskon_persen: 3, subtotal: 4947000 },
      { id: 4,  invoice_id: 2, produk_id: 16, satuan_id: 2, qty: 10, harga_satuan: 228000, diskon_persen: 0, subtotal: 2280000 },
      { id: 5,  invoice_id: 3, produk_id: 10, satuan_id: 1, qty: 30, harga_satuan: 22500,  diskon_persen: 0, subtotal: 675000  },
      { id: 6,  invoice_id: 3, produk_id: 11, satuan_id: 1, qty: 20, harga_satuan: 27500,  diskon_persen: 0, subtotal: 550000  },
      { id: 7,  invoice_id: 3, produk_id: 13, satuan_id: 2, qty: 6,  harga_satuan: 195000, diskon_persen: 0, subtotal: 1170000 },
      { id: 8,  invoice_id: 4, produk_id: 3,  satuan_id: 2, qty: 40, harga_satuan: 46000,  diskon_persen: 0, subtotal: 1840000 },
      { id: 9,  invoice_id: 4, produk_id: 2,  satuan_id: 3, qty: 50, harga_satuan: 14500,  diskon_persen: 0, subtotal: 725000  },
      { id: 10, invoice_id: 5, produk_id: 14, satuan_id: 1, qty: 48, harga_satuan: 14000,  diskon_persen: 0, subtotal: 672000  },
      { id: 11, invoice_id: 5, produk_id: 15, satuan_id: 1, qty: 36, harga_satuan: 12500,  diskon_persen: 0, subtotal: 450000  },
      { id: 12, invoice_id: 6, produk_id: 7,  satuan_id: 5, qty: 50, harga_satuan: 76000,  diskon_persen: 5, subtotal: 3610000 },
      { id: 13, invoice_id: 6, produk_id: 9,  satuan_id: 2, qty: 10, harga_satuan: 340000, diskon_persen: 0, subtotal: 3400000 },
      { id: 14, invoice_id: 7, produk_id: 18, satuan_id: 2, qty: 30, harga_satuan: 135000, diskon_persen: 0, subtotal: 4050000 },
      { id: 15, invoice_id: 7, produk_id: 29, satuan_id: 1, qty: 60, harga_satuan: 13500,  diskon_persen: 0, subtotal: 810000  },
      { id: 16, invoice_id: 8, produk_id: 20, satuan_id: 2, qty: 10, harga_satuan: 465000, diskon_persen: 0, subtotal: 4650000 },
    ],

    invoice_bank: [
      { id: 1, invoice_id: 1, bank_id: 1 }, // BCA untuk INV-001
      { id: 2, invoice_id: 3, bank_id: 3 }, // Mandiri untuk INV-003
      { id: 3, invoice_id: 4, bank_id: 1 }, // BCA untuk INV-d2-001
      { id: 4, invoice_id: 6, bank_id: 3 }, // Mandiri untuk INV cicilan
      { id: 5, invoice_id: 7, bank_id: 2 }, // BRI untuk INV-d3-002
    ],

    pembayaran_invoice: [
      { id: 1, invoice_id: 3, angsuran_ke: 1, tanggal_bayar: y,    jatuh_tempo: addDays(y, 14),  nominal: 2658450, metode_pembayaran: 'Transfer', bank_id: 3,    status: 'Lunas',       keterangan: 'Pelunasan via Transfer Mandiri', created_at: nowStamp() },
      { id: 2, invoice_id: 4, angsuran_ke: 1, tanggal_bayar: d2,   jatuh_tempo: d2,              nominal: 2847150, metode_pembayaran: 'Transfer', bank_id: 1,    status: 'Lunas',       keterangan: 'Pelunasan via Transfer BCA',     created_at: nowStamp() },
      { id: 3, invoice_id: 5, angsuran_ke: 1, tanggal_bayar: d2,   jatuh_tempo: d2,              nominal: 1245420, metode_pembayaran: 'Cash',     bank_id: null, status: 'Lunas',       keterangan: 'Pelunasan Tunai COD',            created_at: nowStamp() },
      { id: 4, invoice_id: 6, angsuran_ke: 1, tanggal_bayar: d3,   jatuh_tempo: addDays(d3, 30), nominal: 2593700, metode_pembayaran: 'Transfer', bank_id: 3,    status: 'Lunas',       keterangan: 'Pembayaran DP / Angsuran 1',     created_at: nowStamp() },
      { id: 5, invoice_id: 6, angsuran_ke: 2, tanggal_bayar: null, jatuh_tempo: addDays(d3, 60), nominal: 2593700, metode_pembayaran: 'Cicilan',  bank_id: null, status: 'Belum Bayar', keterangan: 'Jadwal Angsuran 2',              created_at: nowStamp() },
      { id: 6, invoice_id: 6, angsuran_ke: 3, tanggal_bayar: null, jatuh_tempo: addDays(d3, 90), nominal: 2593700, metode_pembayaran: 'Cicilan',  bank_id: null, status: 'Belum Bayar', keterangan: 'Jadwal Angsuran 3',              created_at: nowStamp() },
      { id: 7, invoice_id: 7, angsuran_ke: 1, tanggal_bayar: d3,   jatuh_tempo: addDays(d3, 7),  nominal: 5394600, metode_pembayaran: 'Transfer', bank_id: 2,    status: 'Lunas',       keterangan: 'Pelunasan via Transfer BRI',     created_at: nowStamp() },
    ],

    /* ============================================================
      12. SISTEM AUDIT DINAMIS (TEMPLATE, PERTANYAAN, SURVEY, JAWABAN & STOK)
       ============================================================ */
    audit_form_templates: [
      { id: 1, kode: 'TPL-AUD-01', nama: 'Formulir Audit Fisik & Display Outlet', deskripsi: 'Standar penilaian kebersihan, kondisi toko, pencahayaan, penataan, dan POSM', is_active: true, created_at: nowStamp() },
    ],

    audit_questions: [
      { id: 1, template_id: 1, urutan: 1, pertanyaan: 'Kebersihan area pajangan produk',       tipe_jawaban: 'Skala 1-3', skor_maksimal: 3, is_required: true },
      { id: 2, template_id: 1, urutan: 2, pertanyaan: 'Kondisi fisik toko',                   tipe_jawaban: 'Skala 1-3', skor_maksimal: 3, is_required: true },
      { id: 3, template_id: 1, urutan: 3, pertanyaan: 'Pencahayaan & sirkulasi udara',         tipe_jawaban: 'Skala 1-3', skor_maksimal: 3, is_required: true },
      { id: 4, template_id: 1, urutan: 4, pertanyaan: 'Kerapian penataan produk',              tipe_jawaban: 'Skala 1-3', skor_maksimal: 3, is_required: true },
      { id: 5, template_id: 1, urutan: 5, pertanyaan: 'Ketersediaan materi promosi (POSM)',    tipe_jawaban: 'Skala 1-3', skor_maksimal: 3, is_required: true },
    ],

    audit_survey: [
      { id: 1,  no_audit: `AUD-${ymd(y)}-001`,  template_id: 1, tanggal: y,  waktu: '09:15', sales_id: 1, outlet_id: 1,  total_skor: 92, kategori_prospek_id: 1, status_prospek: 'Disetujui', catatan: 'Toko sangat rapi, display produk prima.',                    status: 'Submitted', created_at: `${y} 09:15:00` },
      { id: 2,  no_audit: `AUD-${ymd(y)}-002`,  template_id: 1, tanggal: y,  waktu: '11:30', sales_id: 2, outlet_id: 6,  total_skor: 73, kategori_prospek_id: 2, status_prospek: 'Prospek',   catatan: 'POSM sudah usai, perlu materi promosi baru.',               status: 'Submitted', created_at: `${y} 11:30:00` },
      { id: 3,  no_audit: `AUD-${ymd(y)}-003`,  template_id: 1, tanggal: y,  waktu: '14:20', sales_id: 3, outlet_id: 8,  total_skor: 84, kategori_prospek_id: 1, status_prospek: 'Negosiasi', catatan: 'Peminatan tinggi pada paket grosir minyak & gula.',         status: 'Submitted', created_at: `${y} 14:20:00` },
      { id: 4,  no_audit: `AUD-${ymd(t)}-001`,  template_id: 1, tanggal: t,  waktu: '08:45', sales_id: 1, outlet_id: 3,  total_skor: 68, kategori_prospek_id: 3, status_prospek: 'Prospek',   catatan: 'Stok menipis di rak depan, perlu re-order segera.',         status: 'Submitted', created_at: `${t} 08:45:00` },
      { id: 5,  no_audit: `AUD-${ymd(t)}-002`,  template_id: 1, tanggal: t,  waktu: '10:15', sales_id: 2, outlet_id: 5,  total_skor: 80, kategori_prospek_id: 2, status_prospek: 'Negosiasi', catatan: 'Pemilik toko menyambut baik penawaran termin pembayaran.',  status: 'Submitted', created_at: `${t} 10:15:00` },
      { id: 6,  no_audit: `AUD-${ymd(t)}-003`,  template_id: 1, tanggal: t,  waktu: '13:00', sales_id: 3, outlet_id: 11, total_skor: 95, kategori_prospek_id: 1, status_prospek: 'Disetujui', catatan: 'Toko prima, display rapi, stok mencukupi.',                 status: 'Submitted', created_at: `${t} 13:00:00` },
      { id: 7,  no_audit: `AUD-${ymd(d2)}-001`, template_id: 1, tanggal: d2, waktu: '09:30', sales_id: 4, outlet_id: 16, total_skor: 62, kategori_prospek_id: 3, status_prospek: 'Prospek',   catatan: 'POSM kurang, perlu tambah materi promosi.',                 status: 'Submitted', created_at: `${d2} 09:30:00` },
      { id: 8,  no_audit: `AUD-${ymd(d2)}-002`, template_id: 1, tanggal: d2, waktu: '11:45', sales_id: 4, outlet_id: 17, total_skor: 88, kategori_prospek_id: 2, status_prospek: 'Negosiasi', catatan: 'Toko rapi dan stok aman.',                                  status: 'Submitted', created_at: `${d2} 11:45:00` },
      { id: 9,  no_audit: `AUD-${ymd(d3)}-001`, template_id: 1, tanggal: d3, waktu: '10:00', sales_id: 5, outlet_id: 21, total_skor: 84, kategori_prospek_id: 2, status_prospek: 'Negosiasi', catatan: 'Stok mencukupi, pelanggan setia.',                          status: 'Submitted', created_at: `${d3} 10:00:00` },
      { id: 10, no_audit: `AUD-${ymd(d3)}-002`, template_id: 1, tanggal: d3, waktu: '14:30', sales_id: 6, outlet_id: 25, total_skor: 65, kategori_prospek_id: 3, status_prospek: 'Prospek',   catatan: 'Toko kurang rapi, perlu perbaikan layout.',                 status: 'Submitted', created_at: `${d3} 14:30:00` },
      { id: 11, no_audit: `AUD-${ymd(d5)}-001`, template_id: 1, tanggal: d5, waktu: '08:00', sales_id: 7, outlet_id: 7,  total_skor: 97, kategori_prospek_id: 1, status_prospek: 'Disetujui', catatan: 'Toko terbaik di area, standar prima.',                      status: 'Submitted', created_at: `${d5} 08:00:00` },
      { id: 12, no_audit: `AUD-${ymd(d5)}-002`, template_id: 1, tanggal: d5, waktu: '10:30', sales_id: 1, outlet_id: 2,  total_skor: 86, kategori_prospek_id: 2, status_prospek: 'Negosiasi', catatan: 'Display POSM sudah terpasang.',                             status: 'Submitted', created_at: `${d5} 10:30:00` },
    ],

    audit_answers: [
      // Survey 1 (AUD-y-001)
      { id: 1,  survey_id: 1,  question_id: 1, skor: 3 },
      { id: 2,  survey_id: 1,  question_id: 2, skor: 3 },
      { id: 3,  survey_id: 1,  question_id: 3, skor: 3 },
      { id: 4,  survey_id: 1,  question_id: 4, skor: 3 },
      { id: 5,  survey_id: 1,  question_id: 5, skor: 2 },
      // Survey 2 (AUD-y-002)
      { id: 6,  survey_id: 2,  question_id: 1, skor: 3 },
      { id: 7,  survey_id: 2,  question_id: 2, skor: 2 },
      { id: 8,  survey_id: 2,  question_id: 3, skor: 3 },
      { id: 9,  survey_id: 2,  question_id: 4, skor: 2 },
      { id: 10, survey_id: 2,  question_id: 5, skor: 1 },
      // Survey 3 (AUD-y-003)
      { id: 11, survey_id: 3,  question_id: 1, skor: 3 },
      { id: 12, survey_id: 3,  question_id: 2, skor: 3 },
      { id: 13, survey_id: 3,  question_id: 3, skor: 2 },
      { id: 14, survey_id: 3,  question_id: 4, skor: 2 },
      { id: 15, survey_id: 3,  question_id: 5, skor: 2 },
      // Survey 4 (AUD-t-001)
      { id: 16, survey_id: 4,  question_id: 1, skor: 2 },
      { id: 17, survey_id: 4,  question_id: 2, skor: 2 },
      { id: 18, survey_id: 4,  question_id: 3, skor: 3 },
      { id: 19, survey_id: 4,  question_id: 4, skor: 2 },
      { id: 20, survey_id: 4,  question_id: 5, skor: 1 },
      // Survey 5 (AUD-t-002)
      { id: 21, survey_id: 5,  question_id: 1, skor: 3 },
      { id: 22, survey_id: 5,  question_id: 2, skor: 2 },
      { id: 23, survey_id: 5,  question_id: 3, skor: 3 },
      { id: 24, survey_id: 5,  question_id: 4, skor: 3 },
      { id: 25, survey_id: 5,  question_id: 5, skor: 2 },
      // Survey 6 (AUD-t-003)
      { id: 26, survey_id: 6,  question_id: 1, skor: 3 },
      { id: 27, survey_id: 6,  question_id: 2, skor: 3 },
      { id: 28, survey_id: 6,  question_id: 3, skor: 3 },
      { id: 29, survey_id: 6,  question_id: 4, skor: 3 },
      { id: 30, survey_id: 6,  question_id: 5, skor: 3 },
      // Survey 7 (AUD-d2-001)
      { id: 31, survey_id: 7,  question_id: 1, skor: 2 },
      { id: 32, survey_id: 7,  question_id: 2, skor: 3 },
      { id: 33, survey_id: 7,  question_id: 3, skor: 2 },
      { id: 34, survey_id: 7,  question_id: 4, skor: 2 },
      { id: 35, survey_id: 7,  question_id: 5, skor: 1 },
      // Survey 8 (AUD-d2-002)
      { id: 36, survey_id: 8,  question_id: 1, skor: 3 },
      { id: 37, survey_id: 8,  question_id: 2, skor: 3 },
      { id: 38, survey_id: 8,  question_id: 3, skor: 3 },
      { id: 39, survey_id: 8,  question_id: 4, skor: 3 },
      { id: 40, survey_id: 8,  question_id: 5, skor: 2 },
      // Survey 9 (AUD-d3-001)
      { id: 41, survey_id: 9,  question_id: 1, skor: 3 },
      { id: 42, survey_id: 9,  question_id: 2, skor: 3 },
      { id: 43, survey_id: 9,  question_id: 3, skor: 2 },
      { id: 44, survey_id: 9,  question_id: 4, skor: 3 },
      { id: 45, survey_id: 9,  question_id: 5, skor: 2 },
      // Survey 10 (AUD-d3-002)
      { id: 46, survey_id: 10, question_id: 1, skor: 2 },
      { id: 47, survey_id: 10, question_id: 2, skor: 2 },
      { id: 48, survey_id: 10, question_id: 3, skor: 3 },
      { id: 49, survey_id: 10, question_id: 4, skor: 2 },
      { id: 50, survey_id: 10, question_id: 5, skor: 1 },
      // Survey 11 (AUD-d5-001)
      { id: 51, survey_id: 11, question_id: 1, skor: 3 },
      { id: 52, survey_id: 11, question_id: 2, skor: 3 },
      { id: 53, survey_id: 11, question_id: 3, skor: 3 },
      { id: 54, survey_id: 11, question_id: 4, skor: 3 },
      { id: 55, survey_id: 11, question_id: 5, skor: 3 },
      // Survey 12 (AUD-d5-002)
      { id: 56, survey_id: 12, question_id: 1, skor: 3 },
      { id: 57, survey_id: 12, question_id: 2, skor: 3 },
      { id: 58, survey_id: 12, question_id: 3, skor: 3 },
      { id: 59, survey_id: 12, question_id: 4, skor: 2 },
      { id: 60, survey_id: 12, question_id: 5, skor: 2 },
    ],

    audit_stock_take: [
      { id: 1,  survey_id: 1,  produk_id: 1,  stok_sistem: 1200, stok_fisik: 1200, selisih: 0   },
      { id: 2,  survey_id: 2,  produk_id: 1,  stok_sistem: 1200, stok_fisik: 1150, selisih: -50 },
      { id: 3,  survey_id: 3,  produk_id: 8,  stok_sistem: 260,  stok_fisik: 255,  selisih: -5  },
      { id: 4,  survey_id: 4,  produk_id: 5,  stok_sistem: 380,  stok_fisik: 350,  selisih: -30 },
      { id: 5,  survey_id: 5,  produk_id: 7,  stok_sistem: 90,   stok_fisik: 88,   selisih: -2  },
      { id: 6,  survey_id: 6,  produk_id: 7,  stok_sistem: 150,  stok_fisik: 148,  selisih: -2  },
      { id: 7,  survey_id: 7,  produk_id: 18, stok_sistem: 200,  stok_fisik: 180,  selisih: -20 },
      { id: 8,  survey_id: 8,  produk_id: 14, stok_sistem: 400,  stok_fisik: 395,  selisih: -5  },
      { id: 9,  survey_id: 9,  produk_id: 7,  stok_sistem: 80,   stok_fisik: 78,   selisih: -2  },
      { id: 10, survey_id: 10, produk_id: 24, stok_sistem: 300,  stok_fisik: 280,  selisih: -20 },
      { id: 11, survey_id: 11, produk_id: 2,  stok_sistem: 500,  stok_fisik: 500,  selisih: 0   },
      { id: 12, survey_id: 12, produk_id: 3,  stok_sistem: 600,  stok_fisik: 590,  selisih: -10 },
    ],

    /* ============================================================
       13. PIPELINE PROSPEK TOKO BARU (12 Toko Prospek)
       ============================================================ */
    prospek: [
      { id: 1,  nama: 'Toko Mangga Dua',          pemilik: 'Pak Aan',     telepon: '081390000001', alamat: 'Jl. Kaliurang KM 3 No. 12', area_id: 1, sales_id: 1, kategori_prospek_id: 2, status: 'Prospek',   catatan: 'Menunggu konfirmasi pemilik untuk jadwal pengiriman.', created_at: `${y} 08:30:00` },
      { id: 2,  nama: 'Warung Melati',            pemilik: 'Bu Wati',     telepon: '081390000002', alamat: 'Jl. Imogiri No. 20',        area_id: 3, sales_id: 3, kategori_prospek_id: 1, status: 'Negosiasi', catatan: 'Minat besar pada produk sembako dan minyak goreng.', created_at: `${y} 09:45:00` },
      { id: 3,  nama: 'Toko Sumber Rezeki',       pemilik: 'Pak Hendra',  telepon: '081390000003', alamat: 'Jl. Gejayan No. 45',        area_id: 2, sales_id: 2, kategori_prospek_id: 1, status: 'Disetujui', catatan: 'Akun prospek telah disetujui untuk aktivasi sebagai outlet resmi.', created_at: `${y} 13:10:00` },
      { id: 4,  nama: 'Kios Berkah Jaya',         pemilik: 'Bu Rahma',    telepon: '081390000004', alamat: 'Jl. Malioboro No. 88',      area_id: 1, sales_id: 1, kategori_prospek_id: 3, status: 'Prospek',   catatan: 'Sedang mengevaluasi perputaran barang kompetitor.', created_at: `${t} 08:00:00` },
      { id: 5,  nama: 'Warung Barokah 2',         pemilik: 'Pak Subagyo', telepon: '081390000005', alamat: 'Jl. Parangtritis KM 6',     area_id: 3, sales_id: 3, kategori_prospek_id: 2, status: 'Negosiasi', catatan: 'Meminta diskon tambahan untuk pembelanjaan awal.', created_at: `${t} 10:30:00` },
      { id: 6,  nama: 'Toko Sinar Abadi',         pemilik: 'Pak Budi',    telepon: '081390000006', alamat: 'Jl. Wates KM 12, Sentolo',  area_id: 4, sales_id: 4, kategori_prospek_id: 2, status: 'Prospek',   catatan: 'Baru buka toko, butuh katalog produk.', created_at: `${t} 11:15:00` },
      { id: 7,  nama: 'Minimarket Indah Permai',  pemilik: 'Ibu Lestari', telepon: '081390000007', alamat: 'Jl. Seturan Raya No. 50',   area_id: 2, sales_id: 2, kategori_prospek_id: 1, status: 'Negosiasi', catatan: 'Minat pada produk rokok dan minuman.', created_at: `${y} 15:20:00` },
      { id: 8,  nama: 'Toko Mandiri Bersama',     pemilik: 'Pak Andi',    telepon: '081390000008', alamat: 'Jl. Magelang KM 15, Mlati', area_id: 4, sales_id: 4, kategori_prospek_id: 3, status: 'Prospek',   catatan: 'Survey lokasi selesai, menunggu keputusan pemilik.', created_at: `${t} 09:00:00` },
      { id: 9,  nama: 'Warung Rezeki Bu Sri',     pemilik: 'Bu Sri',      telepon: '081390000009', alamat: 'Jl. Parangtritis KM 10',    area_id: 3, sales_id: 3, kategori_prospek_id: 2, status: 'Negosiasi', catatan: 'Meminta pembiayaan pengiriman gratis.', created_at: `${d2} 10:00:00` },
      { id: 10, nama: 'Toko Harapan Makmur',      pemilik: 'Pak Joko',    telepon: '081390000010', alamat: 'Jl. Solo No. 80, Klaten',   area_id: 6, sales_id: 6, kategori_prospek_id: 1, status: 'Prospek',   catatan: 'Baru beroperasi, membutuhkan daftar produk.', created_at: `${d3} 09:00:00` },
      { id: 11, nama: 'Minimarket Sumber Rejeki', pemilik: 'Ibu Wulan',   telepon: '081390000011', alamat: 'Jl. Godean KM 10',          area_id: 4, sales_id: 4, kategori_prospek_id: 1, status: 'Disetujui', catatan: 'Sudah disetujui, siap aktivasi outlet.', created_at: `${d5} 11:00:00` },
      { id: 12, nama: 'Toko Cahaya Baru',         pemilik: 'Pak Rudi',    telepon: '081390000012', alamat: 'Jl. Wates KM 5, Sentolo',   area_id: 4, sales_id: 4, kategori_prospek_id: 3, status: 'Prospek',   catatan: 'Baru terdata survey, belum dikontak.', created_at: `${d7} 14:00:00` },
    ],

    /* ============================================================
      14. RUTE KUNJUNGAN & RIWAYAT GPS SALES
       ============================================================ */
    rute_kunjungan: [
      { id: 1,  tanggal: t,  sales_id: 1, outlet_id: 1,  waktu_checkin: nowStamp(), status_validasi: 'Valid',          catatan: 'Checkin aman dalam radius toko' },
      { id: 2,  tanggal: t,  sales_id: 2, outlet_id: 6,  waktu_checkin: nowStamp(), status_validasi: 'Valid',          catatan: 'Kunjungan rutin pagi hari' },
      { id: 3,  tanggal: y,  sales_id: 3, outlet_id: 11, waktu_checkin: nowStamp(), status_validasi: 'Valid',          catatan: 'Selesai penagihan lunas' },
      { id: 4,  tanggal: y,  sales_id: 4, outlet_id: 16, waktu_checkin: nowStamp(), status_validasi: 'Valid',          catatan: 'Restock sembako selesai' },
      { id: 5,  tanggal: d2, sales_id: 5, outlet_id: 21, waktu_checkin: nowStamp(), status_validasi: 'Valid',          catatan: 'Order sembako Wonosari' },
      { id: 6,  tanggal: d2, sales_id: 6, outlet_id: 25, waktu_checkin: nowStamp(), status_validasi: 'Valid',          catatan: 'Order rokok dan kopi' },
      { id: 7,  tanggal: d3, sales_id: 7, outlet_id: 7,  waktu_checkin: nowStamp(), status_validasi: 'Valid',          catatan: 'Audit dan restock Toko Berkah' },
      { id: 8,  tanggal: d5, sales_id: 1, outlet_id: 2,  waktu_checkin: nowStamp(), status_validasi: 'Valid',          catatan: 'Transfer lunas order air mineral' },
      { id: 9,  tanggal: d3, sales_id: 3, outlet_id: 13, waktu_checkin: nowStamp(), status_validasi: 'Di Luar Radius', catatan: 'Checkin di luar radius tolerance 200m' },
      { id: 10, tanggal: d5, sales_id: 6, outlet_id: 26, waktu_checkin: nowStamp(), status_validasi: 'Di Luar Radius', catatan: 'Sales tidak berada di area tujuan outlet' },
    ],

    riwayat_gps_sales: [
      { id: 1,  kunjungan_id: 1,  sales_id: 1, outlet_id: 1,  latitude: -7.7942, longitude: 110.3661, jarak_meter: 18,  is_pelanggaran: false, keterangan: 'Checkin aman dalam radius toko',              recorded_at: nowStamp() },
      { id: 2,  kunjungan_id: 2,  sales_id: 2, outlet_id: 6,  latitude: -7.7712, longitude: 110.4085, jarak_meter: 25,  is_pelanggaran: false, keterangan: 'Kunjungan rutin pagi hari',                   recorded_at: nowStamp() },
      { id: 3,  kunjungan_id: 3,  sales_id: 3, outlet_id: 11, latitude: -7.8891, longitude: 110.3294, jarak_meter: 42,  is_pelanggaran: false, keterangan: 'Selesai penagihan lunas',                     recorded_at: nowStamp() },
      { id: 4,  kunjungan_id: 4,  sales_id: 4, outlet_id: 16, latitude: -7.7694, longitude: 110.3012, jarak_meter: 30,  is_pelanggaran: false, keterangan: 'Restock sembako selesai',                     recorded_at: nowStamp() },
      { id: 5,  kunjungan_id: 5,  sales_id: 5, outlet_id: 21, latitude: -7.8050, longitude: 110.5980, jarak_meter: 15,  is_pelanggaran: false, keterangan: 'Order sembako Wonosari',                      recorded_at: nowStamp() },
      { id: 6,  kunjungan_id: 6,  sales_id: 6, outlet_id: 25, latitude: -7.7180, longitude: 110.5980, jarak_meter: 22,  is_pelanggaran: false, keterangan: 'Order rokok dan kopi',                        recorded_at: nowStamp() },
      { id: 7,  kunjungan_id: 7,  sales_id: 7, outlet_id: 7,  latitude: -7.7681, longitude: 110.3889, jarak_meter: 10,  is_pelanggaran: false, keterangan: 'Audit dan restock Toko Berkah',               recorded_at: nowStamp() },
      { id: 8,  kunjungan_id: 8,  sales_id: 1, outlet_id: 2,  latitude: -7.8185, longitude: 110.3702, jarak_meter: 35,  is_pelanggaran: false, keterangan: 'Transfer lunas order air mineral',            recorded_at: nowStamp() },
      { id: 9,  kunjungan_id: 9,  sales_id: 3, outlet_id: 13, latitude: -7.8724, longitude: 110.3842, jarak_meter: 210, is_pelanggaran: true,  keterangan: 'Checkin di luar radius tolerance 200m',       recorded_at: nowStamp() },
      { id: 10, kunjungan_id: 10, sales_id: 6, outlet_id: 26, latitude: -7.7050, longitude: 110.5020, jarak_meter: 450, is_pelanggaran: true,  keterangan: 'Sales tidak berada di area tujuan outlet',    recorded_at: nowStamp() },
    ],

    notifikasi: [
      { id: 1, user_id: 2, judul: 'Penagihan Piutang',           pesan: 'Outlet Toko Maju Makmur Bantul memiliki invoice tempo yang telah jatuh tempo.', tipe: 'warning', is_read: false, created_at: nowStamp() },
      { id: 2, user_id: 1, judul: 'Quotation Menunggu Approval', pesan: 'Minimarket Seturan Sejahtera mengajukan diskon 15%, perlu persetujuan supervisor.', tipe: 'info',    is_read: false, created_at: nowStamp() },
      { id: 3, user_id: 5, judul: 'GPS Pelanggaran',             pesan: 'Terdeteksi checkin di luar radius outlet oleh sales lapangan.', tipe: 'error',   is_read: false, created_at: nowStamp() },
      { id: 4, user_id: 3, judul: 'Tugas Baru',                  pesan: 'Anda memiliki 3 tugas baru untuk hari ini.', tipe: 'success', is_read: true,  created_at: nowStamp() },
      { id: 5, user_id: 4, judul: 'Pembayaran Masuk',            pesan: 'Pembayaran invoice INV-003 telah diterima via Transfer Mandiri.', tipe: 'success', is_read: true,  created_at: nowStamp() },
    ],

    syncQueue: [],
  };
}
