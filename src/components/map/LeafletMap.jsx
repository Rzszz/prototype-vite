import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Box from '@mui/material/Box';

const isValidCoord = (lat, lng) => {
  const nLat = Number(lat);
  const nLng = Number(lng);
  return Number.isFinite(nLat) && Number.isFinite(nLng) && Math.abs(nLat) <= 90 && Math.abs(nLng) <= 180;
};

export default function LeafletMap({
  height = 250,
  center,
  zoom = 14,
  markers = [],
  lines = [],
  circles = [],
  fit = true,
  selectedId,
  focusTick = 0,
  onSelectMarker,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef([]);
  const markerLayersRef = useRef({});
  const styleInjectedRef = useRef(false);
  const hasFittedRef = useRef(false);

  const rawLat = Array.isArray(center) ? center[0] : center?.lat;
  const rawLng = Array.isArray(center) ? center[1] : center?.lng;
  const centerLatLng = isValidCoord(rawLat, rawLng)
    ? { lat: Number(rawLat), lng: Number(rawLng) }
    : { lat: -7.7956, lng: 110.3695 };

  /* CSS marker bernomor & status warna — disuntik sekali ke <head> */
  useEffect(() => {
    if (styleInjectedRef.current) return;
    styleInjectedRef.current = true;
    const id = 'leaflet-num-marker-style';
    if (!document.getElementById(id)) {
      const style = document.createElement('style');
      style.id = id;
      style.textContent = `
        .num-marker{background:#2563eb;color:#fff;border:2px solid #fff;border-radius:50%;
          width:30px!important;height:30px!important;display:flex!important;align-items:center;
          justify-content:center;font-weight:800;font-size:13px;box-shadow:0 2px 6px rgba(0,0,0,.35)}
        .num-marker.success,.num-marker.done{background:#16a34a}
        .num-marker.error{background:#dc2626}
        .num-marker.default{background:#64748b}
        .num-marker.selected{transform:scale(1.2);outline:3px solid rgba(37,99,235,.35)}
      `;
      document.head.appendChild(style);
    }
  }, []);

  /* Init peta — sekali */
  useEffect(() => {
    if (!containerRef.current) return undefined;

    if (containerRef.current._leaflet_id) {
      containerRef.current._leaflet_id = null;
    }

    const map = L.map(containerRef.current, { zoomControl: true }).setView(
      [centerLatLng.lat, centerLatLng.lng],
      zoom
    );

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    mapRef.current = map;
    const timer = setTimeout(() => {
      try {
        map.invalidateSize();
      } catch {
        /* ignore */
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      try {
        map.remove();
      } catch {
        /* ignore */
      }
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Fokus kamera saat user klik sales atau tombol Fokus */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId || focusTick === 0) return;
    const targetMarker = (markers || []).find(
      (m) => m && m.id === selectedId && isValidCoord(m.lat, m.lng)
    );
    if (targetMarker) {
      try {
        map.flyTo([Number(targetMarker.lat), Number(targetMarker.lng)], 15, { duration: 0.6 });
        const layer = markerLayersRef.current[selectedId];
        if (layer?.openPopup) {
          setTimeout(() => {
            try {
              layer.openPopup();
            } catch {
              /* ignore */
            }
          }, 300);
        }
      } catch {
        /* ignore */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTick]);

  /* Redraw seluruh layer saat data berubah */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    layersRef.current.forEach((l) => {
      try {
        l.remove();
      } catch {
        /* ignore */
      }
    });
    layersRef.current = [];

    Object.values(markerLayersRef.current).forEach((m) => {
      try {
        m.remove();
      } catch {
        /* ignore */
      }
    });
    markerLayersRef.current = {};

    const validPts = [];

    /* Lingkaran batas area (geofencing) */
    (circles || []).forEach((c) => {
      if (!c || !isValidCoord(c.lat, c.lng)) return;
      const radius = Number(c.radius);
      if (!Number.isFinite(radius) || radius <= 0) return;

      const circle = L.circle([Number(c.lat), Number(c.lng)], {
        radius,
        color: c.color || '#16a34a',
        weight: 1,
        fillColor: c.color || '#16a34a',
        fillOpacity: 0.07,
      }).addTo(map);
      if (c.label) circle.bindTooltip(String(c.label));
      layersRef.current.push(circle);
    });

    /* Garis rute / riwayat */
    (lines || []).forEach((ln) => {
      if (!ln || !Array.isArray(ln.coords)) return;
      const cleanCoords = ln.coords
        .filter((pt) => Array.isArray(pt) && isValidCoord(pt[0], pt[1]))
        .map((pt) => [Number(pt[0]), Number(pt[1])]);

      if (cleanCoords.length < 2) return;

      const line = L.polyline(cleanCoords, {
        color: ln.color || '#2563eb',
        weight: ln.weight || 4,
        dashArray: ln.dashArray || undefined,
      }).addTo(map);
      if (ln.tooltip) line.bindTooltip(String(ln.tooltip));
      layersRef.current.push(line);
      validPts.push(...cleanCoords);
    });

    /* Marker */
    (markers || []).forEach((m) => {
      if (!m || !isValidCoord(m.lat, m.lng)) return;
      const lat = Number(m.lat);
      const lng = Number(m.lng);
      const isSelected = m.id != null && m.id === selectedId;

      let layer;
      if (m.kind === 'me') {
        layer = L.circleMarker([lat, lng], {
          radius: 9,
          color: '#ffffff',
          fillColor: '#2563eb',
          fillOpacity: 1,
          weight: 3,
        }).addTo(map);
      } else if (m.kind === 'outlet') {
        layer = L.circleMarker([lat, lng], {
          radius: 5.5,
          color: '#ffffff',
          weight: 1.5,
          fillColor: '#f97316',
          fillOpacity: 0.9,
        }).addTo(map);
      } else {
        const colorClass = m.color || (m.done ? 'done' : 'primary');
        layer = L.marker([lat, lng], {
          icon: L.divIcon({
            className: `num-marker ${colorClass} ${isSelected ? 'selected' : ''}`,
            html: `<span>${m.label ?? ''}</span>`,
            iconSize: [30, 30],
          }),
        }).addTo(map);
      }

      /* Popup dengan detail sales atau outlet */
      if (m.title || m.details) {
        let popupContent = `
          <div style="font-family: inherit; font-size: 13px; line-height: 1.4; min-width: 190px;">
            <div style="font-weight: 800; font-size: 14px; margin-bottom: 2px;">${m.title || m.label || ''}</div>
            ${m.subtitle ? `<div style="color: #64748b; font-size: 11px; margin-bottom: 8px;">${m.subtitle}</div>` : ''}
        `;
        if (m.details && typeof m.details === 'object') {
          popupContent += '<div style="border-top: 1px solid #e2e8f0; padding-top: 6px;">';
          Object.entries(m.details).forEach(([k, v]) => {
            popupContent += `
              <div style="display: flex; justify-content: space-between; gap: 8px; margin-bottom: 2px; font-size: 11px;">
                <span style="color: #64748b;">${k}:</span>
                <span style="font-weight: 600; text-align: right;">${v ?? '-'}</span>
              </div>
            `;
          });
          popupContent += '</div>';
        }
        popupContent += '</div>';
        layer.bindPopup(popupContent);
        if (isSelected) {
          try {
            layer.openPopup();
          } catch {
            /* ignore */
          }
        }
      }

      if (m.tooltip) layer.bindTooltip(String(m.tooltip));

      layer.on('click', () => {
        if (onSelectMarker && m.id != null) onSelectMarker(m.id);
      });

      if (m.id != null) {
        markerLayersRef.current[m.id] = layer;
      }
      layersRef.current.push(layer);
      validPts.push([lat, lng]);
    });

    /* Fit bounds sekali saat data awal dimuat agar seluruh pin terlihat */
    if (fit && !hasFittedRef.current && validPts.length > 1) {
      try {
        map.fitBounds(L.latLngBounds(validPts).pad(0.18));
        hasFittedRef.current = true;
      } catch {
        /* ignore */
      }
    }
  }, [markers, lines, circles, fit, selectedId, onSelectMarker]);

  return (
    <Box
      ref={containerRef}
      sx={{ height, width: '100%', borderRadius: 2.5, border: '1px solid', borderColor: 'divider', zIndex: 1 }}
    />
  );
}