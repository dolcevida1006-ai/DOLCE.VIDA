// Partículas: un solo sistema para brillos, polvo de azúcar, pétalos, corazones, confeti y chispas.
import { THREE, TAU } from './base.js';

const TIPOS = { brillo: 0, polvo: 1, corazon: 2, petalo: 3, confeti: 4, migaja: 5, moneda: 6, humo: 7 };
function atlas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  const en = (i, f) => { x.save(); x.translate((i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 64); x.fillStyle = '#fff'; f(); x.restore(); };
  const suave = (r, a) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); };
  en(0, () => { suave(34, 0.42); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -58); x.quadraticCurveTo(4, -4, 58, 0); x.quadraticCurveTo(4, 4, 0, 58); x.quadraticCurveTo(-4, 4, -58, 0); x.quadraticCurveTo(-4, -4, 0, -58); x.fill(); });
  en(1, () => suave(58, 1));
  en(2, () => { x.beginPath(); x.moveTo(0, 48); x.bezierCurveTo(-78, -6, -42, -62, 0, -24); x.bezierCurveTo(42, -62, 78, -6, 0, 48); x.fill(); });
  en(3, () => { x.beginPath(); x.moveTo(0, 50); x.bezierCurveTo(-52, 14, -34, -50, -7, -46); x.lineTo(0, -36); x.lineTo(7, -46); x.bezierCurveTo(34, -50, 52, 14, 0, 50); x.fill(); x.strokeStyle = 'rgba(200,90,130,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 40); x.lineTo(0, -20); x.stroke(); });
  en(4, () => { x.beginPath(); x.roundRect(-20, -40, 40, 80, 8); x.fill(); });
  en(5, () => { x.beginPath(); for (let i = 0; i < 7; i++) x.lineTo(Math.cos(i * TAU / 7) * (34 + (i % 3) * 7), Math.sin(i * TAU / 7) * (34 + (i % 2) * 9)); x.fill(); });
  en(6, () => { x.beginPath(); x.roundRect(-46, -13, 92, 26, 13); x.fill(); });
  en(7, () => { suave(62, 0.6); });
  const t = new THREE.CanvasTexture(c); t.flipY = false; return t;
}

export class Particulas {
  constructor(max = 900) {
    this.max = max; this.vivas = []; this.libres = [];
    const g = new THREE.BufferGeometry(), a = (n, k) => { const at = new THREE.BufferAttribute(new Float32Array(max * k), k); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); return at; };
    this.pos = a('position', 3); this.col = a('color', 4); this.dat = a('dato', 4); // tamaño, giro, tipo, aditivo
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { mapa: { value: atlas() }, alto: { value: 800 } }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 color; attribute vec4 dato; uniform float alto; varying vec4 vC; varying vec4 vD;
        void main(){ vC=color; vD=dato; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(alto*.085, dato.x*alto*projectionMatrix[1][1]*.5/max(.1,-p.z)); }`,
      fragmentShader: `uniform sampler2D mapa; varying vec4 vC; varying vec4 vD;
        void main(){ vec2 q=gl_PointCoord-.5; float s=sin(vD.y),c=cos(vD.y); q=mat2(c,-s,s,c)*q; if(max(abs(q.x),abs(q.y))>.49) discard; float t=floor(vD.z+.5); vec2 uv=(vec2(mod(t,4.),floor(t/4.))+q+.5)*vec2(.25,.5);
        float a=texture2D(mapa,uv).a*vC.a; if(a<.004) discard; gl_FragColor=vec4(vC.rgb*a, a*(1.-vD.w));
        #include <colorspace_fragment>
        }`,
    });
    this.obj = new THREE.Points(g, this.mat); this.obj.frustumCulled = false; this.obj.renderOrder = 20; this.c = new THREE.Color();
  }
  una(o) {
    // aspecto sobrio: destellos finos y polvo dorado en vez de corazones
    if (o.tipo === 'corazon' || o.tipo === 'migaja') o = { ...o, tipo: 'polvo', tam: (o.tam || 0.2) * 0.4 }; else if (o.tipo === 'brillo' || o.tipo === 'confeti') o = { ...o, tam: (o.tam || 0.2) * 0.55 }; else if (o.tipo === 'humo') o = { ...o, op: (o.op ?? 1) * 0.35 };
    if (this.vivas.length >= this.max) this.vivas.shift();
    this.c.set(o.color || '#ffffff');
    this.vivas.push({ x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, roce: o.roce ?? 0.6, t: -(o.espera || 0), dur: o.dur || 1.2, tam: o.tam || 0.2, crece: o.crece || 0, giro: o.giro ?? Math.random() * TAU, vg: o.vg || 0, tipo: TIPOS[o.tipo] ?? 0, add: o.add ?? 0, r: this.c.r, gr: this.c.g, b: this.c.b, op: o.op ?? 1, onda: o.onda || 0, piso: o.piso, titila: o.titila || 0, f: Math.random() * 9 });
  }
  /** Estallido en todas direcciones */
  estalla([x, y, z], n, o = {}) {
    const cs = o.colores || ['#ffffff'];
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = Math.acos(1 - Math.random() * (o.arriba ? 1 : 2)), v = (o.vel || 3) * (0.35 + Math.random() * 0.75); this.una({ ...o, x: x + (Math.random() - 0.5) * (o.radio || 0), y: y + (Math.random() - 0.5) * (o.radioY ?? o.radio ?? 0), z: z + (Math.random() - 0.5) * (o.radio || 0), vx: Math.cos(a) * Math.sin(e) * v, vy: Math.cos(e) * v, vz: Math.sin(a) * Math.sin(e) * v, color: cs[i % cs.length], tipo: Array.isArray(o.tipo) ? o.tipo[i % o.tipo.length] : o.tipo, tam: (o.tam || 0.2) * (0.55 + Math.random() * 0.8), dur: (o.dur || 1.2) * (0.6 + Math.random() * 0.7), vg: (Math.random() - 0.5) * (o.vg ?? 5) }); }
  }
  /** Anillo que se abre a ras del suelo */
  anillo([x, y, z], n, o = {}) { for (let i = 0; i < n; i++) { const a = i / n * TAU, v = (o.vel || 3.4) * (0.8 + Math.random() * 0.4); this.una({ tipo: 'humo', tam: 0.55, crece: 0.8, dur: 0.75, op: 0.5, roce: 3, ...o, x: x + Math.cos(a) * (o.r || 0.6), y: y + 0.08, z: z + Math.sin(a) * (o.r || 0.6), vx: Math.cos(a) * v, vy: 0.35, vz: Math.sin(a) * v }); } }
  actualiza(dt, alto) {
    this.mat.uniforms.alto.value = alto; let n = 0; const P = this.pos.array, K = this.col.array, D = this.dat.array, sigue = [];
    for (const p of this.vivas) {
      p.t += dt; if (p.t >= p.dur) continue; sigue.push(p); if (p.t < 0) continue;
      const r = Math.exp(-p.roce * dt); p.vx *= r; p.vy = p.vy * r - p.g * dt; p.vz *= r;
      p.x += (p.vx + Math.sin(p.t * 2.2 + p.f) * p.onda) * dt; p.y += p.vy * dt; p.z += (p.vz + Math.cos(p.t * 1.7 + p.f) * p.onda * 0.6) * dt; p.giro += p.vg * dt;
      if (p.piso !== undefined && p.y < p.piso) { p.y = p.piso; p.vy = Math.abs(p.vy) * 0.3; p.vx *= 0.6; p.vz *= 0.6; p.vg *= 0.5; }
      const k = p.t / p.dur, entra = Math.min(1, k * 9), sale = Math.min(1, (1 - k) * 2.6), brilla = p.titila ? 0.45 + 0.55 * Math.sin(p.t * p.titila + p.f) : 1;
      P.set([p.x, p.y, p.z], n * 3); K.set([p.r, p.gr, p.b, p.op * entra * sale * brilla], n * 4); D.set([p.tam * (1 + p.crece * p.t), p.giro, p.tipo, p.add], n * 4); n++;
    }
    this.vivas = sigue; this.obj.geometry.setDrawRange(0, n); this.pos.needsUpdate = this.col.needsUpdate = this.dat.needsUpdate = true;
  }
}
