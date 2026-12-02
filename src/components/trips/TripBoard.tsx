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
const first = (name: string) => name.split(' ')[0];
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
/** A steady colour per friend, so the same person always wears the same avatar. */
const hue = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const HOLD_MS = 320; // press this long on a card to pick it up
const HOLD_SLOP = 8; // px the finger may wander before it counts as a scroll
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

  // press and hold a card to lift it, then drag it up or down; the list reorders live and saves on release
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ id: string; ids: string[]; y: number; grab: number; saving: boolean } | null>(null);
  const dragging = useRef(false);
  dragging.current = !!drag && !drag.saving;
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const lifted = useRef(false); // swallows the tap that ends a drag, so it doesn't open the drawer
  const canDrag = !readOnly && today.length > 1;
  const shown = drag ? drag.ids.map((id) => today.find((x) => x.id === id)).filter((x): x is Stop => !!x) : today;
  const letGo = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  const hold = (e: React.PointerEvent<HTMLLIElement>, id: string) => {
    lifted.current = false;
    if (!canDrag || e.button !== 0 || drag) return;
    const li = e.currentTarget;
    const { pointerId, clientX: x, clientY: y } = e;
    letGo();
    press.current = {
      x, y,
      timer: window.setTimeout(() => {
        press.current = null;
        lifted.current = true;
        try { li.setPointerCapture(pointerId); } catch { /* pointer already gone */ }
        navigator.vibrate?.(12);
        setDrag({ id, ids: today.map((s) => s.id), y, grab: y - li.getBoundingClientRect().top, saving: false });
      }, HOLD_MS),
    };
  };
  const slide = (e: React.PointerEvent<HTMLElement>) => {
    // moving before the hold fires means she is scrolling, not dragging
    if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > HOLD_SLOP) letGo();
    if (!drag || drag.saving || !list.current) return;
    const others = [...list.current.querySelectorAll<HTMLElement>('[data-stop]')].filter((el) => el.dataset.stop !== drag.id);
    const at = others.filter((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 < e.clientY; }).length;
    const rest = drag.ids.filter((id) => id !== drag.id);
    setDrag({ ...drag, ids: [...rest.slice(0, at), drag.id, ...rest.slice(at)], y: e.clientY });
  };
  const drop = () => {
    letGo();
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
  // once a card is lifted the finger drags it, so stop the page scrolling under it
  const hasList = today.length > 0;
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const stop = (e: TouchEvent) => dragging.current && e.cancelable && e.preventDefault();
    el.addEventListener('touchmove', stop, { passive: false });
    return () => el.removeEventListener('touchmove', stop);
  }, [hasList, tab]);
  useEffect(() => letGo, []);
  const holdProps = (id: string): React.HTMLAttributes<HTMLLIElement> | undefined => canDrag ? {
    onPointerDown: (e) => hold(e, id),
    onPointerMove: slide,
    onPointerUp: drop,
    onPointerCancel: () => { letGo(); if (!drag?.saving) setDrag(null); },
    onContextMenu: (e) => e.preventDefault(), // a long press is a drag here, not the copy menu
    onClickCapture: (e) => { if (lifted.current) { lifted.current = false; e.stopPropagation(); e.preventDefault(); } },
  } : undefined;

  const addPlace = (pick: Pick) =>
    readOnly ? api(`/api/trips/${trip.id}/suggestions`, 'POST', { ...pick, note }).then(() => (setNote(''), reload())) : api(`/api/trips/${trip.id}/stops`, 'POST', { ...pick, day }).then(reload);

  const shared = friends.filter((f) => trip.sharedWith.includes(f.id));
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

      <section className="tp-addbar" aria-label={readOnly ? 'Suggest a place' : `Add a place to ${dayLabel(day)}`}>
        {readOnly && <input className="h-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Why it’s good (optional)" aria-label="Note for Saani" />}
        <PlaceFinder onPick={addPlace} cta={readOnly ? 'Suggest' : 'Add'} near={today[0] ?? stops[0]} />
      </section>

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
            <p className="tp-empty">Nothing planned for {dayLabel(day)} yet. Search above to add a place.</p>
          ) : (
            <ol ref={list} className={`tp-timeline${drag ? ' dragging' : ''}`}>
              {shown.map((s, i) => {
                const leg = !drag && legs.find((l) => l.from === s.id);
                return (
                  <Fragment key={s.id}>
                    <StopCard s={s} n={i + 1} colour={colour} details={details[s.id]} selected={open === s.id} lifted={drag?.id === s.id} hold={holdProps(s.id)} onOpen={() => setOpen(s.id)} />
                    {leg && i < shown.length - 1 && <LegBubble leg={leg} />}
                  </Fragment>
                );
              })}
            </ol>
          )}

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
          {shared.length > 0 && (
            <p className="tp-shared">
              <span className="tp-stack" aria-hidden="true">
                {shared.slice(0, 4).map((f) => <i key={f.id} style={{ '--hue': hue(f.id) } as React.CSSProperties}>{initials(f.name)}</i>)}
              </span>
              Shared with {shared.length === 1 ? first(shared[0].name) : `${shared.length} friends`}
            </p>
          )}
          <ul className="tp-friends" aria-label="Friends">
            {friends.map((f) => {
              const on = trip.sharedWith.includes(f.id);
              return (
                <li key={f.id}>
                  <button type="button" className="tp-friend" aria-pressed={on} onClick={() => toggleFriend(f.id)} style={{ '--hue': hue(f.id) } as React.CSSProperties}>
                    <i aria-hidden="true">{initials(f.name)}<span className="tp-friend-tick"><TripIcon name="check" size={11} /></span></i>
                    <span>{first(f.name)}<small>{on ? 'Can see' : 'Tap to share'}</small></span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!friends.length && <p className="tp-note">No friends to share with yet.</p>}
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
