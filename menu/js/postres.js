// Los 14 postres de Dolce.vida, modelados uno por uno con sus ingredientes reales.
// Todos se apoyan en y=0 y miden alrededor de 2 unidades de ancho.
import { THREE, TAU, azar, ruido, lerp, superficie, torno, cajaR, cil, bola, perfilPastel, cara, duya, goteo, organico, lienzo, relieve, capas, M, pieza, grupo, fusionar } from './base.js';

const C = {
  queso: '#FFF4E3', rojo: '#9E1B2C', rojoClaro: '#C22D3E', choco: '#4A2417', chocoClaro: '#7B4630', cocoa: '#2E1610',
  limon: '#8DBB3C', limonOsc: '#5F9230', cremaLimon: '#FBF7D8', galleta: '#DDA458', pan: '#C98540', panOsc: '#8E5224',
  flan: '#E8AE52', caramelo: '#A4521A', oro: '#E7BE74',
};
const alrededor = (n, f, ini = 0, arco = TAU) => Array.from({ length: n }, (_, i) => f(ini + (i / n) * arco, i));
const disco = (R, m = M.metal(C.oro, 0.35)) => pieza(cil(R, R, 0.05, 56), m, 0, 0.025, 0);
const polares = (r, a, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];

// ---------- Ingredientes ----------
const gFresa = () => superficie(20, 16, (u, v) => { const t = u * TAU, r = Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.2 * (1.12 - v * 0.12) + 0.001; return [Math.cos(t) * r, 0.4 * v, Math.sin(t) * r]; }, true);
function fresa(s = 1) {
  const r = azar(4), sem = [];
  for (let i = 0; i < 34; i++) { const v = 0.16 + (i / 34) * 0.62, t = i * 2.4, rr = Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.2 * (1.12 - v * 0.12) + 0.002; sem.push(pieza(bola(0.013, 6, 4), M.mate('#F6D27A'), Math.cos(t) * rr, 0.4 * v, Math.sin(t) * rr, 0, 0, 0, [1, 1.7, 1])); }
  const hojas = alrededor(6, (a) => pieza(superficie(4, 5, (u, v) => [(u - 0.5) * 0.09 * Math.sin(v * Math.PI * 0.9 + 0.25), 0.035 * Math.sin(v * 3), v * 0.17]), M.mate('#4F9A45', { side: THREE.DoubleSide }), 0, 0.385, 0, 0, a, 0));
  const g = grupo(pieza(gFresa(), M.brillo('#D4202F', 0.2)), sem, hojas); g.scale.setScalar(s); return g;
}
const mora = (c = '#3B4A8C', s = 0.1) => grupo(pieza(bola(s, 16, 12), M.mate(c, { roughness: 0.5 }), 0, s * 0.9, 0), pieza(new THREE.TorusGeometry(s * 0.34, s * 0.13, 6, 10), M.mate('#28336a'), 0, s * 1.78, 0, Math.PI / 2));
const frambuesa = (s = 0.12) => grupo(alrededor(26, (_, i) => { const k = i / 26, a = i * 2.4, r = Math.sin(Math.acos(1 - 1.6 * k)) * s; return pieza(bola(s * 0.36, 8, 6), M.brillo('#C51F4A', 0.25), Math.cos(a) * r, s * (0.35 + (1 - k) * 1.35), Math.sin(a) * r); }));
let tLimon;
function rodajaLimon(R = 0.3, media = false) {
  tLimon ||= lienzo(256, 256, (x) => {
    x.translate(128, 128); const c = (r, f) => { x.fillStyle = f; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); };
    c(128, '#4F8A2A'); c(118, '#F4F8D9');
    for (let i = 0; i < 9; i++) { x.save(); x.rotate(i * TAU / 9); const g = x.createLinearGradient(0, 14, 0, 106); g.addColorStop(0, '#E2EE9A'); g.addColorStop(1, '#A9CF4D'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 12); x.quadraticCurveTo(38, 80, 27, 102); x.quadraticCurveTo(0, 112, -27, 102); x.quadraticCurveTo(-38, 80, 0, 12); x.fill(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.5; for (let k = -2; k < 3; k++) { x.beginPath(); x.moveTo(k * 2, 34); x.lineTo(k * 8, 98); x.stroke(); } x.restore(); }
  });
  rodajaLimon.m ||= new THREE.MeshPhysicalMaterial({ map: tLimon, roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide });
  const arco = media ? Math.PI : TAU;
  const tapa = (z, rot) => pieza(new THREE.CircleGeometry(R, 40, 0, arco), rodajaLimon.m, 0, 0, z, 0, rot, 0);
  return grupo(tapa(0.026, 0), tapa(-0.026, 0), pieza(new THREE.CylinderGeometry(R, R, 0.052, 40, 1, true, media ? -Math.PI / 2 : 0, arco), M.mate('#4F8A2A', { side: THREE.DoubleSide, roughness: 0.5 }), 0, 0, 0, Math.PI / 2, 0, 0));
}
let mMaria;
function maria(R = 0.3) {
  mMaria ||= M.tex(lienzo(256, 256, (x) => {
    x.fillStyle = '#E2AE66'; x.fillRect(0, 0, 256, 256); x.translate(128, 128);
    const g = x.createRadialGradient(0, 0, 40, 0, 0, 128); g.addColorStop(0, 'rgba(255,225,160,.55)'); g.addColorStop(1, 'rgba(150,84,28,.6)'); x.fillStyle = g; x.fillRect(-128, -128, 256, 256);
    x.strokeStyle = 'rgba(135,78,28,.75)'; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 92, 0, TAU); x.stroke();
    x.fillStyle = 'rgba(125,70,24,.8)'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(Math.cos(i * TAU / 40) * 108, Math.sin(i * TAU / 40) * 108, 4, 0, TAU); x.fill(); }
    for (const [a, b] of [[-40, -30], [0, -52], [40, -30], [-40, 30], [0, 52], [40, 30], [0, 0]]) { x.beginPath(); x.arc(a, b, 5, 0, TAU); x.fill(); }
  }));
  return grupo(pieza(new THREE.CircleGeometry(R * 0.97, 36), mMaria, 0, 0, 0.032), pieza(new THREE.CircleGeometry(R * 0.97, 36), mMaria, 0, 0, -0.032, 0, Math.PI), pieza(cil(R, R, 0.056, 36), M.mate('#D29A50'), 0, 0, 0, Math.PI / 2));
}
function galletaChoco(R = 0.34) {
  const m = M.miga('#2A1714', 1, 0.8);
  const tapa = (y) => grupo(pieza(cil(R, R, 0.06, 40), m, 0, y, 0), alrededor(30, (a) => pieza(bola(R * 0.075, 6, 5), m, ...polares(R * 0.97, a, y))));
  const dibujo = [pieza(new THREE.TorusGeometry(R * 0.72, 0.012, 6, 40), m, 0, 0.19, 0, Math.PI / 2), alrededor(8, (a) => pieza(bola(0.03, 8, 6), m, ...polares(R * 0.42, a, 0.185))), pieza(bola(0.05, 10, 8), m, 0, 0.18, 0)];
  return grupo(tapa(0.03), tapa(0.155), pieza(cil(R * 0.92, R * 0.92, 0.075, 36), M.crema('#FFFDF6'), 0, 0.092, 0), dibujo);
}
const migajas = (n, R, m, semilla = 2, r0 = 0) => { const r = azar(semilla); return Array.from({ length: n }, () => { const a = r() * TAU, d = r0 + Math.sqrt(r()) * (R - r0), s = 0.014 + r() * 0.026; return pieza(new THREE.IcosahedronGeometry(s, 0), m, Math.cos(a) * d, s * 0.5, Math.sin(a) * d, r() * 3, r() * 3, 0); }); };

// ---------- Cuerpo redondo, entero o con una rebanada menos ----------
/** corte = ángulo que falta (0 = entero). La abertura mira al frente. */
function redondo(R, H, material, textura, { corte = 0, b = 0.12, y0 = 0, seg = 72 } = {}) {
  const ini = corte / 2, largo = TAU - corte;
  const g = grupo(pieza(torno(perfilPastel(R, H, b, y0), seg, ini, largo), material));
  if (corte && textura) { const m = M.tex(textura); g.add(pieza(cara(R - 0.01, H - 0.01, ini, y0), m), pieza(cara(R - 0.01, H - 0.01, ini + largo, y0), m)); }
  return g;
}
/** Una sola rebanada, con la punta hacia el frente */
function rebanada(R, H, material, textura, { arco = 0.72, b = 0.08, y0 = 0 } = {}) {
  const ini = Math.PI - arco / 2, m = M.tex(textura);
  const g = grupo(pieza(torno(perfilPastel(R, H, b, y0), 14, ini, arco), material), pieza(cara(R - 0.005, H - 0.005, ini, y0), m), pieza(cara(R - 0.005, H - 0.005, ini + arco, y0), m));
  g.position.z = R * 0.55; return g;
}
const CORTE = 0.78;
const fuera = (a, corte) => { const x = Math.abs(((a + Math.PI) % TAU + TAU) % TAU - Math.PI); return x > corte / 2 + 0.1; };

// ---------- 1. Pastel Red Velvet ----------
const tVelvet = () => (tVelvet.t ||= capas([{ c: '#A8202F', h: 1, miga: 1 }, { c: C.queso, h: 0.22 }, { c: '#A8202F', h: 1, miga: 1 }, { c: C.queso, h: 0.22 }, { c: '#A8202F', h: 1, miga: 1 }, { c: C.queso, h: 0.2 }]));
function pisoVelvet(R, H, corte, { adorno = true, n = 11 } = {}) {
  const blanco = M.crema(C.queso), rojo = M.miga(C.rojoClaro, 2);
  const cuerpo = organico(torno(perfilPastel(R, H, 0.12), 96, corte / 2, TAU - corte), 0.012, 5);
  const g = grupo(pieza(cuerpo, blanco));
  if (corte) { const m = M.tex(tVelvet()); g.add(pieza(cara(R - 0.01, H - 0.01, corte / 2), m), pieza(cara(R - 0.01, H - 0.01, TAU - corte / 2), m)); }
  const r = azar(Math.round(R * 100));
  // falda de migaja roja
  for (let i = 0; i < 330 * R; i++) { const a = r() * TAU, alto = Math.pow(r(), 2.2) * H * 0.42, s = 0.02 + r() * 0.032; if (!corte || fuera(a, corte - 0.12)) g.add(pieza(new THREE.IcosahedronGeometry(s, 0), rojo, ...polares(R + 0.005, a, 0.02 + alto), r() * 3, r() * 3)); }
  if (adorno) {
    alrededor(n, (a) => { if (!corte || fuera(a, corte)) g.add(pieza(duya(0.2, 0.3, { vueltas: 2.2, nu: 28, nv: 24 }), blanco, ...polares(R - 0.23, a, H - 0.02))); }, Math.PI / n);
    const m = grupo(migajas(150, R - 0.46, rojo, 8)); m.position.y = H; if (corte) m.children = m.children.filter(p => fuera(Math.atan2(p.position.x, p.position.z), corte)); g.add(m);
  }
  return g;
}
const pastelVelvet = ({ corte = CORTE, pisos = 1 } = {}) => {
  if (pisos === 1) { const g = pisoVelvet(1, 1.02, corte); g.position.y = 0.05; return grupo(disco(1.16), g); }
  const a = pisoVelvet(1.18, 0.92, 0, { n: 15 }), b = pisoVelvet(0.74, 0.84, 0, { n: 9 }); a.position.y = 0.05; b.position.y = 0.97; return grupo(disco(1.36), a, b);
};
// ---------- 2. Pastel de Limón ----------
const tLim = () => (tLim.t ||= capas([{ c: '#F3DC8C', h: 1, miga: 1 }, { c: '#FFFDEB', h: 0.2 }, { c: '#F3DC8C', h: 1, miga: 1 }, { c: '#DDE88A', h: 0.16 }, { c: '#F3DC8C', h: 1, miga: 1 }, { c: '#FFFDEB', h: 0.2 }]));
function pisoLimon(R, H, corte, { coronado = true } = {}) {
  const crema = M.crema(C.cremaLimon), cuerpo = superficie(110, 40, (u, v) => {
    const t = corte / 2 + (1 - u) * (TAU - corte), y = v * H, onda = 0.022 * Math.abs(Math.sin(v * Math.PI * 9)), rr = R - 0.02 + onda;
    return [Math.sin(t) * rr, y, Math.cos(t) * rr];
  }, !corte);
  const g = grupo(pieza(cuerpo, crema), pieza(torno([[R + 0.0, H - 0.03], [R - 0.02, H + 0.015], [R - 0.08, H + 0.03], [0.001, H + 0.03]], 80, corte / 2, TAU - corte), crema));
  if (corte) { const m = M.tex(tLim()); g.add(pieza(cara(R - 0.02, H, corte / 2), m), pieza(cara(R - 0.02, H, TAU - corte / 2), m)); }
  const r = azar(12); for (let i = 0; i < 130 * R; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 0.1); if (!corte || fuera(a, corte)) g.add(pieza(cil(0.007, 0.007, 0.07 + r() * 0.05, 4), M.mate(r() > 0.4 ? C.limon : C.limonOsc), ...polares(d, a, H + 0.038), Math.PI / 2, 0, r() * 6)); }
  alrededor(12, (a, i) => { if (corte && !fuera(a, corte)) return; if (i % 2 || !coronado) g.add(pieza(duya(0.17, 0.26, { vueltas: 2, nu: 26, nv: 22 }), crema, ...polares(R - 0.2, a, H + 0.02))); else { const s = rodajaLimon(0.24, false); s.position.set(...polares(R - 0.24, a, H + 0.2)); s.rotation.set(-0.35, a, 0, 'YXZ'); g.add(s); } }, TAU / 24);
  return g;
}
const pastelLimon = ({ corte = CORTE, pisos = 1 } = {}) => {
  if (pisos === 1) { const g = pisoLimon(1, 0.98, corte); g.position.y = 0.05; return grupo(disco(1.16), g); }
  const a = pisoLimon(1.18, 0.86, 0, { coronado: false }), b = pisoLimon(0.74, 0.82, 0); a.position.y = 0.05; b.position.y = 0.94; return grupo(disco(1.36), a, b);
};
const rebLimon = () => { const g = rebanada(1.1, 0.8, M.crema(C.cremaLimon), tLim()), s = rodajaLimon(0.22); s.position.set(0, 0.98, -0.82); s.rotation.x = -0.3; g.add(s); return g; };
// ---------- 3. Pastel plancha ----------
function estrella(R = 0.09, h = 0.02) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? R * 0.45 : R; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }); }
function plancha() {
  const w = 2.7, d = 1.75, h = 0.6, crema = M.crema('#FFF1E4'), choco = M.brillo('#5A2A1A', 0.2), g = grupo(pieza(cajaR(w + 0.24, 0.06, d + 0.24, 0.03), M.metal(C.oro, 0.35), 0, 0.03, 0));
  g.add(pieza(organico(new THREE.BoxGeometry(w, h, d, 40, 10, 28), 0.0, 4), M.miga('#4E2718', 4), 0, h / 2 + 0.06, 0), pieza(organico(cajaR(w + 0.05, 0.2, d + 0.05, 0.07, 6), 0.01, 4), crema, 0, h + 0.09, 0), pieza(new THREE.BoxGeometry(w + 0.015, 0.05, d + 0.015), crema, 0, 0.36, 0));
  const y = h + 0.17, borde = (x, z) => g.add(pieza(duya(0.105, 0.17, { vueltas: 1.8, nu: 18, nv: 14 }), crema, x, y, z));
  for (let i = 0; i <= 14; i++) { const x = -w / 2 + 0.09 + i * (w - 0.18) / 14; borde(x, d / 2 - 0.08); borde(x, -d / 2 + 0.08); }
  for (let i = 1; i < 9; i++) { const z = -d / 2 + 0.08 + i * (d - 0.16) / 9; borde(w / 2 - 0.08, z); borde(-w / 2 + 0.08, z); }
  const r = azar(21); for (let i = 0; i < 24; i++) { const x = (r() - 0.5) * (w - 0.55), z = (r() - 0.5) * (d - 0.5); g.add(pieza(estrella(0.05 + r() * 0.06), r() > 0.45 ? M.metal('#F0C878', 0.2) : M.metal('#F39DB6', 0.25), x, y + 0.03, z, -Math.PI / 2, 0, r() * 3)); }
  for (let i = 0; i < 60; i++) g.add(pieza(cajaR(0.05, 0.012, 0.016, 0.004, 1), choco, (r() - 0.5) * (w - 0.5), y + 0.012, (r() - 0.5) * (d - 0.45), 0, r() * 6));
  return g;
}
const pzPlancha = () => { const g = grupo(pieza(new THREE.BoxGeometry(1.1, 0.72, 1.1, 14, 8, 14), M.miga('#4E2718', 3), 0, 0.36, 0), pieza(cajaR(1.15, 0.24, 1.15, 0.08, 5), M.crema('#FFF1E4'), 0, 0.8, 0), pieza(new THREE.BoxGeometry(1.115, 0.06, 1.115), M.crema('#FFF1E4'), 0, 0.36, 0), pieza(duya(0.3, 0.4), M.crema('#FFF1E4'), 0, 0.9, 0)); g.add(pieza(estrella(0.12), M.metal('#F0C878', 0.2), 0.3, 1.04, 0.34, -0.9)); return g; };
// ---------- 4. Cheesecake con frutos rojos ----------
const tCheese = () => (tCheese.t ||= capas([{ c: '#B9793A', h: 0.42, miga: 1 }, { c: '#FFF0C9', h: 1.7, linea: '#EBC782' }]));
function cimaFrutos(R, corte, semilla = 6, n = 34) {
  const r = azar(semilla), g = grupo(); const puestos = [];
  for (let i = 0; i < 700 && puestos.length < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 0.16); if (corte && (!fuera(a, corte + 0.2 / Math.max(d, 0.2)))) continue; const x = Math.sin(a) * d, z = Math.cos(a) * d; if (puestos.every(p => Math.hypot(p[0] - x, p[1] - z) > 0.225)) puestos.push([x, z]); }
  puestos.forEach(([x, z], i) => { const k = i % 4, f = k === 0 ? fresa(0.72) : k === 2 ? frambuesa(0.12) : mora(); f.position.set(x, 0, z); f.rotation.set(k ? 0 : (r() - 0.5) * 0.7, r() * 6, k ? 0 : (r() - 0.5) * 0.7); if (k === 0) { f.position.y = 0.0; } g.add(f); });
  return g;
}
function cheesecake({ corte = CORTE } = {}) {
  const R = 1, H = 0.72, g = grupo(redondo(R, 0.2, M.miga('#BF8040', 4), null, { corte, b: 0.03 }), redondo(R - 0.02, H, M.crema('#FFEFC6'), tCheese(), { corte, b: 0.07, y0: 0.0 }));
  g.add(pieza(torno([[R + 0.012, 0], [R + 0.02, 0.05], [R + 0.015, 0.19], [R - 0.02, 0.21]], 72, corte / 2, TAU - corte), M.miga('#B9793A', 4)));
  g.add(pieza(goteo(R - 0.035, H, { largo: 0.42, n: 15, semilla: 9, ini: corte / 2, arco: TAU - corte, grosor: 0.05 }), M.brillo('#A80F2C', 0.08)));
  const f = cimaFrutos(R - 0.02, corte); f.position.y = H + 0.035; g.add(f); g.position.y = 0.05; return grupo(disco(1.16), g);
}
const rebCheese = () => { const g = rebanada(1.15, 0.72, M.crema('#FFEFC6'), tCheese()); const s = pieza(torno([[1.12, 0.62], [1.16, 0.69], [1.1, 0.755], [0.05, 0.755]], 14, Math.PI - 0.34, 0.68), M.brillo('#A80F2C', 0.08)); const f = grupo(poner3(fresa(0.8), 0, 0.75, -0.86), poner3(mora(), 0.17, 0.75, -0.66), poner3(frambuesa(0.11), -0.13, 0.75, -0.62)); g.add(s, f); return g; };
const poner3 = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
// ---------- 5. Carlota de limón ----------
const tCarlota = () => (tCarlota.t ||= capas([...Array(4)].flatMap(() => [{ c: '#FFF8D6', h: 0.75 }, { c: '#D9A255', h: 0.2, linea: '#B87D34' }]).concat({ c: '#FFF8D6', h: 0.5 })));
function carlota({ corte = CORTE } = {}) {
  const R = 0.94, H = 0.86, g = grupo(redondo(R, H, M.crema('#FFF8D6'), tCarlota(), { corte, b: 0.09 }));
  alrededor(15, (a) => { if (corte && !fuera(a, corte + 0.18)) return; const m = maria(0.235); m.position.set(...polares(R + 0.025, a, 0.27)); m.rotation.y = a; g.add(m); const m2 = maria(0.235); const a2 = a + TAU / 30; if (corte && !fuera(a2, corte + 0.18)) return; m2.position.set(...polares(R + 0.03, a2, 0.66)); m2.rotation.y = a2; g.add(m2); });
  [[0, 0.0], [2.1, 0.5], [3.14, 0.52], [4.2, 0.5], [5.15, 0.55], [1.2, 0.55]].forEach(([a, d], i) => { const s = rodajaLimon(i ? 0.25 : 0.32); s.position.set(...polares(d, a, H + (i ? 0.1 : 0.03))); s.rotation.set(i ? -1.05 : -Math.PI / 2, a, 0, 'YXZ'); g.add(s); });
  const p = grupo(migajas(170, R - 0.1, M.miga('#D9A255', 1), 14)); p.children = p.children.filter(o => !corte || fuera(Math.atan2(o.position.x, o.position.z), corte)); p.position.y = H; g.add(p); g.position.y = 0.05;
  return grupo(disco(1.16), g);
}
const rebCarlota = () => { const g = rebanada(1.15, 0.85, M.crema('#FFF8D6'), tCarlota()); const m = maria(0.27); m.position.set(0, 0.42, -1.18); m.rotation.y = Math.PI; const s = rodajaLimon(0.24); s.position.set(0, 1.03, -0.72); s.rotation.x = -0.3; const r = grupo(migajas(24, 0.2, M.miga('#D9A255', 1), 3)); r.position.set(0, 0.85, -0.68); g.add(m, s, r); return g; };
// ---------- 6. Choco flan ----------
const tFlan = () => (tFlan.t ||= capas([{ c: '#43200F', h: 1.05, miga: 1 }, { c: '#F0BF6A', h: 1.0 }, { c: '#C57A2C', h: 0.1 }]));
function chocoflan({ corte = CORTE } = {}) {
  const R = 1, ini = corte / 2, arco = TAU - corte, r0 = 0.27, H = 0.92, dm = 0.62, yB = 0.46;
  const cima = (d) => d > dm ? yB + (H - yB) * Math.sqrt(Math.max(0, 1 - ((d - dm) / (R - dm)) ** 2)) : 0.7 + (H - 0.7) * Math.sqrt(Math.max(0, 1 - ((dm - d) / (dm - r0)) ** 2));
  const estria = (t, d) => 1 + 0.05 * (Math.abs(Math.cos(t * 8)) - 0.6) * Math.min(1, Math.max(0, (d - 0.55) / 0.35));
  const en = (t, d, y, o = 0) => { const k = d * estria(t, d) + o; return [Math.sin(t) * k, y, Math.cos(t) * k]; };
  const ang = (u) => ini + (1 - u) * arco;
  // d recorre el lomo con más puntos donde la curva es más fuerte
  const lomo = (v) => v < 0.62 ? dm + (R - dm) * Math.cos(v / 0.62 * Math.PI / 2) : dm - (dm - r0) * Math.sin((v - 0.62) / 0.38 * Math.PI / 2);
  const g = grupo(
    pieza(superficie(200, 6, (u, v) => en(ang(u), R, v * yB), !corte), M.miga('#4A2411', 4)),
    pieza(superficie(200, 34, (u, v) => { const d = lomo(v); return en(ang(u), d, cima(d)); }, !corte), M.brillo('#F0B95E', 0.12)),
    pieza(torno([[r0, 0.72], [r0, 0]], 40, ini, arco), M.mate('#C98A3C', { side: THREE.DoubleSide })));
  const r = azar(8), n = 14, cae = Array.from({ length: n }, () => 0.25 + r() * 0.75);
  g.add(pieza(superficie(240, 26, (u, v) => {
    const t = ang(u), q = ((t / TAU) % 1 + 1) % 1 * n, i = Math.floor(q), k = Math.pow(Math.sin((q - i) * Math.PI), 1.7);
    const v0 = 0.46 - 0.4 * cae[i % n] * k, vv = lerp(v0, 0.9, v), d = lomo(vv), gordo = 0.026 * Math.min(1, v * 7) * (1 + (v < 0.2 ? k * 0.7 : 0)) + 0.001;
    const p = en(t, d, cima(d) + gordo * (d < 0.8 ? 1 : 0.35), gordo * (d > dm ? (d - dm) / (R - dm) : 0) * 1.2); return p;
  }, !corte), M.brillo('#A9551A', 0.02)));
  if (corte) { const m = M.tex(tFlan(), { roughness: 0.45 }), c = (fi) => superficie(30, 1, (u, v) => { const d = lerp(r0, R, u); return en(fi, d, cima(d) * v); }), uvs = (q) => { const p = q.attributes.position, t = q.attributes.uv; for (let i = 0; i < p.count; i++) t.setY(i, p.getY(i) / 0.98); return q; }; g.add(pieza(uvs(c(ini)), m), pieza(uvs(c(ini + arco)), m)); }
  g.position.y = 0.05; return grupo(pieza(torno([[0.001, 0], [0.8, 0], [1.2, 0.07], [1.22, 0.09], [0.8, 0.035], [0.001, 0.035]], 64), M.crema('#FFFFFF')), pieza(cil(1.03, 1.03, 0.012, 48), M.brillo('#A9551A', 0.02), 0, 0.05, 0), g);
}
const rebFlan = () => { const g = rebanada(1.1, 0.86, M.brillo('#EDB45A', 0.12), tFlan(), { arco: 0.74, b: 0.16 }); g.add(pieza(torno([[1.105, 0], [1.115, 0.4]], 14, Math.PI - 0.37, 0.74), M.miga('#45210F', 3)), pieza(torno([[1.11, 0.62], [1.09, 0.78], [0.96, 0.88], [0.05, 0.875]], 14, Math.PI - 0.36, 0.72), M.brillo('#B45F1D', 0.02))); return g; };
// ---------- 7. Pay de Oreo en vasito ----------
function payOreo() {
  const vaso = [[0.5, 0], [0.52, 0.02], [0.68, 1.18], [0.72, 1.2], [0.72, 1.24], [0.68, 1.24]], ra = (y) => 0.5 + y * 0.135, nivel = (y0, y1, m) => pieza(torno([[0.001, y0], [ra(y0) - 0.015, y0], [ra(y1) - 0.015, y1], [0.001, y1]], 40), m);
  const osc = M.miga('#2A1714', 4), cr = M.crema('#FFF9EE');
  const g = grupo(nivel(0.03, 0.27, osc), nivel(0.27, 0.62, cr), nivel(0.62, 0.74, osc), nivel(0.74, 1.08, cr), pieza(torno(vaso, 48), M.vidrio(0.2)));
  g.add(pieza(duya(0.55, 0.52, { vueltas: 2.6 }), cr, 0, 1.04, 0)); const o = galletaChoco(0.36); o.position.set(0.12, 1.42, -0.12); o.rotation.set(-1.1, 0.25, -0.3); g.add(o);
  const r = azar(5); for (let i = 0; i < 60; i++) { const a = r() * TAU, d = 0.2 + r() * 0.36; g.add(pieza(new THREE.IcosahedronGeometry(0.014 + r() * 0.03, 0), osc, Math.cos(a) * d, 1.07 + (0.56 - d) * 0.72, Math.sin(a) * d, r() * 3, r() * 3)); }
  return g;
}
// ---------- 8. Brownies ----------
function brownie(semilla = 1, w = 1.15, h = 0.52) {
  const g = new THREE.BoxGeometry(w, h, w, 26, 9, 26), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = ruido(x * 4 + semilla * 9, y * 5, z * 4), arriba = y > h / 2 - 0.01; if (arriba) y += ruido(x * 5 + semilla, 1, z * 5) * 0.035 - 0.05 * Math.pow(Math.abs(ruido(x * 2.6, semilla, z * 2.6)) < 0.09 ? 1 : 0, 1); const k = 1 + n * 0.022 - Math.pow(Math.abs(y) / (h / 2), 6) * 0.025; p.setXYZ(i, x * k, arriba ? h / 2 - 0.07 : y, z * k); }
  g.computeVertexNormals();
  const s = grupo(pieza(g, M.miga('#4A2314', 2), 0, h / 2, 0));
  const t = superficie(26, 26, (u, v) => { const x = (u - 0.5) * w * 0.985, z = (0.5 - v) * w * 0.985; const n = Math.abs(ruido(x * 2.4 + semilla * 3, 5, z * 2.4)); return [x, h + 0.022 + ruido(x * 5 + semilla, 1, z * 5) * 0.035 - (n < 0.07 ? 0.04 : 0) - Math.pow(Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2, 18) * 0.13, z]; });
  s.add(pieza(t, new THREE.MeshPhysicalMaterial({ color: '#7A3F27', roughness: 0.36, clearcoat: 0.55, clearcoatRoughness: 0.35, bumpMap: relieve('miga', 1), bumpScale: 1.4 })));
  const r = azar(semilla + 40); for (let i = 0; i < 9; i++) s.add(pieza(cajaR(0.13, 0.09, 0.12, 0.03, 2), M.brillo('#8A4A28', 0.2), (r() - 0.5) * w * 0.75, h + 0.035, (r() - 0.5) * w * 0.75, r() * 0.6, r() * 6, r() * 0.6));
  return s;
}
const torreBrownies = () => { const a = brownie(1), b = brownie(2), c = brownie(3), d = brownie(4); a.position.set(-0.62, 0, 0.1); a.rotation.y = 0.15; b.position.set(0.62, 0, 0); b.rotation.y = -0.2; c.position.set(0, 0.55, 0); c.rotation.y = 0.5; d.position.set(0.02, 1.1, 0.02); d.rotation.y = 0.12; const g = grupo(a, b, c, d); g.scale.setScalar(0.9); return grupo(g); };
// ---------- 9 y 10. Cupcakes ----------
const rodajaPlatano = (R) => grupo(pieza(cil(R, R, 0.075, 28), M.mate('#EBCB74', { roughness: 0.6 })), pieza(cil(R * 0.9, R * 0.9, 0.085, 28), M.crema('#FBEBB8')), alrededor(6, (a) => pieza(bola(0.018, 8, 6), M.mate('#7A5230'), Math.sin(a) * R * 0.3, 0.042, Math.cos(a) * R * 0.3, 0, a, 0, [0.7, 0.4, 1.6])));
function cupcake(tipo = 'velvet') {
  const v = tipo === 'velvet', ba = tipo === 'platano', papel = v ? '#F6D9DF' : ba ? '#EAD7AE' : '#5B2E1F', H = 0.72, n = 34;
  const capacillo = superficie(n * 4, 6, (u, k) => { const t = u * TAU, r = lerp(0.46, 0.68, k) + Math.cos(t * n) * 0.02 * (0.5 + k * 0.7); return [Math.cos(t) * r, k * H, Math.sin(t) * r]; }, true);
  const betun = M.crema(v ? C.queso : ba ? '#FFF1CC' : '#6F3B28');
  const g = grupo(pieza(capacillo, M.mate(papel, { side: THREE.DoubleSide, roughness: 0.65 })), pieza(cil(0.45, 0.45, 0.02, 30), M.mate(papel), 0, 0.012, 0), pieza(organico(torno([[0.62, H - 0.1], [0.7, H + 0.02], [0.68, H + 0.11], [0.5, H + 0.2], [0.001, H + 0.24]], 40), 0.02, 6), M.miga(v ? '#A8202F' : ba ? '#C98E49' : '#3E1E12', 2)), pieza(duya(0.66, 1.0, { vueltas: 3.1, picos: 8 }), betun, 0, H + 0.1, 0));
  const r = azar(v ? 3 : 9);
  for (let i = 0; i < 70; i++) { const k = Math.pow(r(), 0.8) * 0.75, a = r() * TAU, rr = 0.64 * Math.pow(1 - k, 0.8) * 1.08, y = H + 0.12 + k; g.add(v ? pieza(new THREE.IcosahedronGeometry(0.013 + r() * 0.024, 0), M.miga(C.rojoClaro, 2), Math.cos(a) * rr, y, Math.sin(a) * rr, r() * 3, r() * 3) : ba ? pieza(new THREE.IcosahedronGeometry(0.012 + r() * 0.03, 0), M.miga('#A9642F', 1), Math.cos(a) * rr, y, Math.sin(a) * rr, r() * 3, r() * 3) : pieza(cajaR(0.09, 0.012, 0.022, 0.004, 1), M.brillo('#2B120B', 0.2), Math.cos(a) * rr, y, Math.sin(a) * rr, r() * 0.8, r() * 6, r() * 0.8)); }
  if (v) g.add(poner3(corazon(0.1, '#8E1F30'), 0, H + 1.08, 0)); else if (ba) [[-0.13, 0.98, 0.04, 0.35], [0.12, 1.0, 0.08, -0.4]].forEach(([x, y, z, rz]) => g.add(poner3(rodajaPlatano(0.21), x, H + y, z, 1.25, 0, rz))); else g.add(poner3(placa(), 0.05, H + 0.98, 0, 0.1, 0.35, -0.25));
  return g;
}
export function corazon(R = 0.2, c = '#D95880', h = 0.05) { const s = new THREE.Shape(); s.moveTo(0, -R); s.bezierCurveTo(-R * 1.5, -R * 0.05, -R * 0.95, R * 1.05, 0, R * 0.42); s.bezierCurveTo(R * 0.95, R * 1.05, R * 1.5, -R * 0.05, 0, -R); return grupo(pieza(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 14 }), M.brillo(c, 0.18), 0, 0, -h / 2)); }
const placa = () => grupo(pieza(cajaR(0.36, 0.36, 0.045, 0.02, 2), M.brillo('#3A190E', 0.14)), [-0.09, 0.09].flatMap(x => [-0.09, 0.09].map(y => pieza(cajaR(0.14, 0.14, 0.03, 0.02, 2), M.brillo('#4A2113', 0.14), x, y, 0.022))));
// ---------- 11 y 12. Panqués ----------
function panque(tipo = 'platano') {
  const pl = tipo === 'platano', L = 2.3, W = 1.15, H = 0.7, clara = new THREE.Color(pl ? '#E9B768' : '#E09A4C'), corteza = new THREE.Color(pl ? '#A8652B' : '#8F4A1C'), lado = new THREE.Color(pl ? '#C98643' : '#B2662C');
  const g = new THREE.BoxGeometry(L, H, W, 74, 26, 40), p = g.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = y / H + 0.5, a = lerp(0.84, 1, t), nx = x / (L / 2), nz = z / (W / 2);
    const esq = Math.pow(Math.pow(Math.abs(nx), 8) + Math.pow(Math.abs(nz), 5), 1 / 6.5), red = esq > 1 ? 1 / esq : 1; x *= red * a; z *= red * a;
    const domo = (1 - Math.pow(Math.abs(nx), 4)) * (1 - Math.pow(Math.abs(nz), 2.4)); let grieta = 0;
    if (t > 0.55) { const eje = ruido(nx * 3.2, 2, 0) * 0.13, d = Math.abs(nz - eje) / (0.36 * (1 - Math.pow(Math.abs(nx), 3)) + 0.001); grieta = Math.max(0, 1 - d * d) * (Math.abs(nx) < 0.86 ? 1 : 0); }
    const sube = Math.pow(Math.max(0, (t - 0.5) * 2), 1.6); y += (domo * 0.5 - 0.06) * sube - grieta * 0.13 * sube + ruido(x * 7, y * 7, z * 7) * 0.013 + grieta * ruido(x * 16, 1, z * 16) * 0.035;
    c.copy(lado).lerp(corteza, clamp01(sube * 1.1 + (t < 0.12 ? 0.6 : 0))).lerp(clara, grieta * sube); c.offsetHSL(0, 0, ruido(x * 5, y * 5, z * 5) * 0.03); col.push(c.r, c.g, c.b); p.setXYZ(i, x, y + H / 2, z);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const s = grupo(pieza(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, bumpMap: relieve('miga', 3), bumpScale: 1.8 })));
  const r = azar(pl ? 31 : 32), y = 1.02;
  if (pl) for (let i = 0; i < 6; i++) { const x = -0.84 + i * 0.335; const b = grupo(pieza(cil(0.175, 0.175, 0.075, 28), M.brillo('#FBE9A9', 0.4), 0, 0, 0), pieza(cil(0.178, 0.178, 0.05, 28, true), M.mate('#F0CF6B')), alrededor(7, (a) => pieza(bola(0.013, 6, 4), M.mate('#7A5320'), ...polares(0.055, a, 0.036), 0, a, 0, [0.8, 0.6, 1.9]))); b.position.set(x, y - Math.pow(Math.abs(x), 4) * 0.12 + 0.02, (i % 2 ? -0.2 : -0.28)); b.rotation.set(0.5, r() * 6, -0.3, 'ZXY'); s.add(b); }
  else { for (let i = 0; i < 110; i++) { const x = (r() - 0.5) * 1.75, z = -0.12 + (r() - 0.5) * 0.45; s.add(pieza(cajaR(0.13 + r() * 0.1, 0.018, 0.026, 0.008, 1), M.brillo(r() > 0.4 ? '#EE7A22' : '#F59A3C', 0.4), x, y - 0.0 - Math.pow(Math.abs(x), 4) * 0.12 - z * z * 0.55 + r() * 0.05, z, (r() - 0.5) * 0.7, r() * 6, (r() - 0.5) * 0.7)); } const z = zanahoria(); z.position.set(0.32, y + 0.12, 0.05); z.rotation.set(0.1, 0.5, 1.4); s.add(z); }
  return s;
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const zanahoria = () => grupo(pieza(torno([[0.001, 0], [0.045, 0.05], [0.1, 0.35], [0.115, 0.46], [0.07, 0.53], [0.001, 0.54]], 20), M.brillo('#F07F22', 0.35), 0, 0, 0), alrededor(5, (a) => pieza(new THREE.ConeGeometry(0.03, 0.26, 6), M.mate('#4F9A45'), Math.sin(a) * 0.05, 0.62, Math.cos(a) * 0.05, Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4)));
// ---------- 13. Hojaldra ----------
function hojaldra() {
  const masa = M.azucar('#D08A45', 4);
  const domo = superficie(60, 30, (u, v) => { const t = u * TAU, f = v * Math.PI, r = Math.sin(f) * (1 + ruido(Math.cos(t) * 2, v * 3, Math.sin(t) * 2) * 0.02), y = -Math.cos(f); return [Math.cos(t) * r, y < 0 ? 0.24 + y * 0.24 : 0.24 + y * 0.5, Math.sin(t) * r]; }, true);
  const g = grupo(pieza(domo, masa)), sobre = (a, d) => polares(Math.sin(d) * 1.0, a, 0.24 + Math.cos(d) * 0.5);
  alrededor(4, (a) => { for (let i = 0; i <= 46; i++) { const k = i / 46, d = lerp(0.12, 1.42, k), p = sobre(a, d), n = 0.115 + 0.065 * Math.pow(Math.abs(Math.sin(k * Math.PI * 1.5 + 0.4)), 2.2); g.add(pieza(bola(n, 12, 8), masa, p[0], p[1], p[2])); } }, Math.PI / 4);
  g.add(pieza(bola(0.25, 24, 16), masa, 0, 0.82, 0));
  const r = azar(17), az = M.brillo('#FFFFFF', 0.3); for (let i = 0; i < 620; i++) { const d = Math.pow(r(), 0.7) * 1.45, p = sobre(r() * TAU, d); g.add(pieza(cajaR(0.018, 0.018, 0.018, 0.003, 1), az, p[0] * 1.015, p[1] + 0.012, p[2] * 1.015, r() * 3, r() * 3)); }
  return g;
}
// ---------- 14. Polvorón de nuez ----------
function polvoron(s = 0.34, k = 1) { return pieza(organico(torno([[0.001, 0], [s * 0.86, 0], [s, s * 0.22], [s * 0.93, s * 0.66], [s * 0.6, s * 1.02], [0.001, s * 1.16]], 30), 0.022, 6, k), M.azucar('#FFF9F2', 2)); }
function polvorones() {
  const g = grupo(pieza(torno([[0.001, 0], [0.62, 0], [1.12, 0.12], [1.16, 0.16], [1.1, 0.16], [0.62, 0.05], [0.001, 0.05]], 60), M.crema('#F6BFCD'))); const r = azar(6);
  const pon = (n, d, y, ini = 0) => alrededor(n, (a, i) => { const p = polvoron(0.32, i + y * 9); p.position.set(...polares(d, a, y)); p.rotation.y = r() * 6; g.add(p); }, ini);
  pon(8, 0.76, 0.1); pon(1, 0, 0.06); pon(5, 0.42, 0.42, 0.3); pon(1, 0, 0.74);
  for (let i = 0; i < 9; i++) { const a = r() * TAU, al = pieza(bola(0.1, 14, 10), M.miga('#A9642F', 1), ...polares(1.0 + r() * 0.12, a, 0.2), 0, r() * 6, 0, [0.62, 0.42, 1]); g.add(al); }
  const n = grupo(migajas(160, 1.08, M.crema('#FFFFFF'), 5, 0.3)); n.position.y = 0.12; g.add(n); return g;
}

/** Cada producto: pieza = una unidad, entero = como se ve en la vitrina */
const FABRICA = {
  'pastel-red-velvet': { entero: pastelVelvet, altura: 1.4 }, 'pastel-limon': { entero: pastelLimon, pieza: rebLimon, altura: 1.4 }, 'pastel-plancha': { entero: plancha, pieza: pzPlancha, altura: 1 },
  cheesecake: { entero: cheesecake, pieza: rebCheese, altura: 1.1 }, carlota: { entero: carlota, pieza: rebCarlota, altura: 1.2 }, 'choco-flan': { entero: chocoflan, pieza: rebFlan, altura: 1 },
  'pay-oreo': { pieza: payOreo }, brownies: { entero: torreBrownies, pieza: () => brownie(2) }, 'cupcake-red-velvet': { pieza: () => cupcake('velvet') }, 'cupcake-chocolate': { pieza: () => cupcake('choco') }, 'cupcake-platano': { pieza: () => cupcake('platano') },
  'panque-platano': { entero: () => panque('platano') }, 'panque-zanahoria': { entero: () => panque('zanahoria') }, hojaldras: { pieza: hojaldra }, polvoron: { entero: polvorones },
};
const hechos = new Map();
/** Los modelos que dependen de los ajustes (las galletas con foto) se anotan al abrir */
export const registra = (id, f) => { FABRICA[id] = f; };
/** Devuelve una copia ligera del modelo. forma: 'entero' | 'pieza' */
export function crearPostre(id, forma = 'entero', op = {}) {
  const f = FABRICA[id], cual = f[forma] ? forma : (f.entero ? 'entero' : 'pieza'), k = id + cual + JSON.stringify(op);
  if (!hechos.has(k)) hechos.set(k, fusionar(grupo(f[cual](op))));
  return hechos.get(k).clone();
}
export const IDS = Object.keys(FABRICA);
export { duya, fresa };
