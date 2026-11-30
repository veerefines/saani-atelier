import { places } from '@/content/milano';
import { searchPlaces, signHit } from '@/lib/place-search';
import { requireSession, isResponse, json, fail } from '@/lib/api';
import { inArea } from '@/lib/trips-model';

/**
 * Find real places for a trip, near the day's stops when the client says where they are: matches from the Milano guide first, then Google Places or OpenStreetMap.
 * Each map result carries a signed token; only a token can turn it into a stop.
 */
export async function POST(req: Request) {
  const s = await requireSession();
  if (isResponse(s)) return s;
  const { q, near } = await req.json().catch(() => ({}));
  const lat = Number(near?.lat);
  const lng = Number(near?.lng);
  const around = Number.isFinite(lat) && Number.isFinite(lng) && inArea(lat, lng) ? { lat, lng } : undefined;
  const query = String(q ?? '').trim();
  if (query.length < 2) return fail('Type at least two letters.');
  const needle = query.toLowerCase();
  const guide = places.filter((p) => p.name.toLowerCase().includes(needle)).slice(0, 5).map((p) => ({ placeId: p.id, name: p.name, address: p.area }));
  const hits = await searchPlaces(query, around);
  const found = await Promise.all(hits.map(async (h) => ({ ...h, token: await signHit(h, s.id) })));
  return json({ guide, found });
}
