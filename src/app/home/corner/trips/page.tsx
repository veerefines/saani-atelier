import PageHead from '@/components/home/Back';
import TripsHome from '@/components/trips/TripsHome';
import { listTrips } from '@/lib/trips';
import '@/components/corner/corner.css';
import '@/components/trips/trips.css';

export const dynamic = 'force-dynamic';

/** Her Milano trips: day-by-day plans made of real places. */
export default async function Trips() {
  return (
    <main className="h-page h-page-wide cn-page">
      <PageHead back="/home" kicker="plan it" title="Trips" sub="Day-by-day plans for Milano and the places around it." />
      <TripsHome initial={await listTrips()} base="/home/corner/trips" canCreate />
    </main>
  );
}
