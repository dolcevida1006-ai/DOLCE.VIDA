// Pestañas avanzadas de Análisis: productos, precios, producción, gastos y clientes.
import { store } from '../core/store.js';
import { dinero, dineroCorto, esc, fechaLocal, hoyISO, nuevoId, relativo, fechaAmigable } from '../core/format.js';
import * as A from '../core/analitica.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, confirmar, toast, vacio, vibrar } from '../ui/ui.js';
import { abrirWhatsApp } from './cotizacion.js';
import { ir } from './comun.js';

const COLOR = { estrella: 'var(--verde)', caballo: 'var(--miel)', enigma: 'var(--lila)', perro: 'var(--rojo)' };
const pctTxt = (v) => `${Math.round(v)}%`;
const nombreProd = (p) => `${esc(p.nombre)}${p.presentacion ? ` <span class="tenue">· ${esc(p.presentacion)}</span>` : ''}`;
export const redondearPrecio = (p) => (p < 60 ? Math.round(p) : p < 300 ? Math.round(p / 5) * 5 : Math.round(p / 10) * 10);

const ui = { precioKey: null, delta: 0, elasticidad: {}, segmento: null, resaltado: null };

// =====================================================================
// PRODUCTOS: matriz + ganancia por hora
// =====================================================================
function svgMatriz(m, numero) {
  const W = 340, H = 270, pl = 34, pr = 12, pt = 12, pb = 30;
  const maxV = Math.max(...m.lista.map(p => p.veces), 1) * 1.1;
  const minM = Math.min(0, ...m.lista.map(p => p.margenPct));
  const maxM = 100;
  const X = (v) => pl + (v / maxV) * (W - pl - pr);
  const Y = (v) => pt + (1 - (v - minM) / (maxM - minM)) * (H - pt - pb);
  const x0 = X(m.umbralPop * m.totalV), y0 = Y(m.umbralMargen);
  const maxVentas = Math.max(...m.lista.map(p => p.ventas), 1);
  // Separa un poco las burbujas que se enciman para que todos los números se lean
  const pos = new Map(m.lista.map(p => [p.key, { r: 8 + Math.sqrt(p.ventas / maxVentas) * 8, x: X(p.veces), y: Y(p.margenPct) }]));
  const ps = [...pos.values()];
  for (let it = 0; it < 60; it++) {
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], c = ps[j];
      let dx = c.x - a.x, dy = c.y - a.y;
      const d = Math.hypot(dx, dy) || 0.01, min = (a.r + c.r) * 0.82;
      if (d >= min) continue;
      if (d < 0.02) { dx = 1; dy = 0.3; }
      const k = (min - d) / 2 / (Math.hypot(dx, dy));
      a.x -= dx * k; a.y -= dy * k; c.x += dx * k; c.y += dy * k;
    }
    for (const q of ps) { q.x = Math.min(W - pr - q.r, Math.max(pl + q.r, q.x)); q.y = Math.min(H - pb - q.r, Math.max(pt + q.r, q.y)); }
  }
  const rotulo = (x, y, t, anchor) => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="zona-txt">${t}</text>`;
  const zona = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" fill="${c}" opacity=".09"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="svg-graf" role="img" aria-label="Matriz de productos: popularidad contra margen">
    ${zona(x0, pt, W - pr - x0, y0 - pt, COLOR.estrella)}${zona(pl, pt, x0 - pl, y0 - pt, COLOR.enigma)}
    ${zona(x0, y0, W - pr - x0, H - pb - y0, COLOR.caballo)}${zona(pl, y0, x0 - pl, H - pb - y0, COLOR.perro)}
    <line x1="${x0}" y1="${pt}" x2="${x0}" y2="${H - pb}" class="eje-guia"/><line x1="${pl}" y1="${y0}" x2="${W - pr}" y2="${y0}" class="eje-guia"/>
    <line x1="${pl}" y1="${H - pb}" x2="${W - pr}" y2="${H - pb}" class="eje"/><line x1="${pl}" y1="${pt}" x2="${pl}" y2="${H - pb}" class="eje"/>
    ${rotulo(W - pr - 4, pt + 11, 'Estrellas', 'end')}${rotulo(pl + 4, pt + 11, 'Joyas escondidas', 'start')}
    ${rotulo(W - pr - 4, H - pb - 5, 'Populares, poco margen', 'end')}${rotulo(pl + 4, H - pb - 5, 'Para replantear', 'start')}
    ${[0, 25, 50, 75, 100].filter(v => v >= minM).map(v => `<text x="${pl - 5}" y="${Y(v) + 3}" text-anchor="end" class="eje-txt">${v}%</text>`).join('')}
    <text x="${(pl + W - pr) / 2}" y="${H - 8}" text-anchor="middle" class="eje-txt">veces que te lo piden →</text>
    ${[...m.lista].sort((a, b) => b.ventas - a.ventas).map(p => {
      // Las grandes primero, para que las chicas queden encima y se vean
      const { r, x, y } = pos.get(p.key);
      return `<g class="punto ${ui.resaltado === p.key ? 'resaltado' : ''}" data-punto="${esc(p.key)}"><circle cx="${x}" cy="${y}" r="${r}" fill="${COLOR[p.cuadrante]}"/>
        <text x="${x}" y="${y + 3.5}" text-anchor="middle" class="punto-num">${numero.get(p.key)}</text></g>`;
    }).join('')}
  </svg>`;
}

export function tabProductos(el) {
  const s = store.state;
  const prods = A.productosVendidos(s);
  const m = A.matrizProductos(prods);
  if (!m.lista.length) { el.innerHTML = `<div class="tarjeta">${vacio({ icono: 'analisis', titulo: 'Aún no hay ventas', texto: 'Cuando entregues pedidos, aquí verás qué te conviene vender.' })}</div>`; return; }
  const porHora = A.gananciaPorHora(m.lista);
  const conTiempo = porHora.filter(p => p.porHora != null);
  const sinTiempo = [...new Map(porHora.filter(p => p.porHora == null && p.receta).map(p => [p.receta.id, p.receta])).values()];
  const maxHora = Math.max(...conTiempo.map(p => p.porHora), 1);
  // Mismo número en la gráfica y en las listas
  const numero = new Map(Object.keys(A.CUADRANTES).flatMap(k => m.lista.filter(p => p.cuadrante === k).sort((a, b) => b.ventas - a.ventas)).map((p, i) => [p.key, i + 1]));

  el.innerHTML = `
    <p class="intro-analisis">Cada producto se ubica según <b>cuántas veces te lo piden</b> y <b>qué porcentaje de su precio es ganancia</b>. Las líneas marcan tu promedio (${pctTxt(m.umbralMargen)} de margen).</p>
    <div class="tarjeta grafica-svg">${svgMatriz(m, numero)}<p class="tenue centro" style="font-size:.75rem;margin-top:4px">El número de cada círculo es el producto en las listas de abajo. El tamaño, cuánto has vendido.</p></div>
    ${Object.entries(A.CUADRANTES).map(([k, c]) => {
      const xs = m.lista.filter(p => p.cuadrante === k).sort((a, b) => b.ventas - a.ventas);
      if (!xs.length) return '';
      return `<div class="cuadrante" style="--c:${COLOR[k]}">
        <div class="cuadrante-cab"><span class="punto-color"></span><h3>${c.nombre}</h3><span class="contador">${xs.length}</span></div>
        <p class="muted">${c.accion}</p>
        ${xs.map(p => `<div class="renglon tocable" data-prod="${esc(p.key)}"><span class="num-prod">${numero.get(p.key)}</span><div class="renglon-txt"><b>${nombreProd(p)}</b>${p.receta?.activa === false ? ' <span class="etiqueta gris">Pausado</span>' : ''}
          <small>${p.veces} ${p.veces === 1 ? 'vez' : 'veces'} · ${dinero(p.ventas)} vendidos</small></div>
          <div class="renglon-val">${pctTxt(p.margenPct)}<small>${dinero(p.margen)} c/u</small></div></div>`).join('')}
      </div>`;
    }).join('')}

    <div class="seccion"><h2>${icon('reloj', { size: 22 })}¿Cuánto ganas por hora?</h2></div>
    <p class="intro-analisis">Ganancia de cada producto dividida entre el tiempo que te toma hacerlo. A veces lo que más vendes no es lo que más te paga por tu tiempo.</p>
    ${conTiempo.length ? `<div class="tarjeta">${conTiempo.map((p, i) => `
      <div class="top-barra" style="--i:${i}"><span><b>${nombreProd(p)}</b> <span class="tenue">· ${Math.round(p.minutos)} min c/u</span></span>
        <span class="num"><b>${dinero(p.porHora)}</b><small class="tenue"> /hora</small></span>
        <div class="barra"><i style="width:${Math.max(3, (p.porHora / maxHora) * 100)}%;background:${i === 0 ? 'var(--grad-rosa)' : 'var(--rosa)'}"></i></div></div>`).join('')}</div>` : ''}
    ${sinTiempo.length ? `<div class="aviso mt">${icon('reloj')}<div><b>Falta el tiempo de ${sinTiempo.length} receta${sinTiempo.length > 1 ? 's' : ''}</b>
      Agrega cuántos minutos trabajas en cada una:
      <div class="chips" style="margin:8px 0 0">${sinTiempo.map(r => `<button class="chip" data-editar-receta="${esc(r.id)}">${esc(r.nombre)}</button>`).join('')}</div></div></div>` : ''}`;

  el.querySelectorAll('[data-punto]').forEach(g => g.onclick = () => {
    ui.resaltado = g.dataset.punto;
    const fila = el.querySelector(`[data-prod="${CSS.escape(g.dataset.punto)}"]`);
    el.querySelectorAll('[data-prod].resaltado').forEach(x => x.classList.remove('resaltado'));
    fila?.classList.add('resaltado'); fila?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  el.querySelectorAll('[data-prod]').forEach(f => f.onclick = () => { ui.precioKey = f.dataset.prod; ir('#/analisis/precios'); });
  el.querySelectorAll('[data-editar-receta]').forEach(b => b.onclick = () => ir(`#/receta/${encodeURIComponent(b.dataset.editarReceta)}`));
}

// =====================================================================
// PRECIOS: elasticidad, precio óptimo y simulador
// =====================================================================
// Marcas "bonitas" del eje: 0, 50, 100… en vez de 0, 3.5, 7
function marcas(min, max) {
  const crudo = (max - min) / 4 || 1;
  const pot = 10 ** Math.floor(Math.log10(crudo));
  const paso = [1, 2, 2.5, 5, 10].map(k => k * pot).find(x => x >= crudo);
  const out = [];
  for (let v = Math.ceil(min / paso) * paso; v <= max + 1e-9; v += paso) out.push(Math.round(v * 100) / 100);
  return out;
}

function svgCurva(curva, base, optimoDelta) {
  const W = 340, H = 200, pl = 44, pr = 12, pt = 14, pb = 28;
  const xs = curva.map(c => c.precio), ys = curva.map(c => c.ganancia);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(0, ...ys), maxY = Math.max(...ys) * 1.12 || 1;
  const X = (v) => pl + ((v - minX) / (maxX - minX || 1)) * (W - pl - pr);
  const Y = (v) => pt + (1 - (v - minY) / (maxY - minY || 1)) * (H - pt - pb);
  const d = curva.map((c, i) => `${i ? 'L' : 'M'}${X(c.precio).toFixed(1)},${Y(c.ganancia).toFixed(1)}`).join(' ');
  const area = `${d} L${X(maxX)},${Y(Math.max(minY, 0))} L${X(minX)},${Y(Math.max(minY, 0))} Z`;
  const actual = A.simularPrecio(base, ui.delta);
  const opt = optimoDelta != null ? A.simularPrecio(base, optimoDelta) : null;
  return `<svg viewBox="0 0 ${W} ${H}" class="svg-graf" role="img" aria-label="Ganancia por semana según el precio">
    <defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--rosa)" stop-opacity=".35"/><stop offset="1" stop-color="var(--rosa)" stop-opacity="0"/></linearGradient></defs>
    ${marcas(minY, maxY).map(v => `<line x1="${pl}" y1="${Y(v)}" x2="${W - pr}" y2="${Y(v)}" class="eje-guia"/><text x="${pl - 6}" y="${Y(v) + 3}" text-anchor="end" class="eje-txt">${dineroCorto(v)}</text>`).join('')}
    <path d="${area}" fill="url(#gArea)"/><path d="${d}" fill="none" stroke="var(--rosa-fuerte)" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="${X(base.precio)}" y1="${pt}" x2="${X(base.precio)}" y2="${H - pb}" class="eje-guia" stroke-dasharray="3 3"/>
    <text x="${X(base.precio)}" y="${H - 10}" text-anchor="middle" class="eje-txt">hoy ${dinero(base.precio)}</text>
    ${opt ? `<circle cx="${X(opt.precio)}" cy="${Y(opt.ganancia)}" r="6" fill="var(--verde)" stroke="#fff" stroke-width="2"/>` : ''}
    <circle cx="${X(actual.precio)}" cy="${Y(actual.ganancia)}" r="7" fill="var(--rosa-fuerte)" stroke="#fff" stroke-width="2.5"/>
  </svg>`;
}

export function tabPrecios(el) {
  const prods = A.productosVendidos(store.state).filter(p => p.receta?.activa !== false && p.precio > 0 && p.costo > 0 && p.veces > 0).sort((a, b) => b.ventas - a.ventas);
  if (!prods.length) { el.innerHTML = `<div class="tarjeta">${vacio({ icono: 'dinero', titulo: 'Sin datos de precios', texto: 'Necesitas ventas entregadas con costo calculado.' })}</div>`; return; }
  if (!prods.some(p => p.key === ui.precioKey)) { ui.precioKey = prods[0].key; ui.delta = 0; }
  const p = prods.find(x => x.key === ui.precioKey);
  const estimada = A.estimarElasticidad(p);
  const e = ui.elasticidad[p.key] ?? estimada ?? A.ELASTICIDAD_SUPUESTA;
  const demanda = Math.max(A.demandaSemanal(p), 0.05);
  const base = { precio: p.precio, costo: p.costo, demanda, e };
  const pOpt = A.precioOptimo(p.costo, e);
  const optDelta = pOpt ? pOpt / p.precio - 1 : null;
  // El simulador y la gráfica cubren el mismo rango (y siempre incluyen el óptimo)
  const sMin = Math.max(-80, Math.min(-30, Math.floor(((optDelta ?? 0) * 100 - 10) / 5) * 5));
  const sMax = Math.min(150, Math.max(60, Math.ceil(((optDelta ?? 0) * 100 + 15) / 5) * 5));
  ui.delta = Math.min(sMax / 100, Math.max(sMin / 100, ui.delta));
  const desde = sMin / 100, hasta = sMax / 100;
  const curva = A.curvaGanancia(base, desde, hasta, 41);
  const sim = A.simularPrecio(base, ui.delta);
  const hoyG = A.simularPrecio(base, 0);
  const precioRedondo = pOpt ? redondearPrecio(pOpt) : null;

  el.innerHTML = `
    <p class="intro-analisis">Si subes el precio ganas más por pieza pero vendes menos. Aquí encuentras el punto donde la ganancia total es la más alta.</p>
    <div class="campo"><label>Producto</label><select data-prod-sel>${prods.map(x => `<option value="${esc(x.key)}" ${x.key === p.key ? 'selected' : ''}>${esc(x.nombre)}${x.presentacion ? ` · ${esc(x.presentacion)}` : ''}</option>`).join('')}</select></div>

    <div class="kpis" style="margin:0 -18px;padding:4px 18px 10px">
      <div class="kpi"><div class="kpi-lbl">Precio hoy</div><div class="kpi-val">${dinero(p.precio)}</div><div class="kpi-sub">cuesta ${dinero(p.costo)}</div></div>
      <div class="kpi"><div class="kpi-lbl">Vendes</div><div class="kpi-val">${demanda < 1 ? demanda.toFixed(1) : Math.round(demanda * 10) / 10}</div><div class="kpi-sub">por semana, en promedio</div></div>
      <div class="kpi"><div class="kpi-lbl">Ganas</div><div class="kpi-val">${dinero(hoyG.ganancia)}</div><div class="kpi-sub">por semana</div></div>
    </div>

    <div class="tarjeta mt">
      ${pOpt
        ? `<div class="resultado-optimo">${icon('diana', { size: 26 })}<div><small>Precio que más ganancia te deja</small><b>${dinero(precioRedondo)}</b>
            <span class="muted">${precioRedondo > p.precio ? 'Súbelo' : precioRedondo < p.precio ? 'Bájalo' : 'Ya estás ahí'}${precioRedondo !== p.precio ? ` ${Math.abs(Math.round((precioRedondo / p.precio - 1) * 100))}%` : ''} · ganarías ${dinero(A.simularPrecio(base, precioRedondo / p.precio - 1).ganancia)}/sem</span></div></div>
            ${Math.abs(optDelta) > 0.25 ? `<div class="aviso mt" style="font-size:.85rem">${icon('alerta')}<div><b>Ve por pasos</b>Ese precio está lejos de los que has probado, así que el cálculo es menos seguro. Primero prueba ${dinero(redondearPrecio(p.precio * (optDelta > 0 ? 1.15 : 0.85)))} unas 3 o 4 semanas y vuelve a mirar aquí.</div></div>` : ''}`
        : `<div class="resultado-optimo">${icon('diana', { size: 26 })}<div><small>Tus clientes casi no reaccionan al precio</small><b>Hay espacio para subirlo</b>
            <span class="muted">Con esta sensibilidad, subir el precio aumenta tu ganancia. Prueba +10%, observa 3 o 4 semanas y vuelve a mirar aquí.</span></div></div>`}
      <div class="grafica-svg mt">${svgCurva(curva, base, optDelta)}</div>
      <div class="leyenda"><span><i style="background:var(--rosa-fuerte)"></i>Tu precio en el simulador</span>${pOpt ? '<span><i style="background:var(--verde)"></i>Precio óptimo</span>' : ''}</div>
    </div>

    <div class="seccion"><h2>Simulador</h2></div>
    <div class="tarjeta">
      <div class="flex entre"><b>Si lo vendes a <span data-s-precio>${dinero(sim.precio)}</span></b><span class="etiqueta" data-s-pct>${ui.delta > 0 ? '+' : ''}${Math.round(ui.delta * 100)}%</span></div>
      <input type="range" min="${sMin}" max="${sMax}" step="5" value="${Math.round(ui.delta * 100)}" data-delta class="rango mt">
      <div class="sim-filas">
        <div><small>Venderías</small><b data-s-u></b></div>
        <div><small>Ganarías</small><b data-s-g></b></div>
        <div><small>Diferencia</small><b data-s-d></b></div>
      </div>
    </div>

    <div class="seccion"><h2>¿Qué tan sensibles son tus clientes?</h2></div>
    <div class="tarjeta">
      <p style="font-size:.9rem">${estimada != null && ui.elasticidad[p.key] == null
        ? `Lo calculé con tu historial: cuando el precio sube 10%, las ventas cambian alrededor de <b>${Math.round(estimada * 10)}%</b>.`
        : `No hay suficientes cambios de precio en tu historial para medirlo, así que uso un supuesto: si subes 10%, vendes <b>${Math.abs(Math.round(e * 10))}% menos</b>. Ajústalo si lo conoces mejor.`}</p>
      <input type="range" min="-30" max="-3" step="1" value="${Math.round(e * 10)}" data-elast class="rango mt">
      <div class="flex entre tenue" style="font-size:.75rem"><span>Muy sensibles</span><span>Casi no les importa</span></div>
      ${ui.elasticidad[p.key] != null ? `<button class="btn btn-texto btn-chico mt" data-elast-reset>Volver al cálculo automático</button>` : ''}
    </div>

    <details class="tarjeta mt matematicas">
      <summary><b>Ver las matemáticas</b></summary>
      <p>La ganancia por semana es <span class="formula">π(p) = (p − c) · q(p)</span>, donde <i>p</i> es el precio, <i>c</i> el costo y <i>q(p)</i> lo que vendes a ese precio.</p>
      <p>Las ventas se modelan como <span class="formula">q(p) = k · p<sup>ε</sup></span>. La <i>elasticidad</i> ε dice qué tan sensibles son tus clientes; para este producto ε = ${e.toFixed(2)}.</p>
      <p>Derivando e igualando a cero: <span class="formula">π′(p) = q(p) + (p − c)·q′(p) = 0</span>, y como <span class="formula">q′(p) = ε·q(p)/p</span>, despejando queda</p>
      <p class="centro"><span class="formula grande">p* = c · ε / (1 + ε)</span></p>
      <p>${pOpt ? `Con c = ${dinero(p.costo)} y ε = ${e.toFixed(2)}: p* = ${dinero(pOpt)} (redondeado a ${dinero(precioRedondo)}).` : 'Solo existe un máximo cuando ε < −1. Si ε está entre −1 y 0, subir el precio siempre aumenta la ganancia (hasta que el modelo deja de aplicar).'}</p>
      <p class="tenue">ε se estima con una regresión de ln(ventas semanales) contra ln(precio) cuando hay al menos 4 semanas con precios distintos.</p>
    </details>`;

  el.querySelector('[data-prod-sel]').onchange = (ev) => { ui.precioKey = ev.target.value; ui.delta = 0; tabPrecios(el); };
  const rd = el.querySelector('[data-delta]');
  const actualizar = () => {
    const x = A.simularPrecio(base, ui.delta);
    const d = x.ganancia - hoyG.ganancia;
    el.querySelector('[data-s-precio]').textContent = dinero(x.precio);
    const pct = el.querySelector('[data-s-pct]');
    pct.textContent = `${ui.delta > 0 ? '+' : ''}${Math.round(ui.delta * 100)}%`;
    pct.className = `etiqueta ${ui.delta > 0 ? 'verde' : ui.delta < 0 ? 'rojo' : ''}`;
    el.querySelector('[data-s-u]').textContent = `${x.unidades < 10 ? x.unidades.toFixed(1) : Math.round(x.unidades)} /sem`;
    el.querySelector('[data-s-g]').textContent = `${dinero(x.ganancia)} /sem`;
    el.querySelector('.grafica-svg').innerHTML = svgCurva(curva, base, optDelta);
    const sd = el.querySelector('[data-s-d]');
    sd.textContent = `${d >= 0 ? '+' : ''}${dinero(d)}`; sd.className = d >= 0 ? 'ganancia' : 'perdida';
  };
  actualizar();
  rd.oninput = () => { ui.delta = Number(rd.value) / 100; vibrar(3); actualizar(); };
  rd.onchange = () => { const y = scrollY; tabPrecios(el); scrollTo(0, y); };
  const re = el.querySelector('[data-elast]');
  re.onchange = () => { ui.elasticidad[p.key] = Number(re.value) / 10; tabPrecios(el); };
  el.querySelector('[data-elast-reset]')?.addEventListener('click', () => { delete ui.elasticidad[p.key]; tabPrecios(el); });
}

// =====================================================================
// PRODUCCIÓN: programación lineal
// =====================================================================
export function tabProduccion(el) {
  const a = store.ajustes;
  const prods = A.productosVendidos(store.state).filter(p => p.receta?.activa !== false);
  const r = A.planOptimo(prods, { horasTrabajo: a.horasTrabajo ?? 20, horasHorno: a.horasHorno ?? 12, presupuesto: a.presupuestoSemana || 0 });
  const recurso = { trabajo: 'hora de tu trabajo', horno: 'hora de horno', presupuesto: 'peso de presupuesto' };
  const sombraTxt = r?.sombra ? Object.entries(r.sombra).map(([k, v]) => {
    const valor = k === 'presupuesto' ? v : v * 60;
    return v > 1e-6
      ? `<li><b>Una ${recurso[k]} más vale ${dinero(valor)}</b> de ganancia extra. Es lo que hoy te limita.</li>`
      : `<li>${k === 'trabajo' ? 'Tus horas de trabajo' : k === 'horno' ? 'El horno' : 'El presupuesto'} no te limita${k === 'trabajo' ? 'n' : ''}: te sobra.</li>`;
  }).join('') : '';

  el.innerHTML = `
    <p class="intro-analisis">Con el tiempo que tienes y lo que tus clientes suelen pedir, ¿cuántos de cada producto conviene hacer a la semana para ganar lo más posible?</p>
    <div class="tarjeta">
      <div class="fila">
        <div class="campo"><label>Horas de trabajo a la semana</label><input type="number" inputmode="decimal" min="1" data-ht value="${a.horasTrabajo ?? 20}"></div>
        <div class="campo"><label>Horas de horno a la semana</label><input type="number" inputmode="decimal" min="0" data-hh value="${a.horasHorno ?? 12}"></div>
      </div>
      <div class="campo" style="margin:0"><label>Presupuesto para insumos a la semana (opcional)</label><div class="prefijo"><span>$</span><input type="number" inputmode="decimal" min="0" data-pres value="${a.presupuestoSemana || ''}" placeholder="Sin límite"></div></div>
    </div>
    ${!r ? `<div class="tarjeta mt">${vacio({ icono: 'produccion', titulo: 'Sin datos suficientes', texto: 'Necesitas ventas entregadas de productos con precio y costo.' })}</div>`
      : r.vacio ? `<div class="aviso mt">${icon('reloj')}<div><b>Agrega el tiempo de tus recetas</b>Para calcular el plan necesito saber cuántos minutos te toma cada una. Edita tus recetas y llena “Tu tiempo de trabajo”.</div></div>`
      : `
      <div class="seccion"><h2>Tu semana ideal</h2></div>
      <div class="kpis" style="margin:0 -18px;padding:4px 18px 10px">
        <div class="kpi destacado"><div class="kpi-lbl">Ganancia</div><div class="kpi-val">${dinero(r.gananciaEntera)}</div><div class="kpi-sub">por semana</div></div>
        <div class="kpi"><div class="kpi-lbl">Trabajo</div><div class="kpi-val">${Math.round(r.minutosUsados / 6) / 10} h</div><div class="kpi-sub">de ${r.horasTrabajo} disponibles</div></div>
      </div>
      <div class="tarjeta" style="padding:4px 16px">${r.plan.map(p => `<div class="renglon">
        <div class="avatar plan-cant">${p.entero || '<1'}</div>
        <div class="renglon-txt"><b>${nombreProd(p)}</b><small>${Math.round(p.minutos)} min c/u${p.cantidad >= p.tope - 1e-6 ? ' · todo lo que te piden' : ''}</small></div>
        <div class="renglon-val ganancia">+${dinero(p.entero * p.margen)}</div></div>`).join('')}</div>
      <div class="tarjeta mt"><ul class="lista-sombra">${sombraTxt}
        ${r.topesLlenos ? '<li>En los productos marcados “todo lo que te piden” el límite es la demanda: vender más depende de conseguir más clientes.</li>' : ''}</ul></div>
      ${r.sinTiempo.length ? `<p class="tenue mt" style="font-size:.8rem">No incluí ${r.sinTiempo.map(p => esc(p.nombre)).filter((x, i, a) => a.indexOf(x) === i).join(', ')} porque no tienen tiempo de trabajo.</p>` : ''}
      <details class="tarjeta mt matematicas"><summary><b>Ver las matemáticas</b></summary>
        <p>Es un problema de <b>programación lineal</b>: maximizar <span class="formula">Σ ganancia<sub>i</sub> · x<sub>i</sub></span> sujeto a</p>
        <p><span class="formula">Σ minutos<sub>i</sub> · x<sub>i</sub> ≤ ${(a.horasTrabajo ?? 20) * 60}</span> (tu tiempo), el horno, el presupuesto, y <span class="formula">x<sub>i</sub> ≤ demanda<sub>i</sub></span>.</p>
        <p>La demanda máxima es lo más que has vendido de ese producto en una semana, más 20%. Se resuelve con el método símplex; los “precios sombra” dicen cuánto vale una unidad más de cada recurso.</p>
      </details>`}`;
  const guardar = (campo, v) => { store.setAjustes({ [campo]: v }); };
  el.querySelector('[data-ht]').onchange = (e) => guardar('horasTrabajo', Math.max(1, Number(e.target.value) || 20));
  el.querySelector('[data-hh]').onchange = (e) => guardar('horasHorno', Math.max(0, Number(e.target.value) || 0));
  el.querySelector('[data-pres]').onchange = (e) => guardar('presupuestoSemana', Math.max(0, Number(e.target.value) || 0));
}

// =====================================================================
// GASTOS: fijos, punto de equilibrio y ganancia real
// =====================================================================
const CATEGORIAS = ['Gas', 'Luz', 'Agua', 'Renta', 'Internet', 'Utensilios', 'Publicidad', 'Transporte', 'Sueldos', 'Otro'];
const FRECUENCIAS = [['mensual', 'Cada mes'], ['semanal', 'Cada semana'], ['anual', 'Cada año'], ['unico', 'Una sola vez']];

function abrirGasto(id = null) {
  const previo = id ? store.byId('gastos', id) : null;
  const g = previo ? { ...previo } : { id: nuevoId('g'), nombre: '', monto: '', frecuencia: 'mensual', fecha: hoyISO(), categoria: 'Gas' };
  const sheet = abrirSheet({
    titulo: previo ? 'Editar gasto' : 'Nuevo gasto',
    contenido: `
      <div class="chips" style="margin:0 0 12px" data-cats>${CATEGORIAS.map(c => `<button class="chip ${g.categoria === c ? 'activo' : ''}" data-cat="${c}">${c}</button>`).join('')}</div>
      <div class="campo"><label>Descripción</label><input data-n value="${esc(g.nombre)}" placeholder="Ej. Tanque de gas"></div>
      <div class="fila">
        <div class="campo"><label>Monto</label><div class="prefijo"><span>$</span><input type="number" inputmode="decimal" min="0" data-m value="${esc(g.monto)}"></div></div>
        <div class="campo"><label>¿Cada cuándo?</label><select data-f>${FRECUENCIAS.map(([v, t]) => `<option value="${v}" ${g.frecuencia === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      </div>
      <div class="campo" data-fecha-caja ${g.frecuencia === 'unico' ? '' : 'hidden'}><label>Fecha</label><input type="date" data-d value="${g.fecha}"></div>
      ${previo ? `<button class="btn btn-texto btn-bloque" style="color:var(--rojo)" data-borrar>${icon('basura', { size: 17 })}Eliminar gasto</button>` : ''}`,
    pie: `<button class="btn btn-primario" data-ok>${icon('check', { size: 18 })}Guardar</button>`,
  });
  const q = (s) => sheet.el.querySelector(s);
  q('[data-cats]').onclick = (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; g.categoria = b.dataset.cat; sheet.el.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('activo', x === b)); };
  q('[data-f]').onchange = (e) => { q('[data-fecha-caja]').hidden = e.target.value !== 'unico'; };
  q('[data-ok]').onclick = () => {
    const monto = Number(q('[data-m]').value);
    if (!(monto > 0)) { toast('Escribe el monto', { tipo: 'error' }); return; }
    store.upsert('gastos', { ...g, nombre: q('[data-n]').value.trim() || g.categoria, monto, frecuencia: q('[data-f]').value, fecha: q('[data-d]').value || hoyISO() });
    toast('Gasto guardado'); sheet.cerrar();
  };
  q('[data-borrar]')?.addEventListener('click', async () => {
    if (!(await confirmar({ titulo: 'Eliminar gasto', mensaje: `Se borrará “${esc(g.nombre)}”.`, ok: 'Eliminar', peligro: true }))) return;
    store.remove('gastos', g.id); sheet.cerrar();
  });
}

export function tabGastos(el) {
  const s = store.state;
  const hoy = hoyISO();
  const inicioMes = hoy.slice(0, 8) + '01';
  const eq = A.puntoEquilibrio(s);
  const ent = s.pedidos.filter(p => p.estado === 'Entregado' && p.fecha >= inicioMes && p.fecha <= hoy);
  const ventasMes = ent.reduce((a, p) => a + p.total, 0);
  const costoMes = ent.reduce((a, p) => a + (p.items || []).reduce((x, it) => x + it.cantidad * (it.costo || 0), 0), 0);
  const gastosMes = A.gastosEnRango(s.gastos, inicioMes, hoy);
  const real = ventasMes - costoMes - gastosMes;
  const avance = eq.equilibrio ? Math.min(100, (ventasMes / eq.equilibrio) * 100) : 0;
  const gastos = [...(s.gastos || [])].sort((a, b) => A.gastoMensual(b) - A.gastoMensual(a) || String(b.fecha).localeCompare(a.fecha));

  el.innerHTML = `
    <p class="intro-analisis">Gas, luz, utensilios… Con tus gastos sé tu <b>ganancia real</b> y cuánto necesitas vender al mes para no perder.</p>
    <div class="kpis" style="margin:0 -18px;padding:4px 18px 10px">
      <div class="kpi destacado"><div class="kpi-lbl">Ganancia real del mes</div><div class="kpi-val">${dinero(real)}</div><div class="kpi-sub">ya restando ${dinero(gastosMes)} de gastos</div></div>
      <div class="kpi"><div class="kpi-lbl">Gastos fijos</div><div class="kpi-val">${dinero(eq.fijos)}</div><div class="kpi-sub">al mes</div></div>
    </div>
    ${eq.fijos > 0 && eq.equilibrio ? `<div class="tarjeta mt">
      <div class="flex entre"><b>Punto de equilibrio</b><b>${dinero(eq.equilibrio)}<small class="tenue"> /mes</small></b></div>
      <p class="muted" style="font-size:.85rem;margin:6px 0 12px">De cada $100 que vendes te quedan ${dinero(eq.mc * 100)} después de ingredientes. Necesitas vender ${dinero(eq.equilibrio)} al mes (≈ ${eq.pedidosNecesarios} pedidos) para cubrir tus gastos fijos.</p>
      <div class="barra" style="height:12px"><i style="width:${avance}%;background:${avance >= 100 ? 'var(--verde)' : 'var(--grad-rosa)'}"></i></div>
      <p class="mt" style="font-size:.85rem">${avance >= 100 ? `<b class="ganancia">¡Ya lo cubriste este mes!</b> Todo lo que vendas de aquí en adelante es ganancia.` : `Este mes llevas ${dinero(ventasMes)}: te faltan <b>${dinero(eq.equilibrio - ventasMes)}</b>.`}</p>
    </div>` : ''}
    <div class="seccion"><h2>Tus gastos</h2><button class="btn btn-suave btn-chico" data-nuevo>${icon('plus', { size: 16 })}Agregar</button></div>
    ${gastos.length ? `<div class="tarjeta" style="padding:4px 16px">${gastos.map(g => `<div class="renglon tocable" data-g="${esc(g.id)}">
      <div class="avatar">${esc(g.categoria.charAt(0))}</div>
      <div class="renglon-txt"><b>${esc(g.nombre)}</b><small>${FRECUENCIAS.find(f => f[0] === g.frecuencia)?.[1] || ''}${g.frecuencia === 'unico' ? ` · ${fechaAmigable(g.fecha)}` : ''}</small></div>
      <div class="renglon-val">${dinero(g.monto)}${g.frecuencia !== 'mensual' && g.frecuencia !== 'unico' ? `<small>${dinero(A.gastoMensual(g))}/mes</small>` : ''}</div></div>`).join('')}</div>`
      : `<div class="tarjeta">${vacio({ icono: 'dinero', titulo: 'Sin gastos registrados', texto: 'Empieza por los fijos: gas, luz, internet.', accion: `<button class="btn btn-primario mt" data-nuevo2>${icon('plus', { size: 18 })}Agregar gasto</button>` })}</div>`}`;
  el.querySelector('[data-nuevo]').onclick = () => abrirGasto();
  el.querySelector('[data-nuevo2]')?.addEventListener('click', () => abrirGasto());
  el.querySelectorAll('[data-g]').forEach(r => r.onclick = () => abrirGasto(r.dataset.g));
}

// =====================================================================
// CLIENTES: segmentos y mensajes sugeridos
// =====================================================================
export function tabClientes(el) {
  const lista = A.segmentarClientes(store.state);
  if (!lista.length) { el.innerHTML = `<div class="tarjeta">${vacio({ icono: 'clientes', titulo: 'Sin clientes con compras', texto: 'Aparecerán cuando entregues pedidos.' })}</div>`; return; }
  const orden = ['riesgo', 'nuevos', 'consentidos', 'ocasionales', 'dormidos'];
  if (!ui.segmento || !lista.some(c => c.segmento === ui.segmento)) ui.segmento = orden.find(s => lista.some(c => c.segmento === s));
  const seg = A.SEGMENTOS[ui.segmento];
  const xs = lista.filter(c => c.segmento === ui.segmento);
  el.innerHTML = `
    <p class="intro-analisis">Agrupé a tus clientes según <b>qué tan seguido</b> compran, <b>hace cuánto</b> fue su último pedido y <b>cuánto</b> han gastado.</p>
    <div class="chips mb">${orden.filter(s => lista.some(c => c.segmento === s)).map(s => `<button class="chip ${s === ui.segmento ? 'activo' : ''}" data-seg="${s}">${A.SEGMENTOS[s].nombre} <span class="contador">${lista.filter(c => c.segmento === s).length}</span></button>`).join('')}</div>
    <div class="aviso">${icon('brillo')}<div>${seg.texto}</div></div>
    <div class="tarjeta mt" style="padding:4px 16px">${xs.map(c => `<div class="renglon">
      <div class="avatar">${esc(String(c.nombre).trim().charAt(0).toUpperCase())}</div>
      <div class="renglon-txt"><b>${esc(c.nombre)}</b><small>${c.n} pedido${c.n === 1 ? '' : 's'} · ${dinero(c.total)} · último ${esc(relativo(fechaLocal(c.ultima)))}</small></div>
      <button class="btn-icono" data-wa="${esc(c.nombre)}" data-tel="${esc(c.telefono)}" aria-label="Escribirle por WhatsApp" ${c.telefono ? '' : 'title="Sin teléfono: se abrirá WhatsApp para elegir contacto"'}>${icon('whatsapp', { size: 20 })}</button></div>`).join('')}</div>
    <p class="tenue mt" style="font-size:.8rem">El botón abre WhatsApp con un mensaje sugerido que puedes cambiar antes de enviar.</p>`;
  el.querySelectorAll('[data-seg]').forEach(b => b.onclick = () => { ui.segmento = b.dataset.seg; tabClientes(el); });
  el.querySelectorAll('[data-wa]').forEach(b => b.onclick = () => abrirWhatsApp(b.dataset.tel, seg.mensaje(b.dataset.wa.split(' ')[0])));
}
