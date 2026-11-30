import PageHead from '@/components/home/Back';
import TripsHome from '@/components/trips/TripsHome';
import { listTripsFor } from '@/lib/trips';
import { getSession } from '@/lib/auth';
import '@/components/corner/corner.css';
import '@/components/trips/trips.css';

export const dynamic = 'force-dynamic';

/** Trips Saani shared with a friend. */
export default async function WallTrips() {
  const session = (await getSession())!;
  return (
    <main className="h-page h-page-wide cn-page">
      <PageHead back="/wall" kicker="shared with you" title="Saani’s trips" sub="Have a look, and suggest places she’d love." />
      <TripsHome initial={await listTripsFor(session)} base="/wall/trips" canCreate={false} />
    </main>
  );
}
