const CACHE_NAME = 'travelapp-data-v20261219ae';
const DATA_ASSETS = [
  './data/places.json',
  './data/zones.json',
  './data/metro.json',
  './data/metro_seoul.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(DATA_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== 'GET') return;

  // Force fresh network check for HTML/JS/CSS so iPhone PWA never gets stuck on an old cached version
  if (url.pathname.endsWith('/') || /\.(html|js|css)$/i.test(url.pathname)) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' }).catch(() => fetch(event.request))
    );
    return;
  }

  // Cache JSON data offline (network-first)
  if (!url.pathname.includes('/data/')) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
