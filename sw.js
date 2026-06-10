const CACHE = 'honeymoon-v1';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
      const res = await fetch(req);
      const url = req.url;
      // runtime-cache fonts + landmark photos so they work offline after first load
      const cacheable = url.includes('wikimedia.org')
        || url.includes('fonts.googleapis.com')
        || url.includes('fonts.gstatic.com');
      if (cacheable) {
        try {
          const body = await res.clone().blob();
          const clean = new Response(body, {
            status: 200, statusText: 'OK',
            headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream' }
          });
          const c = await caches.open(CACHE);
          await c.put(req, clean);
        } catch (err) { /* ignore cache write failures */ }
      }
      return res;
    } catch (err) {
      return cached || Response.error();
    }
  })());
});
