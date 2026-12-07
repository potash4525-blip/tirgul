// Service worker: offline cache + receiving files shared from other apps (Telegram etc.)
// Shared files are kept only in this phone's local browser storage and deleted right after loading.
const CACHE = 'voice-anon-v2';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE && k !== 'shared').map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) {
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData();
        const f = fd.getAll('audio')[0];
        if (f) {
          const c = await caches.open('shared');
          await c.put(new URL('shared-file', self.registration.scope).href, new Response(f, {
            headers: { 'content-type': f.type || 'audio/ogg', 'x-name': encodeURIComponent(f.name || 'telegram') }
          }));
        }
      } catch (err) {}
      return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const hit = await caches.match(e.request, { ignoreSearch: true });
    if (hit) {
      fetch(e.request).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r)); }).catch(() => {});
      return hit;
    }
    return fetch(e.request);
  })());
});
