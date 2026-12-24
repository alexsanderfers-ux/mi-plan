/* Service worker de Mediterráneo: guarda la app en el teléfono para que funcione sin internet.
   Cada vez que publiques cambios, sube el número de VERSION.
   Solo toca sus propias cachés (las que empiezan con "mediterraneo-"), para no afectar a Evolución. */
const PREFIJO = 'mediterraneo-';
const VERSION = PREFIJO + 'v1.3.1';
const ARCHIVOS = ['./', 'index.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIJO) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Usa lo guardado al instante y lo renueva en segundo plano cuando hay internet.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const guardado = await c.match(e.request, { ignoreSearch: true });
    const red = fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; });
    if (guardado) { e.waitUntil(red.catch(() => {})); return guardado; }
    return red.catch(async () => (e.request.mode === 'navigate' ? (await c.match('index.html')) || (await c.match('./')) : Response.error()));
  }));
});
