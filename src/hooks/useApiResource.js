import { useCallback, useEffect, useState } from 'react';
import { apiRequest, unwrapPaginated } from '../utils/api';
import { normalizeRecord, toApiPayload } from '../utils/normalizers';

export const RESOURCE_ENDPOINTS = {
  perusahaan: '/v1/perusahaan',
  bank: '/v1/bank',
  area_kerja: '/v1/area-kerja',
  areas: '/v1/area-kerja',
  supervisors: '/v1/supervisors',
  supervisor: '/v1/supervisors',
  sales: '/v1/sales',
  outlet: '/v1/outlet',
  outlets: '/v1/outlet',
  gudang: '/v1/gudang',
  kategori_produk: '/v1/kategori-produk',
  satuan_produk: '/v1/satuan-produk',
  satuan: '/v1/satuan-produk',
  produk: '/v1/produk',
  supplier: '/v1/supplier',
  kategori_prospek: '/v1/kategori-prospek',
  prospek: '/v1/prospek',
  jenis_tugas: '/v1/jenis-tugas',
  rute_kunjungan: '/v1/rute-kunjungan',
  tugas: '/v1/tugas',
  tugas_sales: '/v1/tugas',
  quotations: '/v1/quotations',
  orders: '/v1/orders',
  invoices: '/v1/invoices',
  pembayaran_invoice: '/v1/pembayaran-invoice',
  audit_templates: '/v1/audit-templates',
  audit_surveys: '/v1/audit-surveys',
  audit_survey: '/v1/audit-surveys',
  gps_monitoring: '/v1/gps-monitoring',
  riwayat_gps_sales: '/v1/gps-monitoring',
};

export function resolveEndpoint(tableOrPath) {
  if (!tableOrPath) return '';
  if (tableOrPath.startsWith('/')) return tableOrPath;
  return RESOURCE_ENDPOINTS[tableOrPath] || `/v1/${tableOrPath.replace(/_/g, '-')}`;
}

/**
 * Hook untuk fetching langsung dari halaman ke API BE (dengan server-side pagination, search, & filter)
 */
export function useApiResource(table, { page = 1, perPage = 10, search = '', filters = {}, enabled = true } = {}) {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0, per_page: perPage });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const filterKey = JSON.stringify(filters);
  const endpoint = resolveEndpoint(table);

  const fetchList = useCallback(async () => {
    if (!enabled || !endpoint) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      qs.set('page', String(page));
      qs.set('per_page', String(perPage));
      if (search && search.trim()) qs.set('search', search.trim());

      const parsedFilters = JSON.parse(filterKey);
      Object.entries(parsedFilters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'all') {
          qs.set(k, String(v));
        }
      });

      const res = await apiRequest(`${endpoint}?${qs.toString()}`);
      const unwrapped = unwrapPaginated(res);
      setItems(unwrapped.items.map((row) => normalizeRecord(table, row)));
      setMeta(unwrapped.meta);
    } catch (err) {
      setError(err?.message || 'Gagal memuat data dari server.');
    } finally {
      setLoading(false);
    }
  }, [enabled, endpoint, table, page, perPage, search, filterKey]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const createItem = useCallback(
    async (rawPayload) => {
      const body = toApiPayload(table, rawPayload);
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      await fetchList();
      return normalizeRecord(table, res?.data ?? res);
    },
    [table, endpoint, fetchList]
  );

  const updateItem = useCallback(
    async (id, rawPayload) => {
      const body = toApiPayload(table, rawPayload);
      const res = await apiRequest(`${endpoint}/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      await fetchList();
      return normalizeRecord(table, res?.data ?? res);
    },
    [table, endpoint, fetchList]
  );

  const patchItem = useCallback(
    async (id, rawPatch) => {
      const body = toApiPayload(table, rawPatch);
      const res = await apiRequest(`${endpoint}/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      await fetchList();
      return normalizeRecord(table, res?.data ?? res);
    },
    [table, endpoint, fetchList]
  );

  const deleteItem = useCallback(
    async (id) => {
      await apiRequest(`${endpoint}/${id}`, { method: 'DELETE' });
      await fetchList();
    },
    [endpoint, fetchList]
  );

  return {
    items,
    meta,
    loading,
    error,
    refetch: fetchList,
    createItem,
    updateItem,
    patchItem,
    deleteItem,
  };
}

/**
 * Helper untuk mengambil opsi dropdown referensi langsung dari endpoint-nya (tanpa DbContext)
 */
export async function fetchReferenceList(table) {
  const endpoint = resolveEndpoint(table);
  if (!endpoint) return [];
  const res = await apiRequest(`${endpoint}?all=1`);
  const { items } = unwrapPaginated(res);
  return items.map((row) => normalizeRecord(table, row));
}