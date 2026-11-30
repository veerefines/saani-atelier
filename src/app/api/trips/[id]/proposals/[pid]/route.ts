import { applyProposal, dismissProposal, getProposal } from '@/lib/trip-jelly';
import { requireSession, isResponse, json, fail } from '@/lib/api';

type Ctx = { params: Promise<{ id: string; pid: string }> };

const REFUSED: Record<string, [string, number]> = {
  already: ['This plan was already handled.', 409],
  stale: ['Your plan changed since Jelly looked. Ask her again for a fresh plan.', 409],
  gone: ['That trip isn’t here.', 404],
};

/** Apply Jelly's proposal (all changes, or the picked ones), or dismiss it. Saani only. */
export async function POST(req: Request, { params }: Ctx) {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const { id, pid } = await params;
  const p = await getProposal(pid);
  if (!p || p.tripId !== id) return fail('That plan isn’t here.', 404);
  const body = await req.json().catch(() => ({}));
  if (body.action === 'dismiss') {
    if (p.status !== 'open') return fail(REFUSED.already[0], 409);
    await dismissProposal(p.id);
    return json({ ok: true });
  }
  if (body.action !== 'apply') return fail('Choose apply or dismiss.');
  const picks = Array.isArray(body.picks) ? body.picks.filter((n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < p.changes.length) : undefined;
  const r = await applyProposal(p, picks);
  if (typeof r === 'string') return fail(...REFUSED[r]);
  return json(r);
}
