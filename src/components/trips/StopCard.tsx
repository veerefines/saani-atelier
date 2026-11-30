'use client';

import type { Details } from '@/lib/place-details';
import type { Stop } from '@/lib/trips-model';

export type LegView = { mode: 'walk' | 'transit' | 'taxi'; minutes: number; km: number; cost: number; why: string };

export const DAY_COLOURS = ['#f5a524', '#2f6fb0', '#ff5a3c', '#1f8a4c', '#7b4bb8'];
export const dayColour = (i: number) => DAY_COLOURS[((i % DAY_COLOURS.length) + DAY_COLOURS.length) % DAY_COLOURS.length];
export const photoSrc = (d: Details | undefined, i = 0) => (d && d.photos.length > i ? `/api/trips/photo?k=${encodeURIComponent(d.key)}&i=${i}` : '');
export const KIND_ICON: Record<string, string> = { food: '🍝', coffee: '☕', sight: '🏛️', museum: '🖼️', park: '🌳', shop: '🛍️', night: '🍸', other: '📍' };
const LEG_ICON = { walk: '🚶', transit: '🚇', taxi: '🚕' } as const;
const price = (n?: number) => (n ? '€'.repeat(n) : '');

/** One stop on the day: photo, number, rating, time. Opens the drawer. */
export function StopCard({ s, n, colour, details, selected, warn, onOpen }: { s: Stop; n: number; colour: string; details?: Details; selected: boolean; warn?: string; onOpen: () => void }) {
  const img = photoSrc(details);
  const meta = [s.time, s.minutes ? `${s.minutes} min` : '', s.cost ? `€${s.cost}` : ''].filter(Boolean).join(' · ');
  return (
    <li>
      <button type="button" className={`tp-card2${selected ? ' on' : ''}`} style={{ '--day': colour } as React.CSSProperties} onClick={onOpen} aria-label={`${n}. ${s.name}, open details`}>
        <span className="tp-thumb">
          {img ? <img src={img} alt="" loading="lazy" width={96} height={96} /> : <span className="tp-thumb-icon" aria-hidden="true">{KIND_ICON[s.category ?? 'other']}</span>}
          <span className="tp-badge" aria-hidden="true">{n}</span>
        </span>
        <span className="tp-card2-body">
          <b>{s.name}</b>
          <span className="tp-card2-line">
            {details?.rating ? <span className="tp-stars">★ {details.rating.toFixed(1)}{details.count ? <small> ({details.count.toLocaleString('en-GB')})</small> : null}</span> : null}
            {price(details?.price) && <span>{price(details?.price)}</span>}
            {s.category && <span className="tp-chip">{KIND_ICON[s.category]} {s.category}</span>}
            {s.outdoor && <span className="tp-chip">outdoors</span>}
          </span>
          {meta && <small className="tp-card2-meta">{meta}</small>}
          {(s.tip || details?.summary) && <small className="tp-card2-tip">{s.tip || details?.summary}</small>}
          {warn && <small className="tp-card2-warn">⚠️ {warn}</small>}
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
        {LEG_ICON[leg.mode]} {leg.minutes} min{leg.cost ? ` · €${leg.cost < 10 ? leg.cost.toFixed(2) : Math.round(leg.cost)}` : ''}
      </span>
      <small>{leg.why}</small>
    </li>
  );
}
