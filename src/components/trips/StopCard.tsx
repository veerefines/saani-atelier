'use client';

import { useState } from 'react';
import type { Details } from '@/lib/place-details';
import type { Stop } from '@/lib/trips-model';
import TripIcon, { kindIcon } from './TripIcon';

export type LegView = { mode: 'walk' | 'transit' | 'taxi'; minutes: number; km: number; cost: number; why: string };

export const DAY_COLOURS = ['#f5a524', '#2f6fb0', '#ff5a3c', '#1f8a4c', '#7b4bb8'];
export const dayColour = (i: number) => DAY_COLOURS[((i % DAY_COLOURS.length) + DAY_COLOURS.length) % DAY_COLOURS.length];
export const photoSrc = (d: Details | undefined, i = 0) => (d && d.photos.length > i ? `/api/trips/photo?k=${encodeURIComponent(d.key)}&i=${i}` : '');
const price = (n?: number) => (n ? '€'.repeat(n) : '');

/** One stop on the day: photo, number, rating, time. Opens the drawer. */
export function StopCard({ s, n, colour, details, selected, warn, lifted, hold, onOpen }: { s: Stop; n: number; colour: string; details?: Details; selected: boolean; warn?: string; lifted?: boolean; hold?: React.HTMLAttributes<HTMLLIElement>; onOpen: () => void }) {
  const [failed, setFailed] = useState(''); // the photo url that would not load
  const src = photoSrc(details);
  const img = src === failed ? '' : src;
  const meta = [s.time, s.minutes ? `${s.minutes} min` : '', s.cost ? `€${s.cost}` : ''].filter(Boolean).join(' · ');
  return (
    <li data-stop={s.id} className={lifted ? 'tp-lifted' : undefined} {...hold}>
      <button type="button" className={`tp-card2${selected ? ' on' : ''}`} style={{ '--day': colour } as React.CSSProperties} onClick={onOpen} aria-label={`${n}. ${s.name}, open details`}>
        <span className={`tp-thumb${img ? '' : ' no-photo'}`}>
          {img ? <img src={img} alt="" loading="lazy" width={96} height={96} onError={() => setFailed(img)} /> : <span className="tp-thumb-icon"><TripIcon name={kindIcon(s.category)} size={28} /></span>}
          <span className="tp-badge" aria-hidden="true">{n}</span>
        </span>
        <span className="tp-card2-body">
          <b>{s.name}</b>
          <span className="tp-card2-line">
            {details?.rating ? <span className="tp-stars"><TripIcon name="star" size={14} /> {details.rating.toFixed(1)}{details.count ? <small> ({details.count.toLocaleString('en-GB')})</small> : null}</span> : null}
            {price(details?.price) && <span>{price(details?.price)}</span>}
            {s.category && <span className="tp-chip"><TripIcon name={kindIcon(s.category)} size={13} /> {s.category}</span>}
            {s.outdoor && <span className="tp-chip">outdoors</span>}
          </span>
          {meta && <small className="tp-card2-meta">{s.time && <TripIcon name="clock" size={13} />}{meta}</small>}
          {(s.tip || details?.summary) && <small className="tp-card2-tip">{s.tip || details?.summary}</small>}
          {warn && <small className="tp-card2-warn"><TripIcon name="alert" size={14} /> {warn}</small>}
        </span>
      </button>
    </li>
  );
}

/** How to get to the next stop, as a little time bubble between cards. */
export function LegBubble({ leg }: { leg: LegView }) {
  return (
    <li className={`tp-leg ${leg.mode}`} aria-label={`${leg.minutes} minutes by ${leg.mode}`}>
      <span className="tp-leg-pill">
        <TripIcon name={leg.mode} size={14} /> {leg.minutes} min{leg.cost ? ` · €${leg.cost < 10 ? leg.cost.toFixed(2) : Math.round(leg.cost)}` : ''}
      </span>
      <small>{leg.why}</small>
    </li>
  );
}
