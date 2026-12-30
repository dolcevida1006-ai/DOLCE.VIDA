// Lo que este teléfono recuerda de su dueño: quién es, a dónde le llevan y qué ha pedido.
// Vive solo aquí. Nadie inicia sesión: la clave larga de cada solicitud es la que abre su avance.
import { vista } from './nube.js';
const K = vista ? 'dv_menu_mio_prueba' : 'dv_menu_mio';
/** Clave imposible de adivinar (130 bits) */
export const clave = (n = 26) => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => 'abcdefghijkmnpqrstuvwxyz23456789'[x & 31]).join('');
const nuevo = () => ({ v: `v${clave()}`, medir: true, datos: {}, lugares: [], sol: [] });
export let mio = nuevo();
try { const g = JSON.parse(localStorage.getItem(K)); if (g?.v) mio = { ...nuevo(), ...g }; } catch { /* sin memoria */ }
export const guarda = () => { try { localStorage.setItem(K, JSON.stringify(mio)); } catch { /* sin memoria */ } };
const llano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const mismo = (a, b) => a.lat && b.lat ? Math.hypot(a.lat - b.lat, a.lng - b.lng) < 0.0008 : llano(a.dir) === llano(b.dir);

/** Al mandar una solicitud: se guarda para verla después y para no volver a escribir los datos */
export function recuerda(sol, datos, lugar) {
  mio.datos = { nombre: datos.nombre, telefono: datos.telefono };
  mio.sol = [sol, ...mio.sol.filter(s => s.id !== sol.id)].slice(0, 12);
  if (lugar?.dir) {
    const ya = mio.lugares.find(l => mismo(l, lugar)), l = { dir: lugar.dir, ref: lugar.ref || '', lat: lugar.lat || null, lng: lugar.lng || null, n: (ya?.n || 0) + 1, t: Date.now() };
    mio.lugares = [l, ...mio.lugares.filter(x => x !== ya)].sort((a, b) => b.n - a.n || b.t - a.t).slice(0, 5);
  }
  guarda();
}
export function olvida() { const { medir } = mio; mio = { ...nuevo(), medir }; guarda(); }
