// =====================================================================
// ANALÍTICA — las matemáticas detrás de "¿qué me conviene vender?"
//  1. Matriz de productos (ingeniería de menú, Kasavana & Smith)
//  2. Ganancia por hora de trabajo
//  3. Precio óptimo: π(p) = (p − c)·q(p), q(p) = k·p^ε  ⇒  p* = c·ε/(1+ε)
//  4. Mezcla de producción óptima (programación lineal, método símplex)
//  5. Gastos fijos y punto de equilibrio
//  6. Segmentos de clientes (recencia, frecuencia, monto)
// Todo es puro (sin DOM) para poder probarlo aparte.
// =====================================================================
import { fechaLocal, hoyISO, isoLocal, sumarDias } from './format.js';
import { costoPresentacion, mapa } from './calc.js';

const DIA = 864e5;
const diasEntre = (a, b) => Math.round((fechaLocal(b) - fechaLocal(a)) / DIA);

/** Lunes de la semana de una fecha (para agrupar ventas por semana) */
export function semanaDe(iso) {
  const d = fechaLocal(iso);
  const dia = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dia);
  return isoLocal(d);
}

// ---------------------------------------------------------------------
// Base: qué se vendió, a qué precio y cuánto cuesta hoy
// ---------------------------------------------------------------------
export function productosVendidos(state, { desde = '2000-01-01', hasta = '2999-12-31' } = {}) {
  const recetas = mapa(state.recetas);
  const insumos = mapa(state.insumos);
  const res = new Map();
  for (const p of state.pedidos || []) {
    if (p.estado !== 'Entregado' || p.fecha < desde || p.fecha > hasta) continue;
    for (const it of p.items || []) {
      if (it.cargo) continue; // el envío no es un producto
      const corta = it.porciones != null ? String(it.presentacion || '').split(',')[0] : it.presentacion || '';
      const k = `${it.recetaId || it.nombre}|${it.presentacionId || corta}`;
      if (!res.has(k)) {
        res.set(k, { key: k, recetaId: it.recetaId, presentacionId: it.presentacionId, nombre: String(it.nombre).trim(), presentacion: corta, unidades: 0, veces: 0, ventas: 0, costoHist: 0, semanas: new Map(), ultimaVenta: p.fecha, primeraVenta: p.fecha });
      }
      const x = res.get(k);
      const q = Number(it.cantidad) || 0;
      x.unidades += q;
      x.veces++;
      x.ventas += q * (Number(it.precio) || 0);
      x.costoHist += q * (Number(it.costo) || 0);
      if (p.fecha > x.ultimaVenta) x.ultimaVenta = p.fecha;
      if (p.fecha < x.primeraVenta) x.primeraVenta = p.fecha;
      const s = semanaDe(p.fecha);
      const w = x.semanas.get(s) || { u: 0, ingreso: 0 };
      w.u += q; w.ingreso += q * (Number(it.precio) || 0);
      x.semanas.set(s, w);
    }
  }
  // Semanas en que el negocio sí vendió algo (las más recientes primero).
  // Los ritmos se miden sobre ellas: si hubo semanas sin capturar, no cuentan como "cero ventas".
  const activas = [...new Set([...res.values()].flatMap(x => [...x.semanas.keys()]))].sort().reverse();
  for (const x of res.values()) {
    x.semanasNegocio = activas;
    const receta = recetas.get(x.recetaId);
    const pres = receta?.presentaciones?.find(pr => pr.id === x.presentacionId);
    x.receta = receta || null;
    x.pres = pres || null;
    x.precio = pres?.precio > 0 ? Number(pres.precio) : (x.unidades ? x.ventas / x.unidades : 0);
    x.costo = receta && pres ? costoPresentacion(receta, pres, insumos) : (x.unidades ? x.costoHist / x.unidades : 0);
    x.margen = x.precio - x.costo;
    x.margenPct = x.precio > 0 ? (x.margen / x.precio) * 100 : 0;
    x.ganancia = x.ventas - x.costoHist;
    if (receta && pres) x.nombre = `${receta.nombre.trim()}`;
    if (pres) x.presentacion = pres.nombre;
  }
  return [...res.values()];
}

// ---------------------------------------------------------------------
// 1. Matriz de productos
// ---------------------------------------------------------------------
export const CUADRANTES = {
  estrella: { nombre: 'Estrellas', accion: 'Se venden mucho y dejan buen margen. Cuídalos: no les bajes calidad y ponlos al frente.' },
  caballo: { nombre: 'Populares de poco margen', accion: 'Se venden mucho pero dejan poco. Sube un poco el precio o baja su costo (porción, empaque).' },
  enigma: { nombre: 'Joyas escondidas', accion: 'Dejan buen margen pero se venden poco. Promociónalos: fotos, recomiéndalos, ofrécelos en temporada.' },
  perro: { nombre: 'Para replantear', accion: 'Se venden poco y dejan poco. Cámbiales la receta o el precio, o deja de ofrecerlos.' },
};

// Para comparar un cupcake con un pastel completo se usa:
//  · popularidad = veces que aparece en pedidos (no piezas)
//  · rentabilidad = margen en % (no pesos)
export function matrizProductos(productos) {
  const lista = productos.filter(p => p.veces > 0 && p.precio > 0);
  const n = lista.length;
  if (!n) return { lista: [], umbralPop: 0, umbralMargen: 0 };
  const totalV = lista.reduce((a, p) => a + p.veces, 0);
  const totalVentas = lista.reduce((a, p) => a + p.ventas, 0) || 1;
  // Kasavana-Smith: popular si su participación ≥ 70% de la participación "justa" (1/n)
  const umbralPop = 0.7 * (1 / n);
  const umbralMargen = lista.reduce((a, p) => a + p.margenPct * p.ventas, 0) / totalVentas; // margen % ponderado por ventas
  for (const p of lista) {
    p.participacion = p.veces / totalV;
    const popular = p.participacion >= umbralPop;
    const rentable = p.margenPct >= umbralMargen;
    p.cuadrante = popular && rentable ? 'estrella' : popular ? 'caballo' : rentable ? 'enigma' : 'perro';
  }
  return { lista, umbralPop, umbralMargen, totalV };
}

// ---------------------------------------------------------------------
// 2. Ganancia por hora
// ---------------------------------------------------------------------
/** Minutos de trabajo que toma UNA unidad de la presentación */
export function minutosUnidad(receta, pres, campo = 'minutosTrabajo') {
  const total = Number(receta?.[campo]) || 0;
  if (!total || !pres) return 0;
  return total * (Number(pres.porciones) || 1) / (Number(receta.rinde) || 1);
}

export function gananciaPorHora(productos) {
  return productos.map(p => {
    const min = minutosUnidad(p.receta, p.pres);
    return { ...p, minutos: min, porHora: min > 0 ? p.margen / (min / 60) : null };
  }).sort((a, b) => (b.porHora ?? -Infinity) - (a.porHora ?? -Infinity));
}

// ---------------------------------------------------------------------
// 3. Precio óptimo (elasticidad precio de la demanda)
// ---------------------------------------------------------------------
export const ELASTICIDAD_SUPUESTA = -1.5; // típica de postres: si subes 10%, vendes ~15% menos

/**
 * Estima ε con regresión ln(q) = a + ε·ln(p) sobre las semanas vendidas.
 * Solo es confiable si hubo al menos dos precios distintos (≥5% de diferencia).
 */
export function estimarElasticidad(producto) {
  const obs = [...producto.semanas.values()].filter(w => w.u > 0).map(w => ({ p: w.ingreso / w.u, q: w.u }));
  if (obs.length < 4) return null;
  const precios = obs.map(o => o.p);
  const min = Math.min(...precios), max = Math.max(...precios);
  if (!(min > 0) || max / min < 1.05) return null;
  const xs = obs.map(o => Math.log(o.p)), ys = obs.map(o => Math.log(o.q));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let sxy = 0, sxx = 0;
  xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; });
  if (!sxx) return null;
  const e = sxy / sxx;
  // Un valor positivo o enorme es ruido (otros factores pesan más que el precio)
  if (!(e < -0.2) || e < -6) return null;
  return e;
}

/** Unidades por semana en las últimas `semanas` semanas */
export function demandaSemanal(producto, semanas = 12) {
  // Últimas N semanas con ventas del negocio (desde que existe este producto)
  const primera = semanaDe(producto.primeraVenta);
  const ventana = (producto.semanasNegocio || [...producto.semanas.keys()].sort().reverse()).filter(s => s >= primera).slice(0, semanas);
  if (!ventana.length) return 0;
  let u = 0;
  for (const s of ventana) u += producto.semanas.get(s)?.u || 0;
  return u / ventana.length;
}

/** p* que maximiza la ganancia. Si ε ≥ −1 el modelo no tiene máximo: subir precio siempre "conviene" */
export function precioOptimo(costo, e) {
  if (!(e < -1) || !(costo > 0)) return null;
  return costo * e / (1 + e);
}

/** Simula ganancia semanal cambiando el precio un `delta` (0.1 = +10%) */
export function simularPrecio({ precio, costo, demanda, e }, delta) {
  const p = precio * (1 + delta);
  const q = demanda * Math.pow(1 + delta, e);
  return { precio: p, unidades: q, ingreso: p * q, ganancia: (p - costo) * q };
}

export function curvaGanancia(base, desde = -0.3, hasta = 0.5, pasos = 33) {
  return Array.from({ length: pasos }, (_, i) => {
    const d = desde + (hasta - desde) * i / (pasos - 1);
    return { delta: d, ...simularPrecio(base, d) };
  });
}

// ---------------------------------------------------------------------
// 4. Programación lineal (símplex): max c·x  s.a.  A·x ≤ b,  x ≥ 0,  b ≥ 0
// Regresa también los precios sombra: cuánto ganarías con una unidad
// más de cada recurso (una hora más de trabajo, etc.).
// ---------------------------------------------------------------------
export function simplex(c, A, b) {
  const m = A.length, n = c.length;
  // Tableau: m filas de restricciones + fila objetivo; columnas n vars + m holguras + RHS
  const T = A.map((fila, i) => [...fila, ...Array.from({ length: m }, (_, j) => (i === j ? 1 : 0)), b[i]]);
  T.push([...c.map(v => -v), ...Array(m).fill(0), 0]);
  const base = Array.from({ length: m }, (_, i) => n + i);
  const EPS = 1e-9;
  for (let iter = 0; iter < 500; iter++) {
    const obj = T[m];
    // Regla de Bland (evita ciclos): primera columna con costo reducido negativo
    let col = -1;
    for (let j = 0; j < n + m; j++) if (obj[j] < -EPS) { col = j; break; }
    if (col < 0) break;
    let fila = -1, mejor = Infinity;
    for (let i = 0; i < m; i++) {
      if (T[i][col] > EPS) {
        const r = T[i][n + m] / T[i][col];
        if (r < mejor - EPS || (Math.abs(r - mejor) <= EPS && base[i] < base[fila])) { mejor = r; fila = i; }
      }
    }
    if (fila < 0) return { estado: 'ilimitado' };
    const piv = T[fila][col];
    T[fila] = T[fila].map(v => v / piv);
    for (let i = 0; i <= m; i++) {
      if (i === fila) continue;
      const f = T[i][col];
      if (Math.abs(f) > EPS) T[i] = T[i].map((v, j) => v - f * T[fila][j]);
    }
    base[fila] = col;
  }
  const x = Array(n).fill(0);
  base.forEach((v, i) => { if (v < n) x[v] = T[i][n + m]; });
  const duales = Array.from({ length: m }, (_, i) => T[m][n + i]);
  return { estado: 'optimo', x, z: T[m][n + m], duales };
}

/**
 * Mezcla de producción semanal que maximiza la ganancia.
 * Restricciones: horas de trabajo, horas de horno, presupuesto de insumos
 * y lo que el mercado te compra (máximo vendido en una semana, con 20% de holgura).
 */
export function planOptimo(productos, { horasTrabajo = 20, horasHorno = 12, presupuesto = 0 } = {}) {
  const candidatos = productos.filter(p => p.receta && p.pres && p.margen > 0);
  if (!candidatos.length) return null;
  const sinTiempo = candidatos.filter(p => !(minutosUnidad(p.receta, p.pres) > 0));
  const usar = candidatos.filter(p => minutosUnidad(p.receta, p.pres) > 0);
  if (!usar.length) return { sinTiempo, vacio: true };
  const demandaMax = usar.map(p => Math.max(1, Math.ceil(Math.max(...[...p.semanas.values()].map(w => w.u)) * 1.2)));
  const A = [], b = [], nombres = [];
  A.push(usar.map(p => minutosUnidad(p.receta, p.pres))); b.push(horasTrabajo * 60); nombres.push('trabajo');
  const horno = usar.map(p => minutosUnidad(p.receta, p.pres, 'minutosHorno'));
  if (horno.some(h => h > 0)) { A.push(horno); b.push(horasHorno * 60); nombres.push('horno'); }
  if (presupuesto > 0) { A.push(usar.map(p => p.costo)); b.push(presupuesto); nombres.push('presupuesto'); }
  usar.forEach((_, i) => { A.push(usar.map((__, j) => (i === j ? 1 : 0))); b.push(demandaMax[i]); nombres.push(`demanda:${i}`); });
  const r = simplex(usar.map(p => p.margen), A, b);
  if (r.estado !== 'optimo') return null;
  const plan = usar.map((p, i) => ({ ...p, cantidad: r.x[i], entero: Math.floor(r.x[i] + 1e-6), tope: demandaMax[i], minutos: minutosUnidad(p.receta, p.pres) }))
    .filter(p => p.cantidad > 1e-6).sort((a, b) => b.cantidad * b.margen - a.cantidad * a.margen);
  const gananciaEntera = plan.reduce((a, p) => a + p.entero * p.margen, 0);
  const minutosUsados = plan.reduce((a, p) => a + p.cantidad * p.minutos, 0);
  const sombra = {};
  nombres.forEach((nm, i) => { if (!nm.startsWith('demanda')) sombra[nm] = r.duales[i]; });
  const topesLlenos = usar.filter((_, i) => r.x[i] >= demandaMax[i] - 1e-6).length;
  return { plan, ganancia: r.z, gananciaEntera, minutosUsados, sombra, sinTiempo, topesLlenos, horasTrabajo, horasHorno, presupuesto };
}

// ---------------------------------------------------------------------
// 5. Gastos y punto de equilibrio
// ---------------------------------------------------------------------
export const SEMANAS_POR_MES = 4.345;

export function gastoMensual(g) {
  const m = Number(g.monto) || 0;
  if (g.frecuencia === 'semanal') return m * SEMANAS_POR_MES;
  if (g.frecuencia === 'anual') return m / 12;
  if (g.frecuencia === 'mensual') return m;
  return 0; // los únicos no se reparten
}

export const gastosFijosMensuales = (gastos) => (gastos || []).reduce((a, g) => a + gastoMensual(g), 0);

/** Gastos que caen en un rango: los recurrentes se prorratean por día */
export function gastosEnRango(gastos, desde, hasta) {
  const dias = diasEntre(desde, hasta) + 1;
  let total = 0;
  for (const g of gastos || []) {
    if (g.frecuencia === 'unico') { if (g.fecha >= desde && g.fecha <= hasta) total += Number(g.monto) || 0; }
    else total += gastoMensual(g) * (dias / 30.44);
  }
  return total;
}

/** Ventas necesarias al mes para cubrir los gastos fijos */
export function puntoEquilibrio(state, { hoy = hoyISO() } = {}) {
  const desde = sumarDias(hoy, -90);
  const ent = (state.pedidos || []).filter(p => p.estado === 'Entregado' && p.fecha >= desde && p.fecha <= hoy);
  const ventas = ent.reduce((a, p) => a + (Number(p.total) || 0), 0);
  const costo = ent.reduce((a, p) => a + (p.items || []).reduce((s, it) => s + it.cantidad * (it.costo || 0), 0), 0);
  const mc = ventas > 0 ? (ventas - costo) / ventas : 0; // de cada peso vendido, cuánto queda para gastos y ganancia
  const fijos = gastosFijosMensuales(state.gastos);
  const ticket = ent.length ? ventas / ent.length : 0;
  const equilibrio = mc > 0 ? fijos / mc : null;
  return { mc, fijos, equilibrio, ticket, pedidosNecesarios: equilibrio && ticket ? Math.ceil(equilibrio / ticket) : null };
}

// ---------------------------------------------------------------------
// 6. Clientes: recencia, frecuencia y monto
// ---------------------------------------------------------------------
export const SEGMENTOS = {
  consentidos: { nombre: 'Consentidos', texto: 'Compran seguido y hace poco. Agradéceles y dales prioridad en fechas especiales.', mensaje: (n) => `¡Hola ${n}! 🎀 Gracias por seguir eligiendo Dolce.vida. Ya abrimos fechas para la temporada, ¿te aparto la tuya?` },
  riesgo: { nombre: 'Se están alejando', texto: 'Compraban seguido pero ya tienen rato sin pedir. Un mensaje a tiempo los recupera.', mensaje: (n) => `¡Hola ${n}! 🎀 Te extrañamos en Dolce.vida. Esta semana tenemos novedades, ¿se te antoja algo?` },
  nuevos: { nombre: 'Nuevos', texto: 'Compraron por primera vez hace poco. La segunda compra es la más difícil: dales seguimiento.', mensaje: (n) => `¡Hola ${n}! 🎀 ¿Qué tal estuvo tu pedido? Nos encantaría saber tu opinión.` },
  dormidos: { nombre: 'Dormidos', texto: 'Hace más de 4 meses que no compran. Una promoción de temporada puede despertarlos.', mensaje: (n) => `¡Hola ${n}! 🎀 Hace mucho no sabemos de ti. Te comparto nuestro menú de temporada ✨` },
  ocasionales: { nombre: 'Ocasionales', texto: 'Compran de vez en cuando. Recuérdales que existes antes de fechas importantes.', mensaje: (n) => `¡Hola ${n}! 🎀 Se acercan fechas especiales, ¿quieres que te aparte un pedido?` },
};

export function segmentarClientes(state, hoy = hoyISO()) {
  const por = new Map();
  for (const p of state.pedidos || []) {
    if (p.estado !== 'Entregado') continue;
    const k = p.clienteId || p.cliente;
    const x = por.get(k) || { id: p.clienteId, nombre: p.cliente, n: 0, total: 0, ultima: p.fecha, primera: p.fecha };
    x.n++; x.total += Number(p.total) || 0;
    if (p.fecha > x.ultima) x.ultima = p.fecha;
    if (p.fecha < x.primera) x.primera = p.fecha;
    por.set(k, x);
  }
  const clientes = mapa(state.clientes);
  return [...por.values()].map(c => {
    const dias = diasEntre(c.ultima, hoy);
    const seg = c.n >= 3 && dias <= 45 ? 'consentidos'
      : c.n >= 2 && dias > 45 && dias <= 150 ? 'riesgo'
      : dias > 150 ? 'dormidos'
      : c.n === 1 && dias <= 45 ? 'nuevos' : 'ocasionales';
    return { ...c, dias, segmento: seg, telefono: clientes.get(c.id)?.telefono || '' };
  }).sort((a, b) => b.total - a.total);
}

// ---------------------------------------------------------------------
// Alertas de precio de insumos
// ---------------------------------------------------------------------
/** Insumos que subieron de precio en los últimos `dias`, y cómo afectan a cada producto */
export function alertasPrecio(state, { dias = 30, umbral = 0.05, hoy = hoyISO() } = {}) {
  const desde = sumarDias(hoy, -dias);
  const insumos = mapa(state.insumos);
  const res = [];
  for (const ins of state.insumos || []) {
    const h = (ins.historial || []).filter(x => x.costo > 0);
    if (h.length < 2) continue;
    const ult = h[h.length - 1], ant = h[h.length - 2];
    if (ult.fecha < desde || !(ant.costo > 0) || ult.costo <= ant.costo * (1 + umbral)) continue;
    const afectados = [];
    for (const r of state.recetas || []) {
      const usa = (r.ingredientes || []).some(i => i.insumoId === ins.id) || (r.presentaciones || []).some(p => (p.extras || []).some(e => e.insumoId === ins.id));
      if (!usa) continue;
      for (const pres of r.presentaciones || []) {
        const costoNuevo = costoPresentacion(r, pres, insumos);
        const antes = new Map(insumos); antes.set(ins.id, { ...ins, costo: ant.costo });
        const costoViejo = costoPresentacion(r, pres, antes);
        if (costoNuevo - costoViejo < 0.005) continue;
        const m = (c) => (pres.precio > 0 ? ((pres.precio - c) / pres.precio) * 100 : 0);
        afectados.push({ receta: r, pres, costoViejo, costoNuevo, margenViejo: m(costoViejo), margenNuevo: m(costoNuevo) });
      }
    }
    res.push({ insumo: ins, antes: ant.costo, ahora: ult.costo, subida: ult.costo / ant.costo - 1, fecha: ult.fecha, afectados });
  }
  return res.sort((a, b) => b.subida - a.subida);
}

// ---------------------------------------------------------------------
// Alérgenos (detectados por el nombre del ingrediente)
// ---------------------------------------------------------------------
const ALERGENOS = [
  ['Gluten', /harina|galleta|pan\b|trigo|avena|cebada|centeno|hojaldre|oreo|marías?/i],
  ['Leche', /leche|queso|philadelphia|crema|mantequilla|yogurt|yogur|lechera|nata|dulce de leche|chocolate con leche|evaporada|condensada|mascarpone/i],
  ['Huevo', /huevo|yema|clara|merengue/i],
  ['Frutos secos', /nuez|almendra|avellana|pistache|pistacho|nueces|pecana|macadamia/i],
  ['Cacahuate', /cacahuate|man[ií]\b|crema de cacahuate/i],
  ['Soya', /soya|soja|lecitina/i],
];

export function alergenosDe(receta, insumosMap) {
  const nombres = (receta.ingredientes || []).map(i => insumosMap.get(i.insumoId)?.nombre || '').join(' | ');
  const detectados = ALERGENOS.filter(([, re]) => re.test(nombres)).map(([n]) => n);
  return [...new Set([...detectados, ...(receta.alergenosExtra || [])])];
}
