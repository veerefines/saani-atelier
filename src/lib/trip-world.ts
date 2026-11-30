import { chooseLeg, type LatLng, type LegChoice } from './trip-legs';
import { sortDay, type Stop } from './trips-model';

/**
 * The outside world for a trip: the Milano forecast (Open-Meteo, no key) and real street paths between
 * stops (the public OSRM servers, no key). Everything is cached and every failure falls back quietly:
 * no forecast for that day, or a straight-line estimate instead of a street path.
 */

export type DayWeather = { max: number; min: number; desc: string; icon: string; rainChance: number; rain: boolean; sunset?: string };
export type Leg = LegChoice & { from: string; to: string; path?: [number, number][] };

const METEO = () => process.env.OPEN_METEO_BASE_URL || 'https://api.open-meteo.com';
const OSRM = () => process.env.OSRM_BASE_URL || 'https://routing.openstreetmap.de';
const MILANO = { lat: 45.4642, lng: 9.19 };
const TIMEOUT_MS = 6000;
const WEATHER_MS = 3 * 60 * 60 * 1000;
const ROUTE_CACHE_MAX = 400;
const RAINY_PERCENT = 50;

const WMO: Record<number, [string, string]> = {
  0: ['clear', '☀️'], 1: ['mostly clear', '🌤️'], 2: ['partly cloudy', '⛅'], 3: ['cloudy', '☁️'], 45: ['fog', '🌫️'], 48: ['fog', '🌫️'],
  51: ['drizzle', '🌦️'], 53: ['drizzle', '🌦️'], 55: ['drizzle', '🌦️'], 61: ['light rain', '🌧️'], 63: ['rain', '🌧️'], 65: ['heavy rain', '🌧️'],
  71: ['light snow', '🌨️'], 73: ['snow', '🌨️'], 75: ['heavy snow', '❄️'], 80: ['showers', '🌦️'], 81: ['showers', '🌧️'], 82: ['storms', '⛈️'], 95: ['thunderstorm', '⛈️'], 96: ['thunderstorm', '⛈️'], 99: ['thunderstorm', '⛈️'],
};

let weatherCache: { at: number; days: Record<string, DayWeather> } | null = null;

/** Up to 16 days of Milano weather, by YYYY-MM-DD. Empty on any failure. */
export async function milanoWeather(): Promise<Record<string, DayWeather>> {
  if (weatherCache && Date.now() - weatherCache.at < WEATHER_MS) return weatherCache.days;
  const url = `${METEO()}/v1/forecast?latitude=${MILANO.lat}&longitude=${MILANO.lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,sunset&forecast_days=16&timezone=Europe%2FRome`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const d = ((await res.json()) as { daily?: Record<string, unknown[]> }).daily;
    const days: Record<string, DayWeather> = {};
    const time = Array.isArray(d?.time) ? (d.time as string[]) : [];
    time.forEach((day, i) => {
      const max = Number(d?.temperature_2m_max?.[i]);
      const min = Number(d?.temperature_2m_min?.[i]);
      if (typeof day !== 'string' || !Number.isFinite(max) || !Number.isFinite(min)) return;
      const [desc, icon] = WMO[Number(d?.weather_code?.[i])] ?? ['mixed', '🌥️'];
      const rainChance = Math.round(Number(d?.precipitation_probability_max?.[i]) || 0);
      const sunset = String(d?.sunset?.[i] ?? '').slice(11, 16) || undefined;
      days[day] = { max: Math.round(max), min: Math.round(min), desc, icon, rainChance, rain: rainChance >= RAINY_PERCENT, sunset };
    });
    weatherCache = { at: Date.now(), days };
    return days;
  } catch (e) {
    console.error('Weather lookup failed:', (e as Error).message);
    return weatherCache?.days ?? {};
  }
}

type Routed = { path: [number, number][]; minutes: number; km: number };
const routes = new Map<string, Promise<Routed | null>>();

async function fetchRoute(profile: 'foot' | 'car', a: LatLng, b: LatLng): Promise<Routed | null> {
  const base = profile === 'foot' ? 'routed-foot/route/v1/foot' : 'routed-car/route/v1/driving';
  try {
    const res = await fetch(`${OSRM()}/${base}/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const r = ((await res.json()) as { routes?: { duration?: unknown; distance?: unknown; geometry?: { coordinates?: unknown } }[] }).routes?.[0];
    if (!r || typeof r.duration !== 'number' || typeof r.distance !== 'number' || !Array.isArray(r.geometry?.coordinates)) return null;
    const path = (r.geometry.coordinates as unknown[])
      .filter((c): c is [number, number] => Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'number')
      .map(([lng, lat]) => [lat, lng] as [number, number]);
    if (path.length < 2) return null;
    return { path, minutes: Math.max(1, Math.round(r.duration / 60)), km: Math.round(r.distance / 10) / 100 };
  } catch {
    return null;
  }
}

function route(profile: 'foot' | 'car', a: LatLng, b: LatLng): Promise<Routed | null> {
  const k = `${profile}:${a.lat.toFixed(5)},${a.lng.toFixed(5)};${b.lat.toFixed(5)},${b.lng.toFixed(5)}`;
  const hit = routes.get(k);
  if (hit) return hit;
  if (routes.size >= ROUTE_CACHE_MAX) routes.delete(routes.keys().next().value as string);
  const p = fetchRoute(profile, a, b).then((r) => {
    if (!r) routes.delete(k); // try again next time rather than remembering a failure
    return r;
  });
  routes.set(k, p);
  return p;
}

/** Each hop of each day, in plan order, with the best way over and its street path when known. */
export async function dayLegs(stops: Stop[], weather: Record<string, DayWeather>): Promise<Leg[]> {
  const hops: [Stop, Stop][] = [];
  for (const day of [...new Set(stops.map((s) => s.day))]) {
    const today = sortDay(stops.filter((s) => s.day === day));
    for (let i = 1; i < today.length; i++) hops.push([today[i - 1], today[i]]);
  }
  return Promise.all(
    hops.map(async ([a, b]) => {
      const [foot, car] = await Promise.all([route('foot', a, b), route('car', a, b)]);
      const leg = chooseLeg(a, b, { walkMinutes: foot?.minutes, walkKm: foot?.km, driveMinutes: car?.minutes, driveKm: car?.km, rainy: weather[a.day]?.rain });
      const path = leg.mode === 'walk' ? foot?.path : leg.mode === 'taxi' ? car?.path : undefined;
      return { ...leg, from: a.id, to: b.id, path };
    }),
  );
}
