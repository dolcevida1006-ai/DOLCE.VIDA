// Piezas compartidas entre vistas: cabeceras, tarjetas de pedido y su detalle.
import { store } from '../core/store.js';
import { dinero, esc, fechaAmigable, fechaLarga, relativo } from '../core/format.js';
import { costoPedido, pagadoPedido, saldoPedido, momentoPedido, simularStock, pedidosActivos } from '../core/calc.js';
import { aDonde, comoLlegar, cuandoLlega, enlaceMapa, entregaDe } from '../core/entrega.js';
import * as acc from '../core/actions.js';
import { icon, destello } from '../ui/icons.js';
import { abrirSheet, anillo, colorNivel, confeti, confirmar, copiarTexto, hacerDeslizable, toast, vibrar } from '../ui/ui.js';
import { abrirWhatsApp, abrirCotizacion, textoPedido } from './cotizacion.js';
import { abrirEtiquetas } from './etiquetas.js';
import { abrirEnCalendario, calendario } from '../core/ics.js';

export function ir(ruta) { location.hash = ruta; }

export function cabecera({ eyebrow = '', titulo = '', acciones = '' }) {
  return `<header class="cab">
    <div class="cab-txt">
      ${eyebrow ? `<div class="cab-eyebrow">${destello(9)}${eyebrow}</div>` : ''}
      <h1>${titulo}</h1>
    </div>
    ${acciones ? `<div class="cab-acciones">${acciones}</div>` : ''}
  </header>`;
}

export function cabeceraVolver(titulo, { destino = null, extra = '' } = {}) {
  return `<header class="cab-volver">
    <button class="btn-icono" data-volver="${destino ?? ''}" aria-label="Volver">${icon('izquierda')}</button>
    <h1>${titulo}</h1>${extra}
  </header>`;
}

export function activarVolver(el) {
  el.querySelectorAll('[data-volver]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.volver) ir(b.dataset.volver);
    else if (history.length > 1) history.back();
    else ir('#/inicio');
  }));
}

// Sin verde ni rojo: esos colores significan "libre" y "falta" en las barras de insumos
const COLORES = ['#E5869F', '#9B7FD1', '#E09A35', '#5B8FD6', '#4FB3B0', '#C27BC0', '#A47A62', '#F2A65A'];
export function colorPedido(id) {
  // Los pedidos por entregar llevan colores consecutivos para que nunca se repitan entre sí
  const i = pedidosActivos(store.get('pedidos')).findIndex(p => p.id === id);
  if (i >= 0) return COLORES[i % COLORES.length];
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORES[h % COLORES.length];
}

export const ESTADO_ESTILO = {
  'Cotización': 'lila', 'Pendiente': 'rosa', 'Preparado': 'miel', 'Entregado': 'verde', 'Cancelado': 'gris',
};

export function etiquetaEstado(estado) {
  return `<span class="etiqueta ${ESTADO_ESTILO[estado] || ''}">${esc(estado)}</span>`;
}

export const textoItem = (it) => `${it.cantidad} ${it.nombre}${it.presentacion && !/^completo$/i.test(it.presentacion) ? ` · ${it.presentacion}` : ''}`;

/** Chip de urgencia según cuánto falta para la entrega */
export function urgencia(p) {
  const m = momentoPedido(p);
  if (!m || !['Pendiente', 'Preparado'].includes(p.estado)) return { clase: '', chip: '' };
  const horas = (m - new Date()) / 36e5;
  if (horas < 0) return { clase: 'urgente', chip: `<span class="etiqueta rojo latido">${icon('alerta', { size: 13, trazo: 2.4 })}Retrasado</span>` };
  if (horas <= 24 && p.estado === 'Pendiente') return { clase: 'urgente', chip: `<span class="etiqueta rojo">${icon('reloj', { size: 13, trazo: 2.4 })}${relativo(m)}</span>` };
  if (p.estado === 'Preparado') return { clase: 'listo', chip: `<span class="etiqueta miel">${icon('brillo', { size: 13 })}Listo para entregar</span>` };
  return { clase: '', chip: '' };
}

/** Tarjeta de pedido con swipe. `sim` = resultado de simularStock (opcional) */
export function tarjetaPedido(p, sim = null, i = 0) {
  const u = urgencia(p);
  const info = sim?.porPedido.get(p.id);
  const saldo = saldoPedido(p), lugar = entregaDe(p);
  const activo = ['Pendiente', 'Preparado'].includes(p.estado);
  const izquierda = p.estado === 'Cotización' ? `<div class="swipe-izq"><button class="swipe-accion verde" data-accion="aprobado" data-id="${esc(p.id)}">${icon('check')}Aprobado</button></div>` : activo ? `
    <div class="swipe-izq">
      ${p.estado === 'Pendiente' ? `<button class="swipe-accion miel" data-accion="preparado" data-id="${esc(p.id)}">${icon('pastel')}Listo</button>` : ''}
      <button class="swipe-accion verde" data-accion="entregado" data-id="${esc(p.id)}">${icon('check')}Entregar</button>
    </div>` : '';
  return `
  <div class="swipe" style="--i:${i}">
    ${izquierda}
    <div class="swipe-der">
      <button class="swipe-accion lila" data-accion="editar" data-id="${esc(p.id)}">${icon('editar')}Editar</button>
      <button class="swipe-accion rojo" data-accion="borrar" data-id="${esc(p.id)}">${icon('basura')}Borrar</button>
    </div>
    <article class="tarjeta tocable pedido-tarjeta swipe-frente ${u.clase}" style="--color:${colorPedido(p.id)}" data-pedido="${esc(p.id)}">
      <div class="pedido-cab">
        <div>
          <div class="pedido-cliente">${esc(p.cliente)}</div>
          <div class="pedido-cuando">${icon('calendario', { size: 14 })}${fechaAmigable(p.fecha)}${cuandoLlega(p) ? ` · ${esc(cuandoLlega(p))}` : ''}</div>
          ${lugar.modo ? `<div class="pedido-cuando pedido-lugar">${icon(lugar.modo === 'recoger' ? 'tienda' : 'diana', { size: 14 })}<span>${esc(aDonde(lugar))}</span></div>` : ''}
        </div>
        ${u.chip || etiquetaEstado(p.estado)}
      </div>
      <div class="pedido-items">${(p.items || []).map(it => `<span>${esc(textoItem(it))}</span>`).join('')}</div>
      <div class="pedido-pie">
        <div class="pedido-dinero">${dinero(p.total)}${saldo > 0.009 && p.estado !== 'Cotización' ? `<small>Resta ${dinero(saldo)}</small>` : p.estado !== 'Cotización' ? '<small>Pagado ✓</small>' : ''}</div>
        ${p.estado === 'Cotización' ? `<button class="btn btn-suave btn-chico" data-accion="aprobado" data-id="${esc(p.id)}">${icon('check', { size: 16, trazo: 2.4 })}Marcar aprobado</button>` : ''}
        ${info && activo ? `<div class="pedido-insumos">
            <div>Insumos${info.faltantes.length ? `<small>Falta: ${esc(info.faltantes.map(f => f.insumo.nombre).join(', '))}</small>` : `<small style="color:var(--verde)">Completos</small>`}</div>
            ${anillo(info.porcentaje, { size: 42, grosor: 4.5, color: colorNivel(info.porcentaje) })}
          </div>` : ''}
      </div>
    </article>
  </div>`;
}

/** Conecta swipes, toques y acciones de las tarjetas de pedido dentro de `raiz` */
export function activarTarjetasPedido(raiz) {
  raiz.querySelectorAll('.swipe').forEach(s => hacerDeslizable(s));
  raiz.querySelectorAll('[data-pedido]').forEach(c => c.addEventListener('click', () => abrirDetallePedido(c.dataset.pedido)));
  raiz.querySelectorAll('[data-accion]').forEach(b => b.addEventListener('click', (e) => {
    e.stopPropagation();
    accionPedido(b.dataset.accion, b.dataset.id, b);
  }));
}

export async function accionPedido(accion, id, origen = null) {
  if (accion === 'aprobado') {
    const r = acc.cambiarEstado(id, 'Pendiente');
    vibrar(12);
    toast(`Pedido aprobado para ${fechaAmigable(r.pedido.fecha).toLowerCase()}`, { duracion: 5000, accion: { label: 'Deshacer', fn: () => acc.cambiarEstado(id, r.anterior) } });
  } else if (accion === 'preparado') {
    acc.cambiarEstado(id, 'Preparado');
    toast('¡Listo para entregar! 🧁');
  } else if (accion === 'entregado') {
    const r = acc.cambiarEstado(id, 'Entregado');
    const rect = origen?.getBoundingClientRect();
    confeti(rect ? { x: rect.left + rect.width / 2, y: rect.top } : null);
    toast('Pedido entregado. Insumos descontados del stock.', {
      accion: { label: 'Deshacer', fn: () => acc.cambiarEstado(id, r.anterior) },
    });
  } else if (accion === 'editar') {
    ir(`#/pedido/${encodeURIComponent(id)}`);
  } else if (accion === 'borrar') {
    const p = store.byId('pedidos', id);
    const ok = await confirmar({ titulo: 'Eliminar pedido', mensaje: `Se borrará el pedido de <b>${esc(p?.cliente)}</b>.`, ok: 'Eliminar', peligro: true });
    if (!ok) return;
    const { deshacer } = acc.eliminarPedido(id);
    toast('Pedido eliminado', { accion: { label: 'Deshacer', fn: deshacer } });
  }
}

// ---------- Detalle de pedido (hoja) ----------

export function abrirDetallePedido(id) {
  let off = null;
  const sheet = abrirSheet({
    alto: 'full',
    titulo: '<span data-t></span>',
    contenido: '<div data-c></div>',
    onClose: () => off?.(),
  });
  const pintar = () => {
    const p = store.byId('pedidos', id);
    if (!p) { sheet.cerrar(); return; }
    const cliente = store.byId('clientes', p.clienteId), lugar = entregaDe(p);
    const sim = simularStock(store.state);
    const info = sim.porPedido.get(p.id);
    const costo = costoPedido(p);
    const pagado = pagadoPedido(p);
    const saldo = saldoPedido(p);
    const flujo = ['Pendiente', 'Preparado', 'Entregado'];
    const idx = flujo.indexOf(p.estado);
    sheet.el.querySelector('[data-t]').innerHTML = esc(p.cliente);
    sheet.cuerpo.querySelector('[data-c]').innerHTML = `
      <p class="muted" style="margin-top:-6px">${icon('calendario', { size: 15 })} ${esc(fechaLarga(p.fecha))}${cuandoLlega(p) ? ` · ${esc(cuandoLlega(p))}` : ''}</p>

      ${p.estado === 'Cotización' ? `
        <div class="aviso rosa mt">${icon('brillo')}<div><b>Es una cotización</b>Cuando el cliente te confirme, márcala como aprobada y pasa a tus próximos pedidos.
          <div class="flex mt"><button class="btn btn-primario btn-chico" data-est="Pendiente">${icon('check', { size: 16 })}Marcar aprobado</button>
          <button class="btn btn-borde btn-chico" data-est="Cancelado">Descartar</button></div></div></div>`
        : p.estado === 'Cancelado' ? `<div class="aviso mt">${icon('alerta')}<div><b>Pedido cancelado</b><button class="btn btn-suave btn-chico" data-est="Pendiente">Reactivar</button></div></div>`
          : `<div class="pasos-estado mt">
            ${flujo.map((e, i) => `<button class="paso ${i < idx ? 'hecho' : i === idx ? 'actual' : ''}" data-est="${e}">
              <span>${icon(i < idx ? 'check' : e === 'Pendiente' ? 'reloj' : e === 'Preparado' ? 'pastel' : 'tienda', { size: 15, trazo: 2.2 })}</span>${e}</button>`).join('')}
          </div>`}

      <div class="tarjeta mt" style="box-shadow:none;background:var(--tarjeta-2)">
        ${(p.items || []).map(it => `
          <div class="renglon">
            <div class="renglon-txt"><b>${esc(it.cantidad)} × ${esc(it.nombre)}</b><small>${esc(it.presentacion || '')} · ${dinero(it.precio)} c/u</small></div>
            <div class="renglon-val">${dinero(it.cantidad * it.precio)}<small>costo ${dinero(it.cantidad * (it.costo || 0))}</small></div>
          </div>`).join('')}
        <div class="divisor"></div>
        <div class="flex entre"><span class="muted">Total</span><b class="grande">${dinero(p.total)}</b></div>
        <div class="flex entre mt"><span class="muted">Ganancia estimada</span><b class="${p.total - costo >= 0 ? 'ganancia' : 'perdida'}">${dinero(p.total - costo)} (${p.total > 0 ? Math.round(((p.total - costo) / p.total) * 100) : 0}%)</b></div>
      </div>

      ${lugar.modo ? `<div class="seccion"><h2>Entrega</h2></div>
      <div class="tarjeta pedido-entrega" style="box-shadow:none;background:var(--tarjeta-2)"><b>${esc(lugar.modo === 'recoger' ? 'Pasa a recoger' : lugar.dir || (lugar.lat ? 'Punto marcado en el mapa' : 'A domicilio, falta la dirección'))}</b>
        ${lugar.modo === 'domicilio' ? `${lugar.ref ? `<p>${esc(lugar.ref)}</p>` : ''}${lugar.km != null ? `<p class="muted">A ${esc(lugar.km)} km aprox.</p>` : ''}
        ${comoLlegar(lugar) ? `<div class="flex mt"><a class="btn btn-suave btn-chico" href="${esc(comoLlegar(lugar))}" target="_blank" rel="noopener">${icon('diana', { size: 16 })}Cómo llegar</a><button class="btn btn-borde btn-chico" data-copia-dir>${icon('copiar', { size: 16 })}Copiar</button></div>` : ''}` : ''}</div>` : ''}

      <div class="seccion"><h2>Pagos</h2>${saldo > 0.009 ? `<span class="etiqueta rojo">Resta ${dinero(saldo)}</span>` : '<span class="etiqueta verde">Pagado</span>'}</div>
      <div class="tarjeta" style="box-shadow:none;background:var(--tarjeta-2)">
        ${(p.pagos || []).length ? p.pagos.map(x => `
          <div class="renglon"><div class="renglon-txt"><b>${dinero(x.monto)}</b><small>${esc(fechaAmigable(x.fecha))}${x.nota ? ` · ${esc(x.nota)}` : ''}</small></div>
          <button class="btn-icono" style="width:34px;height:34px;box-shadow:none" data-borrar-pago="${esc(x.id)}" aria-label="Quitar pago">${icon('x', { size: 16 })}</button></div>`).join('')
        : '<p class="tenue" style="font-size:.88rem">Sin pagos registrados.</p>'}
        ${saldo > 0.009 ? `
          <div class="fila mt" style="align-items:flex-end">
            <div class="campo prefijo" style="margin:0"><span>$</span><input type="number" inputmode="decimal" data-monto placeholder="${Math.round(saldo)}"></div>
            <button class="btn btn-suave" data-pagar style="flex:0 0 auto">Registrar</button>
          </div>
          <div class="flex mt" style="gap:6px;flex-wrap:wrap">
            <button class="chip" data-rapido="${Math.round(p.total / 2 * 100) / 100}">Anticipo 50%</button>
            <button class="chip" data-rapido="${saldo}">Todo (${dinero(saldo)})</button>
          </div>` : ''}
      </div>

      ${info && ['Pendiente'].includes(p.estado) ? `
        <div class="seccion"><h2>Insumos</h2>${anillo(info.porcentaje, { size: 44, color: colorNivel(info.porcentaje) })}</div>
        ${info.faltantes.length ? `<div class="aviso rojo">${icon('carrito')}<div><b>Te falta comprar</b>${info.faltantes.map(f => esc(f.insumo.nombre)).join(', ')}
          <button class="btn btn-borde btn-chico" data-ir="#/stock/super">Ver lista del súper</button></div></div>`
        : `<div class="aviso verde">${icon('check')}<div><b>Tienes todo</b>Los insumos para este pedido ya están apartados.</div></div>`}` : ''}

      ${lugar.notas ? `<div class="seccion"><h2>Notas</h2></div><div class="aviso rosa">${icon('pedidos')}<div style="white-space:pre-line">${esc(lugar.notas)}</div></div>` : ''}
      ${p.solicitudId ? `<p class="tenue" style="font-size:.8rem;margin-top:8px">Llegó de tu página${lugar.folio ? `, folio ${esc(lugar.folio)}` : ''}. Tu cliente ve ahí cada cambio de estado, precio o fecha.</p>` : ''}

      <div class="seccion"><h2>Acciones</h2></div>
      <div class="rejilla" style="grid-template-columns:1fr 1fr">
        <button class="btn btn-borde" data-wa>${icon('whatsapp', { size: 18 })}WhatsApp</button>
        <button class="btn btn-borde" data-pdf>${icon('pdf', { size: 18 })}Cotización</button>
        <button class="btn btn-borde" data-editar>${icon('editar', { size: 18 })}Editar</button>
        <button class="btn btn-borde" data-duplicar>${icon('duplicar', { size: 18 })}Repetir</button>
        <button class="btn btn-borde" data-etiquetas>${icon('etiqueta', { size: 18 })}Etiquetas</button>
        <button class="btn btn-borde" data-calendario>${icon('campana', { size: 18 })}Recordatorio</button>
      </div>
      <button class="btn btn-texto btn-bloque mt" style="color:var(--rojo)" data-borrar>${icon('basura', { size: 17 })}Eliminar pedido</button>
      ${cliente?.telefono ? '' : `<p class="tenue centro" style="font-size:.78rem;margin-top:6px">Tip: agrega el teléfono del cliente para enviarle WhatsApp directo.</p>`}
    `;
    const c = sheet.cuerpo;
    c.querySelectorAll('[data-est]').forEach(b => b.onclick = async () => {
      const est = b.dataset.est;
      if (est === p.estado) return;
      if (p.estado === 'Entregado') {
        const ok = await confirmar({ titulo: 'Regresar estado', mensaje: 'Los insumos que se descontaron volverán al stock.', ok: 'Sí, regresar' });
        if (!ok) return;
      }
      const r = acc.cambiarEstado(p.id, est);
      vibrar(12);
      if (est === 'Entregado') {
        const rect = b.getBoundingClientRect();
        confeti({ x: rect.left + rect.width / 2, y: rect.top });
        toast('¡Entregado! Stock actualizado.', { accion: { label: 'Deshacer', fn: () => acc.cambiarEstado(p.id, r.anterior) } });
      }
    });
    const inMonto = c.querySelector('[data-monto]');
    c.querySelectorAll('[data-rapido]').forEach(b => b.onclick = () => { inMonto.value = b.dataset.rapido; inMonto.focus(); });
    c.querySelector('[data-pagar]')?.addEventListener('click', () => {
      const m = parseFloat(inMonto.value);
      if (!(m > 0)) { inMonto.focus(); return; }
      acc.registrarPago(p.id, m, pagado === 0 ? 'Anticipo' : 'Abono');
      toast(`Pago de ${dinero(m)} registrado`);
    });
    c.querySelectorAll('[data-borrar-pago]').forEach(b => b.onclick = () => acc.eliminarPago(p.id, b.dataset.borrarPago));
    c.querySelector('[data-wa]').onclick = () => abrirWhatsApp(cliente?.telefono, textoPedido(p, { tipo: p.estado === 'Cotización' ? 'cotizacion' : 'recordatorio' }));
    c.querySelector('[data-copia-dir]')?.addEventListener('click', async () => { await copiarTexto([lugar.dir, lugar.ref, enlaceMapa(lugar)].filter(Boolean).join('\n')); toast('Dirección copiada'); });
    c.querySelector('[data-pdf]').onclick = () => abrirCotizacion(p);
    c.querySelector('[data-etiquetas]').onclick = () => abrirEtiquetas(p);
    c.querySelector('[data-calendario]').onclick = () => {
      abrirEnCalendario(calendario([p], store.ajustes.negocio), `pedido_${String(p.cliente).trim().replace(/\W+/g, '_')}.ics`);
      toast('Agrégalo a tu Calendario: te avisará un día antes y 2 horas antes');
    };
    c.querySelector('[data-editar]').onclick = () => { sheet.cerrar(); ir(`#/pedido/${encodeURIComponent(p.id)}`); };
    c.querySelector('[data-duplicar]').onclick = () => { sheet.cerrar(); ir(`#/pedido/repetir/${encodeURIComponent(p.id)}`); };
    c.querySelector('[data-borrar]').onclick = async () => { sheet.cerrar(); await accionPedido('borrar', p.id); };
    c.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { sheet.cerrar(); ir(b.dataset.ir); });
  };
  pintar();
  off = store.on(() => pintar());
}
