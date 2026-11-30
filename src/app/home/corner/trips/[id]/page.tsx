import { notFound } from 'next/navigation';
import PageHead from '@/components/home/Back';
import TripBoard from '@/components/trips/TripBoard';
import { getTrip, listStops, listSuggestions } from '@/lib/trips';
import { getInvites } from '@/lib/invites';
import '@/components/corner/corner.css';
import '@/components/trips/trips.css';

export const dynamic = 'force-dynamic';

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const trip = await getTrip((await params).id);
  if (!trip) notFound();
  const [stops, suggestions, invites] = await Promise.all([listStops(trip.id), listSuggestions(trip.id), getInvites()]);
  const friends = invites.filter((i) => i.role !== 'saanika').map((i) => ({ id: i.id, name: i.name }));
  return (
    <main className="h-page h-page-wide cn-page">
      <PageHead back="/home/corner/trips" kicker="trip" title={trip.title} sub={trip.notes || undefined} />
      <TripBoard initial={{ trip, stops, suggestions, friends }} readOnly={false} />
    </main>
  );
}
