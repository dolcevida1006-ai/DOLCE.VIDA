// =====================================================================
// PÁGINA DE CLIENTES — su forma, valores de fábrica y cuentas.
// Lo usan la app (para editarla y revisar lo que piden) y la propia página (menu/).
// Todo es puro: sin pantalla ni nube, para poder probarlo aparte.
// =====================================================================
/** Documento público dentro de negocios/…/catalogo */
export const DOC_PAGINA = '_pagina';
/** Dice si la página está abierta al público. Si no existe, está cerrada */
export const DOC_ACCESO = '_acceso';
/** Huella de la clave de prueba: la clave en sí nunca se publica */
export async function huellaClave(t) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`dolce-vida:${t}`))), x => x.toString(16).padStart(2, '0')).join(''); }
/** Borrador para la vista previa, en este mismo navegador */
export const LLAVE = 'dv_menu_ajustes';
export const CATEGORIAS = [{ id: 'pasteles', nombre: 'Pasteles' }, { id: 'postres', nombre: 'Postres' }, { id: 'cupcakes', nombre: 'Cupcakes' }, { id: 'pan', nombre: 'Pan' }];
/** Lo que depende del dibujo, no del precio */
export const MODELOS = {
  'pastel-red-velvet': { tope: { y: 1.09, r: 0.62 }, tope2: { y: 1.83, r: 0.4 } }, 'pastel-limon': { tope: { y: 1.08, r: 0.5 }, tope2: { y: 1.8, r: 0.36 }, piezas: true },
  cheesecake: { tope: { y: 0.8, r: 0.6 }, piezas: true }, 'pastel-plancha': { tope: { y: 0.78, r: 0.62 }, escala: 0.84, plancha: true, piezas: true },
  'choco-flan': { tope: { y: 0.94, r: 0.62 }, piezas: true }, carlota: { tope: { y: 0.93, r: 0.5 }, piezas: true }, 'pay-oreo': { escala: 0.88 }, brownies: { escala: 0.86 },
  'cupcake-red-velvet': { escala: 0.9 }, 'cupcake-chocolate': { escala: 0.9 }, 'panque-platano': { tope: { y: 1.02, r: 0.4 }, escala: 0.92 }, 'panque-zanahoria': { tope: { y: 1.02, r: 0.4 }, escala: 0.92 }, hojaldras: {}, polvoron: { escala: 0.95, sinDecorar: true },
};
const p = (id, cat, nombre, desc, precios) => ({ id, modelo: id, cat, nombre, desc, activo: true, ...precios });
export const FABRICA = {
  // Nombres y precios de las recetas. EJEMPLO: Red Velvet para 15 personas (la receta no lo dice)
  productos: [
    p('pastel-red-velvet', 'pasteles', 'Red Velvet', 'Pan rojo de cocoa y yogurt, con betún de queso crema.', { entero: { base: 15, precio: 550, min: 10, max: 120, pisos: true } }),
    p('pastel-limon', 'pasteles', 'Pastel de Limón', 'Pan de vainilla, crema de limón y rodajas frescas.', { entero: { base: 30, precio: 900, min: 10, max: 120, pisos: true }, pza: { nombre: 'rebanada', precio: 30 } }),
    p('cheesecake', 'pasteles', 'Cheesecake', 'Queso crema horneado sobre galleta María, con frutos rojos.', { entero: { base: 12, precio: 360, min: 8, max: 40 }, pza: { nombre: 'rebanada', precio: 30 } }),
    p('pastel-plancha', 'pasteles', 'Pastel plancha', 'Para celebraciones grandes: pan de cocoa, betún y estrellas.', { entero: { base: 100, precio: 3000, min: 30, max: 200 }, pza: { nombre: 'porción', precio: 30 } }),
    p('choco-flan', 'postres', 'Choco flan', 'Pastel de chocolate abajo, flan cremoso arriba y caramelo.', { entero: { base: 12, precio: 300, min: 8, max: 40 }, pza: { nombre: 'rebanada', precio: 25 } }),
    p('carlota', 'postres', 'Carlota de limón', 'Capas de galleta María con crema de limón bien fría.', { entero: { base: 12, precio: 270, min: 8, max: 40 }, pza: { nombre: 'rebanada', precio: 25 } }),
    p('pay-oreo', 'postres', 'Pay de Oreo', 'En vasito: capas de galleta y crema de queso.', { pza: { nombre: 'vasito', precio: 15, lote: 18, precioLote: 270 } }),
    p('brownies', 'postres', 'Brownies', 'Chocolate, un toque de café y orilla crujiente.', { pza: { nombre: 'brownie', precio: 20, lote: 12, precioLote: 240 } }),
    p('cupcake-red-velvet', 'cupcakes', 'Cupcake Red Velvet', 'Esponjoso, con espiral de queso crema.', { pza: { nombre: 'cupcake', precio: 30, lote: 18, precioLote: 540 } }),
    p('cupcake-chocolate', 'cupcakes', 'Cupcake de Chocolate', 'Pan de cocoa con betún de chocolate.', { pza: { nombre: 'cupcake', precio: 18, lote: 18, precioLote: 309 } }),
    p('panque-platano', 'pan', 'Panqué de Plátano', 'Plátano maduro, suave por dentro y dorado por fuera.', { entero: { fijo: 'Panqué completo', precio: 150 } }),
    p('panque-zanahoria', 'pan', 'Panqué de Zanahoria', 'Zanahoria rallada con canela y vainilla.', { entero: { fijo: 'Panqué completo', precio: 150 } }),
    p('hojaldras', 'pan', 'Hojaldras', 'Pan de muerto poblano, con mantequilla y azúcar.', { pza: { nombre: 'pieza', precio: 35, lote: 13, precioLote: 455 } }),
    p('polvoron', 'pan', 'Polvorón de Nuez', 'Se deshace en la boca, cubierto de azúcar glass.', { entero: { fijo: 'Charola completa', precio: 280 } }),
  ],
  // EJEMPLO de aquí en adelante, hasta tener los datos reales
  detalles: { letrero: { activo: true, precio: 40 }, velas: { activo: true, precio: 25 }, flores: { activo: true, precio: 60 }, chispas: { activo: true, precio: 15 } },
  segundoPiso: 150, listones: [{ id: 'vino', nombre: 'Vino', c: '#6B1B31', activo: true }, { id: 'marfil', nombre: 'Marfil', c: '#E9DDCB', activo: true }, { id: 'dorado', nombre: 'Dorado', c: '#B98F4F', activo: true }, { id: 'palo', nombre: 'Palo de rosa', c: '#C08F8D', activo: true }],
  entrega: { domicilio: true, recoger: true, base: 50, incluyeKm: 3, porKm: 12, maxKm: 25 },
  fechas: { anticipacion: 1, cerrados: [], bloqueados: [], horarios: ['9 a 12', '12 a 3', '3 a 6', '6 a 8'], abre: 9, cierra: 20 },
  negocio: { whatsapp: '', lat: 19.0437, lng: -98.1981, anticipo: 50 },
};
const num = (v, d, mi, ma) => { const n = v === '' || v == null ? NaN : Number(v); return Number.isFinite(n) ? Math.min(ma, Math.max(mi, n)) : d; };
const ent = (v, d, mi, ma) => Math.round(num(v, d, mi, ma)), txt = (v, d, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : d), si = (v, d) => typeof v === 'boolean' ? v : d, lista = (v, d) => Array.isArray(v) ? v : d;
const ISO = /^\d{4}-\d\d-\d\d$/;
function producto(a, f) {
  const m = MODELOS[a.modelo]; if (!m || typeof a.id !== 'string') return null; const e = a.entero, z = a.pza, fe = f?.entero, fz = f?.pza; let entero, pza;
  if (e && typeof e === 'object') { if (e.fijo) entero = { fijo: txt(e.fijo, 'Completo', 30), precio: num(e.precio, fe?.precio ?? 100, 0, 99999) }; else { const min = ent(e.min, fe?.min ?? 8, 1, 300); entero = { base: ent(e.base, fe?.base ?? 12, 1, 500), precio: num(e.precio, fe?.precio ?? 300, 0, 99999), min, max: Math.max(min, ent(e.max, fe?.max ?? 40, 1, 500)), pisos: !!(e.pisos && m.tope2), plancha: !!m.plancha }; } }
  if (z && typeof z === 'object' && (m.piezas || !m.tope)) { const lote = ent(z.lote, 0, 0, 500), precio = num(z.precio, fz?.precio ?? 20, 0, 9999); pza = { nombre: txt(z.nombre, 'pieza', 16).toLowerCase(), precio, ...(lote > 1 ? { lote, precioLote: num(z.precioLote, lote * precio, 0, 99999) } : {}) }; }
  if (!entero && !pza) return f || null;
  return { id: a.id.slice(0, 40), modelo: a.modelo, cat: CATEGORIAS.some(c => c.id === a.cat) ? a.cat : 'postres', nombre: txt(a.nombre, f?.nombre || 'Producto', 32), desc: typeof a.desc === 'string' ? a.desc.trim().slice(0, 110) : f?.desc || '', activo: si(a.activo, true), ...(typeof a.receta === 'string' && a.receta ? { receta: a.receta.slice(0, 60) } : {}), ...(entero ? { entero } : {}), ...(pza ? { pza } : {}) };
}
/** Colores de listón. Antes eran cuatro fijos con sí/no; ahora es una lista que se puede ampliar */
export const MAX_LISTONES = 16;
function listones(v) {
  const F = FABRICA.listones, ya = new Set(); let l;
  if (Array.isArray(v)) l = v.filter(x => x && typeof x === 'object' && typeof x.id === 'string' && x.id && /^#[0-9a-f]{6}$/i.test(x.c) && !ya.has(x.id) && ya.add(x.id)).slice(0, MAX_LISTONES).map(x => ({ id: x.id.slice(0, 40), nombre: txt(x.nombre, 'Color', 20), c: x.c, activo: si(x.activo, true) }));
  else l = F.map(f => ({ ...f, activo: si(v?.[f.id], true) }));
  if (!l.length) l = F.map(f => ({ ...f })); if (!l.some(x => x.activo)) l[0].activo = true;
  return l;
}
/** Revisa lo guardado: lo que falte o venga mal se cambia por el valor de fábrica */
export function limpia(g) {
  const F = FABRICA, o = (x) => x && typeof x === 'object' ? x : {}; g = o(g); const vistos = new Set(), prods = [];
  for (const a of lista(g.productos, [])) { const r = a && producto(a, F.productos.find(x => x.id === a.id)); if (r && !vistos.has(r.id)) { vistos.add(r.id); prods.push(r); } }
  for (const f of F.productos) if (!vistos.has(f.id)) prods.push(producto(f, f));
  if (!prods.some(x => x.activo)) prods[0].activo = true;
  const E = { ...F.entrega, ...o(g.entrega) }, D = { ...F.fechas, ...o(g.fechas) }, N = { ...F.negocio, ...o(g.negocio) }, dom = si(E.domicilio, true), rec = si(E.recoger, true), abre = num(D.abre, 9, 0, 23), cer = lista(D.cerrados, []).filter(d => Number.isInteger(d) && d >= 0 && d < 7);
  const hs = lista(D.horarios, F.fechas.horarios).map(h => txt(h, '', 14)).filter(Boolean).slice(0, 8);
  return {
    productos: prods, segundoPiso: num(g.segundoPiso, F.segundoPiso, 0, 9999),
    detalles: Object.fromEntries(Object.entries(F.detalles).map(([k, f]) => { const d = o(o(g.detalles)[k]); return [k, { activo: si(d.activo, f.activo), precio: num(d.precio, f.precio, 0, 9999) }]; })),
    listones: listones(g.listones),
    entrega: { domicilio: dom || !rec, recoger: rec, base: num(E.base, 50, 0, 9999), incluyeKm: num(E.incluyeKm, 3, 0, 200), porKm: num(E.porKm, 12, 0, 999), maxKm: num(E.maxKm, 25, 1, 300) },
    fechas: { anticipacion: ent(D.anticipacion, 1, 0, 60), cerrados: cer.length > 6 ? [] : [...new Set(cer)], bloqueados: [...new Set(lista(D.bloqueados, []).filter(d => ISO.test(d)))].sort(), horarios: hs, abre, cierra: Math.max(abre + 1, num(D.cierra, 20, 1, 24)) },
    negocio: { whatsapp: String(N.whatsapp || '').replace(/\D/g, '').slice(-10), lat: num(N.lat, F.negocio.lat, -90, 90), lng: num(N.lng, F.negocio.lng, -180, 180), anticipo: ent(N.anticipo, 50, 0, 100) },
  };
}

// ---------- Cuentas ----------
/** Precio de un pastel para n personas, en proporción a la receta y redondeado a $10 */
export const precioPersonas = (e, n) => e.fijo || n === e.base ? e.precio : Math.ceil(e.precio / e.base * n / 10) * 10;
export const precioPiezas = (z, n) => { const l = z.lote ? Math.floor(n / z.lote) : 0; return l * (z.precioLote || 0) + (n - l * (z.lote || 0)) * z.precio; };
/** Distancia por calle aproximada: línea recta con 35 % más */
export function kmEntre(n, lat, lng) { const r = Math.PI / 180, a = Math.sin((lat - n.lat) * r / 2) ** 2 + Math.cos(lat * r) * Math.cos(n.lat * r) * Math.sin((lng - n.lng) * r / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(a)) * 1.35 * 10) / 10; }
/** null = hay que confirmarlo a mano */
export const envioPorKm = (e, km) => km == null || km > e.maxKm ? null : e.base + (km > e.incluyeKm ? Math.ceil((km - e.incluyeKm) * e.porKm / 5) * 5 : 0);
export const sinUbicar = (n) => n.lat === FABRICA.negocio.lat && n.lng === FABRICA.negocio.lng;

// ---------- Publicar ----------
/** Lo que verá cualquiera: sin ligas a recetas y con la ubicación redondeada (unos 100 m), porque es pública */
export function versionPublica(a, { whatsapp, anticipo } = {}) {
  const b = limpia(a), c = (x) => Math.round(x * 1000) / 1000;
  b.productos = b.productos.map(({ receta, ...p }) => p);
  b.negocio = limpia({ negocio: { ...b.negocio, whatsapp: whatsapp ?? b.negocio.whatsapp, anticipo: anticipo ?? b.negocio.anticipo } }).negocio;
  if (!sinUbicar(b.negocio)) { b.negocio.lat = c(b.negocio.lat); b.negocio.lng = c(b.negocio.lng); }
  return b;
}
export function huella(o) { let h = 5381; for (const c of JSON.stringify(o)) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); }

// ---------- Revisar lo que pidió un cliente ----------
const DETALLE = { letrero: 'letrero', velas: 'velas', flores: 'flores', perlas: 'chispas' };
/** Vuelve a calcular un renglón con TUS precios. precio null = hay que cotizarlo a mano */
export function revisaItem(A, it) {
  const partes = String(it.presentacion || '').replace(/“[^”]*”/g, '“”').split(', '), P = A.productos.find(p => p.id === it.recetaId);
  if (!P || !['completo', 'pieza'].includes(it.presentacionId)) return { producto: P || null, precio: null, parte: 0 };
  let precio, parte, piezas = 0; const n = parseInt(partes[0].replace(/^Para /, ''), 10);
  if (it.presentacionId === 'pieza') { if (!P.pza || !(n > 0)) return { producto: P, precio: null, parte: 0 }; precio = precioPiezas(P.pza, n); piezas = n; parte = 0; }
  else {
    const e = P.entero; if (!e || (!e.fijo && !(n > 0))) return { producto: P, precio: null, parte: 0 };
    precio = precioPersonas(e, n) + (!e.fijo && partes[1] === 'dos pisos' ? A.segundoPiso : 0); parte = e.fijo ? 1 : n / e.base;
  }
  for (const [t, k] of Object.entries(DETALLE)) if (partes.slice(1).some(x => x === t || x === `${t} “”`)) precio += A.detalles[k].precio;
  return { producto: P, precio, parte, piezas };
}
/** Separa las notas que escribe la página: folio, hora, entrega y enlace del mapa */
export function leeNotas(notas) {
  const l = String(notas || '').split('\n'), q = (k) => l.find(x => x.startsWith(k))?.slice(k.length).trim() || '', hora = q('Hora:'), mapa = l.find(x => /^https:\/\/maps\.google\.com\/\?q=-?[\d.]+,-?[\d.]+$/.test(x)) || '', [lat, lng] = mapa ? mapa.split('q=')[1].split(',').map(Number) : [];
  const m = hora.match(/^(\d{1,2})(?::(\d\d))?\s*([ap])\.?\s*m/i), f = hora.match(/^(\d{1,2})\s*a\s*(\d{1,2})$/); let h24 = '';
  // "3 a 6" y "12 a 3" son de la tarde; "9 a 12" es de la mañana
  if (m) h24 = `${String(+m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0)).padStart(2, '0')}:${m[2] || '00'}`; else if (f) h24 = `${String(+f[1] < 8 ? +f[1] + 12 : +f[1]).padStart(2, '0')}:00`;
  return { folio: q('Folio '), hora, h24, ocasion: q('Ocasión:'), entrega: q('Entrega:'), recoge: l.includes('Pasa a recoger'), mapa, lat, lng, ref: q('Ref:'), notas: q('Notas:'), deLaPagina: /^Folio DV-/.test(l[0] || '') };
}
/** Envío recalculado con el punto que marcó el cliente */
export function revisaEnvio(A, n) { if (!n.mapa) return { km: null, precio: null }; const km = kmEntre(A.negocio, n.lat, n.lng); return { km, precio: envioPorKm(A.entrega, km) }; }
