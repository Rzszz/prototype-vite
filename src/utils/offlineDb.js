const DB_NAME = 'sfa_sales_offline_db';
const DB_VERSION = 1;
const STORE_QUEUE = 'offline_queue';
const STORE_CACHE = 'sales_ref_cache';

function openOfflineDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'localId', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// 1. Antrean Transaksi Offline Sales (Check-in GPS, Order, Audit, Tugas)
export async function enqueueOfflineAction(action) {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    const store = tx.objectStore(STORE_QUEUE);
    const req = store.add({
      ...action,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllOfflineQueue() {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    const req = tx.objectStore(STORE_QUEUE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function removeOfflineQueueItem(localId) {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    const req = tx.objectStore(STORE_QUEUE).delete(localId);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

// 2. Cache Data Referensi Lapangan untuk Sales (Outlet, Produk, Rute)
export async function saveSalesCache(key, data) {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CACHE, 'readwrite');
    const req = tx.objectStore(STORE_CACHE).put({
      key,
      data,
      updatedAt: new Date().toISOString(),
    });
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function readSalesCache(key, fallback = []) {
  const db = await openOfflineDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_CACHE, 'readonly');
    const req = tx.objectStore(STORE_CACHE).get(key);
    req.onsuccess = () => resolve(req.result?.data ?? fallback);
    req.onerror = () => resolve(fallback);
  });
}