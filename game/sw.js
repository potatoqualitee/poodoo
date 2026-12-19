// scripts/build-sw.mjs supplies version and paths from the production build.
const prefix = 'poodoo-prairie-';
const cacheName = prefix + version;

self.addEventListener('install', event => {
  const requests = paths.map(path => new Request(path, { cache: 'reload' }));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(requests)));
});

// Let existing tabs finish with their own version of the lazy-loaded map.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(prefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  const path = url.pathname === '/index.html' ? '/' : url.pathname;
  if (!paths.includes(path)) return;
  // Load the page itself fresh when online, so links from email reach current code.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(path, { cacheName })));
    return;
  }
  event.respondWith(caches.match(path, { cacheName }).then(hit => hit || fetch(request)));
});
