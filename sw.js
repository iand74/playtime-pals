// Fresh files when online, saved files when offline.
const CACHE = 'playtime-pals-1';
const FILES = ['./', 'index.html', 'css/style.css', 'js/main.js', 'js/sim.js', 'js/ai.js', 'js/maps.js', 'js/draw.js', 'js/net.js', 'vendor/grandstander.woff2', 'vendor/peerjs.min.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('playtime-pals-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
