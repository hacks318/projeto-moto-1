/* PROJETO MOTO 1 — service worker (PWA instalável) */
const CACHE = 'moto1-v6';
const ASSETS = [
  './', './index.html', './game.html', './manifest.webmanifest', './icons/icon.svg','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png','./icons/apple-touch-icon.png',
  './css/style.css',
  './js/data.js','./js/state.js','./js/audio.js','./js/models.js','./js/world.js','./js/entities.js','./js/ui.js','./js/main.js',
  './vendor/three.module.js','./vendor/jszip.min.js',
  './vendor/addons/loaders/GLTFLoader.js','./vendor/addons/utils/BufferGeometryUtils.js',
  // modelos Sketchfab (veículos, ruas e personagens) — cacheados na 1ª visita
  './assets/sketchfab/models/moto-38404e/scene.gltf','./assets/sketchfab/models/moto-38404e/scene.bin',
  './assets/sketchfab/models/moto-995a87/scene.gltf','./assets/sketchfab/models/moto-995a87/scene.bin',
  './assets/sketchfab/models/moto-a8444c/scene.gltf','./assets/sketchfab/models/moto-a8444c/scene.bin',
  './assets/sketchfab/models/moto-4fc350/scene.gltf','./assets/sketchfab/models/moto-4fc350/scene.bin',
  './assets/sketchfab/models/moto-9c486a/scene.gltf','./assets/sketchfab/models/moto-9c486a/scene.bin',
  './assets/sketchfab/models/moto-b33094/scene.gltf','./assets/sketchfab/models/moto-b33094/scene.bin',
  './assets/sketchfab/models/moto-3e6f9b/scene.gltf','./assets/sketchfab/models/moto-3e6f9b/scene.bin',
  './assets/sketchfab/models/moto-a5b06b/scene.gltf','./assets/sketchfab/models/moto-a5b06b/scene.bin',
  './assets/sketchfab/models/carro-f822f0/scene.gltf','./assets/sketchfab/models/carro-f822f0/scene.bin',
  './assets/sketchfab/models/carro-28f331/scene.gltf','./assets/sketchfab/models/carro-28f331/scene.bin',
  './assets/sketchfab/models/carro-898e9b/scene.gltf','./assets/sketchfab/models/carro-898e9b/scene.bin',
  './assets/sketchfab/models/carro-be624b/scene.gltf','./assets/sketchfab/models/carro-be624b/scene.bin',
  './assets/sketchfab/models/carro-641efc/scene.gltf','./assets/sketchfab/models/carro-641efc/scene.bin',
  './assets/sketchfab/models/carro-d8297c/scene.gltf','./assets/sketchfab/models/carro-d8297c/scene.bin',
  './assets/sketchfab/models/carro-6fb6be/scene.gltf','./assets/sketchfab/models/carro-6fb6be/scene.bin',
  './assets/sketchfab/models/carro-ff104a/scene.gltf','./assets/sketchfab/models/carro-ff104a/scene.bin',
  './assets/sketchfab/models/chao-fcab38/scene.gltf','./assets/sketchfab/models/chao-fcab38/scene.bin',
  './assets/sketchfab/models/personagem-f035ea/scene.gltf','./assets/sketchfab/models/personagem-f035ea/scene.bin',
  './assets/sketchfab/models/personagem-ef743f/scene.gltf','./assets/sketchfab/models/personagem-ef743f/scene.bin',
  './assets/sketchfab/models/moto-real-5647a6/scene.gltf','./assets/sketchfab/models/moto-real-5647a6/scene.bin',
  './assets/sketchfab/models/moto-real-23a81c/scene.gltf','./assets/sketchfab/models/moto-real-23a81c/scene.bin',
  './assets/sketchfab/models/moto-real-4af2b6/scene.gltf','./assets/sketchfab/models/moto-real-4af2b6/scene.bin',
  './assets/sketchfab/models/carro-real-03af3f/scene.gltf','./assets/sketchfab/models/carro-real-03af3f/scene.bin',
  './assets/sketchfab/models/carro-real-08f7bb/scene.gltf','./assets/sketchfab/models/carro-real-08f7bb/scene.bin',
  './assets/sketchfab/models/personagem-real-394c10/scene.gltf','./assets/sketchfab/models/personagem-real-394c10/scene.bin',
  // Fase 2 lote 1 (CC BY): 4 carros + 5 motos
  './assets/sketchfab/models/carro-4aee79/scene.gltf','./assets/sketchfab/models/carro-4aee79/scene.bin',
  './assets/sketchfab/models/carro-eae11a/scene.gltf','./assets/sketchfab/models/carro-eae11a/scene.bin',
  './assets/sketchfab/models/carro-90bbca/scene.gltf','./assets/sketchfab/models/carro-90bbca/scene.bin',
  './assets/sketchfab/models/carro-191da0/scene.gltf','./assets/sketchfab/models/carro-191da0/scene.bin',
  './assets/sketchfab/models/moto-a6281b/scene.gltf','./assets/sketchfab/models/moto-a6281b/scene.bin',
  './assets/sketchfab/models/moto-19a62f/scene.gltf','./assets/sketchfab/models/moto-19a62f/scene.bin',
  './assets/sketchfab/models/moto-0de6dd/scene.gltf','./assets/sketchfab/models/moto-0de6dd/scene.bin',
  './assets/sketchfab/models/moto-a7854d/scene.gltf','./assets/sketchfab/models/moto-a7854d/scene.bin',
  './assets/sketchfab/models/moto-6c576c/scene.gltf','./assets/sketchfab/models/moto-6c576c/scene.bin',
  // Fase 2 lote 2 + 15 carros nomeados: GLBs (.glb) grandes (~215 MB) — NAO entram no precache;
  // sao baixados sob demanda ao escolher o veiculo e ficam no cache na 1a visita (handler de fetch abaixo).
  // Unico glTF do lote 2 (precache leve):
  './assets/sketchfab/models/moto-fc7dc7/scene.gltf','./assets/sketchfab/models/moto-fc7dc7/scene.bin',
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
