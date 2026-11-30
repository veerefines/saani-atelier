import { cleanSlot, deleteStop, getStop, getTrip, updateStop } from '@/lib/trips';
import { requireSession, isResponse, json, fail } from '@/lib/api';

type Ctx = { params: Promise<{ id: string; stopId: string }> };

async function mine(ctx: Ctx) {
  const { id, stopId } = await ctx.params;
  const stop = await getStop(stopId);
  return stop && stop.tripId === id ? stop : null;
}

/** Move a stop to another day or time, or change its note, length or cost. The place itself can't change. */
export async function PATCH(req: Request, ctx: Ctx) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const stop = await mine(ctx);
  const trip = stop && (await getTrip(stop.tripId));
  if (!stop || !trip) return fail('That stop isn’t here.', 404);
  const patch = cleanSlot((await req.json().catch(() => ({}))) as Record<string, unknown>, trip, true);
  if (typeof patch === 'string') return fail(patch);
  return json(await updateStop(stop.id, patch));
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const stop = await mine(ctx);
  if (!stop) return fail('That stop isn’t here.', 404);
  await deleteStop(stop.id);
  return json({ ok: true });
}
