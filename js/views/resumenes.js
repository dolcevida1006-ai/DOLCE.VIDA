// Hojas que se abren al tocar las tarjetas de Inicio: ventas, ganancia, por entregar y por cobrar.
import { store } from '../core/store.js';
import { dinero, esc, fechaAmigable, hoyISO, MESES } from '../core/format.js';
import { costoPedido, pagadoPedido, pedidosActivos, saldoPedido, simularStock } from '../core/calc.js';
import * as acc from '../core/actions.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, activarSegmentado, barra, confeti, segmentado, toast, vacio } from '../ui/ui.js';
import { abrirDetallePedido, activarTarjetasPedido, etiquetaEstado, tarjetaPedido, textoItem } from './comun.js';

// ---------- Cálculos (los mismos que usan las tarjetas de Inicio) ----------
const centavos = (n) => Math.round(n * 100) / 100;
const suma = (lista, f) => lista.reduce((a, x) => a + (Number(f(x)) || 0), 0);

export const entregadosDelMes = (mes) => store.get('pedidos')
  .filter(p => p.estado === 'Entregado' && String(p.fecha).startsWith(mes))
  .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.hora || '').localeCompare(String(a.hora || '')));

export const pedidosPorCobrar = () => store.get('pedidos')
  .filter(p => ['Pendiente', 'Preparado', 'Entregado'].includes(p.estado) && saldoPedido(p) > 0.009)
  .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));

function gananciaPorProducto(pedidos) {
  const m = new Map();
  for (const p of pedidos) for (const it of p.items || []) {
    if (it.cargo) continue;
    const clave = it.recetaId || it.nombre;
    const x = m.get(clave) || { nombre: it.nombre, piezas: 0, venta: 0, ganancia: 0, sinCosto: false };
    const cant = Number(it.cantidad) || 0;
    x.piezas += cant;
    x.venta += cant * (Number(it.precio) || 0);
    x.ganancia += cant * ((Number(it.precio) || 0) - (Number(it.costo) || 0));
    if (!(Number(it.costo) > 0)) x.sinCosto = true;
    m.set(clave, x);
  }
  return [...m.values()].sort((a, b) => b.ganancia - a.ganancia);
}

// ---------- Piezas ----------
const moverMes = (mes, n) => {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const nombreMes = (mes) => { const [y, m] = mes.split('-').map(Number); return `${MESES[m - 1]} ${y}`; };

const selectorMes = (mes) => `<div class="res-mes">
  <button class="btn-icono" data-mes="-1" aria-label="Mes anterior">${icon('izquierda')}</button>
  <b>${nombreMes(mes)}</b>
  <button class="btn-icono" data-mes="1" aria-label="Mes siguiente" ${mes >= hoyISO().slice(0, 7) ? 'disabled' : ''}>${icon('derecha')}</button>
</div>`;

const cifras = (lista) => `<div class="res-cifras">${lista.map(([t, v, c = '']) => `<div><small>${t}</small><b class="${c}">${v}</b></div>`).join('')}</div>`;

/** Hoja que se vuelve a dibujar sola cuando cambian los datos */
function hojaViva(titulo, dibujar) {
  let off = null;
  const sheet = abrirSheet({ alto: 'full', titulo, contenido: '<div data-c></div>', onClose: () => off?.() });
  const c = sheet.cuerpo.querySelector('[data-c]');
  const pintar = () => dibujar(c, pintar, sheet);
  pintar();
  off = store.on(() => {
    if (c.contains(document.activeElement) && document.activeElement.matches('input')) return; // no interrumpir mientras se escribe
    pintar();
  });
}

function activarComunes(c, ui, pintar) {
  c.querySelectorAll('[data-mes]').forEach(b => b.onclick = () => { ui.mes = moverMes(ui.mes, Number(b.dataset.mes)); pintar(); });
  c.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => abrirDetallePedido(b.dataset.ver));
}

// ---------- Ventas ----------
export function abrirVentas() {
  const ui = { mes: hoyISO().slice(0, 7) };
  hojaViva('Ventas del mes', (c, pintar) => {
    const lista = entregadosDelMes(ui.mes);
    const total = suma(lista, p => p.total);
    const dias = new Map();
    lista.forEach(p => dias.set(p.fecha, [...(dias.get(p.fecha) || []), p]));
    c.innerHTML = `${selectorMes(ui.mes)}
      ${cifras([['Vendido', dinero(total)], ['Pedidos', lista.length], ['Promedio por pedido', dinero(lista.length ? total / lista.length : 0)]])}
      ${lista.length ? [...dias].map(([f, ps]) => `
        <div class="res-dia"><b>${fechaAmigable(f)}</b><span>${dinero(suma(ps, p => p.total))}</span></div>
        <div class="tarjeta res-lista">${ps.map(p => `
          <button class="renglon res-fila" data-ver="${esc(p.id)}">
            <span class="renglon-txt"><b>${esc(p.cliente)}</b><small>${esc((p.items || []).map(textoItem).join(', '))}</small></span>
            <span class="renglon-val">${dinero(p.total)}</span>${icon('derecha', { size: 16 })}
          </button>`).join('')}</div>`).join('')
      : vacio({ icono: 'dinero', titulo: 'Sin ventas este mes', texto: 'Aquí aparecen los pedidos cuando los marcas como entregados.' })}`;
    activarComunes(c, ui, pintar);
  });
}

// ---------- Ganancia ----------
export function abrirGanancia() {
  const ui = { mes: hoyISO().slice(0, 7), por: 'producto' };
  hojaViva('Qué te deja más ganancia', (c, pintar) => {
    const pedidos = entregadosDelMes(ui.mes);
    const venta = suma(pedidos, p => p.total);
    const costo = suma(pedidos, costoPedido);
    const filas = ui.por === 'producto'
      ? gananciaPorProducto(pedidos).map(x => ({ ...x, detalle: `${x.piezas} vendido${x.piezas === 1 ? '' : 's'}` }))
      : pedidos.map(p => ({
        id: p.id, nombre: p.cliente, detalle: fechaAmigable(p.fecha), venta: Number(p.total) || 0, ganancia: (Number(p.total) || 0) - costoPedido(p),
        sinCosto: (p.items || []).some(it => !(Number(it.costo) > 0)),
      })).sort((a, b) => b.ganancia - a.ganancia);
    const max = Math.max(1, ...filas.map(x => x.ganancia));
    c.innerHTML = `${selectorMes(ui.mes)}
      ${cifras([['Vendido', dinero(venta)], ['Costo', dinero(costo)], ['Ganancia', dinero(venta - costo), venta - costo >= 0 ? 'ganancia' : 'perdida']])}
      ${segmentado('por', [{ valor: 'producto', label: 'Por producto' }, { valor: 'pedido', label: 'Por pedido' }], ui.por)}
      ${filas.length ? `<div class="tarjeta res-lista mt">${filas.map((x, i) => {
        const etiqueta = x.id ? 'button' : 'div';
        return `<${etiqueta} class="renglon res-fila res-rank" ${x.id ? `data-ver="${esc(x.id)}"` : ''}>
          <span class="res-num ${i === 0 && x.ganancia > 0 ? 'primero' : ''}">${i + 1}</span>
          <span class="renglon-txt"><b>${esc(x.nombre)}</b><small>${esc(x.detalle)} · vendió ${dinero(x.venta)}${x.sinCosto ? ' · <span class="perdida">falta su costo</span>' : ''}</small>
            ${barra((x.ganancia / max) * 100, 'var(--verde)')}</span>
          <span class="renglon-val ${x.ganancia >= 0 ? 'ganancia' : 'perdida'}">${dinero(x.ganancia)}<small>${x.venta > 0 ? Math.round((x.ganancia / x.venta) * 100) : 0}% margen</small></span>
        </${etiqueta}>`;
      }).join('')}</div>
      <p class="tenue centro mt" style="font-size:.78rem">Es la venta menos el costo de los insumos. Los gastos fijos los ves en Análisis.</p>`
      : vacio({ icono: 'analisis', titulo: 'Sin ganancias este mes', texto: 'Se calcula con los pedidos entregados.' })}`;
    activarComunes(c, ui, pintar);
    activarSegmentado(c, (_, v) => { ui.por = v; pintar(); });
  });
}

// ---------- Por entregar ----------
export function abrirPorEntregar() {
  hojaViva('Por entregar', (c) => {
    const lista = pedidosActivos(store.get('pedidos'));
    const sim = simularStock(store.state);
    const hoy = hoyISO();
    const grupos = new Map();
    lista.forEach(p => { const k = p.fecha < hoy ? 'Atrasados' : fechaAmigable(p.fecha); grupos.set(k, [...(grupos.get(k) || []), p]); });
    let i = 0;
    c.innerHTML = lista.length ? `
      ${cifras([['Pedidos', lista.length], ['Para hoy', lista.filter(p => p.fecha === hoy).length], ['Valor total', dinero(suma(lista, p => p.total))]])}
      ${[...grupos].map(([k, ps]) => `<div class="res-dia"><b class="${k === 'Atrasados' ? 'perdida' : ''}">${k}</b><span>${ps.length} pedido${ps.length === 1 ? '' : 's'}</span></div>
        <div class="lista">${ps.map(p => tarjetaPedido(p, sim, i++)).join('')}</div>`).join('')}
      <p class="tenue centro mt" style="font-size:.78rem">Desliza una tarjeta → para marcarla lista o entregada, ← para editar.</p>`
      : vacio({ icono: 'pastel', titulo: '¡Todo al día!', texto: 'No tienes pedidos por entregar.' });
    activarTarjetasPedido(c);
  });
}

// ---------- Por cobrar ----------
export function abrirPorCobrar() {
  const ui = { abonando: null };
  hojaViva('Por cobrar', (c, pintar) => {
    const lista = pedidosPorCobrar();
    c.innerHTML = lista.length ? `
      ${cifras([['Te deben', dinero(suma(lista, saldoPedido)), 'perdida'], ['Pedidos', lista.length], ['Ya abonado', dinero(suma(lista, pagadoPedido))]])}
      <div class="lista mt">${lista.map(p => {
        const pagado = pagadoPedido(p);
        const saldo = centavos(saldoPedido(p));
        return `<article class="tarjeta res-cobro">
          <button class="res-cobro-cab" data-ver="${esc(p.id)}">
            <span class="renglon-txt"><b>${esc(p.cliente)}</b><small>${esc((p.items || []).map(textoItem).join(', '))}</small></span>
            <span class="renglon-val perdida">${dinero(saldo)}<small>de ${dinero(p.total)}</small></span>
          </button>
          ${barra(p.total > 0 ? (pagado / p.total) * 100 : 0, 'var(--verde)')}
          <div class="res-cobro-info"><span>${pagado > 0 ? `Abonó ${dinero(pagado)}` : 'Sin abonos'}</span><span>Entrega: ${fechaAmigable(p.fecha)}</span>${etiquetaEstado(p.estado)}</div>
          ${ui.abonando === p.id ? `<form class="res-abono" data-form="${esc(p.id)}">
              <div class="campo prefijo" style="margin:0"><span>$</span><input type="number" inputmode="decimal" step="0.01" min="0.01" max="${saldo}" placeholder="¿Cuánto abonó?" aria-label="Cantidad que abonó"></div>
              <button class="btn btn-primario" type="submit">Guardar</button>
              <button class="btn btn-suave" type="button" data-cancelar>Cancelar</button>
            </form>`
          : `<div class="res-botones">
              <button class="btn btn-suave" data-abonar="${esc(p.id)}">${icon('plus', { size: 17 })}Abonar</button>
              <button class="btn btn-primario" data-cobrar="${esc(p.id)}">${icon('check', { size: 17 })}Cobrado</button>
            </div>`}
        </article>`;
      }).join('')}</div>`
      : vacio({ icono: 'dinero', titulo: '¡Nadie te debe!', texto: 'Todos tus pedidos están pagados.' });

    activarComunes(c, ui, pintar);
    const pagar = (id, monto, nota) => {
      const p = store.byId('pedidos', id);
      if (!p) return;
      const pago = acc.registrarPago(id, monto, nota);
      const listo = saldoPedido(store.byId('pedidos', id)) <= 0.009;
      if (listo) confeti();
      toast(listo ? `${p.cliente} ya pagó todo` : `Abono de ${dinero(monto)} de ${p.cliente}`, { accion: { label: 'Deshacer', fn: () => acc.eliminarPago(id, pago.id) } });
    };
    c.querySelectorAll('[data-abonar]').forEach(b => b.onclick = () => {
      ui.abonando = b.dataset.abonar; pintar();
      const campo = c.querySelector('[data-form] input');
      campo?.focus({ preventScroll: true });
      campo?.closest('article').scrollIntoView({ block: 'center' });
    });
    c.querySelector('[data-cancelar]')?.addEventListener('click', () => { ui.abonando = null; pintar(); });
    c.querySelectorAll('[data-cobrar]').forEach(b => b.onclick = () => {
      const p = store.byId('pedidos', b.dataset.cobrar);
      if (p) pagar(p.id, centavos(saldoPedido(p)), 'Cobrado');
    });
    c.querySelector('[data-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = e.currentTarget.dataset.form;
      const input = e.currentTarget.querySelector('input');
      const p = store.byId('pedidos', id);
      const monto = centavos(parseFloat(input.value));
      const saldo = p ? centavos(saldoPedido(p)) : 0;
      if (!(monto > 0)) { input.focus(); return; }
      if (monto > saldo) { toast(`Solo falta ${dinero(saldo)}`, { tipo: 'error' }); input.focus(); return; }
      input.blur();
      ui.abonando = null;
      pagar(id, monto, pagadoPedido(p) > 0 ? 'Abono' : 'Anticipo');
    });
  });
}
