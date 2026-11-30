'use client';

import type { Stop } from '@/lib/trips-model';
import type { LegView } from './StopCard';
import TripIcon, { type IconName } from './TripIcon';

type DayWeather = { max: number; min: number; rain: boolean };
type Props = { stops: Stop[]; weather: Record<string, DayWeather>; legs: LegView[]; dayLabel: (d: string) => string };
type Tip = { icon: IconName; text: string };

const COLD_C = 8;
const HOT_C = 28;
const INTERCITY_KM = 15;
const CHURCH = /duomo|basilica|chiesa|church|cathedral|santa |san /i;
const BOOK_AHEAD = /cenacolo|last supper|scala|brera|pinacoteca/i;

/** Tips and packing worked out from the plan itself: weather, kinds of places, how she gets around. */
export function tripTips({ stops, weather, legs, dayLabel }: Props): { tips: Tip[]; pack: string[] } {
  const tips: Tip[] = [];
  const pack = new Set<string>(['Phone charger and a power bank', 'Plug adapter (Italy uses type C, F and L)']);
  const forecasts = Object.entries(weather);
  const wet = forecasts.filter(([, w]) => w.rain).map(([d]) => dayLabel(d));
  if (wet.length) {
    tips.push({ icon: 'rain', text: `Rain likely on ${wet.join(', ')}. Keep indoor places for those days.` });
    pack.add('Small umbrella');
  }
  if (forecasts.some(([, w]) => w.min < COLD_C)) pack.add('Warm layers and a scarf for the evenings');
  if (forecasts.some(([, w]) => w.max > HOT_C)) pack.add('Sunscreen and a refillable water bottle');
  if (stops.some((s) => s.outdoor) || legs.some((l) => l.mode === 'walk')) pack.add('Comfortable walking shoes');
  if (stops.some((s) => CHURCH.test(s.name))) {
    tips.push({ icon: 'sight', text: 'Churches ask for covered shoulders and knees.' });
    pack.add('A light scarf to cover shoulders');
  }
  const booked = stops.filter((s) => BOOK_AHEAD.test(s.name));
  if (booked.length) tips.push({ icon: 'calendar', text: `Book ahead for ${booked.map((s) => s.name).join(', ')}. Tickets sell out.` });
  if (legs.some((l) => l.mode === 'transit' && l.km >= INTERCITY_KM)) {
    tips.push({ icon: 'transit', text: 'Regional trains: buy on the Trenord app or at the station, and validate paper tickets before boarding.' });
  } else if (legs.some((l) => l.mode === 'transit')) {
    tips.push({ icon: 'transit', text: 'Metro and trams take a contactless card at the gate. A day pass pays off after four rides.' });
  }
  if (stops.some((s) => s.category === 'night')) tips.push({ icon: 'taxi', text: 'For late nights, book a taxi in the app. Street taxis are rare after midnight.' });
  if (stops.some((s) => s.category === 'food')) tips.push({ icon: 'food', text: 'Dinner starts late, around 8pm. Book popular places a day or two ahead.' });
  return { tips, pack: [...pack] };
}

export default function TripTips(props: Props) {
  const { tips, pack } = tripTips(props);
  return (
    <section className="tp-bud-card tp-tips" aria-label="Tips and packing">
      <h3 className="tp-h"><TripIcon name="bulb" size={16} /> Tips</h3>
      {tips.length === 0 ? <p className="tp-note">Add a few places to get tips for this trip.</p> : (
        <ul className="tp-tip-list">
          {tips.map((t) => <li key={t.text}><TripIcon name={t.icon} size={16} /> {t.text}</li>)}
        </ul>
      )}
      <h3 className="tp-h">Packing</h3>
      <ul className="tp-pack">
        {pack.map((p) => <li key={p}><TripIcon name="check" size={14} /> {p}</li>)}
      </ul>
    </section>
  );
}
