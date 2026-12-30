import { store } from '../core/store.js';
import { dinero, dineroCorto, esc, hoyISO, sumarDias, fechaLocal, isoLocal, MESES_CORTOS, DIAS_CORTOS } from '../core/format.js';
import { costoPedido, consumoSemanal, mapa } from '../core/calc.js';
import { formatear } from '../core/units.js';
import { icon } from '../ui/icons.js';
import { animarContadores, barra, cargarScript, descargarArchivo, vacio, vibrar } from '../ui/ui.js';
import { cabecera } from './comun.js';
import { tabProductos, tabPrecios, tabProduccion, tabGastos, tabClientes } from './analisisPro.js';
import { tabPagina } from './analisisPagina.js';
import { gastosEnRango } from '../core/analitica.js';

const TABS = [['resumen', 'Resumen'], ['pagina', 'Página'], ['productos', 'Productos'], ['precios', 'Precios'], ['produccion', 'Producción'], ['gastos', 'Gastos'], ['clientes', 'Clientes']];
const PRO = { productos: tabProductos, precios: tabPrecios, produccion: tabProduccion, gastos: tabGastos, clientes: tabClientes, pagina: tabPagina };
const barraTabs = (actual) => `<nav class="tabs-analisis" aria-label="Secciones de análisis">${TABS.map(([v, t]) => `<a href="#/analisis/${v}" class="${v === actual ? 'activo' : ''}" ${v === actual ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;

const CHART = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
const ui = { periodo: 'mes', desde: '', hasta: '' };
let grafica = null;

function rango() {
  const hoy = hoyISO();
  const d = fechaLocal(hoy);
  switch (ui.periodo) {
    case 'mes': return [hoy.slice(0, 8) + '01', hoy];
    case 'pasado': {
      const ini = new Date(d.getFullYear(), d.getMonth() - 1, 1);
      const fin = new Date(d.getFullYear(), d.getMonth(), 0);
      return [isoLocal(ini), isoLocal(fin)];
    }
    case '3m': return [isoLocal(new Date(d.getFullYear(), d.getMonth() - 2, 1)), hoy];
    case 'anio': return [`${d.getFullYear()}-01-01`, hoy];
    case 'todo': return ['2000-01-01', '2999-12-31'];
    case 'rango': return [ui.desde || sumarDias(hoy, -30), ui.hasta || hoy];
    default: return [hoy, hoy];
  }
}

function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }

async function pintarGrafica(canvas, series) {
  try { await cargarScript(CHART); } catch { canvas.parentElement.innerHTML = '<p class="tenue centro" style="padding:40px 0">La gráfica necesita internet la primera vez.</p>'; return; }
  if (grafica) grafica.destroy();
  const Chart = window.Chart;
  Chart.defaults.font.family = css('--f-texto');
  Chart.defaults.color = css('--tinta-2');
  grafica = new Chart(canvas, {
    data: {
      labels: series.labels,
      datasets: [
        { type: 'bar', label: 'Ventas', data: series.ventas, backgroundColor: css('--rosa'), borderRadius: 8, maxBarThickness: 28, order: 2 },
        { type: 'bar', label: 'Costo', data: series.costos, backgroundColor: css('--rubor'), borderRadius: 8, maxBarThickness: 28, order: 3 },
        { type: 'line', label: 'Ganancia', data: series.ganancia, borderColor: css('--verde'), backgroundColor: css('--verde'), tension: .4, pointRadius: 4, pointHoverRadius: 6, borderWidth: 3, order: 1 },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      animation: { duration: 900, easing: 'easeOutQuart' },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { backgroundColor: css('--tinta'), titleColor: css('--fondo'), bodyColor: css('--fondo'), padding: 10, cornerRadius: 12, callbacks: { label: (c) => ` ${c.dataset.label}: ${dinero(c.parsed.y)}` } },
      },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: { beginAtZero: true, grid: { color: css('--linea') }, border: { display: false }, ticks: { callback: (v) => dineroCorto(v) } },
      },
    },
  });
}

export default {
  nav: 'analisis',
  live: true,
  render(el, params = []) {
    const tab = PRO[params[0]] ? params[0] : 'resumen';
    if (tab !== 'resumen') {
      el.innerHTML = `${cabecera({ eyebrow: 'Tu negocio en números', titulo: 'Análisis' })}${barraTabs(tab)}<div data-pro></div>`;
      PRO[tab](el.querySelector('[data-pro]'));
      requestAnimationFrame(() => el.querySelector('.tabs-analisis a.activo')?.scrollIntoView({ inline: 'center', block: 'nearest' }));
      return;
    }
    const s = store.state;
    const [desde, hasta] = rango();
    const entregados = s.pedidos.filter(p => p.estado === 'Entregado' && p.fecha >= desde && p.fecha <= hasta);
    const ventas = entregados.reduce((a, p) => a + (Number(p.total) || 0), 0);
    const costo = entregados.reduce((a, p) => a + costoPedido(p), 0);
    const ganancia = ventas - costo;
    const margen = ventas > 0 ? (ganancia / ventas) * 100 : 0;
    const ticket = entregados.length ? ventas / entregados.length : 0;
    const gastos = (s.gastos || []).length ? gastosEnRango(s.gastos, desde < '2000-01-02' ? (entregados.map(p => p.fecha).sort()[0] || hasta) : desde, hasta) : null;

    // Serie: por día si el rango es corto, si no por mes
    const dias = Math.round((fechaLocal(hasta) - fechaLocal(desde)) / 864e5) + 1;
    const porDia = ui.periodo !== 'todo' && dias <= 35;
    const grupos = new Map();
    const llave = (f) => porDia ? f : f.slice(0, 7);
    if (porDia) for (let i = 0; i < dias; i++) grupos.set(sumarDias(desde, i), { v: 0, c: 0 });
    for (const p of [...entregados].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
      const k = llave(p.fecha);
      if (!grupos.has(k)) grupos.set(k, { v: 0, c: 0 });
      const g = grupos.get(k); g.v += p.total; g.c += costoPedido(p);
    }
    const claves = [...grupos.keys()].sort();
    const series = {
      labels: claves.map(k => porDia ? Number(k.slice(8)) : `${MESES_CORTOS[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}`),
      ventas: claves.map(k => Math.round(grupos.get(k).v)),
      costos: claves.map(k => Math.round(grupos.get(k).c)),
      ganancia: claves.map(k => Math.round(grupos.get(k).v - grupos.get(k).c)),
    };

    // Top productos
    const prod = new Map();
    for (const p of entregados) for (const it of p.items || []) {
      if (it.cargo) continue;
      const k = it.nombre;
      const x = prod.get(k) || { nombre: k, unidades: 0, ventas: 0, ganancia: 0 };
      x.unidades += it.cantidad; x.ventas += it.cantidad * it.precio; x.ganancia += it.cantidad * (it.precio - (it.costo || 0));
      prod.set(k, x);
    }
    const top = [...prod.values()].sort((a, b) => b.ventas - a.ventas).slice(0, 6);
    const maxTop = Math.max(...top.map(t => t.ventas), 1);

    // Clientes
    const cli = new Map();
    for (const p of entregados) { const x = cli.get(p.cliente) || { nombre: p.cliente, n: 0, v: 0 }; x.n++; x.v += p.total; cli.set(p.cliente, x); }
    const topCli = [...cli.values()].sort((a, b) => b.v - a.v).slice(0, 5);

    // Día de la semana
    const semana = Array(7).fill(0);
    for (const p of entregados) semana[fechaLocal(p.fecha).getDay()] += p.total;
    const maxSem = Math.max(...semana, 1);

    // Cobertura de insumos
    const consumo = consumoSemanal(s, 6);
    const insumosMap = mapa(s.insumos);
    const cobertura = [...consumo].map(([id, c]) => ({ ins: insumosMap.get(id), c })).filter(x => x.ins && x.c > 0)
      .map(x => ({ ...x, dias: ((x.ins.stock || 0) / x.c) * 7 })).sort((a, b) => a.dias - b.dias).slice(0, 8);

    const periodos = [['mes', 'Este mes'], ['pasado', 'Mes pasado'], ['3m', '3 meses'], ['anio', 'Este año'], ['todo', 'Todo'], ['rango', 'Fechas…']];
    el.innerHTML = `
      ${cabecera({ eyebrow: 'Tu negocio en números', titulo: 'Análisis', acciones: `<button class="btn-icono" data-csv aria-label="Exportar">${icon('descargar')}</button>` })}
      ${barraTabs('resumen')}
      <div class="chips mb">${periodos.map(([v, t]) => `<button class="chip ${ui.periodo === v ? 'activo' : ''}" data-periodo="${v}">${t}</button>`).join('')}</div>
      ${ui.periodo === 'rango' ? `<div class="fila mb"><div class="campo" style="margin:0"><label>Desde</label><input type="date" data-desde value="${desde}"></div>
        <div class="campo" style="margin:0"><label>Hasta</label><input type="date" data-hasta value="${hasta}"></div></div>` : ''}

      <div class="kpis escalonar">
        <div class="kpi destacado" style="--i:0"><span class="kpi-deco">${icon('dinero', { size: 70, trazo: 1.2 })}</span><div class="kpi-lbl">Ventas</div>
          <div class="kpi-val" data-contar="${ventas}" data-formato="dinero">$0</div><div class="kpi-sub">${entregados.length} pedidos</div></div>
        <div class="kpi" style="--i:1"><div class="kpi-lbl">Ganancia</div><div class="kpi-val ${ganancia >= 0 ? 'ganancia' : 'perdida'}" data-contar="${ganancia}" data-formato="dinero">$0</div>
          <div class="kpi-sub">margen ${Math.round(margen)}%</div></div>
        ${gastos != null
          ? `<div class="kpi" style="--i:2"><div class="kpi-lbl">Ganancia real</div><div class="kpi-val ${ganancia - gastos >= 0 ? '' : 'perdida'}" data-contar="${ganancia - gastos}" data-formato="dinero">$0</div><div class="kpi-sub">tras ${dineroCorto(gastos)} de gastos</div></div>`
          : `<div class="kpi" style="--i:2"><div class="kpi-lbl">Costo</div><div class="kpi-val" data-contar="${costo}" data-formato="dinero">$0</div><div class="kpi-sub">ingredientes y empaque</div></div>`}
        <div class="kpi" style="--i:3"><div class="kpi-lbl">Ticket promedio</div><div class="kpi-val" data-contar="${ticket}" data-formato="dinero">$0</div><div class="kpi-sub">por pedido</div></div>
      </div>

      ${entregados.length ? `
        <div class="seccion"><h2>Ventas y ganancia</h2></div>
        <div class="tarjeta"><div class="grafica"><canvas data-grafica></canvas></div>
          <div class="leyenda"><span><i style="background:var(--rosa)"></i>Ventas</span><span><i style="background:var(--rubor)"></i>Costo</span><span><i style="background:var(--verde)"></i>Ganancia</span></div></div>

        <div class="seccion"><h2>Productos estrella</h2></div>
        <div class="tarjeta">${top.map((t, i) => `
          <div class="top-barra" style="--i:${i}"><span><b>${esc(t.nombre)}</b> <span class="tenue">· ${Math.round(t.unidades * 100) / 100} vendidos</span></span>
            <span class="num"><b>${dinero(t.ventas)}</b> <small class="ganancia">+${dineroCorto(t.ganancia)}</small></span>
            ${barra((t.ventas / maxTop) * 100, i === 0 ? 'var(--grad-rosa)' : 'var(--rosa)')}</div>`).join('')}</div>

        <div class="lista dos mt">
          <div><div class="seccion"><h2>Mejores clientes</h2></div>
            <div class="tarjeta" style="padding:4px 16px">${topCli.map((c, i) => `<div class="renglon">
              <div class="avatar">${i === 0 ? icon('brillo', { size: 20 }) : esc(c.nombre.charAt(0).toUpperCase())}</div>
              <div class="renglon-txt"><b>${esc(c.nombre)}</b><small>${c.n} pedido${c.n > 1 ? 's' : ''}</small></div><div class="renglon-val">${dinero(c.v)}</div></div>`).join('')}</div></div>
          <div><div class="seccion"><h2>Días más fuertes</h2></div>
            <div class="tarjeta"><div class="flex" style="align-items:flex-end;height:130px;gap:8px">
              ${[1, 2, 3, 4, 5, 6, 0].map(d => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end">
                <div style="width:100%;border-radius:10px 10px 4px 4px;background:${semana[d] === maxSem ? 'var(--grad-rosa)' : 'var(--rubor)'};height:${Math.max(4, (semana[d] / maxSem) * 100)}%;transform-origin:bottom;animation:barraAlta .8s var(--ease) both ${d * 50}ms" title="${dinero(semana[d])}"></div>
                <small style="font-weight:800;color:var(--tinta-2);font-size:.7rem">${DIAS_CORTOS[d]}</small></div>`).join('')}
            </div></div></div>
        </div>` : `<div class="tarjeta mt">${vacio({ icono: 'analisis', titulo: 'Sin ventas en este periodo', texto: 'Cuando entregues pedidos, aquí verás tus números.' })}</div>`}

      ${cobertura.length ? `
        <div class="seccion"><h2>¿Para cuánto te alcanza?</h2></div>
        <div class="tarjeta" style="padding:4px 16px">
          <p class="tenue" style="font-size:.78rem;padding-top:10px">Según lo que consumiste en las últimas 6 semanas.</p>
          ${cobertura.map(x => `<div class="renglon tocable" data-ir-insumo="${esc(x.ins.id)}">
            <div class="renglon-txt"><b>${esc(x.ins.nombre)}</b><small>Usas ~${formatear(x.c, x.ins.familia)} por semana</small></div>
            <div class="renglon-val"><span class="etiqueta ${x.dias < 4 ? 'rojo' : x.dias < 10 ? 'miel' : 'verde'}">${x.dias < 1 ? 'Agotado' : `${Math.floor(x.dias)} días`}</span></div></div>`).join('')}
        </div>` : ''}
      <style>@keyframes barraAlta{from{transform:scaleY(0)}}</style>`;

    el.querySelectorAll('[data-periodo]').forEach(b => b.onclick = () => { ui.periodo = b.dataset.periodo; vibrar(4); this.render(el); });
    el.querySelector('[data-desde]')?.addEventListener('change', (e) => { ui.desde = e.target.value; this.render(el); });
    el.querySelector('[data-hasta]')?.addEventListener('change', (e) => { ui.hasta = e.target.value; this.render(el); });
    el.querySelectorAll('[data-ir-insumo]').forEach(r => r.onclick = () => { location.hash = `#/stock/${r.dataset.irInsumo}`; });
    el.querySelector('[data-csv]').onclick = () => exportarCSV(desde, hasta);
    animarContadores(el);
    const canvas = el.querySelector('[data-grafica]');
    if (canvas) pintarGrafica(canvas, series);
  },
};

function exportarCSV(desde, hasta) {
  const celda = (v) => { let t = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@]/.test(t)) t = `'${t}`; // lo escribe el cliente: que Excel no lo tome como fórmula
     return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const filas = [['Fecha', 'Hora', 'Cliente', 'Estado', 'Producto', 'Presentación', 'Cantidad', 'Precio', 'Importe', 'Costo', 'Ganancia', 'Total pedido', 'Pagado']];
  for (const p of store.get('pedidos').filter(x => x.fecha >= desde && x.fecha <= hasta).sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const pagado = (p.pagos || []).reduce((a, x) => a + x.monto, 0);
    for (const it of p.items || []) {
      const imp = it.cantidad * it.precio; const c = it.cantidad * (it.costo || 0);
      filas.push([p.fecha, p.hora, p.cliente, p.estado, it.nombre, it.presentacion, it.cantidad, it.precio, imp.toFixed(2), c.toFixed(2), (imp - c).toFixed(2), p.total, pagado]);
    }
  }
  descargarArchivo(`Ventas_DolceVida_${desde}_a_${hasta}.csv`, '﻿' + filas.map(f => f.map(celda).join(',')).join('\n'), 'text/csv;charset=utf-8');
}
