import { store } from '../core/store.js';
import { dinero, esc, fechaAmigable, hoyISO, isoLocal, fechaLocal, MESES, normalizarTexto } from '../core/format.js';
import { pedidosActivos, simularStock, costoPedido } from '../core/calc.js';
import { icon } from '../ui/icons.js';
import { activarSegmentado, segmentado, toast, vacio, vibrar } from '../ui/ui.js';
import { abrirEnCalendario, calendario } from '../core/ics.js';
import { activarSolicitudes, porResponder, tarjetasSolicitud } from './solicitudes.js';
import { paginaPublicada } from '../core/conexion.js';
import { cabecera, tarjetaPedido, activarTarjetasPedido, colorPedido, ir } from './comun.js';

// Estado de la vista que sobrevive a los re-render
const ui = { tab: 'proximos', busqueda: '', mes: hoyISO().slice(0, 7), dia: hoyISO() };

function coincide(p, q) {
  if (!q) return true;
  const t = normalizarTexto(q);
  return normalizarTexto(p.cliente).includes(t) || (p.items || []).some(it => normalizarTexto(it.nombre).includes(t)) || normalizarTexto(`${p.notas || ''} ${p.entrega?.dir || ''} ${p.folio || ''}`).includes(t);
}

function agrupar(lista, clave) {
  const m = new Map();
  for (const p of lista) { const k = clave(p); if (!m.has(k)) m.set(k, []); m.get(k).push(p); }
  return m;
}

function vistaProximos(s, sim) {
  const activos = pedidosActivos(s.pedidos).filter(p => coincide(p, ui.busqueda));
  if (!activos.length) return vacio({ icono: 'pedidos', titulo: ui.busqueda ? 'Sin resultados' : 'Sin pedidos por entregar', texto: ui.busqueda ? 'Prueba con otro nombre.' : 'Toca el botón + para registrar uno nuevo.' });
  let i = 0;
  return [...agrupar(activos, p => p.fecha < hoyISO() ? 'atrasados' : p.fecha)].map(([k, lista]) => `
    <div class="seccion"><h2>${k === 'atrasados' ? 'Atrasados' : fechaAmigable(k)} <span class="contador">${lista.length}</span></h2>
      <span class="tenue num" style="font-weight:800;font-size:.85rem">${dinero(lista.reduce((a, p) => a + p.total, 0))}</span></div>
    <div class="lista escalonar">${lista.map(p => tarjetaPedido(p, sim, i++)).join('')}</div>`).join('');
}

function vistaCalendario(s, sim) {
  const [y, m] = ui.mes.split('-').map(Number);
  const primero = new Date(y, m - 1, 1);
  const inicio = new Date(primero); inicio.setDate(1 - ((primero.getDay() + 6) % 7)); // semana empieza lunes
  const porDia = agrupar(s.pedidos.filter(p => p.estado !== 'Cancelado' && coincide(p, ui.busqueda)), p => p.fecha);
  const dias = [];
  for (let d = new Date(inicio); dias.length < 42; d.setDate(d.getDate() + 1)) dias.push(isoLocal(d));
  const delDia = (porDia.get(ui.dia) || []).sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
  return `
    <div class="tarjeta">
      <div class="cal-cab">
        <button class="btn-icono" data-mes="-1" aria-label="Mes anterior">${icon('izquierda')}</button>
        <h3>${MESES[m - 1]} ${y}</h3>
        <button class="btn-icono" data-mes="1" aria-label="Mes siguiente">${icon('derecha')}</button>
      </div>
      <div class="cal">
        ${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => `<div class="cal-dia-sem">${d}</div>`).join('')}
        ${dias.map(iso => {
          const ps = porDia.get(iso) || [];
          return `<button class="cal-dia ${iso.slice(0, 7) !== ui.mes ? 'fuera' : ''} ${iso === hoyISO() ? 'hoy' : ''} ${iso === ui.dia ? 'sel' : ''}" data-dia="${iso}">
            ${Number(iso.slice(8))}
            <span class="cal-puntos">${ps.slice(0, 3).map(p => `<i style="background:${p.estado === 'Entregado' ? 'var(--verde)' : p.estado === 'Cotización' ? 'var(--lila)' : colorPedido(p.id)}"></i>`).join('')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>
    <div class="seccion"><h2>${fechaAmigable(ui.dia)} <span class="contador">${delDia.length}</span></h2>
      <button class="enlace" data-nuevo-dia>${icon('plus', { size: 15 })} Agregar</button></div>
    <div class="lista escalonar">${delDia.length ? delDia.map((p, i) => tarjetaPedido(p, sim, i)).join('') : `<p class="tenue centro" style="padding:14px">Sin pedidos este día.</p>`}</div>`;
}

function vistaCotizaciones(s) {
  const lista = s.pedidos.filter(p => p.estado === 'Cotización' && coincide(p, ui.busqueda)).sort((a, b) => (b.creado || 0) - (a.creado || 0));
  const q = normalizarTexto(ui.busqueda), nuevas = porResponder().filter(x => !q || normalizarTexto(x.nombre).includes(q));
  if (nuevas.length) return `<div class="seccion"><h2>Por responder <span class="contador">${nuevas.length}</span></h2></div><div class="lista escalonar" data-solicitudes>${tarjetasSolicitud(nuevas)}</div>
    ${lista.length ? `<div class="seccion"><h2>Esperando al cliente <span class="contador">${lista.length}</span></h2></div><div class="lista escalonar">${lista.map((p, i) => tarjetaPedido(p, null, i)).join('')}</div>` : ''}`;
  if (!lista.length) return vacio({ icono: 'pdf', titulo: 'Sin cotizaciones', texto: paginaPublicada() ? 'Lo que pidan en tu página aparece aquí en cuanto lo mandan. También puedes guardar un pedido como cotización.' : 'Cuando publiques tu página, aquí llegará lo que te pidan. También puedes guardar un pedido como cotización.' });
  return `<div class="lista escalonar">${lista.map((p, i) => tarjetaPedido(p, null, i)).join('')}</div>`;
}

function vistaHistorial(s) {
  const lista = s.pedidos.filter(p => ['Entregado', 'Cancelado'].includes(p.estado) && coincide(p, ui.busqueda))
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.hora).localeCompare(String(a.hora)));
  if (!lista.length) return vacio({ icono: 'reloj', titulo: 'Historial vacío', texto: 'Aquí aparecerán los pedidos entregados.' });
  let i = 0;
  return [...agrupar(lista, p => String(p.fecha).slice(0, 7))].map(([mes, ps]) => {
    const entregados = ps.filter(p => p.estado === 'Entregado');
    const ventas = entregados.reduce((a, p) => a + p.total, 0);
    const ganancia = ventas - entregados.reduce((a, p) => a + costoPedido(p), 0);
    const d = fechaLocal(`${mes}-01`);
    return `
      <div class="seccion"><h2 style="text-transform:capitalize">${MESES[d.getMonth()]} ${d.getFullYear()}</h2>
        <span class="num" style="font-weight:800;font-size:.85rem;text-align:right">${dinero(ventas)}<br><small class="ganancia">+${dinero(ganancia)}</small></span></div>
      <div class="tarjeta" style="padding:4px 16px">
        ${ps.map(p => `<div class="renglon tocable" data-pedido-h="${esc(p.id)}" style="--i:${i++}">
          <div class="avatar" style="color:${colorPedido(p.id)}">${esc(p.cliente.trim().charAt(0).toUpperCase() || '?')}</div>
          <div class="renglon-txt"><b>${esc(p.cliente)}</b><small>${esc(fechaAmigable(p.fecha))} · ${esc((p.items || []).map(it => `${it.cantidad} ${it.nombre}`).join(', '))}</small></div>
          <div class="renglon-val">${dinero(p.total)}${p.estado === 'Cancelado' ? '<small>Cancelado</small>' : ''}</div>
        </div>`).join('')}
      </div>`;
  }).join('');
}

export default {
  nav: 'pedidos',
  live: true,
  render(el, params) {
    if (params[0] && ['proximos', 'calendario', 'cotizaciones', 'historial'].includes(params[0])) ui.tab = params[0];
    const s = store.state;
    const sim = simularStock(s);
    const nuevas = porResponder(), nCot = s.pedidos.filter(p => p.estado === 'Cotización').length + nuevas.length;
    const contenido = { proximos: vistaProximos, calendario: vistaCalendario, cotizaciones: vistaCotizaciones, historial: vistaHistorial }[ui.tab](s, sim);
    el.innerHTML = `
      ${cabecera({ eyebrow: 'Agenda', titulo: 'Pedidos', acciones: `<button class="btn-icono" data-ics aria-label="Agregar entregas al Calendario del iPhone">${icon('campana')}</button>` })}
      ${segmentado('tab', [
        { valor: 'proximos', label: 'Próximos' },
        { valor: 'calendario', label: 'Calendario' },
        { valor: 'cotizaciones', label: 'Cotiz.', badge: nCot || '' },
        { valor: 'historial', label: 'Historial' },
      ], ui.tab)}
      <div class="buscador mt">${icon('buscar', { size: 18 })}<input class="entrada" type="search" placeholder="Buscar cliente o producto" value="${esc(ui.busqueda)}" data-buscar></div>
      ${nuevas.length && ui.tab !== 'cotizaciones' ? `<button class="aviso verde mt" style="width:100%;text-align:left" data-responder>${icon('regalo')}<div><b>${nuevas.length === 1 ? 'Una solicitud' : `${nuevas.length} solicitudes`} de tu página por responder</b>${esc(nuevas.slice(0, 3).map(x => x.nombre).join(', '))}</div>${icon('derecha', { size: 18 })}</button>` : ''}
      <div data-contenido>${contenido}</div>
      <button class="fab" ${nuevas.length && ui.tab === 'cotizaciones' ? 'hidden' : ''} data-nuevo aria-label="Nuevo pedido">${icon('plus', { size: 28, trazo: 2.4 })}</button>`;

    activarSegmentado(el, (_, v) => { ui.tab = v; history.replaceState(null, '', `#/pedidos/${v}`); this.render(el, []); });
    el.querySelector('[data-responder]')?.addEventListener('click', () => ir('#/pedidos/cotizaciones'));
    const sol = el.querySelector('[data-solicitudes]'); if (sol) activarSolicitudes(sol);
    const buscar = el.querySelector('[data-buscar]');
    buscar.addEventListener('input', () => {
      ui.busqueda = buscar.value;
      const pos = buscar.selectionStart;
      this.render(el, []);
      const b = el.querySelector('[data-buscar]'); b.focus(); b.setSelectionRange(pos, pos);
    });
    el.querySelector('[data-nuevo]').onclick = () => ir(ui.tab === 'calendario' ? `#/pedido/nuevo?fecha=${ui.dia}` : '#/pedido/nuevo');
    el.querySelector('[data-ics]').onclick = () => {
      const proximos = s.pedidos.filter(p => ['Pendiente', 'Preparado'].includes(p.estado) && p.fecha >= hoyISO());
      if (!proximos.length) { toast('No tienes entregas próximas'); return; }
      abrirEnCalendario(calendario(proximos, store.ajustes.negocio), 'entregas_dolcevida.ics');
      toast(`${proximos.length} entrega${proximos.length === 1 ? '' : 's'} para tu Calendario: te avisará un día antes y 2 horas antes`, { duracion: 5000 });
    };
    el.querySelector('[data-nuevo-dia]')?.addEventListener('click', () => ir(`#/pedido/nuevo?fecha=${ui.dia}`));
    el.querySelectorAll('[data-mes]').forEach(b => b.onclick = () => {
      const [y, m] = ui.mes.split('-').map(Number);
      const d = new Date(y, m - 1 + Number(b.dataset.mes), 1);
      ui.mes = isoLocal(d).slice(0, 7);
      vibrar(5);
      this.render(el, []);
    });
    el.querySelectorAll('[data-dia]').forEach(b => b.onclick = () => {
      ui.dia = b.dataset.dia;
      if (ui.dia.slice(0, 7) !== ui.mes) ui.mes = ui.dia.slice(0, 7);
      vibrar(5);
      this.render(el, []);
    });
    el.querySelectorAll('[data-pedido-h]').forEach(r => r.onclick = () => import('./comun.js').then(m => m.abrirDetallePedido(r.dataset.pedidoH)));
    activarTarjetasPedido(el);
  },
};

