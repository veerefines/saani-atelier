import { canSee, cleanTrip, deleteTrip, getTrip, listStops, listSuggestions, shareTrip, updateTrip } from '@/lib/trips';
import { getInvites } from '@/lib/invites';
import { requireSession, isResponse, json, fail } from '@/lib/api';

type Ctx = { params: Promise<{ id: string }> };

/** A trip with its stops. Saanika also gets every suggestion and the friends she can share with; a friend gets only their own suggestions. */
export async function GET(_req: Request, { params }: Ctx) {
  const s = await requireSession();
  if (isResponse(s)) return s;
  const trip = await getTrip((await params).id);
  if (!trip || !canSee(trip, s)) return fail('That trip isn’t here.', 404);
  const suggestions = (await listSuggestions(trip.id)).filter((g) => s.role === 'saanika' || g.authorId === s.id);
  const friends = s.role === 'saanika' ? (await getInvites()).filter((i) => i.role !== 'saanika').map((i) => ({ id: i.id, name: i.name })) : [];
  return json({ trip, stops: await listStops(trip.id), suggestions, friends });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const id = (await params).id;
  if (!(await getTrip(id))) return fail('That trip isn’t here.', 404);
  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const fields = cleanTrip(raw, true);
  if (typeof fields === 'string') return fail(fields);
  if (Array.isArray(raw.sharedWith)) {
    const valid = new Set((await getInvites()).filter((i) => i.role !== 'saanika').map((i) => i.id));
    await shareTrip(id, raw.sharedWith.map(String), valid);
  }
  return json(await updateTrip(id, fields));
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  return (await deleteTrip((await params).id)) ? json({ ok: true }) : fail('That trip isn’t here.', 404);
}
