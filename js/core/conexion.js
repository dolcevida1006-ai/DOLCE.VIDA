// =====================================================================
// CONEXIÓN — un solo circuito entre recetas, menú PDF, página de clientes y pedidos.
//  · La receta manda: si deja de venderse, sale del PDF y de la página; y al revés.
//  · Cada pedido que nació en la página le avisa al cliente en qué va.
// =====================================================================
import { store } from './store.js';
import * as nube from './cloud.js';
import { normalizarTexto } from './format.js';
import { pagadoPedido } from './calc.js';
import { entregaDe } from './entrega.js';
import { DOC_ACCESO, DOC_PAGINA, huella, huellaClave, leeNotas, limpia, versionPublica } from './pagina.js';

/** ¿Se le ofrece a los clientes? Es la misma respuesta para el PDF, la página y el catálogo */
export const seVende = (r) => r.activa !== false && r.enCatalogo !== false;
/** El mismo producto escrito de otra forma: "Cupcakes de chocolate" y "Cupcake de Chocolate" */
const raiz = (t) => normalizarTexto(t).replace(/navid\w*/g, 'navidad').replace(/\b(decorad|artesanal)\w*/g, ' ').replace(/[^a-z0-9ñ]+/g, ' ').trim().replace(/^(pastel|pasteles|pan|panes) (?=.)/, '').split(' ').filter(x => !['de', 'del', 'la', 'el', 'las', 'los', 'con', 'y', 'al'].includes(x)).map(x => (x.length > 3 ? x.replace(/e?s?$/, '') : x)).join('');

// ---------------------------------------------------------------------
// Página ↔ recetas
// ---------------------------------------------------------------------
function ligada(p) {
  const recetas = store.get('recetas'); if (p.receta === 'no') return null;
  const n = normalizarTexto(p.nombre);
  return recetas.find(r => String(r.id) === p.receta) || recetas.find(x => normalizarTexto(x.nombre) === n) || recetas.find(x => raiz(x.nombre) && raiz(x.nombre) === raiz(p.nombre)) || null;
}
/** Ajustes de la página, con cada producto ligado a su receta. "activo" ya considera si la receta se vende */
export function ajustesPagina() {
  const a = limpia(store.ajustes.pagina);
  for (const p of a.productos) { const r = ligada(p); if (r) { p.receta = String(r.id); p.activo = p.activo && seVende(r); } else if (p.receta !== 'no') delete p.receta; }
  return a;
}
export const paginaPublicada = () => store.ajustes.paginaPublicada || null;
export const publica = () => versionPublica(ajustesPagina(), { whatsapp: store.ajustes.telefonoNegocio || '', anticipo: store.ajustes.anticipoPct ?? 50 });
export const hayCambios = () => paginaPublicada()?.huella !== huella(publica());
export const enlacePagina = () => new URL('menu/', location.href.split(/[?#]/)[0]).toString();
// Abierta o cerrada al público. Cerrada, solo entra quien tenga el enlace de prueba
export const paginaAbierta = () => store.ajustes.paginaAcceso?.abierta === true;
const claveNueva = () => Array.from(crypto.getRandomValues(new Uint8Array(26)), x => 'abcdefghijkmnpqrstuvwxyz23456789'[x & 31]).join('');
async function ponAcceso(a) {
  await nube.escribir('catalogo', { id: DOC_ACCESO, abierta: a.abierta, huella: await huellaClave(a.llave), actualizado: Date.now() });
  store.setAjustes({ paginaAcceso: a });
}
export const abrePagina = (abierta) => ponAcceso({ llave: store.ajustes.paginaAcceso?.llave || claveNueva(), abierta });
/** Otra clave: los enlaces de prueba anteriores dejan de servir */
export const cambiaClave = () => ponAcceso({ llave: claveNueva(), abierta: paginaAbierta() });
export async function enlacePrueba() { if (!store.ajustes.paginaAcceso?.llave) await abrePagina(false); return `${enlacePagina()}#acceso=${store.ajustes.paginaAcceso.llave}`; }
/** Las fotos de los diseños ya van en el borrador: lo publicado se recuerda sin repetirlas */
export const sinFotos = (d) => ({ ...d, productos: d.productos.map(p => p.disenos ? { ...p, disenos: p.disenos.map(x => x.foto.startsWith('data:') ? { ...x, foto: '' } : x) } : p) });
function conFotos(d) {
  const b = limpia(store.ajustes.pagina).productos;
  return { ...d, productos: (d.productos || []).map(p => p.disenos ? { ...p, disenos: p.disenos.map(x => x.foto ? x : { ...x, foto: b.find(y => y.id === p.id)?.disenos?.find(y => y.id === x.id)?.foto || '' }) } : p) };
}
/** Precios que está viendo el cliente (lo publicado), con las recetas ligadas en el borrador */
export function preciosPublicados() {
  const b = ajustesPagina(), d = paginaPublicada()?.datos; if (!d) return b;
  const a = limpia(conFotos(d)); a.productos.forEach(p => { const r = b.productos.find(x => x.id === p.id)?.receta; if (r) p.receta = r; }); return a;
}

/** ¿Esta receta está en la página? */
export const enPagina = (r) => !!(store.ajustes.pagina || paginaPublicada()) && ajustesPagina().productos.some(p => p.receta === String(r.id));

/** Presentación de la receta que corresponde a cada forma de venta de la página */
const FORMAS = [['entero', 'precio', (r) => Number(r.rinde)], ['pza', 'precio', () => 1], ['pza', 'precioLote', (r, p) => p.pza?.lote]];
const presentacion = (r, p, forma) => (r.presentaciones || []).find(x => Number(x.porciones) === forma[2](r, p));

/**
 * Guarda el borrador de la página y lleva a las recetas lo que también les toca:
 * si se vende o no, y los precios que eran iguales en los dos lados.
 * Devuelve las recetas que cambiaron.
 */
export function guardaPagina(nueva) {
  const antes = ajustesPagina(), propio = limpia(store.ajustes.pagina), A = limpia(nueva), recetas = new Map();
  const toca = (r) => { if (!recetas.has(r.id)) recetas.set(r.id, structuredClone(r)); return recetas.get(r.id); };
  for (const p of A.productos) {
    const r = ligada(p); if (!r) continue;
    const era = antes.productos.find(x => x.id === p.id), suyo = propio.productos.find(x => x.id === p.id), vende = seVende(r);
    const sola = A.productos.filter(x => ligada(x) === r).length === 1;
    if (!era || era.receta !== String(r.id)) { if (!vende) p.activo = true; continue; } // se acaba de ligar: manda la receta
    if (p.activo !== vende) {
      if (p.activo) { const x = toca(r); x.enCatalogo = true; x.activa = true; } else if (sola) { toca(r).activa = false; p.activo = true; }
    } else if (!vende) p.activo = sola || (suyo?.activo ?? true); // apagado por la receta: su propio interruptor no cambia
    for (const f of FORMAS) {
      const a = era[f[0]]?.[f[1]], b = p[f[0]]?.[f[1]], pr = presentacion(r, p, f);
      if (a != null && b != null && a !== b && pr && Math.abs(Number(pr.precio) - a) < 0.01) presentacion(toca(r), p, f).precio = b;
    }
  }
  store.setAjustes({ pagina: A });
  const lista = [...recetas.values()];
  if (lista.length) store.upsertMuchos('recetas', lista);
  programa();
  return lista;
}

/** Productos que se apagaron en la página antes de que todo estuviera unido: también salen del PDF */
const UNIDA = 2; // sube cuando cambia la forma de ligar
function unir() {
  if (store.ajustes.paginaUnida === UNIDA || !store.get('recetas').length) return;
  if (store.ajustes.pagina) {
    const a = limpia(store.ajustes.pagina), l = [];
    for (const p of a.productos) { const r = ligada(p); if (r && !p.activo && a.productos.filter(x => ligada(x) === r).length === 1) { p.activo = true; if (seVende(r)) l.push({ ...structuredClone(r), enCatalogo: false }); } }
    store.setAjustes({ pagina: a, paginaUnida: UNIDA });
    if (l.length) store.upsertMuchos('recetas', l);
  } else store.setAjustes({ paginaUnida: UNIDA });
}

// ---------------------------------------------------------------------
// Lo publicado se pone al día solo cuando algo deja de venderse o regresa
// ---------------------------------------------------------------------
let avisa = () => {};
async function publicaVisibles({ soloQuita = false } = {}) {
  const pub = paginaPublicada(); if (!store.nubeActiva || !pub?.datos) return;
  const hoy = ajustesPagina(), datos = structuredClone(pub.datos); let cambio = false;
  for (const p of datos.productos || []) { const x = hoy.productos.find(y => y.id === p.id), v = x ? x.activo : false; if (p.activo !== v && !(soloQuita && v)) { p.activo = v; cambio = true; } }
  if (!cambio) return;
  if (!datos.productos.some(p => p.activo)) { avisa('Tu página necesita al menos un producto. Se quedó como estaba.', { tipo: 'error' }); return; }
  const limpio = versionPublica(conFotos(datos));
  store.setAjustes({ paginaPublicada: { huella: huella(limpio), fecha: Date.now(), datos: sinFotos(limpio) } });
  await nube.escribir('catalogo', { id: DOC_PAGINA, datos: JSON.stringify(limpio), actualizado: Date.now() });
}
async function catalogoSencillo(ids) {
  if (!store.nubeActiva || !store.ajustes.catalogoPublicado) return;
  const { productosCatalogo } = await import('../views/catalogo.js'), l = productosCatalogo();
  for (const id of ids) { const p = l.find(x => x.id === String(id)); await (p ? nube.escribir('catalogo', p) : nube.borrar('catalogo', String(id))); }
}

let visto = new Map(), tVis = 0, porVer = new Set();
const foto = () => { visto = new Map(store.get('recetas').map(r => [String(r.id), { v: seVende(r), p: (r.presentaciones || []).map(x => [Number(x.porciones), Number(x.precio)]) }])); };
/** Si el precio de la página era el mismo que el de la receta, siguen iguales */
function preciosDeReceta() {
  if (!store.ajustes.pagina && !paginaPublicada()) return 0;
  const a = limpia(store.ajustes.pagina); let n = 0;
  for (const p of a.productos) {
    const r = ligada(p), v = r && visto.get(String(r.id)); if (!v) continue;
    for (const f of FORMAS) {
      const cual = f[2](r, p), antes = v.p.find(x => x[0] === cual)?.[1], hoy = Number(presentacion(r, p, f)?.precio), de = p[f[0]]?.[f[1]];
      if (antes > 0 && hoy > 0 && antes !== hoy && de != null && Math.abs(de - antes) < 0.01) { p[f[0]][f[1]] = hoy; n++; }
    }
  }
  if (n) store.setAjustes({ pagina: a });
  return n;
}
function alCambiarRecetas() {
  const hoy = new Map(store.get('recetas').map(r => [String(r.id), seVende(r)]));
  for (const id of new Set([...visto.keys(), ...hoy.keys()])) if ((visto.get(id)?.v || false) !== (hoy.get(id) || false)) porVer.add(id);
  // una receta que se eliminó también deja de ofrecerse en la página
  const a = store.ajustes.pagina && limpia(store.ajustes.pagina), idas = [...visto.keys()].filter(id => !hoy.has(id)); let quite = false;
  if (a && idas.length) { for (const p of a.productos) if (idas.includes(p.receta) && !ligada(p) && p.activo) { p.activo = false; quite = true; } if (quite) store.setAjustes({ pagina: a }); }
  if (preciosDeReceta() && paginaPublicada()) avisa('El precio también cambió en Mi página. Publícalo para que lo vean.');
  foto();
  if (porVer.size || quite) programa();
}
/** Si algo se dejó de vender o regresó, la página publicada se actualiza sola */
export function programa() {
  clearTimeout(tVis); tVis = setTimeout(() => { const ids = [...porVer]; porVer = new Set(); Promise.all([publicaVisibles(), catalogoSencillo(ids)]).catch(e => { console.error(e); avisa('No se pudo actualizar tu página. Revisa tu conexión.', { tipo: 'error' }); }); }, 350);
}

// ---------------------------------------------------------------------
// Lo que ve el cliente de su solicitud (sin nombre, teléfono ni dirección)
// ---------------------------------------------------------------------
export const DOC_ESTADO = 'seguimiento';
export function paraCliente(p) {
  const pct = store.ajustes.anticipoPct ?? 50, e = entregaDe(p);
  return {
    folio: e.folio, estado: p.estado, fecha: p.fecha, hora: e.horario || p.hora || '', total: Number(p.total) || 0, pagado: pagadoPedido(p),
    anticipo: p.estado === 'Cotización' && pct > 0 ? Math.min(p.total, Math.ceil(p.total * pct / 100 / 10) * 10) : 0,
    items: (p.items || []).map(it => ({ nombre: it.nombre, presentacion: String(it.presentacion || '').slice(0, 300), cantidad: it.cantidad, precio: Number(it.precio) || 0 })),
  };
}
const mandado = new Map(), dePedido = new Map();
const avanza = (id, datos) => { const j = JSON.stringify(datos); if (mandado.get(id) === j) return; mandado.set(id, j); nube.escribir(DOC_ESTADO, { id, datos: j, actualizado: Date.now() }).catch(() => mandado.delete(id)); };
export const avisaDescartada = (s) => avanza(s.id, { folio: leeNotas(s.notas).folio, estado: 'Cancelado', fecha: s.fecha, hora: '', total: 0, pagado: 0, anticipo: 0, items: [] });
export const olvidaAviso = (id) => { mandado.delete(id); return nube.borrar(DOC_ESTADO, id); };
function alCambiarPedido(m) {
  const lista = store.get('pedidos');
  if (m.tipo === 'remove') { const s = dePedido.get(String(m.id)); if (s && store.nubeActiva) avanza(s.solicitudId, { ...s.datos, estado: 'Cancelado' }); return; }
  for (const p of m.id ? lista.filter(x => String(x.id) === String(m.id)) : lista) {
    if (!p.solicitudId) continue; const datos = paraCliente(p);
    dePedido.set(String(p.id), { solicitudId: p.solicitudId, datos }); if (store.nubeActiva) avanza(p.solicitudId, datos);
  }
}
const recuerdaPedidos = () => { for (const p of store.get('pedidos')) if (p.solicitudId) { const datos = paraCliente(p); dePedido.set(String(p.id), { solicitudId: p.solicitudId, datos }); mandado.set(p.solicitudId, JSON.stringify(datos)); } };

// ---------------------------------------------------------------------
// Clientes: el teléfono dice quién es; sus lugares de entrega se van guardando
// ---------------------------------------------------------------------
export const diez = (t) => String(t || '').replace(/\D/g, '').slice(-10);
export const clientePorTelefono = (t) => { const d = diez(t); return d.length === 10 ? store.get('clientes').find(c => diez(c.telefono) === d) || null : null; };
const cerca = (a, b) => a.lat && b.lat ? Math.hypot(a.lat - b.lat, a.lng - b.lng) < 0.0008 : normalizarTexto(a.dir) === normalizarTexto(b.dir);
/** Guarda un lugar de entrega en el cliente (o cuenta otra visita al mismo) */
export function guardaLugar(clienteId, l) {
  const c = store.byId('clientes', clienteId); if (!c || !l?.dir) return;
  const d = structuredClone(c.direcciones || []), ya = d.find(x => cerca(x, l));
  if (ya) Object.assign(ya, { dir: l.dir, ref: l.ref || ya.ref || '', n: (ya.n || 1) + 1, ultima: Date.now() }, l.lat ? { lat: l.lat, lng: l.lng } : {}); else d.push({ dir: l.dir, ref: l.ref || '', ...(l.lat ? { lat: l.lat, lng: l.lng } : {}), n: 1, ultima: Date.now() });
  store.upsert('clientes', { ...c, direcciones: d.sort((a, b) => b.n - a.n || b.ultima - a.ultima).slice(0, 8) });
}

let puesta = false, repasada = false;
export function iniciarConexion(aviso) {
  avisa = aviso; if (puesta) return; puesta = true; foto(); recuerdaPedidos();
  const llego = new Set();
  store.on((m) => {
    if (m.tipo === 'reset') { foto(); recuerdaPedidos(); return; }
    if (m.tipo === 'remoto') { // lo que hizo otro teléfono ya lo publicó ese teléfono
      if (m.col === 'recetas') { if (!porVer.size) foto(); llego.add('r'); } if (m.col === 'ajustes') llego.add('a'); if (m.col === 'pedidos') recuerdaPedidos();
      if (llego.size === 2 && store.ajustes.paginaUnida !== UNIDA) setTimeout(unir, 0);
      if (llego.size === 2 && !repasada) { repasada = true; setTimeout(() => { if (navigator.onLine && store.get('recetas').length) publicaVisibles({ soloQuita: true }).catch(console.error); }, 5000); } // algo pausado que la página aún ofrezca
      return;
    }
    if (m.col === 'recetas') alCambiarRecetas(); else if (m.col === 'pedidos') alCambiarPedido(m);
  });
  if (!nube.nubeConfigurada()) unir();
}
