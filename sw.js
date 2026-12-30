// Service worker de Dolce.vida
// Estrategia: "caché primero". La app abre al instante aunque la señal sea mala;
// cada versión nueva se descarga completa en segundo plano y se usa al terminar.
// IMPORTANTE: cambia CACHE en cada versión que subas, o los teléfonos no se enteran.
const CACHE = 'dolcevida-v2.9.0';
const BASE = [
  './', 'index.html', 'css/app.css', 'manifest.json',
  'img/logo-600.jpg', 'img/icon-192.png', 'img/icon-512.png', 'img/apple-touch-icon.png',
  'js/app.js', 'js/router.js', 'js/tema.js', 'js/sesion.js', 'js/firebase-config.js',
  'js/core/units.js', 'js/core/format.js', 'js/core/calc.js', 'js/core/migrate.js', 'js/core/store.js', 'js/core/cloud.js', 'js/core/actions.js',
  'js/ui/ui.js', 'js/ui/icons.js',
  'js/views/comun.js', 'js/views/sync.js', 'js/views/inicio.js', 'js/views/pedidos.js', 'js/views/pedidoForm.js', 'js/views/stock.js',
  'js/views/recetas.js', 'js/views/recetaForm.js', 'js/views/analisis.js', 'js/views/clientes.js', 'js/views/ajustes.js',
  'js/views/login.js', 'js/views/cotizacion.js', 'js/views/disenosCotizacion.js',
  'js/core/analitica.js', 'js/core/conexion.js', 'js/core/entrega.js', 'js/core/recorte.js', 'js/views/mapa.js', 'js/core/visitas.js', 'js/views/solicitudes.js', 'js/views/analisisPagina.js', 'js/core/pagina.js', 'js/views/pagina.js', 'js/core/ics.js', 'js/views/analisisPro.js', 'js/views/cocina.js', 'js/views/etiquetas.js',
  'js/views/alertas.js', 'js/views/resumenes.js', 'js/views/catalogo.js', 'img/guia-cotizacion.svg', 'catalogo.html', 'css/catalogo.css', 'js/catalogo-publico.js',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' evita copias viejas del navegador al bajar la versión nueva
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(BASE.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (!r.ok) throw new Error(u); return c.put(u, r); }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const guardar = (req, res) => {
  if (res.ok || res.type === 'opaque') { const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase maneja su propia conexión y caché
  if (/googleapis\.com\/(google\.firestore|identitytoolkit)|firestore\.googleapis|securetoken/.test(url.href)) return;

  const propio = url.origin === location.origin;
  const cdn = /fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|gstatic\.com\/firebasejs/.test(url.href);
  if (!propio && !cdn) return;
  // sw.js nunca se sirve de la caché
  if (propio && url.pathname.endsWith('/sw.js')) return;

  e.respondWith(
    caches.match(req, { ignoreSearch: propio }).then(r => r || fetch(req).then(res => guardar(req, res)))
      .catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error())
  );
});
