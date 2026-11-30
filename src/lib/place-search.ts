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

async function googleSearch(q: string, key: string): Promise<Hit[]> {
  const res = await fetch(`${GOOGLE()}/v1/places:searchText`, {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.googleMapsUri',
    },
    body: JSON.stringify({ textQuery: q, maxResultCount: 6, locationBias: { circle: { center: { latitude: MILANO.lat, longitude: MILANO.lng }, radius: 30000 } } }),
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

async function osmSearch(q: string): Promise<Hit[]> {
  const url = `${OSM()}/search?${new URLSearchParams({ q, format: 'jsonv2', limit: '6', bounded: '1', viewbox: `${AREA.west},${AREA.north},${AREA.east},${AREA.south}` })}`;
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

export async function searchPlaces(raw: string): Promise<Hit[]> {
  const q = raw.trim().replace(/\s+/g, ' ').slice(0, 100);
  if (q.length < 2) return [];
  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.hits;

  let hits: Hit[] = [];
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (apiKey && (await reserveGoogle())) {
    try {
      hits = await googleSearch(q, apiKey);
    } catch (e) {
      console.error('Google place search failed:', (e as Error).message);
    }
    if (!hits.length) await refundGoogle();
  }
  if (!hits.length) {
    try {
      hits = await osmSearch(q);
    } catch (e) {
      console.error('OpenStreetMap place search failed:', (e as Error).message);
      return [];
    }
  }
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), hits });
  return hits;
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
