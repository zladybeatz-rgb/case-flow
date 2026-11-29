const CACHE = 'caseflow-v18';
const ASSETS = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest',
  './supabase-config.js', './vendor/supabase.js', './icons/icon-192.png', './icons/icon-512.png',
  './beats/beat-1.mp3', './beats/beat-2.mp3', './beats/beat-3.mp3'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first so updates arrive; cache is the offline fallback.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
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
