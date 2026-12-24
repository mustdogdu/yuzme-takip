const CACHE_NAME = 'yuzme-takip-v2026-12-24-25';
const APP_SHELL = [
  './',
  './index.html',
  './css/app.css',
  './js/config.js',
  './js/science.js',
  './js/auth.js',
  './js/attendance.js',
  './js/cards.js',
  './js/quiz.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => Promise.resolve())
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Service worker dosyasının kendisi asla önbellekten sunulmasın
  if (url.pathname.endsWith('/sw.js') || url.pathname.endsWith('sw.js')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // Farklı origin (Google Apps Script / Sheets API, avatar/CDN vb.) doğrudan ağdan gelsin
  if (url.origin !== self.location.origin) {
    return;
  }

  const isNavigation = request.mode === 'navigate';
  const isShellAsset =
    isNavigation ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css');

  if (isShellAsset) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          if (isNavigation) {
            return (await caches.match('./index.html')) || Response.error();
          }
          return Response.error();
        })
    );
    return;
  }

  // Görseller ve diğer statik varlıklar: cache-first, ağdan güncelleyerek yedekle
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
