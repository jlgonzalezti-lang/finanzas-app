// Siempre busca la versión nueva; sin internet usa la última guardada.
const CACHE = 'finanzas-2';
const BASE = ['./', 'style.css', 'app.js', 'core.js', 'datos.js', 'ejemplo.js', 'manifest.webmanifest', 'fuentes/figtree.woff2', 'iconos/192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(u.pathname, copia))); }
    return r;
  }).catch(() => caches.match(u.pathname).then(r => r || Response.error())));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Mis finanzas', { body: d.texto || 'Hay algo nuevo en tu app', icon: 'iconos/192.png', tag: d.tag || 'aviso' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].focus() : clients.openWindow('./')));
});
