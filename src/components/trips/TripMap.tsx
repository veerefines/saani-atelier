'use client';

import { useEffect, useRef } from 'react';
import type { Map as LMap, LayerGroup, Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Stop } from '@/lib/trips-model';
import type { Details } from '@/lib/place-details';
import { photoSrc } from './StopCard';
import type { MapLeg } from './TripBoard';

const MILANO: [number, number] = [45.4642, 9.19];
const FLY_ZOOM = 16;

type Props = { stops: Stop[]; legs: MapLeg[]; colour: string; details: Record<string, Details>; selected: string | null; onSelect: (id: string) => void };

/** Pin face: the place photo when we have one, its number otherwise. Built from DOM nodes so names stay text. */
function pinNode(n: number, colour: string, img: string): HTMLElement {
  const el = document.createElement('span');
  el.className = img ? 'tp-pin photo' : 'tp-pin';
  el.style.setProperty('--day', colour);
  if (img) {
    const i = document.createElement('img');
    i.src = img;
    i.alt = '';
    i.onerror = () => { i.remove(); el.className = 'tp-pin'; }; // photo gone: fall back to the numbered pin
    el.appendChild(i);
  }
  const b = document.createElement('b');
  b.textContent = String(n);
  el.appendChild(b);
  return el;
}

/** Name pill above a pin; a node, not a string, so Leaflet never parses the name as HTML. */
function labelNode(name: string): HTMLElement {
  const el = document.createElement('span');
  el.textContent = name;
  return el;
}

/** A name pill that would cover any pin or an earlier stop's pill hides; its numbered pin still marks the place. */
function declutter(markers: Map<string, Marker>) {
  const shown = [...markers.values()].flatMap((mk) => mk.getElement()?.getBoundingClientRect() ?? []);
  markers.forEach((mk) => {
    const el = mk.getTooltip()?.getElement();
    if (!el) return;
    el.classList.remove('tp-label-hidden');
    const r = el.getBoundingClientRect();
    const hit = shown.some((o) => r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top);
    el.classList.toggle('tp-label-hidden', hit);
    if (!hit) shown.push(r);
  });
}

function popupNode(s: Stop, d: Details | undefined, onOpen: () => void): HTMLElement {
  const box = document.createElement('div');
  box.className = 'tp-pop';
  const img = photoSrc(d);
  if (img) {
    const i = document.createElement('img');
    i.src = img;
    i.alt = '';
    i.onerror = () => i.remove();
    box.appendChild(i);
  }
  const name = document.createElement('b');
  name.textContent = s.name;
  box.appendChild(name);
  const line = [d?.rating ? `${d.rating.toFixed(1)} stars` : '', s.time ?? '', s.minutes ? `${s.minutes} min` : ''].filter(Boolean).join(' · ');
  if (line) {
    const small = document.createElement('small');
    small.textContent = line;
    box.appendChild(small);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'See details';
  btn.addEventListener('click', onOpen);
  box.appendChild(btn);
  return box;
}

/** The day's stops as photo pins with name pills, joined by real street paths (walk dotted, metro and taxi solid). */
export default function TripMap({ stops, legs, colour, details, selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const markers = useRef<Map<string, Marker>>(new Map());
  const ready = useRef<Promise<typeof import('leaflet')> | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  const fit = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    ready.current = import('leaflet').then((mod) => {
      const L = mod.default ?? mod;
      if (cancelled || !box.current || map.current) return L;
      const m = L.map(box.current, { scrollWheelZoom: false, zoomControl: false }).setView(MILANO, 12);
      L.control.zoom({ position: 'topright' }).addTo(m);
      // keyless minimal canvas (no POIs or terrain noise) with labels on their own layer above it
      const esri = (name: string) => `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/${name}/MapServer/tile/{z}/{y}/{x}`;
      const tiles = { maxNativeZoom: 16, maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin' as const };
      L.tileLayer(esri('World_Light_Gray_Base'), { ...tiles, attribution: '© Esri, HERE, Garmin, © OpenStreetMap' }).addTo(m);
      L.tileLayer(esri('World_Light_Gray_Reference'), { ...tiles, className: 'tp-map-labels' }).addTo(m);
      m.attributionControl.setPrefix(false);
      m.on('click', () => m.scrollWheelZoom.enable());
      m.on('mouseout', () => m.scrollWheelZoom.disable());
      m.on('moveend', () => declutter(markers.current));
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
      markers.current.clear();
      const byId = new Map(stops.map((s) => [s.id, s]));
      legs.forEach((l) => {
        const a = byId.get(l.from);
        const b = byId.get(l.to);
        if (!a || !b) return;
        const pts = l.path?.length ? l.path : [[a.lat, a.lng], [b.lat, b.lng]] as [number, number][];
        const walk = l.mode === 'walk';
        L.polyline(pts, { color: colour, weight: 14, opacity: 0.12, interactive: false }).addTo(g); // soft glow under the path
        if (!walk) L.polyline(pts, { color: '#fff', weight: 7, opacity: 0.95, interactive: false }).addTo(g);
        // walking reads as footsteps (round dots), a ride as one solid line
        L.polyline(pts, walk
          ? { color: colour, weight: 6, opacity: 0.95, dashArray: '0.1 11', lineCap: 'round', className: 'tp-route' }
          : { color: colour, weight: 3.5, opacity: 0.9 }).addTo(g);
      });
      stops.forEach((s, i) => {
        const img = photoSrc(details[s.id]);
        const size = img ? 44 : 30;
        const icon = L.divIcon({ className: 'tp-pin-wrap', html: pinNode(i + 1, colour, img), iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
        const mk = L.marker([s.lat, s.lng], { icon, title: s.name, riseOnHover: true })
          .bindPopup(popupNode(s, details[s.id], () => select.current(s.id)), { closeButton: false, offset: [0, -size / 2], className: 'tp-popup' })
          .bindTooltip(labelNode(s.name), { permanent: true, direction: 'top', offset: [0, -size / 2 - 2], className: 'tp-pin-label' })
          .on('click', () => select.current(s.id))
          .addTo(g);
        markers.current.set(s.id, mk);
      });
      const pts = stops.map((s) => [s.lat, s.lng] as [number, number]);
      fit.current = () => {
        m.invalidateSize();
        if (pts.length === 1) m.setView(pts[0], 15);
        else if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 16 });
        else m.setView(MILANO, 12);
      };
      fit.current();
      declutter(markers.current); // fit may not move the view, so moveend alone can miss new pills
    });
  }, [stops, legs, colour, details]);

  // The box changes size after first paint (fonts, the column layout, rotating an iPad): re-frame the day's stops.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let w = 0;
    let h = 0;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (Math.abs(width - w) < 8 && Math.abs(height - h) < 8) return;
      w = width;
      h = height;
      fit.current();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!selected) return;
    ready.current?.then(() => {
      const mk = markers.current.get(selected);
      if (!mk || !map.current) return;
      map.current.flyTo(mk.getLatLng(), Math.max(map.current.getZoom(), FLY_ZOOM), { duration: 0.6 });
      mk.openPopup();
    });
  }, [selected]);

  return <div ref={box} className="tp-map" role="region" aria-label="Map of the day’s stops" />;
}
