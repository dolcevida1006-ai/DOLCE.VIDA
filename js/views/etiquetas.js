// Etiquetas para cajas: ingredientes, alérgenos, fechas y conservación.
// Hoja A4 con 10 etiquetas de 9 × 5.4 cm (2 columnas × 5 filas), lista para imprimir y recortar.
import { store } from '../core/store.js';
import { esc, fechaLocal, sumarDias } from '../core/format.js';
import { mapa } from '../core/calc.js';
import { alergenosDe } from '../core/analitica.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, toast } from '../ui/ui.js';
import { capturarHTML, pdfDeCanvas } from './cotizacion.js';

const POR_HOJA = 10;
const CONSERVA = { refrigerar: 'Mantener en refrigeración', ambiente: 'Conservar en lugar fresco y seco', congelar: 'Mantener congelado' };
const corta = (iso) => fechaLocal(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

export function datosEtiqueta(receta, fechaElaborado) {
  const insumos = mapa(store.get('insumos'));
  const ingredientes = [...(receta.ingredientes || [])]
    .map(i => ({ ins: insumos.get(i.insumoId), cant: i.cantidad }))
    .filter(x => x.ins && x.ins.categoria !== 'empaque')
    .sort((a, b) => b.cant - a.cant) // por norma, de mayor a menor cantidad
    .map(x => x.ins.nombre.trim().toLowerCase());
  return {
    nombre: receta.nombre.trim(),
    ingredientes: [...new Set(ingredientes)],
    alergenos: alergenosDe(receta, insumos),
    elaborado: fechaElaborado,
    caduca: receta.vidaUtil > 0 ? sumarDias(fechaElaborado, receta.vidaUtil) : null,
    conserva: CONSERVA[receta.conservacion || 'refrigerar'],
  };
}

function htmlEtiqueta(d, a) {
  const serif = "'Cormorant Garamond',Georgia,serif";
  const contacto = [a.instagram ? (a.instagram.startsWith('@') ? a.instagram : '@' + a.instagram) : '', a.telefonoNegocio || ''].filter(Boolean).join('  ·  ');
  return `<div style="box-sizing:border-box;width:340px;height:204px;border:1.5px dashed #E8B9C7;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:5px;background:#fff;color:#4A2C37;font-family:Nunito,Arial,sans-serif;overflow:hidden">
    <div style="display:flex;align-items:center;gap:10px">
      <img src="img/logo-600.jpg" style="width:40px;height:40px;border-radius:50%;object-fit:cover;flex:none">
      <div style="flex:1;min-width:0">
        <div style="font-family:${serif};font-size:21px;font-weight:700;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.nombre)}</div>
        <div style="font-size:9.5px;color:#9C7B86">${esc(a.negocio || 'Dolce.vida')} · hecho en casa</div>
      </div>
    </div>
    <div style="font-size:9px;line-height:1.35;color:#5E4450;max-height:37px;overflow:hidden"><b>Ingredientes:</b> ${esc(d.ingredientes.join(', ') || '—')}.</div>
    ${d.alergenos.length ? `<div style="font-size:9.5px;font-weight:800;color:#B23A5A">Contiene: ${esc(d.alergenos.join(', '))}</div>` : ''}
    <div style="flex:1"></div>
    <div style="display:flex;gap:6px">
      <div style="flex:1;background:#FCEEF2;border-radius:8px;padding:5px 8px"><div style="font-size:8px;color:#9C7B86">Elaborado</div><div style="font-size:11px;font-weight:800">${esc(corta(d.elaborado))}</div></div>
      ${d.caduca ? `<div style="flex:1;background:#4A2C37;color:#fff;border-radius:8px;padding:5px 8px"><div style="font-size:8px;opacity:.8">Consumir antes de</div><div style="font-size:11px;font-weight:800">${esc(corta(d.caduca))}</div></div>` : ''}
    </div>
    <div style="display:flex;justify-content:space-between;font-size:8.5px;color:#9C7B86"><span>${esc(d.conserva)}</span><span>${esc(contacto)}</span></div>
  </div>`;
}

function htmlHoja(etiquetas, a) {
  return `<div style="width:794px;height:1123px;background:#fff;padding:52px 40px;box-sizing:border-box;display:grid;grid-template-columns:340px 340px;grid-auto-rows:204px;gap:10px 34px;justify-content:center;align-content:start">
    ${etiquetas.map(d => htmlEtiqueta(d, a)).join('')}
  </div>`;
}

export function abrirEtiquetas(pedido) {
  const lineas = (pedido.items || []).map(it => {
    const receta = store.byId('recetas', it.recetaId);
    const pieza = /^pieza$/i.test(it.presentacion || '');
    return { it, receta, n: receta ? (pieza ? 1 : Math.max(1, Math.round(it.cantidad))) : 0 };
  });
  const sinVida = lineas.filter(l => l.receta && !(l.receta.vidaUtil > 0)).map(l => l.receta);
  const sheet = abrirSheet({
    alto: 'full', titulo: 'Etiquetas para cajas', subtitulo: `${esc(pedido.cliente)} · se imprimen 10 por hoja`,
    contenido: `
      <div data-lineas></div>
      ${sinVida.length ? `<div class="aviso mt">${icon('reloj')}<div><b>Sin fecha de caducidad</b>Agrega “Dura (días)” en ${sinVida.map(r => esc(r.nombre)).join(', ')} para que la etiqueta diga hasta cuándo consumirlo.</div></div>` : ''}
      <div class="seccion"><h2>Así se ve</h2></div>
      <div class="etiqueta-prev" data-prev></div>`,
    pie: `<button class="btn btn-primario" data-pdf>${icon('pdf', { size: 18 })}Crear PDF para imprimir</button>`,
  });
  const q = (s) => sheet.el.querySelector(s);
  const a = store.ajustes;
  const pintar = () => {
    q('[data-lineas]').innerHTML = lineas.map((l, i) => l.receta ? `<div class="renglon">
      <div class="renglon-txt"><b>${esc(l.receta.nombre)}</b><small>${esc(l.it.presentacion || '')} · ${l.it.cantidad} en el pedido</small></div>
      <div class="stepper stepper-chico"><button type="button" data-menos="${i}" aria-label="Menos">${icon('minus', { size: 16 })}</button><span class="num">${l.n}</span><button type="button" data-mas="${i}" aria-label="Más">${icon('plus', { size: 16 })}</button></div>
    </div>` : `<div class="renglon"><div class="renglon-txt"><b>${esc(l.it.nombre)}</b><small>Sin receta: no puedo armar su etiqueta</small></div></div>`).join('');
    const primera = lineas.find(l => l.receta && l.n > 0);
    q('[data-prev]').innerHTML = primera ? htmlEtiqueta(datosEtiqueta(primera.receta, pedido.fecha), a) : '<p class="tenue">Elige al menos una etiqueta.</p>';
    const total = lineas.reduce((x, l) => x + l.n, 0);
    q('[data-pdf]').innerHTML = `${icon('pdf', { size: 18 })}Crear PDF · ${total} etiqueta${total === 1 ? '' : 's'}`;
  };
  q('[data-lineas]').onclick = (e) => {
    const m = e.target.closest('[data-menos]'), p = e.target.closest('[data-mas]');
    if (m) lineas[m.dataset.menos].n = Math.max(0, lineas[m.dataset.menos].n - 1);
    if (p) lineas[p.dataset.mas].n = Math.min(60, lineas[p.dataset.mas].n + 1);
    if (m || p) pintar();
  };
  q('[data-pdf]').onclick = async (e) => {
    const todas = lineas.flatMap(l => (l.receta ? Array(l.n).fill(datosEtiqueta(l.receta, pedido.fecha)) : []));
    if (!todas.length) { toast('Elige al menos una etiqueta', { tipo: 'error' }); return; }
    const btn = e.currentTarget; const html = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '<span class="girando"></span>';
    try {
      const hojas = [];
      for (let i = 0; i < todas.length; i += POR_HOJA) hojas.push(await capturarHTML(htmlHoja(todas.slice(i, i + POR_HOJA), a)));
      pdfDeCanvas(hojas, `Etiquetas_${String(pedido.cliente).trim().replace(/\W+/g, '_')}_${pedido.fecha}.pdf`);
    } catch (err) { console.error(err); toast('No se pudo crear el PDF. Revisa tu conexión e intenta otra vez.', { tipo: 'error' }); }
    btn.disabled = false; btn.innerHTML = html;
  };
  pintar();
}
