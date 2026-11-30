import { addSuggestion, canSee, getTrip, resolvePlace } from '@/lib/trips';
import { requireSession, isResponse, json, fail } from '@/lib/api';

/** A friend the trip is shared with suggests a real place. Saanika decides what to do with it. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession('wellwisher');
  if (isResponse(s)) return s;
  const trip = await getTrip((await params).id);
  if (!trip || !canSee(trip, s)) return fail('That trip isn’t here.', 404);
  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const place = await resolvePlace(s, raw);
  if (typeof place === 'string') return fail(place);
  return json(await addSuggestion(trip.id, s, place, raw.note), 201);
}
