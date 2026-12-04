import { todayISO, QUOTE_DISCOUNT_LIMIT } from './helpers';

/* #54: quotation Draft / Menunggu Approval / Terkirim yang melewati masa berlaku otomatis menjadi Kedaluwarsa */
export function expireQuotes(db, mutate) {
  const today = todayISO();
  const ACTIVE = ['Draft', 'Menunggu Approval', 'Terkirim'];
  const stale = (db.quotations || []).filter(
    (q) => ACTIVE.includes(q.status) && q.berlaku_sampai < today
  );
  if (!stale.length) return 0;

  mutate((d) => {
    if (!Array.isArray(d.quotations)) return;
    d.quotations.forEach((q) => {
      if (ACTIVE.includes(q.status) && q.berlaku_sampai < today) {
        q.status = 'Kedaluwarsa';
      }
    });
  });
  return stale.length;
}

/* #53: diskon melebihi batas wewenang → status Menunggu Approval */
export function quoteStatusForDiscount(items) {
  const maxDisc = maxDiscountOf(items);
  return maxDisc > QUOTE_DISCOUNT_LIMIT ? 'Menunggu Approval' : 'Draft';
}

export const maxDiscountOf = (items) =>
  (items || []).reduce((m, i) => Math.max(m, Number(i.diskon_persen ?? i.disc) || 0), 0);