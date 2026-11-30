'use client';

import { useEffect, useRef } from 'react';
import type { Map as LMap, LayerGroup } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Stop } from '@/lib/trips-model';

const MILANO: [number, number] = [45.4642, 9.19];

/** The day's stops as numbered pins joined in order (straight lines, so distances are estimates). */
export default function TripMap({ stops }: { stops: Stop[] }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const ready = useRef<Promise<typeof import('leaflet')> | null>(null);

  useEffect(() => {
    let cancelled = false;
    ready.current = import('leaflet').then((mod) => {
      const L = mod.default ?? mod;
      if (cancelled || !box.current || map.current) return L;
      const m = L.map(box.current, { scrollWheelZoom: false }).setView(MILANO, 12);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
        referrerPolicy: 'strict-origin-when-cross-origin',
      }).addTo(m);
      m.on('click', () => m.scrollWheelZoom.enable());
      m.on('mouseout', () => m.scrollWheelZoom.disable());
      layer.current = L.layerGroup().addTo(m);
      map.current = m;
      return L;
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    ready.current?.then((L) => {
      const m = map.current;
      const g = layer.current;
      if (!m || !g) return;
      g.clearLayers();
      const pts = stops.map((s) => [s.lat, s.lng] as [number, number]);
      stops.forEach((s, i) => {
        const icon = L.divIcon({ className: 'tp-pin-wrap', html: `<span class="tp-pin">${i + 1}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] });
        // place names come from map search results, so show them as text, never as HTML
        const tip = document.createElement('span');
        tip.textContent = s.name;
        L.marker([s.lat, s.lng], { icon, title: s.name }).bindTooltip(tip).addTo(g);
      });
      if (pts.length > 1) L.polyline(pts, { color: '#b2305f', weight: 3, opacity: 0.6, dashArray: '6 8' }).addTo(g);
      if (pts.length === 1) m.setView(pts[0], 15);
      else if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 16 });
      else m.setView(MILANO, 12);
    });
  }, [stops]);

  return <div ref={box} className="tp-map" role="img" aria-label="Map of the day’s stops" />;
}
