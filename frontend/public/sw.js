/*
 * Grace New Designers service worker.
 *
 * v1 cached every page and image cache-first, so returning visitors kept seeing an old copy of the
 * site (and old uploads) after every deploy or Site Content change. v2:
 *   - pages (navigations): network-first, cached copy only when offline
 *   - /api/* and /storage/* (admin content + uploads): never cached here — always live
 *   - /assets/* (hashed build files): cache-first — they never change under the same name
 * Bumping CACHE removes every older cache on activate.
 */
const CACHE = 'gnd-v2';
const PRECACHE = ['/logo.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const put = (req, res) => {
  if (res && res.ok && res.type === 'basic') {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy));
  }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/storage/')) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => put(req, res)).catch(() => caches.match(req).then(r => r || caches.match('/'))));
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then(cached => cached || fetch(req).then(res => put(req, res))));
    return;
  }

  e.respondWith(fetch(req).then(res => put(req, res)).catch(() => caches.match(req)));
});
