// Análisis > Página: quién entra, hasta dónde llega y dónde se arrepiente.
import { store } from '../core/store.js';
import * as nube from '../core/cloud.js';
import { dinero, esc, relativo } from '../core/format.js';
import { analizaVisitas, SE_QUEDO } from '../core/visitas.js';
import { paginaAbierta, paginaPublicada } from '../core/conexion.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, vacio, vibrar } from '../ui/ui.js';
import { abrirWhatsApp } from './cotizacion.js';
import { ir } from './comun.js';

const ui = { dias: 30 }, TOPE = 1500;
// Se escuchan en vivo solo mientras la pestaña está abierta, para no gastar datos
let sus = null;
const cierra = () => { sus?.off?.(); sus = null; };
addEventListener('hashchange', () => { if (!/^#\/analisis\/pagina/.test(location.hash)) cierra(); });
function escucha(el) {
  if (sus?.dias === ui.dias) { sus.el = el; return; } const antes = sus?.datos || null; cierra(); const s = sus = { dias: ui.dias, el, datos: antes, error: '' };
  s.off = nube.suscribirDesde('visitas', 'inicio', Date.now() - ui.dias * 2 * 864e5, TOPE, (d) => { s.datos = d; s.error = ''; if (s.el.isConnected) pinta(s.el); }, (e) => { console.warn(e); s.error = /permission/i.test(`${e.code}${e.message}`) ? 'permiso' : 'red'; if (s.el.isConnected) pinta(s.el); });
}

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const plural = (n, uno, mas) => `${n} ${n === 1 ? uno : mas}`;
const cambio = (n, a) => (a >= 5 ? `${n >= a ? '+' : '−'}${Math.abs(pct(n - a, a))}% que los ${ui.dias} días antes` : `en ${ui.dias} días`);
const hace = (t) => relativo(new Date(t));
const DE = { directo: 'Enlace directo', prueba: 'Enlace de prueba', 'instagram.com': 'Instagram', 'facebook.com': 'Facebook', 'whatsapp.com': 'WhatsApp', 'google.com': 'Google' };
const nombre = (x) => x.quien ? esc(x.quien.nombre) : x.veces > 1 ? `Visitante, ${x.veces} visitas` : 'Visitante nuevo';

function filaMedia(x) {
  return `<div class="renglon vis-media"><div class="avatar">${x.quien ? esc(x.quien.nombre.charAt(0).toUpperCase()) : icon('ojo', { size: 18 })}</div>
    <div class="renglon-txt"><b>${nombre(x)}</b><small>${esc(x.pedido)}</small><small>${esc(SE_QUEDO[x.solicitud ? 10 : x.paso])}, ${esc(hace(x.fin))}${x.regreso ? '. Después sí pidió' : ''}</small></div>
    <div class="renglon-val">${x.total ? dinero(x.total) : ''}${x.quien?.telefono && !x.regreso ? `<button class="btn-icono" data-escribe="${esc(x.quien.telefono)}" data-n="${esc(x.quien.nombre)}" data-que="${esc(x.pedido)}" aria-label="Escribirle a ${esc(x.quien.nombre)}">${icon('whatsapp', { size: 18 })}</button>` : ''}</div></div>`;
}
const activaEscribe = (raiz) => raiz.querySelectorAll('[data-escribe]').forEach(b => { b.onclick = () => abrirWhatsApp(b.dataset.escribe, `Hola ${b.dataset.n.split(' ')[0]}, ¿te ayudo con tu pedido de ${b.dataset.que}? Si tienes alguna duda del precio o la entrega, con gusto lo vemos.`); });

function verEtapa(e, A) {
  const l = e.aqui.map(x => A.medias.find(m => m.id === x.id) || { ...x, quien: A.quien.get(x.v) || null, veces: A.veces(x.v) });
  const sheet = abrirSheet({ alto: 'full', titulo: e.id === 'pidio' ? 'Pidieron cotización' : 'Se quedaron aquí', subtitulo: `${e.nombre}: ${plural(l.length, 'visita', 'visitas')}`,
    contenido: l.length ? `<div class="tarjeta" style="padding:4px 16px">${l.slice(0, 60).map(x => filaMedia({ ...x, pedido: x.pedido || x.vistos || 'Solo miró' })).join('')}</div>` : vacio({ icono: 'check', titulo: 'Nadie se quedó aquí', texto: 'Todos los que llegaron siguieron adelante.' }) });
  activaEscribe(sheet.el);
}

function frasePrecio(A) {
  const p = A.precio, fin = A.embudo[4], vieron = fin.n, fueron = fin.aqui.length;
  if (vieron < 5) return `Todavía son pocos los que han visto el precio final (${vieron}). Con unos cuantos más podré decirte si el precio los detiene.`;
  const base = `De ${vieron} que vieron el precio final, ${fueron} se ${fueron === 1 ? 'fue' : 'fueron'} sin pedir (${pct(fueron, vieron)}%).`;
  if (p.nPidieron < 5 || p.nSeFueron < 5) return base;
  const d = p.seFueron / p.pidieron;
  return `${base} ${d > 1.2 ? `Quienes se van traen pedidos más caros: ${dinero(Math.round(p.seFueron))} contra ${dinero(Math.round(p.pidieron))} de quienes sí piden. Parece que el monto pesa.` : d < 0.8 ? `Pero sus pedidos eran más baratos (${dinero(Math.round(p.seFueron))}) que los de quienes sí piden (${dinero(Math.round(p.pidieron))}). Revisa si es el envío.` : `Sus pedidos costaban casi lo mismo que los de quienes sí piden (${dinero(Math.round(p.pidieron))}), así que el precio no parece ser la causa.`}`;
}

function columnas(A) {
  let l = A.porDia.map(d => ({ ...d, t2: d.t }));
  if (l.length > 31) { const s = []; for (let i = l.length; i > 0; i -= 7) { const g = l.slice(Math.max(0, i - 7), i); s.unshift({ t: g[0].t, t2: g.at(-1).t, n: g.reduce((a, d) => a + d.n, 0), s: g.reduce((a, d) => a + d.s, 0) }); } l = s; }
  const max = Math.max(1, ...l.map(d => d.n)), f = (t) => new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }), eti = (d) => (d.t === d.t2 ? f(d.t) : `${f(d.t)} al ${f(d.t2)}`), mayor = l.findIndex(d => d.n === max);
  return `<p class="vis-lee" data-lee aria-live="polite">${A.n ? `Más visitas: ${eti(l[mayor])}, ${max}` : 'Sin visitas'}</p>
    <div class="vis-cols">${l.map(d => `<button data-dice="${esc(`${eti(d)}: ${plural(d.n, 'visita', 'visitas')}${d.s ? `, ${plural(d.s, 'solicitud', 'solicitudes')}` : ''}`)}" aria-label="${esc(`${eti(d)}: ${d.n}`)}"><i style="height:${d.n ? Math.max(3, (d.n / max) * 100) : 0}%"></i></button>`).join('')}</div>
    <div class="vis-eje"><span>${f(l[0].t)}</span><span>${l[0].t === l[0].t2 ? 'Hoy' : 'Esta semana'}</span></div>
    <details class="vis-tabla"><summary>Ver en números</summary><table><thead><tr><th>${l[0].t === l[0].t2 ? 'Día' : 'Semana'}</th><th>Visitas</th><th>Solicitudes</th></tr></thead><tbody>${[...l].reverse().map(d => `<tr><td>${eti(d)}</td><td>${d.n}</td><td>${d.s}</td></tr>`).join('')}</tbody></table></details>`;
}
const barras = (l, max, valor) => l.map(([t, n, sub]) => `<div class="vis-barra"><span>${t}${sub ? `<small>${sub}</small>` : ''}</span><b>${valor ? valor(n) : n}</b><i><u style="width:${(n / Math.max(1, max)) * 100}%"></u></i></div>`).join('');

function pinta(el) {
  const chips = `<div class="chips mb">${[[7, '7 días'], [30, '30 días'], [90, '90 días']].map(([d, t]) => `<button class="chip ${ui.dias === d ? 'activo' : ''}" data-dias="${d}" aria-pressed="${ui.dias === d}">${t}</button>`).join('')}</div>`;
  const conecta = () => el.querySelectorAll('[data-dias]').forEach(b => { b.onclick = () => { ui.dias = +b.dataset.dias; vibrar(4); tabPagina(el); }; });
  if (sus.error) { el.innerHTML = `<div class="aviso">${icon('alerta')}<div><b>${sus.error === 'permiso' ? 'Falta activar el permiso en la nube' : 'No pude traer las visitas'}</b>${sus.error === 'permiso' ? 'Hay que publicar las reglas nuevas en Firebase para que la página pueda contar visitas. Está explicado en SETUP-NUBE.md.' : 'Revisa tu conexión y vuelve a entrar.'}</div></div>`; return; }
  if (!sus.datos) { el.innerHTML = `${chips}<div class="tarjeta centro" style="padding:40px"><span class="girando"></span></div>`; conecta(); return; }
  // Las visitas con el enlace de prueba solo se ven mientras la página está cerrada
  const prueba = !paginaAbierta(), A = analizaVisitas(sus.datos.filter(x => prueba || x.origen !== 'prueba'), store.state, store.solicitudes, { dias: ui.dias });
  if (!A.n) { el.innerHTML = `${chips}<div class="tarjeta">${vacio({ icono: 'tienda', titulo: 'Aún no hay visitas', texto: paginaPublicada() ? 'Comparte el enlace de tu página. Aquí verás quién entra y hasta dónde llega. Tus propias visitas desde este teléfono no cuentan.' : 'Cuando publiques tu página, aquí verás quién entra y hasta dónde llega.', accion: '<button class="btn btn-suave mt" data-mipagina>Ir a Mi página</button>' })}</div>`; conecta(); el.querySelector('[data-mipagina]').onclick = () => ir('#/pagina'); return; }
  const y = scrollY, abiertas = [...el.querySelectorAll('details')].map(d => d.open), E = A.embudo, conocidos = A.gente.filter(g => g.quien), nuevos = A.gente.length - conocidos.length, volvieron = A.gente.filter(g => !g.quien && g.n > 1).length;
  const maxSem = Math.max(...A.semana), diaTop = A.semana.indexOf(maxSem), faltan = A.medias.filter(x => !x.regreso);
  el.innerHTML = `${chips}
    ${prueba && sus.datos.some(x => x.origen === 'prueba') ? `<div class="aviso mb">${icon('ojo')}<div><b>Incluye visitas de prueba</b>Al abrir la página al público dejan de contarse.</div></div>` : ''}
    ${A.enVivo ? `<p class="vis-vivo"><i></i>${plural(A.enVivo, 'persona está', 'personas están')} en tu página ahora</p>` : ''}
    <div class="kpis">
      <div class="kpi destacado"><div class="kpi-lbl">Visitas</div><div class="kpi-val">${A.n}</div><div class="kpi-sub">${cambio(A.n, A.antes)}</div></div>
      <div class="kpi"><div class="kpi-lbl">Personas</div><div class="kpi-val">${A.personas}</div><div class="kpi-sub">${conocidos.length ? `${plural(conocidos.length, 'cliente conocido', 'clientes conocidos')}` : 'todas nuevas'}</div></div>
      <div class="kpi"><div class="kpi-lbl">Solicitudes</div><div class="kpi-val">${A.solicitudes}</div><div class="kpi-sub">${pct(A.solicitudes, A.n)}% de las visitas</div></div>
      <div class="kpi"><div class="kpi-lbl">Sin pedir</div><div class="kpi-val">${dinero(A.perdido)}</div><div class="kpi-sub">en cotizaciones a medias</div></div>
    </div>

    <div class="seccion"><h2>Hasta dónde llegan</h2></div>
    <div class="tarjeta">${E.map((e, i) => `<button class="vis-etapa" data-etapa="${i}"><span>${e.nombre}</span><b>${e.n}</b><i><u style="width:${pct(e.n, A.n)}%"></u></i><small>${i ? `${pct(e.n, A.n)}% de las visitas` : 'Toca un paso para ver quién se quedó ahí'}</small></button>`).join('')}
      ${A.aprobados ? `<p class="muted mt" style="font-size:.86rem">${plural(A.aprobados, 'ya es pedido aprobado', 'ya son pedidos aprobados')}.</p>` : ''}
      ${A.fuga ? `<div class="aviso mt">${icon('brillo')}<div><b>Donde más se van</b>${pct(A.fuga.de.n - A.fuga.a.n, A.fuga.de.n)}% de los que ${A.fuga.de.nombre.toLowerCase()} no pasan de ahí.</div></div>` : ''}</div>

    <div class="seccion"><h2>¿Se van por el precio?</h2></div>
    <div class="tarjeta"><p>${frasePrecio(A)}</p></div>

    <div class="seccion"><h2>Cotizaciones a medias <span class="contador">${faltan.length}</span></h2></div>
    <div class="tarjeta" style="padding:4px 16px">${A.medias.length ? A.medias.slice(0, 6).map(filaMedia).join('') + (A.medias.length > 6 ? `<button class="btn btn-texto btn-bloque" data-todas>Ver las ${A.medias.length}</button>` : '') : '<p class="tenue" style="padding:12px 0">Nadie dejó un pedido a medias en estos días.</p>'}</div>

    <div class="seccion"><h2>Visitas ${ui.dias > 31 ? 'por semana' : 'por día'}</h2></div>
    <div class="tarjeta">${columnas(A)}</div>

    <div class="seccion"><h2>Quién entra más seguido</h2></div>
    <div class="tarjeta" style="padding:4px 16px">${conocidos.slice(0, 8).map(g => `<button class="renglon tocable vis-persona" ${g.quien.clienteId ? `data-cliente="${esc(g.quien.clienteId)}"` : 'disabled'}><div class="avatar">${esc(g.quien.nombre.charAt(0).toUpperCase())}</div><div class="renglon-txt"><b>${esc(g.quien.nombre)}</b><small>${g.favorito ? `Mira ${esc(g.favorito)}. ` : ''}Última visita ${esc(hace(g.ultima))}</small></div><div class="renglon-val">${plural(g.n, 'visita', 'visitas')}<small>${plural(g.pidio, 'solicitud', 'solicitudes')}</small></div></button>`).join('')}
      <p class="tenue" style="font-size:.84rem;padding:12px 0">${conocidos.length ? '' : 'Verás nombres cuando alguien te pida una cotización: desde ahí la página lo reconoce. '}${nuevos ? `${plural(nuevos, 'persona aún no te ha pedido nada', 'personas aún no te han pedido nada')}${volvieron ? `; ${plural(volvieron, 'ya volvió', 'ya volvieron')} más de una vez` : ''}.` : ''}</p></div>

    <div class="seccion"><h2>Qué miran</h2></div>
    <div class="tarjeta">${A.productos.length ? barras(A.productos.slice(0, 8).map(p => [esc(p.nombre), p.n, p.pedidos ? `${plural(p.pedidos, 'vez pedido', 'veces pedido')}` : 'Nadie lo ha pedido']), A.productos[0].n) : '<p class="tenue">Todavía nadie abre un producto.</p>'}</div>

    <div class="lista dos mt"><div><div class="seccion"><h2>A qué hora entran</h2></div>
      <div class="tarjeta">${barras([['En la mañana', A.franja[0]], ['En la tarde', A.franja[1]], ['En la noche', A.franja[2]], ['De madrugada', A.franja[3]]], Math.max(...A.franja))}${A.n >= 10 ? `<p class="muted mt" style="font-size:.86rem">El día con más visitas es ${['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][diaTop]}.</p>` : ''}</div></div>
      <div><div class="seccion"><h2>De dónde llegan</h2></div><div class="tarjeta">${barras(A.origen.slice(0, 5).map(([o, n]) => [esc(DE[o] || o), n]), A.origen[0][1])}</div></div></div>
    <p class="tenue mt" style="font-size:.8rem">No cuentan tus visitas desde los teléfonos donde usas esta app, ni las de quien pidió no ser contado.${sus.datos.length >= TOPE ? ` Se muestran las ${TOPE} visitas más recientes.` : ''}</p>`;
  el.querySelectorAll('details').forEach((d, i) => { d.open = !!abiertas[i]; }); scrollTo(0, y); conecta(); activaEscribe(el);
  el.querySelectorAll('[data-etapa]').forEach(b => { b.onclick = () => verEtapa(E[+b.dataset.etapa], A); });
  el.querySelectorAll('[data-cliente]').forEach(b => { b.onclick = () => ir(`#/clientes/${encodeURIComponent(b.dataset.cliente)}`); });
  el.querySelector('[data-todas]')?.addEventListener('click', () => activaEscribe(abrirSheet({ alto: 'full', titulo: 'Cotizaciones a medias', contenido: `<div class="tarjeta" style="padding:4px 16px">${A.medias.map(filaMedia).join('')}</div>` }).el));
  const lee = el.querySelector('[data-lee]'), fijo = lee.textContent;
  el.querySelectorAll('[data-dice]').forEach(b => { const di = () => { lee.textContent = b.dataset.dice; }; b.onpointerenter = di; b.onfocus = di; b.onclick = di; b.onpointerleave = () => { if (document.activeElement !== b) lee.textContent = fijo; }; });
}
export function tabPagina(el) {
  if (!store.nubeActiva) { el.innerHTML = `<div class="tarjeta">${vacio({ icono: 'nubeOff', titulo: store.sync.modo === 'nube' ? 'Conectando con la nube' : 'Necesita la nube', texto: store.sync.modo === 'nube' ? 'En un momento aparecen las visitas de tu página.' : 'Inicia sesión en Ajustes para ver las visitas de tu página.' })}</div>`; return; }
  escucha(el); pinta(el);
}
