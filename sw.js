// Service worker de Menú Vibras: red primero y copia local de respaldo. La API y las cartas nunca se guardan viejas.
const CACHE = 'menu-vibras-v1';
const BASE = ['/', '/index.html', '/admin.html', '/carta.html', '/app.css', '/carta.css', '/admin.css', '/comun.js', '/carta.js', '/admin.js', '/manifest.webmanifest', '/vendor/qrcode.js'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request)));
});
