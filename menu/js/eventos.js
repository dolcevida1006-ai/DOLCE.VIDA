// Cotización de eventos: calcula una mesa de postres por invitados o pide un pastel a la medida.
import { PRODUCTOS, LISTONES, dinero } from './productos.js';
import { totalDe, conMezcla } from './cotiza.js';
import { OCASIONES } from './config.js';

const vivos = Object.values(PRODUCTOS).filter(p => p.activo), PASTELES = vivos.filter(p => p.entero && !p.entero.fijo && p.cat === 'pasteles').map(p => p.id), MESA = vivos.filter(p => p.pza && !p.entero).map(p => p.id);
const ev = { tipo: 'mesa', ocasion: '', n: 50, pastel: PASTELES[0] || '', mesa: new Set(['cupcake-chocolate', 'brownies', 'pay-oreo'].filter(i => MESA.includes(i))), por: 2, sabor: '', idea: '', presupuesto: '' };
const base = (id, modo, n, mas = {}) => ({ id, modo, n, pisos: 1, cant: 1, decos: new Set(), texto: 'Felicidades', liston: LISTONES.find(l => l.activo).id, nombre: '', tarjeta: '', ...mas });
function arma() {
  if (ev.tipo === 'medida') return [base('pastel-red-velvet', 'entero', ev.n, { pisos: ev.n >= 40 ? 2 : 1, medida: { sabor: ev.sabor.trim(), idea: ev.idea.trim(), presupuesto: ev.presupuesto.trim() } })];
  const l = []; if (ev.pastel) l.push(base(ev.pastel, 'entero', Math.max(ev.n, PRODUCTOS[ev.pastel].entero.min), { pisos: ev.n >= 50 ? 2 : 1 })); const k = ev.mesa.size; for (const id of ev.mesa) l.push(conMezcla(base(id, 'pieza', Math.max(PRODUCTOS[id].pza.min || 1, Math.ceil(ev.n * ev.por / k))))); return l;
}
export function abrirEventos(hoja, esc, alAgregar) {
  const chip = (g, v, t, on) => `<button class="op" type="button" data-e="${g}" data-v="${v}" aria-pressed="${on}">${t}</button>`;
  const suma = (l) => l.reduce((s, a) => s + totalDe(a), 0);
  const pinta = () => {
    if (ev.pastel && PRODUCTOS[ev.pastel].entero.max < ev.n) ev.pastel = PASTELES.find(id => PRODUCTOS[id].entero.max >= ev.n) || ''; const l = arma(), y = document.querySelector('.hoja')?.scrollTop || 0;
    hoja(`<div class="fila seg">${chip('tipo', 'mesa', 'Mesa de postres', ev.tipo === 'mesa')}${chip('tipo', 'medida', 'Pastel a la medida', ev.tipo === 'medida')}</div>
      <h3>¿Qué celebran?</h3><div class="fila envuelve chicas">${OCASIONES.map(o => chip('ocasion', o, o, ev.ocasion === o)).join('')}</div>
      <h3>Invitados: <output data-n>${ev.n}</output></h3><input type="range" min="10" max="200" step="5" value="${ev.n}" data-er aria-label="Número de invitados">
      ${ev.tipo === 'mesa' ? `<h3>Pastel principal</h3><div class="fila envuelve chicas">${PASTELES.filter(id => PRODUCTOS[id].entero.max >= ev.n).map(id => chip('pastel', id, PRODUCTOS[id].nombre, ev.pastel === id)).join('')}${chip('pastel', '', 'Sin pastel', !ev.pastel)}</div>
      <h3>Mesa de postres</h3><div class="fila envuelve chicas">${MESA.map(id => chip('mesa', id, PRODUCTOS[id].nombre, ev.mesa.has(id))).join('')}</div>
      <h3>Piezas por invitado</h3><div class="fila seg">${[1, 2, 3].map(n => chip('por', n, n, ev.por === n)).join('')}</div>
      <div class="calculo">${l.map(a => `<p><span>${esc(PRODUCTOS[a.id].nombre)}, ${a.modo === 'pieza' ? `${a.n} piezas` : `para ${a.n} personas`}</span><b>${dinero(totalDe(a))}</b></p>`).join('') || '<p>Elige un pastel o al menos un postre.</p>'}</div><p class="total"><span>Total estimado</span><span class="precio">${dinero(suma(l))}</span></p>`
    : `<div class="fila"><label class="campo">Sabor y relleno<input data-et="sabor" maxlength="60" value="${esc(ev.sabor)}" placeholder="Chocolate con frutos rojos"></label></div><label class="campo">¿Cómo lo imaginas?<textarea data-et="idea" rows="3" maxlength="240" placeholder="Colores, tema, número de pisos, flores">${esc(ev.idea)}</textarea></label><label class="campo">Presupuesto aproximado (si quieres)<input data-et="presupuesto" maxlength="30" value="${esc(ev.presupuesto)}" placeholder="$2,500"></label><p class="nota">Te contactamos con el precio. Si tienes fotos de referencia, nos las mandas en ese momento.</p>`}
      <p class="error" data-ee></p><div class="fila"><button class="btn" type="button" data-e="ok">Agregar a mi cotización</button></div>`, 'Cotiza tu evento');
    const c = document.querySelector('.hoja'); c.scrollTop = y;
    c.querySelectorAll('[data-e]').forEach(b => { b.onclick = () => { const g = b.dataset.e, v = b.dataset.v; if (g === 'ok') { const l2 = arma(); if (!l2.length || (ev.tipo === 'medida' && !ev.sabor.trim() && !ev.idea.trim())) { c.querySelector('[data-ee]').textContent = ev.tipo === 'medida' ? 'Cuéntanos el sabor o cómo lo imaginas.' : 'Elige un pastel o al menos un postre.'; return; } alAgregar(l2, ev.ocasion); return; } if (g === 'mesa') ev.mesa.has(v) ? ev.mesa.delete(v) : ev.mesa.add(v); else ev[g] = g === 'por' ? +v : (g === 'ocasion' && ev.ocasion === v ? '' : v); pinta(); document.querySelector(`.hoja [data-e="${g}"][data-v="${v}"]`)?.focus({ preventScroll: true }); }; });
    const r = c.querySelector('[data-er]'); r.oninput = () => { ev.n = +r.value; c.querySelector('[data-n]').textContent = ev.n; }; r.onchange = () => { ev.n = +r.value; pinta(); document.querySelector('[data-er]').focus({ preventScroll: true }); };
    c.querySelectorAll('[data-et]').forEach(i => { i.oninput = () => { ev[i.dataset.et] = i.value; }; });
  }; pinta();
}
