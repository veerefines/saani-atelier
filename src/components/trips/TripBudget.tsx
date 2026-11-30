'use client';

import type { Stop, Trip } from '@/lib/trips-model';
import TripIcon, { kindIcon } from './TripIcon';
import { dayColour } from './StopCard';

/** A conic-gradient ring: one slice per kind, in order. */
const donut = (parts: [string, number][], total: number) => {
  let at = 0;
  const stops = parts.map(([, n], i) => { const from = at; at += (n / total) * 100; return `${dayColour(i)} ${from}% ${at}%`; });
  return `conic-gradient(${stops.join(', ')})`;
};

type Props = { trip: Trip; stops: Stop[]; days: string[]; legCost: number; dayLabel: (d: string) => string };

const euro = (n: number) => `€${Math.round(n).toLocaleString('en-GB')}`;
const TOP_COSTS = 5;

/** Where the money goes: against the budget, by day, by kind of place, and the biggest single costs. */
export default function TripBudget({ trip, stops, days, legCost, dayLabel }: Props) {
  const spent = stops.reduce((n, s) => n + s.cost, 0);
  const left = trip.budget - spent;
  const pct = trip.budget ? Math.min(100, (spent / trip.budget) * 100) : 0;
  const byDay = days.map((d, i) => ({ d, i, total: stops.filter((s) => s.day === d).reduce((n, s) => n + s.cost, 0) }));
  const dayMax = Math.max(1, ...byDay.map((x) => x.total));
  const kinds = new Map<string, number>();
  for (const s of stops) if (s.cost) kinds.set(s.category ?? 'other', (kinds.get(s.category ?? 'other') ?? 0) + s.cost);
  const byKind = [...kinds].sort((a, b) => b[1] - a[1]);
  const top = stops.filter((s) => s.cost > 0).sort((a, b) => b.cost - a.cost).slice(0, TOP_COSTS);

  return (
    <div className="tp-budget">
      <section className="tp-bud-total" aria-label="Budget">
        <small>Planned so far</small>
        <b>{euro(spent)}</b>
        {trip.budget ? (
          <>
            <span className="tp-bar big" aria-hidden="true"><i style={{ width: `${pct}%` }} className={left < 0 ? 'over' : ''} /></span>
            <p className={left < 0 ? 'tp-bud-over' : ''}>{left < 0 ? `${euro(-left)} over the ${euro(trip.budget)} budget` : `${euro(left)} left of ${euro(trip.budget)}`}</p>
          </>
        ) : (
          <p>No budget set for this trip.</p>
        )}
        {legCost > 0 && <p className="tp-note"><TripIcon name="transit" size={14} /> Plus about {euro(legCost)} getting between places.</p>}
      </section>

      <section className="tp-bud-card" aria-label="By day">
        <h3 className="tp-h">By day</h3>
        <ul className="tp-bud-days">
          {byDay.map(({ d, i, total }) => (
            <li key={d} style={{ '--day': dayColour(i) } as React.CSSProperties}>
              <span>{dayLabel(d)}</span>
              <span className="tp-bud-track" aria-hidden="true"><i style={{ width: `${(total / dayMax) * 100}%` }} /></span>
              <b>{total ? euro(total) : '—'}</b>
            </li>
          ))}
        </ul>
      </section>

      <section className="tp-bud-card" aria-label="By kind of place">
        <h3 className="tp-h">By kind</h3>
        {byKind.length === 0 ? (
          <p className="tp-note">Add a cost to a stop to see it here.</p>
        ) : (
          <div className="tp-bud-split">
          <span className="tp-donut" style={{ background: donut(byKind, spent) }} role="img" aria-label={byKind.map(([k, n]) => `${k} ${euro(n)}`).join(', ')}>
            <b>{euro(spent)}</b>
          </span>
          <ul className="tp-bud-kinds">
            {byKind.map(([k, n], i) => (
              <li key={k} style={{ '--day': dayColour(i) } as React.CSSProperties}>
                <TripIcon name={kindIcon(k)} size={18} />
                <span>{k}</span>
                <b>{euro(n)}</b>
                <small>{spent ? Math.round((n / spent) * 100) : 0}%</small>
              </li>
            ))}
          </ul>
          </div>
        )}
      </section>

      {top.length > 0 && (
        <section className="tp-bud-card" aria-label="Biggest costs">
          <h3 className="tp-h">Biggest costs</h3>
          <ol className="tp-bud-top">
            {top.map((s) => (
              <li key={s.id}>
                <span>{s.name}<small>{dayLabel(s.day)}</small></span>
                <b>{euro(s.cost)}</b>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
