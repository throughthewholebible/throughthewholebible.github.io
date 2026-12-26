// Keeps the whole app on the phone. tools/build.py fills in the two lines below; do not edit them by hand.
const VERSION = '7e17d9e228';
// The KJV Bible has a store of its own, so that an update to the app does not download it again.
// If the text in bible/ ever changes, change this name here and in js/bible.js.
const BIBLE = 'ttwb-bible-kjv2';
const FILES = ["./", "index.html", "manifest.json", "audio/kjv.json", "content/site.json", "css/app.css", "fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2", "fonts/inter-latin-wght-normal.woff2", "fonts/stix-two-text-latin-wght-italic.woff2", "fonts/stix-two-text-latin-wght-normal.woff2", "icons/ttwb-192.png", "icons/ttwb-512.png", "icons/ttwb-apple.png", "icons/ttwb-favicon.png", "icons/ttwb-logo.webp", "icons/ttwb-maskable-512.png", "img/hills.webp", "img/open-bible.webp", "img/road.webp", "js/app.js", "js/bible.js", "js/player.js", "js/reader.js", "js/store.js", "js/text.js", "js/wheel.js", "plans/2026-12.json", "plans/2027.json", "plans/index.json"];

self.addEventListener('install', e => e.waitUntil(
  caches.open('ttwb-' + VERSION)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('ttwb-') && k !== 'ttwb-' + VERSION && k !== BIBLE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open('ttwb-' + VERSION).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const book = url.pathname.includes('/bible/') && await caches.match(e.request, { cacheName: BIBLE });
    if (book) return book;
    try { return await fetch(e.request); }
    catch (err) { if (e.request.mode === 'navigate') return cache.match('./'); throw err; }
  }));
});
