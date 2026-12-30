// =====================================================================
// DOLCE.VIDA — arranque de la app (una sola página, navegación por hash)
// =====================================================================
import { store } from './core/store.js';
import { icon } from './ui/icons.js';
import { hoyISO } from './core/format.js';
import { cerrarTodosLosSheets, cerrarSwipe, toast, vibrar } from './ui/ui.js';
import { ruta, parsear } from './router.js';
import { aplicarTema } from './tema.js';
import { arrancarNube } from './sesion.js';
import { iniciarConexion } from './core/conexion.js';
import { pintarLogin } from './views/login.js';

import inicio from './views/inicio.js';
import pedidos from './views/pedidos.js';
import pedidoForm from './views/pedidoForm.js';
import stock from './views/stock.js';
import recetas from './views/recetas.js';
import recetaForm from './views/recetaForm.js';
import analisis from './views/analisis.js';
import clientes from './views/clientes.js';
import ajustes from './views/ajustes.js';
import cocina from './views/cocina.js';
import pagina from './views/pagina.js';
import { porResponder } from './views/solicitudes.js';

const VISTAS = { inicio, pedidos, pedido: pedidoForm, stock, recetas, receta: recetaForm, analisis, clientes, ajustes, cocina, pagina };

const NAV = [
  ['inicio', 'Inicio', 'home'],
  ['pedidos', 'Pedidos', 'pedidos'],
  ['recetas', 'Recetas', 'recetas'],
  ['stock', 'Stock', 'stock'],
  ['analisis', 'Análisis', 'analisis'],
];

const app = document.getElementById('app');
let nav = null;
let vistaActual = null;
let listo = false;

function crearNav() {
  nav = document.createElement('nav');
  nav.className = 'nav';
  nav.setAttribute('aria-label', 'Secciones');
  nav.innerHTML = `<span class="nav-burbuja"></span>${NAV.map(([id, t, ic]) => `<a href="#/${id}" data-nav="${id}">${icon(ic, { size: 23 })}<span>${t}</span></a>`).join('')}`;
  document.body.appendChild(nav);
  addEventListener('resize', moverBurbuja);
}

function moverBurbuja() {
  const a = nav?.querySelector('a.activo');
  const b = nav?.querySelector('.nav-burbuja');
  if (!a || !b) return;
  b.style.width = `${a.offsetWidth - 8}px`;
  b.style.transform = `translateX(${a.offsetLeft + 4 - 6}px)`;
}

function actualizarNav(vista) {
  if (!nav) crearNav();
  nav.classList.toggle('escondida', !!vista.sinNav);
  nav.querySelectorAll('a').forEach(a => a.classList.toggle('activo', a.dataset.nav === vista.nav));
  const pendientes = store.get('pedidos').filter(p => ['Pendiente', 'Preparado'].includes(p.estado) && p.fecha <= hoyISO()).length + porResponder().length;
  const insignia = nav.querySelector('[data-nav="pedidos"] .insignia');
  if (pendientes && !insignia) nav.querySelector('[data-nav="pedidos"]').insertAdjacentHTML('beforeend', `<span class="insignia">${pendientes}</span>`);
  else if (insignia) { if (pendientes) insignia.textContent = pendientes; else insignia.remove(); }
  requestAnimationFrame(moverBurbuja);
  // Número en el ícono de la app (iPhone con la app instalada, iOS 16.4+)
  try { pendientes ? navigator.setAppBadge?.(pendientes) : navigator.clearAppBadge?.(); } catch { /* no soportado */ }
}

function render({ animar = true } = {}) {
  if (!listo) return;
  Object.assign(ruta, parsear());
  const vista = VISTAS[ruta.nombre] || inicio;
  vistaActual = vista;
  const pintar = () => {
    const main = document.createElement('main');
    main.className = `vista ${vista.sinNav ? 'sin-nav' : ''}`;
    app.classList.toggle('sin-anim', !animar);
    try {
      vista.render(main, ruta.params, ruta.query);
    } catch (e) {
      console.error(e);
      main.innerHTML = `<div class="aviso rojo">${icon('alerta')}<div><b>Algo salió mal en esta pantalla</b>${String(e.message)}</div></div>`;
    }
    app.replaceChildren(main);
    actualizarNav(vista);
  };
  if (animar && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const t = document.startViewTransition(pintar);
    t.ready?.catch(() => {}); t.finished?.catch(() => {});
  } else pintar();
}

// Re-dibuja la vista actual cuando cambian los datos (sin animar ni perder el scroll)
let pendiente = null;
store.on(() => {
  if (!listo || !vistaActual?.live) { if (nav && vistaActual) actualizarNav(vistaActual); return; }
  clearTimeout(pendiente);
  pendiente = setTimeout(() => {
    const y = scrollY;
    const activo = document.activeElement;
    if (activo && activo.matches('input, textarea, select') && app.contains(activo) && activo.type !== 'search') return; // no interrumpir mientras se escribe
    render({ animar: false });
    scrollTo(0, y);
  }, 40);
});

addEventListener('hashchange', () => {
  cerrarTodosLosSheets();
  cerrarSwipe();
  render();
  scrollTo({ top: 0 });
});

function quitarSplash() {
  const s = document.querySelector('.splash');
  if (!s) return;
  s.classList.add('fuera');
  setTimeout(() => s.remove(), 600);
}

function mostrarApp() {
  listo = true;
  aplicarTema();
  render();
  quitarSplash();
}

// ---------- Arranque ----------
store.init();
aplicarTema();
store.on((m) => { if (m.col === 'ajustes') aplicarTema(); });
iniciarConexion(toast);
// Aviso cuando llega una solicitud con la app abierta
let conocidas = null;
store.on((m) => {
  if (m.col !== 'solicitudes') return;
  const hoy = porResponder(), nueva = conocidas && hoy.find(s => !conocidas.has(s.id)); conocidas = new Set([...(conocidas || []), ...hoy.map(s => s.id)]);
  if (nueva && listo) { vibrar([12, 60, 12]); toast(`${nueva.nombre} te pidió una cotización`, { duracion: 7000, accion: { label: 'Ver', fn: () => { location.hash = '#/pedidos/cotizaciones'; } } }); }
});

arrancarNube({
  listo: mostrarApp,
  necesitaLogin: () => {
    listo = false;
    pintarLogin(app, { continuarSinNube: mostrarApp });
    quitarSplash();
  },
});

// Service worker: la app abre sin internet y carga al instante
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const habiaControl = !!navigator.serviceWorker.controller;
  const inicio = Date.now();
  let recargar = false;
  // Versión nueva lista: recarga sola al abrir o al volver a la app, nunca mientras escribes
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaControl) return;
    if (Date.now() - inicio < 8000) location.reload(); else recargar = true;
  });
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(reg => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (recargar) location.reload(); else reg.update().catch(() => {});
    });
  }).catch(e => console.warn('SW', e)));
}
