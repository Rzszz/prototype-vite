import { haversine } from './helpers';

/* Posisi "saat ini" sales — simulasi koordinat berdasarkan area tugas */
export function currentPosSim(db, salesId) {
  const sales = (db.sales || []).find((s) => s.id === salesId);
  const area = (db.areas || []).find((a) => a.id === sales?.area_id) || (db.areas || [])[0] || {};
  return {
    lat: (area.lat ?? -7.7956) + (salesId || 1) * 0.0007,
    lng: (area.lng ?? 110.3695) + (salesId || 1) * 0.0009,
    area_id: area.id,
    area_nama: area.nama || '-',
  };
}

/* Greedy nearest-neighbor — urutan rute berdasarkan jarak terdekat (Haversine) */
export function optimizeRoute(start, stops) {
  const remaining = [...stops];
  const order = [];
  let cur = { lat: start.lat, lng: start.lng };
  while (remaining.length) {
    let best = 0;
    let bestDist = Infinity;
    remaining.forEach((s, i) => {
      const d = haversine(cur.lat, cur.lng, s.lat, s.lng);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    const next = remaining.splice(best, 1)[0];
    order.push({ stop: next, dist: bestDist });
    cur = { lat: next.lat, lng: next.lng };
  }
  return order;
}

/* Riwayat check-in (track history) sales pada tanggal tertentu dari rute_kunjungan */
export function checkinTrail(db, salesId, date) {
  return (db.rute_kunjungan || [])
    .filter((c) => c.sales_id === salesId && c.tanggal === date)
    .sort((a, b) =>
      String(a.waktu_checkin || a.created_at || '').localeCompare(String(b.waktu_checkin || b.created_at || ''))
    );
}

export const SPEED_KMH = 25; /* estimasi kecepatan untuk perhitungan ETA */