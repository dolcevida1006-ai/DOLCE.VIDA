// La pastelería: fachada de piedra y madera, vitrinas de nogal, mesa de mármol, estaciones y calle.
import { THREE, TAU, azar, lerp, superficie, torno, cajaR, cil, bola, lienzo, M, pieza, grupo, poner, fusionar, brilla } from './base.js';
import { PRODUCTOS, SECCIONES, LISTONES, dinero } from './productos.js';

// la tienda se alarga o se acorta según cuántas vitrinas haya
const MAS = (SECCIONES.length - 3) * 8.4;
export const X = { vitrina: (i) => i * 8.4, tamano: 28.5 + MAS, decora: 38.5 + MAS, empaca: 48.5 + MAS, entrega: 60 + MAS };
export const BANDA = { y: 1.3, z: 3.3 };
export const FACHADA_Z = 27;
const C = { vino: '#4B1626', vinoC: '#642235', marfil: '#EDE4D8', hueso: '#F6F0E7', oro: '#C39A5F', oroC: '#E2C48E', negro: '#23191A', palo: '#C6A19C' };
const serif = (px, peso = 700) => `${peso} ${px}px "Cormorant Garamond", Georgia, serif`;
const sans = (px, peso = 600) => `${peso} ${px}px Figtree, Arial, sans-serif`;

// ---------- Materiales naturales ----------
const una = {}; const vez = (k, f) => (una[k] ||= f());
function vetas(base, tinta, n, sem, fuerza = 0.5) {
  return (x, W, H) => {
    const r = azar(sem); x.fillStyle = base; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${tinta},.075)`); g.addColorStop(1, `rgba(${tinta},0)`); x.save(); x.translate(r() * W, r() * H); x.rotate(r() * 3); x.scale(60 + r() * 170, 24 + r() * 50); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
    for (let i = 0; i < n; i++) { let a = r() * W, b = -10; const dir = 0.5 + r() * 0.5; x.strokeStyle = `rgba(${tinta},${(0.1 + r() * 0.35) * fuerza})`; x.lineWidth = 0.4 + r() * r() * 2.6; x.beginPath(); x.moveTo(a, b); while (b < H + 10) { a += (r() - 0.5 + dir * 0.42) * 26; b += 7 + r() * 16; x.lineTo(a, b); } x.stroke(); }
  };
}
const texMarmol = (rep) => lienzo(512, 512, vetas('#E9E3DB', '92,80,78', 24, 11, 0.95), { repite: rep });
const marmol = (rep = [1, 1], rug = 0.2) => vez(`mar${rep}${rug}`, () => new THREE.MeshPhysicalMaterial({ map: texMarmol(rep), roughness: rug, clearcoat: 0.5, clearcoatRoughness: 0.14 }));
const texMadera = (claro, oscuro, rep) => lienzo(256, 512, (x, W, H) => { const r = azar(23); x.fillStyle = claro; x.fillRect(0, 0, W, H); for (let i = 0; i < 230; i++) { const a = r() * W; x.strokeStyle = r() > 0.35 ? oscuro : 'rgba(255,220,180,.06)'; x.globalAlpha = 0.05 + r() * 0.2; x.lineWidth = 0.5 + r() * 2.4; x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + r() * 12 - 6, H * 0.3, a + r() * 16 - 8, H * 0.6, a + r() * 10 - 5, H); x.stroke(); } x.globalAlpha = 1; }, { repite: rep });
const nogal = () => vez('nogal', () => new THREE.MeshPhysicalMaterial({ map: texMadera('#6B4431', '#2E1810', [1, 1]), roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }));
const laca = (c = C.vino) => vez(`laca${c}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.3 }));
const oro = () => M.metal(C.oro, 0.27);
const yeso = () => M.mate(C.marfil, { roughness: 0.85 });
const piedra = () => vez('piedra', () => { const pinta = (rel) => (x, W, H) => { const r = azar(8); x.fillStyle = rel ? '#404040' : '#B9AC9C'; x.fillRect(0, 0, W, H); for (let f = 0; f < 4; f++) for (let c = -1; c < 3; c++) { const l = r() * 7; x.fillStyle = rel ? '#C8C8C8' : `hsl(${34 + r() * 5},${17 + r() * 6}%,${76 + l}%)`; x.fillRect(c * 256 + (f % 2) * 128 + 2, f * 128 + 2, 252, 124); } if (!rel) for (let i = 0; i < 5200; i++) { x.fillStyle = r() > 0.5 ? 'rgba(255,250,240,.09)' : 'rgba(70,52,40,.075)'; x.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 2); } }; return new THREE.MeshStandardMaterial({ map: lienzo(512, 512, pinta(0), { repite: [0.26, 0.26] }), bumpMap: lienzo(512, 512, pinta(1), { repite: [0.26, 0.26], color: false }), bumpScale: 1.4, roughness: 0.93 }); });

function redondeado(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
/** Placa con letras; fondo null = letras sueltas sobre el muro */
export function letrero(texto, w, h, { px = 110, fondo = C.vino, color = C.oroC, r = 0.03, marco = C.oro, grueso = 0.07, sub = '', luz = 0.32 } = {}) {
  const k = 200, t = lienzo(Math.round(w * k), Math.round(h * k), (x, W, H) => { if (fondo) { x.fillStyle = fondo; x.fillRect(0, 0, W, H); } x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = serif(px, 600); while (x.measureText(texto).width > W * 0.88 && px > 20) x.font = serif(px -= 4, 600); x.fillText(texto, W / 2, H * (sub ? 0.4 : 0.53)); if (sub) { x.font = sans(px * 0.25, 500); x.fillText(sub, W / 2, H * 0.78); } });
  const g = new THREE.ShapeGeometry(redondeado(w, h, r), 8), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  const cara = pieza(g, brilla(new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissiveMap: t, emissive: '#fff', emissiveIntensity: luz, transparent: !fondo })), 0, 0, grueso / 2 + 0.012);
  return fondo ? grupo(cara, pieza(new THREE.ExtrudeGeometry(redondeado(w + 0.07, h + 0.07, r + 0.02), { depth: grueso, bevelEnabled: false, curveSegments: 8 }), M.metal(marco, 0.3), 0, 0, -grueso / 2)) : grupo(cara);
}
/** Moño de listón, con volumen de verdad */
export function mono(s = 1, c = C.hueso) {
  const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.42, sheen: 0.7, sheenColor: '#fff', side: THREE.DoubleSide });
  const lazo = (l) => superficie(30, 26, (u, v) => { const a = u * TAU, k = v, alto = 0.44 * Math.pow(Math.sin(Math.min(1, k * 0.94 + 0.06) * Math.PI * 0.93), 0.75) * (0.55 + 0.6 * k) + 0.05 * (1 - k), hondo = 0.13 + 0.12 * Math.sin(k * Math.PI), c = Math.cos(a), sn = Math.sin(a), hueco = sn > 0 ? 1 - 0.75 * Math.pow(Math.max(0, 1 - Math.abs(c) * 1.5), 1) * Math.min(1, k * 3) * Math.min(1, (1 - k) * 4) : 1; return [l * (0.08 + 1.02 * k), c * alto * l + 0.2 * k * k, sn * hondo * hueco]; }, true);
  const cola = (l) => superficie(8, 18, (u, v) => { const w = 0.1 + 0.2 * v; return [l * (0.1 + 0.55 * v) + (u - 0.5) * w * 1.6, -0.05 - 0.95 * v + (v > 0.94 ? Math.abs(u - 0.5) * -0.18 + 0.06 : 0) - l * (u - 0.5) * 0.1, 0.05 + Math.sin(v * 5) * 0.06]; });
  const g = grupo(pieza(lazo(1), m), pieza(lazo(-1), m), pieza(cola(1), m), pieza(cola(-1), m), pieza(bola(0.17, 20, 14), m, 0, 0.02, 0.06, 0, 0, 0, [1, 1.12, 0.95])); g.scale.setScalar(s); return g;
}
// Marco rectangular con moldura
function marco(w, h, a, m, x, y, z, fondo = 0.14) { const o = redondeado(w + a * 2, h + a * 2, 0.02); o.holes.push(new THREE.Path(redondeado(w, h, 0.01).getPoints(2))); return pieza(new THREE.ExtrudeGeometry(o, { depth: fondo, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.035, bevelSegments: 2 }), m, x, y, z); }
const tablero = (w, h, m, x, y, z) => [marco(w, h, 0.05, m, x, y, z, 0.03), marco(w - 0.24, h - 0.24, 0.018, m, x, y, z, 0.02)];
/** Arbolito podado en maceta de piedra */
export function planta(s = 1, tipo = 'bola') {
  const r = azar(Math.round(s * 97) + tipo.length), g = grupo(pieza(torno([[0.001, 0], [0.34, 0], [0.34, 0.06], [0.3, 0.1], [0.43, 0.62], [0.47, 0.64], [0.47, 0.74], [0.39, 0.74], [0.38, 0.66], [0.001, 0.66]], 32), M.mate('#3A3433', { roughness: 0.65 })));
  const hoja = new THREE.PlaneGeometry(0.13, 0.085), verdes = ['#3F5A3D', '#4E6B48', '#334B34'].map(c => M.mate(c, { side: THREE.DoubleSide, roughness: 0.8 }));
  const pon = (n, f) => { for (let i = 0; i < n; i++) { const [x, y, z] = f(i); g.add(pieza(hoja, verdes[i % 3], x, y, z, r() * 3, r() * 6, r() * 3)); } };
  if (tipo === 'bola') { g.add(pieza(cil(0.035, 0.045, 1.0, 8), M.mate('#4A3427'), 0, 1.1, 0), pieza(bola(0.47, 18, 14), M.mate('#2C402E'), 0, 1.85, 0)); pon(420, () => { const a = r() * TAU, e = Math.acos(1 - 2 * r()), d = 0.5 + r() * 0.05; return [Math.cos(a) * Math.sin(e) * d, 1.85 + Math.cos(e) * d, Math.sin(a) * Math.sin(e) * d]; }); }
  else { g.add(pieza(new THREE.ConeGeometry(0.46, 2.1, 20), M.mate('#2C402E'), 0, 1.75, 0)); pon(460, () => { const a = r() * TAU, k = 1 - Math.sqrt(r()), d = 0.5 * (1 - k) + 0.02; return [Math.cos(a) * d, 0.72 + k * 2.1, Math.sin(a) * d]; }); }
  g.scale.setScalar(s); return g;
}
function lampara(largo = 3) { return grupo(pieza(cil(0.014, 0.014, largo, 6), M.mate(C.negro), 0, 0.62 + largo / 2, 0), pieza(cil(0.07, 0.07, 0.26, 18), oro(), 0, 0.52, 0), pieza(bola(0.32, 24, 18), M.luz('#FFE6C2', 0.95), 0, 0.12, 0), pieza(new THREE.TorusGeometry(0.17, 0.016, 8, 30), oro(), 0, 0.4, 0, Math.PI / 2)); }
const farol = (x, y, z) => grupo(pieza(cajaR(0.12, 0.62, 0.05, 0.02), M.mate(C.negro), x, y + 0.2, z), pieza(cajaR(0.05, 0.05, 0.36, 0.015), M.mate(C.negro), x, y + 0.42, z + 0.18), pieza(cil(0.1, 0.15, 0.42, 6), M.luz('#FFDCA8', 1.5), x, y + 0.08, z + 0.34), pieza(cil(0.04, 0.2, 0.16, 6), M.mate(C.negro), x, y + 0.36, z + 0.34), pieza(cil(0.14, 0.11, 0.05, 6), M.mate(C.negro), x, y - 0.14, z + 0.34));

let mReflejo;
function reflejo() {
  mReflejo ||= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, map: lienzo(256, 256, (x) => { x.clearRect(0, 0, 256, 256); x.fillStyle = 'rgba(235,235,245,.045)'; x.fillRect(0, 0, 256, 256); const f = (a, w, o) => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, `rgba(255,255,255,${o})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + w, 0); x.lineTo(a + w - 80, 256); x.lineTo(a - 80, 256); x.fill(); }; f(104, 40, 0.13); f(236, 52, 0.07); }) });
  return mReflejo;
}

// ---------- Fachada ----------
/** Balcón francés con luz adentro */
function balcon(x, y, ancho = 1.9, alto = 3.0, encendida = true) {
  const g = grupo(), hierro = M.mate(C.negro, { roughness: 0.5, metalness: 0.4 });
  g.add(marco(ancho, alto, 0.17, yeso(), x, y + alto / 2, 0.02, 0.1), pieza(new THREE.PlaneGeometry(ancho, alto), encendida ? M.luz('#E3A95E', 0.85) : M.brillo('#2B2F38', 0.1), x, y + alto / 2, 0.03));
  [-1, 1].forEach(l => g.add(pieza(cajaR(ancho * 0.3, alto, 0.02, 0.01, 1), M.luz('#DDBB8A', 0.4), x + l * ancho * 0.34, y + alto / 2, 0.045)));
  g.add(pieza(cajaR(0.09, alto, 0.06, 0.01, 1), yeso(), x, y + alto / 2, 0.07), [0.33, 0.72].map(k => pieza(cajaR(ancho, 0.055, 0.05, 0.01, 1), yeso(), x, y + alto * k, 0.07)), pieza(cajaR(ancho + 0.7, 0.16, 0.24, 0.03), yeso(), x, y + alto + 0.32, 0.1), pieza(cajaR(ancho + 0.7, 0.14, 0.62, 0.03), yeso(), x, y - 0.1, 0.28));
  g.add([0.02, 0.86].map(h => pieza(cajaR(ancho + 0.6, 0.05, 0.05, 0.01, 1), hierro, x, y + h + 0.05, 0.54)), Array.from({ length: 15 }, (_, i) => pieza(cil(0.014, 0.014, 0.85, 5), hierro, x - (ancho + 0.5) / 2 + i * (ancho + 0.5) / 14, y + 0.48, 0.54)), Array.from({ length: 4 }, (_, i) => pieza(new THREE.TorusGeometry(0.15, 0.013, 5, 20), hierro, x + (i - 1.5) * (ancho + 0.5) / 4, y + 0.5, 0.54)));
  return g;
}
export function crearFachada(crear) {
  const g = grupo(), W = 9.4, v = laca(), est = grupo(), poli = (ps) => new THREE.Shape(ps.map(p => new THREE.Vector2(...p)));
  // Planta baja de madera laqueada, con huecos de aparador y puerta
  const s = poli([[-W / 2, 0], [W / 2, 0], [W / 2, 5.75], [-W / 2, 5.75]]), hueco = (x, y, w, h) => s.holes.push(new THREE.Path([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]].map(p => new THREE.Vector2(...p))));
  hueco(-1.75, 3.1, 4.5, 3.5); hueco(2.55, 2.5, 2.3, 4.98);
  est.add(pieza(new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false }), v, 0, 0, -0.35));
  est.add(marco(4.5, 3.5, 0.13, v, -1.75, 3.1, 0, 0.1), marco(2.3, 4.98, 0.13, v, 2.55, 2.5, 0, 0.1), marco(4.5, 3.5, 0.016, oro(), -1.75, 3.1, 0.12, 0.02));
  // Pilastras, zócalo y tableros
  [-4.42, 0.97, 4.42].forEach(x => { est.add(pieza(cajaR(0.56, 5.3, 0.2, 0.02), v, x, 3.05, 0.1), tablero(0.36, 3.9, v, x, 3.2, 0.2), pieza(cajaR(0.68, 0.62, 0.32, 0.03), v, x, 0.32, 0.12), pieza(cajaR(0.7, 0.2, 0.32, 0.03), v, x, 5.6, 0.12), pieza(cajaR(0.6, 0.03, 0.24, 0.01, 1), oro(), x, 5.44, 0.12)); });
  [-3.2, -1.75, -0.3].forEach(x => est.add(tablero(1.24, 0.72, v, x, 0.75, 0)));
  est.add(pieza(cajaR(4.9, 0.12, 0.62, 0.03), marmol(), -1.75, 1.3, 0.12), pieza(cajaR(W + 0.1, 0.16, 0.5, 0.02), M.mate('#4B4442', { roughness: 0.7 }), 0, 0.06, 0.12));
  // Friso con el nombre, cornisas
  est.add(pieza(cajaR(W + 0.06, 1.42, 0.3, 0.02), v, 0, 6.4, 0.02), pieza(cajaR(W + 0.5, 0.16, 0.62, 0.04), v, 0, 7.2, 0.16), pieza(cajaR(W + 0.36, 0.12, 0.46, 0.03), v, 0, 7.06, 0.12), pieza(cajaR(W + 0.34, 0.035, 0.5, 0.01, 1), oro(), 0, 7.3, 0.17), pieza(cajaR(W + 0.2, 0.07, 0.4, 0.02), v, 0, 5.74, 0.1));
  est.add(marco(W - 0.5, 1.0, 0.014, oro(), 0, 6.38, 0.17, 0.012));
  // Piso alto de piedra
  const muro = poli([[-W / 2, 7.2], [W / 2, 7.2], [W / 2, 12.3], [-W / 2, 12.3]]); est.add(pieza(new THREE.ExtrudeGeometry(muro, { depth: 0.3, bevelEnabled: false }), piedra(), 0, 0, -0.3));
  est.add(balcon(-2.35, 7.75), balcon(2.35, 7.75), pieza(cajaR(W + 0.5, 0.3, 0.7, 0.04), yeso(), 0, 12.35, 0.1), pieza(cajaR(W + 0.25, 0.16, 0.45, 0.03), yeso(), 0, 12.1, 0.05), Array.from({ length: 24 }, (_, i) => pieza(cajaR(0.16, 0.18, 0.2, 0.01, 1), yeso(), -W / 2 + 0.25 + i * (W - 0.5) / 23, 11.95, 0.1)));
  // Interior del aparador
  est.add(pieza(new THREE.BoxGeometry(4.9, 3.9, 0.05), nogal(), -1.75, 3.1, -2.2), pieza(new THREE.BoxGeometry(4.6, 0.1, 2.0), marmol(), -1.75, 1.42, -1.2), pieza(new THREE.BoxGeometry(0.05, 3.7, 2), nogal(), -4.05, 3.1, -1.25), pieza(new THREE.BoxGeometry(0.05, 3.7, 2), nogal(), 0.55, 3.1, -1.25), pieza(new THREE.BoxGeometry(4.6, 0.05, 2), M.luz('#FFD9A6', 0.7), -1.75, 4.86, -1.25), pieza(cajaR(4.3, 0.06, 0.9, 0.02), M.vidrio(0.3), -1.75, 3.2, -1.7), pieza(cajaR(4.3, 0.04, 0.03, 0.01, 1), oro(), -1.75, 3.2, -1.25));
  // Toldo liso
  const tela = M.mate('#E9DFD1', { side: THREE.DoubleSide, roughness: 0.95 }), xt = -1.75, wt = 5.0;
  est.add(pieza(superficie(1, 6, (u, k) => [xt - wt / 2 + u * wt, 5.55 - k * 0.72, 0.15 + k * 1.35]), tela), pieza(new THREE.PlaneGeometry(wt, 0.32), tela, xt, 4.67, 1.5), pieza(new THREE.PlaneGeometry(wt, 0.035), M.mate(C.vinoC, { side: THREE.DoubleSide }), xt, 4.56, 1.506), [-1, 1].map(l => pieza(new THREE.ShapeGeometry(poli([[0, 5.55], [0, 4.83], [1.35, 4.83]])), tela, xt + l * wt / 2, 0, 0.15, 0, -Math.PI / 2)));
  // Placa junto a la puerta, faroles, plantas
  est.add(farol(-4.42, 4.35, 0.22), farol(0.97, 4.35, 0.22), farol(4.42, 4.35, 0.22), poner(planta(1.12, 'cono'), 1.02, 0, 1.25), poner(planta(1.12, 'cono'), 4.12, 0, 1.25), poner(planta(0.9), -3.75, 0, 1.1));
  est.add(poner(planta(0.9), -0.25, 0, 1.1));
  g.add(fusionar(est));
  const nom = poner(letrero('Dolce.vida', 6.4, 1.05, { px: 205, fondo: null, luz: 0.75 }), 0, 6.36, 0.16); g.add(nom);
  const vid = pieza(new THREE.PlaneGeometry(4.5, 3.5), reflejo(), -1.75, 3.1, -0.05); vid.renderOrder = 4; g.add(vid);
  // Puertas de cristal
  const puerta = (l) => { const p = grupo(), h = 4.94, w = 1.14, cx = l * w / 2, sh = poli([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]); sh.holes.push(new THREE.Path([[-0.38, -1.2], [0.38, -1.2], [0.38, 2.22], [-0.38, 2.22]].map(q => new THREE.Vector2(...q)))); p.add(pieza(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }), v, cx, 0, -0.05), marco(0.76, 3.42, 0.012, oro(), cx, 0.51, 0.05, 0.015), tablero(0.72, 0.78, v, cx, -1.83, 0.05), pieza(cil(0.026, 0.026, 1.15, 12), oro(), l * (w - 0.1), -0.05, 0.15), [-0.5, 0.42].map(y => pieza(cil(0.018, 0.018, 0.12, 8), oro(), l * (w - 0.1), y, 0.1, Math.PI / 2))); const f = fusionar(p), c = pieza(new THREE.PlaneGeometry(0.76, 3.42), reflejo(), cx, 0.51, 0); f.add(c); return f; };
  const pi = puerta(1), pd = puerta(-1); pi.position.set(1.41, 2.5, -0.12); pd.position.set(3.69, 2.5, -0.12); g.add(pi, pd);
  const carta = poner(letrero('Abierto', 0.62, 0.28, { px: 40, fondo: '#F3EADC', color: C.vino, grueso: 0.02 }), 0.57, 1.0, 0.08); pi.add(carta);
  const brillo = pieza(new THREE.PlaneGeometry(2.4, 5), M.luz('#E9B878', 0.8), 2.55, 2.5, -0.9); g.add(brillo);
  [['pastel-red-velvet', -2.95, 0.92, 'entero'], ['cupcake-red-velvet', -1.45, 0.66, 'pieza'], ['cheesecake', -0.25, 0.74, 'entero']].forEach(([id, x, sc, f]) => { const o = crear(id, f, {}); poner(o, x, 1.48, -1.0, -0.3, sc); g.add(o); });
  // Calle: adoquín, banqueta y edificios vecinos
  const calle = grupo(), pinta = (rel) => (x) => { const r = azar(3); x.fillStyle = rel ? '#303030' : '#57504E'; x.fillRect(0, 0, 512, 512); for (let f = 0; f < 10; f++) for (let c = -1; c < 7; c++) { x.fillStyle = rel ? '#BDBDBD' : `hsl(${18 + r() * 14},${5 + r() * 5}%,${44 + r() * 14}%)`; x.beginPath(); x.roundRect(c * 85.3 + (f % 2) * 42 + 3, f * 51.2 + 3, 79, 45, 9); x.fill(); } };
  const piso = pieza(new THREE.PlaneGeometry(70, 34), new THREE.MeshStandardMaterial({ map: lienzo(512, 512, pinta(0), { repite: [15, 7] }), bumpMap: lienzo(512, 512, pinta(1), { repite: [15, 7], color: false }), bumpScale: 1.5, roughness: 0.62 }), 0, -0.02, 14, -Math.PI / 2); piso.receiveShadow = true;
  const edificio = (x, w, h, z, c) => { const m = c || piedra(), sh = poli([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]]), e = grupo(pieza(new THREE.ExtrudeGeometry(sh, { depth: 2, bevelEnabled: false }), m, x, 0, z - 2), pieza(cajaR(w + 0.4, 0.3, 0.6, 0.04), yeso(), x, h, z), pieza(cajaR(w + 0.1, 0.18, 0.3, 0.03), yeso(), x, 5.6, z)); const n = Math.max(1, Math.round(w / 2.7)); for (let i = 0; i < n; i++) { const bx = x - w / 2 + (i + 0.5) * w / n; const b = balcon(0, 0, 1.4, 2.7, (i + Math.round(h)) % 2 === 0); b.position.set(bx, 6.5, z); e.add(b); e.add(marco(1.5, 3.2, 0.14, yeso(), bx, 2.6, z, 0.08), pieza(new THREE.PlaneGeometry(1.5, 3.2), (i % 2) ? M.brillo('#2B2F38', 0.1) : M.luz('#C08F55', 0.4), bx, 2.6, z + 0.01)); } return e; };
  calle.add(edificio(-8.6, 7.4, 11.2, -0.5), edificio(8.8, 7.8, 11.8, -0.5, M.mate('#C9B9A8', { roughness: 0.95 })), edificio(-16.4, 7.8, 12.6, -0.9, M.mate('#B8A79A', { roughness: 0.95 })), edificio(16.8, 7.8, 10.6, -0.9), pieza(cajaR(60, 0.18, 3.8, 0.05), M.mate('#A39A92', { roughness: 0.9 }), 0, -0.05, 1.5));
  [-7.2, 7.6].forEach(x => calle.add(poner(planta(1.5), x, 0, 1.4), grupo(pieza(cil(0.06, 0.1, 5.6, 10), M.mate(C.negro), x * 1.55, 2.8, 2.6), pieza(bola(0.3, 20, 16), M.luz('#FFE0B2', 1.4), x * 1.55, 5.85, 2.6), pieza(cil(0.05, 0.3, 0.22, 12), M.mate(C.negro), x * 1.55, 6.2, 2.6))));
  g.add(fusionar(calle), piso); g.position.z = FACHADA_Z;
  return { grupo: g, brillo, puertas: [pi, pd], puertaX: 2.55, zona: pieza(new THREE.PlaneGeometry(2.6, 5.1), new THREE.MeshBasicMaterial({ visible: false }), 2.55, 2.5, FACHADA_Z + 0.3) };
}

// ---------- Vitrinas ----------
const FILAS_Y = { 1: [4.6], 2: [6.15, 2.95] };
export function crearVitrina(sec, x0, crear) {
  const g = grupo(), W = 6.3, H = 7.1, y0 = 2.0, cy = y0 + H / 2, est = grupo(), n = nogal();
  // mueble de nogal con filos de latón
  est.add([-1, 1].map(l => pieza(cajaR(0.26, H + 0.3, 2.9, 0.02), n, l * (W / 2 + 0.13), cy, 0)), pieza(cajaR(W + 0.52, 0.26, 2.9, 0.02), n, 0, y0 + H + 0.13, 0), pieza(cajaR(W + 0.9, 0.2, 3.2, 0.03), n, 0, y0 + H + 0.36, 0), pieza(cajaR(W + 0.7, 0.03, 3.05, 0.01, 1), oro(), 0, y0 + H + 0.25, 0));
  est.add(marco(W, H, 0.03, oro(), 0, cy, 1.42, 0.05));
  const fondo = lienzo(64, 256, (x) => { const d = x.createLinearGradient(0, 0, 0, 256); [['#8C6248', 0], ['#4A2C20', 0.27], ['#8C6248', 0.33], ['#4A2C20', 0.6], ['#8C6248', 0.66], ['#3D241A', 1]].forEach(([c, p]) => d.addColorStop(p, c)); x.fillStyle = d; x.fillRect(0, 0, 64, 256); const r = azar(5); for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(20,8,4,${r() * 0.14})`; x.fillRect(r() * 64, 0, 0.6 + r() * 1.4, 256); } });
  const pf = pieza(new THREE.PlaneGeometry(W, H), brilla(new THREE.MeshStandardMaterial({ map: fondo, emissiveMap: fondo, emissive: '#fff', emissiveIntensity: 0.22, roughness: 0.85 })), 0, cy, -1.3); pf.receiveShadow = true; g.add(pf);
  const FY = FILAS_Y[sec.filas.length]; FY.forEach(y => est.add(pieza(cajaR(W, 0.08, 2.6, 0.02), marmol(), 0, y - 0.05, -0.02), pieza(cajaR(W, 0.1, 0.025, 0.01, 1), oro(), 0, y - 0.05, 1.29)));
  if (FY.length > 1) est.add(pieza(cajaR(W, 0.86, 0.06, 0.01), n, 0, 2.44, 1.27)); // frente de madera donde va el nombre de los de abajo
  // mostrador
  est.add(pieza(cajaR(W + 1.0, 0.16, 3.6, 0.03), marmol(), 0, 1.7, 0), pieza(cajaR(W + 0.76, 1.62, 3.2, 0.02), laca(), 0, 0.8, 0), pieza(cajaR(W + 0.8, 0.12, 3.26, 0.02), oro(), 0, 0.09, 0)); for (let i = 0; i < 4; i++) est.add(tablero(1.5, 1.05, laca(), -2.6 + i * 1.733, 0.88, 1.6));
  est.add(poner(letrero(sec.nombre, 3.5, 0.72, { px: 112 }), 0, 10.12, 0.9), [-1.3, 1.3].map(x => pieza(cil(0.02, 0.02, 0.4, 8), oro(), x, 9.66, 0.9)));
  g.add(fusionar(est));
  const vid = pieza(new THREE.PlaneGeometry(W, H), reflejo(), 0, cy, 1.45); vid.renderOrder = 4; g.add(vid);
  const items = [];
  sec.filas.forEach((fila, f) => fila.forEach((id, i) => {
    const p = PRODUCTOS[id], x = fila.length === 1 ? 0 : (i ? 1.56 : -1.56), y = FY[f], ent = !!p.entero || !!p.disenos || p.modelo === 'brownies';
    const m = crear(p.modelo, ent ? 'entero' : 'pieza', {}), s = (p.escala || 0.94) * (fila.length === 1 ? 1.1 : p.disenos ? 0.68 : 1), base = grupo(m); m.rotation.y = -0.3; poner(base, x, y, 0.05, 0, s); g.add(base);
    // el nombre va grabado bajo la repisa, sin cartel que tape nada
    const tag = lienzo(640, 200, (c, w) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(25,8,6,.85)'; c.shadowBlur = 10; let px = 74; c.font = serif(px); while (c.measureText(p.nombre).width > w - 24) c.font = serif(--px); c.fillStyle = '#FFF6E8'; c.fillText(p.nombre, w / 2, 58); c.font = sans(52, 500); c.fillStyle = '#EBCB92'; c.fillText((p.varia ? 'desde ' : '') + dinero(p.desde), w / 2, 144); });
    const e = pieza(new THREE.PlaneGeometry(2.72, 0.85), new THREE.MeshBasicMaterial({ map: tag, transparent: true, toneMapped: false }), x, y - 0.56, 1.5); e.renderOrder = 6; g.add(e);
    const zona = pieza(new THREE.BoxGeometry(fila.length === 1 ? 4 : 2.9, 3, 1.2), new THREE.MeshBasicMaterial({ visible: false }), x, y + 0.45, 1); zona.userData.id = id; g.add(zona);
    items.push({ id, base, modelo: m, zona, etiqueta: e, x: x0 + x, y, z: 0.05, s });
  }));
  g.position.x = x0; return { grupo: g, items };
}

// ---------- Local ----------
export function crearLocal() {
  const g = grupo(), x0 = -12, x1 = 54 + MAS, L = x1 - x0, cx = (x0 + x1) / 2, mu = M.mate('#D8CBBB', { roughness: 0.92 }), est = grupo();
  const pared = pieza(new THREE.PlaneGeometry(L, 24), mu, cx, 12, -2.4); pared.receiveShadow = true;
  const losa = lienzo(1024, 1024, (x) => { const a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = b.width = a.height = b.height = 512; vetas('#E6DED3', '110,96,90', 9, 31, 0.7)(a.getContext('2d'), 512, 512); vetas('#8D7F78', '235,225,215', 9, 77, 0.6)(b.getContext('2d'), 512, 512); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.drawImage((i + j) % 2 ? a : b, i * 512, j * 512); x.strokeStyle = 'rgba(60,45,40,.4)'; x.lineWidth = 3; x.strokeRect(i * 512, j * 512, 512, 512); } }, { repite: [L / 4, 7.6] });
  const piso = pieza(new THREE.PlaneGeometry(L, 30.5), new THREE.MeshPhysicalMaterial({ map: losa, roughness: 0.28, clearcoat: 0.4, clearcoatRoughness: 0.2 }), cx, 0, 12, -Math.PI / 2); piso.receiveShadow = true;
  est.add(pieza(cajaR(L, 2.5, 0.12, 0.02), laca(), cx, 1.25, -2.32), pieza(cajaR(L, 0.1, 0.26, 0.02), laca(), cx, 2.55, -2.26), pieza(cajaR(L, 0.025, 0.28, 0.01, 1), oro(), cx, 2.62, -2.26), pieza(cajaR(L, 0.32, 0.22, 0.02), laca(), cx, 0.16, -2.26));
  for (let x = x0 + 1; x < x1; x += 2) est.add(tablero(1.66, 1.7, laca(), x, 1.42, -2.26));
  // molduras de yeso arriba
  for (let x = x0 + 2; x < x1; x += 4) est.add(marco(3.4, 9.2, 0.045, mu, x, 8.0, -2.4, 0.03), marco(3.12, 8.92, 0.018, mu, x, 8.0, -2.4, 0.03));
  est.add(pieza(cajaR(L, 0.35, 0.5, 0.05), mu, cx, 13.4, -2.2));
  const repisa = (x, y, w) => est.add(pieza(cajaR(w, 0.1, 0.8, 0.02), nogal(), x, y, -1.95), [-1, 1].map(l => pieza(cajaR(0.03, 0.34, 0.5, 0.01, 1), oro(), x + l * w * 0.4, y - 0.2, -2.1)));
  const tarro = (x, y, c, h = 0.8, gr = 0.07) => { const r = azar(Math.round(x * 13)), z = -1.95; est.add(pieza(torno([[0.001, 0], [0.31, 0], [0.33, 0.04], [0.33, h * 0.86], [0.27, h * 0.94]], 28), M.vidrio(0.2), x, y, z), pieza(cil(0.29, 0.29, 0.09, 28), nogal(), x, y + h, z), pieza(cil(0.05, 0.07, 0.08, 14), oro(), x, y + h + 0.08, z)); for (let i = 0; i < 46; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.25; est.add(pieza(bola(gr, 7, 5), M.mate(c[i % c.length], { roughness: 0.5 }), x + Math.cos(a) * d, y + 0.08 + (i / 46) * h * 0.62, z + Math.sin(a) * d, r(), r(), 0, [1, 0.75, 1.2])); } };
  [4.5, 6.8].forEach((y, f) => [-3.0, 3.0].forEach(x => repisa(X.decora + x, y, 2.7)));
  const tonos = [['#8A5A3A', '#A87148'], ['#EFE6D8', '#E3D3BD'], ['#4A2A1E', '#5E382A'], ['#C9A15F', '#E0BF86'], ['#9C5A62', '#C48C8C'], ['#6E4630', '#8A5A3A']];
  [-3.8, -3.0, -2.2, 2.2, 3.0, 3.8].forEach((d, i) => { tarro(X.decora + d, 6.85, tonos[i]); tarro(X.decora + d, 4.55, tonos[(i + 3) % 6], 0.72); });
  est.add(poner(letrero('Empaque', 2.6, 0.6, { px: 88 }), X.empaca, 9.3, -2.2));
  // rollos de listón de seda
  LISTONES.forEach((l, i) => { const x = X.empaca - 2.7 + i * 1.8, m = M.mate(l.c, { roughness: 0.38, side: THREE.DoubleSide }); est.add(pieza(cil(0.5, 0.5, 0.8, 40), m, x, 6.9, -1.7, 0, 0, Math.PI / 2), [-0.43, 0.43].map(d => pieza(cil(0.62, 0.62, 0.05, 40), nogal(), x + d, 6.9, -1.7, 0, 0, Math.PI / 2)), pieza(superficie(3, 24, (u, v) => [(0.5 - u) * -0.6, -v * 1.6 - 0.1, 0.5 + Math.sin(v * 5) * 0.05 - v * 0.14]), m, x, 6.9, -1.7)); });
  est.add(pieza(cil(0.045, 0.045, 7.6, 12), oro(), X.empaca, 6.9, -1.7, 0, 0, Math.PI / 2));
  [...SECCIONES.map((_, i) => 4.2 + i * 8.4), 33.5 + MAS, 43.5 + MAS].forEach((x, i) => est.add(poner(planta(1.5, i % 2 ? 'cono' : 'bola'), x, 0, -0.9)));
  [-4.2, ...SECCIONES.map((_, i) => 4.2 + i * 8.4), 33.5 + MAS, 43.5 + MAS].forEach(x => est.add(poner(lampara(5), x, 8.8, 1.2)));
  g.add(pared, piso, fusionar(est)); return g;
}

/** Mesa larga de mármol por donde avanza el pedido */
export function crearBanda() {
  const g = grupo(), a = -14, b = X.entrega - 1.9, L = b - a, cx = (a + b) / 2, y = BANDA.y, z = BANDA.z, est = grupo();
  const cinta = pieza(new THREE.PlaneGeometry(L, 3.1), marmol([L / 5, 0.62], 0.16), cx, y, z, -Math.PI / 2); cinta.receiveShadow = true;
  est.add([-1, 1].map(l => pieza(cajaR(L + 0.2, 0.22, 0.1, 0.03), M.mate('#E9E3DA', { roughness: 0.22 }), cx, y - 0.105, z + l * 1.53)), pieza(cajaR(0.1, 0.22, 3.1, 0.03), M.mate('#E9E3DA', { roughness: 0.22 }), b, y - 0.105, z), pieza(cajaR(L, 0.035, 3.12, 0.01, 1), oro(), cx, y - 0.24, z), pieza(cajaR(L, y - 0.26, 2.7, 0.02), laca(), cx, (y - 0.26) / 2, z), pieza(cajaR(L, 0.1, 2.76, 0.02), oro(), cx, 0.05, z));
  for (let x = a + 1.2; x < b - 1; x += 2.2) est.add(tablero(1.8, 0.66, laca(), x, 0.56, z + 1.35));
  const filetes = grupo([-1, 1].map(l => pieza(new THREE.PlaneGeometry(L, 0.022), oro(), cx, y + 0.004, z + l * 1.3, -Math.PI / 2)));
  g.add(cinta, fusionar(est), fusionar(filetes, { sombra: false })); return { grupo: g, avanza: () => {} };
}

// ---------- Estaciones ----------
export function crearMedidor() {
  const g = grupo(), z = BANDA.z, y = BANDA.y, est = grupo();
  [-1, 1].forEach(l => est.add(pieza(cil(0.055, 0.055, 4.1, 18), oro(), l * 2.15, y + 2.05, z - 1.2), pieza(cil(0.2, 0.24, 0.1, 28), oro(), l * 2.15, y + 0.05, z - 1.2), pieza(bola(0.1), oro(), l * 2.15, y + 4.14, z - 1.2)));
  est.add(pieza(cil(0.035, 0.035, 4.3, 12), oro(), 0, y + 4.0, z - 1.2, 0, 0, Math.PI / 2)); for (let i = 0; i < 16; i++) est.add(pieza(cajaR(i % 5 ? 0.12 : 0.26, 0.018, 0.018, 0.005, 1), oro(), -2.0 + (i % 5 ? 0 : 0.07), y + 0.3 + i * 0.22, z - 1.2));
  g.add(fusionar(est)); const barra = grupo(pieza(cil(0.022, 0.022, 4.2, 10), M.luz('#FFD9A0', 2.0), 0, 0, 0, 0, 0, Math.PI / 2)); barra.add(pieza(new THREE.PlaneGeometry(4.1, 2.5), new THREE.MeshBasicMaterial({ color: '#E9BE84', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 1.25, -Math.PI / 2)); barra.position.set(0, 4.7, z - 1.2); barra.visible = false; g.add(barra);
  g.position.x = X.tamano; return { grupo: g, barra };
}
/** Brazo de latón con manga pastelera */
export function crearDuya() {
  const g = grupo(), z = BANDA.z, est = grupo(pieza(cil(0.07, 0.07, 11, 16), oro(), 0, 9.6, z, 0, 0, Math.PI / 2), [-5.4, 5.4].map(x => pieza(cil(0.07, 0.07, 5, 14), oro(), x, 12, z))); g.add(fusionar(est));
  const tela = new THREE.MeshPhysicalMaterial({ color: '#F1E9DC', roughness: 0.75, sheen: 0.5 });
  const cab = grupo(pieza(cil(0.05, 0.05, 8, 14), oro(), 0, 5.8, 0), pieza(cil(0.3, 0.36, 0.2, 32), oro(), 0, 1.72, 0), pieza(cil(0.14, 0.3, 0.2, 32), oro(), 0, 1.92, 0), pieza(superficie(40, 22, (u, v) => { const a = u * TAU, r = lerp(0.1, 0.5, Math.pow(v, 0.8)) * (1 + 0.035 * Math.sin(a * 9 + v * 7) * v) * (v > 0.92 ? 1 - (v - 0.92) * 3 : 1); return [Math.cos(a) * r, 0.34 + v * 1.3, Math.sin(a) * r]; }, true), tela), pieza(torno([[0.045, 0], [0.08, 0.08], [0.13, 0.34], [0.14, 0.42]], 20), M.metal('#CFC7BC', 0.2)));
  const f = fusionar(cab); f.position.set(0, 5.4, z); g.add(f); g.position.x = X.decora; return { grupo: g, cabeza: f };
}

/** Camioneta de reparto; la caja entra por atrás (lado izquierdo) */
export function crearCamioneta() {
  const g = grupo(), ro = vez('pintura', () => new THREE.MeshPhysicalMaterial({ color: C.vino, metalness: 0.25, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 })), ne = M.mate('#1C1819', { roughness: 0.55 }), vi = M.brillo('#2A3138', 0.02), est = grupo(), y = 0.75;
  est.add(pieza(cajaR(4.1, 0.2, 3.3, 0.06), M.mate('#8E8178'), 0, y + 0.1, 0), pieza(cajaR(4.2, 0.2, 3.4, 0.1), ro, 0, y + 3.95, 0), pieza(cajaR(4.1, 3.9, 0.14, 0.07), ro, 0, y + 2.05, 1.62), pieza(cajaR(4.1, 3.9, 0.14, 0.07), ro, 0, y + 2.05, -1.62), pieza(cajaR(0.2, 3.9, 3.3, 0.06), M.mate('#D9CDBE'), 2.0, y + 2.05, 0), [1, -1].map(l => pieza(cajaR(3.9, 3.6, 0.02, 0.01, 1), M.mate('#D9CDBE'), 0, y + 2.05, l * 1.54)));
  est.add(pieza(cajaR(4.1, 0.035, 0.03, 0.01, 1), oro(), 0, y + 1.05, 1.7), pieza(cajaR(4.14, 0.3, 0.06, 0.02), ne, 0, y + 0.08, 1.68));
  const lat = new THREE.Shape(); lat.moveTo(0, 0); lat.lineTo(2.35, 0); lat.quadraticCurveTo(2.55, 0, 2.55, 0.2); lat.lineTo(2.5, 1.1); lat.quadraticCurveTo(2.46, 1.38, 2.2, 1.48); lat.lineTo(1.85, 1.62); lat.lineTo(0.95, 3.1); lat.quadraticCurveTo(0.8, 3.32, 0.55, 3.36); lat.lineTo(0, 3.42);
  est.add(pieza(new THREE.ExtrudeGeometry(lat, { depth: 2.9, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 4 }), ro, 2.15, y, -1.45));
  const ven = new THREE.Shape([[0.12, 1.75], [1.55, 1.75], [0.78, 3.02], [0.12, 3.08]].map(p => new THREE.Vector2(...p))); est.add([1, -1].map(l => pieza(new THREE.ExtrudeGeometry(ven, { depth: 0.02, bevelEnabled: false }), vi, 2.15, y, l > 0 ? 1.55 : -1.57)), pieza(new THREE.PlaneGeometry(2.6, 1.72), vi, 3.64, y + 2.4, 0, 0, Math.PI / 2, 0).rotateX(-0.545));
  est.add(pieza(cajaR(0.26, 0.05, 0.05, 0.02), oro(), 2.5, y + 1.35, 1.58), pieza(cajaR(0.3, 0.28, 3.1, 0.08), ne, 4.68, y + 0.12, 0), pieza(cajaR(0.06, 0.34, 1.3, 0.03), ne, 4.76, y + 0.62, 0), [-1, 1].map(l => pieza(cajaR(0.08, 0.22, 0.52, 0.05), M.luz('#FFF1D2', 1.4), 4.74, y + 0.95, l * 1.1)), [-1, 1].map(l => pieza(cajaR(0.3, 0.26, 0.2, 0.06), ne, 3.7, y + 1.8, l * 1.72)));
  [-1.25, 3.05].forEach(x => [-1, 1].forEach(l => est.add(pieza(cil(0.84, 0.84, 0.12, 32), ne, x, 0.8, l * 1.62, Math.PI / 2))));
  g.add(fusionar(est)); g.add(poner(letrero('Dolce.vida', 3.2, 0.9, { px: 140, fondo: null, luz: 0.5 }), 0, y + 2.55, 1.68));
  const ruedas = [-1.25, 3.05].flatMap(x => [-1, 1].map(l => { const w = fusionar(grupo(pieza(new THREE.TorusGeometry(0.54, 0.17, 14, 36), ne), pieza(cil(0.42, 0.42, 0.2, 32), M.metal('#8F8A86', 0.3), 0, 0, 0, Math.PI / 2), Array.from({ length: 6 }, (_, i) => pieza(cajaR(0.34, 0.08, 0.05, 0.02), M.metal('#C9C4BE', 0.2), Math.cos(i * TAU / 6) * 0.2, Math.sin(i * TAU / 6) * 0.2, l * 0.11, 0, 0, i * TAU / 6)), pieza(cil(0.08, 0.08, 0.26, 16), oro(), 0, 0, 0, Math.PI / 2))); w.position.set(x, 0.7, l * 1.66); g.add(w); return w; }));
  const pu = [-1, 1].map(l => { const p = grupo(fusionar(grupo(pieza(cajaR(0.12, 3.7, 1.6, 0.04), ro, 0, 0, -l * 0.8), pieza(cajaR(0.04, 1.1, 1.0, 0.05), vi, -0.06, 0.95, -l * 0.8), pieza(cajaR(0.08, 0.4, 0.05, 0.02), oro(), -0.09, -0.2, -l * 1.45)))); p.position.set(-2.08, y + 2.05, l * 1.62); p.rotation.y = l * 1.95; g.add(p); return p; });
  return { grupo: g, ruedas, puertas: pu };
}
/** Mostrador para recoger en persona */
export function crearRecoger() {
  const g = grupo(pieza(cajaR(4.4, 1.15, 3, 0.03), laca(), 0, 0.6, 0), pieza(cajaR(4.8, 0.14, 3.4, 0.03), marmol(), 0, 1.23, 0), pieza(cajaR(4.46, 0.1, 3.06, 0.02), oro(), 0, 0.06, 0), [-1.4, 0, 1.4].map(x => tablero(1.2, 0.75, laca(), x, 0.66, 1.5)), [-2.2, 2.2].map(x => pieza(cil(0.05, 0.05, 5.2, 14), oro(), x, 3.8, -1.2)), pieza(cil(0.05, 0.05, 4.4, 14), oro(), 0, 6.35, -1.2, 0, 0, Math.PI / 2), poner(letrero('Recoger aquí', 3.2, 0.72, { px: 104 }), 0, 5.75, -1.15), poner(planta(0.62), -1.7, 1.3, -0.7));
  g.add(poner(grupo(pieza(torno([[0.4, 0], [0.38, 0.05], [0.33, 0.22], [0.12, 0.34], [0.001, 0.36]], 30), M.metal('#D7B076', 0.16)), pieza(bola(0.06), oro(), 0, 0.4, 0), pieza(cil(0.45, 0.45, 0.05, 30), nogal(), 0, 0, 0)), 1.75, 1.33, 0.95)); return fusionar(g);
}
export function crearCalleEntrega() {
  const g = grupo(), est = grupo(), x0 = 54 + MAS, r = azar(77);
  const camino = pieza(new THREE.PlaneGeometry(64, 13), M.mate('#5C5655', { roughness: 0.85 }), x0 + 32, -0.02, 4, -Math.PI / 2), acera = pieza(cajaR(64, 0.2, 4.4, 0.04), M.mate('#A79D93', { roughness: 0.92 }), x0 + 32, 0, -4.6); camino.receiveShadow = acera.receiveShadow = true;
  const lejos = pieza(new THREE.PlaneGeometry(64, 20), M.mate('#6A6361', { roughness: 0.9 }), x0 + 32, -0.03, 20, -Math.PI / 2);
  for (let i = 0; i < 16; i++) est.add(pieza(cajaR(1.8, 0.02, 0.14, 0.005, 1), M.mate('#D8CFC2'), x0 + 2 + i * 4, 0, 6.9));
  est.add(pieza(cajaR(0.5, 14, 4, 0.03), laca(), x0, 7, -1.6), pieza(cajaR(0.56, 0.05, 4.1, 0.01), oro(), x0, 9.6, -1.6));
  for (let i = 0; i < 7; i++) { const w = 7, x = x0 + 4 + i * w, h = 9 + r() * 4, m = [piedra(), M.mate('#C3B3A3', { roughness: 0.95 }), M.mate('#AD9C90', { roughness: 0.95 })][i % 3]; const sh = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(p => new THREE.Vector2(...p))); est.add(pieza(new THREE.ExtrudeGeometry(sh, { depth: 2, bevelEnabled: false }), m, x, 0, -9), pieza(cajaR(w + 0.3, 0.26, 0.6, 0.03), yeso(), x, h, -7), pieza(cajaR(w, 0.14, 0.3, 0.02), yeso(), x, 4.4, -7)); [-1.75, 1.75].forEach((d, k) => { const b = balcon(0, 0, 1.3, 2.3, r() > 0.4); b.position.set(x + d, 5.2, -7); est.add(b, marco(1.4, 2.7, 0.12, yeso(), x + d, 2.1, -7, 0.08), pieza(new THREE.PlaneGeometry(1.4, 2.7), k ^ (i % 2) ? M.luz('#C9975A', 0.45) : M.brillo('#2B2F38', 0.1), x + d, 2.1, -6.98)); }); if (i % 2) est.add(poner(planta(1.7, 'cono'), x + 3.4, 0.05, -4.4)); else est.add(pieza(cil(0.06, 0.1, 5, 10), M.mate(C.negro), x + 3.4, 2.5, -3.6), pieza(bola(0.28, 18, 14), M.luz('#FFE0B2', 1.4), x + 3.4, 5.2, -3.6)); }
  g.add(camino, lejos, acera, fusionar(est, { sombra: false })); return g;
}

// ---------- Luz del reflector ----------
export function crearReflector() {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { op: { value: 0 }, t: { value: 0 } },
    vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 v; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: 'uniform float op; uniform float t; varying vec2 u; varying vec3 n; varying vec3 v; void main(){ float b=pow(abs(dot(n,v)),1.8); float r=.9+.1*sin(u.x*50.+t*.4)*sin(u.x*23.-t*.3); float a=b*r*pow(u.y,1.25)*smoothstep(0.,.12,u.y)*op; gl_FragColor=vec4(vec3(1.,.86,.66)*a,a); }' });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 2.15, 9, 64, 1, true), mat); c.renderOrder = 10; return { cono: c, mat };
}
