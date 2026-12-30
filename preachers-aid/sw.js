// Keeps the app on the phone. Change VERSION whenever a file of the app changes. The listening part has a store of its own.
const VERSION = 'aid-app-4', EAR = 'aid-ear-1';
const FILES = ['./', 'app.css', 'app.js', 'words.js', 'find.js', 'follow.js', 'mic.js', 'rec.js', 'sample.js', 'kjv.json', 'stories.json', 'quotes.json', 'verses.json', 'manifest.json', 'icon.svg', 'icon-192.png', 'ear/lame.min.js', 'ear/hear.js', '../fonts/lora-latin-wght-normal.woff2', '../fonts/inter-latin-wght-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('aid-') && n !== VERSION && n !== EAR).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => (await (await caches.open(VERSION)).match(e.request, { ignoreSearch: true })) || (await (await caches.open(EAR)).match(e.request)) || (e.request.mode === 'navigate' ? fetch(e.request).catch(async () => (await caches.open(VERSION)).match('./')) : fetch(e.request)))());
});
