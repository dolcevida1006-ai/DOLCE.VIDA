import { store } from '../core/store.js';
import { dinero, esc, fechaAmigable, normalizarTexto } from '../core/format.js';
import { saldoPedido } from '../core/calc.js';
import * as acc from '../core/actions.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, confirmar, toast, vacio } from '../ui/ui.js';
import { cabecera, colorPedido, etiquetaEstado, ir, abrirDetallePedido } from './comun.js';
import { abrirWhatsApp } from './cotizacion.js';

const ui = { busqueda: '', orden: 'gasto' };

function resumen(c) {
  const ps = store.get('pedidos').filter(p => p.clienteId === c.id);
  const entregados = ps.filter(p => p.estado === 'Entregado');
  return {
    pedidos: ps,
    n: entregados.length,
    total: entregados.reduce((a, p) => a + p.total, 0),
    ultimo: ps.map(p => p.fecha).sort().pop() || null,
    debe: ps.filter(p => p.estado !== 'Cotización' && p.estado !== 'Cancelado').reduce((a, p) => a + saldoPedido(p), 0),
  };
}

function abrirCliente(id) {
  let off = null;
  const sheet = abrirSheet({ alto: 'full', titulo: '<span data-t></span>', contenido: '<div data-c></div>', onClose: () => off?.() });
  const pintar = () => {
    const c = store.byId('clientes', id);
    if (!c) { sheet.cerrar(); return; }
    const r = resumen(c);
    sheet.el.querySelector('[data-t]').textContent = c.nombre;
    sheet.cuerpo.querySelector('[data-c]').innerHTML = `
      <div class="kpis" style="margin:0 -20px;padding:4px 20px 10px">
        <div class="kpi destacado"><div class="kpi-lbl">Ha comprado</div><div class="kpi-val">${dinero(r.total)}</div><div class="kpi-sub">${r.n} pedido${r.n === 1 ? '' : 's'} entregado${r.n === 1 ? '' : 's'}</div></div>
        <div class="kpi"><div class="kpi-lbl">Le falta pagar</div><div class="kpi-val ${r.debe > 0 ? 'perdida' : ''}">${dinero(r.debe)}</div><div class="kpi-sub">${r.ultimo ? `último: ${fechaAmigable(r.ultimo)}` : 'sin pedidos'}</div></div>
      </div>
      <div class="campo mt"><label>Nombre</label><input data-nombre value="${esc(c.nombre)}"></div>
      <div class="campo"><label>WhatsApp / teléfono</label><input data-tel type="tel" inputmode="tel" value="${esc(c.telefono || '')}" placeholder="10 dígitos"></div>
      <div class="campo"><label>Notas</label><textarea data-notas placeholder="Gustos, alergias, dirección, fechas importantes…">${esc(c.notas || '')}</textarea></div>
      <div class="rejilla" style="grid-template-columns:1fr 1fr">
        <button class="btn btn-primario" data-nuevo>${icon('plus', { size: 18 })}Nuevo pedido</button>
        <button class="btn btn-borde" data-wa ${c.telefono ? '' : 'disabled'}>${icon('whatsapp', { size: 18 })}WhatsApp</button>
      </div>
      ${(c.direcciones || []).length ? `<div class="seccion"><h2>Dónde le entregas</h2></div><div class="tarjeta" style="box-shadow:none;background:var(--tarjeta-2);padding:4px 14px">${c.direcciones.map((d, i) => `<div class="renglon"><div class="renglon-txt"><b>${esc(d.dir)}</b><small>${d.ref ? `${esc(d.ref)}. ` : ''}${d.n === 1 ? 'Una entrega pedida' : `${Number(d.n)} entregas pedidas`}</small></div>${d.lat ? `<a class="btn-icono" href="https://maps.google.com/?q=${Number(d.lat)},${Number(d.lng)}" target="_blank" rel="noopener" aria-label="Ver en el mapa">${icon('diana', { size: 18 })}</a>` : ''}<button class="btn-icono" data-quitadir="${i}" aria-label="Quitar dirección">${icon('x', { size: 16 })}</button></div>`).join('')}</div>` : ''}
      <div class="seccion"><h2>Historial <span class="contador">${r.pedidos.length}</span></h2></div>
      <div class="tarjeta" style="box-shadow:none;background:var(--tarjeta-2);padding:4px 14px">
        ${r.pedidos.length ? [...r.pedidos].sort((a, b) => b.fecha.localeCompare(a.fecha)).map(p => `<div class="renglon tocable" data-p="${esc(p.id)}">
          <div class="renglon-txt"><b>${esc((p.items || []).map(it => `${it.cantidad} ${it.nombre}`).join(', '))}</b><small>${esc(fechaAmigable(p.fecha))}</small></div>
          <div class="renglon-val">${dinero(p.total)}<small>${etiquetaEstado(p.estado)}</small></div></div>`).join('') : '<p class="tenue" style="padding:12px 0">Aún no tiene pedidos.</p>'}
      </div>
      ${!r.pedidos.length ? `<button class="btn btn-texto btn-bloque mt" style="color:var(--rojo)" data-borrar>${icon('basura', { size: 17 })}Eliminar cliente</button>` : ''}`;
    const q = (s) => sheet.cuerpo.querySelector(s);
    const guardar = () => {
      const nombre = q('[data-nombre]').value.trim();
      if (!nombre) return;
      const cambios = { ...c, nombre, telefono: q('[data-tel]').value.trim(), notas: q('[data-notas]').value.trim() };
      if (cambios.nombre !== c.nombre || cambios.telefono !== c.telefono || cambios.notas !== c.notas) {
        acc.guardarCliente(cambios);
        toast('Cliente actualizado', { duracion: 1400 });
      }
    };
    ['[data-nombre]', '[data-tel]', '[data-notas]'].forEach(s => q(s).addEventListener('change', guardar));
    sheet.cuerpo.querySelectorAll('[data-quitadir]').forEach(b => { b.onclick = () => { const antes = store.byId('clientes', c.id); acc.guardarCliente({ ...antes, direcciones: antes.direcciones.filter((_, i) => i !== +b.dataset.quitadir) }); pintar(); toast('Dirección quitada', { accion: { label: 'Deshacer', fn: () => { acc.guardarCliente(antes); pintar(); } } }); }; });
    q('[data-nuevo]').onclick = () => { sheet.cerrar(); ir(`#/pedido/nuevo?cliente=${encodeURIComponent(c.id)}`); };
    q('[data-wa]').onclick = () => abrirWhatsApp(c.telefono, `¡Hola ${c.nombre}! 🎀`);
    sheet.cuerpo.querySelectorAll('[data-p]').forEach(x => x.onclick = () => abrirDetallePedido(x.dataset.p));
    q('[data-borrar]')?.addEventListener('click', async () => {
      if (!(await confirmar({ titulo: 'Eliminar cliente', mensaje: `Se borrará ${esc(c.nombre)}.`, ok: 'Eliminar', peligro: true }))) return;
      store.remove('clientes', c.id);
      sheet.cerrar();
    });
  };
  pintar();
  off = store.on((m) => { if (m.col !== 'clientes') pintar(); });
}

export default {
  nav: 'inicio',
  live: true,
  render(el, params = []) {
    if (params[0] && store.byId('clientes', params[0])) { const id = params[0]; history.replaceState(null, '', '#/clientes'); setTimeout(() => abrirCliente(id), 60); }
    const q = normalizarTexto(ui.busqueda);
    const lista = store.get('clientes').filter(c => !q || normalizarTexto(c.nombre).includes(q) || String(c.telefono || '').includes(q))
      .map(c => ({ c, r: resumen(c) }))
      .sort((a, b) => ui.orden === 'gasto' ? b.r.total - a.r.total : ui.orden === 'reciente' ? String(b.r.ultimo).localeCompare(String(a.r.ultimo)) : a.c.nombre.localeCompare(b.c.nombre));
    el.innerHTML = `
      ${cabecera({ eyebrow: `${store.get('clientes').length} clientes`, titulo: 'Clientes', acciones: `<button class="btn-icono" data-volver aria-label="Volver">${icon('home')}</button>` })}
      <div class="buscador">${icon('buscar', { size: 18 })}<input class="entrada" type="search" placeholder="Buscar por nombre o teléfono" value="${esc(ui.busqueda)}" data-buscar></div>
      <div class="chips mb">${[['gasto', 'Mejores'], ['reciente', 'Recientes'], ['nombre', 'A-Z']].map(([v, t]) => `<button class="chip ${ui.orden === v ? 'activo' : ''}" data-orden="${v}">${t}</button>`).join('')}</div>
      ${lista.length ? `<div class="tarjeta" style="padding:4px 16px">${lista.map(({ c, r }) => `
        <div class="renglon tocable" data-c="${esc(c.id)}">
          <div class="avatar" style="color:${colorPedido(c.id)}">${esc(c.nombre.trim().charAt(0).toUpperCase() || '?')}</div>
          <div class="renglon-txt"><b>${esc(c.nombre)}</b><small>${r.n} pedido${r.n === 1 ? '' : 's'}${r.ultimo ? ` · ${fechaAmigable(r.ultimo)}` : ''}${c.telefono ? ' · 📱' : ''}</small></div>
          <div class="renglon-val">${dinero(r.total)}${r.debe > 0 ? `<small style="color:var(--rojo)">debe ${dinero(r.debe)}</small>` : ''}</div>
        </div>`).join('')}</div>`
        : vacio({ icono: 'clientes', titulo: 'Sin clientes', texto: 'Se agregan solos cuando registras un pedido.' })}`;
    el.querySelectorAll('[data-c]').forEach(r => r.onclick = () => abrirCliente(r.dataset.c));
    el.querySelectorAll('[data-orden]').forEach(b => b.onclick = () => { ui.orden = b.dataset.orden; this.render(el); });
    el.querySelector('[data-volver]').onclick = () => ir('#/inicio');
    const buscar = el.querySelector('[data-buscar]');
    buscar.addEventListener('input', () => {
      ui.busqueda = buscar.value;
      const pos = buscar.selectionStart;
      this.render(el);
      const b = el.querySelector('[data-buscar]'); b.focus(); b.setSelectionRange(pos, pos);
    });
  },
};
