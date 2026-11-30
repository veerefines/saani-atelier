'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/upload-client';
import type { Details } from '@/lib/place-details';
import type { Proposal } from '@/lib/trip-jelly';
import { photoSrc } from './StopCard';
import TripIcon, { kindIcon } from './TripIcon';

type Props = { tripId: string; day: string; dayLabel: (d: string) => string; onApplied: () => Promise<unknown> };
const OP = { add: 'Add', move: 'Move', remove: 'Drop' } as const;
const MAX_REFS = 12;

/** Jelly plans days for Saani: she proposes changes with photos and reasons, Saani picks what to keep. */
export default function JellyPanel({ tripId, day, dayLabel, onApplied }: Props) {
  const [ready, setReady] = useState(true);
  const [list, setList] = useState<Proposal[]>([]);
  const [brief, setBrief] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [off, setOff] = useState<Record<string, number[]>>({});
  const [details, setDetails] = useState<Record<string, Details>>({});

  const load = useCallback(
    () =>
      api<{ ready: boolean; proposals: Proposal[] }>(`/api/trips/${tripId}/jelly`, 'GET')
        .then((r) => { setReady(r.ready); setList(r.proposals); })
        .catch(() => undefined), // the planner works without her
    [tripId],
  );
  useEffect(() => { load(); }, [load]);

  const refs = list
    .flatMap((p) => p.changes.map((c, i) => (c.place ? `${p.id}:${i}` : '')))
    .filter((r) => r && !details[r])
    .slice(0, MAX_REFS)
    .join(',');
  useEffect(() => {
    if (!refs) return;
    api<{ details: Record<string, Details> }>(`/api/trips/${tripId}/details?refs=${refs}`, 'GET')
      .then((r) => setDetails((d) => ({ ...d, ...r.details })))
      .catch(() => undefined); // cards still show without photos
  }, [refs, tripId]);

  const ask = async () => {
    setErr('');
    setBusy(true);
    try {
      const r = await api<{ proposal: Proposal }>(`/api/trips/${tripId}/jelly`, 'POST', { brief, day });
      setList((l) => [r.proposal, ...l]);
      setBrief('');
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const act = async (p: Proposal, action: 'apply' | 'dismiss') => {
    setErr('');
    const skip = off[p.id] ?? [];
    try {
      await api(`/api/trips/${tripId}/proposals/${p.id}`, 'POST', { action, picks: p.changes.map((_, i) => i).filter((i) => !skip.includes(i)) });
      setList((l) => l.filter((x) => x.id !== p.id));
      if (action === 'apply') await onApplied();
    } catch (x) {
      setErr((x as Error).message);
      await load(); // a stale or handled plan drops off the list
    }
  };

  const toggle = (pid: string, i: number) =>
    setOff((o) => {
      const cur = o[pid] ?? [];
      return { ...o, [pid]: cur.includes(i) ? cur.filter((n) => n !== i) : [...cur, i] };
    });

  return (
    <section className="tp-jelly" aria-label="Plan with Jelly">
      <header className="tp-jelly-head">
        <span className="tp-jelly-face" aria-hidden="true"><TripIcon name="sparkle" size={22} /></span>
        <div>
          <h3>Plan with Jelly</h3>
          <small>She looks up real places, fixes clashes and plans up to three days from {dayLabel(day)}. Nothing changes until you apply.</small>
        </div>
      </header>
      {ready ? (
        <div className="tp-jelly-ask">
          <textarea value={brief} onChange={(e) => setBrief(e.target.value)} maxLength={300} rows={2} placeholder="Lots of food, a rooftop at sunset, nothing too early…" aria-label="What should Jelly plan for?" />
          <button type="button" className="cn-btn" disabled={busy} onClick={ask}>{busy ? 'Jelly is planning…' : <><TripIcon name="sparkle" size={16} /> Ask Jelly to plan</>}</button>
        </div>
      ) : (
        <p className="tp-note">Jelly is asleep until the assistant is switched on.</p>
      )}
      {err && <p className="h-err" role="alert">{err}</p>}

      {list.map((p) => {
        const skip = off[p.id] ?? [];
        const kept = p.changes.length - skip.length;
        const fixed = Math.max(0, p.before.length - p.after.length);
        return (
          <article key={p.id} className="tp-prop">
            <p className="tp-prop-sum">{p.summary}</p>
            <small className="tp-prop-meta">
              {p.days.map(dayLabel).join(' · ')}
              {p.brief ? ` · “${p.brief}”` : ''}
              {p.before.length ? ` · fixes ${fixed} of ${p.before.length} problem${p.before.length === 1 ? '' : 's'}` : ''}
            </small>
            {p.changes.length > 0 && (
              <ul className="tp-prop-list">
                {p.changes.map((c, i) => {
                  const d = details[`${p.id}:${i}`];
                  const img = photoSrc(d);
                  const name = c.place?.name ?? c.stopName ?? '';
                  const icon = c.op === 'add' ? kindIcon(c.category) : c.op === 'move' ? 'swap' : 'minus';
                  const when = [c.day ? dayLabel(c.day) : '', c.time, c.minutes ? `${c.minutes} min` : '', d?.rating ? `${d.rating.toFixed(1)} stars${d.count ? ` (${d.count.toLocaleString('en-GB')})` : ''}` : ''].filter(Boolean).join(' · ');
                  return (
                    <li key={i} className={`${c.op}${skip.includes(i) ? ' off' : ''}`}>
                      <label>
                        <input type="checkbox" checked={!skip.includes(i)} onChange={() => toggle(p.id, i)} aria-label={`Keep: ${OP[c.op]} ${name}`} />
                        <span className="tp-prop-thumb">{img ? <img src={img} alt="" loading="lazy" width={64} height={64} /> : <span aria-hidden="true"><TripIcon name={icon} size={24} /></span>}</span>
                        <span className="tp-prop-body">
                          <b><em className={`tp-op ${c.op}`}>{OP[c.op]}</em> {name}</b>
                          {when && <small>{when}</small>}
                          {c.why && <small className="tp-prop-why">{c.why}</small>}
                          {c.tip && <small className="tp-card2-tip"><TripIcon name="bulb" size={13} /> {c.tip}</small>}
                          {d?.summary && <small className="tp-prop-why">{d.summary}</small>}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {p.after.length > 0 && (
              <ul className="tp-prop-left" aria-label="Still to check after these changes">
                {p.after.map((x, k) => <li key={k}><TripIcon name="alert" size={14} /> {x.kind === 'budget' ? '' : `${dayLabel(x.day)}: `}{x.message}</li>)}
              </ul>
            )}
            <div className="tp-prop-actions">
              {p.changes.length > 0 && (
                <button type="button" className="cn-btn" disabled={!kept} onClick={() => act(p, 'apply')}>
                  Apply {kept === p.changes.length ? 'all' : kept} change{kept === 1 ? '' : 's'}
                </button>
              )}
              <button type="button" className="cn-btn ghost" onClick={() => act(p, 'dismiss')}>Keep my plan</button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
