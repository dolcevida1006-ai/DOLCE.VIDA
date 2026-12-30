// Lo que se le agrega al pedido: letrero, velitas, flores, chispas, caja, listón y etiqueta.
import { THREE, TAU, azar, lerp, superficie, cajaR, cil, bola, lienzo, M, pieza, grupo, poner, fusionar } from './base.js';
import { mono, letrero } from './tienda.js';
import { crearPostre } from './postres.js';

const serif = (px) => `700 ${px}px "Cormorant Garamond", Georgia, serif`;

export function letreroPastel(texto) {
  const t = (texto || 'Felicidades').slice(0, 22), w = Math.min(1.9, 0.75 + t.length * 0.075);
  const g = grupo([-0.36, 0.36].map(x => pieza(cil(0.017, 0.017, 1.16, 8), M.metal('#E8BE78', 0.2), x * w * 0.8, 0.46, 0)), poner(letrero(t, w, 0.46, { px: 74, r: 0.12, grueso: 0.03, r: 0.02, fondo: '#FBF5EA', color: '#4B1626' }), 0, 1.1, 0));
  return fusionar(g);
}
export function velas(n = 5, r = 0.45) {
  const g = grupo(), cs = ['#F3EADB', '#D9BE8C', '#F3EADB', '#D9BE8C', '#F3EADB'], est = grupo(), llamas = [];
  for (let i = 0; i < n; i++) {
    const a = lerp(-1.25, 1.25, i / (n - 1)) + Math.PI, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.56;
    est.add(pieza(cil(0.042, 0.042, h, 14), M.mate(cs[i % 5], { roughness: 0.4 }), x, h / 2, z), Array.from({ length: 5 }, (_, k) => pieza(new THREE.TorusGeometry(0.043, 0.011, 6, 16), M.mate('#FFFFFF'), x, 0.08 + k * 0.105, z, Math.PI / 2 + 0.35, 0, 0)), pieza(cil(0.008, 0.008, 0.07, 6), M.mate('#4A2434'), x, h + 0.03, z));
    const f = grupo(pieza(new THREE.SphereGeometry(0.05, 12, 10), M.luz('#FFB23E', 2.4), 0, 0.09, 0, 0, 0, 0, [1, 1.9, 1]), pieza(new THREE.SphereGeometry(0.026, 10, 8), M.luz('#FFF6D8', 3), 0, 0.065, 0.02, 0, 0, 0, [1, 1.7, 1])); f.position.set(x, h + 0.05, z); f.userData.f = i * 1.7; llamas.push(f); g.add(f);
  }
  g.add(fusionar(est)); g.userData.llamas = llamas; return g;
}
function rosa(R, c1, c2) {
  // capullo cerrado al centro y pétalos en copa que se van abriendo
  const g = grupo(pieza(new THREE.SphereGeometry(R * 0.24, 14, 10), M.mate(c2, { roughness: 0.55 }), 0, R * 0.5, 0, 0, 0, 0, [1, 1.3, 1]));
  [[0.3, 0.86, 0.0, 3, c2, 1.5], [0.46, 0.8, 0.05, 4, c2, 1.25], [0.66, 0.66, 0.14, 5, c1, 1.1], [0.86, 0.48, 0.24, 6, c1, 0.95]].forEach(([r, h, ab, n, c, an], k) => { for (let q = 0; q < n; q++) g.add(pieza(superficie(12, 9, (u, v) => { const a = (u - 0.5) * 2 * an * (0.55 + 0.45 * Math.sin(Math.min(1, v * 1.25) * Math.PI / 2)), perfil = Math.sin(Math.min(1, v * 1.15) * Math.PI / 2), rr = R * (r * perfil + ab * Math.pow(v, 3)), al = R * h * v * (1 - 0.16 * Math.pow(Math.abs(u - 0.5) * 2, 4)); return [Math.sin(a) * rr, al, Math.cos(a) * rr]; }), M.mate(c, { side: THREE.DoubleSide, roughness: 0.6 }), 0, 0.02 * (3 - k) * R, 0, 0, q / n * TAU + k * 0.65)); }); return g;
}
export function flores(r = 0.6) {
  const g = grupo(), hoja = (x, z, ry, s) => g.add(pieza(superficie(6, 10, (u, v) => [(u - 0.5) * 0.24 * Math.sin(v * Math.PI), 0.05 * Math.sin(v * Math.PI) + Math.abs(u - 0.5) * 0.06, v * 0.42]), M.mate('#6B7F62', { side: THREE.DoubleSide }), x, 0.02, z, -0.1, ry, 0, s));
  const en = (a, d, R, c1, c2, y = 0) => { const f = rosa(R, c1, c2); f.position.set(Math.sin(a) * d, y, Math.cos(a) * d); f.rotation.set(Math.cos(a) * 0.35, a, -Math.sin(a) * 0.35, 'YXZ'); g.add(f); };
  en(0.62, r, 0.34, '#D9ABA3', '#B47C78'); en(1.12, r * 0.98, 0.27, '#F1E3D3', '#DEC4AE'); en(0.2, r * 1.0, 0.25, '#F7EFE4', '#E9D6C2'); en(-2.5, r, 0.3, '#A9606A', '#7C3244'); en(-2.05, r, 0.23, '#F7EFE4', '#E9D6C2');
  [[0.9, 1.5], [0.4, 0.2], [1.45, 2.1], [-0.05, -0.7], [-2.3, -1.6], [-2.8, -3.2]].forEach(([a, ry]) => hoja(Math.sin(a) * r, Math.cos(a) * r, ry, 1)); return fusionar(g);
}
export function chispas(r = 0.6, y = 0) {
  const q = azar(44), g = grupo(), cs = ['#F4ECDF', '#D8B878', '#FFFFFF', '#C9A063', '#EBD9BD', '#B98F86']; const cap = new THREE.CapsuleGeometry(0.017, 0.07, 3, 8);
  for (let i = 0; i < 130; i++) { const a = q() * TAU, d = Math.sqrt(q()) * (r + 0.24); g.add(pieza(cap, M.brillo(cs[i % 6], 0.3), Math.sin(a) * d, y + 0.018 + q() * 0.02, Math.cos(a) * d, Math.PI / 2, 0, q() * 6)); } return fusionar(g);
}

// ---------- Caja con ventana, listón, moño y etiqueta ----------
export function crearCaja(w, h, d, color = '#6B1B31') {
  const g = grupo(), cart = M.mate('#F3ECE1', { roughness: 0.7 }), rosa = M.mate('#EFE6D8', { roughness: 0.65 }), e = 0.06;
  const pared = (an, al, ventana) => { const s = new THREE.Shape([[-an / 2, 0], [an / 2, 0], [an / 2, al], [-an / 2, al]].map(p => new THREE.Vector2(...p))); if (ventana) { const mx = Math.min(0.32, an * 0.13), v = new THREE.Path(), r = 0.16, x = an / 2 - mx, y0 = 0.24, y1 = al - 0.24; v.moveTo(-x + r, y0); v.lineTo(x - r, y0); v.quadraticCurveTo(x, y0, x, y0 + r); v.lineTo(x, y1 - r); v.quadraticCurveTo(x, y1, x - r, y1); v.lineTo(-x + r, y1); v.quadraticCurveTo(-x, y1, -x, y1 - r); v.lineTo(-x, y0 + r); v.quadraticCurveTo(-x, y0, -x + r, y0); s.holes.push(v); } const m = pieza(new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: false }), cart, 0, 0, -e / 2); m.castShadow = m.receiveShadow = true; const q = grupo(m); if (ventana) { const vi = pieza(new THREE.PlaneGeometry(an - 0.3, al - 0.3), M.vidrio(0.13), 0, al / 2, 0); vi.renderOrder = 5; q.add(vi); } return q; };
  const base = pieza(cajaR(w + e, e, d + e, 0.02), rosa, 0, e / 2, 0); base.castShadow = base.receiveShadow = true; g.add(base);
  // cada lado gira sobre su orilla de abajo: 0 = tirado, 1 = de pie
  const lados = [[0, d / 2, 0, w, 1], [w / 2, 0, Math.PI / 2, d, 0], [0, -d / 2, Math.PI, w, 0], [-w / 2, 0, -Math.PI / 2, d, 0]].map(([x, z, ry, an, v]) => { const eje = grupo(), bis = grupo(pared(an, h, v)); eje.position.set(x, e, z); eje.rotation.y = ry; eje.add(bis); g.add(eje); return bis; });
  const tapa = fusionar(grupo(pieza(cajaR(w + 0.2, 0.26, d + 0.2, 0.05), rosa, 0, 0, 0))); g.add(tapa);
  const ml = new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, sheen: 0.15, sheenColor: '#fff' }), an = 0.24, H = h + 0.24, listones = grupo(); g.add(listones);
  const tira = (sx, sy, sz, x, y, z, eje) => { const m = pieza(cajaR(sx, sy, sz, 0.012, 1), ml, x, y, z); m.userData.eje = eje; m.castShadow = true; listones.add(m); return m; };
  tira(an, 0.025, d + 0.25, 0, H + 0.04, 0, 'z'); tira(w + 0.25, 0.025, an, 0, H + 0.04, 0, 'x');
  [-1, 1].forEach(l => { tira(0.025, H, an, l * (w / 2 + 0.115), H / 2 + 0.03, 0, 'y'); }); tira(an, H, 0.025, 0, H / 2 + 0.03, -(d / 2 + 0.115), 'y'); tira(an, 0.3, 0.025, 0, H - 0.11, d / 2 + 0.115, 'y');
  const mo = mono(Math.min(0.9, 0.42 + w * 0.15), color); mo.traverse(o => { if (o.isMesh) { o.material = ml; o.castShadow = true; } }); mo.position.set(0, H + 0.12, 0.05); mo.rotation.x = -0.55; g.add(mo);
  // etiqueta colgada
  const lz = document.createElement('canvas'); lz.width = 512; lz.height = 256; const tex = new THREE.CanvasTexture(lz); tex.colorSpace = THREE.SRGBColorSpace;
  const escribe = (n) => { const x = lz.getContext('2d'); x.fillStyle = '#FBF7F0'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#B98F56'; x.lineWidth = 4; x.strokeRect(18, 18, 476, 220); x.fillStyle = '#4B1626'; x.textAlign = 'center'; x.textBaseline = 'middle'; const t = n ? `Para ${n}` : 'Hecho con amor'; let px = 96; x.font = serif(px); while (x.measureText(t).width > 420 && px > 24) x.font = serif(px -= 4); x.fillText(t, 256, 134); tex.needsUpdate = true; }; escribe('');
  const et = grupo(pieza(new THREE.PlaneGeometry(1.06, 0.53), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide }), 0, -0.34, 0), pieza(cil(0.009, 0.009, 0.2, 6), M.metal(), 0, 0.0, 0)); et.children[0].castShadow = true; et.position.set(w * 0.27, H + 0.0, d / 2 + 0.19); g.add(et);
  const pon = { lados: (k) => lados.forEach(b => { b.rotation.x = lerp(Math.PI / 2, 0, k); }), tapa: (k) => { tapa.position.y = lerp(h + 5, h + 0.13, k); tapa.rotation.z = (1 - k) * 0.22; tapa.visible = k > 0.001; }, liston: (k) => { listones.visible = k > 0.001; listones.children.forEach(m => { m.scale[m.userData.eje] = Math.max(0.001, k); }); }, mono: (k) => { mo.visible = k > 0.001; mo.scale.setScalar(Math.max(0.001, k) * Math.min(0.9, 0.42 + w * 0.15)); }, etiqueta: (k) => { et.visible = k > 0.001; et.scale.setScalar(Math.max(0.001, k)); } };
  Object.values(pon).forEach(f => f(0));
  return { grupo: g, pon, escribe, color: (c) => ml.color.set(c), etiqueta: et, alto: h + 0.26, ancho: w, fondo: d };
}

/** De un surtido grande se enseñan `max`, en proporción y con al menos una de cada una */
export function muestra(l, max = 18) {
  const t = l.reduce((s, x) => s + x[1], 0); if (t <= max) return l; const r = l.filter(x => x[1] > 0).map(([id, n]) => ({ id, q: n * max / t, n: Math.max(1, Math.floor(n * max / t)) }));
  let d = max - r.reduce((s, x) => s + x.n, 0); while (d) { const x = r.filter(y => d > 0 || y.n > 1).sort((a, b) => d > 0 ? (b.q - b.n) - (a.q - a.n) : (a.q - a.n) - (b.q - b.n))[0]; x.n += Math.sign(d); d -= Math.sign(d); } return r.map(x => [x.id, x.n]);
}
/**
 * Piezas distintas juntas: en charola, o de pie en gradas si son galletas.
 * userData.mueve(id, y, giro) levanta la última de ese tipo, para verla caer en su lugar.
 */
export function surtido(ids, gradas = false) {
  const n = ids.length, col = gradas ? Math.max(1, n <= 3 ? n : n <= 6 ? 3 : n <= 12 ? 4 : 5) : n <= 6 ? 3 : n <= 12 ? 4 : n <= 15 ? 5 : 6, fil = Math.max(1, Math.ceil(n / col)), g = grupo(), dentro = grupo(), o = new THREE.Object3D(), tipos = [...new Set(ids)];
  const paso = gradas ? 1.24 : tipos.length ? Math.max(...tipos.map(id => { const t = new THREE.Box3().setFromObject(crearPostre(id, 'pieza')).getSize(new THREE.Vector3()); return Math.max(t.x, t.z); })) * 1.03 : 1.4;
  const esc = Math.min(1, 3.0 / (Math.max(gradas ? 2 : 3, col) * paso)), SUBE = 0.62, HONDO = 0.46, donde = (i) => { const f = Math.floor(i / col), en = f === fil - 1 ? n - col * (fil - 1) : col, x = (i % col - (en - 1) / 2) * paso; return gradas ? [x, 0.2 + f * SUBE, ((fil - 1) / 2 - f) * HONDO + 0.06, -0.2, ((i * 1.7) % 0.6 - 0.3) * 0.16] : [x, 0.07 / esc, (f - (fil - 1) / 2) * paso, 0, (i * 1.7) % 0.6 - 0.3]; };
  const pon = (i, dy = 0, giro = 0) => { const [x, y, z, rx, r] = donde(i); o.position.set(x, y + dy, z); o.rotation.set(rx, gradas ? giro : r + giro, gradas ? r : 0, 'YXZ'); o.updateMatrix(); return o.matrix; }, mallas = {};
  for (const id of tipos) { const l = ids.map((x, i) => x === id ? i : -1).filter(i => i >= 0); mallas[id] = { l, ims: crearPostre(id, 'pieza').children.map(h => { const im = new THREE.InstancedMesh(h.geometry, h.material, l.length); im.castShadow = h.castShadow; im.receiveShadow = h.receiveShadow; im.renderOrder = h.renderOrder; l.forEach((i, k) => im.setMatrixAt(k, pon(i))); im.computeBoundingBox(); im.computeBoundingSphere(); im.frustumCulled = false; dentro.add(im); return im; }) }; }
  if (gradas) { const w = Math.max(2, col) * paso + 0.14, carton = M.mate('#EFE4D3', { roughness: 0.75 }), est = grupo(); for (let f = 0; f < fil; f++) { const y = 0.2 + f * SUBE, z = ((fil - 1) / 2 - f) * HONDO; est.add(pieza(cajaR(w, y, HONDO, 0.02, 2), carton, 0, y / 2, z), pieza(cajaR(w + 0.01, 0.035, 0.03, 0.01, 1), M.metal('#D9BE8C', 0.3), 0, y - 0.01, z + HONDO / 2)); } dentro.add(fusionar(est)); g.add(dentro); }
  else { const ch = pieza(cajaR(col * paso * esc + 0.16, 0.07, fil * paso * esc + 0.16, 0.03), M.metal('#E7BE74', 0.35), 0, 0.035, 0); ch.castShadow = ch.receiveShadow = true; g.add(dentro, ch); }
  dentro.scale.setScalar(esc);
  g.userData.mueve = (id, y, giro) => { const m = mallas[id]; if (!m) return; const k = m.l.length - 1, q = pon(m.l[k], y / esc, giro); m.ims.forEach(im => { im.setMatrixAt(k, q); im.instanceMatrix.needsUpdate = true; }); };
  g.userData.suelta = () => Object.values(mallas).forEach(m => m.ims.forEach(im => im.dispose()));
  return g;
}

/** Acomoda n piezas iguales en una charola, sin repetir trabajo para el celular */
export function arreglo(id, forma, n, op) {
  const m = crearPostre(id, forma, op); if (n === 1) return m;
  const b = new THREE.Box3().setFromObject(m), t = b.getSize(new THREE.Vector3()), paso = Math.max(t.x, t.z) * 1.03, col = n <= 6 ? 3 : n <= 12 ? 4 : n <= 15 ? 5 : 6, fil = Math.ceil(n / col), esc = Math.min(1, 3.0 / (col * paso)), g = grupo(), q = new THREE.Object3D();
  m.children.forEach(h => { const im = new THREE.InstancedMesh(h.geometry, h.material, n); im.castShadow = h.castShadow; im.receiveShadow = h.receiveShadow; im.renderOrder = h.renderOrder; for (let i = 0; i < n; i++) { const f = Math.floor(i / col), en = f === fil - 1 ? n - col * (fil - 1) : col, c = i % col; q.position.set((c - (en - 1) / 2) * paso, 0.07 / esc, (f - (fil - 1) / 2) * paso); q.rotation.y = (i * 1.7) % 0.6 - 0.3; q.updateMatrix(); im.setMatrixAt(i, q.matrix); } g.add(im); });
  g.scale.setScalar(esc); const ch = pieza(cajaR(col * paso * esc + 0.16, 0.07, fil * paso * esc + 0.16, 0.03), M.metal('#E7BE74', 0.35), 0, 0.035, 0); ch.castShadow = ch.receiveShadow = true; return grupo(g, ch);
}
