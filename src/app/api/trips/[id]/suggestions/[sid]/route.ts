import { acceptSuggestion, cleanSlot, getSuggestion, getTrip, removeSuggestion } from '@/lib/trips';
import { requireSession, isResponse, json, fail } from '@/lib/api';

type Ctx = { params: Promise<{ id: string; sid: string }> };

/** Saanika accepts a suggestion onto a day. */
export async function POST(req: Request, { params }: Ctx) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const { id, sid } = await params;
  const trip = await getTrip(id);
  const g = await getSuggestion(sid);
  if (!trip || !g || g.tripId !== id) return fail('That suggestion isn’t here.', 404);
  const slot = cleanSlot((await req.json().catch(() => ({}))) as Record<string, unknown>, trip);
  if (typeof slot === 'string') return fail(slot);
  const stop = await acceptSuggestion(g, trip, slot as Parameters<typeof acceptSuggestion>[2]);
  return stop ? json(stop, 201) : fail('That place is outside the Milano area.');
}

/** Saanika drops it, or the friend takes their own back. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const s = await requireSession();
  if (isResponse(s)) return s;
  const { id, sid } = await params;
  const g = await getSuggestion(sid);
  if (!g || g.tripId !== id || (s.role !== 'saanika' && g.authorId !== s.id)) return fail('That suggestion isn’t here.', 404);
  await removeSuggestion(sid);
  return json({ ok: true });
}
