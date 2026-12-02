'use strict';

const CACHE = 'caseflow-v22';   // bumped
const ASSETS = [
  './',
  './index.html',
  './styles.css',            // ← confirm this filename matches what index.html links
  './app.js',
  './manifest.webmanifest',
  './supabase-config.js',
  './vendor/supabase.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // Add each file individually so one missing file doesn't abort the whole install.
    await Promise.all(ASSETS.map(url =>
      c.add(url).catch(err => console.warn('[sw] precache miss:', url, err.message))
    ));
    await self.skipWaiting();   // now inside waitUntil
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Network first so updates arrive; cache is the offline fallback.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Don't cache the Supabase client or config in SW; network-only for those.
  const u = new URL(req.url);
  if (u.pathname.endsWith('/vendor/supabase.js') || u.pathname.endsWith('/supabase-config.js')) {
    e.respondWith(fetch(req));
    return;
  }
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {
      const url = new URL(e.notification.data?.url || './#/reminders', self.registration.scope).href;
      if (list.length) { await list[0].navigate(url); return list[0].focus(); }
      return self.clients.openWindow(url);
    })
  );
});

self.addEventListener('push', e => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { /* use the generic reminder notice */ }
  e.waitUntil(self.registration.showNotification(data.title || 'Case Flow reminder', {
    body: data.body || 'A reminder is due. Open Case Flow to view it.',
    tag: data.tag || 'caseflow-reminder',
    icon: './icons/icon-192.png',
    data: { url: './#/reminders' },
  }));
});
