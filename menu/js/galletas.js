// Galletas decoradas: la foto de cada diseño se vuelve una galleta con grosor, orilla horneada y betún con relieve.
import { THREE, grupo, pieza, M } from './base.js';
import { mergeVertices } from '../vendor/BufferGeometryUtils.js';
import { registra, crearPostre } from './postres.js';
import { surtido } from './adornos.js';

const ALTO = 1.3, GRUESO = 0.12, BISEL = 0.055;
export const claveDe = (P, d) => `galleta:${P.id}:${d.id}`;
const ruta = (d) => d.foto.startsWith('data:') ? d.foto : `img/galletas/${d.foto}.webp`;
const abre = (src) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });

/** Relieve: lo que no es color de galleta (el betún) queda más alto, con la orilla suave */
function texturas(img) {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n), p = d.data, h = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2], luz = (r * 0.3 + g * 0.59 + b * 0.11) / 255, s = r + g + b + 1, lejos = Math.hypot(r / s - 0.47, g / s - 0.33, b / s - 0.2); h[i] = Math.min(1, Math.max(0, (lejos - 0.05) * 9)) * 0.75 + luz * 0.45; }
  const en = (i, j) => h[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))], q = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) s += en(i + a, j + b); q[j * n + i] = s / 25; }
  const k = (i, j) => q[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dx = (k(i - 1, j) - k(i + 1, j)) * 3.4, dy = (k(i, j + 1) - k(i, j - 1)) * 3.4, l = Math.hypot(dx, dy, 1), o = (j * n + i) * 4; p[o] = (dx / l * 0.5 + 0.5) * 255; p[o + 1] = (dy / l * 0.5 + 0.5) * 255; p[o + 2] = (1 / l * 0.5 + 0.5) * 255; p[o + 3] = 255; }
  x.putImageData(d, 0, 0); const normal = new THREE.CanvasTexture(c), mapa = new THREE.Texture(img); mapa.colorSpace = THREE.SRGBColorSpace; mapa.anisotropy = 8; mapa.needsUpdate = true; return { mapa, normal };
}
/** Parte la figura en frente (con la foto) y masa (canto y reverso) */
function figura(borde) {
  const pts = borde.match(/..../g).map(t => new THREE.Vector3(parseInt(t.slice(0, 2), 16) / 255 - 0.5, 0.5 - parseInt(t.slice(2), 16) / 255, 0)), bajo = Math.min(...pts.map(p => p.y));
  const curva = new THREE.CatmullRomCurve3(pts, true, 'centripetal'), forma = new THREE.Shape(curva.getPoints(112).slice(0, -1).map(p => new THREE.Vector2(p.x * ALTO, (p.y - bajo) * ALTO)));
  let g = new THREE.ExtrudeGeometry(forma, { depth: GRUESO, bevelEnabled: true, bevelThickness: BISEL, bevelSize: BISEL * 0.8, bevelOffset: -BISEL * 0.8, bevelSegments: 3 }); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); g.computeVertexNormals();
  const P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) / ALTO + 0.5; uv[i * 2 + 1] = P.getY(i) / ALTO + bajo + 0.5; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const I = g.index.array, frente = [], masa = []; for (let i = 0; i < I.length; i += 3) (P.getZ(I[i]) + P.getZ(I[i + 1]) + P.getZ(I[i + 2]) > GRUESO * 2.9 ? frente : masa).push(I[i], I[i + 1], I[i + 2]);
  const con = (l) => { const c = g.clone(); c.clearGroups(); c.setIndex(l); return c; }; return [con(frente), con(masa)];
}
// Si una foto no baja, la galleta sale redonda y sin decorar: la tienda abre igual
const REDONDA = Array.from({ length: 64 }, (_, i) => [Math.cos(i / 32 * Math.PI), Math.sin(i / 32 * Math.PI)].map(v => Math.round(127.5 + v * 122).toString(16).padStart(2, '0')).join('')).join('');
async function hornea(P, d) {
  let img = null; try { img = await abre(ruta(d)); } catch { /* sin foto */ }
  const m = M.miga('#C98B47', 2), cara = img ? (() => { const { mapa, normal } = texturas(img); return new THREE.MeshPhysicalMaterial({ map: mapa, normalMap: normal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4, emissiveMap: mapa, emissive: '#ffffff', emissiveIntensity: 0.16 }); })() : m;
  registra(claveDe(P, d), { pieza: () => { const [f, b] = figura(img ? d.borde : REDONDA); return grupo(pieza(f, cara, 0, 0, -GRUESO / 2), pieza(b, m, 0, 0, -GRUESO / 2)); } });
}
/** Deja listos los diseños de un producto y su exhibidor para la vitrina */
const sueltas = (g) => { const l = []; g.updateMatrixWorld(true); g.traverse(o => { if (!o.isInstancedMesh) return; const q = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { const m = new THREE.Mesh(o.geometry, o.material); o.getMatrixAt(i, q); m.applyMatrix4(q); l.push([o.parent, m]); } l.push([o]); }); l.forEach(([a, m]) => m ? a.add(m) : a.removeFromParent()); return g; };
export async function prepara(P) {
  const l = P.disenos.filter(d => d.activo); await Promise.all(l.map(d => hornea(P, d)));
  registra(P.modelo, { entero: () => sueltas(surtido(l.slice(0, 6).map(d => claveDe(P, d)), true)), pieza: () => crearPostre(claveDe(P, l[0]), 'pieza') });
}
