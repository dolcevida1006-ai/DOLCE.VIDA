// Modo cocina: la receta paso a paso, en grande, con temporizadores
// y la pantalla siempre encendida mientras cocinas.
import { store } from '../core/store.js';
import { esc } from '../core/format.js';
import { formatear } from '../core/units.js';
import { mapa } from '../core/calc.js';
import { icon } from '../ui/icons.js';
import { toast, vibrar } from '../ui/ui.js';
import { ir } from './comun.js';

const estado = { recetaId: null, escala: 1, paso: 0, hechos: new Set() };
const timers = []; // { id, nombre, fin, total, pausa (ms restantes si está en pausa) }
let tick = null;
let candado = null;

async function mantenerEncendida() {
  try { candado = await navigator.wakeLock?.request('screen'); } catch { candado = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && location.hash.startsWith('#/cocina')) mantenerEncendida(); });
addEventListener('hashchange', () => { if (!location.hash.startsWith('#/cocina')) { candado?.release?.(); candado = null; } });

function sonar() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7].forEach(t => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.28);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
    });
  } catch { /* sin audio */ }
  vibrar([300, 120, 300]);
}

const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function iniciarTimer(nombre, minutos) {
  timers.push({ id: Date.now(), nombre, fin: Date.now() + minutos * 60000, total: minutos * 60000, pausa: null, avisado: false });
  asegurarTick();
}

function asegurarTick() {
  if (tick) return;
  tick = setInterval(() => {
    const ahora = Date.now();
    for (const t of timers) {
      if (t.pausa == null && !t.avisado && ahora >= t.fin) { t.avisado = true; sonar(); toast(`⏰ ¡Listo! ${t.nombre}`, { duracion: 8000 }); }
    }
    pintarTimers();
    if (!timers.length) { clearInterval(tick); tick = null; }
  }, 500);
}

function pintarTimers() {
  const caja = document.querySelector('[data-timers]');
  if (!caja) return;
  caja.innerHTML = timers.map(t => {
    const resta = t.pausa ?? (t.fin - Date.now());
    const listo = resta <= 0;
    const pct = Math.min(100, Math.max(0, 100 - (resta / t.total) * 100));
    return `<div class="timer ${listo ? 'listo' : ''}" data-timer="${t.id}" style="--p:${pct}%">
      <div class="timer-txt"><small>${esc(t.nombre)}</small><b>${listo ? '¡Listo!' : mmss(resta)}</b></div>
      ${listo ? '' : `<button class="btn-icono" data-tpausa aria-label="${t.pausa != null ? 'Seguir' : 'Pausar'}">${icon(t.pausa != null ? 'play' : 'pausa', { size: 18 })}</button>`}
      <button class="btn-icono" data-tquitar aria-label="Quitar temporizador">${icon('x', { size: 18 })}</button></div>`;
  }).join('');
}

export default {
  nav: 'recetas',
  live: false,
  sinNav: true,
  render(el, params, query) {
    const r = store.byId('recetas', params[0]);
    if (!r) { el.innerHTML = '<p class="tenue centro mt2">No encontré esa receta.</p>'; return; }
    if (estado.recetaId !== r.id) { estado.recetaId = r.id; estado.paso = 0; estado.hechos = new Set(); estado.escala = Number(query?.get?.('x')) || 1; }
    const insumos = mapa(store.get('insumos'));
    const pasos = r.pasos || [];
    mantenerEncendida();

    const pintar = () => {
      const p = pasos[estado.paso];
      el.innerHTML = `
        <div class="cocina">
          <header class="cocina-cab">
            <button class="btn-icono" data-salir aria-label="Salir del modo cocina">${icon('izquierda')}</button>
            <div style="flex:1;min-width:0"><h1>${esc(r.nombre)}</h1>
              <p>${r.temperatura ? `${icon('flama', { size: 14 })} ${r.temperatura} °C · ` : ''}rinde ${Math.round(r.rinde * estado.escala * 10) / 10} pz</p></div>
          </header>
          <div class="chips" style="margin:0 0 12px">${[0.5, 1, 2, 3].map(x => `<button class="chip ${x === estado.escala ? 'activo' : ''}" data-x="${x}">×${x === 0.5 ? '½' : x}</button>`).join('')}</div>
          <div data-timers class="timers"></div>

          <details class="tarjeta cocina-ings" ${pasos.length ? '' : 'open'}>
            <summary><b>Ingredientes</b><span class="tenue">${estado.hechos.size}/${(r.ingredientes || []).length} listos</span></summary>
            ${(r.ingredientes || []).map((ing, i) => {
              const ins = insumos.get(ing.insumoId);
              const hecho = estado.hechos.has(i);
              return `<label class="check-super ${hecho ? 'hecho' : ''}"><input type="checkbox" data-ing="${i}" ${hecho ? 'checked' : ''}>
                <span class="caja">${icon('check', { size: 16, trazo: 3 })}</span>
                <span style="flex:1">${esc(ins?.nombre || '¿?')}</span><b class="num">${ins ? formatear(ing.cantidad * estado.escala, ins.familia, { unidad: ing.unidad }) : ''}</b></label>`;
            }).join('')}
          </details>

          ${pasos.length ? `
            <div class="cocina-paso" data-paso-caja>
              <div class="cocina-progreso">${pasos.map((_, i) => `<i class="${i < estado.paso ? 'ok' : i === estado.paso ? 'ahora' : ''}"></i>`).join('')}</div>
              <small class="tenue">Paso ${estado.paso + 1} de ${pasos.length}</small>
              <p class="cocina-texto">${esc(p.texto)}</p>
              ${p.minutos ? `<button class="btn btn-suave" data-timer-paso>${icon('reloj', { size: 18 })}Temporizador de ${p.minutos} min</button>` : ''}
            </div>
            <div class="cocina-nav">
              <button class="btn btn-borde" data-ant ${estado.paso === 0 ? 'disabled' : ''}>${icon('izquierda', { size: 18 })}Anterior</button>
              ${estado.paso < pasos.length - 1
                ? `<button class="btn btn-primario" data-sig>Siguiente${icon('derecha', { size: 18 })}</button>`
                : `<button class="btn btn-primario" data-fin>${icon('check', { size: 18 })}Terminé</button>`}
            </div>`
            : `<div class="tarjeta mt centro"><p class="muted">Esta receta aún no tiene pasos.</p>
              <button class="btn btn-suave mt" data-editar>${icon('editar', { size: 18 })}Escribir los pasos</button></div>`}
          ${r.minutosHorno ? `<button class="btn btn-borde btn-bloque mt" data-timer-horno>${icon('flama', { size: 18 })}Temporizador de horno · ${r.minutosHorno} min</button>` : ''}
        </div>`;
      pintarTimers();
      const q = (s) => el.querySelector(s);
      q('[data-salir]').onclick = () => ir(`#/recetas/${encodeURIComponent(r.id)}`);
      el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { estado.escala = Number(b.dataset.x); vibrar(4); pintar(); });
      el.querySelectorAll('[data-ing]').forEach(c => c.onchange = () => {
        const i = Number(c.dataset.ing); c.checked ? estado.hechos.add(i) : estado.hechos.delete(i);
        c.closest('label').classList.toggle('hecho', c.checked); vibrar(4);
        q('.cocina-ings summary .tenue').textContent = `${estado.hechos.size}/${r.ingredientes.length} listos`;
      });
      q('[data-ant]')?.addEventListener('click', () => { estado.paso--; vibrar(4); pintar(); });
      q('[data-sig]')?.addEventListener('click', () => { estado.paso++; vibrar(4); pintar(); });
      q('[data-fin]')?.addEventListener('click', () => { toast('¡Quedó delicioso! 🧁'); estado.recetaId = null; ir(`#/recetas/${encodeURIComponent(r.id)}`); });
      q('[data-editar]')?.addEventListener('click', () => ir(`#/receta/${encodeURIComponent(r.id)}`));
      q('[data-timer-paso]')?.addEventListener('click', () => iniciarTimer(`Paso ${estado.paso + 1}`, p.minutos));
      q('[data-timer-horno]')?.addEventListener('click', () => iniciarTimer('Horno', r.minutosHorno));
      q('[data-timers]').onclick = (e) => {
        const caja = e.target.closest('[data-timer]'); if (!caja) return;
        const i = timers.findIndex(t => String(t.id) === caja.dataset.timer); if (i < 0) return;
        const t = timers[i];
        if (e.target.closest('[data-tquitar]')) timers.splice(i, 1);
        else if (e.target.closest('[data-tpausa]')) {
          if (t.pausa != null) { t.fin = Date.now() + t.pausa; t.pausa = null; } else t.pausa = t.fin - Date.now();
        }
        pintarTimers();
      };
    };
    pintar();
  },
};
