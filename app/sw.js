// Offline shell: the app files are cached, so the app opens without a connection.
// Patient data is NOT cached here (it lives in the app's own storage, see index.html); calls to the Apps Script always go to the network.
const CACHE = 'nk-app-v10';
const FILES = ['./', './index.html', './manifest.webmanifest', './app-icon-192.png', './app-icon-512.png', '../logo.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // the script (another origin) and all POSTs: straight to the network
  // network first, so a new version shows up at once; the cached copy is only used when there is no connection
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then((m) => m || caches.match('./index.html'))));
});
