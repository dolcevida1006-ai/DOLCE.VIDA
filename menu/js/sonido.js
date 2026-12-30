// Sonidos hechos en el momento (sin archivos que descargar).
let ctx, sal; let activo = localStorage.getItem('dv_menu_sonido') !== '0';
export const sonidoActivo = () => activo;
export function alternarSonido() { activo = !activo; try { localStorage.setItem('dv_menu_sonido', activo ? '1' : '0'); } catch { /* privado */ } if (activo) { despierta(); suena('campana'); } return activo; }
export function despierta() { if (!activo) return; try { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); sal = ctx.createGain(); sal.gain.value = 0.22; const c = ctx.createDynamicsCompressor(); sal.connect(c); c.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); } catch { activo = false; } }
function nota(f, en = 0, dur = 0.25, { tipo = 'sine', vol = 0.5, a = f } = {}) { const t = ctx.currentTime + en, o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, a), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(sal); o.start(t); o.stop(t + dur + 0.02); }
function soplo(en, dur, f0, f1, vol = 0.3) { const t = ctx.currentTime + en, n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; q.type = 'bandpass'; q.Q.value = 1.1; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(q); q.connect(g); g.connect(sal); s.start(t); }
const S = {
  toque: () => nota(720, 0, 0.09, { vol: 0.25, a: 980 }),
  campana: () => [1319, 1760, 2637].forEach((f, i) => nota(f, i * 0.09, 0.9, { vol: 0.28 / (i + 1) })),
  puerta: () => { S.campana(); soplo(0.1, 1.1, 200, 900, 0.22); },
  apaga: () => { nota(240, 0, 0.16, { tipo: 'triangle', vol: 0.4, a: 90 }); nota(1568, 0.28, 1.2, { vol: 0.16 }); nota(2349, 0.36, 1.2, { vol: 0.1 }); },
  prende: () => nota(330, 0, 0.18, { tipo: 'triangle', vol: 0.3, a: 660 }),
  vuela: () => soplo(0, 0.55, 300, 1700, 0.28),
  cae: () => { nota(170, 0, 0.2, { vol: 0.9, a: 60 }); nota(880, 0.03, 0.16, { vol: 0.16, a: 1320 }); },
  banda: () => soplo(0, 1.1, 240, 380, 0.12),
  crece: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.06, 0.24, { tipo: 'triangle', vol: 0.3 })),
  mide: () => nota(523, 0, 0.6, { vol: 0.12, a: 784 }),
  duya: () => { soplo(0, 0.5, 900, 300, 0.22); nota(180, 0, 0.4, { tipo: 'triangle', vol: 0.2, a: 120 }); },
  pop: () => { nota(660, 0, 0.2, { vol: 0.25, a: 640 }); nota(1320, 0.02, 0.35, { vol: 0.08 }); },
  tapa: () => { nota(120, 0, 0.16, { vol: 0.9, a: 55 }); soplo(0, 0.12, 800, 300, 0.4); },
  liston: () => soplo(0, 0.6, 1200, 3800, 0.16),
  motor: () => { nota(62, 0, 2.2, { tipo: 'triangle', vol: 0.2, a: 105 }); soplo(0, 2, 160, 380, 0.12); },
  fiesta: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => nota(f, i * 0.09, 0.7, { tipo: 'triangle', vol: 0.3 })),
};
export function suena(n) { if (activo && ctx?.state === 'running') S[n]?.(); }
