// Keeps the app on the phone. The list of files and the version are in files.js. The listening part has a store of its own.
importScripts('files.js');
const { V: VERSION, EAR, MIND, FILES } = self.AID;
const get = async (c, f, n = 0) => { try { const r = await fetch(new Request(f, { cache: 'reload' })); if (!r.ok) throw new Error(f); await c.put(f, r); } catch (e) { if (n > 3) throw e; await new Promise(r => setTimeout(r, 1000 * (n + 1))); return get(c, f, n + 1); } };
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(f => get(c, f)))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('aid-') && n !== VERSION && n !== EAR && n !== MIND).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.cache === 'no-store' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => (await (await caches.open(VERSION)).match(e.request, { ignoreSearch: true })) || (await (await caches.open(EAR)).match(e.request)) || (await (await caches.open(MIND)).match(e.request)) || (e.request.mode === 'navigate' ? fetch(e.request).catch(async () => (await caches.open(VERSION)).match('./')) : fetch(e.request)))());
});
