import { getTrip, isDay, reorderDay } from '@/lib/trips';
import { requireSession, isResponse, json, fail } from '@/lib/api';

/** Save the order she arranged one day in: every stop of that day, once. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const id = (await params).id;
  if (!(await getTrip(id))) return fail('That trip isn’t here.', 404);
  const { day, ids } = await req.json().catch(() => ({}));
  if (!isDay(day) || !Array.isArray(ids) || ids.length > 100) return fail('Nothing to arrange.');
  return (await reorderDay(id, day, ids.map(String))) ? json({ ok: true }) : fail('That list doesn’t match the stops on that day.');
}
