// El recorrido: calle → vitrina → tamaño → decoración → caja → entrega.
import { THREE, TAU, clamp, lerp, grupo, pieza, cil, M, poner } from './base.js';
import { Escena, suave } from './escena.js';
import { crearPostre } from './postres.js';
import * as T from './tienda.js';
import * as A from './adornos.js';
import { prepara } from './galletas.js';
import { PRODUCTOS, SECCIONES, DECORACIONES, LISTONES, dinero, opciones } from './productos.js';
import { conMezcla, reparte, presDe, totalDe, nombreDe, detalles, cuenta, costoEnvio, kmDesde, solicitud, folio, imagenCotizacion } from './cotiza.js';
import { NEGOCIO, ENVIO, FECHAS, HORARIOS, OCASIONES, ENVIAR, iso, dia, disponible, proximos } from './config.js';
import { LLAVE, recorteCss } from './datos.js';
import { manda, falla, vista, deprueba, hayNuevo } from './nube.js';
import { mio, clave as claveSecreta, recuerda, olvida } from './mio.js';
import { marca, ponMedir, PASO } from './visitas.js';
import * as Mias from './mias.js';
import { abrirMapa, cerrarMapa } from './mapa.js';
import { abrirEventos } from './eventos.js';
import { suena, despierta, sonidoActivo, alternarSonido } from './sonido.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = T.X, BY = T.BANDA.y + 0.02, BZ = T.BANDA.z;
const PASOS = ['elige', 'tamano', 'decora', 'empaca', 'entrega'], NOMBRE = { elige: 'Elige', tamano: 'Cantidad', decora: 'Detalles', empaca: 'Empaque', entrega: 'Entrega' };
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
const guardado = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };

let E, fachada, medidor, maquina, camion, recoger, banda, vitrinas = [], items = {}, carro, giro, plato, dentro;
const st = { paso: 'carga', sec: 0, ocupado: false, actual: null, pedidos: [], modo: ENVIO.domicilio ? 'domicilio' : 'recoger', fecha: null, hora: '', lugar: { dir: '', ref: '', km: null }, datos: { nombre: '', telefono: '', ocasion: '', notas: '' }, giroV: 0 };

// ---------- Pequeñas ayudas de pantalla ----------
function pista(t) { const p = $('#pista'); p.textContent = t || p.textContent; p.classList.toggle('ve', !!t); }
let tAviso; function aviso(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('ve'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ve'), 2600); }
const ancha = () => innerWidth >= 900;
function acomoda() {
  if (!E) return; const p = $('#panel'), con = p.classList.contains('ve'), arriba = st.paso === 'calle' ? 0.03 : (document.body.classList.contains('con-pasos') ? (ancha() ? 0.1 : 126 / innerHeight) : 58 / innerHeight);
  if (con && ancha()) E.zonaLibre(0, arriba, 1 - (p.offsetWidth + innerWidth * 0.05) / innerWidth, 1 - arriba - 0.03);
  else E.zonaLibre(0, arriba, 1, 1 - arriba - (con ? (p.offsetHeight + 14) / innerHeight : st.paso === 'vitrina' ? 82 / innerHeight : 0.02));
}
function panel(html) { const p = $('#panel'); if (html) { p.innerHTML = html; p.scrollTop = 0; p.classList.add('ve'); } else p.classList.remove('ve'); acomoda(); }
/** Anota en qué paso va la visita, para que la pastelería sepa dónde se quedan sus clientes */
function mide(mas = {}, cual) {
  const n = cual ?? (st.paso === 'entrega' ? PASO[st.sub] ?? 6 : PASO[st.paso]); if (n == null) return; const l = st.actual && !st.pedidos.includes(st.actual) && n > 2 ? [...st.pedidos, st.actual] : st.pedidos;
  marca(n, { visto: st.actual ? nombreDe(st.actual) : '', pedido: l.map(nombreDe), total: st.paso === 'entrega' ? cuenta(st).total : l.reduce((s, a) => s + (a.medida ? 0 : totalDe(a)), 0), ...mas });
}
function paso(n) {
  if (n !== 'entrega') st.sub = ''; st.paso = n; setTimeout(mide, 0); document.body.dataset.paso = n; const i = PASOS.indexOf(n), con = i >= 0; document.body.classList.toggle('con-pasos', con);
  if (con) { const dec = !st.actual || PRODUCTOS[st.actual.id].decora; $('#pasos').innerHTML = PASOS.map((p, k) => `<li data-n="${k + 1}" class="${k < i ? 'hecho' : k === i ? 'va' : ''}${p === 'decora' && !dec ? ' salta-paso' : ''}"${k === i ? ' aria-current="step"' : ''}>${NOMBRE[p]}</li>`).join(''); }
}
function pintaBarra() {
  const n = st.pedidos.length, b = $('.cajita'); b.hidden = !n; b.textContent = innerWidth < 480 ? `Cotización ${n}` : `Mi cotización (${n})`; $('[data-a=lista]').textContent = n && innerWidth < 480 ? 'Menú' : 'Ver menú';
  const nv = Mias.novedades(), m = $('#barra [data-a=mias]'); m.hidden = !mio.sol.length || (n > 0 && innerWidth < 480); m.classList.toggle('nuevo', !!nv.length); m.setAttribute('aria-label', nv.length ? 'Mis cotizaciones, hay novedades' : 'Mis cotizaciones');
  const av = $('#novedad'); av.hidden = !nv.length || st.pedidos.length > 0; if (nv.length) av.innerHTML = `<span><b>${mio.datos.nombre ? `Hola, ${esc(mio.datos.nombre.split(' ')[0])}` : 'Hola'}</b>${esc(Mias.textoAviso(nv[0]))}</span><i>Ver</i>`;
  const s = $('[data-a=sonido]'), on = sonidoActivo(); s.setAttribute('aria-pressed', on); s.innerHTML = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5Z" fill="currentColor"/>${on ? '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>' : '<path d="m16 9.5 5 5M21 9.5l-5 5"/>'}</svg>`;
}
const cab = (t, precio, antes = '') => `<div class="cab"><div><h2>${t}</h2></div><p class="precio" data-precio>${antes ? `<small>${antes}</small> ` : ''}${dinero(precio)}</p></div>`;
const total = () => st.pedidos.reduce((s, a) => s + totalDe(a), 0);
function pintaPrecio(v) { const p = $('[data-precio]'); if (!p) return; p.textContent = dinero(v); p.classList.remove('salta'); void p.offsetWidth; p.classList.add('salta'); }

// ---------- Vistas de cámara ----------
const VISTA = {
  calle: () => ({ x: 0, y: 5.5, z: T.FACHADA_Z, ancho: 9.7, alto: 12.8, elev: 0.02, giro: 0 }),
  vitrina: (i) => ({ x: X.vitrina(i), y: 6.15, z: 0, ancho: 7.5, alto: 10.4, elev: 0.085, giro: 0 }),
  foco: (x, t) => ({ x, y: BY + Math.max(0.55, t.y * 0.48), z: BZ, ancho: Math.max(3.1, t.x * 1.32), alto: Math.max(2.7, t.y * 1.75), elev: 0.25, giro: 0 }),
  tamano: (t) => ({ x: X.tamano, y: 2.85, z: 2.2, ancho: 4.7, alto: 4.6, elev: 0.16, giro: 0 }),
  surtido: (t) => ({ x: X.tamano, y: BY + Math.max(0.6, t.y * 0.5), z: BZ, ancho: 3.9, alto: Math.max(2.5, t.y * 1.32), elev: 0.2, giro: 0 }),
  decora: () => ({ x: X.decora, y: 2.8, z: 2, ancho: 5, alto: 5.2, elev: 0.17, giro: 0 }),
  empaca: (h = 4, w = 3.4) => ({ x: X.empaca, y: BY + (h + 0.9) / 2 - 0.1, z: BZ + 0.9, ancho: Math.max(3.2, w * (w > 2.8 ? 1.36 : 1.22)), alto: Math.max(3.1, h + 1.6), elev: 0.18, giro: -0.12 }),
  entrega: () => ({ x: X.entrega + 0.5, y: 2.9, z: BZ, ancho: 8.6, alto: 6, elev: 0.13, giro: -0.32 }),
};
const medida = (o) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());

// ---------- Construcción ----------
// Primero se arma solo lo que se va a ver; lo demás se prepara por detrás, de a poquito.
const respira = () => new Promise(r => setTimeout(r, 0));
const calmado = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 110 }) : setTimeout(r, 40)));
const compila = async (g) => { try { await E.r.compileAsync(g, E.cam, E.e); } catch { /* se compila al dibujar */ } };
const sube = async (g) => { const t = new Set(); g.traverse(o => [].concat(o.material || []).forEach(m => { for (const k of ['map', 'bumpMap', 'normalMap', 'emissiveMap']) if (m[k]) t.add(m[k]); })); for (const x of t) { await calmado(); E.r.initTexture(x); } };
const seccionDe = (id) => SECCIONES.findIndex(s => s.filas.flat().includes(id));
function hazFachada() { if (fachada) return; fachada = T.crearFachada(crearPostre); fachada.grupo.visible = fachada.brillo.visible = false; E.e.add(fachada.grupo, fachada.zona); }
function hazVitrina(i) {
  if (vitrinas[i]) return; const v = vitrinas[i] = T.crearVitrina(SECCIONES[i], X.vitrina(i), crearPostre); dentro.add(v.grupo);
  v.items.forEach(it => { items[it.id] = { ...it, sec: i, alza: 0, meta: 0 }; });
}
const ESTACIONES = [
  () => { medidor = T.crearMedidor(); return medidor.grupo; }, () => { maquina = T.crearDuya(); return maquina.grupo; },
  () => { camion = T.crearCamioneta(); recoger = T.crearRecoger(); camion.grupo.position.set(X.entrega + 0.6, 0, BZ); recoger.position.set(X.entrega + 0.6, 0, BZ); recoger.visible = false; return [camion.grupo, recoger]; }, () => T.crearCalleEntrega(),
];
function hazEstaciones(cuantas = 9) { while (cuantas-- > 0 && ESTACIONES.length) dentro.add(ESTACIONES.shift()()); }
async function construye(directo, primera) {
  const barra = (k, t) => { $('.avance i').style.transform = `scaleX(${k})`; if (t) $('[data-carga]').textContent = t; };
  const letras = Promise.race([Promise.all(['700 40px "Cormorant Garamond"', '600 40px Figtree', '500 40px Figtree', '600 40px "Cormorant Garamond"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]);
  const galletas = Promise.all(Object.values(PRODUCTOS).filter(P => P.activo && P.disenos).map(prepara));
  barra(0.1, 'Abriendo la pastelería'); await respira();
  E = new Escena($('#escena'), { calma }); window.__dv = { E, st };
  if (calma) E.par.estalla = E.par.anillo = () => {};
  barra(0.25, 'Encendiendo el horno'); await letras; await galletas; await respira();
  dentro = new THREE.Group(); E.e.add(dentro); banda = T.crearBanda();
  if (directo) {
    dentro.add(T.crearLocal(), banda.grupo); barra(0.45, 'Horneando'); await respira();
    for (const id of SECCIONES[primera].filas.flat()) { crearPostre(PRODUCTOS[id].modelo, 'entero', {}); await respira(); }
    hazVitrina(primera);
  } else hazFachada();
  plato = pieza(cil(1.42, 1.42, 0.05, 56), M.metal('#D9BE8C', 0.3), 0, 0.0, 0); plato.receiveShadow = true; giro = new THREE.Group(); giro.position.y = 0.03; carro = grupo(plato, giro); carro.position.set(0, BY, BZ); carro.visible = false; E.e.add(carro);
  E.cada.push(vida); barra(0.75, 'Encendiendo las luces'); await compila(E.e); barra(1, 'Bienvenido');
}
/** Lo que falta de la tienda, sin que se note: se arma, se prepara y se dibuja una vez fuera de cámara */
async function completa(directo, primera) {
  const asoma = (v, calle = false) => { const d = dentro.visible, f = fachada?.grupo.visible; if (E.mano || st.ocupado) return; dentro.visible = !calle; if (fachada) fachada.grupo.visible = calle; E.asoma(v); dentro.visible = d; if (fachada) fachada.grupo.visible = f; };
  await E.r.compileAsync(E.e, E.cam).catch(() => {});
  if (!directo) { const l = T.crearLocal(); await compila(l); dentro.add(l, banda.grupo); await calmado(); }
  for (const i of SECCIONES.map((_, k) => k).sort((a, b) => Math.abs(a - primera) - Math.abs(b - primera))) {
    if (vitrinas[i]) continue;
    for (const id of SECCIONES[i].filas.flat()) { await calmado(); crearPostre(PRODUCTOS[id].modelo, 'entero', {}); }
    await calmado(); hazVitrina(i); await compila(vitrinas[i].grupo); await sube(vitrinas[i].grupo); await calmado(); asoma(VISTA.vitrina(i));
  }
  while (ESTACIONES.length) { await calmado(); hazEstaciones(1); }
  await compila(dentro); await sube(dentro); await calmado(); if (directo) { hazFachada(); await compila(fachada.grupo); await sube(fachada.grupo); }
  for (const v of [VISTA.tamano(), VISTA.decora(), VISTA.empaca(), VISTA.entrega()]) { await calmado(); asoma(v); }
  if (directo) { await calmado(); asoma(VISTA.calle(), true); }
  window.completo = true;
}

// ---------- Vida propia: partículas de ambiente y detalles que se mueven ----------
let prox = 0, chispaT = 0;
const deFrente = () => st.actual && ['elige', 'tamano'].includes(st.paso) && !!PRODUCTOS[st.actual.id].disenos; // las galletas se mecen, sin dar la espalda
function vida(dt, t) {
  const P = E.par, a = E.act, r = Math.random;
  if (calma) { giro.rotation.y += st.giroV * dt; st.giroV *= Math.exp(-dt * 3); return; }
  prox -= dt;
  if (prox < 0) {
    prox = 0.075; const pasos = st.paso;
    if (fachada?.grupo.visible || a.x > X.entrega - 6) { if (r() < 0.6) { const f = fachada?.grupo.visible ? T.FACHADA_Z : 0; P.una({ tipo: 'polvo', x: a.x - 6 + r() * 12, y: 0.6 + r() * 8, z: f + 1 + r() * 7, vx: 0.12, vy: 0.1, roce: 0, onda: 0.16, dur: 6, tam: 0.05 + r() * 0.06, color: '#FFDFA8', add: 0.85, op: 0.8, titila: 1.5 + r() * 2 }); } }
    else {
      P.una({ tipo: 'polvo', x: a.x - 4 + r() * 8, y: 1.5 + r() * 9, z: 1.8 + r() * 4, vx: (r() - 0.5) * 0.2, vy: 0.12, roce: 0, onda: 0.12, dur: 4.5, tam: 0.05 + r() * 0.07, color: '#FFE9BF', add: 0.8, op: 0.85, titila: 2 + r() * 3 });
      if (E.oscuro > 0.4) { const [x, y, z] = E.pos, g = r() * TAU, d = r() * 1.6; P.una({ tipo: 'brillo', x: x + Math.cos(g) * d, y: y + 0.4 + r() * 3.6, z: z + Math.sin(g) * d, vy: -0.22, roce: 0, onda: 0.12, dur: 1.9, tam: 0.1 + r() * 0.14, color: '#FFE9B8', add: 1, vg: 0.8, titila: 5 }); }
    }
    if (pasos === 'vitrina' && (chispaT += 1) > 14) { chispaT = 0; const v = vitrinas[st.sec]?.items || [], it = v[r() * v.length | 0]; if (it) P.una({ tipo: 'brillo', x: it.x + (r() - 0.5) * 1.5, y: it.y + 0.5 + r() * 0.9, z: 1.5, dur: 0.95, tam: 0.42, color: '#FFFFFF', add: 0.9, vg: 1.4 }); }
  }
  // letrero de abierto, llamas, giro
  if (fachada) fachada.puertas[0].children.at(-1).rotation.z = Math.sin(t * 1.3) * 0.02;
  giro.traverse(o => o.userData.llamas?.forEach(f => { f.scale.set(1 + Math.sin(t * 13 + f.userData.f) * 0.08, 1 + Math.sin(t * 17 + f.userData.f) * 0.16, 1); f.rotation.z = Math.sin(t * 7 + f.userData.f) * 0.09; }));
  if (!arrastre?.gira) { giro.rotation.y += st.giroV * dt + (['elige', 'tamano'].includes(st.paso) && !st.actual?.caja && !deFrente() ? 0.22 * dt : 0); if (deFrente() && Math.abs(st.giroV) < 0.05 && !st.ocupado) { const r = Math.atan2(Math.sin(giro.rotation.y), Math.cos(giro.rotation.y)); giro.rotation.y = lerp(r, Math.sin(t * 0.7) * 0.3, 1 - Math.exp(-dt * 1.6)); } st.giroV *= Math.exp(-dt * 2.6); }
  for (const id in items) { const it = items[id]; it.alza = lerp(it.alza, it.meta, 1 - Math.exp(-dt * 9)); it.base.position.y = it.y + it.alza * 0.12; it.base.scale.setScalar(it.s * (1 + it.alza * 0.06)); it.modelo.rotation.y = it.meta ? it.modelo.rotation.y + dt * 1.1 : lerp(it.modelo.rotation.y, -0.3, 1 - Math.exp(-dt * 4)); }
  const ve = 1 - Math.min(1, E.oscuro * 1.4); vitrinas[st.sec]?.items.forEach(i => { i.etiqueta.material.opacity = ve; });
  if (camion?.anda) { const v = camion.v; camion.ruedas.forEach(w => { w.rotation.z -= v * dt / 0.7; }); }
  if (st.actual?.caja) st.actual.caja.etiqueta.rotation.z = Math.sin(t * 1.9) * 0.05;
}

// ---------- Calle y entrada ----------
async function aLaCalle(rapido) {
  if (st.ocupado) return; st.ocupado = true; if (st.actual) limpia(); hazFachada(); E.oscuroMeta = 0; fachada.grupo.visible = fachada.brillo.visible = true; dentro.visible = false; pista(''); panel(''); paso('calle'); E.sombra = 12; E.camara(VISTA.calle()); acomoda(); E.salta();
  fachada.puertas.forEach(p => { p.rotation.y = 0; }); if (!rapido) E.par.estalla([2.5, 3, T.FACHADA_Z + 1], 16, { tipo: 'brillo', colores: ['#fff', '#FFE9B8'], vel: 2, tam: 0.3 }); pista('Toca la puerta para entrar'); st.ocupado = false;
}
function posicionDe(v) { // dónde queda la cámara para esa vista
  const L = E.libre, tan = Math.tan(E.cam.fov * Math.PI / 360), D = Math.max(v.alto / (2 * tan * L.h), v.ancho / (2 * tan * (innerWidth / innerHeight) * L.w)); return new THREE.Vector3(v.x + Math.sin(v.giro) * Math.cos(v.elev) * D, v.y + Math.sin(v.elev) * D, v.z + Math.cos(v.giro) * Math.cos(v.elev) * D);
}
async function entrar() {
  if (st.ocupado) return; st.ocupado = true; despierta(); suena('puerta'); pista(''); hazVitrina(0); const F = T.FACHADA_Z, px = fachada.puertaX;
  E.par.estalla([px, 2.4, F + 0.6], 46, { tipo: ['brillo', 'corazon', 'polvo'], colores: ['#FFF3CF', '#E2C48E', '#FFFFFF'], vel: 4, dur: 1.8, tam: 0.34, add: 0.4, g: 0.4 });
  E.anim(1.0, k => { fachada.puertas[0].rotation.y = 1.75 * k; fachada.puertas[1].rotation.y = -1.75 * k; }, suave.io);
  const p0 = E.cam.position.clone(), v = VISTA.vitrina(0); st.sec = 0; paso('vitrina'); acomoda(); const p3 = posicionDe(v), o0 = new THREE.Vector3(0, 5.1, F), o3 = new THREE.Vector3(v.x, v.y, v.z);
  const ruta = new THREE.CatmullRomCurve3([p0, new THREE.Vector3(px * 0.9, 3.4, F + 9), new THREE.Vector3(px, 2.75, F + 1.5), new THREE.Vector3(px * 0.92, 2.9, F - 2.2), p3.z < F - 3 ? p3 : new THREE.Vector3(p3.x, p3.y, F - 4)]), mira = new THREE.CatmullRomCurve3([o0, new THREE.Vector3(px, 2.9, F), new THREE.Vector3(px * 0.7, 3.6, 0), o3, o3]);
  if (!calma) { E.mano = { p: p0.clone(), o: o0.clone() }; await E.anim(2.7, k => { E.mano.p.copy(ruta.getPoint(k)); E.mano.o.copy(mira.getPoint(Math.min(1, k * 1.08))); if (E.mano.p.z < F + 9) { dentro.visible = true; fachada.brillo.visible = false; } if (E.mano.p.z < F - 0.8) fachada.grupo.visible = false; }, t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, 0.35); }
  fachada.grupo.visible = false; dentro.visible = true; E.sombra = 9; E.camara(v, 3.5); const ult = E.cam.position.clone(); E.salta(); E.mano = null;
  // si la vista final queda más lejos que la puerta, el resto se recorre con la propia cámara
  const D = p3.distanceTo(o3), d = ult.distanceTo(o3); if (d < D * 0.97 && !calma) { E.act.ancho = v.ancho * d / D; E.act.alto = v.alto * d / D; }
  guardado('dv_menu_visto', '1'); st.ocupado = false; aVitrina(0);
}
function aVitrina(i, vel = 3.4) {
  st.sec = clamp(i, 0, SECCIONES.length - 1); hazVitrina(st.sec); paso('vitrina'); if (fachada) fachada.grupo.visible = false; dentro.visible = true; panel(''); E.oscuroMeta = 0; E.sombra = 9; E.camara(VISTA.vitrina(st.sec), vel); try { sessionStorage.dv_sec = st.sec; } catch { /* sin memoria */ }
  const S = SECCIONES[st.sec]; $('#secciones').innerHTML = SECCIONES.map((s, k) => s.i ? '' : `<button data-a="sec" data-i="${k}" class="${s.id === S.id ? 'va' : ''}" aria-pressed="${s.id === S.id}">${s.nombre}${s.id === S.id && S.de > 1 ? `<small aria-label="vitrina ${S.i + 1} de ${S.de}">${Array.from({ length: S.de }, (_, q) => `<i class="${q === S.i ? 'va' : ''}"></i>`).join('')}</small>` : ''}</button>`).join('') + '<button class="para-evento" data-a="eventos">Eventos</button>'; { const z = $('#secciones'), v = $('.va', z); if (v) z.scrollLeft = v.offsetLeft - (z.clientWidth - v.offsetWidth) / 2; } if (pendiente) location.reload(); acomoda(); pista(aVitrina.visto ? '' : 'Toca un postre para verlo de cerca'); aVitrina.visto = true; clearTimeout(aVitrina.t); aVitrina.t = setTimeout(() => st.paso === 'vitrina' && pista(''), 4200);
}

// ---------- 1. Elegir ----------
const nuevo = (id) => { const P = PRODUCTOS[id], e = P.entero; return conMezcla({ id, modo: e ? 'entero' : 'pieza', n: e ? e.base || 1 : Math.max(6, P.pza.min || 1), pisos: 1, cant: 1, decos: new Set(), texto: 'Felicidades', liston: LISTONES.find(l => l.activo).id, nombre: '', tarjeta: '' }); };
function limpia() { giro.clear(); giro.rotation.y = 0; carro.visible = false; st.actual = null; for (const id in items) items[id].base.visible = true; }
async function elegir(id) {
  if (st.ocupado) return; st.ocupado = true; pista(''); hazVitrina(seccionDe(id)); hazEstaciones(); const it = items[id], P = PRODUCTOS[id]; it.meta = 0;
  if (st.sec !== it.sec || st.paso !== 'vitrina') { aVitrina(it.sec, 5); pista(''); await E.espera(0.75); }
  st.actual = nuevo(id); suena('apaga'); const x = X.vitrina(it.sec); carro.position.x = x; banda.avanza(x); giro.clear(); giro.rotation.y = -0.3; giro.scale.setScalar(1);
  const m = it.modelo.clone(); m.rotation.y = 0; giro.add(m); st.actual.modelo = m; carro.visible = true; it.base.visible = false; plato.scale.setScalar(0.001);
  const de = new THREE.Vector3(it.x - x, it.y - BY, it.z - BZ), a = new THREE.Vector3(0, 0.03, 0); E.apunta(it.x, it.y, 1.3); E.oscuroMeta = 1;
  const tam = medida(m); paso('elige');
  panel(`${cab(esc(P.nombre), P.desde, P.varia ? 'desde' : '')}<p class="desc">${esc(P.desc)}</p><div class="fila"><button class="btn atras dos" data-a="atras" aria-label="Regresar a la vitrina">←</button><button class="btn" data-a="sigue">Cotizar este</button></div><p class="nota">Deslízalo con el dedo para verlo por todos lados.</p>`);
  E.camara(VISTA.foco(x, tam), 2.6); suena('vuela');
  await E.anim(1.05, (k) => { giro.position.lerpVectors(de, a, k); giro.position.y += Math.sin(k * Math.PI) * 0.9; giro.position.z += Math.sin(k * Math.PI) * 1.3; giro.scale.setScalar(lerp(it.s, 1, k)); giro.rotation.y = -0.3 + k * TAU; E.apunta(x + giro.position.x, BY + giro.position.y * 0.6, lerp(1.3, BZ, k)); if (!calma) E.par.una({ tipo: 'brillo', x: x + giro.position.x + (Math.random() - 0.5), y: BY + giro.position.y + Math.random() * 1.2, z: BZ + giro.position.z, vy: -0.4, dur: 0.9, tam: 0.24, color: P.polvo[Math.random() * 3 | 0], add: 0.5, vg: 2 }); }, suave.io, 0.18);
  giro.rotation.y = -0.3; aterriza(P); E.apunta(x, BY, BZ); st.ocupado = false;
}
function aterriza(P, n = 40) {
  suena('cae'); E.sacude = calma ? 0 : 0.35; const x = carro.position.x, t = medida(giro);
  E.par.anillo([x, BY, BZ], 22, { r: t.x * 0.42, color: '#F3E6D2' }); E.par.estalla([x, BY + t.y * 0.5, BZ], n, { tipo: ['brillo', 'migaja', 'polvo'], colores: P.polvo, vel: 4.6, dur: 1.5, tam: 0.17, g: 3, roce: 1.2, radio: 1.2, arriba: true });
  E.anim(0.7, k => { giro.scale.set(1 + (1 - k) * 0.16, 1 - (1 - k) * 0.22, 1 + (1 - k) * 0.16); }, suave.elastico); E.anim(0.5, k => plato.scale.set(k, 1, k), suave.rebote);
}
async function devolver() {
  if (st.ocupado) return; st.ocupado = true; const it = items[st.actual.id], x = X.vitrina(it.sec); panel(''); suena('vuela'); E.oscuroMeta = 0; const a = new THREE.Vector3(it.x - x, it.y - BY, it.z - BZ), de = giro.position.clone(), r = giro.rotation.y % TAU;
  if (carro.position.x !== x || st.actual.montado) { limpia(); } else { E.camara(VISTA.vitrina(it.sec), 3); E.anim(0.3, k => plato.scale.set(1 - k + 0.001, 1, 1 - k + 0.001)); await E.anim(0.7, k => { giro.position.lerpVectors(de, a, k); giro.position.y += Math.sin(k * Math.PI) * 0.8; giro.position.z += Math.sin(k * Math.PI) * 1.2; giro.scale.setScalar(lerp(1, it.s, k)); giro.rotation.y = lerp(r, -0.3, k); }); limpia(); }
  suena('prende'); st.ocupado = false; aVitrina(it.sec);
}

// ---------- La banda ----------
async function viaja(x, vista, seg) {
  const x0 = carro.position.x, d = Math.abs(x - x0); if (d < 0.01) { E.camara(vista); return; } suena('banda'); E.oscuroMeta = 0; E.camara({ y: vista.y, z: vista.z, ancho: vista.ancho * 1.14, alto: vista.alto * 1.14, elev: vista.elev, giro: vista.giro }, 3.4);
  let ant = x0; await E.anim(seg || clamp(0.75 + d * 0.055, 0.9, 2.3), k => { const nx = lerp(x0, x, k), v = nx - ant; ant = nx; carro.position.x = nx; banda.avanza(nx); E.vista.x = nx; E.act.x = lerp(E.act.x, nx, 0.24); giro.rotation.z = clamp(v * 0.09, -0.06, 0.06); if (!calma && Math.random() < 0.5) E.par.una({ tipo: 'brillo', x: nx - Math.sign(x - x0) * 1.4, y: BY + Math.random() * 0.9, z: BZ + (Math.random() - 0.5) * 2, vy: 0.4, dur: 0.8, tam: 0.22, color: '#FFE9B8', add: 0.6, vg: 2 }); }, suave.io);
  giro.rotation.z = 0; E.camara(vista, 3.2);
}

// ---------- 2. Tamaño ----------
function monta(a) { // pone en la banda exactamente lo que se eligió, con sus adornos
  giro.traverse(o => o.userData.suelta?.()); const p = presDe(a), g = new THREE.Group(), m = p.modelos ? A.surtido(A.muestra(p.modelos).flatMap(([id, n]) => Array(n).fill(id)), !!PRODUCTOS[a.id].disenos) : A.arreglo(PRODUCTOS[a.id].modelo, p.forma, p.n, p.op || {}); g.add(m); a.charola = m.userData; a.g = g; a.montado = true; a.puestos = {}; const t = topeDe(a); if (t) for (const id of a.decos) { const d = creaAdorno(id, a); g.add(d); a.puestos[id] = d; }
  g.scale.setScalar(p.tam || 1); giro.clear(); giro.add(g); return g;
}
const topeDe = (a) => !a.medida && DECORACIONES.some(d => d.activo) && a.modo === 'entero' && PRODUCTOS[a.id].decora ? presDe(a).tope : null;
const conDecora = (a) => !!topeDe(a);
const limites = (a) => { const e = PRODUCTOS[a.id].entero; return a.modo === 'pieza' ? [PRODUCTOS[a.id].pza.min || 1, 200, 1] : e.fijo ? [1, 1, 1] : [e.min, e.max, 1]; };
function panelTamano() {
  if (st.actual.mezcla) return panelSurtido(); const a = st.actual, P = PRODUCTOS[a.id], e = P.entero, p = presDe(a), pza = a.modo === 'pieza', [mi, ma] = limites(a);
  const rap = (pza ? [6, 12, 18, 24, 50, 100] : [10, 15, 20, 30, 50, 80, 100, 150]).filter(n => n >= mi && n <= ma).slice(0, 6);
  panel(`${cab(e?.fijo ? esc(P.nombre) : pza ? '¿Cuántas piezas?' : '¿Para cuántas personas?', totalDe(a))}
    ${e && P.pza ? `<div class="fila seg"><button class="op" data-a="modoP" data-id="entero" aria-pressed="${!pza}">Pastel completo</button><button class="op" data-a="modoP" data-id="pieza" aria-pressed="${pza}">Por ${P.pza.nombre}</button></div>` : ''}
    ${e?.fijo && !pza ? '' : `<div class="fila personas"><input type="range" data-n min="${mi}" max="${ma}" value="${a.n}" aria-label="${pza ? 'Piezas' : 'Personas'}"><input type="number" data-n inputmode="numeric" min="${mi}" max="${ma}" value="${a.n}" aria-label="${pza ? 'Piezas' : 'Personas'}"></div>
    <div class="fila rapidas">${rap.map(n => `<button class="op" data-a="rapida" data-i="${n}" aria-pressed="${n === a.n}">${n}</button>`).join('')}</div>
    <p class="nota" data-mide>${textoMide(a)}</p>`}
    ${!pza && e?.pisos && a.n >= 25 ? `<div class="fila seg"><button class="op" data-a="pisos" data-i="1" aria-pressed="${a.pisos === 1}">Un piso</button><button class="op" data-a="pisos" data-i="2" aria-pressed="${a.pisos === 2}">Dos pisos</button></div>` : ''}
    ${pza ? '' : `<div class="fila"><b>¿Cuántos iguales?</b><div class="cuenta"><button data-a="menos" aria-label="Quitar uno">−</button><output>${a.cant}</output><button data-a="mas" aria-label="Agregar uno">+</button></div></div>`}
    <div class="fila"><button class="btn atras dos" data-a="atras" aria-label="Regresar">←</button><button class="btn" data-a="sigue">${conDecora(a) ? 'Elegir detalles' : 'Elegir empaque'}</button></div>`);
}
// Surtidos: cuántas de cada diseño o de cada sabor
const faltan = (a) => Math.max(0, (PRODUCTOS[a.id].pza.min || 1) - a.n);
function textoSurtido(a) {
  const P = PRODUCTOS[a.id], z = P.pza, f = faltan(a), piezas = (n) => presDe({ ...a, n, mezcla: {} }).nombre.replace(/ \(.*/, ''); if (f) return z.min > 1 ? `El pedido mínimo es de ${piezas(z.min)}.` : 'Elige al menos una pieza.';
  return `${piezas(a.n)}.${a.n > 18 ? ' Te mostramos 18.' : P.disenos && z.lote && a.n < z.lote ? ` El paquete de ${z.lote} sale en ${dinero(z.precioLote)}.` : ''}`;
}
function panelSurtido() {
  const a = st.actual, P = PRODUCTOS[a.id], o = opciones(a.id), varios = new Set(o.map(x => x.precio)).size > 1;
  panel(`${cab(P.disenos ? '¿Cuántas de cada una?' : '¿Cuántos de cada sabor?', totalDe(a))}
    <div class="surtido">${o.map(x => `<div class="pz" data-pz="${x.id}"><button class="pz-foto" data-a="mz" data-id="${x.id}" data-i="1" aria-label="Agregar ${esc(x.nombre)}">${x.diseno ? `<i style="${recorteCss(x.diseno)}"></i>` : foto(x.id)}</button><b>${esc(x.nombre)}</b>${varios ? `<small>${dinero(x.precio)}</small>` : ''}
      <div class="cuenta"><button data-a="mz" data-id="${x.id}" data-i="-1" aria-label="Quitar ${esc(x.nombre)}">−</button><input type="number" inputmode="numeric" min="0" max="200" data-mz="${x.id}" aria-label="Cuántas de ${esc(x.nombre)}"><button data-a="mz" data-id="${x.id}" data-i="1" aria-label="Agregar ${esc(x.nombre)}">+</button></div></div>`).join('')}</div>
    <div class="fila rapidas parejo"><span>Surtido de</span>${[6, 12, 18, 24, 50].filter(n => n >= (P.pza.min || 1)).slice(0, 4).map(n => `<button class="op" data-a="parejo" data-i="${n}">${n}</button>`).join('')}</div>
    <p class="nota" data-mide role="status"></p>
    <div class="fila"><button class="btn atras dos" data-a="atras" aria-label="Regresar">←</button><button class="btn" data-a="sigue" data-va></button></div>`); pintaSurtido();
}
function pintaSurtido() {
  const a = st.actual, f = faltan(a), va = $('[data-va]'); if (!va) return;
  $$('[data-pz]').forEach(c => { const n = a.mezcla[c.dataset.pz] || 0, i = $('input', c); c.classList.toggle('con', n > 0); if (document.activeElement !== i || +i.value !== n && i.value !== '') i.value = n; $('[data-i="-1"]', c).disabled = !n; });
  $$('[data-a=parejo]').forEach(b => b.setAttribute('aria-pressed', JSON.stringify(reparte(opciones(a.id).map(x => x.id), +b.dataset.i)) === JSON.stringify(a.mezcla)));
  $('#panel [data-mide]').textContent = textoSurtido(a); va.textContent = f ? `Agrega ${f} más` : 'Elegir empaque'; va.setAttribute('aria-disabled', !!f);
}
/** Cambia el surtido y lo acomoda en la charola; lo que se agrega cae en su lugar */
function ponMezcla(m, nueva) {
  const a = st.actual; if (!a?.mezcla || st.paso !== 'tamano') return; const antes = a.mezcla; a.mezcla = m; conMezcla(a);
  if (a.n > 200) { a.mezcla = antes; conMezcla(a); pintaSurtido(); return aviso('Para más de 200 piezas, cotízalo como evento'); }
  suena(nueva ? 'pop' : 'toque'); pintaSurtido(); pintaPrecio(totalDe(a)); if (st.ocupado || !a.montado) return;
  monta(a); a.dibujo = clave(a); E.camara(VISTA.surtido(medida(giro)), 3); if (calma) return; const id = nueva && (PRODUCTOS[a.id].disenos ? `${PRODUCTOS[a.id].modelo}:${nueva}` : PRODUCTOS[nueva].modelo), c = a.charola;
  if (!id) return void E.anim(0.35, k => giro.scale.setScalar(lerp(0.94, 1, k)), suave.sale);
  E.anim(0.5, k => c.mueve(id, (1 - k) * 1.5, (1 - k) * 2.4), suave.bota).then(() => { c.mueve(id, 0, 0); }); const t = medida(giro); E.par.estalla([carro.position.x, BY + t.y * 0.7, BZ + t.z * 0.4], 10, { tipo: ['brillo', 'migaja'], colores: PRODUCTOS[a.id].polvo, vel: 2.4, dur: 0.9, tam: 0.16, radio: 0.8, g: 1.5 });
}
function textoMide(a) { const p = presDe(a); return a.modo === 'pieza' ? (a.n > 18 ? `Te mostramos 18 de ${a.n}.` : 'Para una mesa de postres calcula 2 piezas por persona.') : `Mide aproximadamente ${p.mide}.`; }
async function aTamano() {
  if (st.ocupado) return; st.ocupado = true; const a = st.actual; guardaCaja(); paso('tamano'); panelTamano(); await viaja(X.tamano, a.mezcla && a.montado ? VISTA.surtido(medida(giro)) : VISTA.tamano()); st.ocupado = false; if (!a.montado) await transforma();
}
/** Mientras se desliza sólo crece o encoge; al soltar se arma de nuevo */
function ponN(v, final) {
  const a = st.actual, [mi, ma] = limites(a); if (!Number.isFinite(v)) return; const n = clamp(Math.round(v), mi, ma); if (!final && v !== n) return; if (final && v > ma && a.modo === 'entero') aviso(`Para más de ${ma} personas, cotízalo como evento`);
  const antes = presDe(a), pisosAntes = a.n >= 25; a.n = n; $$('[data-n]', $('#panel')).forEach(i => { if (+i.value !== n && (final || i.type === 'range' || document.activeElement !== i)) i.value = n; }); const m = $('[data-mide]'); if (m) m.textContent = textoMide(a); $('[data-precio]').textContent = dinero(totalDe(a));
  const p = presDe(a); if (a.g && p.tam) a.g.scale.setScalar(p.tam); if (final && !st.ocupado) { const foco = document.activeElement?.type; if (pisosAntes !== (n >= 25) || true) panelTamano(); $(`#panel [data-n][type=${foco}]`)?.focus({ preventScroll: true }); const q = a.dibujo; if (q !== clave(a)) transforma(); }
}
const clave = (a) => { const p = presDe(a); return a.mezcla ? JSON.stringify(a.mezcla) : `${a.modo}${p.n}${p.op?.pisos || 1}`; };
async function transforma() {
  const a = st.actual; if (st.ocupado) return; st.ocupado = true; if (!conDecora(a)) a.decos.clear();
  panelTamano(); pintaPrecio(totalDe(a)); const b = medidor.barra; b.visible = true; suena('mide'); const x = carro.position.x;
  await E.anim(0.42, k => { b.position.y = lerp(4.7, BY + 0.1, k); }, suave.io); monta(a); a.dibujo = clave(a); suena('crece'); const t = medida(giro); if (a.mezcla) E.camara(VISTA.surtido(t), 2.6);
  E.par.estalla([x, BY + t.y * 0.6, BZ], 36, { tipo: ['brillo', 'polvo'], colores: PRODUCTOS[a.id].polvo, vel: 3, dur: 1.5, tam: 0.2, radio: 1.4, g: 0.8 });
  E.anim(0.7, k => giro.scale.set(lerp(0.8, 1, k), lerp(0.65, 1, k), lerp(0.8, 1, k)), suave.sale); await E.anim(0.45, k => { b.position.y = lerp(BY + 0.1, 4.7, k); }, suave.io); b.visible = false; st.ocupado = false; if (a.dibujo !== clave(a)) transforma();
}

// ---------- 3. Decoración ----------
function creaAdorno(id, a) {
  const t = topeDe(a), P = PRODUCTOS[a.id]; let o;
  if (id === 'letrero') o = A.letreroPastel(a.texto); else if (id === 'velas') o = A.velas(5, Math.max(0.36, t.r * 0.92)); else if (id === 'flores') o = A.flores(t.r); else { o = A.chispas(t.r); if (P.modelo === 'pastel-plancha') o.scale.set(1.45, 1, 0.85); if (P.modelo.startsWith('panque')) o.scale.set(1.35, 1, 0.55); }
  o.position.y = t.y + (id === 'flores' ? 0.05 : 0); if (P.modelo.startsWith('panque')) { if (id === 'flores') o.scale.set(1.4, 1, 0.75); o.position.y -= id === 'flores' ? 0.12 : 0.03; } if (id === 'letrero') o.position.z = -0.02; return o;
}
function panelDecora() {
  const a = st.actual;
  panel(`${cab('Detalles', totalDe(a))}<div class="fila envuelve">${DECORACIONES.filter(d => d.activo).map(d => `<button class="op" data-a="deco" data-id="${d.id}" aria-pressed="${a.decos.has(d.id)}">${d.nombre}<small>+${dinero(d.precio)}</small></button>`).join('')}</div>
    ${a.decos.has('letrero') ? `<label class="campo">¿Qué dice el letrero?<input data-c="texto" maxlength="22" value="${esc(a.texto)}" autocomplete="off"></label>` : ''}
    <div class="fila"><button class="btn atras dos" data-a="atras" aria-label="Regresar">←</button><button class="btn" data-a="sigue">${a.decos.size ? 'Elegir empaque' : 'Sin detalles, continuar'}</button></div>`);
}
async function aDecora() { if (st.ocupado) return; st.ocupado = true; guardaCaja(); paso('decora'); panelDecora(); await viaja(X.decora, VISTA.decora()); st.ocupado = false; }
async function decora(id) {
  if (st.ocupado) return; const a = st.actual, x = carro.position.x;
  if (a.decos.has(id)) { a.decos.delete(id); const o = a.puestos[id]; delete a.puestos[id]; suena('pop'); panelDecora(); pintaPrecio(totalDe(a)); await E.anim(0.25, k => o.scale.multiplyScalar(1 - k * 0.35)); a.g.remove(o); return; }
  st.ocupado = true; a.decos.add(id); panelDecora(); pintaPrecio(totalDe(a)); giro.rotation.y %= TAU; const g0 = giro.rotation.y, c = maquina.cabeza, t = topeDe(a), cima = BY + t.y * (presDe(a).tam || 1), y0 = 5.4, y1 = Math.max(cima + 0.75, 2.6); maquina.activa = 1; suena('duya');
  E.anim(0.55, k => { giro.rotation.y = lerp(g0, Math.abs(g0) > Math.PI ? Math.sign(g0) * TAU : 0, k); }).then(() => { giro.rotation.y = 0; });
  await E.anim(0.5, k => { c.position.y = lerp(y0, y1, k); }, suave.io); const cs = id === 'chispas' ? ['#F4ECDF', '#D8B878', '#FFFFFF', '#C9A063'] : ['#FFFFFF', '#FFE9B8', '#E9D6B4'];
  await E.anim(id === 'chispas' ? 0.75 : 0.35, () => { c.rotation.z = Math.sin(E.t * 42) * 0.035; c.scale.set(1 + Math.sin(E.t * 30) * 0.02, 1, 1); if (!calma) for (let i = 0; i < 3; i++) E.par.una({ tipo: id === 'chispas' ? 'moneda' : 'polvo', x: x + (Math.random() - 0.5) * 0.15, y: y1, z: BZ, vx: (Math.random() - 0.5) * 3 * t.r, vy: -2.5, vz: (Math.random() - 0.5) * 3 * t.r, g: 7, roce: 0.4, piso: cima + 0.03, dur: 0.8, tam: 0.12, vg: 6, color: cs[Math.random() * cs.length | 0] }); }, suave.lineal);
  c.rotation.z = 0; c.scale.setScalar(1); const o = creaAdorno(id, a), e = o.scale.clone(), yy = o.position.y; a.puestos[id] = o; a.g.add(o); suena('pop'); const local = 1 / (presDe(a).tam || 1);
  E.anim(0.5, k => { c.position.y = lerp(y1, y0, k); }).then(() => { maquina.activa = 0; });
  await E.anim(0.62, (k, l) => { o.position.y = yy + (1 - k) * (y1 - cima) * local; o.scale.copy(e).multiplyScalar(0.35 + 0.65 * Math.min(1, l * 2.2)); }, suave.bota);
  o.position.y = yy; o.scale.copy(e); suena('campana'); E.par.estalla([x, cima + 0.4, BZ], 26, { tipo: ['brillo', 'corazon'], colores: ['#FFD978', '#E2C48E', '#FFFFFF'], vel: 3, dur: 1.2, tam: 0.24, radio: 0.8, add: 0.3 }); st.ocupado = false;
}

// ---------- 4. Empaque ----------
function guardaCaja() { const a = st.actual; if (!a?.caja) return; giro.clear(); a.caja = null; a.montado = false; monta(a); plato.scale.setScalar(1); giro.scale.setScalar(1); giro.rotation.y = 0; E.par.estalla([carro.position.x, BY + 1, BZ], 20, { tipo: 'brillo', colores: ['#fff', '#E2C48E'], vel: 3, tam: 0.25 }); }
function panelEmpaca() {
  const a = st.actual;
  panel(`${cab('Empaque', a.medida ? 0 : totalDe(a))}<div class="fila listones" role="group" aria-label="Color del listón">${LISTONES.filter(l => l.activo).map(l => `<button data-a="liston" data-id="${l.id}" style="--c:${l.c}" aria-label="Listón ${l.nombre}" aria-pressed="${a.liston === l.id}"></button>`).join('')}</div>
    <label class="campo">Nombre en la etiqueta (si quieres)<input data-c="nombre" maxlength="18" value="${esc(a.nombre)}" autocomplete="off"></label>
    <details ${a.tarjeta ? 'open' : ''}><summary>Agregar tarjeta con mensaje</summary><label class="campo">Tu mensaje<textarea data-c="tarjeta" rows="2" maxlength="120">${esc(a.tarjeta)}</textarea></label></details>
    <div class="fila"><button class="btn atras dos" data-a="atras" aria-label="Regresar">←</button><button class="btn dos" data-a="otro">Agregar otro</button><button class="btn" data-a="sigue">Continuar</button></div>`);
}
function hazCaja(a) { const t = medida(giro), c = A.crearCaja(clamp(t.x + 0.3, 1.5, 3.4), Math.max(0.95, t.y + (a.decos.has('letrero') ? 0.42 : 0.25)), clamp(t.z + 0.3, 1.5, 3.1), LISTONES.find(l => l.id === a.liston).c); c.escribe(a.nombre); a.caja = c; giro.add(c.grupo); return c; }
async function aEmpaca() {
  if (st.ocupado) return; st.ocupado = true; const a = st.actual; paso('empaca'); panelEmpaca(); const r0 = giro.rotation.y % TAU; E.anim(0.8, k => { giro.rotation.y = r0 * (1 - k); }); const mg = medida(giro); await viaja(X.empaca, VISTA.empaca(a.caja ? a.caja.alto : mg.y + 0.5, mg.x + 0.4)); giro.rotation.y = 0;
  if (!a.caja) { const c = hazCaja(a), p = c.pon, x = carro.position.x; plato.scale.setScalar(0.001); suena('vuela');
    await E.anim(0.75, k => p.lados(k), suave.bota); E.anim(0.02, () => p.tapa(0.01)); await E.anim(0.55, k => p.tapa(k), suave.entra); suena('tapa'); E.sacude = calma ? 0 : 0.4; E.par.anillo([x, BY + c.alto, BZ], 20, { r: c.ancho * 0.45, color: '#FFFFFF', vel: 2.6 }); E.anim(0.45, k => giro.scale.set(1 + (1 - k) * 0.08, 1 - (1 - k) * 0.1, 1 + (1 - k) * 0.08), suave.elastico);
    suena('liston'); const col = LISTONES.find(l => l.id === a.liston).c; await E.anim(0.6, k => { p.liston(k); if (!calma) E.par.una({ tipo: 'brillo', x: x + (Math.random() - 0.5) * c.ancho, y: BY + Math.random() * c.alto, z: BZ + c.fondo / 2 + 0.2, dur: 0.7, tam: 0.24, color: col, add: 0.4, vg: 3 }); }, suave.io);
    suena('pop'); E.par.estalla([x, BY + c.alto + 0.3, BZ], 34, { tipo: ['brillo', 'corazon', 'confeti'], colores: [col, '#FFFFFF', '#FFE08A'], vel: 4.2, dur: 1.5, tam: 0.22, g: 2.5, arriba: true }); E.anim(0.7, k => p.mono(k), suave.elastico); await E.anim(0.6, k => p.etiqueta(k), suave.rebote, 0.2); suena('campana'); }
  st.ocupado = false;
}
async function agregarOtro() {
  if (st.ocupado) return; st.ocupado = true; const a = st.actual; panel(''); suena('vuela'); guardaPedido(a); const b = $('.cajita'), r = b.getBoundingClientRect(), v = new THREE.Vector3((r.left + r.width / 2) / innerWidth * 2 - 1, 1 - (r.top + r.height / 2) / innerHeight * 2, 0.5).unproject(E.cam), dir = v.sub(E.cam.position).normalize(), fin = E.cam.position.clone().addScaledVector(dir, E.D * 0.55), de = new THREE.Vector3(0, 0.03, 0), al = new THREE.Vector3(fin.x - carro.position.x, fin.y - BY, fin.z - BZ);
  await E.anim(0.85, k => { giro.position.lerpVectors(de, al, k); giro.position.y += Math.sin(k * Math.PI) * 0.8; giro.scale.setScalar(Math.max(0.001, 1 - k * 0.94)); giro.rotation.y = k * 4; }, suave.io);
  b.classList.remove('salta'); void b.offsetWidth; b.classList.add('salta'); suena('pop'); giro.position.set(0, 0.03, 0); limpia(); st.ocupado = false; aVitrina(st.sec, 2.4); aviso('Agregado a tu cotización');
}
function guardaPedido(a) { st.pedidos.push(a); pintaBarra(); guardaBorrador(); }
// La cotización a medias se queda en este teléfono hasta que se manda
const enTexto = () => st.pedidos.map(({ id, modo, n, pisos, cant, decos, texto, liston, nombre, tarjeta, medida, mezcla }) => ({ id, modo, n, pisos, cant, decos: [...decos], texto, liston, nombre, tarjeta, medida, mezcla }));
function guardaBorrador() { guardado('dv_menu_borrador', JSON.stringify({ p: enTexto(), modo: st.modo, fecha: st.fecha, hora: st.hora, lugar: st.lugar, datos: st.datos })); }
// lo que ya no se vende sale, y lo demás toma los precios de hoy
const rehace = (l) => l.map(a => a.mezcla && !PRODUCTOS[a.id]?.activo ? { ...a, id: Object.keys(a.mezcla).find(k => PRODUCTOS[k]?.activo) || a.id } : a).filter(a => { const P = PRODUCTOS[a.id]; return P && (a.medida || (P.activo && (a.modo === 'pieza' ? P.pza : P.entero))); }).map(a => { const e = PRODUCTOS[a.id].entero; return conMezcla({ ...a, n: a.modo === 'entero' && !a.medida && !e.fijo ? clamp(a.n, e.min, e.max) : a.n, decos: new Set(a.decos.filter(i => DECORACIONES.find(d => d.id === i)?.activo)), liston: LISTONES.find(l => l.id === a.liston && l.activo)?.id || LISTONES.find(l => l.activo).id }); }).filter(a => a.n > 0);
function repite(i) {
  if (st.ocupado) return; const s = mio.sol[i], l = rehace(s.p); if (!l.length) return aviso('Eso ya no lo tenemos. Mira lo nuevo en la vitrina.');
  if (st.paso === 'entrega' && !enviado()) return aviso('Termina esta cotización o regresa a la vitrina');
  if (enviado()) reinicia(); if (st.actual) limpia(); st.pedidos.push(...l); pintaBarra(); guardaBorrador(); aVitrina(st.sec); pista(''); verCajita(); if (l.length < s.p.length) aviso('Quitamos lo que ya no tenemos');
}
function leeBorrador() {
  if (!st.datos.nombre) Object.assign(st.datos, mio.datos);
  try {
    const b = JSON.parse(guardado('dv_menu_borrador') || 'null'); if (!b?.p?.length) return;
    st.pedidos = rehace(b.p);
    st.pedidos.forEach(presDe); st.modo = ENVIO[b.modo] ? b.modo : st.modo; st.fecha = b.fecha && disponible(new Date(`${b.fecha}T12:00:00`)) ? b.fecha : null; st.hora = HORARIOS.includes(b.hora) || /m\.$/.test(b.hora) ? b.hora : ''; Object.assign(st.lugar, b.lugar); Object.assign(st.datos, b.datos); if (st.lugar.lat) st.lugar.km = kmDesde(st.lugar.lat, st.lugar.lng);
  } catch { st.pedidos = []; }
}

// ---------- 5. Entrega ----------
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'], MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaLarga = (s) => new Date(`${s}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
const mayus = (t) => t.replace(/^./, c => c.toUpperCase());
const estimado = () => { const c = cuenta(st); return st.pedidos.every(a => a.medida) ? '<p class="precio" data-precio><small>Por cotizar</small></p>' : `<p class="precio" data-precio><small>estimado</small> ${dinero(c.total)}${c.envio === null ? '<small class="mas">más envío</small>' : st.pedidos.some(a => a.medida) ? '<small class="mas">más lo que falta cotizar</small>' : ''}</p>`; };
const cabE = (t) => `<div class="cab"><div><h2>${t}</h2></div>${estimado()}</div>`;
const pie = (t) => `<p class="error" data-error></p><div class="fila"><button class="btn atras dos" data-a="atras" aria-label="Regresar">←</button><button class="btn" data-a="sigue">${t}</button></div>`;
const hora12 = (h) => { const a = Math.floor(h), m = Math.round((h - a) * 60); return `${a % 12 || 12}:${String(m).padStart(2, '0')} ${a % 24 < 12 ? 'a.m.' : 'p.m.'}`; };
const corto = (d) => `${d.getDate()} ${MESES[d.getMonth()]}`;
function panelDia() {
  st.sub = 'dia'; mide(); const ds = proximos(7), otro = st.fecha && !ds.some(d => iso(d) === st.fecha) ? new Date(`${st.fecha}T12:00:00`) : null, oh = st.hora && !HORARIOS.includes(st.hora);
  panel(`${cabE('¿Cuándo lo necesitas?')}${ENVIO.domicilio && ENVIO.recoger ? `<div class="fila seg" role="group" aria-label="Cómo lo recibes"><button class="op" data-a="modo" data-id="domicilio" aria-pressed="${st.modo === 'domicilio'}">A domicilio</button><button class="op" data-a="modo" data-id="recoger" aria-pressed="${st.modo === 'recoger'}">Paso a recoger</button></div>` : ''}
    <h3>Día</h3><div class="rejilla dias" role="group" aria-label="Día">${ds.map(d => `<button class="op" data-a="dia" data-id="${iso(d)}" aria-pressed="${st.fecha === iso(d)}" aria-label="${fechaLarga(iso(d))}">${DIAS[d.getDay()]}<b>${corto(d)}</b></button>`).join('')}<button class="op otro" data-a="otroDia" aria-pressed="${!!otro}">${otro ? `${DIAS[otro.getDay()]}<b>${corto(otro)}</b>` : '<b>Otro</b>'}</button></div>
    <h3>Hora</h3><div class="rejilla horas" role="group" aria-label="Hora">${HORARIOS.map(h => `<button class="op" data-a="hora" data-id="${esc(h)}" aria-pressed="${st.hora === h}">${esc(h)}</button>`).join('')}<button class="op otro" data-a="otraHora" aria-pressed="${!!oh}">${oh ? st.hora : HORARIOS.length ? 'Otra' : 'Elegir hora'}</button></div>
    ${pie('Continuar')}`);
}
// Calendario propio: así se ven los días que no se trabaja
let mesVisto;
function otroDia(mover) {
  const hoy = dia(0); if (mover) mesVisto.setMonth(mesVisto.getMonth() + mover); else { mesVisto = st.fecha ? new Date(`${st.fecha}T12:00:00`) : proximos(8).at(-1) || hoy; mesVisto = new Date(mesVisto); mesVisto.setDate(1); }
  const a = mesVisto.getFullYear(), m = mesVisto.getMonth(), n = new Date(a, m + 1, 0).getDate(), k = (a - hoy.getFullYear()) * 12 + m - hoy.getMonth(), t = mesVisto.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  hoja(`<div class="mes"><button class="ico" data-a="mes" data-i="-1" aria-label="Mes anterior" ${k <= 0 ? 'disabled' : ''}>←</button><b aria-live="polite">${mayus(t)}</b><button class="ico" data-a="mes" data-i="1" aria-label="Mes siguiente" ${k >= 12 ? 'disabled' : ''}>→</button></div>
    <div class="calendario">${DIAS.map(d => `<span>${d}</span>`).join('')}${Array.from({ length: n }, (_, i) => { const d = new Date(a, m, i + 1, 12), s = iso(d); return `<button data-a="fecha" data-id="${s}" ${i ? '' : `style="grid-column:${d.getDay() + 1}"`} ${disponible(d) ? '' : 'disabled'} aria-pressed="${st.fecha === s}" aria-label="${fechaLarga(s)}">${i + 1}</button>`; }).join('')}</div>`, 'Elige el día');
}
function otraHora() { const l = []; for (let h = FECHAS.abre; h <= FECHAS.cierra; h += 0.5) l.push(hora12(h)); hoja(`<div class="rejilla reloj">${l.map(h => `<button class="op" data-a="horaLibre" data-id="${h}" aria-pressed="${st.hora === h}">${h}</button>`).join('')}</div>`, 'Elige la hora'); }
function textoEnvio() { const l = st.lugar, p = costoEnvio(l.km); return l.km == null ? 'El envío tiene costo según la distancia. Señala el punto en el mapa para calcularlo.' : p === null ? `Está a ${l.km} km: el costo de envío te lo confirmamos.` : `Envío estimado <b>${dinero(p)}</b>, a ${l.km} km aprox.`; }
const usaLugar = (x) => Object.assign(st.lugar, { dir: x.dir, ref: x.ref || '', lat: x.lat || null, lng: x.lng || null, km: x.lat ? kmDesde(x.lat, x.lng) : null });
function panelLugar() {
  st.sub = 'lugar'; mide(); const l = st.lugar, casa = mio.lugares[0]; if (!l.dir && !l.lat && casa) usaLugar(casa); const suyos = mio.lugares.slice(0, 3);
  panel(`${cabE('¿Dónde lo entregamos?')}${suyos.length ? `<div class="lugares" role="group" aria-label="Lugares donde ya te entregamos">${suyos.map((x, i) => `<button class="op" data-a="lugar" data-i="${i}" aria-pressed="${x.dir === l.dir}">${esc(x.dir)}</button>`).join('')}<button class="op" data-a="lugar" data-i="-1" aria-pressed="${!suyos.some(x => x.dir === l.dir)}">Otro lugar</button></div>` : ''}<button class="abre-mapa" data-a="mapa"><svg width="26" height="32" viewBox="0 0 42 54" aria-hidden="true"><path d="M21 53C21 53 40 33 40 20A19 19 0 0 0 2 20C2 33 21 53 21 53Z" fill="currentColor"/><circle cx="21" cy="20" r="7" fill="#E2C48E"/></svg><span><b>${l.lat ? 'Punto marcado en el mapa' : 'Señalar en el mapa'}</b><small>${l.lat ? 'Toca para moverlo' : 'Si no te sabes la dirección, marca el lugar'}</small></span></button>
    <label class="campo">Dirección<textarea data-c="l.dir" rows="${suyos.length ? 1 : 2}" maxlength="180" autocomplete="street-address">${esc(l.dir)}</textarea></label><label class="campo">Referencias (si quieres)<input data-c="l.ref" maxlength="80" value="${esc(l.ref)}" placeholder="Portón negro, departamento 4"></label><p class="nota envio">${textoEnvio()}</p>${pie('Continuar')}`);
}
function panelDatos() {
  st.sub = 'datos'; mide(); const d = st.datos;
  panel(`${cabE('¿Cómo te contactamos?')}<div class="fila dos-campos"><label class="campo">Tu nombre<input data-c="d.nombre" maxlength="80" autocomplete="name" value="${esc(d.nombre)}"></label><label class="campo">Tu WhatsApp<input data-c="d.telefono" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="10 dígitos" value="${esc(d.telefono)}"></label></div>
    <label class="campo">Ocasión<select data-c="d.ocasion"><option value="">Sin especificar</option>${OCASIONES.map(o => `<option ${d.ocasion === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label class="campo">Alergias o comentarios (si quieres)<textarea data-c="d.notas" rows="2" maxlength="110">${esc(d.notas)}</textarea></label><button class="enlace" data-a="privacidad">Cómo cuidamos tus datos</button>${pie('Revisar cotización')}`);
}
const precioTxt = (a) => a.medida ? 'Por cotizar' : dinero(totalDe(a));
const renglon = (a, extra = '') => `<div class="linea">${foto(a.id)}<div><b>${esc(nombreDe(a))}</b><small>${a.cant > 1 ? `${a.cant} × ` : ''}${esc([presDe(a).nombre, ...detalles(a)].join(', '))}</small></div><b>${precioTxt(a)}</b>${extra}</div>`;
function sumas() { const c = cuenta(st), dom = st.modo === 'domicilio'; return `<p class="suma"><span>Productos</span><b>${dinero(c.productos)}</b></p>${dom ? `<p class="suma"><span>Envío${st.lugar.km != null ? ` (${st.lugar.km} km)` : ''}</span><b>${c.envio === null ? 'Por confirmar' : dinero(c.envio)}</b></p>` : ''}<p class="total"><span>Total estimado</span><span class="precio">${dinero(c.total)}${c.abierto ? '<small> + por cotizar</small>' : ''}</span></p>`; }
function panelResumen() {
  st.sub = 'resumen'; mide(); const dom = st.modo === 'domicilio';
  panel(`<div class="cab"><div><h2>Tu cotización</h2></div></div><p class="desc">${esc(mayus(fechaLarga(st.fecha)))}, ${esc(st.hora)}<br>${dom ? `Entrega en ${esc(st.lugar.dir)}` : 'Pasas a recoger'}</p>${st.pedidos.map(a => renglon(a)).join('')}${sumas()}<p class="nota">Es un precio estimado. Te contactamos por WhatsApp para confirmarlo antes de cualquier pago; al confirmar se aparta con un anticipo.</p>${pie('Pedir mi cotización')}`);
}
async function cambiaModo(m, sinAnim) {
  if (m === st.modo && !sinAnim) return; st.modo = m; const c = camion.grupo, r = recoger, X1 = X.entrega + 0.6; if (sinAnim) { c.visible = m === 'domicilio'; r.visible = !c.visible; c.position.x = X1; r.scale.setScalar(1); return; }
  st.ocupado = true; guardaBorrador(); panelDia(); suena('vuela');
  if (m === 'recoger') { camion.anda = true; camion.v = 14; await E.anim(0.8, k => { c.position.x = X1 + k * 17; }, suave.entra); c.visible = false; camion.anda = false; r.visible = true; suena('pop'); E.par.anillo([X1, 0.2, BZ], 26, { r: 2, color: '#fff' }); await E.anim(0.7, k => r.scale.set(1, Math.max(0.01, k), 1), suave.elastico); }
  else { await E.anim(0.3, k => r.scale.set(1, Math.max(0.01, 1 - k), 1)); r.visible = false; c.visible = true; camion.anda = true; camion.v = -14; await E.anim(0.95, k => { c.position.x = X1 + (1 - k) * 17; }, suave.sale); camion.anda = false; c.position.x = X1; }
  st.ocupado = false;
}
async function aEntrega() {
  if (st.ocupado) return; st.ocupado = true; const a = st.actual; if (!st.pedidos.includes(a)) guardaPedido(a); paso('entrega'); cambiaModo(st.modo, true); camion.puertas.forEach((p, i) => { p.rotation.y = (i ? 1 : -1) * 1.95; }); panelDia(); E.sombra = 11; await viaja(X.entrega - 3.4, { ...VISTA.entrega(), x: X.entrega - 3.4 }); E.camara(VISTA.entrega(), 2.6); st.ocupado = false;
}
/** Intenta mandar la solicitud; st.envio dice cómo va: 'va' | 'ok' | 'mal' */
function envia() { st.envio = 'va'; return manda(st.solicitud).then(() => { st.envio = 'ok'; guardado('dv_menu_borrador', ''); const c = cuenta(st); recuerda({ id: st.solicitud.id, folio: st.folio, creado: Date.now(), fecha: st.fecha, hora: st.hora, total: c.total, abierto: c.abierto, que: st.pedidos.map(nombreDe).join(', '), p: enTexto() }, st.datos, st.modo === 'domicilio' ? st.lugar : null); mide({ solicitud: st.solicitud.id }, PASO.fin); pintaBarra(); }, (e) => { console.warn(e); st.envio = 'mal'; }); }
async function mandar() {
  if (st.ocupado) return; st.ocupado = true; st.folio = folio(); st.clave = claveSecreta(); st.solicitud = solicitud(st); const envio = envia(); document.activeElement?.blur(); panel(''); const c = camion, X1 = X.entrega + 0.6, dom = st.modo === 'domicilio'; suena('vuela'); const caja = st.actual.caja, esc1 = Math.min(1, 2.5 / Math.max(caja.ancho, caja.fondo), 3.0 / (caja.alto + 0.7));
  await E.anim(1.15, k => { carro.position.x = lerp(X.entrega - 3.4, X1 - 0.1, k); carro.position.y = BY + Math.sin(k * Math.PI) * (dom ? 0.22 : 1.3) + (dom ? -0.32 : 0.02) * k; giro.scale.setScalar(lerp(1, esc1, k)); banda.avanza(carro.position.x); }, suave.io); suena('cae');
  if (dom) {
    await E.anim(0.55, k => c.puertas.forEach((p, i) => { p.rotation.y = (i ? 1 : -1) * 1.95 * (1 - k); }), suave.bota); suena('tapa'); E.sacude = calma ? 0 : 0.3; await E.espera(0.25); suena('motor'); E.camara({ x: X.entrega + 3.4, ancho: 9.6 }, 1.6); c.anda = true;
    await E.anim(2.1, (k, l) => { const nx = X1 + k * 26; c.v = 26 * 2 * l / 2.1; c.grupo.position.x = nx; c.grupo.position.y = Math.abs(Math.sin(l * 26)) * 0.05; c.grupo.rotation.z = 0.03 * Math.sin(Math.min(1, l * 4) * Math.PI); carro.position.x = nx - 0.1; if (!calma && Math.random() < 0.6) E.par.una({ tipo: Math.random() < 0.55 ? 'corazon' : 'humo', x: nx - 2.6, y: 0.6 + Math.random() * 0.5, z: BZ + (Math.random() - 0.5) * 2, vx: -1.6, vy: 1.1, dur: 1.7, tam: 0.38, crece: 0.4, giro: (Math.random() - 0.5) * 0.7, color: ['#E2C48E', '#FFFFFF', '#E2C48E'][Math.random() * 3 | 0] }); }, suave.entra); c.anda = false; carro.visible = false; c.grupo.visible = false;
  } else { suena('campana'); E.sacude = 0.2; await E.espera(0.4); }
  if (st.envio === 'va') { pista('Enviando tu solicitud…'); await envio; pista(''); }
  if (st.envio === 'ok') fiesta(); st.ocupado = false; st.sub = 'fin'; panelFin();
}
function fiesta() { suena('fiesta'); if (calma) return; const x = E.vista.x, cs = ['#E2C48E', '#C39A5F', '#FFF4DF', '#8A3A4C', '#FFFFFF']; for (let i = 0; i < 3; i++) setTimeout(() => { [-3, 3].forEach(l => E.par.estalla([x + l, 2, BZ + 1], 55, { tipo: ['confeti', 'confeti', 'corazon', 'brillo'], colores: cs, vel: 10, dur: 3.2, tam: 0.24, g: 5, roce: 1.1, vg: 12, arriba: true, piso: 0.05 })); }, i * 420); }
function panelFin() {
  const s = st.solicitud, c = cuenta(st), wa = NEGOCIO.whatsapp;
  if (st.envio !== 'ok') {
    const t = `Hola, quiero pedir una cotización.\n${s.items.map(i => `${i.cantidad} × ${i.nombre}, ${i.presentacion}`).join('\n')}\nPara el ${fechaLarga(s.fecha)}\n${s.notas}\nA nombre de ${s.nombre}, ${s.telefono}`;
    return panel(`<div class="cab"><div><h2>No se pudo enviar</h2></div></div><p class="desc">Revisa tu internet e intenta otra vez. No perdiste nada de lo que elegiste.</p><div class="fila"><button class="btn" data-a="reintenta">Intentar otra vez</button></div>${wa ? `<div class="fila"><a class="btn dos" target="_blank" rel="noopener" href="https://wa.me/52${wa}?text=${encodeURIComponent(t)}">Mandarla por WhatsApp</a></div>` : ''}<div class="fila"><button class="btn dos" data-a="copia">Guardar copia</button></div>`);
  }
  panel(`<div class="cab"><div><h2>Gracias, ${esc(s.nombre.split(' ')[0])}</h2></div></div><p class="desc">Tu solicitud es la <b>${st.folio}</b>, para el ${esc(fechaLarga(s.fecha))}. Total estimado ${dinero(c.total)}${c.abierto ? ', más lo que falta por cotizar' : ''}.</p><p class="desc">Te contactamos al ${esc(s.telefono)} para confirmar el precio${st.modo === 'domicilio' ? ', el envío' : ''} y tu fecha. Cuando vuelvas, aquí mismo verás cómo va.</p>${ENVIAR ? '' : '<p class="nota prueba-nota">Vista previa: esta solicitud no se mandó.</p>'}
    <div class="fila"><button class="btn dos" data-a="copia">Guardar copia</button><button class="btn" data-a="denuevo">Volver a la vitrina</button></div>${wa ? `<div class="fila"><a class="btn dos" target="_blank" rel="noopener" href="https://wa.me/52${wa}?text=${encodeURIComponent(`Hola, pedí la cotización ${st.folio} para el ${fechaLarga(s.fecha)}.`)}">Escribir por WhatsApp</a></div>` : ''}`);
}
async function guardaCopia() {
  const b = await imagenCotizacion(st, mayus(fechaLarga(st.fecha))), f = new File([b], `cotizacion-${st.folio}.png`, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* cerró el menú de compartir */ } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); aviso('Copia guardada');
}
function reinicia() { const fallo = st.envio === 'mal'; st.envio = ''; st.sub = ''; st.pedidos = []; st.fecha = null; st.hora = ''; st.datos.notas = ''; st.datos.ocasion = ''; camion.grupo.position.set(X.entrega + 0.6, 0, BZ); camion.grupo.rotation.z = 0; carro.position.set(0, BY, BZ); giro.scale.setScalar(1); limpia(); pintaBarra(); if (fallo) { leeBorrador(); pintaBarra(); } }
function deNuevo() { reinicia(); aVitrina(0, 1.9); }
const enviado = () => st.paso === 'entrega' && st.sub === 'fin';

// ---------- Avanzar y regresar ----------
function sigue() {
  if (st.ocupado) return; const a = st.actual; suena('toque');
  if (st.paso === 'elige') return aTamano(); if (st.paso === 'tamano' && a.mezcla && faltan(a)) return aviso(textoSurtido(a)); if (st.paso === 'tamano') return conDecora(a) ? aDecora() : aEmpaca(); if (st.paso === 'decora') return aEmpaca(); if (st.paso === 'empaca') return aEntrega();
  if (st.paso !== 'entrega') return;
  const falta = (t, sel) => { $('[data-error]').textContent = t; acomoda(); if (sel) $(sel)?.focus(); $('[data-error]').scrollIntoView({ block: 'nearest' }); }, d = st.datos;
  if (st.sub === 'dia') { if (!st.fecha) return falta('Elige un día.'); if (!st.hora) return falta('Elige una hora.'); return st.modo === 'domicilio' ? panelLugar() : panelDatos(); }
  if (st.sub === 'lugar') { st.lugar.dir = st.lugar.dir.trim(); if (!st.lugar.dir && st.lugar.lat) st.lugar.dir = 'Punto marcado en el mapa'; if (!st.lugar.dir) return falta('Marca el punto en el mapa o escribe la dirección.'); return panelDatos(); }
  if (st.sub === 'datos') { d.nombre = d.nombre.trim(); if (!d.nombre) return falta('Escribe tu nombre.', '[data-c="d.nombre"]'); if (!/^(52|521)?\d{10}$/.test(d.telefono.replace(/\D/g, ''))) return falta('Revisa tu WhatsApp: deben ser 10 dígitos.', '[data-c="d.telefono"]'); return panelResumen(); }
  if (st.sub === 'resumen') return mandar();
}
function atras() {
  if (st.ocupado) return; const a = st.actual; suena('toque');
  if (st.paso === 'elige') return devolver(); if (st.paso === 'tamano') return devolver(); if (st.paso === 'decora') return aTamano(); if (st.paso === 'empaca') return conDecora(a) ? aDecora() : aTamano();
  if (st.paso === 'entrega' && st.sub === 'resumen') return panelDatos(); if (st.paso === 'entrega' && st.sub === 'datos') return st.modo === 'domicilio' ? panelLugar() : panelDia(); if (st.paso === 'entrega' && st.sub === 'lugar') return panelDia(); if (st.paso === 'entrega' && st.sub === 'dia') { st.pedidos = st.pedidos.filter(p => p !== a); pintaBarra(); return aEmpaca(); }
}

// ---------- Hojas ----------
let antesFoco; const cierra = () => { $('#hoja').hidden = true; $('#hoja').innerHTML = ''; antesFoco?.focus?.({ preventScroll: true }); };
function hoja(html, titulo) { const h = $('#hoja'), nueva = h.hidden; if (nueva) antesFoco = document.activeElement; h.classList.toggle('entra', nueva); h.hidden = false; h.innerHTML = `<div class="hoja" role="dialog" aria-modal="true" aria-label="${titulo}"><header><h2>${titulo}</h2><button class="pildora" data-a="cierra">Cerrar</button></header>${html}</div>`; $('[data-a=cierra]').focus({ preventScroll: true }); }
const foto = (id) => PRODUCTOS[id].disenos ? `<span class="fgal">${PRODUCTOS[id].disenos.filter(d => d.activo).slice(0, 3).map(d => `<i style="${recorteCss(d)}"></i>`).join('')}</span>` : `<img src="img/${PRODUCTOS[id].modelo}.webp" alt="" loading="lazy">`;
const tarjetaEvento = '<button class="evento" data-a="eventos"><b>¿Es para un evento?</b><span>Calcula tu mesa de postres o pide un pastel a la medida</span></button>';
function verLista() { hoja((mio.sol.length ? '<button class="btn dos ancho" data-a="mias">Mis cotizaciones</button>' : '') + tarjetaEvento + SECCIONES.map(s => `<h3>${s.nombre}</h3><div class="tarjetas">${s.filas.flat().map(id => { const p = PRODUCTOS[id]; return `<button class="tarjeta" data-a="deLista" data-id="${id}">${foto(id)}<b>${esc(p.nombre)}</b><span>${p.varia ? 'desde ' : ''}${dinero(p.desde)}</span></button>`; }).join('')}</div>`).join(''), 'Menú'); }
function verCajita() { const libre = st.paso !== 'entrega'; hoja(st.pedidos.map((a, i) => renglon(a, libre ? `<button data-a="quita" data-i="${i}" aria-label="Quitar ${esc(nombreDe(a))}">Quitar</button>` : '')).join('') + `<p class="total"><span>Total estimado</span><span class="precio">${dinero(total())}${st.pedidos.some(a => a.medida) ? '<small> + por cotizar</small>' : ''}</span></p><p class="nota">El envío se calcula al elegir el lugar de entrega.</p>${st.paso === 'vitrina' ? '<div class="fila"><button class="btn dos" data-a="cierra">Seguir viendo</button><button class="btn" data-a="irEntrega">Elegir fecha y entrega</button></div>' : ''}`, 'Mi cotización'); }
let tMias;
/** Mis cotizaciones: mientras está abierta pregunta sola si algo cambió */
function verMias() {
  if (st.ocupado) return; const pinta = () => { const ab = $$('#hoja details').map(d => d.open), y = $('.hoja')?.scrollTop || 0; hoja(Mias.lista(esc) + '<button class="enlace" data-a="privacidad">Cómo cuidamos tus datos</button>', 'Mis cotizaciones'); $$('#hoja details').forEach((d, i) => { if (i < ab.length) d.open = ab[i]; }); $('.hoja').dataset.mias = 1; $('.hoja').scrollTop = y; };
  pinta(); Mias.yaVistas(); pintaBarra(); const abierta = () => !$('#hoja').hidden && $('.hoja')?.dataset.mias;
  const otra = async () => { const c = await Mias.refresca(); if (!abierta()) return; if (c) { pinta(); Mias.yaVistas(); pintaBarra(); suena('campana'); } };
  otra(); clearInterval(tMias); tMias = setInterval(() => { if (!abierta()) return clearInterval(tMias); if (document.visibilityState === 'visible') otra(); }, 20000);
}
async function alDia() { if (!mio.sol.length) return; await Mias.refresca(); pintaBarra(); }
function privacidad() {
  hoja(`<p class="desc">En este teléfono se guardan tu nombre, tu WhatsApp, los lugares donde te entregamos y tus cotizaciones, para que no los vuelvas a escribir. A la pastelería solo le llegan cuando pides una cotización.</p>
    <p class="desc">También contamos las visitas y hasta qué paso llegan, para mejorar la página. Si ya nos pediste algo, la pastelería puede reconocer que volviste.</p>
    <label class="marca"><input type="checkbox" data-medir ${mio.medir ? 'checked' : ''}><span>Contar mis visitas</span></label>
    <div class="fila"><button class="btn dos" data-a="olvida">Borrar mis datos de este teléfono</button></div><p class="nota">Lo que ya pediste lo conserva la pastelería para atenderte.</p>`, 'Tus datos');
}
function eventos3() { if (st.paso === 'entrega' && !enviado()) return aviso('Termina esta cotización o regresa a la vitrina'); if (st.ocupado) return; abrirEventos(hoja, esc, (l, ocasion) => { if (enviado()) reinicia(); if (st.actual) limpia(); st.pedidos.push(...l); if (ocasion) st.datos.ocasion = ocasion; pintaBarra(); guardaBorrador(); aVitrina(st.sec); pista(''); verCajita(); }); }
async function irEntrega() { cierra(); if (st.ocupado) return; hazEstaciones(); if (fachada) fachada.grupo.visible = false; const a = st.pedidos.at(-1); st.actual = a; carro.position.x = X.empaca; carro.visible = true; giro.clear(); giro.scale.setScalar(1); giro.rotation.set(0, 0, 0); a.caja = null; monta(a); const c = hazCaja(a); Object.values(c.pon).forEach(f => f(1)); dentro.visible = true; plato.scale.setScalar(0.001); pista(''); E.camara(VISTA.empaca()); E.salta(); aEntrega(); }

// ---------- Toques, giros y deslices ----------
const rayo = new THREE.Raycaster(), pt = new THREE.Vector2(); let arrastre = null, encima = null;
const apuntaA = (e) => { pt.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); rayo.setFromCamera(pt, E.cam); };
const enMundo = (d) => rayo.ray.at(d, new THREE.Vector3());
const tocado = () => { if (st.paso === 'vitrina') return rayo.intersectObjects(vitrinas[st.sec].items.map(i => i.zona))[0]?.object.userData.id; if (st.paso === 'calle') return rayo.intersectObject(fachada.zona).length ? 'puerta' : null; if (carro.visible && ['elige', 'tamano', 'decora', 'empaca'].includes(st.paso)) return rayo.intersectObject(giro, true).length ? 'postre' : null; return null; };
function eventos() {
  const c = $('#escena');
  c.addEventListener('pointerdown', (e) => { despierta(); apuntaA(e); const q = tocado(); arrastre = { x: e.clientX, y: e.clientY, ux: e.clientX, q, gira: q === 'postre' && !st.ocupado, mov: 0, t: performance.now(), base: st.paso === 'vitrina' ? X.vitrina(st.sec) : 0 }; try { c.setPointerCapture(e.pointerId); } catch { /* sin captura */ } c.classList.add('agarra'); if (!calma) { const p = enMundo(E.D * 0.6); E.par.estalla([p.x, p.y, p.z], 7, { tipo: 'brillo', colores: ['#FFFFFF', '#FFE9B8', '#E2C48E'], vel: E.D * 0.07, dur: 0.7, tam: E.D * 0.014, add: 0.4 }); } });
  c.addEventListener('pointermove', (e) => {
    E.balanceo = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; apuntaA(e);
    if (!arrastre) { const q = tocado(); if (st.paso === 'vitrina' && q !== encima) { if (items[encima]) items[encima].meta = 0; if (items[q]) items[q].meta = 1; } encima = q; c.classList.toggle('apunta', !!q); return; }
    const dx = e.clientX - arrastre.ux; arrastre.ux = e.clientX; arrastre.mov += Math.abs(dx); if (arrastre.gira) { giro.rotation.y += dx * 0.0105; st.giroV = dx * 0.55; } else if (st.paso === 'vitrina' && !st.ocupado) E.vista.x = arrastre.base - (e.clientX - arrastre.x) / innerWidth * 5;
    if (!calma && Math.random() < 0.5) { const p = enMundo(E.D * 0.6); E.par.una({ tipo: 'brillo', x: p.x, y: p.y, z: p.z, vy: -0.4, dur: 0.7, tam: E.D * 0.012, color: '#FFF3CF', add: 0.5, vg: 2 }); }
  });
  const suelta = (e) => { c.classList.remove('agarra'); const a = arrastre; arrastre = null; if (!a || e.type === 'pointercancel') { if (st.paso === 'vitrina') E.vista.x = X.vitrina(st.sec); return; } const dx = e.clientX - a.x, dy = Math.abs(e.clientY - a.y), toque = a.mov < 10 && dy < 12;
    if (toque) { if (st.paso === 'calle' && !st.ocupado) return entrar(); if (st.paso === 'vitrina' && items[a.q]) return elegir(a.q); if (a.q === 'postre' && !calma) { suena('pop'); st.giroV = 5; const t = medida(giro); E.par.estalla([carro.position.x, BY + t.y, BZ], 14, { tipo: ['corazon', 'brillo'], colores: ['#E2C48E', '#FFFFFF'], vel: 2.6, tam: 0.24, arriba: true }); } return; }
    if (a.gira) return; const lejos = Math.abs(dx) > Math.min(70, innerWidth * 0.16) && Math.abs(dx) > dy; if (st.paso === 'vitrina') { const i = lejos && !st.ocupado ? clamp(st.sec - Math.sign(dx), 0, SECCIONES.length - 1) : st.sec; if (i !== st.sec) suena('banda'); aVitrina(i); return; } if (lejos && !st.ocupado && PASOS.includes(st.paso) && st.sub !== 'fin') { if (st.paso === 'entrega' && dx < 0 && st.sub !== 'dia') return; dx < 0 ? sigue() : atras(); } };
  c.addEventListener('pointerup', suelta); c.addEventListener('pointercancel', suelta);
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) { if (e.target.id === 'hoja') cierra(); return; } despierta(); const { a, id, i } = b.dataset, A1 = st.actual; ACC[a]?.(id, +i, A1, b); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#hoja').hidden) return cierra(); if (/INPUT|TEXTAREA|BUTTON|SELECT/.test(document.activeElement?.tagName) || !$('#hoja').hidden) return; if (e.key === 'Enter' && st.paso === 'calle') entrar(); if (st.paso === 'vitrina' && /Arrow(Left|Right)/.test(e.key)) aVitrina(st.sec + (e.key === 'ArrowRight' ? 1 : -1)); });
  let tT; document.addEventListener('input', (e) => { const er = $('[data-error]'); if (er?.textContent) { er.textContent = ''; acomoda(); } const k = e.target.dataset.c, v = e.target.value, a = st.actual; if (e.target.matches('#panel [data-n]')) return ponN(parseFloat(v), false); if (e.target.dataset.mz) return ponMezcla({ ...a.mezcla, [e.target.dataset.mz]: clamp(parseInt(v, 10) || 0, 0, 999) }); if (!k) return; if (k.startsWith('d.')) st.datos[k.slice(2)] = v; else if (k.startsWith('l.')) st.lugar[k.slice(2)] = v; else { a[k] = v; clearTimeout(tT); tT = setTimeout(() => { if (k === 'nombre') a.caja?.escribe(v.trim()); if (k === 'texto' && a.puestos?.letrero) { const n = creaAdorno('letrero', a); a.g.remove(a.puestos.letrero); a.g.add(n); a.puestos.letrero = n; } }, 160); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') alDia(); });
  document.addEventListener('change', (e) => { const i = e.target; if (i.dataset.mz) { i.value = st.actual.mezcla[i.dataset.mz] || 0; return; } if ('medir' in i.dataset) return ponMedir(i.checked); if (i.matches('#panel [data-n]')) return ponN(parseFloat(i.value) || st.actual.n, true); if (i.dataset.c?.includes('.')) guardaBorrador(); });
  document.addEventListener('toggle', (e) => { if (e.target.matches?.('#panel details')) acomoda(); }, true);
  // teclado del celular abierto: el panel sube con él
  visualViewport?.addEventListener('resize', () => { const f = innerHeight - visualViewport.height; $('#panel').style.bottom = f > 120 && !ancha() ? `${f + 8}px` : ''; $('#panel').style.maxHeight = f > 120 && !ancha() ? `${visualViewport.height - 70}px` : ''; });
  // el botón de regresar del teléfono da un paso atrás en vez de salirse
  if (self === top) history.pushState(1, ''); addEventListener('popstate', () => { if (st.paso === 'calle' && $('#hoja').hidden) return history.back(); history.pushState(1, ''); if (cerrarMapa) cerrarMapa(); else if (!$('#hoja').hidden) cierra(); else if (enviado()) deNuevo(); else if (st.paso === 'vitrina') ACC.calle(); else atras(); });
  E.alMedir = acomoda;
}
const ACC = {
  reintenta: async (_, __, ___, b) => { if (st.envio === 'va') return; b.disabled = true; b.textContent = 'Enviando…'; await envia(); if (st.envio === 'ok') fiesta(); panelFin(); },
  calle: () => { if (st.ocupado || st.paso === 'calle' || st.paso === 'carga') return; if (enviado()) reinicia(); aLaCalle(); }, lista: verLista, cajita: verCajita, cierra, sigue, atras, otro: agregarOtro, denuevo: deNuevo, irEntrega,
  sonido: () => { alternarSonido(); pintaBarra(); }, sec: (_, i) => { if (!st.ocupado) { suena('banda'); aVitrina(i); } }, deLista: (id) => { cierra(); if (st.ocupado) return; if (enviado()) reinicia(); else if (st.paso === 'entrega') return aviso('Termina esta cotización o regresa a la vitrina'); if (st.actual) limpia(); if (fachada) fachada.grupo.visible = false; E.mano = null; elegir(id); },
  mias: verMias, privacidad, repite: (_, i) => { cierra(); repite(i); }, lugar: (_, i) => { suena('toque'); usaLugar(mio.lugares[i] || { dir: '' }); panelLugar(); guardaBorrador(); if (i < 0) $('[data-c="l.dir"]').focus(); },
  olvida: () => { olvida(); st.datos = { nombre: '', telefono: '', ocasion: '', notas: '' }; st.lugar = { dir: '', ref: '', km: null }; if (!st.pedidos.length) guardado('dv_menu_borrador', ''); else guardaBorrador(); cierra(); pintaBarra(); if (st.sub === 'datos') panelDatos(); aviso('Este teléfono ya no guarda tus datos'); },
  mz: (id, i, a) => ponMezcla({ ...a.mezcla, [id]: Math.max(0, (a.mezcla[id] || 0) + i) }, i > 0 && id), parejo: (_, i, a) => ponMezcla(reparte(opciones(a.id).map(x => x.id), i)),
  rapida: (_, i) => { if (!st.ocupado) { suena('toque'); ponN(i, true); } }, pisos: (_, i, a) => { if (st.ocupado || a.pisos === i) return; a.pisos = i; transforma(); }, modoP: (id, _, a) => { if (st.ocupado || a.modo === id) return; a.modo = id; a.cant = 1; a.n = id === 'pieza' ? PRODUCTOS[a.id].pza.lote || Math.max(6, PRODUCTOS[a.id].pza.min || 1) : PRODUCTOS[a.id].entero.base; transforma(); }, eventos: eventos3, copia: guardaCopia, hora: (id) => { st.hora = id; suena('toque'); panelDia(); guardaBorrador(); },
  mapa: () => abrirMapa(st.lugar, (l) => { const antes = st.lugar.dir; Object.assign(st.lugar, l, { dir: l.dir || (antes === 'Punto marcado en el mapa' ? '' : antes) }); panelLugar(); guardaBorrador(); }, (t) => { const e = $('[data-error]'); if (e) e.textContent = t; }), menos: (_, __, a) => { if (a.cant > 1) { a.cant--; cuantos(a); } }, mas: (_, __, a) => { if (a.cant < 20) { a.cant++; cuantos(a); } }, deco: (id) => decora(id),
  liston: (id, _, a, b) => { a.liston = id; $$('.listones button').forEach(x => x.setAttribute('aria-pressed', x === b)); const c = LISTONES.find(l => l.id === id).c; a.caja?.color(c); suena('liston'); E.par.estalla([carro.position.x, BY + (a.caja?.alto || 1.5) + 0.3, BZ], 22, { tipo: ['brillo', 'corazon'], colores: [c, '#fff'], vel: 3, tam: 0.24 }); },
  modo: (id) => { if (!st.ocupado) cambiaModo(id); }, otroDia: () => otroDia(), mes: (_, i) => { otroDia(i); $(`[data-a=mes][data-i="${i}"]:not(:disabled)`)?.focus(); }, fecha: (id) => { cierra(); ACC.dia(id); }, otraHora, horaLibre: (id) => { cierra(); ACC.hora(id); },
  dia: (id) => { st.fecha = id; suena('toque'); panelDia(); guardaBorrador(); }, quita: (_, i) => { st.pedidos.splice(i, 1); pintaBarra(); guardaBorrador(); if (st.pedidos.length) verCajita(); else cierra(); },
};
function cuantos(a) { suena('toque'); $('.cuenta output').textContent = a.cant; pintaPrecio(totalDe(a)); }

// Si cambian los ajustes en otra ventana, la página se actualiza sola (al volver a la vitrina, para no interrumpir un pedido)
let pendiente = false;
addEventListener('storage', (e) => { if (e.key !== LLAVE || !vista) return; pendiente = true; clearTimeout(tCambio); tCambio = setTimeout(() => { if (['vitrina', 'calle'].includes(st.paso) && $('#hoja').hidden && !st.ocupado) location.reload(); }, 900); }); let tCambio;

// Quien ya pidió algo ve de inmediato en qué va; si llega por el enlace de WhatsApp, se le abre directo
async function llega() {
  const q = new URLSearchParams(location.search), id = q.get('c');
  if (id) { history.replaceState(history.state, '', location.pathname); if (await Mias.abreEnlace(id)) { pintaBarra(); return verMias(); } }
  if (!mio.sol.length) return; await alDia(); if (!Mias.novedades().length && mio.datos.nombre) aviso(`Hola de nuevo, ${mio.datos.nombre.split(' ')[0]}`);
}

// ---------- Arranque ----------
(async () => {
  $('#prueba').hidden = !vista && !deprueba; if (deprueba) $('#prueba').textContent = 'Página de prueba: todavía está cerrada al público';
  if (falla === 'cerrada') { $('.avance').remove(); $('#carga').classList.add('cerrada'); $('[data-carga]').innerHTML = '<b>Estamos haciendo ajustes</b>Muy pronto vas a poder elegir tus postres y pedir tu cotización aquí.'; return; }
  if (falla) { $('.avance').remove(); $('[data-carga]').textContent = falla === 'sin-red' ? 'No pudimos cargar el menú. Revisa tu internet.' : deprueba ? 'Falta publicar el menú. En la app: Mi página, botón Publicar.' : 'Estamos preparando el menú. Vuelve en un ratito.'; const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Intentar otra vez'; b.onclick = () => location.reload(); $('#carga').append(b); return; }
  const directo = guardado('dv_menu_visto') && !location.search.includes('intro'), primera = directo ? clamp(+sessionStorage.dv_sec || 0, 0, SECCIONES.length - 1) : 0;
  try { await construye(directo, primera); } catch (err) { console.error(err); $('#carga').classList.add('fuera'); verLista(); $('.hoja header').insertAdjacentHTML('afterend', '<p class="nota">Este teléfono no pudo abrir la tienda en 3D, pero aquí está todo el menú.</p>'); $$('.tarjeta').forEach(t => { t.disabled = true; }); $('.evento').remove(); return; }
  eventos(); leeBorrador(); pintaBarra(); addEventListener('resize', acomoda);
  if (directo) { aVitrina(primera); E.salta(); } else await aLaCalle(true);
  E.arranca(); requestAnimationFrame(() => { $('#carga').classList.add('fuera'); window.listo = true; llega(); completa(directo, primera).catch(e => console.error(e)).then(hayNuevo).then(n => { if (!n) return; if (['vitrina', 'calle'].includes(st.paso) && !st.pedidos.length && $('#hoja').hidden && !st.ocupado) location.reload(); else pendiente = true; }); });
})();
export { posicionDe, poner };
