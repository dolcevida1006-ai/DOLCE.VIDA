// Cuentas de la cotización: presentaciones, envío, resumen y lo que se manda a la app.
import { PRODUCTOS, DECORACIONES, LISTONES, SEGUNDO_PISO, dinero, precioPersonas, precioPiezas, medidas, opciones } from './productos.js';
import { NEGOCIO, ENVIO, ANTICIPO } from './config.js';
import { kmEntre, envioPorKm, precioMezcla, textoMezcla } from './datos.js';
import { clamp } from './base.js';

const plural = (p, n) => n === 1 ? p : p.endsWith('ción') ? p.replace('ción', 'ciones') : `${p}s`;
/** Reparte n lo más parejo posible */
export const reparte = (ids, n) => Object.fromEntries(ids.map((id, i) => [id, Math.floor(n / ids.length) + (i < n % ids.length ? 1 : 0)]).filter(x => x[1]));
/** Revisa el surtido: quita lo que ya no hay y cuenta las piezas. Si no trae, propone uno */
export function conMezcla(a) {
  const o = a.modo === 'pieza' && !a.medida ? opciones(a.id).map(x => x.id) : []; if (!o.length) { delete a.mezcla; return a; }
  a.mezcla = a.mezcla ? Object.fromEntries(o.filter(id => a.mezcla[id] > 0).map(id => [id, Math.min(200, Math.round(a.mezcla[id]))])) : PRODUCTOS[a.id].disenos ? reparte(o, a.n) : { [a.id]: a.n };
  a.n = Object.values(a.mezcla).reduce((s, n) => s + n, 0); return a;
}
const partesDe = (a) => opciones(a.id).filter(o => a.mezcla[o.id]).map(o => ({ ...o, n: a.mezcla[o.id] }));
/** Varios sabores en la misma caja: cada sabor usa su propia receta */
const variosSabores = (a) => a.mezcla && !PRODUCTOS[a.id].disenos && Object.keys(a.mezcla).length > 1;
/** Lo que se eligió, listo para dibujar y cobrar */
export function presDe(a) {
  const P = PRODUCTOS[a.id], e = P.entero;
  if (a.mezcla) {
    const l = partesDe(a), cuantas = `${a.n} ${plural(P.pza.nombre, a.n)}`;
    return { id: 'pieza', nombre: P.disenos || l.length > 1 ? `${cuantas} (${textoMezcla(l.map(x => [x.nombre, x.n]))})` : cuantas, precio: P.disenos ? precioMezcla(P, a.mezcla) : l.reduce((s, x) => s + precioPiezas(x.producto.pza, x.n), 0), forma: 'mezcla', n: Math.min(a.n, 18), op: {}, modelos: l.map(x => [x.diseno ? `${P.modelo}:${x.id}` : x.producto.modelo, x.n]) };
  }
  if (a.modo === 'pieza') return { id: 'pieza', nombre: `${a.n} ${plural(P.pza.nombre, a.n)}`, precio: precioPiezas(P.pza, a.n), forma: 'pieza', n: Math.min(a.n, 18), op: {} };
  if (e.fijo) return { id: 'completo', nombre: e.fijo, precio: e.precio, forma: 'entero', n: 1, op: {}, tope: P.tope };
  const dos = a.pisos === 2 && e.pisos && a.n >= 25;
  return { id: a.medida ? 'medida' : 'completo', nombre: `Para ${a.n} personas${dos ? ', dos pisos' : ''}`, precio: a.medida ? 0 : precioPersonas(e, a.n) + (dos ? SEGUNDO_PISO : 0), forma: 'entero', n: 1, op: { corte: 0, ...(dos ? { pisos: 2 } : {}) }, tam: e.plancha ? clamp(0.55 + 0.45 * Math.sqrt(a.n / 100), 0.72, 1.12) : clamp(0.62 + 0.36 * Math.sqrt(a.n / 30), 0.8, 1.18), tope: dos ? P.tope2 : P.tope, mide: medidas(e, a.n, dos ? 2 : 1) };
}
export function nombreDe(a) {
  if (a.medida) return 'Pastel a la medida'; if (!a.mezcla || PRODUCTOS[a.id].disenos) return PRODUCTOS[a.id].nombre; const l = partesDe(a), z = PRODUCTOS[a.id].pza.nombre;
  return l.length === 1 ? l[0].producto.nombre : `${plural(z, 2).replace(/^./, c => c.toUpperCase())} ${z.endsWith('a') ? 'surtidas' : 'surtidos'}`;
}
export const totalDe = (a) => (presDe(a).precio + DECORACIONES.reduce((s, d) => s + (a.decos.has(d.id) ? d.precio : 0), 0)) * a.cant;
export const detalles = (a) => [...a.decos].map(i => i === 'letrero' ? `letrero “${a.texto}”` : DECORACIONES.find(x => x.id === i).nombre.toLowerCase()).concat(a.medida ? [a.medida.sabor, a.medida.idea, a.medida.presupuesto && `presupuesto ${a.medida.presupuesto}`] : [`listón ${(LISTONES.find(l => l.id === a.liston) || LISTONES[0]).nombre.toLowerCase()}`], a.nombre && `para ${a.nombre}`, a.tarjeta && `tarjeta: “${a.tarjeta}”`).filter(Boolean);

export const kmDesde = (lat, lng) => kmEntre(NEGOCIO, lat, lng);
export const costoEnvio = (km) => envioPorKm(ENVIO, km);
export function cuenta(st) {
  const productos = st.pedidos.reduce((s, a) => s + totalDe(a), 0), envio = st.modo === 'domicilio' ? costoEnvio(st.lugar.km) : 0;
  const total = productos + (envio || 0), abierto = st.pedidos.some(a => a.medida) || envio === null;
  return { productos, envio, total, abierto, anticipo: Math.ceil(total * ANTICIPO / 100 / 10) * 10 };
}
const enlaceMapa = (l) => l.lat ? `https://maps.google.com/?q=${l.lat.toFixed(5)},${l.lng.toFixed(5)}` : '';
/** Misma forma y límites que aceptan las reglas de Firestore (negocios/…/solicitudes) */
export function solicitud(st) {
  const c = cuenta(st), d = st.datos, dom = st.modo === 'domicilio', l = st.lugar;
  const corta = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
  // el enlace del mapa va completo: lo demás se recorta para caber en 500
  const notas = [`Folio ${st.folio}`, `Hora: ${st.hora || 'por acordar'}`, d.ocasion && `Ocasión: ${d.ocasion}`, dom ? `Entrega: ${corta(l.dir, 130)}` : 'Pasa a recoger', dom && enlaceMapa(l), dom && l.ref && `Ref: ${corta(l.ref, 80)}`, d.notas && `Notas: ${corta(d.notas, 110)}`].filter(Boolean).join('\n').slice(0, 500);
  const items = st.pedidos.flatMap(a => variosSabores(a) ? partesDe(a).map((x, i) => ({ recetaId: x.id, presentacionId: 'pieza', nombre: x.producto.nombre, presentacion: [`${x.n} ${plural(x.producto.pza.nombre, x.n)}`, `caja surtida de ${a.n}`, ...(i ? [] : detalles(a))].join(', '), cantidad: 1, precio: precioPiezas(x.producto.pza, x.n) })) : [{ recetaId: a.medida ? '' : a.mezcla && !PRODUCTOS[a.id].disenos ? partesDe(a)[0].id : a.id, presentacionId: presDe(a).id, nombre: nombreDe(a), presentacion: [presDe(a).nombre, ...detalles(a)].join(', '), cantidad: a.cant, precio: totalDe(a) / a.cant }]);
  if (dom) items.push({ recetaId: '', presentacionId: 'envio', nombre: 'Envío a domicilio', presentacion: c.envio === null ? 'Por confirmar' : `${l.km} km aprox.`, cantidad: 1, precio: c.envio || 0 });
  return { id: st.clave || st.folio, nombre: corta(d.nombre, 80), telefono: corta(d.telefono, 20), fecha: st.fecha, notas, items: items.slice(0, 30), creado: Date.now() };
}
export const folio = () => { const d = new Date(); return `DV-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join('')}`; };

/** Hoja de cotización como imagen, para que el cliente la guarde */
export async function imagenCotizacion(st, fechaTxt) {
  const s = st.solicitud, c = cuenta(st), W = 1080, c0 = document.createElement('canvas').getContext('2d'), renglones = [];
  const parte = (x, t, w) => { const out = []; let l = ''; for (const p of String(t).split(/\s+/)) { if (x.measureText(`${l} ${p}`).width > w && l) { out.push(l); l = p; } else l = l ? `${l} ${p}` : p; } if (l) out.push(l); return out; };
  c0.font = '400 28px Figtree, Arial'; for (const it of s.items) renglones.push({ it, sub: parte(c0, it.presentacion, 660) });
  const dir = parte(c0, st.modo === 'domicilio' ? st.lugar.dir || 'Por confirmar' : 'Pasa a recoger', 780).slice(0, 3);
  const H = 760 + dir.length * 40 + renglones.reduce((a, r) => a + 74 + r.sub.length * 38, 0), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  x.fillStyle = '#FBF7F0'; x.fillRect(0, 0, W, H); x.fillStyle = '#4B1626'; x.fillRect(0, 0, W, 210); x.strokeStyle = '#C39A5F'; x.lineWidth = 2; x.strokeRect(24, 24, W - 48, 162);
  x.fillStyle = '#E2C48E'; x.textBaseline = 'middle'; x.font = '600 84px "Cormorant Garamond", serif'; x.fillText('Dolce.vida', 70, 106); x.textAlign = 'right'; x.font = '500 28px Figtree, Arial'; x.fillText('Solicitud de cotización', W - 70, 86); x.fillText(st.folio, W - 70, 128);
  let y = 270; const fila = (k, v) => { x.textAlign = 'left'; x.fillStyle = '#7C6660'; x.font = '400 28px Figtree, Arial'; x.fillText(k, 70, y); x.fillStyle = '#2C1B1E'; x.font = '500 28px Figtree, Arial'; [].concat(v).forEach((t, i) => { x.fillText(t, 230, y + i * 40); }); y += 48 + ([].concat(v).length - 1) * 40; };
  fila('Cliente', s.nombre); fila('Fecha', `${fechaTxt}, ${st.hora || 'hora por acordar'}`); fila('Entrega', dir); y += 14; x.strokeStyle = '#DCCDB8'; x.beginPath(); x.moveTo(70, y); x.lineTo(W - 70, y); x.stroke(); y += 50;
  const pesos = (it) => (it.presentacionId === 'medida' || (it.presentacionId === 'envio' && c.envio === null)) ? 'Por cotizar' : dinero(it.precio * it.cantidad);
  for (const { it, sub } of renglones) { x.textAlign = 'left'; x.fillStyle = '#2C1B1E'; x.font = '600 40px "Cormorant Garamond", serif'; x.fillText(`${it.cantidad > 1 ? `${it.cantidad} × ` : ''}${it.nombre}`, 70, y); x.textAlign = 'right'; x.font = '600 30px Figtree, Arial'; x.fillText(pesos(it), W - 70, y); x.textAlign = 'left'; x.fillStyle = '#7C6660'; x.font = '400 28px Figtree, Arial'; sub.forEach((t, i) => x.fillText(t, 70, y + 42 + i * 38)); y += 74 + sub.length * 38; }
  x.strokeStyle = '#C39A5F'; x.beginPath(); x.moveTo(70, y - 14); x.lineTo(W - 70, y - 14); x.stroke(); y += 40; x.fillStyle = '#4B1626'; x.font = '600 48px "Cormorant Garamond", serif'; x.fillText('Total estimado', 70, y); x.textAlign = 'right'; x.fillText(dinero(c.total) + (c.abierto ? ' +' : ''), W - 70, y);
  x.textAlign = 'left'; x.fillStyle = '#7C6660'; x.font = '400 26px Figtree, Arial'; x.fillText('El precio final, el envío y la fecha se confirman contigo antes de cualquier pago.', 70, y + 70);
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}
