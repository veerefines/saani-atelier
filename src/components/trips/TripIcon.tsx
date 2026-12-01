/** Drawn icons for the trip planner: one 24px grid, one 1.8 stroke, no emoji. */
const PATHS = {
  food: 'M7 3v8a2 2 0 0 0 2 2v8M5 3v5a2 2 0 0 0 4 0V3M17 21V3c-2 1-3 4-3 8h3',
  coffee: 'M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9ZM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12 3v3',
  sight: 'M3 21h18M5 21v-9M10 21v-9M14 21v-9M19 21v-9M3 9l9-6 9 6H3Z',
  museum: 'M4 4h16v16H4zM4 15l5-5 4 4 2-2 5 5M15 9.5a1.5 1.5 0 1 0 0-.01',
  park: 'M12 21v-6M12 15c-4 0-6-2.5-6-5.5A6 6 0 0 1 12 3a6 6 0 0 1 6 6.5c0 3-2 5.5-6 5.5ZM8 21h8',
  shop: 'M5 8h14l-1 13H6L5 8ZM9 8V6a3 3 0 0 1 6 0v2',
  night: 'M5 4h14l-7 8-7-8ZM12 12v8M8 20h8',
  other: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  walk: 'M13 4.5a1.5 1.5 0 1 0 0-.01M10 21l2-6 3 3v3M9 12l2-4 4 2 2 3M11 8l-2 5',
  transit: 'M6 4h12a1 1 0 0 1 1 1v10a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V5a1 1 0 0 1 1-1ZM5 11h14M8.5 15h.01M15.5 15h.01M8 18l-2 3M16 18l2 3',
  taxi: 'M5 16V12l2-5h10l2 5v4M3 16h18v3H3zM7 19v2M17 19v2M9 7l.5-3h5L15 7',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  share: 'M18 8a3 3 0 1 0 0-.01M6 15a3 3 0 1 0 0-.01M18 22a3 3 0 1 0 0-.01M8.6 13.5l6.8-4M8.6 16.5l6.8 4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  swap: 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7',
  send: 'M4 12 20 4l-6 16-3-7-7-1Z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  repeat: 'M4 11V9a3 3 0 0 1 3-3h13M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2',
  alert: 'M12 3 2 20h20L12 3ZM12 10v4M12 17h.01',
  rain: 'M7 15a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 6a3.5 3.5 0 0 1 .5 7H7ZM8 18l-1 3M12 18l-1 3M16 18l-1 3',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  cloud: 'M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 8.5a4.75 4.75 0 0 1-.5 9.5H7Z',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z',
  wallet: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7ZM4 7l12-3v3M15 13.5h.01',
  route: 'M6 20a2 2 0 1 0 0-.01M18 6a2 2 0 1 0 0-.01M6 18V9a3 3 0 0 1 3-3h3M18 8v7a3 3 0 0 1-3 3h-3',
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3Z',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z',
  directions: 'M12 2.5 21.5 12 12 21.5 2.5 12 12 2.5ZM9 14v-2.5a1.5 1.5 0 0 1 1.5-1.5H15M13 8l2 2-2 2',
} as const;

export type IconName = keyof typeof PATHS;

export default function TripIcon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={className ? `tp-ic ${className}` : 'tp-ic'} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}

const KINDS = new Set(['food', 'coffee', 'sight', 'museum', 'park', 'shop', 'night', 'other']);
export const kindIcon = (k?: string): IconName => (k && KINDS.has(k) ? (k as IconName) : 'other');

export const ISSUE_ICON: Record<string, IconName> = { overlap: 'clock', tight: 'route', outside: 'calendar', busy: 'alert', duplicate: 'repeat', budget: 'wallet', meal: 'food', rain: 'rain', early: 'clock', far: 'route' };

/** The server sends an emoji; draw our own from what it means. */
export const weatherIcon = (w: { rain: boolean; desc: string }): IconName => (w.rain || /rain|drizzle|shower|storm/.test(w.desc) ? 'rain' : /clear|sun/.test(w.desc) ? 'sun' : 'cloud');
