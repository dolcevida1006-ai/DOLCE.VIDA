// =====================================================================
// RECORTE — de la foto de una galleta a su figura: quita el fondo y saca el contorno.
// Con eso la página de clientes le da volumen. Todo pasa en el teléfono, nada sale de aquí.
// =====================================================================
const LADO = 320;
const lin = (v) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; }, f3 = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 0.138;
/** Color como lo ve el ojo: luz por un lado y tono por otro, para no confundir la sombra con la galleta */
function aLab(d) {
  const n = d.length / 4, o = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const r = lin(d[i * 4]), g = lin(d[i * 4 + 1]), b = lin(d[i * 4 + 2]), x = f3((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f3(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f3((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); o[i * 3] = 116 * y - 16; o[i * 3 + 1] = 500 * (x - y); o[i * 3 + 2] = 200 * (y - z); }
  return o;
}
const mediana = (l) => l.sort((a, b) => a - b)[l.length >> 1];
function suaviza(m, W, H, r) { // promedio en caja, dos pasadas
  let a = Float32Array.from(m), b = new Float32Array(a.length);
  for (let v = 0; v < 2; v++) for (const [n, k, paso, salto] of [[H, W, 1, W], [W, H, W, 1]]) { for (let j = 0; j < n; j++) { let s = 0; const o = j * salto, en = (i) => a[o + Math.min(k - 1, Math.max(0, i)) * paso]; for (let i = -r; i <= r; i++) s += en(i); for (let i = 0; i < k; i++) { b[o + i * paso] = s / (2 * r + 1); s += en(i + r + 1) - en(i - r); } } [a, b] = [b, a]; }
  return a;
}
/** Quita lo que toca la orilla y se parece al fondo; se queda con la mancha más grande, sin hoyos */
function mascara(lab, W, H, tol) {
  const N = W * H, orilla = []; for (let i = 0; i < W; i++) orilla.push(i, (H - 1) * W + i); for (let j = 0; j < H; j++) orilla.push(j * W, j * W + W - 1);
  const f = [0, 1, 2].map(k => mediana(orilla.map(i => lab[i * 3 + k]))), fondo = new Uint8Array(N), pila = [];
  const lejos = (i) => { const l = lab[i * 3] - f[0]; return Math.hypot(l * (l < 0 ? 0.3 : 0.6), (lab[i * 3 + 1] - f[1]) * 1.15, (lab[i * 3 + 2] - f[2]) * 1.15); };
  for (const i of orilla) if (!fondo[i] && lejos(i) < tol * 1.3) { fondo[i] = 1; pila.push(i); }
  while (pila.length) { const i = pila.pop(), x = i % W; for (const v of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (v >= 0 && v < N && !fondo[v] && lejos(v) < tol) { fondo[v] = 1; pila.push(v); } }
  let s = suaviza(Array.from(fondo, x => 1 - x), W, H, 3); const figura = s.map(v => v > 0.56 ? 1 : 0);
  const marca = new Int32Array(N); let mejor = 0, cuanto = 0, id = 0;
  for (let i = 0; i < N; i++) { if (!figura[i] || marca[i]) continue; id++; let n = 0; const p = [i]; marca[i] = id; while (p.length) { const q = p.pop(), x = q % W; n++; for (const v of [x ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) if (v >= 0 && v < N && figura[v] && !marca[v]) { marca[v] = id; p.push(v); } } if (n > cuanto) { cuanto = n; mejor = id; } }
  return { m: marca.map(v => v === mejor && mejor ? 1 : 0), cuanto };
}
/** Recorre la orilla de la mancha (sin hoyos) y la deja en `n` puntos parejos */
function contorno(m, W, H, n) {
  const es = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x]; let ini = m.indexOf(1); if (ini < 0) return null;
  const V = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], P = []; let x = ini % W, y = ini / W | 0, d = 0; const x0 = x, y0 = y;
  for (let k = 0; k < W * H; k++) { P.push([x + 0.5, y + 0.5]); let q = (d + 6) % 8, hay = false; for (let i = 0; i < 8; i++, q = (q + 1) % 8) if (es(x + V[q][0], y + V[q][1])) { x += V[q][0]; y += V[q][1]; d = q; hay = true; break; } if (!hay || (x === x0 && y === y0 && k > 2)) break; }
  if (P.length < 40) return null;
  const L = P.length, r = Math.max(2, Math.round(L / 90)), S = P.map((_, i) => { let a = 0, b = 0; for (let k = -r; k <= r; k++) { const p = P[(i + k + L) % L]; a += p[0]; b += p[1]; } return [a / (2 * r + 1), b / (2 * r + 1)]; });
  const largo = [0]; for (let i = 1; i <= L; i++) largo.push(largo[i - 1] + Math.hypot(S[i % L][0] - S[i - 1][0], S[i % L][1] - S[i - 1][1]));
  const sale = []; for (let i = 0, j = 0; i < n; i++) { const t = largo[L] * i / n; while (largo[j + 1] < t) j++; const k = (t - largo[j]) / (largo[j + 1] - largo[j] || 1), a = S[j], b = S[(j + 1) % L]; sale.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
  return sale;
}
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/**
 * fuente: imagen o canvas, con la galleta más o menos al centro y algo de fondo alrededor.
 * tol: qué tanto se quita (6 a 40). Devuelve { foto, borde } o null si no se distingue la figura.
 * foto es un cuadro ya centrado; borde son 64 puntos (x,y de 0 a 255) en hexadecimal.
 */
export function recorta(fuente, { tol = 20, lado = 256, calidad = 0.84, canvas = false } = {}) {
  const w0 = fuente.naturalWidth || fuente.width, h0 = fuente.naturalHeight || fuente.height, k = LADO / Math.max(w0, h0), W = Math.max(8, Math.round(w0 * k)), H = Math.max(8, Math.round(h0 * k));
  const c = lienzo(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(fuente, 0, 0, W, H);
  const { m, cuanto } = mascara(aLab(x.getImageData(0, 0, W, H).data), W, H, tol); if (cuanto < W * H * 0.04) return null;
  const P = contorno(m, W, H, 64); if (!P) return null;
  // un pelito hacia adentro, para que no se asome el fondo
  const Q = P.map((p, i) => { const a = P[(i + 63) % 64], b = P[(i + 1) % 64], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [p[0] - ty / l * 1.6, p[1] + tx / l * 1.6]; });
  const xs = Q.map(p => p[0]), ys = Q.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), e = Math.min(...ys), f = Math.max(...ys), t = Math.max(b - a, f - e) * 1.04, ox = (a + b - t) / 2, oy = (e + f - t) / 2;
  const s = lienzo(lado, lado), y = s.getContext('2d'); y.imageSmoothingQuality = 'high'; y.fillStyle = '#C99355'; y.fillRect(0, 0, lado, lado); y.drawImage(fuente, ox / k, oy / k, t / k, t / k, 0, 0, lado, lado);
  const borde = Q.map(([px, py]) => [(px - ox) / t, (py - oy) / t].map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')).join('');
  if (canvas) return { canvas: s, borde };
  let q = calidad, foto = s.toDataURL('image/jpeg', q); while (foto.length > 34000 && q > 0.4) foto = s.toDataURL('image/jpeg', q -= 0.1);
  return { foto, borde };
}
