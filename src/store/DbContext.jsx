import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { nowStamp, todayISO } from '../utils/helpers';
import { apiRequest, getAuthToken, unwrapPaginated } from '../utils/api';

const DbContext = createContext(null);

const TABLE_ENDPOINTS = {
  perusahaan: '/v1/perusahaan?all=1',
  bank: '/v1/bank?all=1',
  area_kerja: '/v1/area-kerja?all=1',
  areas: '/v1/area-kerja?all=1',
  supervisors: '/v1/supervisors?all=1',
  supervisor: '/v1/supervisors?all=1',
  sales: '/v1/sales?all=1',
  outlet: '/v1/outlet?all=1',
  outlets: '/v1/outlet?all=1',
  gudang: '/v1/gudang?all=1',
  kategori_produk: '/v1/kategori-produk?all=1',
  satuan_produk: '/v1/satuan-produk?all=1',
  satuan: '/v1/satuan-produk?all=1',
  produk: '/v1/produk?all=1',
  supplier: '/v1/supplier?all=1',
  kategori_prospek: '/v1/kategori-prospek?all=1',
  prospek: '/v1/prospek?all=1',
  jenis_tugas: '/v1/jenis-tugas?all=1',
  rute_kunjungan: '/v1/rute-kunjungan?all=1',
  tugas: '/v1/tugas?all=1',
  tugas_sales: '/v1/tugas?all=1',
  quotations: '/v1/quotations?all=1',
  orders: '/v1/orders?all=1',
  invoices: '/v1/invoices?all=1',
  pembayaran_invoice: '/v1/pembayaran-invoice?all=1',
  audit_form_templates: '/v1/audit-templates?all=1',
  audit_templates: '/v1/audit-templates?all=1',
  audit_survey: '/v1/audit-surveys?all=1',
  audit_surveys: '/v1/audit-surveys?all=1',
  riwayat_gps_sales: '/v1/gps-monitoring?all=1',
  gps_monitoring: '/v1/gps-monitoring?all=1',
};

// Endpoint CRUD dasar (tanpa ?all=1) untuk POST, PUT, DELETE langsung ke BE
const CRUD_ENDPOINTS = Object.fromEntries(
  Object.entries(TABLE_ENDPOINTS).map(([k, v]) => [k, v.split('?')[0]])
);

// Kelompok alias tabel yang menunjuk ke resource API yang sama agar tidak double-fetch
const TABLE_ALIASES = {
  outlet: ['outlet', 'outlets'],
  outlets: ['outlet', 'outlets'],
  areas: ['areas', 'area_kerja'],
  area_kerja: ['areas', 'area_kerja'],
  supervisor: ['supervisor', 'supervisors'],
  supervisors: ['supervisor', 'supervisors'],
  satuan: ['satuan', 'satuan_produk'],
  satuan_produk: ['satuan', 'satuan_produk'],
  tugas: ['tugas', 'tugas_sales'],
  tugas_sales: ['tugas', 'tugas_sales'],
  audit_templates: ['audit_templates', 'audit_form_templates'],
  audit_form_templates: ['audit_templates', 'audit_form_templates'],
  audit_survey: ['audit_survey', 'audit_surveys'],
  audit_surveys: ['audit_survey', 'audit_surveys'],
  riwayat_gps_sales: ['riwayat_gps_sales', 'gps_monitoring'],
  gps_monitoring: ['riwayat_gps_sales', 'gps_monitoring'],
};

const EMPTY_DB = Object.keys(TABLE_ENDPOINTS).reduce(
  (acc, key) => ({ ...acc, [key]: [] }),
  { users: [], notifikasi: [], produk_gudang: [], produk_satuan: [], supplier_produk: [] }
);

const pick = (...vals) => vals.find((v) => v !== undefined && v !== null && v !== '');

function normalizeRowForLegacy(table, r) {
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

export function DataProvider({ children }) {
  const [data, setData] = useState(EMPTY_DB);
  const dataRef = useRef(data);
  dataRef.current = data;

  const fetchedRef = useRef(new Set());
  const inFlightRef = useRef(new Map());

  const fetchTableOnDemand = useCallback(async (table, { force = false } = {}) => {
    const endpoint = TABLE_ENDPOINTS[table];
    if (!endpoint || !getAuthToken()) return [];

    const aliases = TABLE_ALIASES[table] || [table];

    if (!force && aliases.some((t) => fetchedRef.current.has(t))) {
      return dataRef.current[table] || [];
    }

    const existingPromise = aliases.map((t) => inFlightRef.current.get(t)).find(Boolean);
    if (existingPromise) {
      return existingPromise;
    }

    const reqPromise = apiRequest(endpoint)
      .then((res) => {
        const { items } = unwrapPaginated(res);
        const normalized = items.map((r) => normalizeRowForLegacy(table, r));

        aliases.forEach((t) => fetchedRef.current.add(t));

        setData((prev) => {
          const next = { ...prev };
          aliases.forEach((t) => {
            next[t] = normalized;
          });

          if (table === 'produk') {
            const placements = [];
            items.forEach((p) => {
              (p.stok_gudang || []).forEach((sg) => {
                placements.push({
                  ...sg,
                  produk_id: p.id,
                  gudang_id: sg.gudang_id,
                  stok_tercatat: Number(sg.stok ?? sg.stok_tercatat ?? 0),
                });
              });
            });
            next.produk_gudang = placements;
          }

          dataRef.current = next;
          return next;
        });

        return normalized;
      })
      .catch(() => {
        aliases.forEach((t) => fetchedRef.current.add(t));
        return [];
      })
      .finally(() => {
        aliases.forEach((t) => inFlightRef.current.delete(t));
      });

    aliases.forEach((t) => inFlightRef.current.set(t, reqPromise));
    return reqPromise;
  }, []);

  // Helper eksplisit bila halaman ingin memuat beberapa tabel sekaligus secara paralel
  const ensureTables = useCallback(
    async (tables = [], options = {}) => {
      if (!getAuthToken() || !Array.isArray(tables) || tables.length === 0) return;
      const uniqueTables = [...new Set(tables.filter((t) => Boolean(TABLE_ENDPOINTS[t])))];
      await Promise.all(uniqueTables.map((t) => fetchTableOnDemand(t, options)));
    },
    [fetchTableOnDemand]
  );

  // Tidak ada prefetch saat login! API hanya dipanggil ketika halaman benar-benar mengakses db.<nama_tabel>
  const lazyDb = useMemo(() => {
    return new Proxy(data, {
      get(target, prop, receiver) {
        if (typeof prop === 'string' && TABLE_ENDPOINTS[prop]) {
          if (!fetchedRef.current.has(prop) && !inFlightRef.current.has(prop) && getAuthToken()) {
            queueMicrotask(() => fetchTableOnDemand(prop));
          }
        }
        return Reflect.get(target, prop, receiver);
      },
    });
  }, [data, fetchTableOnDemand]);

  const mutate = (fn) => {
    const draft = structuredClone(dataRef.current);
    const result = fn(draft);
    dataRef.current = draft;
    setData(draft);
    return result;
  };

  /**
   * POST ke API backend dengan async/await.
   * Jika server mengembalikan error (422, 400, 403, 500), otomatis throw error asli dari server.
   */
  const insert = async (table, row) => {
    const endpoint = CRUD_ENDPOINTS[table];
    if (!endpoint) {
      return mutate((db) => {
        const aliases = TABLE_ALIASES[table] || [table];
        const baseList = db[table] || [];
        const id = baseList.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;
        const item = { created_at: nowStamp(), ...row, id };
        aliases.forEach((t) => {
          if (!db[t]) db[t] = [];
          db[t].push(item);
        });
        return item;
      });
    }

    const res = await apiRequest(endpoint, {
      method: 'POST',
      body: JSON.stringify(row),
    });

    const rawCreated = res?.data ?? res;
    const normalized = normalizeRowForLegacy(table, rawCreated);

    mutate((db) => {
      const aliases = TABLE_ALIASES[table] || [table];
      aliases.forEach((t) => {
        if (!db[t]) db[t] = [];
        db[t].unshift(normalized);
      });
    });

    return normalized;
  };

  /**
   * PUT ke API backend dengan async/await.
   * Jika gagal, throw pesan error asli dari server agar UI tidak menampilkan sukses palsu.
   */
  const update = async (table, id, patch) => {
    const endpoint = CRUD_ENDPOINTS[table];
    if (!endpoint) {
      return mutate((db) => {
        const aliases = TABLE_ALIASES[table] || [table];
        let updatedRow = null;
        aliases.forEach((t) => {
          const row = (db[t] || []).find((r) => r.id === id);
          if (row) {
            Object.assign(row, patch, { updated_at: nowStamp() });
            updatedRow = row;
          }
        });
        return updatedRow;
      });
    }

    const res = await apiRequest(`${endpoint}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });

    const rawUpdated = res?.data ?? res;
    const normalized = normalizeRowForLegacy(table, rawUpdated);

    mutate((db) => {
      const aliases = TABLE_ALIASES[table] || [table];
      aliases.forEach((t) => {
        const idx = (db[t] || []).findIndex((r) => String(r.id) === String(id));
        if (idx !== -1) {
          db[t][idx] = { ...db[t][idx], ...normalized };
        }
      });
    });

    return normalized;
  };

  /**
   * DELETE ke API backend dengan async/await.
   * Jika gagal (mis. terpakai foreign key / 409 / 422), throw pesan error asli dari server.
   */
  const remove = async (table, id) => {
    const endpoint = CRUD_ENDPOINTS[table];
    if (!endpoint) {
      return mutate((db) => {
        const aliases = TABLE_ALIASES[table] || [table];
        aliases.forEach((t) => {
          db[t] = (db[t] || []).filter((r) => r.id !== id);
        });
        return true;
      });
    }

    await apiRequest(`${endpoint}/${id}`, {
      method: 'DELETE',
    });

    mutate((db) => {
      const aliases = TABLE_ALIASES[table] || [table];
      aliases.forEach((t) => {
        db[t] = (db[t] || []).filter((r) => String(r.id) !== String(id));
      });
    });

    return true;
  };

  const nextNo = (prefix, table, salesId = null) => {
    const t = todayISO();
    const count =
      (dataRef.current[table] || []).filter((r) =>
        String(r.tanggal || r.tanggal_terbit || r.date || '').startsWith(t)
      ).length + 1;
    const salesPart = salesId ? `-SAL-${String(salesId).padStart(3, '0')}` : '';
    return `${prefix}-${t.replace(/-/g, '')}${salesPart}-${String(count).padStart(3, '0')}`;
  };

  const reset = () => {
    fetchedRef.current.clear();
    inFlightRef.current.clear();
    dataRef.current = EMPTY_DB;
    setData(EMPTY_DB);
  };

  return (
    <DbContext.Provider
      value={{
        db: lazyDb,
        ensureTables,
        reloadTable: (table) => fetchTableOnDemand(table, { force: true }),
        insert,
        update,
        remove,
        nextNo,
        mutate,
        dataRef,
        reset,
      }}
    >
      {children}
    </DbContext.Provider>
  );
}

export const useDb = () => useContext(DbContext);