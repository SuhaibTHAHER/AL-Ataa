const CACHE = 'alataa-v4';
const STATIC = [
  './',
  './index.html',
  './logo.webp',
  './building.webp',
  './APP1.webp',
  './APP2.webp',
  './APP3.webp',
  './APP4.webp',
  './APP5.webp',
  'https://unpkg.com/react@18.3.1/umd/react.production.min.js',
  'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js',
  'https://unpkg.com/@babel/standalone@7.29.0/babel.min.js',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // cache:'reload' so a stale HTTP cache never seeds the new version
      .then(c => c.addAll(STATIC.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // Visitors upgrading from an older version are looking at a stale page: reload it once.
    if (old.length) {
      const tabs = await self.clients.matchAll({ type: 'window' });
      tabs.forEach(t => t.navigate(t.url).catch(() => {}));
    }
  })());
});

const save = (request, res) => {
  if (res && res.status === 200 && res.type !== 'opaque') {
    const clone = res.clone();
    caches.open(CACHE).then(c => c.put(request, clone));
  }
  return res;
};

self.addEventListener('fetch', e => {
  const url = e.request.url;
  // Skip non-GET, extensions, and online-only resources
  if (e.request.method !== 'GET') return;
  if (!url.startsWith('http')) return;
  if (url.includes('google.com/maps')) return;

  // Our own files: network first, so visitors always get the latest version.
  // The cache is only the offline fallback.
  if (new URL(url).origin === self.location.origin) {
    e.respondWith(
      fetch(e.request, { cache: 'no-cache' })
        .then(res => save(e.request, res))
        .catch(async () =>
          (await caches.match(e.request)) ||
          (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())
        )
    );
    return;
  }

  // Third-party libraries and fonts: cache first.
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).then(res => save(e.request, res)))
  );
});
