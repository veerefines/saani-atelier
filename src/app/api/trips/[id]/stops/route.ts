import { addStop, cleanSlot, getTrip, resolvePlace } from '@/lib/trips';
import { requireSession, isResponse, json, fail } from '@/lib/api';

/** Put a real place on a day: a guide place or event by id, or a search result by its signed token. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const trip = await getTrip((await params).id);
  if (!trip) return fail('That trip isn’t here.', 404);
  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const place = await resolvePlace(s, raw);
  if (typeof place === 'string') return fail(place);
  const slot = cleanSlot(raw, trip);
  if (typeof slot === 'string') return fail(slot);
  const stop = await addStop(trip.id, place, slot as Parameters<typeof addStop>[2]);
  return stop ? json(stop, 201) : fail('That place is outside the Milano area.');
}
