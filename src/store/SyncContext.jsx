import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { apiRequest } from '../utils/api';
import {
  enqueueOfflineAction,
  getAllOfflineQueue,
  removeOfflineQueueItem,
} from '../utils/offlineDb';

const SyncContext = createContext(null);

// Pemetaan kind lama (enqueue('audit', payload)) ke endpoint REST API V1
const KIND_ENDPOINT_MAP = {
  audit: { endpoint: '/v1/audit', method: 'POST', label: 'Laporan Audit Toko' },
  prospect: { endpoint: '/v1/prospek', method: 'POST', label: 'Akuisisi Prospek Baru' },
  order: { endpoint: '/v1/pesanan', method: 'POST', label: 'Entry Order' },
  checkin: { endpoint: '/v1/rute-kunjungan/check-in', method: 'POST', label: 'Check-In Kunjungan' },
  checkout: { endpoint: '/v1/rute-kunjungan/check-out', method: 'POST', label: 'Check-Out Kunjungan' },
  payment: { endpoint: '/v1/pembayaran', method: 'POST', label: 'Setoran Pembayaran' },
};

export function SyncProvider({ children }) {
  const { user } = useAuth();
  const isSales = user?.role === 'sales' || Boolean(user?.sales_id);

  const [online, setOnline] = useState(() => navigator.onLine);
  const [queue, setQueue] = useState([]);
  const [syncing, setSyncing] = useState(false);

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

  // Eksekusi submit dengan dukungan otomatis fallback ke IndexedDB jika Sales offline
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

  // Helper kompatibilitas untuk pemanggilan enqueue(kind, payload) seperti di AuditMobile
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
    if (!isSales || !navigator.onLine || syncing) return { synced: 0 };
    const items = await getAllOfflineQueue().catch(() => []);
    if (!items.length) return { synced: 0 };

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
      } catch {
        // Biarkan tetap di antrean IndexedDB jika server masih gagal
      }
    }

    await refreshQueue();
    setSyncing(false);
    return { synced: syncedCount };
  }, [isSales, syncing, refreshQueue]);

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