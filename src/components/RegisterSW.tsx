'use client';

import { useEffect } from 'react';

// pages worth having ready before the signal drops
const PREWARM_PAGES = ['/home', '/home/milano', '/home/calendar', '/home/money', '/home/corner/trips'];

/** The service worker keeps pages and photos for offline use, and shows notifications (and the icon's badge). */
export default function RegisterSW() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const go = () =>
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => {
          // only while the network is good, and never on a data-saver connection
          const conn = (navigator as { connection?: { saveData?: boolean } }).connection;
          if (navigator.onLine && !conn?.saveData) reg.active?.postMessage({ type: 'prewarm', urls: PREWARM_PAGES });
        })
        .catch(() => {});
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
    // opening the atelier clears the number on its home-screen icon
    const clear = () => document.visibilityState === 'visible' && (navigator as { clearAppBadge?: () => Promise<void> }).clearAppBadge?.().catch(() => {});
    clear();
    document.addEventListener('visibilitychange', clear);
    return () => document.removeEventListener('visibilitychange', clear);
  }, []);
  return null;
}
