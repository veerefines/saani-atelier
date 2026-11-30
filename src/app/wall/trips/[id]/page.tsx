import { notFound } from 'next/navigation';
import PageHead from '@/components/home/Back';
import TripBoard from '@/components/trips/TripBoard';
import { canSee, getTrip, listStops, listSuggestions } from '@/lib/trips';
import { getSession } from '@/lib/auth';
import '@/components/corner/corner.css';
import '@/components/trips/trips.css';

export const dynamic = 'force-dynamic';

export default async function WallTrip({ params }: { params: Promise<{ id: string }> }) {
  const session = (await getSession())!;
  const trip = await getTrip((await params).id);
  if (!trip || !canSee(trip, session)) notFound();
  const [stops, suggestions] = await Promise.all([listStops(trip.id), listSuggestions(trip.id)]);
  return (
    <main className="h-page h-page-wide cn-page">
      <PageHead back="/wall/trips" kicker="shared with you" title={trip.title} sub={trip.notes || undefined} />
      <TripBoard initial={{ trip, stops, suggestions: suggestions.filter((g) => g.authorId === session.id), friends: [] }} readOnly />
    </main>
  );
}
