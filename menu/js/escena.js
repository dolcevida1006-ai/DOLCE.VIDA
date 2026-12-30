// Motor: dibujo, luces, cámara y animaciones en el tiempo.
import { THREE, clamp, lerp, lienzo, luminosos } from './base.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { Particulas } from './particulas.js';
import { crearReflector } from './tienda.js';

export const suave = {
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), sale: (t) => 1 - Math.pow(1 - t, 3), entra: (t) => t * t * t, lineal: (t) => t,
  rebote: (t) => { const c = 0.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  elastico: (t) => (t === 0 || t === 1 ? t : 1 - Math.pow(1 - t, 4) * Math.cos(t * 3.2)),
  bota: (t) => 1 - Math.pow(1 - t, 3),
};

export class Escena {
  constructor(lienzoEl, { calma = false, guarda = false } = {}) {
    this.calma = calma; this.cel = Math.min(innerWidth, innerHeight) < 700;
    const r = this.r = new THREE.WebGLRenderer({ canvas: lienzoEl, antialias: true, preserveDrawingBuffer: guarda, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.88;
    this.dpr = Math.min(devicePixelRatio || 1, this.cel ? 2 : 1.75);
    const e = this.e = new THREE.Scene();
    e.background = lienzo(8, 512, (x) => { const g = x.createLinearGradient(0, 0, 0, 512); [['#5D6B85', 0], ['#8F93A6', 0.3], ['#C9B3AC', 0.56], ['#E6C9AE', 0.78], ['#EEDCC4', 1]].forEach(([c, p]) => g.addColorStop(p, c)); x.fillStyle = g; x.fillRect(0, 0, 8, 512); });
    e.fog = new THREE.Fog('#CDBDB2', 60, 130);
    const pm = new THREE.PMREMGenerator(r); e.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.cam = new THREE.PerspectiveCamera(38, 1, 0.5, 220);
    this.sol = new THREE.DirectionalLight('#FFD9AE', 2.7); this.sol.castShadow = true; const s = this.sol.shadow; s.mapSize.setScalar(this.cel ? 1536 : 2048); s.radius = 4; s.bias = -0.0005; s.normalBias = 0.035; this.solDir = new THREE.Vector3(-6, 13, 13);
    this.cielo = new THREE.HemisphereLight('#F4F1EE', '#8D7466', 0.6);
    this.foco = new THREE.SpotLight('#FFEBCF', 0, 30, 0.27, 0.8, 1.4); this.foco.castShadow = true; this.foco.shadow.mapSize.setScalar(1024); this.foco.shadow.bias = -0.0006; this.foco.shadow.normalBias = 0.03; this.foco.shadow.radius = 5; this.foco.shadow.autoUpdate = false;
    e.add(this.sol, this.sol.target, this.cielo, this.foco, this.foco.target);
    this.haz = crearReflector(); e.add(this.haz.cono);
    this.par = new Particulas(this.cel ? 700 : 1100); e.add(this.par.obj);
    this.oscuro = 0; this.oscuroMeta = 0; this.pos = [0, 0, 0];
    this.anims = []; this.cada = []; this.t = 0;
    // vista = qué se encuadra; la distancia se calcula sola según la pantalla
    this.vista = { x: 0, y: 5, z: 0, ancho: 8, alto: 10, elev: 0.08, giro: 0 }; this.act = { ...this.vista }; this.libre = { x: 0, y: 0, w: 1, h: 1 }; this.lib = { ...this.libre }; this.vel = 3.2; this.mano = null; this.balanceo = [0, 0]; this.bal = [0, 0]; this.sombra = 9; this.sacude = 0;
    this.mide(); addEventListener('resize', () => this.mide());
    this.antes = performance.now(); this.rueda = this.rueda.bind(this); this.lentos = 0;
  }
  mide() { this.w = innerWidth; this.h = innerHeight; this.r.setPixelRatio(this.dpr); this.r.setSize(this.w, this.h, false); this.alMedir?.(); }
  /** Zona de pantalla que no tapa el panel, en proporciones 0..1 */
  zonaLibre(x, y, w, h) { this.libre = { x, y, w: Math.max(0.3, w), h: Math.max(0.17, h) }; }
  anim(seg, f, curva = suave.io, espera = 0) {
    if (this.calma) { seg = Math.min(seg, 0.18); espera = 0; }
    return new Promise(ok => this.anims.push({ t: -espera, seg, f, curva, ok }));
  }
  espera(seg) { return this.anim(seg, () => {}, suave.lineal); }
  camara(v, vel = 3.2) { Object.assign(this.vista, v); this.vel = this.calma ? 14 : vel; }
  salta() { Object.assign(this.act, this.vista); Object.assign(this.lib, this.libre); }
  apunta(x, y, z) { this.pos = [x, y, z]; }
  /** Dibuja otra vista un instante y vuelve a la actual en el mismo cuadro: así nada se traba al llegar ahí */
  asoma(v) {
    const { act, lib, sombra, oAntes, D } = this; this.act = { ...this.vista, ...v }; this.sombra = 9; const o = this.vista; this.vista = this.act; this.mueveCamara(0); this.luces(0); this.r.render(this.e, this.cam);
    Object.assign(this, { act, lib, sombra, oAntes, D, vista: o }); this.mueveCamara(0); this.luces(0); this.r.render(this.e, this.cam);
  }
  arranca() { this.antes = performance.now(); requestAnimationFrame(this.rueda); }
  rueda(ahora) { if (!document.hidden) { const dt = Math.min(0.05, (ahora - this.antes) / 1000); this.regula((ahora - this.antes) / 1000); this.paso(dt); } this.antes = ahora; requestAnimationFrame(this.rueda); }
  // Si el teléfono batalla, baja la definición antes que la fluidez
  regula(real) { if (real > 0.034 && real < 0.3) this.lentos++; else this.lentos = Math.max(0, this.lentos - 0.5); if (this.lentos > 45 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.25); this.lentos = 0; this.mide(); } }
  paso(dt) {
    this.t += dt;
    const lista = this.anims; this.anims = []; const listos = [];
    for (const a of lista) { a.t += dt; if (a.t < 0) { this.anims.push(a); continue; } const k = clamp(a.t / a.seg); a.f(a.curva(k), k); if (k < 1) this.anims.push(a); else listos.push(a.ok); }
    listos.forEach(f => f());
    for (const f of this.cada) f(dt, this.t);
    this.mueveCamara(dt); this.luces(dt); this.par.actualiza(dt, this.h * this.dpr);
    this.r.render(this.e, this.cam);
  }
  mueveCamara(dt) {
    const k = 1 - Math.exp(-dt * this.vel), a = this.act, v = this.vista, L = this.lib;
    for (const c in v) a[c] = lerp(a[c], v[c], k); const k2 = 1 - Math.exp(-dt * 5); for (const c in L) L[c] = lerp(L[c], this.libre[c], k2);
    this.bal[0] = lerp(this.bal[0], this.balanceo[0], 1 - Math.exp(-dt * 3)); this.bal[1] = lerp(this.bal[1], this.balanceo[1], 1 - Math.exp(-dt * 3));
    this.cam.aspect = this.w / this.h;
    const tan = Math.tan(this.cam.fov * Math.PI / 360), D = Math.max(a.alto / (2 * tan * L.h), a.ancho / (2 * tan * this.cam.aspect * L.w)), el = a.elev - this.bal[1] * 0.035, gi = a.giro + this.bal[0] * 0.05;
    const s = this.sacude; this.sacude = Math.max(0, s - dt * 1.8);
    if (this.mano) { this.cam.position.copy(this.mano.p); this.cam.lookAt(this.mano.o); }
    else { this.cam.position.set(a.x + Math.sin(gi) * Math.cos(el) * D + Math.sin(this.t * 60) * s * 0, a.y + Math.sin(el) * D + Math.cos(this.t * 47) * s * 0, a.z + Math.cos(gi) * Math.cos(el) * D); this.cam.lookAt(a.x, a.y, a.z); }
    this.cam.setViewOffset(this.w, this.h, (0.5 - (L.x + L.w / 2)) * this.w, (0.5 - (L.y + L.h / 2)) * this.h, this.w, this.h); this.cam.updateProjectionMatrix(); this.D = D;
  }
  luces(dt) {
    this.oscuro = lerp(this.oscuro, this.oscuroMeta, 1 - Math.exp(-dt * 4.2)); const o = this.oscuro, a = this.act;
    this.e.environmentIntensity = lerp(0.5, 0.12, o); this.sol.intensity = lerp(2.7, 0.1, o); this.cielo.intensity = lerp(0.55, 0.1, o); this.foco.intensity = o * 150; if (Math.abs(o - (this.oAntes ?? -1)) > 0.002) { this.oAntes = o; luminosos.forEach(([m, i]) => { m.emissiveIntensity = i * lerp(1, 0.12, o); }); }
    const f = this.mano ? this.mano.o : a, t = this.sombra; this.sol.target.position.set(f.x, Math.max(1, f.y - 1), f.z); this.sol.position.copy(this.sol.target.position).addScaledVector(this.solDir, 1.6);
    const c = this.sol.shadow.camera; if (Math.abs(c.right - t) > 0.01) { Object.assign(c, { left: -t, right: t, top: t, bottom: -t, near: 1, far: 70 }); c.updateProjectionMatrix(); }
    const [x, y, z] = this.pos; this.foco.position.set(x, y + 9.2, z + 2.0); this.foco.target.position.set(x, y + 0.4, z); this.foco.shadow.autoUpdate = o > 0.02;
    this.haz.cono.position.set(x, y + 4.5, z + 0.1); this.haz.cono.visible = o > 0.01; this.haz.mat.uniforms.op.value = o * 0.5; this.haz.mat.uniforms.t.value = this.t;
  }
}
