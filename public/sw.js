/* Saani's Atelier service worker:
 * - notifications ("something new arrived"), opening the right page on tap
 * - offline: pages she's opened, the site's code and images, and photos/voice notes she's seen,
 *   so the guide, letters and wall still open in the metro.
 */

const VERSION = 'atelier-v4';
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const MEDIA = `${VERSION}-media`;
const DATA = `${VERSION}-data`;
const SLOW_NETWORK_MS = 4000;
// read-only data: the network first, the last copy only when it fails (dropped on 401/403)
const isReadOnlyData = (p) => ['/api/fx', '/api/daily', '/api/brief', '/api/calendar/items'].includes(p);
const OFFLINE = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll([OFFLINE, '/icons/icon-192.png', '/reveal/paper.webp']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(name, max) {
  const c = await caches.open(name);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

const isStatic = (p) => p.startsWith('/_next/static/') || p.startsWith('/icons/') || p.startsWith('/reveal/') || p.startsWith('/journey/') || p.startsWith('/her/') || /\.(woff2?|webp|png|jpg|svg)$/.test(p);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return; // video/audio seeking goes straight to the network
  const p = url.pathname;

  // signing out wipes what this device kept of her pages and data, so the next person sees none of it
  if (p === '/api/logout') event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(DATA), caches.delete(MEDIA)]));

  // pages: fresh when online; on a slow or dead network, the last copy after SLOW_NETWORK_MS
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cached = await caches.match(req, { ignoreSearch: true });
        const network = fetch(req).then((res) => {
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy).then(() => trim(PAGES, 40)));
          }
          return res;
        });
        if (!cached) return network.catch(async () => (await caches.match(OFFLINE)) || Response.error());
        const slow = new Promise((resolve) => setTimeout(() => resolve(cached), SLOW_NETWORK_MS));
        return Promise.race([network.catch(() => cached), slow]);
      })(),
    );
    return;
  }

  if (isReadOnlyData(p)) {
    event.respondWith(
      caches.open(DATA).then(async (c) => {
        try {
          const res = await fetch(req);
          if (res.ok) c.put(req, res.clone());
          else if (res.status === 401 || res.status === 403) c.delete(req);
          return res;
        } catch {
          return (await c.match(req)) || Response.error();
        }
      }),
    );
    return;
  }

  // code, styles, fonts and site images never change under the same name
  // (except on a local dev server, where they do: no caching there)
  if (isStatic(p) && self.location.hostname !== 'localhost') {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok && res.type === 'basic') {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // her photos and voice notes (ids never change): keep the ones she's seen.
  // In production these redirect to Supabase; fetching with CORS keeps the bytes cacheable.
  if (p.startsWith('/api/media/') && (req.destination === 'image' || req.destination === 'audio')) {
    event.respondWith(
      caches.open(MEDIA).then(async (c) => {
        const hit = await c.match(req.url);
        if (hit) return hit;
        try {
          const res = await fetch(req.url, { mode: 'cors', credentials: 'same-origin', redirect: 'follow' });
          if (res.ok) {
            c.put(req.url, res.clone()).then(() => trim(MEDIA, 150));
            return res;
          }
          return fetch(req);
        } catch {
          return fetch(req);
        }
      }),
    );
  }
  // everything else (the API, live data) is network-only
});

// the page asks us to keep its main pages ready for when the network drops
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'prewarm') return;
  const urls = (event.data.urls || []).filter((u) => typeof u === 'string' && u.startsWith('/'));
  event.waitUntil(
    caches.open(PAGES).then((c) =>
      Promise.all(
        urls.map((u) =>
          fetch(u, { credentials: 'same-origin' })
            .then((res) => res.ok && !res.redirected && c.put(u, res))
            .catch(() => {}),
        ),
      ),
    ),
  );
});

/* ---------- notifications ---------- */

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Saani’s Atelier';
  event.waitUntil(
    self.registration
      .showNotification(title, {
        body: data.body || 'Something new is waiting for you.',
        icon: data.icon || '/icons/icon-192.png',
        badge: data.badge || '/icons/favicon-48.png',
        data: { url: data.url || '/home' },
        // each one stays (two friends' nudges shouldn't replace each other) unless the server groups them
        tag: data.tag || `atelier-${Date.now()}`,
        renotify: true,
      })
      .then(updateBadge),
  );
});

/** The home-screen icon shows how many notifications are waiting (where the device supports it). */
function updateBadge() {
  if (!self.navigator.setAppBadge) return;
  return self.registration.getNotifications().then((n) => (n.length ? self.navigator.setAppBadge(n.length) : self.navigator.clearAppBadge())).catch(() => {});
}
self.addEventListener('notificationclose', (event) => event.waitUntil(updateBadge()));

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  updateBadge();
  const url = new URL((event.notification.data && event.notification.data.url) || '/home', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
          w.navigate(url);
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
