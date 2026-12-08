import { haversine } from './helpers';

export const SPEED_KMH = 25; /* estimasi kecepatan fallback untuk perhitungan ETA */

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
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    const next = remaining.splice(best, 1)[0];
    order.push({ stop: next, dist: bestDist });
    cur = { lat: next.lat, lng: next.lng };
  }
  return order;
}

/**
 * Ambil rute jalan raya asli dari OSRM Public API (Gratis, tanpa API Key).
 * @param {Array<{lat: number, lng: number}>} waypoints - Minimal 2 titik [asal, tujuan1, ...]
 * @returns {Promise<{coords: Array<[number, number]>, distanceM: number, durationSec: number, legs: Array<{distanceM: number, durationSec: number}>, isFallback: boolean}>}
 */
export async function fetchOsrmRoute(waypoints, signal) {
  const validPts = (waypoints || []).filter(
    (p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)) && Number(p.lat) !== 0 && Number(p.lng) !== 0
  );

  if (validPts.length < 2) {
    return { coords: [], distanceM: 0, durationSec: 0, legs: [], isFallback: true };
  }

  // Fallback builder (garis lurus Haversine jika OSRM offline/timeout)
  const buildFallback = () => {
    const coords = validPts.map((p) => [Number(p.lat), Number(p.lng)]);
    const legs = [];
    let totalDist = 0;
    for (let i = 0; i < validPts.length - 1; i++) {
      const d = haversine(validPts[i].lat, validPts[i].lng, validPts[i + 1].lat, validPts[i + 1].lng);
      const dur = Math.round(((d / 1000) / SPEED_KMH) * 3600);
      totalDist += d;
      legs.push({ distanceM: d, durationSec: dur });
    }
    const totalDur = Math.max(60, Math.round(((totalDist / 1000) / SPEED_KMH) * 3600));
    return { coords, distanceM: totalDist, durationSec: totalDur, legs, isFallback: true };
  };

  try {
    // Format OSRM: lng,lat;lng,lat
    const coordStr = validPts.map((p) => `${Number(p.lng)},${Number(p.lat)}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=false`;

    const res = await fetch(url, { signal });
    if (!res.ok) return buildFallback();

    const json = await res.json();
    const route = json?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return buildFallback();

    // GeoJSON OSRM memakai [lng, lat], Leaflet memakai [lat, lng]
    const coords = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    const legs = (route.legs || []).map((leg) => ({
      distanceM: Number(leg.distance || 0),
      durationSec: Number(leg.duration || 0),
    }));

    return {
      coords,
      distanceM: Number(route.distance || 0),
      durationSec: Number(route.duration || 0),
      legs,
      isFallback: false,
    };
  } catch {
    return buildFallback();
  }
}

/* Riwayat check-in (track history) sales pada tanggal tertentu dari rute_kunjungan */
export function checkinTrail(db, salesId, date) {
  return (db.rute_kunjungan || [])
    .filter((c) => c.sales_id === salesId && c.tanggal === date)
    .sort((a, b) =>
      String(a.waktu_checkin || a.created_at || '').localeCompare(String(b.waktu_checkin || b.created_at || ''))
    );
}