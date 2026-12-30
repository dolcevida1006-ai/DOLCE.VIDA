import { store } from '../core/store.js';
import { dinero, esc, normalizarTexto } from '../core/format.js';
import { costoReceta, costoPresentacion, costoPorPorcion, lotesPosibles, margenDe, mapa, precioSugerido } from '../core/calc.js';
import { formatear } from '../core/units.js';
import * as acc from '../core/actions.js';
import { enPagina } from '../core/conexion.js';
import { icon, destello } from '../ui/icons.js';
import { abrirSheet, barra, comprimirImagen, confirmar, toast, vacio, vibrar } from '../ui/ui.js';
import { cabecera, ir } from './comun.js';
import { reemplazarRuta } from '../router.js';
import { abrirCatalogo } from './catalogo.js';

const ui = { busqueda: '' };

const DEGRADADOS = [
  'linear-gradient(135deg,#F3A3BA,#D0688A)', 'linear-gradient(135deg,#C9B3F0,#9B7FD1)', 'linear-gradient(135deg,#FFC7A8,#E8907A)',
  'linear-gradient(135deg,#A8DCC2,#5FAE86)', 'linear-gradient(135deg,#F6D28B,#E09A35)', 'linear-gradient(135deg,#F7B6D2,#C77DB5)',
  'linear-gradient(135deg,#A9C8F0,#6E95D6)', 'linear-gradient(135deg,#E8B8A0,#B9776A)',
];
function degradado(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return DEGRADADOS[h % DEGRADADOS.length];
}

export function portada(r, clase = 'receta-foto') {
  return `<div class="${clase}" style="background:${degradado(r.id)}">
    ${r.foto ? `<img src="${r.foto}" alt="" loading="lazy">` : `<span class="inicial">${esc(r.nombre.trim().charAt(0).toUpperCase())}</span>${destello(16, 'd1')}${destello(10, 'd2')}`}
  </div>`;
}

function etiquetaMargen(m) {
  return `<span class="etiqueta ${m < 0 ? 'rojo' : m < 25 ? 'miel' : 'verde'}">${m < 0 ? 'Pérdida' : `${Math.round(m)}%`}</span>`;
}

export function abrirDetalleReceta(id) {
  let escala = 1;
  let off = null;
  const sheet = abrirSheet({ alto: 'full', contenido: '<div data-c></div>', onClose: () => off?.() });
  const pintar = () => {
    const r = store.byId('recetas', id);
    if (!r) { sheet.cerrar(); return; }
    const insumosMap = mapa(store.get('insumos'));
    const costo = costoReceta(r, insumosMap);
    const { lotes, limitante } = lotesPosibles(r, insumosMap);
    const margenObj = store.ajustes.margen ?? 70;
    const maxCosto = Math.max(...costo.detalle.map(d => d.costo), 0.0001);
    sheet.cuerpo.querySelector('[data-c]').innerHTML = `
      <div style="margin:0 -20px 14px;position:relative">${portada(r, 'receta-foto')}
        <label class="foto-rapida">${icon('camara', { size: 16 })}${r.foto ? 'Cambiar foto' : 'Agregar foto'}<input type="file" accept="image/*" data-foto-rapida></label></div>
      <h2 class="grande">${esc(r.nombre)}</h2>
      <p class="muted">Rinde ${r.rinde} ${r.rinde === 1 ? 'pieza' : 'piezas/porciones'}${r.notas ? ` · ${esc(r.notas)}` : ''}</p>

      <div class="kpis mt" style="margin:14px -20px 0;padding:4px 20px 10px">
        <div class="kpi destacado"><div class="kpi-lbl">Costo receta</div><div class="kpi-val">${dinero(costo.total)}</div><div class="kpi-sub">${dinero(costo.total / r.rinde)} por pieza</div></div>
        <div class="kpi"><div class="kpi-lbl">Puedo hacer</div><div class="kpi-val">${lotes >= 1 ? Math.floor(lotes) : lotes > 0 ? '<1' : 0}</div>
          <div class="kpi-sub">${lotes < 1 && limitante ? `falta ${esc(limitante.nombre)}` : `tanda${Math.floor(lotes) === 1 ? '' : 's'} con tu stock`}</div></div>
      </div>
      ${costo.sinPrecio.length ? `<div class="aviso mt">${icon('alerta')}<div><b>Ingredientes sin precio</b>${costo.sinPrecio.map(esc).join(', ')}. El costo real es mayor.</div></div>` : ''}

      <div class="seccion"><h2>Presentaciones</h2></div>
      <div class="tarjeta" style="box-shadow:none;background:var(--tarjeta-2);padding:4px 14px">
        ${(r.presentaciones || []).map(p => {
          const c = costoPresentacion(r, p, insumosMap);
          const m = margenDe(p.precio, c);
          return `<div class="renglon"><div class="renglon-txt"><b>${esc(p.nombre)}</b><small>${p.porciones} pz · costo ${dinero(c)} · sugerido ${dinero(precioSugerido(c, margenObj))}</small></div>
            <div class="renglon-val">${dinero(p.precio)}<small>${etiquetaMargen(m)}</small></div></div>`;
        }).join('') || '<p class="tenue" style="padding:12px 0">Sin presentaciones.</p>'}
      </div>

      <div class="seccion"><h2>Ingredientes</h2>
        <div class="flex" style="gap:4px">${[0.5, 1, 2, 3].map(x => `<button class="chip ${x === escala ? 'activo' : ''}" style="height:32px;padding:0 11px" data-escala="${x}">×${x === 0.5 ? '½' : x}</button>`).join('')}</div></div>
      <div class="tarjeta costo-barra" style="box-shadow:none;background:var(--tarjeta-2)">
        ${costo.detalle.map(d => `
          <div class="costo-fila">
            <span>${esc(d.insumo?.nombre || '¿Insumo borrado?')} · <span class="muted">${d.insumo ? formatear(d.cantidad * escala, d.insumo.familia) : ''}</span></span>
            <span>${dinero(d.costo * escala)}</span>
            ${barra((d.costo / maxCosto) * 100, d.insumo?.categoria === 'empaque' ? 'var(--lila)' : 'var(--rosa)')}
          </div>`).join('')}
        <p class="tenue" style="font-size:.78rem">La barra muestra qué ingrediente pesa más en el costo.</p>
      </div>

      ${r.activa === false ? `<div class="aviso mt2">${icon('pausa')}<div><b>Producto pausado</b>No aparece al crear pedidos, en tu página, en el menú PDF ni en los cálculos de precio y producción. Tu historial se conserva.</div></div>` : ''}
      ${r.activa === false ? '' : `<div class="tarjeta mt2 flex entre" style="box-shadow:none;background:var(--tarjeta-2)"><span><b>Mostrar a clientes</b><br><small class="muted">En tu página y en el menú PDF</small></span><label class="interruptor"><input type="checkbox" role="switch" data-clientes aria-label="Mostrar a clientes" ${r.enCatalogo !== false ? 'checked' : ''}><span></span></label></div>`}
      <button class="btn btn-primario btn-bloque mt2" data-cocinar>${icon('batidor', { size: 18 })}Cocinar paso a paso</button>
      <div class="rejilla mt" style="grid-template-columns:1fr 1fr 1fr">
        <button class="btn btn-borde" data-editar>${icon('editar', { size: 18 })}Editar</button>
        <button class="btn btn-borde" data-duplicar>${icon('duplicar', { size: 18 })}Copiar</button>
        <button class="btn btn-borde" data-borrar style="color:var(--rojo)">${icon('basura', { size: 18 })}</button>
      </div>
      <button class="btn ${r.activa === false ? 'btn-suave' : 'btn-texto'} btn-bloque mt" data-activa>${icon(r.activa === false ? 'play' : 'pausa', { size: 18 })}${r.activa === false ? 'Volver a vender este producto' : 'Pausar producto (ya no lo vendo)'}</button>`;
    const c = sheet.cuerpo;
    c.querySelector('[data-foto-rapida]').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        acc.guardarReceta({ ...r, foto: await comprimirImagen(f) });
        toast('Foto guardada');
      } catch { toast('No se pudo leer esa imagen. Prueba con otra.', { tipo: 'error' }); }
    };
    c.querySelectorAll('[data-escala]').forEach(b => b.onclick = () => { escala = Number(b.dataset.escala); vibrar(4); pintar(); });
    c.querySelector('[data-clientes]')?.addEventListener('change', (e) => { const v = e.target.checked; acc.guardarReceta({ ...r, enCatalogo: v }); toast(v ? `${r.nombre} ya se muestra en la página y en el menú PDF` : `${r.nombre} ya no se muestra en la página ni en el menú PDF`); });
    c.querySelector('[data-activa]').onclick = () => {
      const activa = r.activa === false;
      acc.guardarReceta({ ...r, activa });
      toast(`${r.nombre.trim()} ${activa ? 'está de vuelta' : 'se pausó'}${enPagina(r) ? `${activa ? '' : ','} también en tu página` : ''}`, { accion: { label: 'Deshacer', fn: () => acc.guardarReceta({ ...store.byId('recetas', r.id), activa: !activa }) } });
    };
    c.querySelector('[data-cocinar]').onclick = () => { sheet.cerrar(); ir(`#/cocina/${encodeURIComponent(r.id)}?x=${escala}`); };
    c.querySelector('[data-editar]').onclick = () => { sheet.cerrar(); ir(`#/receta/${encodeURIComponent(r.id)}`); };
    c.querySelector('[data-duplicar]').onclick = () => { const n = acc.duplicarReceta(r.id); sheet.cerrar(); toast('Receta copiada'); ir(`#/receta/${encodeURIComponent(n.id)}`); };
    c.querySelector('[data-borrar]').onclick = async () => {
      const activos = store.get('pedidos').filter(p => ['Pendiente', 'Preparado', 'Cotización'].includes(p.estado) && p.items.some(it => it.recetaId === r.id));
      const ok = await confirmar({ titulo: 'Eliminar receta', mensaje: activos.length ? `Hay ${activos.length} pedido(s) activos con este producto. Conservarán el nombre pero ya no descontarán stock.` : `Se eliminará “${esc(r.nombre)}”. Tus pedidos anteriores no cambian.`, ok: 'Eliminar', peligro: true });
      if (!ok) return;
      sheet.cerrar();
      const { deshacer } = acc.eliminarReceta(r.id);
      toast('Receta eliminada', { accion: { label: 'Deshacer', fn: deshacer } });
    };
  };
  pintar();
  off = store.on(() => pintar());
}

export default {
  nav: 'recetas',
  live: true,
  render(el, params) {
    if (params[0] && store.byId('recetas', params[0])) { reemplazarRuta('#/recetas'); setTimeout(() => abrirDetalleReceta(params[0]), 60); }
    const insumosMap = mapa(store.get('insumos'));
    const q = normalizarTexto(ui.busqueda);
    const todas = [...store.get('recetas')].filter(r => !q || normalizarTexto(r.nombre).includes(q)).sort((a, b) => a.nombre.localeCompare(b.nombre));
    const recetas = todas.filter(r => r.activa !== false);
    const pausadas = todas.filter(r => r.activa === false);
    el.innerHTML = `
      ${cabecera({ eyebrow: `${store.get('recetas').filter(r => r.activa !== false).length} a la venta`, titulo: 'Recetario', acciones: `<button class="btn btn-suave btn-chico" data-catalogo>${icon('tienda', { size: 17 })}Catálogo</button>` })}
      <div class="buscador">${icon('buscar', { size: 18 })}<input class="entrada" type="search" placeholder="Buscar receta" value="${esc(ui.busqueda)}" data-buscar></div>
      ${recetas.length ? `<div class="rejilla escalonar">
        ${recetas.map((r, i) => {
          const cpp = costoPorPorcion(r, insumosMap);
          const p0 = (r.presentaciones || [])[0];
          const m = p0 ? margenDe(p0.precio, costoPresentacion(r, p0, insumosMap)) : null;
          const alerta = (r.revisar || []).length;
          return `<article class="tarjeta tocable receta-tarjeta" data-receta="${esc(r.id)}" style="--i:${Math.min(i, 12)}">
            ${portada(r)}
            ${m != null ? `<span class="receta-margen">${etiquetaMargen(m)}</span>` : ''}
            <div class="receta-info"><h3>${esc(r.nombre)}${alerta ? ` <span style="color:var(--miel)">${icon('revisar', { size: 15 })}</span>` : ''}</h3>
              <p>Rinde ${r.rinde} · ${dinero(cpp)} c/pz</p></div>
          </article>`;
        }).join('')}
      </div>` : pausadas.length ? '' : vacio({ icono: 'recetas', titulo: q ? 'Sin resultados' : 'Tu recetario está vacío', texto: 'Crea tu primera receta con el botón +.' })}
      ${pausadas.length ? `<details class="pausadas mt2" ${ui.verPausadas ? 'open' : ''}><summary>${icon('pausa', { size: 17 })}Pausados (${pausadas.length})</summary>
        <div class="rejilla mt">${pausadas.map(r => `<article class="tarjeta tocable receta-tarjeta pausada" data-receta="${esc(r.id)}">${portada(r)}<div class="receta-info"><h3>${esc(r.nombre)}</h3><p>Pausado</p></div></article>`).join('')}</div></details>` : ''}
      <button class="fab" data-nueva aria-label="Nueva receta">${icon('plus', { size: 28, trazo: 2.4 })}</button>`;
    el.querySelectorAll('[data-receta]').forEach(c => c.onclick = () => abrirDetalleReceta(c.dataset.receta));
    el.querySelector('details.pausadas')?.addEventListener('toggle', (e) => { ui.verPausadas = e.currentTarget.open; });
    el.querySelector('[data-nueva]').onclick = () => ir('#/receta/nueva');
    el.querySelector('[data-catalogo]').onclick = abrirCatalogo;
    const buscar = el.querySelector('[data-buscar]');
    buscar.addEventListener('input', () => {
      ui.busqueda = buscar.value;
      const pos = buscar.selectionStart;
      this.render(el, []);
      const b = el.querySelector('[data-buscar]'); b.focus(); b.setSelectionRange(pos, pos);
    });
  },
};
