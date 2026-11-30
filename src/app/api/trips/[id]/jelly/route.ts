import { getTrip, isDay } from '@/lib/trips';
import { openProposals, proposePlan } from '@/lib/trip-jelly';
import { assistantReady, AssistantBusy, AssistantKeyRejected } from '@/lib/assistant';
import { requireSession, isResponse, json, fail } from '@/lib/api';

type Ctx = { params: Promise<{ id: string }> };
const MAX_BRIEF = 300;

/** Jelly's open plan proposals for this trip (Saani only). */
export async function GET(_req: Request, { params }: Ctx) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const trip = await getTrip((await params).id);
  if (!trip) return fail('That trip isn’t here.', 404);
  return json({ ready: assistantReady(), proposals: await openProposals(trip.id) });
}

/** Ask Jelly to plan up to three days, optionally with a brief ("rainy Sunday, lots of food"). */
export async function POST(req: Request, { params }: Ctx) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const trip = await getTrip((await params).id);
  if (!trip) return fail('That trip isn’t here.', 404);
  if (!assistantReady()) return fail('Jelly is asleep until the assistant is switched on (GROQ_API_KEY in Vercel).', 503);
  const body = await req.json().catch(() => ({}));
  const brief = String(body.brief ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_BRIEF);
  const day = isDay(body.day) ? body.day : undefined;
  try {
    const p = await proposePlan(trip, brief, day);
    if (!p) return fail('Jelly couldn’t put a plan together just now. Try again in a moment.', 502);
    return json({ proposal: p });
  } catch (e) {
    if (e instanceof AssistantBusy) {
      const r = fail(e.message, 429);
      r.headers.set('Retry-After', String(e.retryAfter));
      return r;
    }
    if (e instanceof AssistantKeyRejected) return fail('The assistant’s API key was rejected. Check GROQ_API_KEY in Vercel.', 502);
    console.error('trip jelly', e);
    return fail('Jelly got tangled up. Try again.', 502);
  }
}
