// Cuenta el recorrido de cada visita para saber en qué paso se quedan los clientes.
// No lleva nombre, teléfono ni dirección: solo una clave de este teléfono, los productos y el paso.
import { anota, vista, deprueba } from './nube.js';
import { mio, guarda, clave } from './mio.js';

export const PASO = { calle: 0, vitrina: 1, elige: 2, tamano: 3, decora: 4, empaca: 5, dia: 6, lugar: 7, datos: 8, resumen: 9, fin: 10 };
const K = 'dv_visita', PAUSA = 30 * 60e3; // media hora sin moverse ya es otra visita
let v = null, t = 0, mandado = '', veces = 0;
// Las visitas de la dueña desde el teléfono donde lleva la app no cuentan
const suya = () => { try { return !!localStorage.getItem('dolcevida_v2'); } catch { return false; } };
const mide = () => !vista && mio.medir && !suya();
function deDonde() {
  if (deprueba) return 'prueba'; // se apartan de las visitas de clientes
  try { const r = document.referrer && new URL(document.referrer).hostname; if (r && r !== location.hostname) return r.replace(/^(www|l|m|lm)\./, '').slice(0, 40); } catch { /* sin origen */ }
  return /Instagram/i.test(navigator.userAgent) ? 'instagram.com' : /FBAN|FBAV/i.test(navigator.userAgent) ? 'facebook.com' : /WhatsApp/i.test(navigator.userAgent) ? 'whatsapp.com' : 'directo';
}
function abre(otra) {
  try { v = otra ? null : JSON.parse(sessionStorage.getItem(K)); } catch { v = null; }
  if (!v || v.v !== mio.v || Date.now() - v.fin > PAUSA) v = { id: `${mio.v}-${Date.now().toString(36)}`, v: mio.v, inicio: Date.now(), fin: Date.now(), paso: 0, ultimo: 0, total: 0, vistos: '', pedido: '', equipo: matchMedia('(pointer: coarse)').matches ? 'celular' : 'computadora', origen: deDonde(), solicitud: '' };
  guarda();
}
const lista = (l, n) => { let s = ''; for (const x of new Set(l.filter(Boolean))) { const y = s ? `${s}, ${x}` : x; if (y.length > n) break; s = y; } return s; };
function manda() {
  clearTimeout(t); t = 0; if (!v || !mide()) return;
  const { fin, ...sin } = v, h = JSON.stringify(sin); if (h === mandado || veces > 60) return;
  mandado = h; veces++; anota(v);
}
/** paso actual, productos vistos y lo que lleva la cotización */
export function marca(paso, { visto = '', pedido = [], total = 0, solicitud = '' } = {}) {
  if (!mide()) return; if (!v || Date.now() - v.fin > PAUSA) abre();
  // Lo ya pedido queda como está; si después empieza otra cotización, se cuenta aparte para saber si la termina
  if (v.solicitud && paso < 10) { if (paso < 3) { v.fin = Date.now(); return; } manda(); abre(true); }
  v.fin = Date.now(); v.ultimo = paso; v.paso = Math.max(v.paso, paso);
  if (visto) v.vistos = lista([...v.vistos.split(', '), visto], 300);
  if (solicitud) v.solicitud = lista([...v.solicitud.split(', '), solicitud], 120);
  if (pedido.length || paso < 10) { v.pedido = pedido.length ? lista(pedido, 300) : paso > 2 ? v.pedido : ''; if (pedido.length) v.total = Math.min(9999999, Math.max(0, Math.round(total))); else if (paso <= 2) v.total = 0; }
  try { sessionStorage.setItem(K, JSON.stringify(v)); } catch { /* sin memoria */ }
  if (!t) t = setTimeout(manda, paso >= 9 ? 400 : 2500);
}
export function ponMedir(si) { mio.medir = si; guarda(); if (!si) { v = null; clearTimeout(t); t = 0; } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && v) { v.fin = Date.now(); mandado = ''; manda(); } });
