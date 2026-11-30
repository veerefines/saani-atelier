import { canSee, getTrip, listStops } from '@/lib/trips';
import { ics, type CalEvent } from '@/lib/ical';
import { requireSession, isResponse, fail } from '@/lib/api';

/** The trip as a calendar file (Apple Calendar, Google import…), one event per stop. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  if (isResponse(s)) return s;
  const trip = await getTrip((await params).id);
  if (!trip || !canSee(trip, s)) return fail('That trip isn’t here.', 404);
  const events: CalEvent[] = (await listStops(trip.id)).map((st) => ({
    uid: `trip-${st.id}`,
    title: st.name,
    start: st.day,
    end: st.day,
    time: st.time,
    minutes: st.minutes,
    where: [st.name, st.address].filter(Boolean).join(', '),
    details: st.note || undefined,
    url: st.url,
  }));
  return new Response(ics(events, trip.title), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${trip.title.replace(/[^\w-]+/g, '-').slice(0, 40) || 'trip'}.ics"` },
  });
}
