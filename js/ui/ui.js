// =====================================================================
// COMPONENTES DE INTERFAZ: avisos, hojas deslizables, confirmaciones,
// confeti, contadores animados, anillos de progreso y tarjetas con swipe.
// =====================================================================
import { icon, destello } from './icons.js';
import { esc } from '../core/format.js';

export const reducirMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const vibrar = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* iOS no soporta */ } };
export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

// ---------- Avisos (toast) ----------
let zonaToast = null;
export function toast(mensaje, { tipo = 'ok', accion = null, duracion = 3200 } = {}) {
  if (!zonaToast) {
    zonaToast = document.createElement('div');
    zonaToast.className = 'toast-zona';
    zonaToast.setAttribute('aria-live', 'polite');
    document.body.appendChild(zonaToast);
  }
  const iconos = { ok: 'check', error: 'alerta', info: 'brillo' };
  const t = document.createElement('div');
  t.className = `toast toast-${tipo}`;
  t.innerHTML = `<span class="toast-ic">${icon(iconos[tipo] || 'brillo', { size: 18, trazo: 2.2 })}</span><span class="toast-txt">${esc(mensaje)}</span>${accion ? `<button class="toast-btn">${esc(accion.label)}</button>` : ''}`;
  zonaToast.appendChild(t);
  requestAnimationFrame(() => t.classList.add('visible'));
  const cerrar = () => { t.classList.remove('visible'); setTimeout(() => t.remove(), 350); };
  if (accion) t.querySelector('.toast-btn').onclick = () => { accion.fn(); cerrar(); };
  t.addEventListener('click', (e) => { if (!e.target.closest('.toast-btn')) cerrar(); });
  setTimeout(cerrar, accion ? Math.max(duracion, 5000) : duracion);
  vibrar(tipo === 'error' ? [20, 40, 20] : 8);
}

// ---------- Hojas deslizables (bottom sheets) ----------
const pilaSheets = [];
export function abrirSheet({ titulo = '', subtitulo = '', contenido = '', pie = '', alto = 'auto', clase = '', onMount = null, onClose = null } = {}) {
  const fondo = document.createElement('div');
  fondo.className = 'sheet-fondo';
  const sheet = document.createElement('section');
  sheet.className = `sheet sheet-${alto} ${clase}`;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.innerHTML = `
    <div class="sheet-agarre"><span></span></div>
    ${titulo ? `<header class="sheet-cab"><div><h2>${titulo}</h2>${subtitulo ? `<p>${subtitulo}</p>` : ''}</div><button class="btn-icono sheet-x" aria-label="Cerrar">${icon('x')}</button></header>`
      : `<button class="btn-icono sheet-x sheet-x-flotante" aria-label="Cerrar">${icon('x')}</button>`}
    <div class="sheet-cuerpo">${contenido}</div>
    ${pie ? `<footer class="sheet-pie">${pie}</footer>` : ''}`;
  document.body.append(fondo, sheet);
  document.documentElement.classList.add('con-sheet');
  requestAnimationFrame(() => { fondo.classList.add('visible'); sheet.classList.add('visible'); });

  let cerrado = false;
  const cerrar = (resultado) => {
    if (cerrado) return;
    cerrado = true;
    sheet.classList.remove('visible'); fondo.classList.remove('visible');
    sheet.style.transform = '';
    const i = pilaSheets.indexOf(api); if (i >= 0) pilaSheets.splice(i, 1);
    if (!pilaSheets.length) document.documentElement.classList.remove('con-sheet');
    setTimeout(() => { sheet.remove(); fondo.remove(); }, 380);
    onClose?.(resultado);
  };
  const api = { el: sheet, cerrar, cuerpo: sheet.querySelector('.sheet-cuerpo') };
  pilaSheets.push(api);
  fondo.addEventListener('click', () => cerrar());
  sheet.querySelector('.sheet-x')?.addEventListener('click', () => cerrar());

  // Arrastrar hacia abajo para cerrar
  const zona = [sheet.querySelector('.sheet-agarre'), sheet.querySelector('.sheet-cab')].filter(Boolean);
  let y0 = null; let dy = 0;
  zona.forEach(z => {
    z.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; sheet.classList.add('arrastrando'); z.setPointerCapture(e.pointerId); });
    z.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translate(-50%, ${dy}px)`; });
    const fin = () => { if (y0 == null) return; sheet.classList.remove('arrastrando'); y0 = null; if (dy > 110) cerrar(); else sheet.style.transform = ''; };
    z.addEventListener('pointerup', fin); z.addEventListener('pointercancel', fin);
  });
  onMount?.(sheet, cerrar);
  return api;
}

export function cerrarTodosLosSheets() { [...pilaSheets].forEach(s => s.cerrar()); }

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pilaSheets.length) pilaSheets[pilaSheets.length - 1].cerrar(); });

export function confirmar({ titulo = '¿Seguro?', mensaje = '', ok = 'Sí, continuar', cancelar = 'Cancelar', peligro = false } = {}) {
  return new Promise((resolve) => {
    abrirSheet({
      clase: 'sheet-confirmar',
      contenido: `
        <div class="confirmar">
          <div class="confirmar-ic ${peligro ? 'peligro' : ''}">${icon(peligro ? 'alerta' : 'brillo', { size: 28 })}</div>
          <h2>${titulo}</h2>
          ${mensaje ? `<p>${mensaje}</p>` : ''}
          <div class="fila-botones">
            <button class="btn btn-suave" data-r="0">${esc(cancelar)}</button>
            <button class="btn ${peligro ? 'btn-peligro' : 'btn-primario'}" data-r="1">${esc(ok)}</button>
          </div>
        </div>`,
      onMount: (el, cerrar) => { el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => cerrar(b.dataset.r === '1')); },
      onClose: (r) => resolve(!!r),
    });
  });
}

// ---------- Confeti ----------
export function confeti(origen = null) {
  if (reducirMovimiento()) return;
  const c = document.createElement('canvas');
  c.className = 'confeti';
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.appendChild(c);
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
  const colores = ['#F4A6BC', '#E07C9C', '#FFD6E0', '#F6C77B', '#9FD3B5', '#FFFFFF', '#C9A7E8'];
  const ox = origen?.x ?? innerWidth / 2; const oy = origen?.y ?? innerHeight / 2.4;
  const ps = Array.from({ length: 110 }, () => {
    const a = Math.random() * Math.PI * 2; const v = 4 + Math.random() * 8;
    return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: 3 + Math.random() * 5, c: colores[(Math.random() * colores.length) | 0], rot: Math.random() * 6, vr: (Math.random() - .5) * .3, forma: Math.random() < .3 ? 'estrella' : Math.random() < .5 ? 'circulo' : 'tira', vida: 1 };
  });
  const estrella = (r) => { ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.lineTo(0, -r * 1.6); ctx.rotate(Math.PI / 4); ctx.lineTo(0, -r * .45); ctx.rotate(Math.PI / 4); } ctx.closePath(); ctx.fill(); };
  let t0 = performance.now();
  const tick = (t) => {
    const dt = Math.min(2, (t - t0) / 16.7); t0 = t;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    let vivos = 0;
    for (const p of ps) {
      p.vy += 0.25 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.vida -= 0.008 * dt;
      if (p.vida <= 0 || p.y > innerHeight + 20) continue;
      vivos++;
      ctx.save(); ctx.globalAlpha = Math.min(1, p.vida * 1.5); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
      if (p.forma === 'estrella') estrella(p.r * .8);
      else if (p.forma === 'circulo') { ctx.beginPath(); ctx.arc(0, 0, p.r * .6, 0, 7); ctx.fill(); }
      else ctx.fillRect(-p.r / 2, -p.r * 1.2, p.r, p.r * 2.4);
      ctx.restore();
    }
    if (vivos) requestAnimationFrame(tick); else c.remove();
  };
  requestAnimationFrame(tick);
}

// ---------- Números que cuentan ----------
export function contar(el, valor, formato = (n) => Math.round(n).toString(), ms = 900) {
  if (!el) return;
  const fin = Number(valor) || 0;
  if (reducirMovimiento()) { el.textContent = formato(fin); return; }
  const inicio = Number(el.dataset.valor || 0);
  el.dataset.valor = fin;
  const t0 = performance.now();
  const ease = (x) => 1 - Math.pow(1 - x, 4);
  const paso = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    el.textContent = formato(inicio + (fin - inicio) * ease(k));
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

export function animarContadores(raiz) {
  raiz.querySelectorAll('[data-contar]').forEach(el => {
    const f = el.dataset.formato;
    const fmt = f === 'dinero'
      ? (n) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(Math.round(n))
      : f === 'pct' ? (n) => `${Math.round(n)}%` : (n) => Math.round(n).toLocaleString('es-MX');
    contar(el, el.dataset.contar, fmt);
  });
}

// ---------- Anillos y barras ----------
export function anillo(porcentaje, { size = 46, grosor = 5, color = 'var(--rosa)', texto = null } = {}) {
  const r = (size - grosor) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, Number(porcentaje) || 0));
  const off = c * (1 - p / 100);
  return `<span class="anillo" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${grosor}" class="anillo-fondo"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${grosor}" class="anillo-valor" stroke="${color}"
        style="stroke-dasharray:${c};stroke-dashoffset:${off};--dash:${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    </svg>
    <b>${texto ?? Math.round(p) + '%'}</b>
  </span>`;
}

export const colorNivel = (p) => (p >= 100 ? 'var(--verde)' : p >= 60 ? 'var(--miel)' : 'var(--rojo)');

export function barra(porcentaje, color = 'var(--rosa)') {
  const p = Math.max(0, Math.min(100, Number(porcentaje) || 0));
  return `<span class="barra"><span style="width:${p}%;background:${color}"></span></span>`;
}

// ---------- Tarjetas deslizables ----------
let swipeAbierto = null;
export function cerrarSwipe() { swipeAbierto?.cerrar(); swipeAbierto = null; }

/**
 * Convierte un elemento .swipe (con .swipe-izq, .swipe-der y .swipe-frente)
 * en una tarjeta que se arrastra con el dedo y revela acciones.
 */
export function hacerDeslizable(contenedor) {
  const frente = contenedor.querySelector('.swipe-frente');
  const izq = contenedor.querySelector('.swipe-izq');
  const der = contenedor.querySelector('.swipe-der');
  const anchoIzq = izq ? izq.children.length * 78 : 0;
  const anchoDer = der ? der.children.length * 78 : 0;
  let x0 = 0; let y0 = 0; let inicio = 0; let base = 0; let activo = false; let decidido = false; let horizontal = false;

  const mover = (x, animar) => {
    frente.style.transition = animar ? 'transform .45s cubic-bezier(.2,.9,.25,1.15)' : 'none';
    frente.style.transform = `translateX(${x}px)`;
    contenedor.classList.toggle('mostrar-izq', x > 0);
    contenedor.classList.toggle('mostrar-der', x < 0);
    base = x;
  };
  const api = { cerrar: () => mover(0, true) };

  frente.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (swipeAbierto && swipeAbierto !== api) cerrarSwipe();
    x0 = e.clientX; y0 = e.clientY; inicio = base; activo = true; decidido = false; horizontal = false;
  });
  frente.addEventListener('pointermove', (e) => {
    if (!activo) return;
    const mx = e.clientX - x0; const my = e.clientY - y0;
    if (!decidido && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
      decidido = true; horizontal = Math.abs(mx) > Math.abs(my);
      if (horizontal) { try { frente.setPointerCapture(e.pointerId); } catch { /* ok */ } }
    }
    if (!horizontal) return;
    let x = inicio + mx;
    // Resistencia elástica al pasar del ancho de las acciones
    if (x > anchoIzq) x = anchoIzq + (x - anchoIzq) * 0.3;
    if (x < -anchoDer) x = -anchoDer + (x + anchoDer) * 0.3;
    if (!anchoIzq && x > 0) x = 0;
    if (!anchoDer && x < 0) x = 0;
    frente.dataset.mov = '1';
    mover(x, false);
  });
  const soltar = () => {
    if (!activo) return;
    activo = false;
    if (!horizontal) return;
    const x = base;
    let destino = 0;
    if (x > anchoIzq / 2 && anchoIzq) destino = anchoIzq;
    else if (x < -anchoDer / 2 && anchoDer) destino = -anchoDer;
    mover(destino, true);
    if (destino !== 0) { swipeAbierto = api; vibrar(6); }
    setTimeout(() => { delete frente.dataset.mov; }, 50);
  };
  frente.addEventListener('pointerup', soltar);
  frente.addEventListener('pointercancel', soltar);
  // Si está abierta, un toque la cierra en vez de abrir el detalle
  frente.addEventListener('click', (e) => {
    if (frente.dataset.mov) { e.stopPropagation(); e.preventDefault(); return; }
    if (base !== 0) { e.stopPropagation(); e.preventDefault(); mover(0, true); }
  }, true);
  contenedor.querySelectorAll('.swipe-izq button, .swipe-der button').forEach(b => b.addEventListener('click', () => setTimeout(() => mover(0, true), 120)));
  return api;
}

// ---------- Varios ----------
export function vacio({ icono = 'brillo', titulo = '', texto = '', accion = '' } = {}) {
  return `<div class="vacio">
    <div class="vacio-ic">${icon(icono, { size: 30 })}${destello(12, 'vacio-d1')}${destello(8, 'vacio-d2')}</div>
    <h3>${titulo}</h3>${texto ? `<p>${texto}</p>` : ''}${accion}
  </div>`;
}

export function segmentado(nombre, opciones, actual) {
  return `<div class="segmentado" role="tablist" data-seg="${nombre}">
    ${opciones.map(o => `<button role="tab" data-valor="${esc(o.valor)}" class="${o.valor === actual ? 'activo' : ''}">${o.icono ? icon(o.icono, { size: 16 }) : ''}${esc(o.label)}${o.badge ? `<i>${o.badge}</i>` : ''}</button>`).join('')}
    <span class="segmentado-indicador"></span>
  </div>`;
}

/** Mueve el indicador del control segmentado bajo la opción activa */
export function activarSegmentado(raiz, onCambio) {
  raiz.querySelectorAll('.segmentado').forEach(seg => {
    const ind = seg.querySelector('.segmentado-indicador');
    const colocar = (animar = true) => {
      const a = seg.querySelector('button.activo');
      if (!a || !ind) return;
      ind.style.transition = animar ? '' : 'none';
      ind.style.width = `${a.offsetWidth}px`;
      ind.style.transform = `translateX(${a.offsetLeft}px)`;
    };
    requestAnimationFrame(() => colocar(false));
    seg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      seg.querySelectorAll('button').forEach(x => x.classList.toggle('activo', x === b));
      colocar(); vibrar(5);
      onCambio?.(seg.dataset.seg, b.dataset.valor);
    }));
  });
}

/** Comprime una foto del carrete para guardarla ligera (~60 KB) */
export function comprimirImagen(archivo, max = 720, calidad = 0.78) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(archivo);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', calidad));
    };
    img.onerror = reject;
    img.src = url;
  });
}

export async function copiarTexto(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch {
    const ta = document.createElement('textarea'); ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}

export async function compartirTexto(titulo, texto) {
  if (navigator.share) { try { await navigator.share({ title: titulo, text: texto }); return true; } catch { return false; } }
  const ok = await copiarTexto(texto);
  toast(ok ? 'Copiado al portapapeles' : 'No se pudo copiar', { tipo: ok ? 'ok' : 'error' });
  return ok;
}

export function descargarArchivo(nombre, contenido, tipo = 'application/json') {
  const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function cargarScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('No se pudo cargar ' + src));
    document.head.appendChild(s);
  });
}
