'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import './trips.css';
import { api } from '@/lib/upload-client';
import { dayList, type Trip } from '@/lib/trips-model';
import TripIcon from './TripIcon';

/** "Add to a trip" for a guide place or an event: pick the trip and the day. */
export default function AddToTrip({ placeId, eventId, label = 'Add to a trip' }: { placeId?: string; eventId?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [tripId, setTripId] = useState('');
  const [day, setDay] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || trips) return;
    api<{ trips: Trip[] }>('/api/trips', 'GET')
      .then((d) => {
        setTrips(d.trips);
        if (d.trips[0]) {
          setTripId(d.trips[0].id);
          setDay(d.trips[0].startDate);
        }
      })
      .catch(() => setTrips([]));
  }, [open, trips]);

  const trip = trips?.find((t) => t.id === tripId);
  const add = async () => {
    setBusy(true);
    setMsg('');
    try {
      await api(`/api/trips/${tripId}/stops`, 'POST', { placeId, eventId, day });
      setMsg('Added');
    } catch (x) {
      setMsg((x as Error).message);
    }
    setBusy(false);
  };

  if (!open)
    return (
      <button type="button" className="pc-btn" onClick={() => setOpen(true)}>
        <TripIcon name="map" size={15} /> {label}
      </button>
    );
  return (
    <span className="tp-add">
      {trips === null ? (
        <small>Loading…</small>
      ) : !trips.length ? (
        <small>
          No trip yet. <Link href="/home/corner/trips">Start one →</Link>
        </small>
      ) : (
        <>
          <select
            aria-label="Trip"
            value={tripId}
            onChange={(e) => {
              setTripId(e.target.value);
              setDay(trips.find((t) => t.id === e.target.value)!.startDate);
            }}
          >
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <select aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)}>
            {trip &&
              dayList(trip.startDate, trip.endDate).map((d) => (
                <option key={d} value={d}>
                  {new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
                </option>
              ))}
          </select>
          <button type="button" className="pc-btn" disabled={busy || !tripId} onClick={add}>
            Add
          </button>
        </>
      )}
      {msg && <small role="status">{msg}</small>}
      <button type="button" className="pc-btn" aria-label="Close" onClick={() => setOpen(false)}>
        <TripIcon name="close" size={15} />
      </button>
    </span>
  );
}
