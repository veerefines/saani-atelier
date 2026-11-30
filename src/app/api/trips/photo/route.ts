import { NextResponse } from 'next/server';
import { canSee, listAllStops, listTrips, type Suggestion } from '@/lib/trips';
import * as db from '@/lib/db';
import { isPlaceKey, photoUrl, placeKey } from '@/lib/place-details';
import { requireSession, isResponse, fail } from '@/lib/api';

const MAX_INDEX = 5;

/**
 * One place photo, as a redirect to the image. The Google photo URL is made on the server so the
 * API key never reaches the browser. A friend only gets photos of places on trips shared with them.
 */
export async function GET(req: Request) {
  const s = await requireSession();
  if (isResponse(s)) return s;
  const url = new URL(req.url);
  const key = url.searchParams.get('k');
  const i = Number(url.searchParams.get('i') ?? 0);
  if (!isPlaceKey(key) || !Number.isInteger(i) || i < 0 || i > MAX_INDEX) return fail('No such photo.', 404);
  if (s.role !== 'saanika') {
    const visible = new Set((await listTrips()).filter((t) => canSee(t, s)).map((t) => t.id));
    // same rule as the details route: a friend sees stops, and only the suggestions they wrote
    const mine = (await db.list<Suggestion>('tripSuggestions')).filter((g) => g.authorId === s.id);
    const places = [...(await listAllStops()), ...mine].filter((p) => visible.has(p.tripId));
    if (!places.some((p) => placeKey(p) === key)) return fail('No such photo.', 404);
  }
  const target = await photoUrl(key, i);
  if (!target) return fail('No such photo.', 404);
  return NextResponse.redirect(target, { status: 302, headers: { 'Cache-Control': 'private, max-age=3600' } });
}
