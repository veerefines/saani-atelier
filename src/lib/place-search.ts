import { SignJWT, jwtVerify } from 'jose';
import * as db from './db';
import { secret } from './session';
import { AREA, inArea, type StopSource } from './trips-model';

/**
 * Finding real places for the trip planner. Google Places is asked first (when a key is set),
 * then OpenStreetMap. Every hit has a name, an address and coordinates inside Milano's area.
 * A hit can only become a stop through a signed token the server issued here, so the browser can
 * never hand us a place (or coordinates) it made up.
 */

export type Hit = { name: string; address: string; lat: number; lng: number; source: Extract<StopSource, 'google' | 'osm'>; googlePlaceId?: string; url?: string; rating?: number };

export const GOOGLE = () => process.env.GOOGLE_PLACES_BASE_URL || 'https://places.googleapis.com';
const OSM = () => process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org';
const TIMEOUT_MS = 6000;
const CACHE_MS = 7 * 24 * 60 * 60 * 1000;
const CACHE_MAX = 200;
const GOOGLE_DAILY_CAP = 150;
const TOKEN_MINUTES = 30;
const MILANO = { lat: 45.4642, lng: 9.19 };

const cache = new Map<string, { at: number; hits: Hit[] }>();

/** How far round the trip's centre a search looks: a city and its edges, not the whole region. */
const NEAR_KM = 12;
const NEAR_DEG = 0.12;
type Near = { lat: number; lng: number };

async function googleSearch(q: string, key: string, near: Near): Promise<Hit[]> {
  const res = await fetch(`${GOOGLE()}/v1/places:searchText`, {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.googleMapsUri',
    },
    body: JSON.stringify({ textQuery: q, maxResultCount: 6, locationBias: { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: NEAR_KM * 1000 } } }),
  });
  if (!res.ok) throw new Error(`Places API ${res.status}`);
  const data = (await res.json()) as { places?: { id?: string; displayName?: { text?: string }; formattedAddress?: string; location?: { latitude?: number; longitude?: number }; rating?: number; googleMapsUri?: string }[] };
  return (data.places ?? []).flatMap((p): Hit[] => {
    const lat = p.location?.latitude;
    const lng = p.location?.longitude;
    const name = p.displayName?.text;
    if (!p.id || !name || typeof lat !== 'number' || typeof lng !== 'number' || !inArea(lat, lng)) return [];
    return [{ name, address: p.formattedAddress ?? '', lat, lng, source: 'google', googlePlaceId: p.id, url: p.googleMapsUri, rating: p.rating }];
  });
}

async function osmSearch(q: string, near?: Near): Promise<Hit[]> {
  const box = near ? { west: near.lng - NEAR_DEG, north: near.lat + NEAR_DEG, east: near.lng + NEAR_DEG, south: near.lat - NEAR_DEG } : AREA;
  const url = `${OSM()}/search?${new URLSearchParams({ q, format: 'jsonv2', limit: '6', bounded: '1', viewbox: `${box.west},${box.north},${box.east},${box.south}` })}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': 'SaaniAtelier/1.0 (private trip planner)' } });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  const rows = (await res.json()) as { name?: string; display_name?: string; lat?: string; lon?: string; osm_type?: string; osm_id?: number }[];
  return rows.flatMap((r): Hit[] => {
    const lat = Number(r.lat);
    const lng = Number(r.lon);
    const name = r.name || r.display_name?.split(',')[0];
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || !inArea(lat, lng)) return [];
    const osm = r.osm_type && r.osm_id ? `https://www.openstreetmap.org/${r.osm_type}/${r.osm_id}` : undefined;
    return [{ name, address: r.display_name ?? '', lat, lng, source: 'osm', url: osm }];
  });
}

/** Counts a Google lookup against today's allowance; false when it's used up. */
export async function reserveGoogle(): Promise<boolean> {
  const id = `places-quota-${new Date().toISOString().slice(0, 10)}`;
  let ok = false;
  const cur = await db.get<{ id: string; createdAt: string; used: number }>('state', id);
  if (!cur) await db.put('state', { id, createdAt: new Date().toISOString(), used: 1 }).then(() => (ok = true));
  else if (cur.used < GOOGLE_DAILY_CAP) await db.update<{ id: string; createdAt: string; used: number }>('state', id, (d) => ({ ...d, used: d.used + 1 })).then(() => (ok = true));
  return ok;
}
export const refundGoogle = () => db.update<{ id: string; createdAt: string; used: number }>('state', `places-quota-${new Date().toISOString().slice(0, 10)}`, (d) => ({ ...d, used: Math.max(0, d.used - 1) })).catch(() => {});

/** Real places for a query, near a point when given (the trip's city), else round Milano. */
export async function searchPlaces(raw: string, near?: Near): Promise<Hit[]> {
  const q = raw.trim().replace(/\s+/g, ' ').slice(0, 100);
  if (q.length < 2) return [];
  const key = `${q.toLowerCase()}@${near ? `${near.lat.toFixed(2)},${near.lng.toFixed(2)}` : ''}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.hits;

  let hits: Hit[] = [];
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (apiKey && (await reserveGoogle())) {
    try {
      hits = await googleSearch(q, apiKey, near ?? MILANO);
    } catch (e) {
      console.error('Google place search failed:', (e as Error).message);
    }
    if (!hits.length) await refundGoogle();
  }
  if (!hits.length) {
    try {
      hits = await osmSearch(q, near);
    } catch (e) {
      console.error('OpenStreetMap place search failed:', (e as Error).message);
      return [];
    }
  }
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), hits });
  return hits;
}

const towns = new Map<string, Promise<Near | null>>();

/** Where a town is (Bergamo, Como…), from OpenStreetMap; null when unknown or outside the trip area. */
export function geocodeTown(raw: string): Promise<Near | null> {
  const q = raw.trim().replace(/\s+/g, ' ').slice(0, 60);
  const k = q.toLowerCase();
  if (q.length < 2) return Promise.resolve(null);
  const hit = towns.get(k);
  if (hit) return hit;
  const p = (async () => {
    try {
      const url = `${OSM()}/search?${new URLSearchParams({ q, format: 'jsonv2', limit: '1', countrycodes: 'it' })}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': 'SaaniAtelier/1.0 (private trip planner)' } });
      if (!res.ok) return null;
      const r = ((await res.json()) as { lat?: string; lon?: string }[])[0];
      const lat = Number(r?.lat);
      const lng = Number(r?.lon);
      return Number.isFinite(lat) && Number.isFinite(lng) && inArea(lat, lng) ? { lat, lng } : null;
    } catch {
      return null;
    }
  })().then((n) => {
    if (!n) towns.delete(k); // look again next time
    return n;
  });
  if (towns.size >= CACHE_MAX) towns.delete(towns.keys().next().value as string);
  towns.set(k, p);
  return p;
}

/** A short-lived proof that the server found this place for this person. */
export const signHit = (hit: Hit, userId: string) =>
  new SignJWT({ hit }).setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setExpirationTime(`${TOKEN_MINUTES}m`).sign(secret());

export async function verifyHit(token: unknown, userId: string): Promise<Hit | null> {
  try {
    const { payload } = await jwtVerify(String(token ?? ''), secret());
    const hit = payload.hit as Hit | undefined;
    if (payload.sub !== userId || !hit || !inArea(hit.lat, hit.lng)) return null;
    return hit;
  } catch {
    return null;
  }
}
