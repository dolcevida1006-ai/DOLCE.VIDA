// Solicitudes que llegan de la página: se revisan en Pedidos y, al aceptarlas, pasan a cotización.
import { store } from '../core/store.js';
import * as nube from '../core/cloud.js';
import { dinero, esc, fechaAmigable, hoyISO, nuevoId } from '../core/format.js';
import * as acc from '../core/actions.js';
import { guardable, renglonEnvio } from '../core/entrega.js';
import { leeNotas, revisaEnvio, revisaItem } from '../core/pagina.js';
import { avisaDescartada, clientePorTelefono, guardaLugar, olvidaAviso, preciosPublicados } from '../core/conexion.js';
import { icon } from '../ui/icons.js';
import { toast, vibrar } from '../ui/ui.js';
import { abrirWhatsApp, textoPedido } from './cotizacion.js';

const corto = (t, n) => String(t ?? '').slice(0, n);
/** Prepara los renglones con TUS precios. Lo que mandó el navegador del cliente solo sirve para comparar. */
export function preparaSolicitud(s) {
  const A = preciosPublicados(), n = leeNotas(s.notas);
  const renglones = (Array.isArray(s.items) ? s.items : []).slice(0, 30).map(it => {
    const cantidad = Math.min(999, Math.max(1, Math.round(Number(it.cantidad) || 1))), dijo = Number(it.precio) || 0;
    const base = { id: nuevoId('it'), nombre: corto(it.nombre, 80) || 'Producto', presentacion: corto(it.presentacion, 300), cantidad };
    const vieja = store.byId('recetas', it.recetaId), pres = vieja?.presentaciones?.find(p => p.id === it.presentacionId);
    if (pres) return { ...base, recetaId: vieja.id, presentacionId: pres.id, nombre: vieja.nombre, presentacion: pres.nombre, precio: pres.precio, dijo };
    if (it.presentacionId === 'envio') { const e = revisaEnvio(A, n); n.km = e.km; return { ...renglonEnvio(e, 0, base), precio: e.precio, dijo }; }
    const v = revisaItem(A, it), r = v.producto?.receta ? store.byId('recetas', v.producto.receta) : null, x = { ...base, libre: true, recetaId: r ? r.id : '', precio: v.precio, dijo };
    if (v.producto) x.nombre = v.producto.nombre;
    if (r && v.precio != null) {
      const rinde = Number(r.rinde) || 1, por = v.piezas || v.parte * rinde, emp = (r.presentaciones || []).find(p => Number(p.porciones) === (v.piezas ? 1 : rinde));
      x.porciones = Math.round(por * 1000) / 1000; x.extras = (emp?.extras || []).map(e => ({ ...e, cantidad: (Number(e.cantidad) || 0) * (v.piezas || 1) }));
    }
    return x;
  });
  return { n, renglones };
}
/** Notas del pedido: el lugar y el horario van aparte, en la entrega */
function notasPedido(s, n) {
  if (!n.deLaPagina) return corto(s.notas, 500);
  return [n.ocasion && `Ocasión: ${n.ocasion}`, n.notas].filter(Boolean).join('\n');
}


const listas = new Map(); // lo que ya se ajustó a mano no se pierde si la pantalla se vuelve a dibujar
const total = (d) => d.renglones.reduce((a, it) => a + it.cantidad * (Number(it.precio) || 0), 0);
/** Las que faltan por responder (si ya hay un pedido con ese origen, quedó atendida) */
export const porResponder = () => (store.solicitudes || []).filter(s => !store.get('pedidos').some(p => p.solicitudId === s.id));

export function tarjetasSolicitud(lista) {
  return lista.map((s, k) => {
    if (!listas.has(s.id)) listas.set(s.id, preparaSolicitud(s));
    const d = listas.get(s.id), n = d.n, falta = d.renglones.filter(x => x.precio == null).length, cambia = d.renglones.filter(x => x.precio != null && !x.tocado && Math.abs(x.precio - x.dijo) > 0.5);
    const c = clientePorTelefono(s.telefono), veces = c ? store.get('pedidos').filter(p => p.clienteId === c.id && p.estado === 'Entregado').length : 0;
    return `<article class="tarjeta sol" style="--i:${k}" data-sol="${esc(s.id)}">
      <div class="flex entre"><b class="pedido-cliente">${esc(s.nombre)}</b><span class="tenue" style="font-size:.78rem">${esc(new Date(s.creado).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}</span></div>
      <p class="muted" style="font-size:.88rem">Para ${esc(fechaAmigable(s.fecha || hoyISO()).toLowerCase().replace(/^(?!hoy|mañana|ayer)/, 'el '))}${n.hora ? `, ${esc(n.hora)}` : ''}${n.ocasion ? `. ${esc(n.ocasion)}` : ''}</p>
      <p class="muted" style="font-size:.88rem">${s.telefono ? `Tel. ${esc(s.telefono)}. ` : ''}${c ? (veces ? `Ya te ha comprado ${veces} ${veces === 1 ? 'vez' : 'veces'}${c.nombre !== s.nombre ? ` como ${esc(c.nombre)}` : ''}.` : 'Ya está en tus clientes.') : 'Cliente nuevo.'}</p>
      <div class="mt">${d.renglones.map((it, i) => `<div class="sol-renglon"><span><b>${it.cantidad > 1 ? `${it.cantidad} × ` : ''}${esc(it.nombre)}</b>${it.presentacion ? `<small>${esc(it.presentacion)}</small>` : ''}</span>
        <div class="prefijo pag-precio"><span>$</span><input class="entrada" type="number" inputmode="decimal" min="0" step="any" data-precio="${i}" value="${it.precio ?? ''}" placeholder="Cotizar" aria-label="Precio de ${esc(it.nombre)}"></div></div>`).join('')}</div>
      ${falta ? `<p class="sol-aviso">${falta > 1 ? `Faltan ${falta} precios` : 'Falta un precio'}: escríbelo antes de aceptar.</p>` : ''}
      ${cambia.length ? `<p class="sol-aviso">El cliente vio otro precio: ${cambia.map(x => `${esc(x.nombre)} ${dinero(x.dijo)}`).join(', ')}. Aquí están los tuyos.</p>` : ''}
      ${n.deLaPagina ? `<p class="sol-entrega">${n.recoge ? 'Pasa a recoger' : esc(n.entrega)}${n.ref ? `<br>${esc(n.ref)}` : ''}${n.mapa ? `<br><a href="${esc(n.mapa)}" target="_blank" rel="noopener">Ver en el mapa</a>` : ''}</p>${n.notas ? `<div class="aviso rosa mt">${icon('pedidos')}<div>${esc(n.notas)}</div></div>` : ''}`
        : s.notas ? `<div class="aviso rosa mt">${icon('pedidos')}<div>${esc(s.notas)}</div></div>` : ''}
      <div class="flex entre mt"><span class="tenue">Total</span><b style="font-size:1.2rem" data-total>${dinero(total(d))}</b></div>
      <div class="flex mt" style="gap:8px"><button class="btn btn-texto" data-descartar aria-label="Descartar la solicitud de ${esc(s.nombre)}">${icon('basura', { size: 18 })}</button>
        <button class="btn btn-primario" style="flex:1" data-aceptar>${icon('whatsapp', { size: 18 })}Aceptar y mandar precio</button></div>
    </article>`;
  }).join('');
}

function aceptar(s, d, c) {
  const i = d.renglones.findIndex(it => it.precio == null);
  if (i >= 0) { toast(`Falta el precio de ${d.renglones[i].nombre}`, { tipo: 'error' }); c.querySelector(`[data-precio="${i}"]`).focus(); return; }
  if (!d.renglones.length) { toast('Esta solicitud no trae productos', { tipo: 'error' }); return; }
  const cliente = clientePorTelefono(s.telefono), otro = cliente && cliente.nombre.trim().toLowerCase() !== s.nombre.trim().toLowerCase();
  const p = acc.guardarPedido({
    cliente: cliente ? cliente.nombre : corto(s.nombre, 80), clienteId: cliente?.id, items: d.renglones.map(({ dijo, tocado, ...it }) => it),
    fecha: /^\d{4}-\d\d-\d\d$/.test(s.fecha) ? s.fecha : hoyISO(), hora: d.n.h24 || '12:00',
    notas: [otro && `Pidió: ${corto(s.nombre, 80)}`, notasPedido(s, d.n)].filter(Boolean).join('\n'), ...(d.n.deLaPagina ? { folio: d.n.folio, entrega: guardable({ modo: d.n.recoge ? 'recoger' : 'domicilio', dir: d.n.entrega, ref: d.n.ref, lat: d.n.lat, lng: d.n.lng, km: d.n.km, horario: /m\.?$/i.test(d.n.hora) ? '' : d.n.hora }) } : {}), estado: 'Cotización', solicitudId: s.id, solicitado: s.creado,
  }, { telefono: corto(s.telefono, 20) });
  if (!d.n.recoge && d.n.entrega) guardaLugar(p.clienteId, { dir: d.n.entrega, ref: d.n.ref, lat: d.n.lat, lng: d.n.lng });
  // WhatsApp se abre antes de esperar a la nube: iPhone bloquea ventanas que no salen directo del toque
  if (s.telefono) abrirWhatsApp(s.telefono, textoPedido(p));
  listas.delete(s.id); vibrar(12);
  nube.borrar('solicitudes', s.id).catch(() => {});
  toast(`Listo: la cotización de ${p.cliente} está en Pedidos`, { duracion: 5000 });
}
function descartar(s) {
  nube.borrar('solicitudes', s.id).catch(() => toast('No se pudo borrar. Revisa tu conexión.', { tipo: 'error' })); avisaDescartada(s);
  toast('Solicitud descartada', { duracion: 7000, accion: { label: 'Deshacer', fn: () => { nube.escribir('solicitudes', s).catch(() => {}); olvidaAviso(s.id).catch(() => {}); } } });
}

/** Conecta precios y botones de las solicitudes dentro de `raiz` */
export function activarSolicitudes(raiz) {
  const cual = (e) => { const c = e.target.closest('[data-sol]'); return c && { c, s: (store.solicitudes || []).find(x => x.id === c.dataset.sol), d: listas.get(c.dataset.sol) }; };
  raiz.addEventListener('input', (e) => { if (!e.target.dataset.precio) return; const x = cual(e); if (!x?.d) return; const it = x.d.renglones[+e.target.dataset.precio]; it.precio = e.target.value === '' ? null : Math.max(0, Number(e.target.value) || 0); it.tocado = true; x.c.querySelector('[data-total]').textContent = dinero(total(x.d)); });
  raiz.addEventListener('click', (e) => { const x = cual(e); if (!x?.s) return; if (e.target.closest('[data-aceptar]')) aceptar(x.s, x.d, x.c); else if (e.target.closest('[data-descartar]')) descartar(x.s); });
}
