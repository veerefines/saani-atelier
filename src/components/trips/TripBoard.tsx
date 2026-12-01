'use client';

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/upload-client';
import type { Details } from '@/lib/place-details';
import { checkPlan, dayList, sortDay, stopsCost, type Stop, type Suggestion, type Trip } from '@/lib/trips-model';
import PlaceFinder, { type Pick } from './PlaceFinder';
import { StopCard, LegBubble, dayColour, type LegView } from './StopCard';
import StopDrawer from './StopDrawer';
import JellyPanel from './JellyPanel';
import TripTips from './TripTips';
import TripIcon, { ISSUE_ICON, weatherIcon, type IconName } from './TripIcon';
import TripBudget from './TripBudget';
import { useJelly } from '@/components/jelly/bus';

const ISSUE_PREVIEW = 3;
const TripMap = dynamic(() => import('./TripMap'), { ssr: false, loading: () => <div className="tp-map" /> });

type Friend = { id: string; name: string };
export type TripData = { trip: Trip; stops: Stop[]; suggestions: Suggestion[]; friends: Friend[] };
type Weather = { max: number; min: number; desc: string; icon: string; rainChance: number; rain: boolean; sunset?: string };
export type MapLeg = LegView & { from: string; to: string; path?: [number, number][] };
type World = { weather: Record<string, Weather>; legs: MapLeg[] };

const MAX_REFS = 12;
type Tab = 'plan' | 'budget' | 'friends';
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** One trip: hero, day chips with weather, photo stop cards with how to get between them, a live map, sharing. */
export default function TripBoard({ initial, readOnly }: { initial: TripData; readOnly: boolean }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const { trip, stops, suggestions, friends } = data;
  const days = useMemo(() => dayList(trip.startDate, trip.endDate), [trip]);
  const [day, setDay] = useState(days[0]);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [world, setWorld] = useState<World>({ weather: {}, legs: [] });
  const [details, setDetails] = useState<Record<string, Details>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('plan');
  const [jelly, setJelly] = useState(false);
  const [allIssues, setAllIssues] = useState(false);

  const colour = dayColour(days.indexOf(day));
  const today = useMemo(() => sortDay(stops.filter((s) => s.day === day)), [stops, day]);
  // the open day's problems first, so the short list is about what she is looking at
  // The same warning on several days reads as one line ("Sat 5 Dec, Sun 6 Dec: No lunch…"), current day first.
  const issues = useMemo(() => {
    const groups = new Map<string, { kind: string; message: string; days: string[] }>();
    checkPlan(trip, stops, world.weather).forEach((i) => {
      const key = `${i.kind}|${i.message}`;
      const g = groups.get(key) ?? { kind: i.kind, message: i.message, days: [] };
      if (i.day && !g.days.includes(i.day)) g.days = [...g.days, i.day];
      groups.set(key, g);
    });
    return [...groups.values()].sort((a, b) => Number(!a.days.includes(day)) - Number(!b.days.includes(day)));
  }, [trip, stops, world.weather, day]);
  const shownIssues = allIssues ? issues : issues.slice(0, ISSUE_PREVIEW);
  const legs = useMemo(() => world.legs.filter((l) => today.some((s) => s.id === l.from)), [world.legs, today]);
  const spent = stopsCost(stops);
  const opened = today.find((s) => s.id === open) ?? null;
  const weather = world.weather[day];

  useEffect(() => {
    api<World>(`/api/trips/${trip.id}/world`, 'GET').then(setWorld).catch(() => undefined); // weather and routes are extras
  }, [trip.id, stops]);

  const missing = today.map((s) => s.id).filter((id) => !details[id]).slice(0, MAX_REFS).join(',');
  useEffect(() => {
    if (!missing) return;
    api<{ details: Record<string, Details> }>(`/api/trips/${trip.id}/details?refs=${missing}`, 'GET')
      .then((r) => setDetails((d) => ({ ...d, ...r.details })))
      .catch(() => undefined); // cards still show without photos
  }, [missing, trip.id]);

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

  // stops swap places, the day's times stay put: the server hands each slot's time to whoever lands in it
  const reorder = (ids: string[]) => run(() => api(`/api/trips/${trip.id}/stops/reorder`, 'POST', { day, ids }));
  const move = (s: Stop, dir: -1 | 1) => {
    const ids = today.map((x) => x.id);
    const i = ids.indexOf(s.id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    return reorder(ids);
  };

  // drag a stop by its grip; the list reorders live and saves on release
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ id: string; ids: string[]; y: number; grab: number; saving: boolean } | null>(null);
  const shown = drag ? drag.ids.map((id) => today.find((x) => x.id === id)).filter((x): x is Stop => !!x) : today;
  const grab = (e: React.PointerEvent<HTMLElement>, id: string) => {
    if (e.button !== 0 || drag) return;
    const li = e.currentTarget.closest('li');
    if (!li) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ id, ids: today.map((x) => x.id), y: e.clientY, grab: e.clientY - li.getBoundingClientRect().top, saving: false });
  };
  const slide = (e: React.PointerEvent<HTMLElement>) => {
    if (!drag || drag.saving || !list.current) return;
    const others = [...list.current.querySelectorAll<HTMLElement>('[data-stop]')].filter((el) => el.dataset.stop !== drag.id);
    const at = others.filter((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 < e.clientY; }).length;
    const rest = drag.ids.filter((id) => id !== drag.id);
    setDrag({ ...drag, ids: [...rest.slice(0, at), drag.id, ...rest.slice(at)], y: e.clientY });
  };
  const drop = () => {
    if (!drag || drag.saving) return;
    if (drag.ids.every((id, i) => id === today[i]?.id)) return setDrag(null);
    setDrag({ ...drag, saving: true });
    reorder(drag.ids).finally(() => setDrag(null)); // keep the new order on screen until the saved one arrives
  };
  useLayoutEffect(() => {
    const el = drag && list.current?.querySelector<HTMLElement>(`[data-stop="${drag.id}"]`);
    if (!drag || !el || !list.current) return;
    // follow the finger: offset from where the card sits in the list now
    el.style.transform = drag.saving ? '' : `translateY(${drag.y - drag.grab - list.current.getBoundingClientRect().top - el.offsetTop}px)`;
    return () => { el.style.transform = ''; };
  }, [drag]);

  const addPlace = (pick: Pick) =>
    readOnly ? api(`/api/trips/${trip.id}/suggestions`, 'POST', { ...pick, note }).then(() => (setNote(''), reload())) : api(`/api/trips/${trip.id}/stops`, 'POST', { ...pick, day }).then(reload);

  const toggleFriend = (id: string) =>
    run(() => api(`/api/trips/${trip.id}`, 'PATCH', { sharedWith: trip.sharedWith.includes(id) ? trip.sharedWith.filter((f) => f !== id) : [...trip.sharedWith, id] }));

  const closeDrawer = useCallback(() => setOpen(null), []);
  // tapping the Jelly mascot on this page opens her trip planner
  const toggleJelly = useCallback(() => setJelly((j) => !j), []);
  useJelly('trip:jelly', toggleJelly);
  useEffect(() => {
    if (!jelly) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setJelly(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [jelly]);
  const legCost = world.legs.reduce((n, l) => n + l.cost, 0);
  const tabs: [Tab, string, IconName][] = [['plan', 'Plan', 'route'], ['budget', 'Budget', 'wallet'], ['friends', readOnly ? 'Suggestions' : 'Friends', 'share']];
  const budgetPct = trip.budget ? Math.min(100, Math.round((spent / trip.budget) * 100)) : 0;
  const u = opened ? today.indexOf(opened) : -1;

  return (
    <div className="tp-board">
      {err && <p className="h-err" role="alert">{err}</p>}

      <section className="tp-hero" aria-label="Trip at a glance">
        <div className="tp-stat"><small>When</small><b>{dayLabel(trip.startDate)} – {dayLabel(trip.endDate)}</b></div>
        <div className="tp-stat"><small>Stops</small><b>{stops.length}</b></div>
        <div className="tp-stat">
          <small>Spent</small>
          <b>€{Math.round(spent)}{trip.budget ? <small> of €{Math.round(trip.budget)}</small> : null}</b>
          {trip.budget ? <span className="tp-bar" aria-hidden="true"><i style={{ width: `${budgetPct}%` }} className={spent > trip.budget ? 'over' : ''} /></span> : null}
        </div>
        <a className="cn-btn ghost tp-ics" href={`/api/trips/${trip.id}/ics`}><TripIcon name="calendar" size={16} /> Add to calendar</a>
      </section>

      <nav className="tp-tabs" aria-label="Trip sections">
        {tabs.map(([k, label, icon]) => (
          <button key={k} type="button" aria-current={tab === k ? 'page' : undefined} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            <TripIcon name={icon} size={16} /> {label}
            {k === 'friends' && suggestions.length > 0 && <small className="tp-count">{suggestions.length}</small>}
          </button>
        ))}
      </nav>

      {tab === 'plan' && <>
      <div className="tp-chips" role="tablist" aria-label="Days">
        {days.map((d, i) => {
          const w = world.weather[d];
          const n = stops.filter((s) => s.day === d).length;
          return (
            <button key={d} role="tab" aria-selected={d === day} className={d === day ? 'on' : ''} style={{ '--day': dayColour(i) } as React.CSSProperties} onClick={() => { setDay(d); setOpen(null); }}>
              <span className="tp-chip-day">Day {i + 1}</span>
              <b>{dayLabel(d)}</b>
              <small>{w ? <><TripIcon name={weatherIcon(w)} size={13} /> {w.max}°/{w.min}°</> : '—'} · {n} stop{n === 1 ? '' : 's'}</small>
            </button>
          );
        })}
      </div>

      {issues.length > 0 && (
        <ul className="tp-issues" aria-label="Things to check">
          {shownIssues.map((i, k) => (
            <li key={k} className={i.kind}>
              <TripIcon name={ISSUE_ICON[i.kind] ?? 'alert'} size={15} /> {i.kind === 'budget' || !i.days.length ? '' : `${i.days.map(dayLabel).join(', ')}: `}{i.message}
            </li>
          ))}
          {issues.length > ISSUE_PREVIEW && (
            <li className="tp-issues-more">
              <button type="button" aria-expanded={allIssues} onClick={() => setAllIssues((v) => !v)}>
                {allIssues ? 'Show fewer' : `Show ${issues.length - ISSUE_PREVIEW} more`}
              </button>
            </li>
          )}
        </ul>
      )}

      <div className="tp-cols">
        <div className="tp-plan">
          {weather && (
            <p className="tp-forecast">
              <TripIcon name={weatherIcon(weather)} size={16} /> {weather.desc}, {weather.max}° · {weather.rainChance}% rain{weather.sunset ? ` · sunset ${weather.sunset}` : ''}
            </p>
          )}
          {today.length === 0 ? (
            <p className="tp-empty">Nothing planned for {dayLabel(day)} yet. Search below to add a place.</p>
          ) : (
            <ol ref={list} className={`tp-timeline${drag ? ' dragging' : ''}`}>
              {shown.map((s, i) => {
                const leg = !drag && legs.find((l) => l.from === s.id);
                const grip = !readOnly && today.length > 1 && (
                  <button type="button" className="tp-grip" aria-label={`Move ${s.name}: drag, or use the arrow keys`}
                    onPointerDown={(e) => grab(e, s.id)} onPointerMove={slide} onPointerUp={drop} onPointerCancel={() => setDrag(null)}
                    onKeyDown={(e) => { const dir = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (dir) { e.preventDefault(); move(s, dir); } }}>
                    <TripIcon name="grip" size={20} />
                  </button>
                );
                return (
                  <Fragment key={s.id}>
                    <StopCard s={s} n={i + 1} colour={colour} details={details[s.id]} selected={open === s.id} lifted={drag?.id === s.id} grip={grip || undefined} onOpen={() => setOpen(s.id)} />
                    {leg && i < shown.length - 1 && <LegBubble leg={leg} />}
                  </Fragment>
                );
              })}
            </ol>
          )}

          <h3 className="tp-h">{readOnly ? 'Suggest a place' : `Add to ${dayLabel(day)}`}</h3>
          {readOnly && <input className="h-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Why it’s good (optional)" aria-label="Note for Saani" />}
          <PlaceFinder onPick={addPlace} cta={readOnly ? 'Suggest' : 'Add'} near={today[0] ?? stops[0]} />
        </div>
        <div className="tp-map-col">
          <TripMap stops={today} legs={legs} colour={colour} details={details} selected={open} onSelect={setOpen} />
        </div>
      </div>
      </>}

      {tab === 'budget' && <TripBudget trip={trip} stops={stops} days={days} legCost={legCost} dayLabel={dayLabel} />}
      {tab === 'budget' && <TripTips stops={stops} weather={world.weather} legs={world.legs} dayLabel={dayLabel} />}

      {tab === 'friends' && (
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

      {tab === 'friends' && !readOnly && (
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

      {!readOnly && (
        <>
          <div id="tp-jelly-pop" className="tp-jelly-pop" role="dialog" aria-label="Plan with Jelly" hidden={!jelly}>
            <button type="button" className="tp-jelly-close" onClick={() => setJelly(false)} aria-label="Close Jelly's planner">
              <TripIcon name="close" size={18} />
            </button>
            <JellyPanel tripId={trip.id} day={day} stops={stops} dayLabel={dayLabel} onApplied={reload} />
          </div>
        </>
      )}

      {opened && (
        <StopDrawer
          key={opened.id + opened.updatedAt}
          s={opened}
          n={today.indexOf(opened) + 1}
          colour={colour}
          details={details[opened.id]}
          readOnly={readOnly}
          canMove={{ up: u > 0, down: u < today.length - 1 }}
          onMove={(dir) => move(opened, dir)}
          onClose={closeDrawer}
          onSave={(p) => run(() => api(`/api/trips/${trip.id}/stops/${opened.id}`, 'PATCH', p))}
          onDelete={() => { setOpen(null); run(() => api(`/api/trips/${trip.id}/stops/${opened.id}`, 'DELETE')); }}
        />
      )}
    </div>
  );
}
