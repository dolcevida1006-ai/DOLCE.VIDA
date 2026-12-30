import { store } from '../core/store.js';
import { esc, fechaLarga, saludo, hoyISO } from '../core/format.js';
import { pedidosActivos, simularStock, planProduccion, saldoPedido, costoPedido, detectarProblemas } from '../core/calc.js';
import { formatear } from '../core/units.js';
import { icon } from '../ui/icons.js';
import { animarContadores, vacio } from '../ui/ui.js';
import { cabecera, tarjetaPedido, activarTarjetasPedido, colorPedido, ir } from './comun.js';
import { estadoSync } from './sync.js';
import { alertasPendientes, abrirAlertaPrecio } from './alertas.js';
import { abrirSolicitudes } from './catalogo.js';
import { abrirVentas, abrirGanancia, abrirPorEntregar, abrirPorCobrar, entregadosDelMes, pedidosPorCobrar } from './resumenes.js';

export default {
  nav: 'inicio',
  live: true,
  render(el) {
    const s = store.state;
    const activos = pedidosActivos(s.pedidos);
    const sim = simularStock(s);
    const hoy = hoyISO();
    const mes = hoy.slice(0, 7);
    const entregadosMes = entregadosDelMes(mes);
    const ventasMes = entregadosMes.reduce((a, p) => a + (Number(p.total) || 0), 0);
    const utilidadMes = ventasMes - entregadosMes.reduce((a, p) => a + costoPedido(p), 0);
    const porCobrar = pedidosPorCobrar().reduce((a, p) => a + saldoPedido(p), 0);
    const cotizaciones = s.pedidos.filter(p => p.estado === 'Cotización').length;
    const produccion = planProduccion(s, 1);
    const problemas = detectarProblemas(s);
    const hoyPedidos = activos.filter(p => p.fecha <= hoy).length;

    // Insumos con algo apartado o en riesgo
    // Todos los insumos que usan tus pedidos (o que están bajo el mínimo)
    const criticos = [...sim.porInsumo.values()]
      .filter(x => x.necesidad > 0 || (x.insumo.minimo > 0 && x.insumo.stock < x.insumo.minimo))
      .sort((a, b) => (b.faltante > 1e-6) - (a.faltante > 1e-6) || b.segmentos.length - a.segmentos.length || (a.disponible / (a.insumo.stock || 1)) - (b.disponible / (b.insumo.stock || 1)));
    const pedidosConInsumos = activos.filter(p => criticos.some(x => x.segmentos.some(sg => sg.pedidoId === p.id)));

    const negocio = esc(s.ajustes.negocio || 'Dolce.vida');
    const alertas = alertasPendientes();
    const solicitudes = store.solicitudes || [];

    el.innerHTML = `
      ${cabecera({
        eyebrow: esc(fechaLarga(hoy)),
        titulo: `${saludo()},<br><em>${negocio}</em>`,
        acciones: `
          <button class="btn-icono" data-ir="#/clientes" aria-label="Clientes">${icon('clientes')}</button>
          <button class="btn-icono" data-ir="#/ajustes" aria-label="Ajustes">${icon('ajustes')}${problemas.length ? '<span class="punto"></span>' : ''}</button>`,
      })}
      <div class="flex" style="margin:-8px 2px 16px;flex-wrap:wrap">${estadoSync()}
        ${cotizaciones ? `<button class="etiqueta lila" data-ir="#/pedidos/cotizaciones">${cotizaciones} cotización${cotizaciones > 1 ? 'es' : ''} por confirmar</button>` : ''}
      </div>

      ${store.migradoAhora ? `<div class="aviso rosa mb">${icon('brillo')}<div><b>¡Tu app se actualizó!</b>Convertí tus datos al nuevo sistema de unidades. Revisa los puntos marcados.
        <button class="btn btn-suave btn-chico" data-ir="#/ajustes/revision">Revisar ahora</button></div></div>`
        : problemas.length ? `<button class="aviso mb" style="width:100%;text-align:left" data-ir="#/ajustes/revision">${icon('revisar')}<div><b>${problemas.length} cosa${problemas.length > 1 ? 's' : ''} por revisar en tus datos</b>Precios faltantes, cantidades raras o productos con pérdida.</div>${icon('derecha', { size: 18 })}</button>` : ''}

      ${solicitudes.length ? `<button class="aviso verde mb" style="width:100%;text-align:left" data-solicitudes>${icon('regalo')}<div><b>${solicitudes.length} pedido${solicitudes.length > 1 ? 's' : ''} nuevo${solicitudes.length > 1 ? 's' : ''} desde tu catálogo</b>${esc(solicitudes.slice(0, 3).map(x => x.nombre).join(', '))}</div>${icon('derecha', { size: 18 })}</button>` : ''}
      ${alertas.length ? `<button class="aviso rojo mb" style="width:100%;text-align:left" data-alerta="${esc(alertas[0].insumo.id)}">${icon('alerta')}<div><b>${esc(alertas[0].insumo.nombre)} subió ${Math.round(alertas[0].subida * 100)}%</b>Afecta a ${alertas[0].afectados.length} producto${alertas[0].afectados.length > 1 ? 's' : ''}${alertas.length > 1 ? ` · y ${alertas.length - 1} insumo${alertas.length > 2 ? 's' : ''} más` : ''}. Toca para ajustar precios.</div>${icon('derecha', { size: 18 })}</button>` : ''}

      <div class="kpis escalonar">
        <button class="kpi destacado" data-resumen="ventas" style="--i:0"><span class="kpi-deco">${icon('brillo', { size: 70, trazo: 1.2 })}</span>
          <div class="kpi-lbl">${icon('dinero', { size: 15 })}Ventas del mes</div>
          <div class="kpi-val" data-contar="${ventasMes}" data-formato="dinero">$0</div>
          <div class="kpi-sub">${entregadosMes.length} pedidos entregados</div></button>
        <button class="kpi" data-resumen="ganancia" style="--i:1"><span class="kpi-ir">${icon('derecha', { size: 15 })}</span><div class="kpi-lbl">${icon('analisis', { size: 15 })}Ganancia</div>
          <div class="kpi-val ${utilidadMes >= 0 ? 'ganancia' : 'perdida'}" data-contar="${utilidadMes}" data-formato="dinero">$0</div>
          <div class="kpi-sub">${ventasMes > 0 ? Math.round((utilidadMes / ventasMes) * 100) : 0}% de margen</div></button>
        <button class="kpi" data-resumen="entregar" style="--i:2"><span class="kpi-ir">${icon('derecha', { size: 15 })}</span><div class="kpi-lbl">${icon('pedidos', { size: 15 })}Por entregar</div>
          <div class="kpi-val" data-contar="${activos.length}">0</div>
          <div class="kpi-sub">${hoyPedidos ? `${hoyPedidos} para hoy` : 'nada para hoy'}</div></button>
        <button class="kpi" data-resumen="cobrar" style="--i:3"><span class="kpi-ir">${icon('derecha', { size: 15 })}</span><div class="kpi-lbl">${icon('reloj', { size: 15 })}Por cobrar</div>
          <div class="kpi-val" data-contar="${porCobrar}" data-formato="dinero">$0</div>
          <div class="kpi-sub">saldos pendientes</div></button>
      </div>

      ${produccion.length ? `
        <div class="tarjeta produccion mt">
          <span class="deco">${icon('pastel', { size: 140, trazo: 1 })}</span>
          <h3>${icon('produccion', { size: 22 })}A hornear hoy y mañana</h3>
          <div class="mt">${produccion.map(g => `
            <div class="renglon">
              <div class="renglon-txt"><b>${esc(g.receta.nombre)}</b><small>${[...g.detalle].map(([n, c]) => `${c} × ${esc(n)}`).join(' · ')}</small></div>
              <div class="renglon-val">${g.lotes >= 0.995 ? (Math.round(g.lotes * 10) / 10) : (Math.round(g.lotes * 100) / 100)}<small>tanda${g.lotes > 1.05 ? 's' : ''}</small></div>
            </div>`).join('')}</div>
        </div>` : ''}

      <div class="seccion"><h2>Pedidos <span class="contador">${activos.length}</span></h2><a class="enlace" href="#/pedidos">Ver todos ${icon('derecha', { size: 15 })}</a></div>
      <div class="lista escalonar">
        ${activos.length ? activos.slice(0, 12).map((p, i) => tarjetaPedido(p, sim, i)).join('')
          : `<div class="tarjeta">${vacio({ icono: 'pastel', titulo: '¡Todo al día!', texto: 'No tienes pedidos pendientes. Es buen momento para planear o descansar ✨', accion: '<button class="btn btn-primario" data-ir="#/pedido/nuevo">Nuevo pedido</button>' })}</div>`}
      </div>
      ${activos.length > 0 ? `<p class="tenue centro mt" style="font-size:.78rem">Desliza una tarjeta → para marcarla lista o entregada, ← para editar.</p>` : ''}

      ${criticos.length ? `
        <div class="seccion"><h2>Insumos apartados</h2><a class="enlace" href="#/stock/super">${icon('carrito', { size: 15 })} Lista del súper</a></div>
        <div class="tarjeta">
          ${criticos.map((x, n) => {
            const total = Math.max(x.insumo.stock || 0, x.necesidad, 0.0001);
            const pct = (v) => (v / total) * 100;
            return `<div style="margin-bottom:14px" class="tocable ${n >= 8 ? 'insumo-extra' : ''}" ${n >= 8 ? 'hidden' : ''} data-ir="#/stock/${esc(x.insumo.id)}">
              <div class="flex entre" style="font-size:.88rem;margin-bottom:6px">
                <b>${esc(x.insumo.nombre)}</b>
                <span class="${x.faltante > 0 ? 'perdida' : 'muted'}" style="font-weight:800;font-size:.8rem">${x.faltante > 0 ? `Faltan ${formatear(x.faltante, x.insumo.familia)}` : `Libre: ${formatear(x.disponible, x.insumo.familia)}`}</span>
              </div>
              <div class="barra-multi">
                ${x.segmentos.filter(sg => sg.cantidad > 0).map(sg => `<span style="width:${pct(sg.cantidad)}%;background:${colorPedido(sg.pedidoId)}" title="${esc(store.byId('pedidos', sg.pedidoId)?.cliente || '')}"></span>`).join('')}
                ${x.disponible > 0 ? `<span style="width:${pct(x.disponible)}%;background:var(--verde);opacity:.45"></span>` : ''}
                ${x.segmentos.filter(sg => sg.falta > 1e-6).map(sg => `<span style="width:${pct(sg.falta)}%;background:repeating-linear-gradient(45deg,${colorPedido(sg.pedidoId)} 0 4px,#fff 4px 7px);box-shadow:inset 0 0 0 1.5px var(--rojo)" title="Falta para ${esc(store.byId('pedidos', sg.pedidoId)?.cliente || '')}"></span>`).join('')}
              </div>
            </div>`;
          }).join('')}
          ${criticos.length > 8 ? `<button class="btn btn-texto btn-bloque" data-mas-insumos>Ver los ${criticos.length} insumos</button>` : ''}
          <div class="leyenda">${pedidosConInsumos.map(p => `<span><i style="background:${colorPedido(p.id)}"></i>${esc(p.cliente)}</span>`).join('')}
            <span><i style="background:var(--verde);opacity:.45"></i>Libre</span><span><i style="background:repeating-linear-gradient(45deg,var(--tinta-3) 0 3px,#fff 3px 5px);box-shadow:inset 0 0 0 1.5px var(--rojo)"></i>Falta comprar</span></div>
        </div>` : ''}

      <button class="fab" data-ir="#/pedido/nuevo" aria-label="Nuevo pedido">${icon('plus', { size: 28, trazo: 2.4 })}</button>
    `;
    const resumenes = { ventas: abrirVentas, ganancia: abrirGanancia, entregar: abrirPorEntregar, cobrar: abrirPorCobrar };
    el.querySelectorAll('[data-resumen]').forEach(b => b.addEventListener('click', () => resumenes[b.dataset.resumen]()));
    el.querySelector('[data-alerta]')?.addEventListener('click', (e) => abrirAlertaPrecio(e.currentTarget.dataset.alerta));
    el.querySelector('[data-solicitudes]')?.addEventListener('click', abrirSolicitudes);
    el.querySelector('[data-mas-insumos]')?.addEventListener('click', (e) => { el.querySelectorAll('.insumo-extra').forEach(x => { x.hidden = false; }); e.currentTarget.remove(); });
    el.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.ir === '#/ajustes/revision') store.migradoAhora = false;
      ir(b.dataset.ir);
    }));
    activarTarjetasPedido(el);
    animarContadores(el);
  },
};

