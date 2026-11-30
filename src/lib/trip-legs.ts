/**
 * How to get from one stop to the next: walk, metro/tram or taxi, with minutes, euro and a short why.
 * Ported from Hive's leg chooser: each option scores money + minutes × value of time + hassle, walking
 * gets a penalty past ~25 minutes or in the rain, and the lowest score wins. Safe in the browser.
 */

export type LatLng = { lat: number; lng: number };
export type LegMode = 'walk' | 'transit' | 'taxi';
export type LegOption = { mode: LegMode; minutes: number; km: number; cost: number };
export type LegChoice = LegOption & { why: string };
export type Measured = { walkMinutes?: number; walkKm?: number; driveMinutes?: number; driveKm?: number };

const DETOUR = 1.3;
const WALK_KMH = 4.8;
const TRANSIT_KMH = 20;
const DRIVE_KMH = 24;
const TRANSIT_WAIT_MIN = 8;
const TAXI_PICKUP_MIN = 4;
/** Under this, always walk; transit doesn't help under ~1.2 km. */
const ALWAYS_WALK_KM = 0.8;
const MIN_TRANSIT_KM = 1.2;
/** ATM single ticket, and a Milano taxi meter (start + per km + per minute), euro. */
const TRANSIT_FARE = 2.2;
const taxiFare = (km: number, min: number) => 3.4 + 1.25 * km + 0.5 * min;
const VALUE_OF_TIME = 0.25;
const TRANSIT_HASSLE = 1;
const WALK_CAP_MIN = 25;
/** Past this straight-line distance (Milano to Bergamo, Como, Monza…) the transit option is a regional train. */
export const INTERCITY_KM = 15;
const TRAIN_KMH = 70;
/** Getting to the station, waiting, and from the station at the other end. */
const TRAIN_OVERHEAD_MIN = 15;
/** Trenord fares run about 11 cents a km, with a floor. */
const trainFare = (km: number) => Math.max(3, 0.11 * km);

const R_KM = 6371;
const rad = (d: number) => (d * Math.PI) / 180;
export function haversineKm(a: LatLng, b: LatLng): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.sqrt(h));
}
const r2 = (n: number) => Math.round(n * 100) / 100;

export function legOptions(a: LatLng, b: LatLng, m: Measured = {}): LegOption[] {
  const crow = haversineKm(a, b);
  const walkKm = m.walkKm ?? crow * DETOUR;
  const driveKm = m.driveKm ?? crow * DETOUR;
  const walkMin = Math.max(1, Math.round(m.walkMinutes ?? (walkKm / WALK_KMH) * 60));
  const driveMin = Math.max(1, Math.round(m.driveMinutes ?? (driveKm / DRIVE_KMH) * 60));
  const out: LegOption[] = [{ mode: 'walk', minutes: walkMin, km: r2(walkKm), cost: 0 }];
  if (crow >= INTERCITY_KM) out.push({ mode: 'transit', minutes: Math.round((crow * DETOUR * 60) / TRAIN_KMH + TRAIN_OVERHEAD_MIN), km: r2(crow * DETOUR), cost: r2(trainFare(crow * DETOUR)) });
  else if (crow >= MIN_TRANSIT_KM) out.push({ mode: 'transit', minutes: Math.round((crow * DETOUR * 60) / TRANSIT_KMH + TRANSIT_WAIT_MIN + 5), km: r2(crow * DETOUR), cost: TRANSIT_FARE });
  if (crow >= ALWAYS_WALK_KM) out.push({ mode: 'taxi', minutes: driveMin + TAXI_PICKUP_MIN, km: r2(driveKm), cost: r2(taxiFare(driveKm, driveMin)) });
  return out;
}

function score(o: LegOption, rainy: boolean): number {
  let s = o.cost + o.minutes * VALUE_OF_TIME;
  if (o.mode === 'transit') s += TRANSIT_HASSLE;
  if (o.mode === 'walk') {
    if (o.minutes > WALK_CAP_MIN) s += (o.minutes - WALK_CAP_MIN) * 1.5;
    if (rainy) s += o.minutes * 0.15;
  }
  return s;
}

const LABEL: Record<LegMode, string> = { walk: 'walking', transit: 'the metro or tram', taxi: 'a taxi' };
const label = (o: LegOption) => (o.mode === 'transit' && o.km >= INTERCITY_KM * DETOUR ? 'a regional train' : LABEL[o.mode]);
const eur = (n: number) => `€${n < 10 ? n.toFixed(2) : Math.round(n)}`;

/** The best way over, and why, against the runner-up. */
export function chooseLeg(a: LatLng, b: LatLng, opts: Measured & { rainy?: boolean } = {}): LegChoice {
  const options = legOptions(a, b, opts);
  if (haversineKm(a, b) < ALWAYS_WALK_KM) return { ...options[0], why: `${options[0].minutes} min on foot, not worth a ride` };
  const [best, alt] = [...options].sort((x, y) => score(x, !!opts.rainy) - score(y, !!opts.rainy));
  return { ...best, why: explain(best, alt, !!opts.rainy) };
}

function explain(best: LegOption, alt: LegOption | undefined, rainy: boolean): string {
  if (!alt) return `${best.minutes} min by ${label(best)}`;
  const saved = alt.minutes - best.minutes;
  const extra = best.cost - alt.cost;
  if (best.mode === 'walk') return rainy ? 'short enough to walk, even in the rain' : `${best.minutes} min walk saves ${eur(alt.cost)} on ${label(alt)}`;
  if (saved > 0 && extra > 0) return `${label(best)} saves ${saved} min for ${eur(extra)} more`;
  if (saved > 0) return `${label(best)} is quickest and cheapest`;
  return `${label(best)} is ${eur(-extra)} cheaper, ${-saved} min slower`;
}
