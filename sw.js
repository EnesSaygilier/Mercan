const CACHE_NAME = 'mercan-offline-v14';
const CORE_FILES = [
  './', './index.html', './koleksiyonlar.html', './hakkimizda.html',
  './iletisim.html', './urun.html', './404.html', './styles.css', './mercan-liquid-glass.css', './app.js', './products.json',
  './assets/mercan-logo.png', './assets/ayicik-kahverengi.jpg',
  './assets/ayicik-pudra.jpg', './assets/mint-lale-sabun.jpg',
  './assets/sakayik-mum.jpg', './assets/kina-hatira-cicegi.jpg',
  './assets/sukulent-hatira.jpg', './assets/ayicik-kahverengi-small.webp',
  './assets/ayicik-pudra-small.webp', './assets/mint-lale-sabun-small.webp',
  './assets/sakayik-mum-small.webp', './assets/kina-hatira-cicegi-small.webp',
  './assets/sukulent-hatira-small.webp'
];
const OFFLINE_PAGE = new URL('./404.html', self.registration.scope).href;
const MEDIA_FILE = /\.(?:mp4|webm|ogg|mp3|wav|m4a)$/i;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
  )));
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Let the browser stream video/audio and handle byte-range (206) responses itself.
  if (request.headers.has('range') || request.destination === 'video' || request.destination === 'audio' || MEDIA_FILE.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_PAGE)));
    return;
  }

  const isCodeAsset = /\.(?:css|js)$/i.test(url.pathname);
  if (isCodeAsset) {
    const networkResponse = fetch(request, { cache: 'no-store' });
    const cacheWrite = networkResponse.then(response => {
      if (response.status !== 200 || response.type === 'opaque') return;
      const copy = response.clone();
      return caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }).catch(() => {});
    event.waitUntil(cacheWrite);
    event.respondWith(networkResponse.catch(async () => (await caches.match(request)) || Response.error()));
    return;
  }

  let shouldCacheResponse = false;
  const networkResponse = caches.match(request).then(cached => {
    if (cached) return cached;
    shouldCacheResponse = true;
    return fetch(request);
  });
  const cacheWrite = networkResponse.then(response => {
    if (!shouldCacheResponse || response.status !== 200 || response.type === 'opaque') return;
    const copy = response.clone();
    return caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
  }).catch(() => {});
  event.waitUntil(cacheWrite);
  event.respondWith(networkResponse);
});
