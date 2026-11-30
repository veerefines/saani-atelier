import { canSee, getTrip, listStops, listSuggestions } from '@/lib/trips';
import { getDetails, type Details } from '@/lib/place-details';
import { openProposals } from '@/lib/trip-jelly';
import { requireSession, isResponse, json, fail } from '@/lib/api';

type Ctx = { params: Promise<{ id: string }> };
const MAX_REFS = 12;

/** Rating, reviews, photos and hours for up to 12 stops, suggestions or proposed places of a trip she can see. */
export async function GET(req: Request, { params }: Ctx) {
  const s = await requireSession();
  if (isResponse(s)) return s;
  const trip = await getTrip((await params).id);
  if (!trip || !canSee(trip, s)) return fail('That trip isn’t here.', 404);
  const refs = [...new Set((new URL(req.url).searchParams.get('refs') ?? '').split(',').map((r) => r.trim()).filter(Boolean))].slice(0, MAX_REFS);
  if (!refs.length) return json({ details: {} });
  const mine = (await listSuggestions(trip.id)).filter((g) => s.role === 'saanika' || g.authorId === s.id);
  const known = new Map<string, { name: string; lat: number; lng: number; googlePlaceId?: string }>([...(await listStops(trip.id)), ...mine].map((x) => [x.id, x]));
  // places in Jelly's open proposals, as "<proposal id>:<change index>" (Saani only)
  if (s.role === 'saanika')
    (await openProposals(trip.id)).forEach((p) => p.changes.forEach((c, i) => c.place && known.set(`${p.id}:${i}`, c.place)));
  const out: Record<string, Details> = {};
  await Promise.all(
    refs.map(async (ref) => {
      const p = known.get(ref);
      if (p) out[ref] = await getDetails(p);
    }),
  );
  return json({ details: out });
}
