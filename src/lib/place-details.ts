import { createHash } from 'node:crypto';
import * as db from './db';
import { distanceKm } from '@/content/milano';
import { GOOGLE, reserveGoogle, refundGoogle } from './place-search';

/**
 * What makes a place worth the visit: rating, reviews, photos, hours, a line about it.
 * Google Places (New) first when a key is set, then Wikipedia for a photo and a summary.
 * Everything is cached for a week in the `placeDetails` collection so a trip only pays once.
 * Google photo names stay on the server: the browser gets photos through /api/trips/photo.
 */

export type Review = { author: string; rating: number; text: string; when: string; authorUrl?: string };
export type PhotoCredit = { credit: string; creditUrl?: string };
export type Details = {
  key: string;
  rating?: number;
  count?: number;
  /** 0 (free) to 4 (very expensive) */
  price?: number;
  hours?: string[];
  summary?: string;
  website?: string;
  mapsUrl?: string;
  types?: string[];
  reviews: Review[];
  photos: PhotoCredit[];
  source: 'google' | 'wikimedia' | 'none';
};
type Stored = {
  id: string;
  createdAt: string;
  fetchedAt: string;
  details: Details;
  /** Google photo resource names, or Wikimedia image URLs */
  refs: string[];
  /** short-lived Google photo URLs by index */
  media?: Record<string, { uri: string; at: number }>;
};
export type PlaceRef = { name: string; lat: number; lng: number; googlePlaceId?: string };

const C = 'placeDetails';
const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MEDIA_TTL_MS = 12 * 60 * 60 * 1000;
const TIMEOUT_MS = 6000;
const MATCH_KM = 0.25;
const MAX_REVIEWS = 5;
const MAX_PHOTOS = 6;
const UA = 'SaaniAtelier/1.0 (private trip planner)';
const WIKI = () => process.env.WIKI_BASE_URL || 'https://en.wikipedia.org';
const GOOGLE_ID = /^[A-Za-z0-9_-]{1,200}$/;
const WIKI_IMAGE = /^https:\/\/upload\.wikimedia\.org\//;
const PRICE: Record<string, number> = { PRICE_LEVEL_FREE: 0, PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4 };
const empty = (key: string): Details => ({ key, reviews: [], photos: [], source: 'none' });

/** One stable key per real place: its Google id, or a hash of its name and spot. */
export function placeKey(p: PlaceRef): string {
  if (p.googlePlaceId && GOOGLE_ID.test(p.googlePlaceId)) return `gp_${p.googlePlaceId}`;
  return `nm_${createHash('sha1').update(`${p.name.toLowerCase()}|${p.lat.toFixed(4)}|${p.lng.toFixed(4)}`).digest('hex').slice(0, 20)}`;
}
export const isPlaceKey = (k: unknown): k is string => typeof k === 'string' && /^(gp_[A-Za-z0-9_-]{1,200}|nm_[0-9a-f]{20})$/.test(k);

/* ---------- name matching (from Hive's photo picker) ---------- */

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['de', 'da', 'do', 'the', 'of', 'la', 'le', 'il', 'lo', 'el', 'and', 'e', 'di', 'del', 'della', 'dei', 'degli', 'restaurant', 'ristorante', 'cafe', 'bar', 'milano', 'milan']);
const tokens = (s: string) => norm(s).split(' ').filter((t) => t.length > 1 && !STOP.has(t));
/** Share of the place name's words found in the other title. */
export function nameMatch(place: string, title: string): number {
  const a = tokens(place);
  if (!a.length) return 0;
  const b = new Set(tokens(title));
  return a.filter((t) => b.has(t)).length / a.length;
}

/* ---------- Google ---------- */

const googleHeaders = (key: string, mask: string) => ({ 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': mask });
const httpsOnly = (u?: string) => (u && /^https:\/\//.test(u) ? u : undefined);

/** A Google call counted against today's allowance, refunded when it finds nothing or fails. */
async function counted<T>(call: () => Promise<T | null>): Promise<T | null> {
  if (!(await reserveGoogle())) return null;
  try {
    const out = await call();
    if (out === null) await refundGoogle();
    return out;
  } catch (e) {
    console.error('Google place details failed:', (e as Error).message);
    await refundGoogle();
    return null;
  }
}

/** Finds the Google id of a place we only know by name and spot; only a match within 250 m counts. */
const findGoogleId = (p: PlaceRef, key: string) =>
  counted(async () => {
    const res = await fetch(`${GOOGLE()}/v1/places:searchText`, {
      method: 'POST',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: googleHeaders(key, 'places.id,places.location'),
      body: JSON.stringify({ textQuery: p.name, maxResultCount: 1, locationBias: { circle: { center: { latitude: p.lat, longitude: p.lng }, radius: 300 } } }),
    });
    if (!res.ok) throw new Error(`Places API ${res.status}`);
    const hit = ((await res.json()) as { places?: { id?: string; location?: { latitude?: number; longitude?: number } }[] }).places?.[0];
    const lat = hit?.location?.latitude;
    const lng = hit?.location?.longitude;
    if (!hit?.id || !GOOGLE_ID.test(hit.id) || typeof lat !== 'number' || typeof lng !== 'number') return null;
    return distanceKm(p, { lat, lng }) <= MATCH_KM ? hit.id : null;
  });

type GPlace = {
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  editorialSummary?: { text?: string };
  websiteUri?: string;
  googleMapsUri?: string;
  types?: string[];
  reviews?: { rating?: number; text?: { text?: string }; originalText?: { text?: string }; relativePublishTimeDescription?: string; authorAttribution?: { displayName?: string; uri?: string } }[];
  photos?: { name?: string; authorAttributions?: { displayName?: string; uri?: string }[] }[];
};
const PHOTO_NAME = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

function toDetails(key: string, g: GPlace): { details: Details; refs: string[] } {
  const photos = (g.photos ?? []).filter((ph) => ph.name && PHOTO_NAME.test(ph.name)).slice(0, MAX_PHOTOS);
  const reviews = (g.reviews ?? []).slice(0, MAX_REVIEWS).flatMap((r): Review[] => {
    const text = (r.text?.text ?? r.originalText?.text ?? '').trim();
    if (!text) return [];
    return [{ author: r.authorAttribution?.displayName?.slice(0, 80) || 'A Google user', rating: Number(r.rating) || 0, text: text.slice(0, 700), when: r.relativePublishTimeDescription ?? '', authorUrl: httpsOnly(r.authorAttribution?.uri) }];
  });
  const details: Details = {
    key,
    rating: typeof g.rating === 'number' ? g.rating : undefined,
    count: typeof g.userRatingCount === 'number' ? g.userRatingCount : undefined,
    price: g.priceLevel ? PRICE[g.priceLevel] : undefined,
    hours: g.regularOpeningHours?.weekdayDescriptions?.slice(0, 7),
    summary: g.editorialSummary?.text?.slice(0, 400),
    website: httpsOnly(g.websiteUri),
    mapsUrl: httpsOnly(g.googleMapsUri),
    types: g.types?.slice(0, 8),
    reviews,
    photos: photos.map((ph) => ({ credit: ph.authorAttributions?.[0]?.displayName?.slice(0, 80) || 'Google Maps', creditUrl: httpsOnly(ph.authorAttributions?.[0]?.uri) })),
    source: 'google',
  };
  return { details, refs: photos.map((ph) => ph.name!) };
}

const googleDetails = (id: string, key: string, out: string) =>
  counted(async () => {
    const mask = 'id,rating,userRatingCount,priceLevel,regularOpeningHours.weekdayDescriptions,reviews,photos,editorialSummary,websiteUri,googleMapsUri,types';
    const res = await fetch(`${GOOGLE()}/v1/places/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: googleHeaders(key, mask) });
    if (!res.ok) throw new Error(`Places API ${res.status}`);
    return toDetails(out, (await res.json()) as GPlace);
  });

/** A fresh, short-lived image URL for one Google photo. */
const googleMedia = (name: string, key: string) =>
  counted(async () => {
    const res = await fetch(`${GOOGLE()}/v1/${name}/media?maxWidthPx=900&skipHttpRedirect=true`, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'X-Goog-Api-Key': key } });
    if (!res.ok) throw new Error(`Places photo ${res.status}`);
    return httpsOnly(((await res.json()) as { photoUri?: string }).photoUri) ?? null;
  });

/* ---------- Wikipedia ---------- */

type Wiki = { title: string; summary?: string; image?: string };

async function wikiJson<T>(params: Record<string, string>): Promise<T | null> {
  const res = await fetch(`${WIKI()}/w/api.php?${new URLSearchParams({ ...params, format: 'json' })}`, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': UA } });
  return res.ok ? ((await res.json()) as T) : null;
}

/** The Wikipedia article that really is this place (close by and named the same), with its photo. */
async function wikiDetails(p: PlaceRef): Promise<Wiki | null> {
  try {
    const geo = await wikiJson<{ query?: { geosearch?: { pageid: number; title: string; lat: number; lon: number }[] } }>({ action: 'query', list: 'geosearch', gscoord: `${p.lat}|${p.lng}`, gsradius: '2000', gslimit: '25' });
    let best: { id: number; title: string; score: number } | null = null;
    for (const r of geo?.query?.geosearch ?? []) {
      const m = nameMatch(p.name, r.title);
      const km = distanceKm(p, { lat: r.lat, lng: r.lon });
      const score = (m >= 0.8 && km < 1.5) || (m >= 0.6 && km < 0.4) ? m + (1 - km) : 0;
      if (score && (!best || score > best.score)) best = { id: r.pageid, title: r.title, score };
    }
    if (!best) return null;
    const info = await wikiJson<{ query?: { pages?: Record<string, { extract?: string; thumbnail?: { source?: string } }> } }>({ action: 'query', prop: 'pageimages|extracts', piprop: 'thumbnail', pithumbsize: '900', exintro: '1', explaintext: '1', exsentences: '3', pageids: String(best.id) });
    const page = info?.query?.pages?.[String(best.id)];
    const image = page?.thumbnail?.source;
    const isPhoto = !!image && WIKI_IMAGE.test(image) && !/\.(svg|pdf|tif|tiff)/i.test(image);
    return { title: best.title, summary: page?.extract?.trim().slice(0, 400) || undefined, image: isPhoto ? image : undefined };
  } catch (e) {
    console.error('Wikipedia lookup failed:', (e as Error).message);
    return null;
  }
}

/* ---------- the cache ---------- */

const inflight = new Map<string, Promise<Stored>>();

async function fetchFresh(p: PlaceRef, key: string): Promise<Stored> {
  let details = empty(key);
  let refs: string[] = [];
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (apiKey) {
    const id = p.googlePlaceId && GOOGLE_ID.test(p.googlePlaceId) ? p.googlePlaceId : await findGoogleId(p, apiKey);
    const g = id ? await googleDetails(id, apiKey, key) : null;
    if (g) ({ details, refs } = g);
  }
  if (!refs.length || !details.summary) {
    const w = await wikiDetails(p);
    if (w) {
      const wikiPhoto = !refs.length && w.image ? w.image : null;
      details = {
        ...details,
        summary: details.summary ?? w.summary,
        photos: wikiPhoto ? [{ credit: 'Wikipedia', creditUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(w.title.replace(/ /g, '_'))}` }] : details.photos,
        source: details.source === 'none' ? 'wikimedia' : details.source,
      };
      if (wikiPhoto) refs = [wikiPhoto];
    }
  }
  const at = new Date().toISOString();
  return db.put<Stored>(C, { id: key, createdAt: at, fetchedAt: at, details, refs });
}

/** Details for a real place, from the week-long cache or fetched once. */
export async function getDetails(p: PlaceRef): Promise<Details> {
  const key = placeKey(p);
  const cur = await db.get<Stored>(C, key);
  if (cur && Date.now() - Date.parse(cur.fetchedAt) < TTL_MS) return cur.details;
  let job = inflight.get(key);
  if (!job) {
    job = fetchFresh(p, key).finally(() => inflight.delete(key));
    inflight.set(key, job);
  }
  try {
    return (await job).details;
  } catch (e) {
    console.error('Place details failed:', (e as Error).message);
    return cur?.details ?? empty(key);
  }
}

/** Where the browser should load photo `i` of a cached place from, or null. */
export async function photoUrl(key: string, i: number): Promise<string | null> {
  const cur = await db.get<Stored>(C, key);
  const ref = cur?.refs[i];
  if (!cur || !ref) return null;
  if (WIKI_IMAGE.test(ref)) return ref;
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) return null;
  const hit = cur.media?.[String(i)];
  if (hit && Date.now() - hit.at < MEDIA_TTL_MS) return hit.uri;
  const uri = await googleMedia(ref, apiKey);
  if (uri) await db.update<Stored>(C, key, (d) => ({ ...d, media: { ...d.media, [String(i)]: { uri, at: Date.now() } } })).catch(() => {});
  return uri;
}
