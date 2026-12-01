'use client';

import { useEffect, useRef, useState } from 'react';
import type { Details } from '@/lib/place-details';
import { photoSrc } from './StopCard';
import TripIcon from './TripIcon';

const https = (u?: string) => (u && /^https:\/\//.test(u) ? u : undefined);

type Photo = { i: number; credit: string; creditUrl?: string };

/** Scroll a snap strip to one photo. */
const goTo = (strip: HTMLElement | null, i: number, smooth = true) => {
  const el = strip?.children[i] as HTMLElement | undefined;
  if (strip && el) strip.scrollTo({ left: el.offsetLeft - strip.offsetLeft, behavior: smooth ? 'smooth' : 'auto' });
};

/** The index of the photo that is mostly in view. */
const inView = (strip: HTMLElement) => {
  const kids = [...strip.children] as HTMLElement[];
  const mid = strip.scrollLeft + strip.clientWidth / 2;
  const at = kids.findIndex((k) => k.offsetLeft - strip.offsetLeft + k.offsetWidth > mid);
  return at < 0 ? kids.length - 1 : at;
};

type StripProps = { photos: Photo[]; details: Details; name: string; at: number; setAt: (i: number) => void; big?: boolean; onOpen?: (i: number) => void };

function Strip({ photos, details, name, at, setAt, big, onOpen }: StripProps) {
  const strip = useRef<HTMLDivElement>(null);
  const start = useRef(at);
  useEffect(() => {
    if (big) goTo(strip.current, start.current, false); // the viewer opens on the photo she tapped
  }, [big]);
  const many = photos.length > 1;
  return (
    <div className={big ? 'tp-viewer-strip' : 'tp-gallery-wrap'}>
      <div ref={strip} className="tp-gallery" onScroll={(e) => setAt(inView(e.currentTarget))}>
        {photos.map((p, k) => (
          <figure key={p.i}>
            {onOpen ? (
              <button type="button" className="tp-gallery-open" aria-label={`Photo ${k + 1} of ${photos.length}, view larger`} onClick={() => onOpen(k)}>
                <img src={photoSrc(details, p.i)} alt={k === 0 ? name : ''} loading={k ? 'lazy' : 'eager'} />
              </button>
            ) : (
              <img src={photoSrc(details, p.i)} alt={`${name}, photo ${k + 1}`} loading="lazy" />
            )}
            <figcaption>{https(p.creditUrl) ? <a href={p.creditUrl} target="_blank" rel="noopener noreferrer">© {p.credit}</a> : `© ${p.credit}`}</figcaption>
          </figure>
        ))}
      </div>
      {many && (
        <>
          <button type="button" className="tp-gallery-nav prev" aria-label="Previous photo" disabled={at === 0} onClick={() => goTo(strip.current, at - 1)}><TripIcon name="back" size={18} /></button>
          <button type="button" className="tp-gallery-nav next" aria-label="Next photo" disabled={at === photos.length - 1} onClick={() => goTo(strip.current, at + 1)}><TripIcon name="arrow" size={18} /></button>
          <span className="tp-gallery-count" aria-live="polite">{at + 1} / {photos.length}</span>
        </>
      )}
    </div>
  );
}

/** Every photo of a place: a swipeable strip in the drawer, and a full-screen viewer on tap. */
export default function StopGallery({ details, name, fallback }: { details?: Details; name: string; fallback: React.ReactNode }) {
  const [broken, setBroken] = useState<number[]>([]);
  const [at, setAt] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const photos: Photo[] = (details?.photos ?? []).map((p, i) => ({ ...p, i })).filter((p) => !broken.includes(p.i));

  useEffect(() => {
    if (viewer === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation(); // close the viewer, not the drawer under it
      setViewer(null);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [viewer]);

  if (!details || !photos.length) return <>{fallback}</>;
  // a photo that will not load drops out of the strip instead of leaving a grey hole
  const onError = (e: React.SyntheticEvent<HTMLDivElement>) => {
    const img = e.target as HTMLElement;
    if (!(img instanceof HTMLImageElement)) return;
    const i = Number(new URL(img.src, location.href).searchParams.get('i'));
    if (Number.isInteger(i)) setBroken((b) => (b.includes(i) ? b : [...b, i]));
  };

  return (
    <div className="tp-photos" onErrorCapture={onError}>
      <Strip photos={photos} details={details} name={name} at={Math.min(at, photos.length - 1)} setAt={setAt} onOpen={setViewer} />
      {viewer !== null && (
        <div className="tp-viewer" role="dialog" aria-modal="true" aria-label={`${name} photos`} onClick={(e) => e.target === e.currentTarget && setViewer(null)}>
          <button type="button" className="tp-viewer-x" aria-label="Close photos" onClick={() => setViewer(null)} autoFocus><TripIcon name="close" /></button>
          <Strip photos={photos} details={details} name={name} at={Math.min(viewer, photos.length - 1)} setAt={setViewer} big />
        </div>
      )}
    </div>
  );
}
