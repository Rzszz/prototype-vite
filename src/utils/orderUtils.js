import { todayISO } from './helpers';

export const ORDER_PAYMENT_METHODS = [
  { value: 'Cash', label: 'Tunai (COD)' },
  { value: 'Transfer', label: 'Transfer Bank' },
  { value: 'Termin', label: 'Termin (Tempo)' },
  { value: 'Cicilan', label: 'Cicilan' },
  { value: 'Konsinyasi', label: 'Konsinyasi (bayar sesuai barang terjual)' },
];

export const ORDER_TERMIN_DAYS = [7, 14, 30];

export const ORDER_STATUS_FLOW = {
  Submitted: ['Approved', 'Rejected', 'Cancelled'],
  Approved: ['Processing', 'Cancelled'],
  Processing: ['Shipped'],
  Shipped: ['Completed'],
  Completed: [],
  Rejected: [],
  Cancelled: [],
};

export function canTransitionOrderStatus(currentStatus, targetStatus) {
  const allowed = ORDER_STATUS_FLOW[currentStatus] || [];
  return allowed.includes(targetStatus);
}

export function formatOrderPaymentLabel(order, banks = []) {
  if (!order) return '-';
  const metode = String(order.metode_pembayaran || '').toLowerCase();
  switch (metode) {
    case 'transfer': {
      const b = banks.find((x) => x.id === order.bank_id);
      return b ? `Transfer — ${b.nama} (${b.no_rekening})` : 'Transfer Bank';
    }
    case 'termin':
      return `Termin ${order.termin_hari || 14} hari`;
    case 'cicilan':
      return 'Cicilan';
    case 'konsinyasi':
      return 'Konsinyasi';
    default:
      return 'Tunai (COD)';
  }
}

export function generateOrderNumber(orders = [], syncQueue = [], dateISO, salesId) {
  const t = dateISO || todayISO();
  const kodeSales = salesId ? `SAL-${String(salesId).padStart(3, '0')}` : 'SFA';
  const existingToday = orders.filter(
    (o) => o.tanggal === t && (o.sales_id ?? o.salesId) === salesId
  ).length;
  const queuedToday = syncQueue.filter(
    (q) =>
      q.kind === 'order' &&
      (q.payload?.sales_id ?? q.payload?.salesId) === salesId &&
      (q.payload?.tanggal ?? q.payload?.date) === t
  ).length;
  const seq = existingToday + queuedToday + 1;
  return `ORD-${t.replace(/-/g, '')}-${kodeSales}-${String(seq).padStart(3, '0')}`;
}