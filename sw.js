// Service worker: guarda todos los archivos del juego para poder jugar sin conexión.
// Cambia VERSION al publicar una versión nueva para que los móviles la descarguen.
const VERSION = 'drive2d-v6';
const FILES = [
  './', 'index.html', 'manifest.json', 'icon.png',
  'js/core.js', 'js/track.js', 'js/sim.js', 'js/render.js', 'js/editor.js', 'js/app.js',
  'fonts/barlow-400.woff2', 'fonts/barlow-600.woff2', 'fonts/barlowc-600.woff2', 'fonts/barlowc-800.woff2', 'fonts/barlowc-800i.woff2'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Primero la copia guardada (arranca al instante y sin conexión); en segundo plano se
// descarga la versión nueva, que se verá la próxima vez que se abra el juego.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }).then(hit => {
    const net = fetch(req).then(res => {
      if (res.ok && !res.redirected && res.type === 'basic') c.put(req, res.clone());
      return res;
    });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => c.match('index.html'));
  })));
});
