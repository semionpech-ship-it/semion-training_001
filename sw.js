const CACHE = 'semion-training-v3.3.1';
const scope = new URL(self.registration.scope);
const home = new URL('./', scope).href;
const index = new URL('./index.html', scope).href;

const assets = ['./styles.css', './app.js', './updates.js', './exercises.json',
  './manifest.webmanifest', './icon-192.png', './icon-512.png']
  .map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Cache the canonical page explicitly so a sign-in redirect never becomes the offline shell.
    await cache.addAll([home, ...assets].map(url =>
      new Request(url, { cache: 'reload', redirect: 'error' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('semion-training-') && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const canonical = new URL(url.pathname, url.origin).href;

  // Installed shortcuts can launch either entry point, sometimes with query parameters.
  if (request.mode === 'navigate' && (canonical === home || canonical === index)) {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE);
      return await cache.match(home) ?? Response.error();
    }));
  } else if (assets.includes(canonical)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return await cache.match(canonical) ?? await fetch(request);
    })());
  }
});
