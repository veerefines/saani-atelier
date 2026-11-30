import { canSee, getTrip, listStops } from '@/lib/trips';
import { dayLegs, milanoWeather } from '@/lib/trip-world';
import { requireSession, isResponse, json, fail } from '@/lib/api';

/** Weather for the trip's days and how to get between its stops, worked out from the saved stops only. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  if (isResponse(s)) return s;
  const trip = await getTrip((await params).id);
  if (!trip || !canSee(trip, s)) return fail('That trip isn’t here.', 404);
  const all = await milanoWeather();
  const weather = Object.fromEntries(Object.entries(all).filter(([d]) => d >= trip.startDate && d <= trip.endDate));
  const legs = await dayLegs(await listStops(trip.id), weather);
  return json({ weather, legs });
}
