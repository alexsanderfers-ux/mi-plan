/* Service worker: guarda la app en el teléfono para que funcione sin internet.
   Cada vez que publiques cambios, sube el número de VERSION.
   Solo toca sus propias cachés (las que empiezan con "evolucion-"), para no borrar la de Mediterráneo. */
const PREFIJO = 'evolucion-';
const VERSION = PREFIJO + 'v0.16.3';
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css',
  'js/data.js', 'js/store.js', 'js/app.js', 'js/peso.js', 'js/comida.js', 'js/planes.js', 'js/entreno.js', 'js/yoga.js', 'js/mewing.js', 'js/cuerpo.js', 'js/revision.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  // cache: 'reload' evita que el navegador entregue archivos viejos guardados en su propia caché
  // Al terminar de descargar, la versión nueva se activa sola (sin tocar "Actualizar"). Tus datos no se tocan.
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('message', e => { if (e.data === 'activar') self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIJO) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Primero caché (rápido y sin internet); si no está, red.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // La página de actualizar siempre viene de internet (nunca de la copia guardada)
  if (url.pathname.endsWith('/actualizar.html')) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copia)); }
      return res;
    }).catch(() => caches.match('index.html')))
  );
});
