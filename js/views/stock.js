import { store } from '../core/store.js';
import { dinero, esc, fechaAmigable, normalizarTexto } from '../core/format.js';
import { simularStock, listaSuper, consumoSemanal } from '../core/calc.js';
import { FAMILIAS, aBase, desdeBase, formatear, formatearCosto, unidadesDe, etiqueta, unidadLegible } from '../core/units.js';
import * as acc from '../core/actions.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, barra, compartirTexto, confirmar, toast, vacio, vibrar, activarSegmentado, segmentado } from '../ui/ui.js';
import { cabecera } from './comun.js';
import { abrirAlertaPrecio, alertasPendientes } from './alertas.js';
import { reemplazarRuta } from '../router.js';

const ui = { filtro: 'todos', busqueda: '' };
const LS_CHECKS = 'dolcevida_super_checks';

function nivel(ins, info) {
  const stock = Number(ins.stock) || 0;
  const min = Number(ins.minimo) || 0;
  const necesita = (info?.comprometido || 0);
  if (min > 0) {
    const p = Math.min(100, (stock / (min * 2)) * 100);
    return { p, color: stock < min ? 'var(--rojo)' : stock < min * 1.5 ? 'var(--miel)' : 'var(--verde)', bajo: stock < min };
  }
  if (stock <= 0) return { p: 0, color: 'var(--rojo)', bajo: true };
  if (necesita > 0) {
    const libre = Math.max(0, stock - necesita) / stock * 100;
    return { p: Math.max(6, libre), color: libre < 20 ? 'var(--miel)' : 'var(--verde)', bajo: false };
  }
  return { p: 100, color: 'var(--verde)', bajo: false };
}

const opcionesUnidad = (familia, sel) => unidadesDe(familia).map(u => `<option value="${u}" ${u === sel ? 'selected' : ''}>${etiqueta(u)}</option>`).join('');
const num = (v, d = 3) => Math.round((Number(v) || 0) * 10 ** d) / 10 ** d;

// ---------- Editor de insumo ----------
export function abrirEditorInsumo(id = null, { alGuardar = null, nombreInicial = '' } = {}) {
  const ins = id ? store.byId('insumos', id) : null;
  const d = ins ? { ...ins } : { nombre: nombreInicial, familia: 'peso', unidad: 'kg', stock: 0, costo: 0, minimo: 0, categoria: 'ingrediente' };
  let familia = d.familia;
  const uStock = d.unidad && unidadesDe(familia).includes(d.unidad) ? d.unidad : unidadLegible(d.stock, familia);
  const uPrecio = familia === 'pieza' ? 'pz' : familia === 'peso' ? 'kg' : 'l';
  const usadas = ins ? acc.recetasQueUsan(ins.id) : [];

  const sheet = abrirSheet({
    alto: 'full',
    titulo: ins ? 'Editar insumo' : 'Nuevo insumo',
    contenido: `
      <div class="campo"><label>Nombre</label><input data-nombre value="${esc(d.nombre)}" placeholder="Ej. Harina, Huevo, Caja 6 cupcakes"></div>
      <div class="campo"><label>Tipo</label>
        ${segmentado('categoria', [{ valor: 'ingrediente', label: 'Ingrediente', icono: 'pastel' }, { valor: 'empaque', label: 'Empaque', icono: 'stock' }], d.categoria || 'ingrediente')}</div>
      <div class="campo"><label>¿Cómo se mide?</label>
        ${segmentado('familia', Object.entries(FAMILIAS).map(([k, f]) => ({ valor: k, label: `${f.nombre} (${Object.values(f.etiquetas).join('/')})` })), familia)}
        ${usadas.length ? `<span class="ayuda">${icon('alerta', { size: 13 })} Se usa en ${usadas.length} receta(s). Si cambias la medida, revísalas.</span>` : ''}</div>
      <div class="fila">
        <div class="campo"><label>Tengo ahora</label>
          <div class="entrada-grupo"><input type="number" inputmode="decimal" step="any" min="0" data-stock value="${num(desdeBase(d.stock, uStock))}"><select class="entrada" data-ustock>${opcionesUnidad(familia, uStock)}</select></div></div>
      </div>
      <div class="campo"><label>Avísame cuando quede menos de</label>
        <div class="entrada-grupo"><input type="number" inputmode="decimal" step="any" min="0" data-min value="${d.minimo ? num(desdeBase(d.minimo, uStock)) : ''}" placeholder="Opcional"><select class="entrada" data-umin>${opcionesUnidad(familia, uStock)}</select></div></div>
      <div class="tarjeta" style="box-shadow:none;background:var(--tarjeta-2)">
        <span class="etq">¿Cuánto cuesta?</span>
        <div class="fila mt" style="align-items:center;gap:8px">
          <div class="prefijo"><span>$</span><input class="entrada" type="number" inputmode="decimal" step="any" min="0" data-precio value="${d.costo ? num(d.costo * aBase(1, uPrecio), 2) : ''}" placeholder="0.00"></div>
          <span class="muted" style="flex:0 0 auto;font-weight:800">por</span>
          <div class="entrada-grupo" style="flex:1.3"><input class="entrada" type="number" inputmode="decimal" step="any" min="0" data-cbase value="1"><select class="entrada" data-ucosto>${opcionesUnidad(familia, uPrecio)}</select></div>
        </div>
        <p class="muted mt" style="font-size:.85rem" data-costo-txt></p>
      </div>`,
    pie: `${ins ? `<button class="btn btn-suave" data-borrar style="flex:0 0 52px;color:var(--rojo)" aria-label="Eliminar">${icon('basura')}</button>` : ''}<button class="btn btn-primario" data-guardar>${icon('check', { size: 18 })}Guardar</button>`,
    onMount: (el) => {
      const q = (s) => el.querySelector(s);
      let categoria = d.categoria || 'ingrediente';
      const costoTxt = () => {
        const precio = parseFloat(q('[data-precio]').value) || 0;
        const base = aBase(parseFloat(q('[data-cbase]').value) || 0, q('[data-ucosto]').value);
        q('[data-costo-txt]').textContent = precio > 0 && base > 0 ? `= ${formatearCosto(precio / base, familia)}` : 'Sin precio, las recetas no podrán calcular su costo.';
      };
      activarSegmentado(el, (seg, v) => {
        if (seg === 'categoria') categoria = v;
        if (seg === 'familia') {
          familia = v;
          const u = familia === 'peso' ? 'kg' : familia === 'volumen' ? 'l' : 'pz';
          q('[data-ustock]').innerHTML = opcionesUnidad(familia, u);
          q('[data-umin]').innerHTML = opcionesUnidad(familia, u);
          q('[data-ucosto]').innerHTML = opcionesUnidad(familia, u);
          costoTxt();
        }
      });
      ['[data-precio]', '[data-cbase]', '[data-ucosto]'].forEach(s => q(s).addEventListener('input', costoTxt));
      costoTxt();
      q('[data-guardar]').onclick = () => {
        const nombre = q('[data-nombre]').value.trim();
        if (!nombre) { toast('Escribe el nombre', { tipo: 'error' }); return; }
        const dup = store.get('insumos').find(x => x.id !== id && normalizarTexto(x.nombre) === normalizarTexto(nombre));
        if (dup) { toast(`Ya existe “${dup.nombre}”`, { tipo: 'error' }); return; }
        const precio = parseFloat(q('[data-precio]').value) || 0;
        const base = aBase(parseFloat(q('[data-cbase]').value) || 0, q('[data-ucosto]').value);
        const guardado = acc.guardarInsumo({
          ...(ins || {}),
          nombre, familia, categoria,
          unidad: q('[data-ustock]').value,
          stock: aBase(parseFloat(q('[data-stock]').value) || 0, q('[data-ustock]').value),
          minimo: aBase(parseFloat(q('[data-min]').value) || 0, q('[data-umin]').value),
          costo: precio > 0 && base > 0 ? precio / base : 0,
          revisar: [],
        });
        toast(ins ? 'Insumo actualizado' : 'Insumo agregado');
        sheet.cerrar();
        alGuardar?.(guardado);
      };
      q('[data-borrar]')?.addEventListener('click', async () => {
        const r = acc.eliminarInsumo(ins.id);
        if (r.bloqueado) {
          await confirmar({ titulo: 'No se puede borrar', mensaje: `Se usa en: <b>${r.bloqueado.map(esc).join(', ')}</b>. Quítalo de esas recetas primero.`, ok: 'Entendido', cancelar: 'Cerrar' });
          return;
        }
        sheet.cerrar();
        toast('Insumo eliminado', { accion: { label: 'Deshacer', fn: r.deshacer } });
      });
    },
  });
  return sheet;
}

// ---------- Registrar compra ----------
function abrirCompra(ins) {
  const uDef = ins.familia === 'pieza' ? 'pz' : ins.familia === 'peso' ? 'kg' : 'l';
  const ultimo = [...(ins.historial || [])].reverse().find(h => h.cantidad);
  abrirSheet({
    titulo: `Compré ${esc(ins.nombre)}`,
    subtitulo: 'Se suma al stock y actualiza el precio',
    contenido: `
      <div class="fila" style="align-items:flex-end">
        <div><span class="etq">Paquetes</span><div class="stepper" style="margin-top:6px">
          <button type="button" data-menos>${icon('minus', { size: 18, trazo: 2.4 })}</button>
          <input type="number" inputmode="numeric" min="1" value="1" data-n>
          <button type="button" data-mas>${icon('plus', { size: 18, trazo: 2.4 })}</button></div></div>
        <div class="campo" style="margin:0"><label>De cuánto c/u</label>
          <div class="entrada-grupo"><input type="number" inputmode="decimal" step="any" min="0" data-cont value="${ultimo ? num(desdeBase(ultimo.cantidad, uDef)) : 1}"><select class="entrada" data-u>${opcionesUnidad(ins.familia, uDef)}</select></div></div>
      </div>
      <div class="campo mt"><label>Precio de cada paquete</label>
        <div class="prefijo"><span>$</span><input type="number" inputmode="decimal" step="any" min="0" data-precio placeholder="${ins.costo ? num(ins.costo * (ultimo?.cantidad || aBase(1, uDef)), 2) : '0.00'}"></div>
        <span class="ayuda">Déjalo vacío si el precio no cambió.</span></div>
      <div class="aviso verde" data-res></div>`,
    pie: `<button class="btn btn-primario" data-ok>${icon('carrito', { size: 18 })}Agregar al stock</button>`,
    onMount: (el, cerrar) => {
      const q = (s) => el.querySelector(s);
      const calc = () => {
        const n = parseFloat(q('[data-n]').value) || 0;
        const cant = n * aBase(parseFloat(q('[data-cont]').value) || 0, q('[data-u]').value);
        const precio = (parseFloat(q('[data-precio]').value) || 0) * n;
        const nuevoCosto = precio > 0 && cant > 0 ? precio / cant : ins.costo;
        const cambio = ins.costo > 0 && precio > 0 ? ((nuevoCosto - ins.costo) / ins.costo) * 100 : 0;
        q('[data-res]').innerHTML = `${icon('check')}<div><b>Nuevo stock: ${formatear((ins.stock || 0) + cant, ins.familia)}</b>
          ${precio > 0 ? `Costo: ${formatearCosto(nuevoCosto, ins.familia)} ${Math.abs(cambio) >= 1 ? `<span class="etiqueta ${cambio > 0 ? 'rojo' : 'verde'}">${cambio > 0 ? '+' : ''}${Math.round(cambio)}%</span>` : ''}` : `Costo sin cambio: ${formatearCosto(ins.costo, ins.familia)}`}</div>`;
        return { cant, precio };
      };
      el.addEventListener('input', calc);
      q('[data-mas]').onclick = () => { q('[data-n]').value = (parseFloat(q('[data-n]').value) || 0) + 1; vibrar(4); calc(); };
      q('[data-menos]').onclick = () => { q('[data-n]').value = Math.max(1, (parseFloat(q('[data-n]').value) || 1) - 1); vibrar(4); calc(); };
      calc();
      q('[data-ok]').onclick = () => {
        const { cant, precio } = calc();
        if (!(cant > 0)) { toast('Indica cuánto compraste', { tipo: 'error' }); return; }
        const costoAntes = ins.costo;
        const nuevo = acc.registrarCompra(ins.id, { cantidad: cant, precio });
        cerrar();
        if (costoAntes > 0 && nuevo?.costo > costoAntes * 1.05 && alertasPendientes().some(a => a.insumo.id === ins.id)) {
          toast(`${ins.nombre} subió ${Math.round((nuevo.costo / costoAntes - 1) * 100)}%`, { tipo: 'info', duracion: 7000, accion: { label: 'Ver productos', fn: () => abrirAlertaPrecio(ins.id) } });
        } else toast(`+${formatear(cant, ins.familia)} de ${ins.nombre}`);
      };
    },
  });
}

// ---------- Conteo físico ----------
function abrirAjuste(ins) {
  const u = unidadLegible(ins.stock, ins.familia);
  abrirSheet({
    titulo: 'Contar stock',
    subtitulo: `¿Cuánto ${esc(ins.nombre)} tienes realmente?`,
    contenido: `<div class="entrada-grupo"><input class="entrada" type="number" inputmode="decimal" step="any" min="0" data-v value="${num(desdeBase(ins.stock, u))}"><select class="entrada" data-u>${opcionesUnidad(ins.familia, u)}</select></div>
      <p class="muted mt" style="font-size:.85rem">Úsalo cuando hagas inventario o si algo se echó a perder.</p>`,
    pie: `<button class="btn btn-primario" data-ok>Guardar conteo</button>`,
    onMount: (el, cerrar) => {
      el.querySelector('[data-v]').select();
      el.querySelector('[data-ok]').onclick = () => {
        acc.ajustarStock(ins.id, aBase(parseFloat(el.querySelector('[data-v]').value) || 0, el.querySelector('[data-u]').value));
        toast('Stock actualizado');
        cerrar();
      };
    },
  });
}

// ---------- Detalle ----------
export function abrirDetalleInsumo(id) {
  let off = null;
  const sheet = abrirSheet({ alto: 'full', titulo: '<span data-t></span>', contenido: '<div data-c></div>', onClose: () => off?.() });
  const pintar = () => {
    const ins = store.byId('insumos', id);
    if (!ins) { sheet.cerrar(); return; }
    const sim = simularStock(store.state);
    const info = sim.porInsumo.get(ins.id);
    const semanal = consumoSemanal(store.state).get(ins.id) || 0;
    const usadas = acc.recetasQueUsan(ins.id);
    const n = nivel(ins, info);
    sheet.el.querySelector('[data-t]').textContent = ins.nombre;
    sheet.cuerpo.querySelector('[data-c]').innerHTML = `
      <div class="kpis" style="margin:0 -20px;padding:4px 20px 10px">
        <div class="kpi destacado"><div class="kpi-lbl">En stock</div><div class="kpi-val">${formatear(ins.stock, ins.familia)}</div>
          <div class="kpi-sub">${ins.minimo ? `mínimo ${formatear(ins.minimo, ins.familia)}` : 'sin mínimo'}</div></div>
        <div class="kpi"><div class="kpi-lbl">Apartado</div><div class="kpi-val">${formatear(info?.comprometido || 0, ins.familia)}</div><div class="kpi-sub">para pedidos</div></div>
        <div class="kpi"><div class="kpi-lbl">Costo</div><div class="kpi-val" style="font-size:1.5rem">${ins.costo ? formatearCosto(ins.costo, ins.familia) : '—'}</div>
          <div class="kpi-sub">valor: ${dinero((ins.stock || 0) * (ins.costo || 0))}</div></div>
        <div class="kpi"><div class="kpi-lbl">Consumo</div><div class="kpi-val" style="font-size:1.5rem">${semanal ? formatear(semanal, ins.familia) : '—'}</div>
          <div class="kpi-sub">${semanal ? `por semana · alcanza ${Math.floor((ins.stock || 0) / semanal * 7)} días` : 'por semana'}</div></div>
      </div>
      ${barra(n.p, n.color)}
      <div class="rejilla mt" style="grid-template-columns:1fr 1fr">
        <button class="btn btn-primario" data-compra>${icon('carrito', { size: 18 })}Compré</button>
        <button class="btn btn-borde" data-ajuste>${icon('lista', { size: 18 })}Contar</button>
      </div>
      <button class="btn btn-suave btn-bloque mt" data-editar>${icon('editar', { size: 18 })}Editar datos</button>
      ${usadas.length ? `<div class="seccion"><h2>Se usa en</h2></div><div class="flex" style="flex-wrap:wrap;gap:6px">${usadas.map(r => `<a class="chip" href="#/recetas/${esc(r.id)}">${esc(r.nombre)}</a>`).join('')}</div>` : ''}
      ${(ins.historial || []).length ? `<div class="seccion"><h2>Historial de precios</h2></div>
        <div class="tarjeta" style="box-shadow:none;background:var(--tarjeta-2);padding:4px 14px">
          ${[...ins.historial].reverse().slice(0, 10).map(h => `<div class="renglon"><div class="renglon-txt"><b>${formatearCosto(h.costo, ins.familia)}</b><small>${esc(fechaAmigable(h.fecha))}${h.nota ? ` · ${esc(h.nota)}` : ''}</small></div>
            ${h.cantidad ? `<div class="renglon-val">+${formatear(h.cantidad, ins.familia)}<small>${dinero(h.precio)}</small></div>` : ''}</div>`).join('')}
        </div>` : ''}`;
    const c = sheet.cuerpo;
    c.querySelector('[data-compra]').onclick = () => abrirCompra(ins);
    c.querySelector('[data-ajuste]').onclick = () => abrirAjuste(ins);
    c.querySelector('[data-editar]').onclick = () => abrirEditorInsumo(ins.id);
    c.querySelectorAll('a.chip').forEach(a => a.addEventListener('click', () => sheet.cerrar()));
  };
  pintar();
  off = store.on(() => pintar());
}

// ---------- Lista del súper ----------
export function abrirListaSuper() {
  let dias = store.ajustes.diasSuper || 4;
  let checks = {};
  try { checks = JSON.parse(localStorage.getItem(LS_CHECKS)) || {}; } catch { checks = {}; }
  const guardarChecks = () => localStorage.setItem(LS_CHECKS, JSON.stringify(checks));
  let lista = [];
  let off = null;
  const sheet = abrirSheet({
    onClose: () => off?.(),
    alto: 'full',
    titulo: 'Lista del súper',
    subtitulo: 'Lo que falta para tus pedidos y lo que está bajo mínimo',
    contenido: '<div data-c></div>',
    pie: `<button class="btn btn-borde" data-compartir>${icon('compartir', { size: 18 })}Compartir</button><button class="btn btn-primario" data-agregar>${icon('check', { size: 18 })}Ya compré</button>`,
  });
  const pintar = () => {
    lista = listaSuper(store.state, dias);
    const total = lista.reduce((a, x) => a + x.costoEstimado, 0);
    sheet.cuerpo.querySelector('[data-c]').innerHTML = `
      <div class="chips" style="margin:0 -20px 10px;padding:2px 20px 6px">
        ${[2, 4, 7, 14].map(d => `<button class="chip ${d === dias ? 'activo' : ''}" data-dias="${d}">Próximos ${d} días</button>`).join('')}
      </div>
      ${lista.length ? `
        <p class="muted" style="font-size:.85rem;margin-bottom:6px">Gasto estimado: <b style="color:var(--tinta)">${dinero(total)}</b> · Marca lo que ya tengas en el carrito.</p>
        ${lista.map(x => {
          const u = unidadLegible(x.comprar, x.insumo.familia);
          return `<label class="check-super ${checks[x.insumo.id] ? 'hecho' : ''}">
            <input type="checkbox" data-check="${esc(x.insumo.id)}" ${checks[x.insumo.id] ? 'checked' : ''}>
            <div class="renglon-txt"><b>${esc(x.insumo.nombre)}</b><small>${x.motivo === 'pedidos' ? `Faltan ${formatear(x.falta, x.insumo.familia)} para pedidos` : 'Bajo tu mínimo'}${x.costoEstimado ? ` · ~${dinero(x.costoEstimado)}` : ''}</small></div>
            <input class="cant" type="number" inputmode="decimal" step="any" data-cant="${esc(x.insumo.id)}" data-u="${u}" value="${num(desdeBase(x.comprar, u), 2)}">
            <span class="tenue" style="font-weight:800;width:28px">${etiqueta(u)}</span>
          </label>`;
        }).join('')}`
        : vacio({ icono: 'check', titulo: '¡No te falta nada!', texto: `Tienes stock suficiente para los pedidos de los próximos ${dias} días.` })}`;
    const c = sheet.cuerpo;
    c.querySelectorAll('[data-dias]').forEach(b => b.onclick = () => { dias = Number(b.dataset.dias); store.setAjustes({ diasSuper: dias }); });
    c.querySelectorAll('[data-check]').forEach(b => b.onchange = () => {
      checks[b.dataset.check] = b.checked; guardarChecks(); vibrar(6);
      b.closest('.check-super').classList.toggle('hecho', b.checked);
    });
  };
  pintar();
  off = store.on((m) => { if (m.col !== 'insumos') pintar(); });

  sheet.el.querySelector('[data-compartir]').onclick = () => {
    if (!lista.length) return;
    const texto = `🛒 Lista del súper\n\n${lista.map(x => {
      const inp = sheet.cuerpo.querySelector(`[data-cant="${x.insumo.id}"]`);
      return `${checks[x.insumo.id] ? '✅' : '⬜'} ${x.insumo.nombre}: ${inp?.value} ${etiqueta(inp?.dataset.u)}`;
    }).join('\n')}`;
    compartirTexto('Lista del súper', texto);
  };
  sheet.el.querySelector('[data-agregar]').onclick = async () => {
    const marcados = lista.filter(x => checks[x.insumo.id]);
    if (!marcados.length) { toast('Marca primero lo que compraste', { tipo: 'info' }); return; }
    const ok = await confirmar({ titulo: 'Agregar al stock', mensaje: `Se sumarán ${marcados.length} insumo(s) con las cantidades indicadas. Si cambió algún precio, regístralo desde el insumo.`, ok: 'Agregar' });
    if (!ok) return;
    for (const x of marcados) {
      const inp = sheet.cuerpo.querySelector(`[data-cant="${x.insumo.id}"]`);
      acc.registrarCompra(x.insumo.id, { cantidad: aBase(parseFloat(inp.value) || 0, inp.dataset.u) });
      delete checks[x.insumo.id];
    }
    guardarChecks();
    toast(`${marcados.length} insumo(s) agregados al stock 🛍️`);
    pintar();
  };
}

// ---------- Vista ----------
export default {
  nav: 'stock',
  live: true,
  render(el, params) {
    if (params[0] === 'super') { reemplazarRuta('#/stock'); setTimeout(abrirListaSuper, 60); }
    else if (params[0] && store.byId('insumos', params[0])) { reemplazarRuta('#/stock'); setTimeout(() => abrirDetalleInsumo(params[0]), 60); }

    const s = store.state;
    const sim = simularStock(s);
    const filas = s.insumos.map(ins => ({ ins, info: sim.porInsumo.get(ins.id), n: nivel(ins, sim.porInsumo.get(ins.id)) }));
    const faltan = new Set(listaSuper(s, s.ajustes.diasSuper || 4).map(x => x.insumo.id));
    const q = normalizarTexto(ui.busqueda);
    const visibles = filas.filter(({ ins }) => {
      if (q && !normalizarTexto(ins.nombre).includes(q)) return false;
      if (ui.filtro === 'faltan') return faltan.has(ins.id);
      if (ui.filtro === 'ingrediente' || ui.filtro === 'empaque') return (ins.categoria || 'ingrediente') === ui.filtro;
      return true;
    }).sort((a, b) => (faltan.has(b.ins.id) - faltan.has(a.ins.id)) || a.ins.nombre.localeCompare(b.ins.nombre));
    const valor = s.insumos.reduce((a, i) => a + (i.stock || 0) * (i.costo || 0), 0);

    el.innerHTML = `
      ${cabecera({ eyebrow: `Valor en almacén: ${dinero(valor)}`, titulo: 'Stock', acciones: `<button class="btn-icono" data-super aria-label="Lista del súper">${icon('carrito')}${faltan.size ? '<span class="punto"></span>' : ''}</button>` })}
      ${faltan.size ? `<button class="aviso rojo mb" style="width:100%;text-align:left" data-super>${icon('carrito')}<div><b>${faltan.size} insumo${faltan.size > 1 ? 's' : ''} por comprar</b>Toca para ver tu lista del súper.</div>${icon('derecha', { size: 18 })}</button>` : ''}
      <div class="buscador">${icon('buscar', { size: 18 })}<input class="entrada" type="search" placeholder="Buscar insumo" value="${esc(ui.busqueda)}" data-buscar></div>
      <div class="chips mb">
        ${[['todos', 'Todos', s.insumos.length], ['faltan', 'Por comprar', faltan.size], ['ingrediente', 'Ingredientes'], ['empaque', 'Empaques']]
          .map(([v, t, n]) => `<button class="chip ${ui.filtro === v ? 'activo' : ''}" data-filtro="${v}">${t}${n != null ? `<i>${n}</i>` : ''}</button>`).join('')}
      </div>
      <div class="lista escalonar">
        ${visibles.length ? visibles.map(({ ins, info, n }, i) => `
          <article class="tarjeta tocable insumo-tarjeta" data-insumo="${esc(ins.id)}" style="--i:${Math.min(i, 14)}">
            <div class="insumo-ic ${ins.categoria === 'empaque' ? 'empaque' : ''}">${icon(ins.categoria === 'empaque' ? 'stock' : 'pastel', { size: 22 })}</div>
            <div class="insumo-cuerpo">
              <div class="insumo-nombre"><span>${esc(ins.nombre)}</span>${faltan.has(ins.id) ? '<span class="etiqueta rojo">Comprar</span>' : n.bajo ? '<span class="etiqueta miel">Bajo</span>' : ''}</div>
              <div class="insumo-meta">${ins.costo ? formatearCosto(ins.costo, ins.familia) : '<span style="color:var(--miel)">Sin precio</span>'}${info?.comprometido ? ` · ${formatear(info.comprometido, ins.familia)} apartado` : ''}</div>
              ${barra(n.p, n.color)}
            </div>
            <div class="insumo-stock"><b>${formatear(ins.stock, ins.familia).split(' ')[0]}</b><small>${formatear(ins.stock, ins.familia).split(' ').slice(1).join(' ')}</small></div>
          </article>`).join('')
          : vacio({ icono: 'stock', titulo: ui.busqueda || ui.filtro !== 'todos' ? 'Nada por aquí' : 'Tu almacén está vacío', texto: 'Agrega tus ingredientes y empaques con el botón +.' })}
      </div>
      <button class="fab" data-nuevo aria-label="Nuevo insumo">${icon('plus', { size: 28, trazo: 2.4 })}</button>`;

    el.querySelectorAll('[data-super]').forEach(b => b.onclick = abrirListaSuper);
    el.querySelector('[data-nuevo]').onclick = () => abrirEditorInsumo();
    el.querySelectorAll('[data-insumo]').forEach(c => c.onclick = () => abrirDetalleInsumo(c.dataset.insumo));
    el.querySelectorAll('[data-filtro]').forEach(b => b.onclick = () => { ui.filtro = b.dataset.filtro; vibrar(4); this.render(el, []); });
    const buscar = el.querySelector('[data-buscar]');
    buscar.addEventListener('input', () => {
      ui.busqueda = buscar.value;
      const pos = buscar.selectionStart;
      this.render(el, []);
      const b = el.querySelector('[data-buscar]'); b.focus(); b.setSelectionRange(pos, pos);
    });
  },
};

