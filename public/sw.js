// Offline support for the installed web app: pages load from the network when online (so updates arrive) and from
// this cache when offline; built files (/_next/static) never change once built, so they're served from the cache.
const CACHE = 'life-manager-v17';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/download/') || url.searchParams.has('_rsc') || req.headers?.get('RSC') === '1') return;
  const cacheable = (req.mode === 'navigate' && !url.search) || url.pathname.startsWith('/_next/static/') || /^\/(icon-[^/]+\.png|apple-touch-icon\.png|manifest\.webmanifest|sounds\/[^/]+)$/.test(url.pathname);
  const keep = (res) => { if (res.ok && cacheable && res.headers.get('Cache-Control') !== 'no-store') { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(async (c) => { await c.put(req, copy); const keys = await c.keys(); const disposable = keys.filter((key) => new URL(key.url).pathname !== '/'); await Promise.all(disposable.slice(0, Math.max(0, keys.length - 200)).map((key) => c.delete(key))); }).catch(() => {})); } return res; };
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(keep)));
    return;
  }
  e.respondWith(fetch(req).then(keep).catch(async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    if (req.mode === 'navigate') return (await caches.match('/')) || Response.error();
    return Response.error();
  }));
});
