// =====================================================================
// CÁLCULOS DEL NEGOCIO
// Toda cantidad de insumo está en unidad base (g, ml, pz) y todo costo
// de insumo es "pesos por unidad base". Así no hay conversiones sueltas.
// =====================================================================
import { fechaLocal, hoyISO, sumarDias } from './format.js';
import { redondeoCompra } from './units.js';

export const ESTADOS = ['Cotización', 'Pendiente', 'Preparado', 'Entregado', 'Cancelado'];
export const ESTADOS_ACTIVOS = ['Pendiente', 'Preparado'];

export const mapa = (lista) => new Map((lista || []).map(x => [x.id, x]));

// ---------- Recetas ----------

/** Costo de producir la receta completa (todas sus porciones) */
export function costoReceta(receta, insumosMap) {
  let total = 0;
  const detalle = [];
  const sinPrecio = [];
  for (const ing of receta.ingredientes || []) {
    const ins = insumosMap.get(ing.insumoId);
    const costo = ins ? (Number(ing.cantidad) || 0) * (Number(ins.costo) || 0) : 0;
    if (ins && !(ins.costo > 0)) sinPrecio.push(ins.nombre);
    total += costo;
    detalle.push({ ...ing, insumo: ins, costo });
  }
  return { total, detalle, sinPrecio };
}

export function costoPorPorcion(receta, insumosMap) {
  return costoReceta(receta, insumosMap).total / (Number(receta.rinde) || 1);
}

export function costoExtras(extras, insumosMap) {
  return (extras || []).reduce((s, e) => {
    const ins = insumosMap.get(e.insumoId);
    return s + (ins ? (Number(e.cantidad) || 0) * (Number(ins.costo) || 0) : 0);
  }, 0);
}

/** Costo de UNA unidad vendida de la presentación */
export function costoPresentacion(receta, pres, insumosMap) {
  if (!receta || !pres) return 0;
  return costoPorPorcion(receta, insumosMap) * (Number(pres.porciones) || 0) + costoExtras(pres.extras, insumosMap);
}

/** Costo de UNA unidad de lo que pidieron en la página: lleva sus propias porciones y empaque */
export const costoALaMedida = (item, receta, insumosMap) => costoPorPorcion(receta, insumosMap) * (Number(item.porciones) || 0) + costoExtras(item.extras, insumosMap);

export function precioSugerido(costo, margen = 70) {
  const p = costo * (1 + margen / 100);
  return p >= 100 ? Math.ceil(p / 10) * 10 : Math.ceil(p);
}

export function margenDe(precio, costo) {
  return precio > 0 ? ((precio - costo) / precio) * 100 : 0;
}

/** ¿Cuántas veces puedo hacer la receta con el stock actual? */
export function lotesPosibles(receta, insumosMap) {
  let min = Infinity;
  let limitante = null;
  for (const ing of receta.ingredientes || []) {
    const ins = insumosMap.get(ing.insumoId);
    if (!ins || !(ing.cantidad > 0)) continue;
    const n = (Number(ins.stock) || 0) / ing.cantidad;
    if (n < min) { min = n; limitante = ins; }
  }
  return { lotes: min === Infinity ? 0 : min, limitante };
}

// ---------- Pedidos ----------

export const totalPedido = (p) => (p.items || []).reduce((s, it) => s + (Number(it.cantidad) || 0) * (Number(it.precio) || 0), 0);
export const costoPedido = (p) => (p.items || []).reduce((s, it) => s + (Number(it.cantidad) || 0) * (Number(it.costo) || 0), 0);
export const pagadoPedido = (p) => (p.pagos || []).reduce((s, x) => s + (Number(x.monto) || 0), 0);
export const saldoPedido = (p) => Math.max(0, (Number(p.total) || 0) - pagadoPedido(p));
export const momentoPedido = (p) => fechaLocal(p.fecha, p.hora || '12:00');

/** Insumos (base) que consume un renglón del pedido */
export function consumoItem(item, recetasMap, destino = new Map()) {
  const receta = recetasMap.get(item.recetaId);
  if (!receta) return destino;
  const pres = (receta.presentaciones || []).find(x => x.id === item.presentacionId);
  const porciones = item.porciones != null ? Number(item.porciones) || 0 : pres ? Number(pres.porciones) || 0 : 1;
  const factor = (porciones * (Number(item.cantidad) || 0)) / (Number(receta.rinde) || 1);
  for (const ing of receta.ingredientes || []) {
    destino.set(ing.insumoId, (destino.get(ing.insumoId) || 0) + (Number(ing.cantidad) || 0) * factor);
  }
  for (const e of item.extras || pres?.extras || []) {
    destino.set(e.insumoId, (destino.get(e.insumoId) || 0) + (Number(e.cantidad) || 0) * (Number(item.cantidad) || 0));
  }
  return destino;
}

export function consumoPedido(pedido, recetasMap) {
  const m = new Map();
  for (const it of pedido.items || []) consumoItem(it, recetasMap, m);
  return m;
}

export function pedidosActivos(pedidos) {
  return (pedidos || [])
    .filter(p => ESTADOS_ACTIVOS.includes(p.estado))
    .sort((a, b) => (momentoPedido(a) ?? 0) - (momentoPedido(b) ?? 0));
}

/**
 * Reparte el stock actual entre los pedidos activos en orden de entrega.
 * Devuelve por pedido qué porcentaje de insumos tiene cubierto y qué falta,
 * y por insumo cuánto está comprometido y con qué pedidos.
 */
export function simularStock(state) {
  const insumosMap = mapa(state.insumos);
  const recetasMap = mapa(state.recetas);
  const disponible = new Map(state.insumos.map(i => [i.id, Math.max(0, Number(i.stock) || 0)]));
  const porInsumo = new Map(state.insumos.map(i => [i.id, { insumo: i, comprometido: 0, necesidad: 0, faltante: 0, segmentos: [] }]));
  const porPedido = new Map();

  for (const p of pedidosActivos(state.pedidos)) {
    // Un pedido "Preparado" ya se horneó: no debe apartar insumos.
    if (p.estado === 'Preparado') { porPedido.set(p.id, { porcentaje: 100, faltantes: [] }); continue; }
    const consumo = consumoPedido(p, recetasMap);
    let suma = 0; let n = 0;
    const faltantes = [];
    for (const [insumoId, necesidad] of consumo) {
      if (!(necesidad > 0)) continue;
      const ins = insumosMap.get(insumoId);
      if (!ins) continue;
      const hay = disponible.get(insumoId) || 0;
      const asignado = Math.min(hay, necesidad);
      disponible.set(insumoId, hay - asignado);
      const info = porInsumo.get(insumoId);
      info.comprometido += asignado;
      info.necesidad += necesidad;
      info.faltante += necesidad - asignado;
      // Cada pedido deja su parte: lo que sí alcanza (cantidad) y lo que falta comprar (falta)
      info.segmentos.push({ pedidoId: p.id, cantidad: asignado, falta: Math.max(0, necesidad - asignado) });
      suma += asignado / necesidad; n++;
      if (asignado < necesidad - 1e-6) faltantes.push({ insumo: ins, falta: necesidad - asignado });
    }
    porPedido.set(p.id, { porcentaje: n ? (suma / n) * 100 : 100, faltantes });
  }
  for (const [id, info] of porInsumo) info.disponible = disponible.get(id) || 0;
  return { porPedido, porInsumo };
}

/** Lista del súper: lo que falta para los pedidos de los próximos `dias` + lo que está bajo mínimo */
export function listaSuper(state, dias = 4) {
  const recetasMap = mapa(state.recetas);
  const limite = fechaLocal(sumarDias(hoyISO(), dias), '23:59');
  const demanda = new Map();
  for (const p of pedidosActivos(state.pedidos)) {
    if (p.estado === 'Preparado') continue;
    if (momentoPedido(p) > limite) continue;
    for (const [id, c] of consumoPedido(p, recetasMap)) demanda.set(id, (demanda.get(id) || 0) + c);
  }
  const lista = [];
  for (const ins of state.insumos) {
    const stock = Math.max(0, Number(ins.stock) || 0);
    const necesita = demanda.get(ins.id) || 0;
    const minimo = Number(ins.minimo) || 0;
    const faltaPedidos = Math.max(0, necesita - stock);
    const faltaMinimo = Math.max(0, necesita + minimo - stock);
    const falta = Math.max(faltaPedidos, faltaMinimo);
    if (falta > (ins.familia === 'pieza' ? 0 : 0.5)) {
      lista.push({
        insumo: ins,
        falta,
        comprar: redondeoCompra(falta, ins.familia),
        motivo: faltaPedidos > 0 ? 'pedidos' : 'minimo',
        costoEstimado: redondeoCompra(falta, ins.familia) * (Number(ins.costo) || 0),
      });
    }
  }
  return lista.sort((a, b) => (a.motivo === b.motivo ? a.insumo.nombre.localeCompare(b.insumo.nombre) : a.motivo === 'pedidos' ? -1 : 1));
}

/** Producción: qué hay que preparar en los próximos días, agrupado por receta/presentación */
export function planProduccion(state, dias = 1) {
  const limite = fechaLocal(sumarDias(hoyISO(), dias), '23:59');
  const recetasMap = mapa(state.recetas);
  const grupos = new Map();
  for (const p of pedidosActivos(state.pedidos)) {
    if (p.estado !== 'Pendiente' || momentoPedido(p) > limite) continue;
    for (const it of p.items || []) {
      const receta = recetasMap.get(it.recetaId);
      if (!receta) continue;
      const pres = (receta.presentaciones || []).find(x => x.id === it.presentacionId);
      const key = receta.id;
      if (!grupos.has(key)) grupos.set(key, { receta, porciones: 0, detalle: new Map(), pedidos: new Set() });
      const g = grupos.get(key);
      g.porciones += (Number(it.porciones ?? pres?.porciones) || 1) * (Number(it.cantidad) || 0);
      const nombre = it.porciones != null ? String(it.presentacion).split(',')[0] : pres?.nombre || 'Pieza';
      g.detalle.set(nombre, (g.detalle.get(nombre) || 0) + (Number(it.cantidad) || 0));
      g.pedidos.add(p.id);
    }
  }
  return [...grupos.values()].map(g => ({ ...g, lotes: g.porciones / (Number(g.receta.rinde) || 1) }));
}

/** Consumo promedio semanal de cada insumo según pedidos entregados de las últimas `semanas` */
export function consumoSemanal(state, semanas = 6) {
  const recetasMap = mapa(state.recetas);
  const desde = fechaLocal(sumarDias(hoyISO(), -7 * semanas));
  const total = new Map();
  for (const p of state.pedidos) {
    if (p.estado !== 'Entregado') continue;
    const m = fechaLocal(p.fecha);
    if (!m || m < desde) continue;
    for (const [id, c] of consumoPedido(p, recetasMap)) total.set(id, (total.get(id) || 0) + c);
  }
  const res = new Map();
  for (const [id, c] of total) res.set(id, c / semanas);
  return res;
}

// ---------- Revisión de datos ----------

export function detectarProblemas(state) {
  const problemas = [];
  const insumosMap = mapa(state.insumos);
  const usados = new Set();
  for (const r of state.recetas) {
    for (const i of r.ingredientes || []) usados.add(i.insumoId);
    for (const p of r.presentaciones || []) for (const e of p.extras || []) usados.add(e.insumoId);
  }
  for (const ins of state.insumos) {
    if (!(ins.costo > 0) && usados.has(ins.id)) {
      problemas.push({ id: `sinprecio-${ins.id}`, tipo: 'insumo', ref: ins.id, nivel: 'media', texto: `“${ins.nombre}” no tiene precio: las recetas que lo usan salen más baratas de lo real.` });
    }
    const limite = ins.familia === 'pieza' ? 400 : 60000;
    if ((ins.stock || 0) > limite) {
      problemas.push({ id: `stockalto-${ins.id}-${Math.round(ins.stock)}`, tipo: 'insumo', ref: ins.id, nivel: 'media', texto: `“${ins.nombre}” tiene un stock muy alto. ¿Es correcto?` });
    }
  }
  for (const r of state.recetas) {
    for (const nota of r.revisar || []) {
      problemas.push({ id: `mig-${r.id}-${nota.length}-${nota.slice(0, 20)}`, tipo: 'receta', ref: r.id, nivel: 'alta', texto: nota });
    }
    if (!(r.presentaciones || []).length) {
      problemas.push({ id: `sinpres-${r.id}`, tipo: 'receta', ref: r.id, nivel: 'alta', texto: `“${r.nombre}” no tiene presentaciones de venta.` });
    }
    for (const p of r.presentaciones || []) {
      const c = costoPresentacion(r, p, insumosMap);
      if (p.precio > 0 && c > p.precio) {
        problemas.push({ id: `perdida-${r.id}-${p.id}-${Math.round(p.precio)}`, tipo: 'receta', ref: r.id, nivel: 'alta', texto: `“${r.nombre} · ${p.nombre}” cuesta más producirla de lo que la vendes.` });
      }
    }
  }
  for (const ins of state.insumos) {
    for (const nota of ins.revisar || []) {
      problemas.push({ id: `mig-${ins.id}-${nota.slice(0, 20)}`, tipo: 'insumo', ref: ins.id, nivel: 'media', texto: nota });
    }
  }
  const descartados = new Set(state.ajustes?.revisionesDescartadas || []);
  return problemas.filter(p => !descartados.has(p.id));
}
