'use client';

import { useEffect, useRef, useState } from 'react';
import type { Details } from '@/lib/place-details';
import { CATEGORIES, type Stop } from '@/lib/trips-model';
import { photoSrc } from './StopCard';
import TripIcon, { kindIcon } from './TripIcon';

const https = (u?: string) => (u && /^https:\/\//.test(u) ? u : undefined);
const mapsUrl = (s: Stop) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name)}%20${s.lat},${s.lng}`;
const dirUrl = (s: Stop) => `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}&travelmode=transit`;
const SOURCE: Record<string, string> = { guide: 'from your guide', event: 'event', google: 'Google', osm: 'OpenStreetMap' };

type Props = {
  s: Stop; n: number; colour: string; details?: Details; readOnly: boolean;
  canMove?: { up: boolean; down: boolean }; onMove: (dir: -1 | 1) => void;
  onClose: () => void; onSave: (patch: Record<string, unknown>) => void; onDelete: () => void;
};

/** Everything about one stop: photos, what people say, hours, how to get there, and her plan for it. */
export default function StopDrawer({ s, n, colour, details, readOnly, canMove, onMove, onClose, onSave, onDelete }: Props) {
  const [note, setNote] = useState(s.note);
  const [cost, setCost] = useState(s.cost ? String(s.cost) : '');
  const [tip, setTip] = useState(s.tip ?? '');
  const box = useRef<HTMLElement>(null);
  const photos = details?.photos ?? [];
  const site = https(details?.website);

  useEffect(() => {
    box.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  return (
    <div className="tp-sheet-back" onClick={onClose}>
      <aside ref={box} tabIndex={-1} className="tp-sheet" role="dialog" aria-modal="true" aria-label={s.name} style={{ '--day': colour } as React.CSSProperties} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="tp-sheet-x" aria-label="Close" onClick={onClose}><TripIcon name="close" /></button>
        {photos.length > 0 ? (
          <div className="tp-gallery">
            {photos.map((p, i) => (
              <figure key={i}>
                <img src={photoSrc(details, i)} alt={i === 0 ? s.name : ''} loading={i ? 'lazy' : 'eager'} />
                <figcaption>{https(p.creditUrl) ? <a href={p.creditUrl} target="_blank" rel="noopener noreferrer">© {p.credit}</a> : `© ${p.credit}`}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="tp-gallery-empty"><TripIcon name={kindIcon(s.category)} size={48} /></div>
        )}

        <header className="tp-sheet-head">
          <span className="tp-badge big" aria-hidden="true">{n}</span>
          <div>
            <h2>{s.name}</h2>
            <small>{s.address} · {SOURCE[s.source]}</small>
          </div>
        </header>

        {details?.rating ? (
          <p className="tp-rating">
            <b><TripIcon name="star" size={16} /> {details.rating.toFixed(1)}</b> {details.count ? `${details.count.toLocaleString('en-GB')} reviews` : ''} {details.price ? `· ${'€'.repeat(details.price)}` : ''}
          </p>
        ) : null}
        {details?.summary && <p className="tp-summary">{details.summary}</p>}

        <div className="tp-sheet-actions">
          <a className="cn-btn" href={dirUrl(s)} target="_blank" rel="noopener noreferrer"><TripIcon name="directions" /> Directions</a>
          <a className="cn-btn ghost" href={https(details?.mapsUrl) ?? mapsUrl(s)} target="_blank" rel="noopener noreferrer"><TripIcon name="map" /> Google Maps</a>
          {site && <a className="cn-btn ghost" href={site} target="_blank" rel="noopener noreferrer"><TripIcon name="arrow" /> Website</a>}
          {!readOnly && canMove && (
            <>
              <button type="button" className="cn-btn ghost" aria-label="Move earlier" disabled={!canMove.up} onClick={() => onMove(-1)}><TripIcon name="up" /> Earlier</button>
              <button type="button" className="cn-btn ghost" aria-label="Move later" disabled={!canMove.down} onClick={() => onMove(1)}><TripIcon name="down" /> Later</button>
            </>
          )}
        </div>

        {!readOnly && (
          <section className="tp-edit" aria-label="Your plan for this stop">
            <label>Time<input type="time" value={s.time ?? ''} onChange={(e) => onSave({ time: e.target.value })} /></label>
            <label>Minutes<input type="number" min={5} max={720} step={5} value={s.minutes ?? ''} onChange={(e) => onSave({ minutes: e.target.value })} /></label>
            <label>Cost €<input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} onBlur={() => Number(cost || 0) !== s.cost && onSave({ cost: cost || 0 })} /></label>
            <label>Kind
              <select value={s.category ?? ''} onChange={(e) => onSave({ category: e.target.value })}>
                <option value="">—</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="tp-check"><input type="checkbox" checked={!!s.outdoor} onChange={(e) => onSave({ outdoor: e.target.checked })} /> Outdoors</label>
            <label className="wide">Note<input maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== s.note && onSave({ note })} /></label>
            <label className="wide">Tip<input maxLength={200} value={tip} placeholder="Go before 10, the queue gets long" onChange={(e) => setTip(e.target.value)} onBlur={() => tip !== (s.tip ?? '') && onSave({ tip })} /></label>
          </section>
        )}
        {readOnly && (s.note || s.tip) && <p className="tp-summary">{[s.note, s.tip].filter(Boolean).join(' · ')}</p>}

        {details?.hours?.length ? (
          <details className="tp-hours">
            <summary>Opening hours</summary>
            <ul>{details.hours.map((h) => <li key={h}>{h}</li>)}</ul>
          </details>
        ) : null}

        {details?.reviews.length ? (
          <section className="tp-reviews" aria-label="Reviews">
            <h3>What people say</h3>
            {details.reviews.map((r, i) => (
              <blockquote key={i}>
                <p>{r.text}</p>
                <footer><b>{r.rating}/5</b> {r.author}{r.when ? ` · ${r.when}` : ''}</footer>
              </blockquote>
            ))}
          </section>
        ) : null}

        {!readOnly && <button type="button" className="cn-btn danger tp-remove" onClick={onDelete}>Remove from the plan</button>}
      </aside>
    </div>
  );
}
