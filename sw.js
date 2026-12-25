/* PROJETO MOTO 1 — service worker (PWA instalável) */
const CACHE = 'moto1-v1';
const ASSETS = [
  './', './index.html', './game.html', './manifest.webmanifest', './icons/icon.svg',
  './css/style.css',
  './js/data.js','./js/state.js','./js/audio.js','./js/models.js','./js/world.js','./js/entities.js','./js/ui.js','./js/main.js',
  './vendor/three.module.js','./vendor/jszip.min.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      if (res.ok && new URL(e.request.url).origin === location.origin) caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match('./game.html')))
  );
});
