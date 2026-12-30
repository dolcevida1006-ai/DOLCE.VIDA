// Herramientas de modelado: superficies, materiales, texturas y fusión de piezas.
import * as THREE from '../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
export { THREE };

export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// Azar repetible: los postres salen iguales en cada visita
export function azar(semilla = 7) {
  let s = semilla >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const h3 = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
export function ruido(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(x - xi), v = s(y - yi), w = s(z - zi);
  const c = (a, b, d) => h3(xi + a, yi + b, zi + d);
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}

// ---------- Geometría ----------
/** Superficie a partir de f(u,v) → [x,y,z]. cierraU une la costura. */
export function superficie(nu, nv, f, cierraU = false) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (cierraU) {
    const n = g.attributes.normal, v = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  }
  return g;
}
export const torno = (pts, seg = 48, ini = 0, largo = TAU) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg, ini, largo);
export const cajaR = (w, h, d, r = 0.08, s = 4) => new RoundedBoxGeometry(w, h, d, s, r);
export const cil = (r1, r2, h, s = 32, abierto = false) => new THREE.CylinderGeometry(r1, r2, h, s, 1, abierto);
export const bola = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);

/** Perfil de pastel con la orilla de arriba redondeada */
export function perfilPastel(R, H, b = 0.12, y0 = 0) {
  const p = [[0.0001, y0], [R - 0.02, y0], [R, y0 + 0.02], [R, y0 + H * 0.5], [R, y0 + H - b]];
  for (let i = 1; i <= 7; i++) { const a = (i / 7) * Math.PI / 2; p.push([R - b + Math.cos(a) * b, y0 + H - b + Math.sin(a) * b]); }
  p.push([R * 0.5, y0 + H], [0.0001, y0 + H]);
  return p;
}
/** Cara plana del corte de un pastel, en el ángulo fi */
export const cara = (R, H, fi, y0 = 0) => superficie(1, 1, (u, v) => [Math.sin(fi) * R * u, y0 + H * v, Math.cos(fi) * R * u]);

/** Betún en espiral, como salido de una duya */
export function duya(R, H, { vueltas = 3, picos = 7, nu = 56, nv = 64, punta = 0.8 } = {}) {
  return superficie(nu, nv, (u, v) => {
    const t = u * TAU, fase = TAU * (v * vueltas - u);
    const forma = Math.pow(1 - v, punta) * (v < 0.06 ? 0.8 + v / 0.3 : 1);
    const r = Math.max(0.001, R * forma * (1 + 0.14 * Math.cos(fase)) * (1 + 0.055 * Math.cos(picos * t + v * 9)));
    return [Math.cos(t) * r, H * (v + 0.035 * Math.sin(fase) * (1 - v)), Math.sin(t) * r];
  }, true);
}
/** Betún que escurre por la orilla */
export function goteo(R, y, { largo = 0.5, n = 13, grosor = 0.055, semilla = 3, ini = 0, arco = TAU, nu = 150 } = {}) {
  const r = azar(semilla), gotas = Array.from({ length: n }, () => 0.35 + r() * 0.65);
  const cae = (t) => { const p = ((t / TAU) % 1 + 1) % 1 * n, i = Math.floor(p), f = p - i, k = Math.pow(Math.sin(f * Math.PI), 1.5); return largo * (0.16 + gotas[i % n] * k * 0.84); };
  const cerrado = arco >= TAU - 0.001;
  return superficie(nu, 16, (u, v) => {
    const t = ini + (1 - u) * arco, L = cae(t);
    let rr, yy;
    if (v > 0.55) { const k = (1 - v) / 0.45; rr = R * lerp(0.0, 0.93, Math.min(1, k * 1.25)) + Math.max(0, k - 0.8) / 0.2 * (R * 0.07 + grosor * 0.5); yy = y + grosor * (k > 0.8 ? Math.cos((k - 0.8) / 0.2 * 1.2) : 1); }
    else { const k = 1 - v / 0.55; const gordo = Math.sin(Math.min(1, (1 - k) * 5) * Math.PI / 2); rr = R + grosor * (0.12 + 0.88 * gordo) * (0.75 + 0.45 * k); yy = y + grosor * 0.36 - k * L; }
    return [Math.sin(t) * rr, yy, Math.cos(t) * rr];
  }, cerrado);
}
/** Empuja los vértices con ruido para que nada se vea de plástico */
export function organico(g, fuerza = 0.03, escala = 3, semilla = 0) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = ruido(x * escala + semilla, y * escala, z * escala) * fuerza; p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k); }
  g.computeVertexNormals();
  return g;
}

// ---------- Texturas pintadas ----------
export function lienzo(w, h, pinta, { repite = null, color = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  pinta(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repite) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repite); }
  t.anisotropy = 4;
  return t;
}
const cacheT = new Map();
const unaVez = (k, f) => { if (!cacheT.has(k)) cacheT.set(k, f()); return cacheT.get(k); };
/** Relieve de miga o de azúcar */
export const relieve = (tipo = 'miga', rep = 3) => unaVez(`${tipo}${rep}`, () => lienzo(256, 256, (x, w, h) => {
  const r = azar(tipo.length * 31); x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
  const n = tipo === 'azucar' ? 5200 : 1500;
  for (let i = 0; i < n; i++) { const s = tipo === 'azucar' ? 0.6 + r() * 1.3 : 0.8 + r() * 3.4, g = r() > 0.5 ? 255 : 20; x.fillStyle = `rgba(${g},${g},${g},${0.12 + r() * 0.4})`; x.beginPath(); x.arc(r() * w, r() * h, s, 0, TAU); x.fill(); }
}, { repite: [rep, rep], color: false }));
/** Capas de un pastel vistas en el corte (de abajo hacia arriba) */
export function capas(lista, semilla = 5) {
  return lienzo(384, 256, (x, w, h) => {
    const r = azar(semilla), total = lista.reduce((a, c) => a + c.h, 0); let y = h;
    for (const c of lista) {
      const a = c.h / total * h; x.fillStyle = c.c; x.fillRect(0, y - a, w, a + 1);
      if (c.miga) for (let i = 0; i < a * 9; i++) { x.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.17)'; x.beginPath(); x.ellipse(r() * w, y - r() * a, 0.7 + r() * 3, 0.6 + r() * 1.8, r() * 3, 0, TAU); x.fill(); }
      if (c.linea) { x.fillStyle = c.linea; x.fillRect(0, y - a, w, 2); }
      y -= a;
    }
  });
}

// ---------- Materiales ----------
// Los que brillan solos se apuntan aquí para poder bajar la luz de toda la tienda
export const luminosos = [];
export const brilla = (m) => { luminosos.push([m, m.emissiveIntensity]); return m; };
const cacheM = new Map();
const mat = (k, f) => { if (!cacheM.has(k)) cacheM.set(k, f()); return cacheM.get(k); };
export const M = {
  mate: (c, o = {}) => mat(`m${c}${JSON.stringify(o)}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o })),
  crema: (c = '#FFF6EA') => mat(`c${c}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.48, sheen: 0.5, sheenRoughness: 0.6, sheenColor: '#ffffff' })),
  brillo: (c, r = 0.16) => mat(`b${c}${r}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: r + 0.12, clearcoat: 1, clearcoatRoughness: 0.12 })),
  miga: (c, rep = 3, rug = 0.9) => mat(`g${c}${rep}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: rug, bumpMap: relieve('miga', rep), bumpScale: 2.2 })),
  azucar: (c, rep = 3) => mat(`z${c}${rep}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.72, bumpMap: relieve('azucar', rep), bumpScale: 2.6, sheen: 1, sheenColor: '#fff', sheenRoughness: 0.35 })),
  metal: (c = '#E9C27C', r = 0.28) => mat(`o${c}${r}`, () => new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: r })),
  vidrio: (op = 0.16) => mat(`v${op}`, () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: op, roughness: 0.04, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide })),
  tex: (t, o = {}) => new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.8, side: THREE.DoubleSide, ...o }),
  luz: (c, i = 1) => mat(`l${c}${i}`, () => brilla(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.6 }))),
};

// ---------- Armado ----------
export function pieza(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s);
  return o;
}
export const grupo = (...hijos) => { const g = new THREE.Group(); hijos.flat(Infinity).forEach(h => h && g.add(h)); return g; };
export const poner = (o, x, y, z, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); return o; };

/** Une todo lo que comparte material: menos trabajo para el celular */
export function fusionar(raiz, { sombra = true } = {}) {
  raiz.updateMatrixWorld(true);
  const inv = raiz.matrixWorld.clone().invert(), porMat = new Map();
  raiz.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const color = o.material.vertexColors;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k) && !(k === 'color' && color)) g.deleteAttribute(k);
    g.clearGroups();
    if (!porMat.has(o.material)) porMat.set(o.material, []);
    porMat.get(o.material).push(g);
  });
  const sale = new THREE.Group();
  for (const [m, gs] of porMat) {
    const malla = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], m);
    malla.castShadow = sombra && !m.transparent; malla.receiveShadow = !m.transparent; if (m.transparent) malla.renderOrder = 3;
    sale.add(malla);
  }
  return sale;
}

// grupo.add() también acepta listas
const sumar = THREE.Object3D.prototype.add;
THREE.Object3D.prototype.add = function (...h) { for (const o of h.flat(Infinity)) if (o) sumar.call(this, o); return this; };
