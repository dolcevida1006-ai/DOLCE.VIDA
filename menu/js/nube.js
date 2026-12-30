// Enlace con la app: lee los ajustes publicados y manda las solicitudes.
// Habla directo con Firestore por internet (sin la librería completa) para que la página abra ligera.
import { firebaseConfig, negocioId } from '../../js/firebase-config.js';
import { DOC_ACCESO, DOC_PAGINA, LLAVE, huellaClave, limpia } from './datos.js';

const COPIA = 'dv_menu_publicado', q = new URLSearchParams(location.search);
const BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig?.projectId}/databases/(default)/documents/negocios/${negocioId}`;
const DOCS = `projects/${firebaseConfig?.projectId}/databases/(default)/documents`;
const LOTE = `https://firestore.googleapis.com/v1/${DOCS}:commit`;
const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const guardada = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const deja = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin memoria */ } };
async function pide(ruta, op = {}, ms = 9000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const [r, sep] = [ruta, ruta.includes('?') ? '&' : '?']; return await fetch(`${BASE}/${r}${sep}key=${firebaseConfig.apiKey}`, { ...op, signal: c.signal }); } finally { clearTimeout(t); }
}

/** true: se ven los cambios sin publicar de este teléfono y no se manda nada */
export let vista = q.has('vista') || !firebaseConfig?.apiKey;
/** '' | 'cerrada' | 'sin-red' | 'sin-publicar' */
export let falla = '';
async function baja() {
  const r = await pide(`catalogo/${DOC_PAGINA}`); if (r.status === 404 || r.status === 403) return null; if (!r.ok) throw new Error(`nube ${r.status}`);
  const f = (await r.json()).fields; return { datos: JSON.parse(f.datos.stringValue), actualizado: f.actualizado?.integerValue || '' };
}
/** true: la página está cerrada y se entró con el enlace de prueba */
export let deprueba = false;
const PUERTA = 'dv_menu_puerta', PASE = 'dv_menu_pase';
const pase = new URLSearchParams(location.hash.slice(1)).get('acceso');
if (pase) { deja(PASE, pase); history.replaceState(history.state, '', location.pathname + location.search); }
async function bajaPuerta() {
  const r = await pide(`catalogo/${DOC_ACCESO}`, { cache: 'no-store' }); if (r.status === 404 || r.status === 403) return local ? { abierta: true } : { abierta: false, huella: '' }; if (!r.ok) throw new Error(`nube ${r.status}`);
  const f = (await r.json()).fields; return { abierta: f.abierta?.booleanValue === true, huella: f.huella?.stringValue || '' };
}
const pasa = async (p) => { if (p.abierta) return true; const c = guardada(PASE); return deprueba = !!c && !!p.huella && await huellaClave(c) === p.huella; };
/** Mientras la página esté cerrada, solo entra quien tenga el pase. Ante la duda, no se abre */
async function entra() {
  if (guardada(PUERTA)?.abierta) { bajaPuerta().then(p => { deja(PUERTA, p); if (!p.abierta) location.reload(); }).catch(() => {}); return true; }
  for (let i = 0; i < 2; i++) { try { const p = await bajaPuerta(); deja(PUERTA, p); if (await pasa(p)) return true; falla = 'cerrada'; return false; } catch (e) { if (i) console.warn(e); } }
  falla = 'sin-red'; return false;
}
/** Primero la copia guardada (abre al instante); si no hay, espera a la nube */
export async function ajustes() {
  // La vista previa es de la app: necesita el borrador que deja en este mismo navegador
  if (vista) { if (local || guardada(LLAVE)) return limpia(guardada(LLAVE)); vista = false; }
  if (!await entra()) return limpia(null);
  const c = guardada(COPIA); if (c?.datos) return limpia(c.datos);
  for (let i = 0; i < 2; i++) {
    try { const n = await baja(); if (n) { deja(COPIA, n); return limpia(n.datos); } if (local && !deprueba) { vista = true; return limpia(guardada(LLAVE)); } falla = 'sin-publicar'; return limpia(null); } catch (e) { if (i) console.warn(e); }
  }
  falla = 'sin-red'; return limpia(null);
}
/** ¿Cambió algo desde la copia? La deja lista para la próxima vez */
export async function hayNuevo() {
  if (vista || falla) return false; const c = guardada(COPIA);
  try { const n = await baja(); if (!n || JSON.stringify(n.datos) === JSON.stringify(c?.datos)) return false; deja(COPIA, n); return true; } catch { return false; }
}

const valor = (v) => typeof v === 'string' ? { stringValue: v } : Number.isInteger(v) ? { integerValue: String(v) } : typeof v === 'number' ? { doubleValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(valor) } } : { mapValue: { fields: campos(v) } };
const campos = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valor(v)]));
/** En qué va una solicitud. Solo la abre quien tiene su clave; null = todavía no hay respuesta */
export async function estadoDe(id) {
  if (vista) return null; const r = await pide(`seguimiento/${encodeURIComponent(id)}`); if (r.status === 404 || r.status === 403) return null; if (!r.ok) throw new Error(`nube ${r.status}`);
  return JSON.parse((await r.json()).fields.datos.stringValue);
}
/** Anota la visita. Va como texto simple y con keepalive para que alcance a salir al cerrar la página */
export function anota(v) {
  if (vista) return;
  fetch(`${LOTE}?key=${firebaseConfig.apiKey}`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ writes: [{ update: { name: `${DOCS}/negocios/${negocioId}/visitas/${v.id}`, fields: campos(v) } }] }) }).catch(() => {});
}
/** Manda la solicitud. Repetirla no la duplica: su clave es su identificador */
export async function manda(s) {
  if (vista) return true;
  const r = await pide(`solicitudes?documentId=${encodeURIComponent(s.id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: campos(s) }) }, 15000);
  if (r.ok || r.status === 409) return true; throw new Error(`nube ${r.status}`);
}
