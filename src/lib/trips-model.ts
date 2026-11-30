import { distanceKm } from '@/content/milano';

/**
 * Trip planner types and rules, safe to import in the browser (no database here).
 * A trip is a few days in or around Milano; its stops are real places, each with an address and
 * coordinates that came from the guide or from a map search, never typed in by hand.
 */

export type StopSource = 'guide' | 'event' | 'google' | 'osm';

export type Trip = {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  /** YYYY-MM-DD */
  startDate: string;
  endDate: string;
  notes: string;
  /** total she wants to spend, in euro (0 = none set) */
  budget: number;
  /** friend ids who can see this trip and suggest stops */
  sharedWith: string[];
};

export type Stop = {
  id: string;
  createdAt: string;
  updatedAt: string;
  tripId: string;
  /** YYYY-MM-DD */
  day: string;
  /** "14:30", optional */
  time?: string;
  /** how long she'll stay */
  minutes?: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: StopSource;
  /** the guide place or event this came from */
  placeId?: string;
  googlePlaceId?: string;
  url?: string;
  note: string;
  /** euro */
  cost: number;
  order: number;
};

/** A stop a friend suggested; Saani accepts it into a day or drops it. */
export type Suggestion = {
  id: string;
  createdAt: string;
  tripId: string;
  authorId: string;
  authorName: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: StopSource;
  placeId?: string;
  googlePlaceId?: string;
  url?: string;
  note: string;
};

/** Milano and the day trips around it (Como, Bergamo, the lakes). Anything outside is not on this planner. */
export const AREA = { south: 44.9, north: 46.2, west: 8.4, east: 10.2 };
export const inArea = (lat: number, lng: number) => lat > AREA.south && lat < AREA.north && lng > AREA.west && lng < AREA.east;

export const MAX_DAYS = 21;
export const dayList = (start: string, end: string) => {
  const out: string[] = [];
  for (let d = new Date(`${start}T12:00:00Z`); d <= new Date(`${end}T12:00:00Z`) && out.length < MAX_DAYS; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10));
  return out;
};
export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(`${s}T12:00:00Z`));
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** Stops of one day: timed ones by time, the rest keep her order after them. */
export const sortDay = (stops: Stop[]) =>
  [...stops].sort((a, b) => (a.time && b.time ? minutesOf(a.time) - minutesOf(b.time) : a.time ? -1 : b.time ? 1 : a.order - b.order));

export type Issue = { day: string; kind: 'overlap' | 'tight' | 'outside' | 'busy' | 'duplicate' | 'budget'; message: string };

const OVERLOADED = 6;
/** Rough city speeds: walking 4.8 km/h along streets (+30%), otherwise tram or metro about 18 km/h door to door. */
const travelMinutes = (km: number) => Math.round(km < 1.5 ? ((km * 1.3) / 4.8) * 60 : (km / 18) * 60 + 8);

export const stopsCost = (stops: Stop[]) => stops.reduce((n, s) => n + s.cost, 0);

/** Plain checks on a plan, no guessing: things that overlap, can't be reached in time, or fall off the trip. */
export function checkPlan(trip: Trip, stops: Stop[]): Issue[] {
  const issues: Issue[] = [];
  const days = new Set(dayList(trip.startDate, trip.endDate));
  const seen = new Set<string>();
  for (const day of [...new Set(stops.map((s) => s.day))].sort()) {
    const today = sortDay(stops.filter((s) => s.day === day));
    if (!days.has(day)) issues.push({ day, kind: 'outside', message: `${today.length} stop${today.length > 1 ? 's' : ''} fall outside the trip dates.` });
    if (today.length > OVERLOADED) issues.push({ day, kind: 'busy', message: `${today.length} stops in one day is a lot. Maybe move a few.` });
    const timed = today.filter((s) => s.time);
    for (let i = 1; i < timed.length; i++) {
      const a = timed[i - 1];
      const b = timed[i];
      const gap = minutesOf(b.time!) - (minutesOf(a.time!) + (a.minutes ?? 60));
      if (gap < 0) issues.push({ day, kind: 'overlap', message: `${a.name} and ${b.name} overlap.` });
      else {
        const need = travelMinutes(distanceKm(a, b));
        if (gap < need) issues.push({ day, kind: 'tight', message: `${a.name} to ${b.name} takes about ${need} min, but you leave ${gap}.` });
      }
    }
  }
  for (const s of stops) {
    const key = `${s.day}|${s.googlePlaceId ?? s.placeId ?? s.name.toLowerCase()}`;
    if (seen.has(key)) issues.push({ day: s.day, kind: 'duplicate', message: `${s.name} is on this day twice.` });
    seen.add(key);
  }
  const spent = stopsCost(stops);
  if (trip.budget > 0 && spent > trip.budget) issues.push({ day: trip.startDate, kind: 'budget', message: `Planned spending €${Math.round(spent)} is over the €${Math.round(trip.budget)} budget.` });
  return issues;
}
