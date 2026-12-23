const CACHE_NAME = 'yuzme-takip-v2026-12-23-18';
const BASE = '/yuzme-takip/';

const CORE_ASSETS = [
  BASE,
  BASE + 'index.html',
  BASE + '404.html',
  BASE + 'manifest.webmanifest'
];

const AVATAR_ASSETS = [
  BASE + 'assets/avatars/ahak2013.jpeg',
  BASE + 'assets/avatars/ahdeal2016.jpeg',
  BASE + 'assets/avatars/bego2013.jpeg',
  BASE + 'assets/avatars/beha2015.jpeg',
  BASE + 'assets/avatars/ebya2016.jpeg',
  BASE + 'assets/avatars/elyuya2012.jpeg',
  BASE + 'assets/avatars/emtata2014.jpeg',
  BASE + 'assets/avatars/emyika2017.jpeg',
  BASE + 'assets/avatars/feca2015.jpeg',
  BASE + 'assets/avatars/hici2015.jpeg',
  BASE + 'assets/avatars/hinuse2016.jpeg',
  BASE + 'assets/avatars/mesial2017.jpeg',
  BASE + 'assets/avatars/ozipdo2018.jpeg',
  BASE + 'assets/avatars/senuya2012.jpeg',
  BASE + 'assets/avatars/suak2015.jpeg',
  BASE + 'assets/avatars/yica2015.jpeg',
  BASE + 'assets/avatars/yuka2016.jpeg',
  BASE + 'assets/avatars/zeba2015.jpeg',
  BASE + 'assets/avatars/zeca2015.jpeg',
  BASE + 'assets/avatars/zegu2016.jpeg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);
      await Promise.allSettled(
        AVATAR_ASSETS.map(async (url) => {
          const res = await fetch(url);
          if (res.ok) await cache.put(url, res);
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('yuzme-takip-v') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(BASE + 'index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match(BASE + 'index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res.ok && (url.pathname.includes('/assets/') || url.pathname.endsWith('.webmanifest'))) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      });
    })
  );
});
