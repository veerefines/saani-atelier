'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/upload-client';
import { checkPlan, dayList, sortDay, stopsCost, type Stop, type Suggestion, type Trip } from '@/lib/trips-model';
import PlaceFinder, { type Pick } from './PlaceFinder';

const TripMap = dynamic(() => import('./TripMap'), { ssr: false, loading: () => <div className="tp-map" /> });

type Friend = { id: string; name: string };
export type TripData = { trip: Trip; stops: Stop[]; suggestions: Suggestion[]; friends: Friend[] };

const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const SOURCE: Record<string, string> = { guide: 'from your guide', event: 'event', google: 'Google', osm: 'OpenStreetMap' };
const mapsUrl = (s: { name: string; lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name)}%20${s.lat},${s.lng}`;

function StopRow({ s, n, readOnly, first, last, onSave, onDelete, onMove }: { s: Stop; n: number; readOnly: boolean; first: boolean; last: boolean; onSave: (patch: Record<string, unknown>) => void; onDelete: () => void; onMove: (dir: -1 | 1) => void }) {
  const [note, setNote] = useState(s.note);
  const [cost, setCost] = useState(s.cost ? String(s.cost) : '');
  return (
    <li className="tp-stop">
      <span className="tp-num" aria-hidden="true">{n}</span>
      <div className="tp-stop-main">
        <b>{s.name}</b> <em className="tp-tag">{SOURCE[s.source]}</em>
        <small>{s.address}</small>
        {readOnly ? (
          <small>{[s.time, s.minutes ? `${s.minutes} min` : '', s.cost ? `€${s.cost}` : '', s.note].filter(Boolean).join(' · ')}</small>
        ) : (
          <div className="tp-fields">
            <input type="time" aria-label="Time" value={s.time ?? ''} onChange={(e) => onSave({ time: e.target.value })} />
            <input type="number" min={5} max={720} step={5} aria-label="Minutes" placeholder="min" value={s.minutes ?? ''} onChange={(e) => onSave({ minutes: e.target.value })} />
            <input inputMode="decimal" aria-label="Cost in euro" placeholder="€" value={cost} onChange={(e) => setCost(e.target.value)} onBlur={() => Number(cost || 0) !== s.cost && onSave({ cost: cost || 0 })} />
            <input aria-label="Note" placeholder="note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== s.note && onSave({ note })} />
          </div>
        )}
        <a className="tp-link" href={mapsUrl(s)} target="_blank" rel="noreferrer">Open in Maps ↗</a>
      </div>
      {!readOnly && (
        <span className="tp-actions">
          {!s.time && (
            <>
              <button className="cn-btn" aria-label="Move up" disabled={first} onClick={() => onMove(-1)}>↑</button>
              <button className="cn-btn" aria-label="Move down" disabled={last} onClick={() => onMove(1)}>↓</button>
            </>
          )}
          <button className="cn-btn danger" aria-label={`Remove ${s.name}`} onClick={onDelete}>✕</button>
        </span>
      )}
    </li>
  );
}

/** One trip: days, stops, map, plan checks, budget, sharing. A friend sees it read-only and can suggest places. */
export default function TripBoard({ initial, readOnly }: { initial: TripData; readOnly: boolean }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const { trip, stops, suggestions, friends } = data;
  const days = useMemo(() => dayList(trip.startDate, trip.endDate), [trip]);
  const [day, setDay] = useState(days[0]);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');

  const today = useMemo(() => sortDay(stops.filter((s) => s.day === day)), [stops, day]);
  const issues = useMemo(() => checkPlan(trip, stops), [trip, stops]);
  const spent = stopsCost(stops);

  const reload = async () => setData(await api<TripData>(`/api/trips/${trip.id}`, 'GET'));
  const run = async (fn: () => Promise<unknown>) => {
    setErr('');
    try {
      await fn();
      await reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  };

  const move = (s: Stop, dir: -1 | 1) => {
    const untimed = today.filter((x) => !x.time);
    const i = untimed.findIndex((x) => x.id === s.id);
    const j = i + dir;
    if (j < 0 || j >= untimed.length) return;
    [untimed[i], untimed[j]] = [untimed[j], untimed[i]];
    const ids = [...today.filter((x) => x.time), ...untimed].map((x) => x.id);
    return run(() => api(`/api/trips/${trip.id}/stops/reorder`, 'POST', { day, ids }));
  };

  const addPlace = (pick: Pick) =>
    readOnly ? api(`/api/trips/${trip.id}/suggestions`, 'POST', { ...pick, note }).then(() => (setNote(''), reload())) : api(`/api/trips/${trip.id}/stops`, 'POST', { ...pick, day }).then(reload);

  const toggleFriend = (id: string) =>
    run(() => api(`/api/trips/${trip.id}`, 'PATCH', { sharedWith: trip.sharedWith.includes(id) ? trip.sharedWith.filter((f) => f !== id) : [...trip.sharedWith, id] }));

  return (
    <div className="tp-board">
      {err && <p className="h-err" role="alert">{err}</p>}
      <p className="tp-meta">
        {dayLabel(trip.startDate)} – {dayLabel(trip.endDate)} · {stops.length} stop{stops.length === 1 ? '' : 's'}
        {spent > 0 && ` · €${Math.round(spent)}${trip.budget ? ` of €${Math.round(trip.budget)}` : ''}`}
        {' · '}
        <a href={`/api/trips/${trip.id}/ics`}>Add to my calendar (.ics)</a>
      </p>

      {issues.length > 0 && (
        <ul className="tp-issues" aria-label="Things to check">
          {issues.map((i, k) => (
            <li key={k} className={i.kind}>⚠️ {i.day === trip.startDate && i.kind === 'budget' ? '' : `${dayLabel(i.day)}: `}{i.message}</li>
          ))}
        </ul>
      )}

      <div className="tp-tabs" role="tablist" aria-label="Days">
        {days.map((d) => (
          <button key={d} role="tab" aria-selected={d === day} className={d === day ? 'on' : ''} onClick={() => setDay(d)}>
            {dayLabel(d)}
            <small>{stops.filter((s) => s.day === d).length || ''}</small>
          </button>
        ))}
      </div>

      <div className="tp-cols">
        <div>
          {today.length === 0 ? <p className="tp-note">Nothing planned for this day yet.</p> : (
            <ol className="tp-stops">
              {today.map((s, i) => {
                const untimed = today.filter((x) => !x.time);
                const u = untimed.findIndex((x) => x.id === s.id);
                return <StopRow key={s.id + s.updatedAt} s={s} n={i + 1} readOnly={readOnly} first={u <= 0} last={u === untimed.length - 1} onSave={(p) => run(() => api(`/api/trips/${trip.id}/stops/${s.id}`, 'PATCH', p))} onDelete={() => run(() => api(`/api/trips/${trip.id}/stops/${s.id}`, 'DELETE'))} onMove={(dir) => move(s, dir)} />;
              })}
            </ol>
          )}
          <h3 className="tp-h">{readOnly ? 'Suggest a place' : `Add to ${dayLabel(day)}`}</h3>
          {readOnly && <input className="h-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Why it’s good (optional)" aria-label="Note for Saani" />}
          <PlaceFinder onPick={addPlace} cta={readOnly ? 'Suggest' : 'Add'} />
        </div>
        <div>
          <TripMap stops={today} />
        </div>
      </div>

      {(suggestions.length > 0 || readOnly) && (
        <section className="tp-sug">
          <h3 className="tp-h">{readOnly ? 'Your suggestions' : 'Suggested by friends'}</h3>
          {suggestions.length === 0 && <p className="tp-note">None yet.</p>}
          <ul className="tp-results">
            {suggestions.map((g) => (
              <li key={g.id}>
                <span>
                  <b>{g.name}</b> {!readOnly && <em className="tp-tag">{g.authorName.split(' ')[0]}</em>}
                  <small>{g.address}{g.note ? ` · “${g.note}”` : ''}</small>
                </span>
                {!readOnly && <button className="cn-btn" onClick={() => run(() => api(`/api/trips/${trip.id}/suggestions/${g.id}`, 'POST', { day }))}>Add to {dayLabel(day)}</button>}
                <button className="cn-btn ghost" onClick={() => run(() => api(`/api/trips/${trip.id}/suggestions/${g.id}`, 'DELETE'))}>{readOnly ? 'Take back' : 'Drop'}</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!readOnly && (
        <section className="tp-share">
          <h3 className="tp-h">Share with friends</h3>
          <p className="tp-note">They can see this trip and suggest places. They can’t change your plan.</p>
          <div className="tp-friends">
            {friends.map((f) => (
              <label key={f.id}>
                <input type="checkbox" checked={trip.sharedWith.includes(f.id)} onChange={() => toggleFriend(f.id)} /> {f.name.split(' ')[0]}
              </label>
            ))}
            {!friends.length && <small>No friends to share with yet.</small>}
          </div>
          <button className="cn-btn danger" onClick={async () => { if (confirm('Delete this whole trip?')) { await api(`/api/trips/${trip.id}`, 'DELETE').catch((x) => setErr((x as Error).message)); router.push('/home/corner/trips'); } }}>
            Delete trip
          </button>
        </section>
      )}
    </div>
  );
}
