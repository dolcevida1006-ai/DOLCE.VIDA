// Mis cotizaciones: el cliente ve en qué va cada una, sin claves ni sesión.
import { mio, guarda } from './mio.js';
import { estadoDe, vista } from './nube.js';
import { NEGOCIO } from './config.js';
import { dinero } from './productos.js';

const PASOS = [['', 'Recibida'], ['Cotización', 'Con precio'], ['Pendiente', 'Aprobada'], ['Preparado', 'Lista'], ['Entregado', 'Entregada']];
const DICE = {
  '': 'La estamos revisando. Te escribimos por WhatsApp con el precio final.', 'Cotización': 'Ya tiene precio final. Confírmanos para apartar tu fecha.',
  Pendiente: 'Tu pedido está confirmado y tu fecha apartada.', Preparado: 'Tu pedido está listo.', Entregado: 'Pedido entregado. Gracias por elegirnos.', Cancelado: 'Este pedido ya no sigue en pie. Escríbenos si quieres retomarlo.',
};
const AVISO = { 'Cotización': (s) => `Tu cotización ya tiene precio final: ${dinero(s.seg.total)}`, Pendiente: () => 'Tu pedido quedó aprobado', Preparado: () => 'Tu pedido está listo', Entregado: () => 'Tu pedido fue entregado', Cancelado: () => 'Tu pedido fue cancelado' };
const marcaDe = (s) => s.seg ? [s.seg.estado, s.seg.total, s.seg.fecha, s.seg.hora].join('|') : '';
export const novedades = () => mio.sol.filter(s => s.seg && AVISO[s.seg.estado] && s.visto !== marcaDe(s));
export const textoAviso = (s) => { const antes = (s.visto || '').split('|'); return antes[0] === s.seg.estado ? 'Hay cambios en tu pedido' : AVISO[s.seg.estado](s); };
const cerrada = (s) => ['Entregado', 'Cancelado'].includes(s.seg?.estado);

/** Lo ya entregado o cancelado se queda una semana y se va solo. Lo que sigue en pie nunca se quita */
const DURA = 7 * 864e5;
export function limpiaViejas() {
  let c = false;
  for (const s of mio.sol) { if (cerrada(s) && !s.cerro) { s.cerro = Date.now(); c = true; } else if (!cerrada(s) && s.cerro) { delete s.cerro; c = true; } }
  const quedan = mio.sol.filter(s => !(s.cerro && Date.now() - s.cerro > DURA)); if (quedan.length !== mio.sol.length) { mio.sol = quedan; c = true; }
  if (c) guarda(); return c;
}
/** Pregunta en qué va cada una. Devuelve true si algo cambió */
export async function refresca() {
  let cambio = false;
  await Promise.all(mio.sol.filter(s => !(cerrada(s) && s.visto === marcaDe(s)) && Date.now() - s.creado < 200 * 864e5).slice(0, 8).map(async s => {
    try { const n = await estadoDe(s.id); if (n && JSON.stringify(n) !== JSON.stringify(s.seg)) { s.seg = n; cambio = true; } } catch { /* sin señal: se queda lo último que supo */ }
  }));
  if (cambio) guarda(); return cambio;
}
/** Enlace que llega por WhatsApp: agrega esa solicitud a este teléfono */
export async function abreEnlace(id) {
  if (!/^[a-z0-9-]{20,60}$/i.test(id)) return false; if (mio.sol.some(s => s.id === id)) return true;
  try { const n = await estadoDe(id); if (!n) return false; mio.sol = [{ id, folio: n.folio, creado: Date.now(), fecha: n.fecha, hora: '', total: null, que: n.items.filter(i => i.nombre !== 'Envío a domicilio').map(i => i.nombre).join(', '), seg: n }, ...mio.sol].slice(0, 12); guarda(); return true; } catch { return false; }
}
export const yaVistas = () => { let c = false; for (const s of mio.sol) if (s.seg && s.visto !== marcaDe(s)) { s.visto = marcaDe(s); c = true; } if (c) guarda(); };

const dia = (f) => f ? new Date(`${f}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
const diaCorto = (f) => f ? new Date(`${f}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }) : '';
const hora = (h) => { const m = /^(\d\d):(\d\d)$/.exec(h || ''); return m ? `${+m[1] % 12 || 12}:${m[2]} ${+m[1] < 12 ? 'a.m.' : 'p.m.'}` : h || ''; };
limpiaViejas(); // al abrir la página
export function lista(esc) {
  limpiaViejas();
  const incluye = (g) => g?.items?.length ? `<details><summary>Ver lo que incluye</summary>${g.items.map(x => `<p class="suma"><span>${x.cantidad > 1 ? `${esc(x.cantidad)} × ` : ''}${esc(x.nombre)}<small>${esc(x.presentacion)}</small></span><b>${dinero(x.precio * x.cantidad)}</b></p>`).join('')}</details>` : '';
  if (!mio.sol.length) return '<p class="desc">Aquí aparecerán tus cotizaciones en cuanto pidas una. Este teléfono las recuerda, no necesitas cuenta.</p>';
  const todas = mio.sol.map((s, i) => {
    const g = s.seg, e = g?.estado || '', k = PASOS.findIndex(p => p[0] === e), wa = NEGOCIO.whatsapp, fecha = dia(g?.fecha || s.fecha), h = hora(g?.hora && g.estado !== 'Cotización' ? g.hora : s.hora || g?.hora);
    const txt = e === 'Cotización' ? `Hola, confirmo mi pedido ${s.folio} para el ${fecha}, por ${dinero(g.total)}.` : `Hola, tengo una duda sobre mi pedido ${s.folio}.`;
    if (cerrada(s)) return `<details class="mia cerrada"${s.visto !== marcaDe(s) ? ' open' : ''}><summary><b>${esc(s.que || 'Cotización')}</b><small>${e === 'Cancelado' ? 'Cancelada' : 'Entregada'}, ${esc(diaCorto(g.fecha || s.fecha))}</small></summary>
      <p class="dice">${DICE[e]}</p><p class="nota">Folio ${esc(s.folio)}</p>${e === 'Cancelado' ? '' : `${incluye(g)}<p class="total"><span>Total</span><span class="precio">${dinero(g.total)}</span></p>`}
      ${s.p?.length ? `<div class="fila"><button class="btn dos" data-a="repite" data-i="${i}">Pedir lo mismo</button></div>` : ''}${s.cerro ? `<p class="nota">Se quita de esta lista el ${new Date(s.cerro + DURA).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}.</p>` : ''}</details>`;
    return `<article class="mia">
      <h3>${esc(s.que || 'Cotización')}</h3><p class="nota">${esc(fecha)}${h ? `, ${esc(h)}` : ''}<br>Folio ${esc(s.folio)}</p>
      ${e === 'Cancelado' ? '' : `<ol class="avance-ped" aria-label="Avance del pedido">${PASOS.map((p, j) => `<li class="${j < k ? 'hecho' : j === k ? 'va' : ''}"${j === k ? ' aria-current="step"' : ''}>${p[1]}</li>`).join('')}</ol>`}
      <p class="dice">${DICE[e] ?? DICE['']}</p>
      ${incluye(g)}
      ${e === 'Cancelado' ? '' : `<p class="total"><span>${g ? 'Total' : 'Total estimado'}</span><span class="precio">${g ? dinero(g.total) : s.abierto && !s.total ? 'Por cotizar' : dinero(s.total)}${!g && s.abierto && s.total ? '<small> + por cotizar</small>' : ''}</span></p>
      ${g && s.total && Math.abs(g.total - s.total) > 0.5 && e === 'Cotización' ? `<p class="nota">El estimado era de ${dinero(s.total)}${s.abierto ? ', sin lo que faltaba por cotizar' : ''}.</p>` : ''}
      ${g?.anticipo ? `<p class="nota">Se aparta con un anticipo de ${dinero(g.anticipo)}.</p>` : g?.pagado && g.total - g.pagado > 0.5 ? `<p class="nota">Pagaste ${dinero(g.pagado)}, restan ${dinero(g.total - g.pagado)}.</p>` : ''}`}
      <div class="fila">${wa && !cerrada(s) ? `<a class="btn ${e === 'Cotización' ? '' : 'dos'}" target="_blank" rel="noopener" href="https://wa.me/52${wa}?text=${encodeURIComponent(txt)}">${e === 'Cotización' ? 'Confirmar por WhatsApp' : 'Escribir por WhatsApp'}</a>` : ''}${s.p?.length ? `<button class="btn dos" data-a="repite" data-i="${i}">Pedir lo mismo</button>` : ''}</div>
    </article>`;
  }), van = todas.filter((_, i) => !cerrada(mio.sol[i])), ya = todas.filter((_, i) => cerrada(mio.sol[i]));
  return van.join('') + (ya.length ? `<h3 class="ya-cerradas">Anteriores</h3>${ya.join('')}` : '') + (vista ? '<p class="nota prueba-nota">Vista previa: estas solicitudes no se mandaron.</p>' : '');
}
