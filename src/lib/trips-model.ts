import { chooseLeg, haversineKm } from './trip-legs';

/**
 * Trip planner types and rules, safe to import in the browser (no database here).
 * A trip is a few days in or around Milano; its stops are real places, each with an address and
 * coordinates that came from the guide or from a map search, never typed in by hand.
 */

export type StopSource = 'guide' | 'event' | 'google' | 'osm';
export const CATEGORIES = ['food', 'coffee', 'sight', 'museum', 'park', 'shop', 'night', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];
export const isCategory = (c: unknown): c is Category => typeof c === 'string' && (CATEGORIES as readonly string[]).includes(c);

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
  /** what kind of stop; meals are checked from this */
  category?: Category;
  /** outside, so rain matters */
  outdoor?: boolean;
  /** a one-line local tip (Jelly's, or hers) */
  tip?: string;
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

export type Issue = { day: string; kind: 'overlap' | 'tight' | 'outside' | 'busy' | 'duplicate' | 'budget' | 'meal' | 'rain' | 'early' | 'far'; message: string };
/** Enough of a day's forecast for the checks. */
export type RainByDay = Record<string, { rain: boolean } | undefined>;

const OVERLOADED = 6;
const EARLIEST = 7 * 60;
const LUNCH = [12 * 60, 14 * 60 + 30] as const;
/** A full day (this many stops) with no food stop anywhere gets a nudge. */
const MEAL_DAY = 4;
const isMeal = (s: Stop) => s.category === 'food';
/** Two stops this far apart are in different towns. */
const TOWN_KM = 20;

export const stopsCost = (stops: Stop[]) => stops.reduce((n, s) => n + s.cost, 0);

/** Plain checks on a plan, no guessing: things that overlap, can't be reached in time, or fall off the trip. */
export function checkPlan(trip: Trip, stops: Stop[], weather: RainByDay = {}): Issue[] {
  const issues: Issue[] = [];
  const days = new Set(dayList(trip.startDate, trip.endDate));
  const seen = new Set<string>();
  for (const day of [...new Set(stops.map((s) => s.day))].sort()) {
    const today = sortDay(stops.filter((s) => s.day === day));
    if (!days.has(day)) issues.push({ day, kind: 'outside', message: `${today.length} stop${today.length > 1 ? 's' : ''} fall outside the trip dates.` });
    if (today.length > OVERLOADED) issues.push({ day, kind: 'busy', message: `${today.length} stops in one day is a lot. Maybe move a few.` });
    const timed = today.filter((s) => s.time);
    const first = timed[0];
    if (first && minutesOf(first.time!) < EARLIEST) issues.push({ day, kind: 'early', message: `${first.name} at ${first.time} is a very early start.` });
    if (today.length >= MEAL_DAY && !today.some(isMeal)) issues.push({ day, kind: 'meal', message: `${today.length} stops and no meal. Add somewhere to eat.` });
    else if (timed.length >= 3 && minutesOf(timed[0].time!) < LUNCH[0] && minutesOf(timed[timed.length - 1].time!) > LUNCH[1] && !timed.some((s) => isMeal(s) && minutesOf(s.time!) >= LUNCH[0] - 30 && minutesOf(s.time!) <= LUNCH[1])) issues.push({ day, kind: 'meal', message: 'No lunch between 12:00 and 14:30.' });
    const wet = weather[day]?.rain ? today.filter((s) => s.outdoor) : [];
    if (wet.length) issues.push({ day, kind: 'rain', message: `Rain is likely. ${wet.map((s) => s.name).join(', ')} ${wet.length > 1 ? 'are' : 'is'} outdoors.` });
    const hops = today.slice(1).filter((s, i) => haversineKm(today[i], s) > TOWN_KM).length;
    if (hops > 1) issues.push({ day, kind: 'far', message: `This day goes back and forth between towns ${hops} times. Keep each town together.` });
    for (let i = 1; i < timed.length; i++) {
      const a = timed[i - 1];
      const b = timed[i];
      const gap = minutesOf(b.time!) - (minutesOf(a.time!) + (a.minutes ?? 60));
      if (gap < 0) issues.push({ day, kind: 'overlap', message: `${a.name} and ${b.name} overlap.` });
      else {
        const need = chooseLeg(a, b, { rainy: weather[day]?.rain }).minutes;
        if (gap < need) issues.push({ day, kind: 'tight', message: `${a.name} to ${b.name} takes about ${need} min, ${gap ? `but you leave only ${gap} min` : 'with no time left between them'}.` });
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
