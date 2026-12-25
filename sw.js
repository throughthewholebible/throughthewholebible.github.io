// Keeps the whole app on the phone. tools/build.py fills in the two lines below; do not edit them by hand.
const VERSION = 'f715dd8942';
const FILES = ["./", "index.html", "manifest.json", "content/site.json", "css/app.css", "fonts/inter-latin-wght-normal.woff2", "fonts/stix-two-text-latin-wght-italic.woff2", "fonts/stix-two-text-latin-wght-normal.woff2", "icons/apple-touch-icon.png", "icons/favicon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/logo.webp", "js/app.js", "js/store.js", "js/text.js", "js/wheel.js", "plans/2026-12.json", "plans/2027.json", "plans/index.json"];

self.addEventListener('install', e => e.waitUntil(
  caches.open('ttwb-' + VERSION)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('ttwb-') && k !== 'ttwb-' + VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open('ttwb-' + VERSION).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(e.request); }
    catch (err) { if (e.request.mode === 'navigate') return cache.match('./'); throw err; }
  }));
});
