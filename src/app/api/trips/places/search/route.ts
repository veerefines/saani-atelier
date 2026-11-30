import { places } from '@/content/milano';
import { searchPlaces, signHit } from '@/lib/place-search';
import { requireSession, isResponse, json, fail } from '@/lib/api';

/**
 * Find real places for a trip: matches from the Milano guide first, then Google Places or OpenStreetMap.
 * Each map result carries a signed token; only a token can turn it into a stop.
 */
export async function POST(req: Request) {
  const s = await requireSession();
  if (isResponse(s)) return s;
  const { q } = await req.json().catch(() => ({}));
  const query = String(q ?? '').trim();
  if (query.length < 2) return fail('Type at least two letters.');
  const needle = query.toLowerCase();
  const guide = places.filter((p) => p.name.toLowerCase().includes(needle)).slice(0, 5).map((p) => ({ placeId: p.id, name: p.name, address: p.area }));
  const hits = await searchPlaces(query);
  const found = await Promise.all(hits.map(async (h) => ({ ...h, token: await signHit(h, s.id) })));
  return json({ guide, found });
}
