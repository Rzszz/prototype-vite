import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { apiRequest } from '../utils/api';
import {
  enqueueOfflineAction,
  getAllOfflineQueue,
  removeOfflineQueueItem,
} from '../utils/offlineDb';

const SyncContext = createContext(null);

const KIND_ENDPOINT_MAP = {
  audit: { endpoint: '/v1/audit-surveys', method: 'POST', label: 'Laporan Audit Toko' },
  prospect: { endpoint: '/v1/prospek', method: 'POST', label: 'Akuisisi Prospek Baru' },
  order: { endpoint: '/v1/orders', method: 'POST', label: 'Entry Order' },
  checkin: { endpoint: '/v1/rute-kunjungan', method: 'POST', label: 'Check-In Kunjungan' },
  checkout: { endpoint: '/v1/rute-kunjungan', method: 'PUT', label: 'Check-Out Kunjungan' },
  payment: { endpoint: '/v1/pembayaran-invoice', method: 'POST', label: 'Setoran Pembayaran' },
};

export function SyncProvider({ children }) {
  const { user } = useAuth();
  const isSales = user?.role === 'sales' || Boolean(user?.sales_id);

  const [online, setOnline] = useState(() => navigator.onLine);
  const [queue, setQueue] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);

  const refreshQueue = useCallback(async () => {
    if (!isSales) {
      setQueue([]);
      return;
    }
    const items = await getAllOfflineQueue().catch(() => []);
    setQueue(items);
  }, [isSales]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    refreshQueue();
  }, [refreshQueue]);

  const submitOrQueue = useCallback(async ({ endpoint, method = 'POST', payload, label, kind }) => {
    if (online) {
      return await apiRequest(endpoint, {
        method,
        body: JSON.stringify(payload),
      });
    }

    if (!isSales) {
      throw { message: 'Koneksi internet terputus. Tidak dapat menyimpan data.' };
    }

    await enqueueOfflineAction({ endpoint, method, payload, label, kind });
    await refreshQueue();
    return {
      queued: true,
      message: 'Disimpan ke antrean offline IndexedDB dan akan disinkronkan saat online.',
    };
  }, [online, isSales, refreshQueue]);

  const enqueue = useCallback(async (kind, payload) => {
    if (!isSales) return null;
    const mapped = KIND_ENDPOINT_MAP[kind] || {
      endpoint: `/v1/${kind}`,
      method: 'POST',
      label: kind,
    };

    const item = await enqueueOfflineAction({
      kind,
      endpoint: mapped.endpoint,
      method: mapped.method,
      label: mapped.label,
      payload,
    });
    await refreshQueue();
    return item;
  }, [isSales, refreshQueue]);

  const syncNow = useCallback(async () => {
    if (!isSales || !navigator.onLine || syncingRef.current) return { synced: 0 };
    const items = await getAllOfflineQueue().catch(() => []);
    if (!items.length) return { synced: 0 };

    syncingRef.current = true;
    setSyncing(true);
    let syncedCount = 0;

    for (const item of items) {
      try {
        await apiRequest(item.endpoint, {
          method: item.method || 'POST',
          body: JSON.stringify(item.payload),
        });
        await removeOfflineQueueItem(item.localId);
        syncedCount += 1;
      } catch (err) {
        // Jika ditolak permanen oleh server (422 Unprocessable / 404), buang item rusak agar tidak loop 422
        const status = err?.status ?? err?.response?.status;
        if (status === 422 || status === 404) {
          await removeOfflineQueueItem(item.localId).catch(() => {});
        }
      }
    }

    await refreshQueue();
    syncingRef.current = false;
    setSyncing(false);
    return { synced: syncedCount };
  }, [isSales, refreshQueue]);

  useEffect(() => {
    if (online && isSales) {
      syncNow();
    }
  }, [online, isSales, syncNow]);

  return (
    <SyncContext.Provider
      value={{
        online,
        isSales,
        queue,
        pendingItems: queue,
        pendingCount: queue.length,
        syncing,
        enqueue,
        submitOrQueue,
        syncNow,
        refreshQueue,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export const useSync = () => useContext(SyncContext);