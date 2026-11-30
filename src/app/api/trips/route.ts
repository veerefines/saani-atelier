import { cleanTrip, createTrip, listTripsFor } from '@/lib/trips';
import { requireSession, isResponse, json, fail } from '@/lib/api';

/** Her trips (a friend sees only the ones shared with them). */
export async function GET() {
  const s = await requireSession();
  if (isResponse(s)) return s;
  return json({ trips: await listTripsFor(s) });
}

export async function POST(req: Request) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const f = cleanTrip(await req.json().catch(() => ({})));
  if (typeof f === 'string') return fail(f);
  return json(await createTrip(f as Parameters<typeof createTrip>[0]), 201);
}
