// Productos, secciones y precios, armados con los ajustes.
import { AJUSTES } from './config.js';
import { MODELOS, CATEGORIAS, precioPersonas, precioPiezas, enTemporada, opcionesDe } from './datos.js';
export { precioPersonas, precioPiezas };
const oro = ['#E8C88F', '#FFF4DF', '#C9A063'];
export const dinero = (n) => `$${Number(n).toLocaleString('es-MX')}`;
/** Tamaño aproximado, a 20 cm² por persona (24 en plancha) */
export function medidas(e, n, pisos = 1) { const par = (x) => Math.round(x / 2) * 2; if (e.fijo) return ''; if (e.plancha) { const a = Math.sqrt(24 * n / 1.5); return `${par(a)} × ${par(a * 1.5)} cm`; } if (pisos === 2) return `${par(5.1 * Math.sqrt(n * 0.7))} y ${par(5.1 * Math.sqrt(n * 0.3))} cm`; return `${par(5.1 * Math.sqrt(n))} cm de diámetro`; }
export const PRODUCTOS = {};
// Lo de temporada aparece y se va solo; unas galletas sin diseños todavía no se enseñan
const seVe = (a) => a.activo && enTemporada(a) && (!a.disenos || a.disenos.some(d => d.activo)), hay = AJUSTES.productos.some(seVe);
for (const a of AJUSTES.productos) a.activo = hay ? seVe(a) : a.activo && (!a.disenos || a.disenos.some(d => d.activo));
if (!AJUSTES.productos.some(a => a.activo)) AJUSTES.productos.find(a => !a.disenos).activo = true;
for (const a of AJUSTES.productos) { const m = MODELOS[a.modelo]; if (a.disenos) a.modelo = `galleta:${a.id}`; PRODUCTOS[a.id] = { ...m, ...a, polvo: oro, decora: !!a.entero && !m.sinDecorar, desde: a.pza ? a.pza.precio : precioPersonas(a.entero, a.entero.min || 1), varia: !a.entero?.fijo }; }
/** Con qué se arma un surtido: diseños de galleta o sabores de lo mismo. Vacío si se vende solo */
const surtidos = new Map();
export const opciones = (id) => { if (!surtidos.has(id)) surtidos.set(id, opcionesDe(PRODUCTOS[id], AJUSTES.productos)); return surtidos.get(id); };
// Cada vitrina lleva cuatro postres como mucho; si una categoría tiene más, se abre otra
export const SECCIONES = CATEGORIAS.flatMap(c => {
  const ids = AJUSTES.productos.filter(a => a.activo && a.cat === c.id).map(a => a.id), k = Math.ceil(ids.length / 4), l = [];
  for (let i = 0; i < k; i++) { const v = ids.splice(0, Math.ceil(ids.length / (k - i))); l.push({ id: c.id, nombre: c.nombre, i, de: k, filas: v.length === 4 ? [v.slice(0, 2), v.slice(2)] : v.length === 3 ? [[v[0]], v.slice(1)] : v.map(x => [x]) }); } return l;
});
export const SEGUNDO_PISO = AJUSTES.segundoPiso;
export const DECORACIONES = [['letrero', 'Letrero'], ['velas', 'Velas'], ['flores', 'Flores'], ['chispas', 'Perlas']].map(([id, nombre]) => ({ id, nombre, ...AJUSTES.detalles[id] }));
export const LISTONES = AJUSTES.listones;
