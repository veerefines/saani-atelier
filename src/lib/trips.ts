import * as db from './db';
import { places } from '@/content/milano';
import { happeningById } from '@/content/happenings';
import type { Session } from './session';
import { inArea, isCategory, isDay, isTime, MAX_DAYS, sortDay, type Stop, type StopSource, type Suggestion, type Trip } from './trips-model';
import type { Hit } from './place-search';
import { verifyHit } from './place-search';

export * from './trips-model';

/**
 * The trip planner's storage: trips, their stops, and stops friends suggested. Everything is a doc-store
 * collection. A stop's place always comes from the guide, an event, or a signed map-search hit; the
 * browser never supplies coordinates.
 */

const T = 'trips';
const S = 'tripStops';
const G = 'tripSuggestions';
const now = () => new Date().toISOString();
const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const money = (v: unknown) => {
  const n = Math.round(Number(v ?? 0) * 100) / 100;
  return Number.isFinite(n) && n >= 0 && n <= 100_000 ? n : null;
};
const DAY_MS = 86_400_000;

/* ---------- trips ---------- */

export const listTrips = async () => (await db.list<Trip>(T)).sort((a, b) => a.startDate.localeCompare(b.startDate));
export const getTrip = (id: string) => db.get<Trip>(T, id);
/** Saanika sees every trip; a friend only the ones shared with them. */
export const canSee = (trip: Trip, s: Session) => s.role === 'saanika' || trip.sharedWith.includes(s.id);
export const listTripsFor = async (s: Session) => (await listTrips()).filter((t) => canSee(t, s));

/** Checks a trip from the browser; returns an error message, or the clean fields. */
export function cleanTrip(raw: Record<string, unknown>, partial = false): string | Partial<Pick<Trip, 'title' | 'startDate' | 'endDate' | 'notes' | 'budget'>> {
  const out: Partial<Pick<Trip, 'title' | 'startDate' | 'endDate' | 'notes' | 'budget'>> = {};
  if (!partial || 'title' in raw) {
    const title = text(raw.title, 80);
    if (!title) return 'Give the trip a name.';
    out.title = title;
  }
  if (!partial || 'startDate' in raw || 'endDate' in raw) {
    if (!isDay(raw.startDate) || !isDay(raw.endDate)) return 'Pick the first and last day.';
    const days = (Date.parse(`${raw.endDate}T12:00:00Z`) - Date.parse(`${raw.startDate}T12:00:00Z`)) / DAY_MS + 1;
    if (days < 1) return 'The trip can’t end before it starts.';
    if (days > MAX_DAYS) return `A trip can be at most ${MAX_DAYS} days.`;
    out.startDate = raw.startDate;
    out.endDate = raw.endDate;
  }
  if (!partial || 'notes' in raw) out.notes = text(raw.notes, 2000);
  if (!partial || 'budget' in raw) {
    const b = money(raw.budget);
    if (b === null) return 'The budget isn’t a valid amount.';
    out.budget = b;
  }
  return out;
}

export async function createTrip(f: Pick<Trip, 'title' | 'startDate' | 'endDate' | 'notes' | 'budget'>) {
  const at = now();
  return db.put<Trip>(T, { id: db.newId('tr_'), createdAt: at, updatedAt: at, ...f, sharedWith: [] });
}
export const updateTrip = (id: string, patch: Partial<Trip>) => db.update<Trip>(T, id, (t) => ({ ...t, ...patch, id: t.id, updatedAt: now() }));

export async function deleteTrip(id: string) {
  if (!(await getTrip(id))) return false;
  for (const s of await listStops(id)) await db.remove(S, s.id);
  for (const g of await listSuggestions(id)) await db.remove(G, g.id);
  for (const p of (await db.list<{ id: string; createdAt: string; tripId: string }>('tripProposals')).filter((x) => x.tripId === id)) await db.remove('tripProposals', p.id);
  await db.remove(T, id);
  return true;
}

/** Share with these friends (ids that exist and aren't Saanika). */
export async function shareTrip(id: string, friendIds: string[], validIds: Set<string>) {
  return updateTrip(id, { sharedWith: [...new Set(friendIds)].filter((f) => validIds.has(f)) });
}

/** A removed friend loses access and their suggestions. */
export async function forgetFriendInTrips(friendId: string) {
  for (const t of await listTrips()) if (t.sharedWith.includes(friendId)) await db.update<Trip>(T, t.id, (x) => ({ ...x, sharedWith: x.sharedWith.filter((f) => f !== friendId) }));
  for (const g of await db.list<Suggestion>(G)) if (g.authorId === friendId) await db.remove(G, g.id);
}

/* ---------- stops ---------- */

export const listStops = async (tripId: string) => (await db.list<Stop>(S)).filter((s) => s.tripId === tripId).sort((a, b) => a.day.localeCompare(b.day) || a.order - b.order);
export const getStop = (id: string) => db.get<Stop>(S, id);
export const listAllStops = () => db.list<Stop>(S);

export type Place = Pick<Stop, 'name' | 'address' | 'lat' | 'lng' | 'source' | 'placeId' | 'googlePlaceId' | 'url'>;

/** A guide place as a stop's place, with the guide's own coordinates. */
export function guidePlace(id: unknown): Place | null {
  const p = places.find((x) => x.id === id);
  return p ? { name: p.name, address: p.area, lat: p.lat, lng: p.lng, source: 'guide', placeId: p.id } : null;
}

/** The real place a request points at: a guide place or event id, or a signed search hit. Never raw coordinates. */
export async function resolvePlace(s: Session, raw: Record<string, unknown>): Promise<string | Place> {
  if (raw.placeId) {
    return guidePlace(raw.placeId) ?? 'That place isn’t in the guide.';
  }
  if (raw.eventId) {
    const h = happeningById(String(raw.eventId));
    const d = h?.details;
    if (!h || !d || typeof d.lat !== 'number' || typeof d.lng !== 'number') return 'That event has no place to go to.';
    return { name: h.title, address: d.address ?? h.where, lat: d.lat, lng: d.lng, source: 'event', placeId: h.id };
  }
  if (raw.token) {
    const hit: Hit | null = await verifyHit(raw.token, s.id);
    if (!hit) return 'That search result expired. Search again.';
    return { name: hit.name, address: hit.address, lat: hit.lat, lng: hit.lng, source: hit.source, googlePlaceId: hit.googlePlaceId, url: hit.url };
  }
  return 'Choose a place from the guide or from a search.';
}

type SlotField = 'day' | 'time' | 'minutes' | 'note' | 'cost' | 'category' | 'outdoor' | 'tip';
/** The day, time, length, note, cost and kind of a stop, checked. */
export function cleanSlot(raw: Record<string, unknown>, trip: Trip, partial = false): string | Partial<Pick<Stop, SlotField>> {
  const out: Partial<Pick<Stop, SlotField>> = {};
  if (!partial || 'day' in raw) {
    if (!isDay(raw.day) || raw.day < trip.startDate || raw.day > trip.endDate) return 'Pick a day inside the trip.';
    out.day = raw.day;
  }
  if ('time' in raw) {
    if (raw.time === '' || raw.time == null) out.time = undefined;
    else if (isTime(raw.time)) out.time = raw.time;
    else return 'The time should look like 14:30.';
  }
  if ('minutes' in raw) {
    const m = Math.round(Number(raw.minutes));
    if (raw.minutes === '' || raw.minutes == null) out.minutes = undefined;
    else if (Number.isFinite(m) && m >= 5 && m <= 720) out.minutes = m;
    else return 'How long: between 5 minutes and 12 hours.';
  }
  if (!partial || 'note' in raw) out.note = text(raw.note, 500);
  if ('category' in raw) {
    if (raw.category === '' || raw.category == null) out.category = undefined;
    else if (isCategory(raw.category)) out.category = raw.category;
    else return 'That isn’t a kind of stop.';
  }
  if ('outdoor' in raw) out.outdoor = raw.outdoor === true ? true : undefined;
  if ('tip' in raw) out.tip = text(raw.tip, 200) || undefined;
  if (!partial || 'cost' in raw) {
    const c = money(raw.cost);
    if (c === null) return 'The cost isn’t a valid amount.';
    out.cost = c;
  }
  return out;
}

export async function addStop(tripId: string, place: Place, slot: Pick<Stop, 'day' | 'note' | 'cost'> & Partial<Pick<Stop, 'time' | 'minutes'>>) {
  if (!inArea(place.lat, place.lng)) return null;
  const same = (await listStops(tripId)).filter((s) => s.day === slot.day);
  const at = now();
  return db.put<Stop>(S, { id: db.newId('ts_'), createdAt: at, updatedAt: at, tripId, ...place, ...slot, order: same.reduce((m, s) => Math.max(m, s.order), -1) + 1 });
}

export async function updateStop(id: string, patch: Partial<Pick<Stop, SlotField>>) {
  const stop = await db.update<Stop>(S, id, (s) => ({ ...s, ...patch, updatedAt: now() }));
  if (stop) await touch(stop.tripId);
  return stop;
}
export async function deleteStop(id: string) {
  const stop = await getStop(id);
  if (!stop) return false;
  await db.remove(S, id);
  await touch(stop.tripId);
  return true;
}

/** New order for one day: ids in the order she arranged them. */
/**
 * Save the order she dragged one day into. The day's times stay where they were on the list, so a
 * stop dragged to the top takes the first time slot and the others move down a slot.
 */
export async function reorderDay(tripId: string, day: string, ids: string[]) {
  const mine = sortDay((await listStops(tripId)).filter((s) => s.day === day));
  const known = new Set(mine.map((s) => s.id));
  if (new Set(ids).size !== ids.length || ids.length !== known.size || ids.some((id) => !known.has(id))) return false;
  const slots = mine.map((s) => s.time);
  for (const [order, id] of ids.entries()) {
    const time = slots[order];
    await db.update<Stop>(S, id, (s) => (s.order === order && s.time === time ? s : { ...s, order, time, updatedAt: now() }));
  }
  await touch(tripId);
  return true;
}
const touch = (tripId: string) => updateTrip(tripId, {});

/* ---------- friends' suggestions ---------- */

export const listSuggestions = async (tripId: string) => (await db.list<Suggestion>(G)).filter((g) => g.tripId === tripId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
export const getSuggestion = (id: string) => db.get<Suggestion>(G, id);

export async function addSuggestion(tripId: string, s: Session, place: Place, note: unknown) {
  return db.put<Suggestion>(G, { id: db.newId('tg_'), createdAt: now(), tripId, authorId: s.id, authorName: s.name, ...place, note: text(note, 300) });
}
export const removeSuggestion = (id: string) => db.remove(G, id);

/** Saanika accepts a suggestion: it becomes a stop on the day she picks. */
export async function acceptSuggestion(g: Suggestion, trip: Trip, slot: Pick<Stop, 'day' | 'note' | 'cost'> & Partial<Pick<Stop, 'time' | 'minutes'>>) {
  const { name, address, lat, lng, source, placeId, googlePlaceId, url } = g;
  const stop = await addStop(trip.id, { name, address, lat, lng, source: source as StopSource, placeId, googlePlaceId, url }, slot);
  if (stop) await removeSuggestion(g.id);
  return stop;
}
