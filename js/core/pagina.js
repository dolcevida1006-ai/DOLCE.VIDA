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
export const CATEGORIAS = [{ id: 'temporada', nombre: 'Temporada' }, { id: 'pasteles', nombre: 'Pasteles' }, { id: 'postres', nombre: 'Postres' }, { id: 'cupcakes', nombre: 'Cupcakes' }, { id: 'pan', nombre: 'Pan' }];
/** Lo que depende del dibujo, no del precio */
export const MODELOS = {
  'pastel-red-velvet': { tope: { y: 1.09, r: 0.62 }, tope2: { y: 1.83, r: 0.4 } }, 'pastel-limon': { tope: { y: 1.08, r: 0.5 }, tope2: { y: 1.8, r: 0.36 }, piezas: true },
  cheesecake: { tope: { y: 0.8, r: 0.6 }, piezas: true }, 'pastel-plancha': { tope: { y: 0.78, r: 0.62 }, escala: 0.84, plancha: true, piezas: true },
  'choco-flan': { tope: { y: 0.94, r: 0.62 }, piezas: true }, carlota: { tope: { y: 0.93, r: 0.5 }, piezas: true }, 'pay-oreo': { escala: 0.88 }, brownies: { escala: 0.86 },
  'cupcake-red-velvet': { escala: 0.9 }, 'cupcake-chocolate': { escala: 0.9 }, 'cupcake-platano': { escala: 0.9 }, galleta: { escala: 1.32, disenos: true }, 'panque-platano': { tope: { y: 1.02, r: 0.4 }, escala: 0.92 }, 'panque-zanahoria': { tope: { y: 1.02, r: 0.4 }, escala: 0.92 }, hojaldras: {}, polvoron: { escala: 0.95, sinDecorar: true },
};
/** Diseños de galleta que ya vienen con la página: foto en menu/img/galletas y su contorno (64 puntos, x,y de 0 a 255) */
export const DISENOS = [
  { id: 'santa', nombre: 'Santa', foto: 'santa', borde: '80058c059807a409b00cbb10c714d317de1ce723ee2cf337f343f14feb5ae966eb73ed7ff28af596f5a2f3aef0b9eac4e3cedbd7d1dec7e5bce9b0eea5f39af78efa82fa76f96af65ff153ee48ea3de433dd29d620ce18c510bb0cb10aa50b990f8d1382157516691a5e1f532247273c2d3134273d1f471851125c0d68097406' },
  { id: 'oso', nombre: 'Oso polar', foto: 'oso', borde: '770e830d900e9d0fa912b613c311d011dc14e719f022f62df939f845f652f65ff96cfa78f985f892f89ff8abf6b8f2c4eed0e8dbe0e5d6eccaf0bef1b1f2a5f098ec8de781e174df67dd5bdb4ed942d636d32acd21c41bba16ae12a210950e890c7c0b6f0b6209550549053d07310d25151c1f152b123711441451155d126a0f' },
  { id: 'pinguino', nombre: 'Pingüino', foto: 'pinguino', borde: '6a05750681088c0e9615a11bad1fb823c229cc30d538dd41e34ce757ea63ec6fec7bed87ef94f2a0f4acf5b8f5c4f4d0f1dcece6e4efdaf6cff9c3fab7f8acf5a0f194ed87ee7bee6fee63ed57ec4bea3fe833e429de21d51bcb17bf15b312a70f9b0c900a840a770b6b0e601254184a2041293832303c2945214c17540e5e07' },
  { id: 'reno', nombre: 'Reno', foto: 'reno', borde: 'a905b506c10aca12d01cd627db32df3de049df55de62e06ee27ae487e593e69fe7ace7b8e6c4e4d0dfdbd9e5d0edc6f4baf8aefaa2fa96f88af57ff074eb67e85be64fe344df3ad931d02bc627bb24af21a31f961e8a1e7e1d721d651a59184d19411c35212a251e2a13330b3e074a07550b5f11681a741e811e8b17940e9e08' },
  { id: 'jengibre', nombre: 'Jengibre', foto: 'jengibre', borde: '7a05850591069c08a60caf13b71bbe24c32ec539cb44d44bdc53e25de668e673e47edf87d790d099cfa5d2b0d4bbd3c7d0d1cbdcc5e5bcecb3f2a8f69df892f986f97bfa6ffa64f959f84ef543f03aea33e22ed72ccd2bc12db62eaa2e9e26951f8d1a8319781a6d1e6224592c503448393d3d334329491f51175a11640b6f07' },
];
const p = (id, cat, nombre, desc, precios) => ({ id, modelo: id, cat, nombre, desc, activo: true, ...precios });
export const FABRICA = {
  // Nombres y precios de las recetas. EJEMPLO: Red Velvet para 15 personas (la receta no lo dice)
  productos: [
    // EJEMPLO: precio, paquete y mínimo de las galletas y del cupcake de plátano. Salen del 15 de noviembre al 6 de enero, cada año
    { ...p('galletas-navidad', 'temporada', 'Galletas navideñas', 'Decoradas a mano, una por una. Elige cuántas quieres de cada diseño.', { pza: { nombre: 'galleta', precio: 35, lote: 12, precioLote: 390, min: 6 } }), modelo: 'galleta', temporada: { desde: '11-15', hasta: '01-06' }, disenos: DISENOS.map(d => ({ ...d, activo: true })) },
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
    p('cupcake-platano', 'cupcakes', 'Cupcake de Plátano', 'Pan de plátano maduro con crema de vainilla.', { pza: { nombre: 'cupcake', precio: 20 } }),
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
const ISO = /^\d{4}-\d\d-\d\d$/, MMDD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const MAX_DISENOS = 12;
/** Estos signos separan el desglose del pedido, así que no van en el nombre de un diseño */
export const nombreDiseno = (t) => String(t || '').replace(/[+(),:“”"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20).trim();
const FOTO = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]{100,60000}$/;
function disenos(v) {
  const ids = new Set(), nombres = new Set();
  return lista(v, []).filter(d => d && typeof d === 'object' && typeof d.id === 'string' && d.id && !ids.has(d.id) && ids.add(d.id)).map(d => {
    const base = DISENOS.find(x => x.id === d.foto), nombre = nombreDiseno(d.nombre) || base?.nombre || 'Diseño', borde = base ? base.borde : d.borde;
    if (!base && !FOTO.test(d.foto) || !/^[0-9a-f]{256}$/.test(borde)) return null;
    let n = nombre, k = 2; while (nombres.has(n.toLowerCase())) n = `${nombre.slice(0, 17)} ${k++}`; nombres.add(n.toLowerCase());
    const precio = d.precio === '' || d.precio == null ? null : num(d.precio, null, 0, 9999);
    return { id: d.id.slice(0, 40), nombre: n, foto: d.foto, borde, ...(precio == null ? {} : { precio }), activo: si(d.activo, true) };
  }).filter(Boolean).slice(0, MAX_DISENOS);
}
/** Se repite cada año. "11-15" a "01-06" cruza el año nuevo */
export function enTemporada(p, d = new Date()) {
  const t = p.temporada; if (!t) return true; const h = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return t.desde <= t.hasta ? h >= t.desde && h <= t.hasta : h >= t.desde || h <= t.hasta;
}
/** Estilo que recorta la foto de un diseño con su propio contorno */
export const recorteCss = (d, base = '') => `background-image:url(${d.foto.startsWith('data:') ? d.foto : `${base}img/galletas/${d.foto}.webp`});clip-path:polygon(${d.borde.match(/..../g).map(x => `${(parseInt(x.slice(0, 2), 16) / 2.55).toFixed(1)}% ${(parseInt(x.slice(2), 16) / 2.55).toFixed(1)}%`).join(',')})`;
function producto(a, f) {
  const m = MODELOS[a.modelo]; if (!m || typeof a.id !== 'string') return null; const e = a.entero, z = a.pza, fe = f?.entero, fz = f?.pza; let entero, pza;
  if (e && typeof e === 'object') { if (e.fijo) entero = { fijo: txt(e.fijo, 'Completo', 30), precio: num(e.precio, fe?.precio ?? 100, 0, 99999) }; else { const min = ent(e.min, fe?.min ?? 8, 1, 300); entero = { base: ent(e.base, fe?.base ?? 12, 1, 500), precio: num(e.precio, fe?.precio ?? 300, 0, 99999), min, max: Math.max(min, ent(e.max, fe?.max ?? 40, 1, 500)), pisos: !!(e.pisos && m.tope2), plancha: !!m.plancha }; } }
  if (z && typeof z === 'object' && (m.piezas || !m.tope)) { const min = ent(z.min, 0, 0, 200), lote = ent(z.lote, 0, 0, 500), precio = num(z.precio, fz?.precio ?? 20, 0, 9999); pza = { nombre: txt(z.nombre, 'pieza', 16).toLowerCase(), precio, ...(lote > 1 ? { lote, precioLote: num(z.precioLote, lote * precio, 0, 99999) } : {}), ...(min > 1 ? { min } : {}) }; }
  if (!entero && !pza) return f || null;
  return { id: a.id.slice(0, 40), modelo: a.modelo, cat: CATEGORIAS.some(c => c.id === a.cat) ? a.cat : 'postres', nombre: txt(a.nombre, f?.nombre || 'Producto', 32), desc: typeof a.desc === 'string' ? a.desc.trim().slice(0, 110) : f?.desc || '', activo: si(a.activo, true), ...(typeof a.receta === 'string' && a.receta ? { receta: a.receta.slice(0, 60) } : {}), ...(entero ? { entero } : {}), ...(pza ? { pza } : {}),
    ...(m.disenos ? { disenos: disenos(a.disenos) } : {}), ...(a.surtido === false ? { surtido: false } : {}), ...(MMDD.test(a.temporada?.desde) && MMDD.test(a.temporada?.hasta) ? { temporada: { desde: a.temporada.desde, hasta: a.temporada.hasta } } : {}) };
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
// Surtidos. mezcla = { clave: cuántas }; la clave es un diseño del producto o, entre sabores, otro producto
/** ¿Con qué se puede armar? Vacío si se vende solo */
export function opcionesDe(P, productos) {
  if (P.disenos) return P.disenos.filter(d => d.activo).map(d => ({ id: d.id, nombre: d.nombre, precio: d.precio ?? P.pza.precio, diseno: d }));
  const va = (x) => x.activo && x.pza && !x.entero && !x.disenos && x.surtido !== false && x.cat === P.cat && x.pza.nombre === P.pza?.nombre; if (!va(P)) return [];
  const l = productos.filter(va); return l.length > 1 ? l.map(x => ({ id: x.id, nombre: corto(x), precio: x.pza.precio, producto: x })) : [];
}
/** "Cupcake de Chocolate" → "Chocolate" */
const corto = (x) => { const t = x.nombre.split(' '), z = x.pza.nombre.toLowerCase(); if (t.length < 2 || !t[0].toLowerCase().startsWith(z)) return nombreDiseno(x.nombre); const r = t.slice(/^de$/i.test(t[1]) && t[2] ? 2 : 1).join(' '); return nombreDiseno(r); };
/** Los diseños con precio propio se cobran aparte; los demás entran juntos al paquete */
export function precioMezcla(P, mezcla) {
  let juntas = 0, s = 0; for (const d of P.disenos) { const n = mezcla[d.id] || 0; if (d.precio != null) s += n * d.precio; else juntas += n; }
  return s + precioPiezas(P.pza, juntas);
}
export const textoMezcla = (partes) => partes.map(([nombre, n]) => `${n} ${nombre}`).join(' + ');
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
  if (it.presentacionId === 'pieza') { if (!P.pza || !(n > 0)) return { producto: P, precio: null, parte: 0 }; piezas = n; parte = 0;
    if (P.disenos) { // "12 galletas (6 Santa + 6 Reno)"
      const m = {}, dice = /\(([^)]*)\)/.exec(partes[0])?.[1] || ''; for (const x of dice.split(' + ')) { const [, c, q] = /^(\d+) (.+)$/.exec(x) || [], d = P.disenos.find(y => y.nombre === q); if (d) m[d.id] = (m[d.id] || 0) + Number(c); }
      if (Object.values(m).reduce((a, b) => a + b, 0) !== n) return { producto: P, precio: null, parte: 0 }; precio = precioMezcla(P, m);
    } else precio = precioPiezas(P.pza, n); }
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
