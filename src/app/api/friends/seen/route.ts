import { requireSession, isResponse, json } from '@/lib/api';
import { getInvites } from '@/lib/invites';
import { friendsSeen } from '@/lib/extras';

/** When each friend was last on the atelier, by first name. Saanika only; friends never see each other's. */
export async function GET() {
  const s = await requireSession('saanika');
  if (isResponse(s)) return s;
  const friends = (await getInvites()).filter((i) => i.role !== 'saanika');
  const seen = await friendsSeen(friends.map((f) => f.id));
  return json({ friends: friends.map((f) => ({ name: f.name.split(' ')[0], lastSeen: seen[f.id] ?? null })) });
}
