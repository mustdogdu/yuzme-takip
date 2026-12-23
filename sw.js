const CACHE_NAME = 'yuzme-takip-v2026-12-23-24';
const BASE = '/yuzme-takip/';

const CORE_ASSETS = [
  BASE,
  BASE + 'index.html',
  BASE + '404.html',
  BASE + 'manifest.webmanifest',
  BASE + 'css/app.css',
  BASE + 'js/config.js',
  BASE + 'js/auth.js',
  BASE + 'js/attendance.js',
  BASE + 'js/cards.js',
  BASE + 'js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return res;
        })
        .catch(() => caches.match(BASE + 'index.html'));
    })
  );
});
