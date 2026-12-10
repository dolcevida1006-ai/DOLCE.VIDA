// Service worker de Dolce.vida
// Estrategia: "red primero" para archivos propios (siempre la versión más nueva
// si hay internet) y caché como respaldo para abrir sin conexión.
const CACHE = 'dolcevida-v2.3.0';
const BASE = [
  './', 'index.html', 'css/app.css', 'manifest.json',
  'img/logo-600.jpg', 'img/icon-192.png', 'img/icon-512.png', 'img/apple-touch-icon.png',
  'js/app.js', 'js/router.js', 'js/tema.js', 'js/sesion.js', 'js/firebase-config.js',
  'js/core/units.js', 'js/core/format.js', 'js/core/calc.js', 'js/core/migrate.js', 'js/core/store.js', 'js/core/cloud.js', 'js/core/actions.js',
  'js/ui/ui.js', 'js/ui/icons.js',
  'js/views/comun.js', 'js/views/sync.js', 'js/views/inicio.js', 'js/views/pedidos.js', 'js/views/pedidoForm.js', 'js/views/stock.js',
  'js/views/recetas.js', 'js/views/recetaForm.js', 'js/views/analisis.js', 'js/views/clientes.js', 'js/views/ajustes.js',
  'js/views/login.js', 'js/views/cotizacion.js',
  'js/core/analitica.js', 'js/core/ics.js', 'js/views/analisisPro.js', 'js/views/cocina.js', 'js/views/etiquetas.js',
  'js/views/alertas.js', 'js/views/catalogo.js', 'img/guia-cotizacion.svg', 'catalogo.html', 'css/catalogo.css', 'js/catalogo-publico.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase maneja su propia conexión y caché
  if (/googleapis\.com\/(google\.firestore|identitytoolkit)|firestore\.googleapis|securetoken/.test(url.href)) return;

  const propio = url.origin === location.origin;
  const cdn = /fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|gstatic\.com\/firebasejs/.test(url.href);
  if (!propio && !cdn) return;

  if (propio) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
    );
  } else {
    // Librerías externas con versión fija: caché primero
    e.respondWith(
      caches.match(req).then(r => r || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
        return res;
      }))
    );
  }
});
