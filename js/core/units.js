// =====================================================================
// SISTEMA DE UNIDADES — único lugar donde se convierten cantidades.
//
// Todo se guarda internamente en la unidad BASE de su familia:
//   peso    -> gramos (g)
//   volumen -> mililitros (ml)
//   pieza   -> piezas (pz)
// En pantalla se muestra en la unidad más legible (1250 g -> 1.25 kg)
// y el usuario puede escribir en cualquier unidad compatible.
// =====================================================================

export const FAMILIAS = {
  peso: {
    nombre: 'Peso', base: 'g',
    unidades: { g: 1, kg: 1000 },
    etiquetas: { g: 'g', kg: 'kg' },
  },
  volumen: {
    nombre: 'Volumen', base: 'ml',
    unidades: { ml: 1, l: 1000 },
    etiquetas: { ml: 'ml', l: 'L' },
  },
  pieza: {
    nombre: 'Piezas', base: 'pz',
    unidades: { pz: 1, docena: 12 },
    etiquetas: { pz: 'pz', docena: 'docena' },
  },
};

// Cualquier forma en que alguien escriba una unidad -> unidad canónica
const ALIAS = {
  g: 'g', gr: 'g', grs: 'g', gramo: 'g', gramos: 'g',
  kg: 'kg', kilo: 'kg', kilos: 'kg', kgs: 'kg', kilogramo: 'kg', kilogramos: 'kg',
  ml: 'ml', mililitro: 'ml', mililitros: 'ml',
  l: 'l', lt: 'l', lts: 'l', litro: 'l', litros: 'l',
  pz: 'pz', pza: 'pz', pzas: 'pz', pzs: 'pz', pieza: 'pz', piezas: 'pz',
  unidad: 'pz', unidades: 'pz', u: 'pz', '': 'pz',
  docena: 'docena', docenas: 'docena', dz: 'docena',
};

export function normalizarUnidad(u) {
  const k = String(u ?? '').trim().toLowerCase().replace(/\.$/, '');
  return ALIAS[k] ?? null;
}

export function familiaDe(unidad) {
  const u = normalizarUnidad(unidad);
  if (!u) return null;
  return Object.keys(FAMILIAS).find(f => u in FAMILIAS[f].unidades) ?? null;
}

export function unidadesDe(familia) {
  return Object.keys(FAMILIAS[familia]?.unidades ?? {});
}

export function etiqueta(unidad) {
  const u = normalizarUnidad(unidad) ?? unidad;
  const f = familiaDe(u);
  return f ? FAMILIAS[f].etiquetas[u] : u;
}

/** cantidad en `unidad` -> cantidad en unidad base de su familia */
export function aBase(cantidad, unidad) {
  const u = normalizarUnidad(unidad);
  const f = familiaDe(u);
  const n = Number(cantidad) || 0;
  return f ? n * FAMILIAS[f].unidades[u] : n;
}

/** cantidad en unidad base -> cantidad en `unidad` */
export function desdeBase(cantidadBase, unidad) {
  const u = normalizarUnidad(unidad);
  const f = familiaDe(u);
  const n = Number(cantidadBase) || 0;
  return f ? n / FAMILIAS[f].unidades[u] : n;
}

export function convertir(cantidad, de, a) {
  if (familiaDe(de) !== familiaDe(a)) {
    throw new Error(`No se puede convertir ${de} a ${a}`);
  }
  return desdeBase(aBase(cantidad, de), a);
}

export function compatibles(u1, u2) {
  const f1 = familiaDe(u1);
  return !!f1 && f1 === familiaDe(u2);
}

function redondear(n, dec) {
  const p = 10 ** dec;
  return Math.round(n * p) / p;
}

function numero(n, maxDec = 2) {
  return new Intl.NumberFormat('es-MX', { maximumFractionDigits: maxDec }).format(redondear(n, maxDec));
}

/** Elige la unidad más legible para mostrar una cantidad base */
export function unidadLegible(cantidadBase, familia) {
  const abs = Math.abs(Number(cantidadBase) || 0);
  if (familia === 'peso') return abs >= 1000 ? 'kg' : 'g';
  if (familia === 'volumen') return abs >= 1000 ? 'l' : 'ml';
  return 'pz';
}

/** 1250, 'peso' -> "1.25 kg" ; 3, 'pieza' -> "3 pz" */
export function formatear(cantidadBase, familia, { unidad = null, dec = null } = {}) {
  const u = unidad ?? unidadLegible(cantidadBase, familia);
  const v = desdeBase(cantidadBase, u);
  const d = dec ?? (u === 'g' || u === 'ml' ? (Math.abs(v) < 10 ? 1 : 0) : 2);
  return `${numero(v, d)} ${etiqueta(u)}`;
}

/** Unidad de referencia para mostrar precios: $/kg, $/L, $/pz */
export function unidadPrecio(familia) {
  return familia === 'peso' ? 'kg' : familia === 'volumen' ? 'l' : 'pz';
}

/** costo por unidad base -> texto "$12.00 / kg" */
export function formatearCosto(costoBase, familia) {
  const u = unidadPrecio(familia);
  const v = (Number(costoBase) || 0) * aBase(1, u);
  return `$${numero(v, 2)} / ${etiqueta(u)}`;
}

/** Redondeo "de compra": cantidades amigables para el súper */
export function redondeoCompra(cantidadBase, familia) {
  if (familia === 'pieza') return Math.ceil(cantidadBase);
  const paso = cantidadBase >= 1000 ? 250 : cantidadBase >= 100 ? 50 : 10;
  return Math.ceil(cantidadBase / paso) * paso;
}
