// =====================================================================
// ENTREGA — cómo y dónde se entrega un pedido. La misma forma para los de la página y los tuyos.
//   pedido.entrega = { modo: 'domicilio' | 'recoger' | '', dir, ref, lat, lng, km, horario }
// Los pedidos de antes lo traían escrito en las notas: aquí se leen igual, sin tocarlos.
// Todo es puro: sin pantalla ni nube.
// =====================================================================
import { hora12 } from './format.js';

const MAPA = /^https:\/\/maps\.google\.com\/\?q=(-?[\d.]+),(-?[\d.]+)$/;
export const esEnvio = (it) => !!it.cargo && /^env[ií]o\b/i.test(String(it.nombre || '').trim());
const vacia = () => ({ modo: '', dir: '', ref: '', lat: null, lng: null, km: null, horario: '' });

/** Entrega, notas y folio de cualquier pedido, nuevo o de antes */
export function entregaDe(p) {
  const conEnvio = (p.items || []).some(esEnvio);
  if (p.entrega) return { ...vacia(), ...p.entrega, notas: p.notas || '', folio: p.folio || '' };
  const e = vacia(), quedan = []; let folio = p.folio || '';
  const lineas = String(p.notas || '').split('\n'), mia = !!p.solicitudId || lineas.some(l => MAPA.test(l) || l === 'Pasa a recoger' || /^Folio DV-/.test(l));
  if (mia) for (const l of lineas) {
    const m = l.match(MAPA);
    if (m) { e.lat = Number(m[1]); e.lng = Number(m[2]); }
    else if (l === 'Pasa a recoger') e.modo = 'recoger';
    else if (l.startsWith('Entrega: ')) { e.dir = l.slice(9); e.modo = 'domicilio'; }
    else if (l.startsWith('Ref: ')) e.ref = l.slice(5);
    else if (l.startsWith('Horario: ')) e.horario = l.slice(9);
    else if (/^Folio DV-/.test(l)) folio = l.slice(6).trim();
    else quedan.push(l);
  }
  if (!e.modo && (conEnvio || e.lat)) e.modo = 'domicilio';
  const km = (p.items || []).filter(esEnvio).map(it => /^([\d.]+) km/.exec(it.presentacion || '')?.[1])[0];
  if (km) e.km = Number(km);
  return { ...e, notas: (mia ? quedan.join('\n') : p.notas || '').trim(), folio };
}

/** "9 a 12" si se quedó en un horario; si no, la hora exacta */
export const cuandoLlega = (p) => entregaDe(p).horario || hora12(p.hora);
/** Una línea para tarjetas: a dónde va */
export const aDonde = (e) => (e.modo === 'recoger' ? 'Pasa a recoger' : e.modo === 'domicilio' ? e.dir || (e.lat ? 'A domicilio, punto en el mapa' : 'A domicilio, falta la dirección') : '');
export const enlaceMapa = (e) => (e.lat ? `https://maps.google.com/?q=${Number(e.lat).toFixed(5)},${Number(e.lng).toFixed(5)}` : '');
export const comoLlegar = (e) => (e.lat || e.dir ? `https://www.google.com/maps/dir/?api=1&destination=${e.lat ? `${Number(e.lat)},${Number(e.lng)}` : encodeURIComponent(e.dir)}` : '');
/** Lo que se le escribe al cliente sobre el lugar */
export const textoLugar = (e) => (e.modo === 'recoger' ? 'Pasas a recogerlo' : e.modo === 'domicilio' && (e.dir || e.lat) ? ['Entrega a domicilio' + (e.dir ? `: ${e.dir}` : ''), e.ref && `Referencias: ${e.ref}`].filter(Boolean).join('\n') : '');
/** Lo que se guarda en el pedido, sin datos de más */
export function guardable(e) {
  const b = { modo: e.modo || '', horario: e.horario || '' };
  if (b.modo !== 'domicilio') return b;
  const c = (x) => Math.round(Number(x) * 1e5) / 1e5;
  return { ...b, dir: String(e.dir || '').trim(), ref: String(e.ref || '').trim(), lat: e.lat ? c(e.lat) : null, lng: e.lat ? c(e.lng) : null, km: e.km ?? null };
}
export const renglonEnvio = (e, precio, base = {}) => ({ ...base, libre: true, cargo: true, recetaId: '', presentacionId: '', nombre: 'Envío a domicilio', presentacion: e.km == null ? '' : `${e.km} km aprox.`, cantidad: 1, precio: Number(precio) || 0 });
