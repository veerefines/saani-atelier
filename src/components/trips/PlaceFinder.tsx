'use client';

import { useState } from 'react';
import { api } from '@/lib/upload-client';
import TripIcon from './TripIcon';

export type Pick = { placeId: string } | { token: string };
type Found = { name: string; address: string; source: 'google' | 'osm'; rating?: number; url?: string; token: string };
type Result = { guide: { placeId: string; name: string; address: string }[]; found: Found[] };

/** Search real places: the Milano guide first, then Google Places or OpenStreetMap. Calls onPick with something the server can verify. */
export default function PlaceFinder({ onPick, cta = 'Add', near }: { onPick: (pick: Pick) => Promise<void>; cta?: string; near?: { lat: number; lng: number } }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy('search');
    try {
      setRes(await api<Result>('/api/trips/places/search', 'POST', { q, near: near && { lat: near.lat, lng: near.lng } }));
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy(null);
  };
  const choose = async (key: string, pick: Pick) => {
    setErr('');
    setBusy(key);
    try {
      await onPick(pick);
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy(null);
  };
  const empty = res && !res.guide.length && !res.found.length;

  return (
    <div className="tp-finder">
      <form onSubmit={search} className="tp-search">
        <input className="h-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a real place: a café, museum, shop…" maxLength={100} aria-label="Search for a place" />
        <button className="cn-btn primary" disabled={busy === 'search' || q.trim().length < 2}>
          {busy === 'search' ? 'Searching…' : 'Search'}
        </button>
      </form>
      {err && <p className="h-err">{err}</p>}
      {empty && <p className="tp-note">Nothing real found for that in Milano. Try another spelling.</p>}
      <ul className="tp-results">
        {res?.guide.map((g) => (
          <li key={g.placeId}>
            <span>
              <b>{g.name}</b> <em className="tp-tag guide">from your guide</em>
              <small>{g.address}</small>
            </span>
            <button className="cn-btn" disabled={busy !== null} onClick={() => choose(g.placeId, { placeId: g.placeId })}>
              {cta}
            </button>
          </li>
        ))}
        {res?.found.map((f) => (
          <li key={f.token}>
            <span>
              <b>{f.name}</b>
              <small>
                {f.rating ? <span className="tp-stars"><TripIcon name="star" size={12} /> {f.rating}</span> : null}
                {f.address}
              </small>
            </span>
            <button className="cn-btn" disabled={busy !== null} onClick={() => choose(f.token, { token: f.token })}>
              {cta}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
