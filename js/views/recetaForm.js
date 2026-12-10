import { store } from '../core/store.js';
import { dinero, esc, nuevoId, normalizarTexto } from '../core/format.js';
import { costoReceta, costoExtras, mapa, margenDe, precioSugerido } from '../core/calc.js';
import { alergenosDe } from '../core/analitica.js';
import { aBase, desdeBase, etiqueta, unidadesDe } from '../core/units.js';
import * as acc from '../core/actions.js';
import { icon } from '../ui/icons.js';
import { comprimirImagen, toast, vibrar } from '../ui/ui.js';
import { cabeceraVolver, activarVolver, ir } from './comun.js';
import { abrirEditorInsumo } from './stock.js';

const num = (v, d = 3) => Math.round((Number(v) || 0) * 10 ** d) / 10 ** d;

export default {
  nav: 'recetas',
  live: false,
  sinNav: true,
  render(el, params) {
    const previo = params[0] && params[0] !== 'nueva' ? store.byId('recetas', params[0]) : null;
    const r = previo ? JSON.parse(JSON.stringify(previo)) : {
      nombre: '', rinde: 1, ingredientes: [], foto: null, notas: '',
      presentaciones: [{ id: nuevoId('p'), nombre: 'Completo', porciones: 1, precio: 0, extras: [] }],
    };
    // En pantalla trabajamos con la cantidad en la unidad que eligió el usuario
    r.ingredientes = r.ingredientes.map(i => ({ ...i, valor: num(desdeBase(i.cantidad, i.unidad || 'g')) }));
    if (!r.ingredientes.length) r.ingredientes.push({ insumoId: '', cantidad: 0, unidad: 'g', valor: '' });
    r.pasos = (r.pasos || []).map(p => ({ ...p }));
    const ALERGENOS_OPC = ['Gluten', 'Leche', 'Huevo', 'Frutos secos', 'Cacahuate', 'Soya'];

    el.innerHTML = `
      ${cabeceraVolver(previo ? 'Editar receta' : 'Nueva receta')}
      ${(previo?.revisar || []).length ? `<div class="aviso mb">${icon('revisar')}<div><b>Por revisar</b>${previo.revisar.map(esc).join('<br>')}<br><small class="muted">Al guardar se marcan como revisados.</small></div></div>` : ''}
      <div class="foto-editor" data-foto>
        ${r.foto ? `<img src="${r.foto}" alt="">` : ''}
        <label>${icon('camara', { size: 18 })}<span>${r.foto ? 'Cambiar foto' : 'Agregar foto'}</span><input type="file" accept="image/*" hidden data-archivo></label>
      </div>
      <div class="tarjeta">
        <div class="campo"><label>Nombre del producto</label><input data-nombre value="${esc(r.nombre)}" placeholder="Ej. Pastel de tres leches"></div>
        <div class="fila" style="align-items:flex-end">
          <div class="campo" style="margin:0"><label>¿Cuántas piezas o porciones rinde?</label>
            <div class="stepper"><button type="button" data-rinde="-1">${icon('minus', { size: 18, trazo: 2.4 })}</button>
            <input type="number" inputmode="numeric" min="1" value="${r.rinde}" data-rinde-v>
            <button type="button" data-rinde="1">${icon('plus', { size: 18, trazo: 2.4 })}</button></div></div>
        </div>
        <p class="ayuda tenue mt" style="font-size:.78rem">Ej. 18 cupcakes, 12 rebanadas, 1 pastel. Las cantidades de abajo son para la receta completa.</p>
      </div>

      <div class="seccion"><h2>Ingredientes</h2><span data-costo-total class="etiqueta"></span></div>
      <div data-ings></div>
      <div class="fila"><button type="button" class="btn btn-suave" data-mas-ing>${icon('plus', { size: 18 })}Ingrediente</button>
        <button type="button" class="btn btn-borde" data-nuevo-insumo>${icon('stock', { size: 18 })}Crear insumo</button></div>

      <div class="seccion"><h2>¿Cómo la vendes?</h2></div>
      <p class="muted" style="font-size:.85rem;margin:-4px 0 12px">Cada presentación usa cierta cantidad de piezas de la receta. Ej: “Caja de 6” usa 6 de 18 cupcakes.</p>
      <div data-pres></div>
      <button type="button" class="btn btn-suave btn-bloque" data-mas-pres>${icon('plus', { size: 18 })}Presentación</button>

      <div class="seccion"><h2>Preparación</h2></div>
      <div class="tarjeta">
        <div class="fila">
          <div class="campo"><label>Tu tiempo de trabajo (min)</label><input type="number" inputmode="numeric" min="0" data-mtrab value="${esc(r.minutosTrabajo || '')}" placeholder="Ej. 90"></div>
          <div class="campo"><label>Tiempo de horno (min)</label><input type="number" inputmode="numeric" min="0" data-mhorno value="${esc(r.minutosHorno || '')}" placeholder="Ej. 35"></div>
        </div>
        <div class="campo" style="margin:0"><label>Temperatura del horno (°C)</label><input type="number" inputmode="numeric" min="0" data-temp value="${esc(r.temperatura || '')}" placeholder="Ej. 180"></div>
        <p class="tenue" style="font-size:.78rem;margin-top:8px">Cuenta solo el tiempo que tú trabajas, para toda la receta. Con esto Análisis calcula cuánto ganas por hora.</p>
      </div>
      <div class="seccion"><h2>Pasos</h2></div>
      <div data-pasos></div>
      <button type="button" class="btn btn-suave btn-bloque" data-mas-paso>${icon('plus', { size: 18 })}Paso</button>

      <div class="seccion"><h2>Etiqueta y catálogo</h2></div>
      <div class="tarjeta">
        <div class="fila">
          <div class="campo"><label>Dura (días)</label><input type="number" inputmode="numeric" min="0" data-vida value="${esc(r.vidaUtil || '')}" placeholder="Ej. 3"></div>
          <div class="campo"><label>Conservar</label><select data-conserva>
            ${[['refrigerar', 'En refrigeración'], ['ambiente', 'A temperatura ambiente'], ['congelar', 'En congelación']].map(([v, t]) => `<option value="${v}" ${(r.conservacion || 'refrigerar') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        </div>
        <label class="muted" style="font-size:.8rem;font-weight:800">Contiene</label>
        <div class="chips" style="margin:6px 0 4px" data-alergenos></div>
        <p class="tenue" style="font-size:.76rem;margin-bottom:12px">Los marcados en automático salen de los ingredientes. Toca otros si los lleva.</p>
        <div class="campo"><label>Descripción para clientes</label><textarea data-desc placeholder="Ej. Bizcocho húmedo de vainilla con betún de queso crema">${esc(r.descripcion || '')}</textarea></div>
        <div class="flex entre"><span><b>Mostrar en el catálogo</b><br><small class="muted">Tus clientes lo verán con foto y precio</small></span>
          <label class="interruptor"><input type="checkbox" data-catalogo ${r.enCatalogo !== false ? 'checked' : ''}><span></span></label></div>
      </div>

      <div class="campo mt2"><label>Notas de la receta</label><textarea data-notas placeholder="Tips, variantes, proveedores…">${esc(r.notas || '')}</textarea></div>

      <div class="total-barra">
        <div class="t"><small>Costo de la receta</small><b data-total>$0</b></div>
        <button class="btn btn-primario" data-guardar>${icon('check', { size: 18, trazo: 2.4 })}Guardar</button>
      </div>`;
    activarVolver(el);
    const $ = (s) => el.querySelector(s);
    const cIngs = $('[data-ings]');
    const cPres = $('[data-pres]');

    const insumos = () => [...store.get('insumos')].sort((a, b) => a.nombre.localeCompare(b.nombre));
    const opcionesInsumo = (sel, soloEmpaque = false) => {
      const lista = insumos().filter(i => !soloEmpaque || i.categoria === 'empaque' || i.familia === 'pieza');
      const grupo = (cat, t) => {
        const xs = lista.filter(i => (i.categoria || 'ingrediente') === cat);
        return xs.length ? `<optgroup label="${t}">${xs.map(i => `<option value="${esc(i.id)}" ${i.id === sel ? 'selected' : ''}>${esc(i.nombre)}</option>`).join('')}</optgroup>` : '';
      };
      return `<option value="">Elige…</option>${grupo('ingrediente', 'Ingredientes')}${grupo('empaque', 'Empaques')}`;
    };

    const recetaActual = () => ({
      ...r,
      rinde: Math.max(1, parseInt($('[data-rinde-v]').value, 10) || 1),
      ingredientes: r.ingredientes.filter(i => i.insumoId).map(i => ({ insumoId: i.insumoId, unidad: i.unidad, cantidad: aBase(i.valor, i.unidad) })),
    });

    const pintarIngs = () => {
      cIngs.innerHTML = r.ingredientes.map((ing, i) => {
        const ins = store.byId('insumos', ing.insumoId);
        const unidades = ins ? unidadesDe(ins.familia) : ['g'];
        if (ins && !unidades.includes(ing.unidad)) ing.unidad = unidades[0];
        return `<div class="renglon-editable" data-i="${i}">
          <div class="cab-r"><select class="entrada" data-insumo style="flex:1">${opcionesInsumo(ing.insumoId)}</select>
            <button type="button" class="btn-quitar" data-quitar aria-label="Quitar">${icon('x', { size: 16 })}</button></div>
          <div class="fila" style="align-items:center">
            <div class="entrada-grupo" style="flex:1.4"><input class="entrada" type="number" inputmode="decimal" step="any" min="0" placeholder="Cantidad" value="${esc(ing.valor)}" data-valor>
              <select class="entrada" data-unidad>${unidades.map(u => `<option value="${u}" ${u === ing.unidad ? 'selected' : ''}>${etiqueta(u)}</option>`).join('')}</select></div>
            <span class="num muted" style="flex:0 0 auto;font-weight:800;min-width:64px;text-align:right" data-costo-ing></span>
          </div>
        </div>`;
      }).join('');
      recalcular();
    };

    const pintarPres = () => {
      cPres.innerHTML = r.presentaciones.map((p, i) => `
        <div class="renglon-editable" data-p="${i}">
          <div class="cab-r"><input class="entrada" data-pnombre value="${esc(p.nombre)}" placeholder="Ej. Pieza, Caja de 6, Pastel completo" style="flex:1">
            ${r.presentaciones.length > 1 ? `<button type="button" class="btn-quitar" data-pquitar aria-label="Quitar">${icon('x', { size: 16 })}</button>` : ''}</div>
          <div class="fila">
            <div class="campo" style="margin:0"><label>Piezas que usa</label><input class="entrada" type="number" inputmode="decimal" step="any" min="0" value="${esc(p.porciones)}" data-pporc></div>
            <div class="campo" style="margin:0"><label>Precio de venta</label><div class="prefijo"><span>$</span><input type="number" inputmode="decimal" step="any" min="0" value="${esc(p.precio || '')}" data-pprecio></div></div>
          </div>
          <div data-pextras class="mt">
            ${(p.extras || []).map((e, j) => `<div class="fila mt" data-e="${j}" style="align-items:center">
              <select class="entrada" data-eins style="flex:2">${opcionesInsumo(e.insumoId, true)}</select>
              <input class="entrada" type="number" inputmode="decimal" step="any" min="0" value="${esc(e.cantidad)}" data-ecant style="flex:.7" placeholder="pz">
              <button type="button" class="btn-quitar" data-equitar style="flex:0 0 34px">${icon('x', { size: 14 })}</button></div>`).join('')}
          </div>
          <button type="button" class="btn btn-texto" data-mas-extra>${icon('plus', { size: 15 })}Empaque extra para esta presentación</button>
          <div data-pinfo style="font-size:.82rem"></div>
        </div>`).join('');
      recalcular();
    };

    const recalcular = () => {
      const insumosMap = mapa(store.get('insumos'));
      const rec = recetaActual();
      const costo = costoReceta(rec, insumosMap);
      $('[data-total]').textContent = dinero(costo.total);
      $('[data-costo-total]').textContent = `${dinero(costo.total / rec.rinde)} por pieza`;
      cIngs.querySelectorAll('[data-i]').forEach(row => {
        const ing = r.ingredientes[Number(row.dataset.i)];
        const ins = insumosMap.get(ing.insumoId);
        const c = ins ? aBase(ing.valor, ing.unidad) * (ins.costo || 0) : 0;
        row.querySelector('[data-costo-ing]').innerHTML = ins && !(ins.costo > 0) ? '<span style="color:var(--miel)">sin precio</span>' : dinero(c);
      });
      const margen = store.ajustes.margen ?? 70;
      cPres.querySelectorAll('[data-p]').forEach(row => {
        const p = r.presentaciones[Number(row.dataset.p)];
        const c = (costo.total / rec.rinde) * (Number(p.porciones) || 0) + costoExtras(p.extras, insumosMap);
        const sug = precioSugerido(c, margen);
        const m = margenDe(Number(p.precio) || 0, c);
        row.querySelector('[data-pinfo]').innerHTML = `<div class="flex entre" style="flex-wrap:wrap;gap:6px">
          <span class="muted">Cuesta ${dinero(c)}${p.precio > 0 ? ` · <b class="${m < 0 ? 'perdida' : 'ganancia'}">${m < 0 ? 'pérdida' : `${Math.round(m)}% ganancia`}</b>` : ''}</span>
          <button type="button" class="chip" style="height:30px" data-sug="${sug}">${icon('brillo', { size: 13 })}Sugerido ${dinero(sug)}</button></div>`;
      });
    };

    cIngs.addEventListener('change', (e) => {
      const row = e.target.closest('[data-i]'); if (!row) return;
      const ing = r.ingredientes[Number(row.dataset.i)];
      if (e.target.matches('[data-insumo]')) {
        ing.insumoId = e.target.value;
        const ins = store.byId('insumos', ing.insumoId);
        if (ins) ing.unidad = ins.familia === 'peso' ? 'g' : ins.familia === 'volumen' ? 'ml' : 'pz';
        const dup = r.ingredientes.filter(x => x.insumoId === ing.insumoId).length > 1;
        if (dup) toast('Ese ingrediente ya está en la lista (está bien si es para otra parte, ej. el betún)', { tipo: 'info' });
        pintarIngs();
      }
      if (e.target.matches('[data-unidad]')) {
        // Convertimos el número para que la cantidad real no cambie
        const nueva = e.target.value;
        ing.valor = num(desdeBase(aBase(ing.valor, ing.unidad), nueva));
        ing.unidad = nueva;
        row.querySelector('[data-valor]').value = ing.valor;
        recalcular();
      }
    });
    cIngs.addEventListener('input', (e) => {
      const row = e.target.closest('[data-i]'); if (!row) return;
      if (e.target.matches('[data-valor]')) { r.ingredientes[Number(row.dataset.i)].valor = parseFloat(e.target.value) || 0; recalcular(); }
    });
    cIngs.addEventListener('click', (e) => {
      const row = e.target.closest('[data-i]');
      if (row && e.target.closest('[data-quitar]')) { r.ingredientes.splice(Number(row.dataset.i), 1); pintarIngs(); }
    });

    cPres.addEventListener('input', (e) => {
      const row = e.target.closest('[data-p]'); if (!row) return;
      const p = r.presentaciones[Number(row.dataset.p)];
      if (e.target.matches('[data-pnombre]')) p.nombre = e.target.value;
      if (e.target.matches('[data-pporc]')) p.porciones = parseFloat(e.target.value) || 0;
      if (e.target.matches('[data-pprecio]')) p.precio = parseFloat(e.target.value) || 0;
      const er = e.target.closest('[data-e]');
      if (er && e.target.matches('[data-ecant]')) p.extras[Number(er.dataset.e)].cantidad = parseFloat(e.target.value) || 0;
      recalcular();
    });
    cPres.addEventListener('change', (e) => {
      const row = e.target.closest('[data-p]'); const er = e.target.closest('[data-e]');
      if (row && er && e.target.matches('[data-eins]')) { r.presentaciones[Number(row.dataset.p)].extras[Number(er.dataset.e)].insumoId = e.target.value; recalcular(); }
    });
    cPres.addEventListener('click', (e) => {
      const row = e.target.closest('[data-p]'); if (!row) return;
      const p = r.presentaciones[Number(row.dataset.p)];
      if (e.target.closest('[data-pquitar]')) { r.presentaciones.splice(Number(row.dataset.p), 1); pintarPres(); }
      else if (e.target.closest('[data-mas-extra]')) { p.extras = [...(p.extras || []), { insumoId: '', cantidad: 1 }]; pintarPres(); }
      else if (e.target.closest('[data-equitar]')) { p.extras.splice(Number(e.target.closest('[data-e]').dataset.e), 1); pintarPres(); }
      else if (e.target.closest('[data-sug]')) { p.precio = Number(e.target.closest('[data-sug]').dataset.sug); row.querySelector('[data-pprecio]').value = p.precio; vibrar(5); recalcular(); }
    });

    $('[data-mas-ing]').onclick = () => { r.ingredientes.push({ insumoId: '', cantidad: 0, unidad: 'g', valor: '' }); pintarIngs(); cIngs.lastElementChild?.querySelector('select')?.focus(); };
    $('[data-mas-pres]').onclick = () => {
      const rinde = Math.max(1, parseInt($('[data-rinde-v]').value, 10) || 1);
      r.presentaciones.push({ id: nuevoId('p'), nombre: r.presentaciones.some(p => p.porciones === 1) ? `Completo (${rinde} pz)` : 'Pieza', porciones: r.presentaciones.some(p => p.porciones === 1) ? rinde : 1, precio: 0, extras: [] });
      pintarPres();
    };
    $('[data-nuevo-insumo]').onclick = () => abrirEditorInsumo(null, {
      alGuardar: (ins) => {
        const vacio = r.ingredientes.find(i => !i.insumoId);
        if (vacio) { vacio.insumoId = ins.id; vacio.unidad = ins.familia === 'peso' ? 'g' : ins.familia === 'volumen' ? 'ml' : 'pz'; } else r.ingredientes.push({ insumoId: ins.id, unidad: ins.familia === 'peso' ? 'g' : ins.familia === 'volumen' ? 'ml' : 'pz', valor: '' });
        pintarIngs(); pintarPres();
      },
    });
    el.querySelectorAll('[data-rinde]').forEach(b => b.onclick = () => {
      const inp = $('[data-rinde-v]');
      inp.value = Math.max(1, (parseInt(inp.value, 10) || 1) + Number(b.dataset.rinde));
      vibrar(4); recalcular();
    });
    $('[data-rinde-v]').addEventListener('input', recalcular);
    $('[data-archivo]').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        r.foto = await comprimirImagen(f);
        const cont = $('[data-foto]');
        cont.querySelector('img')?.remove();
        cont.insertAdjacentHTML('afterbegin', `<img src="${r.foto}" alt="">`);
        cont.querySelector('label span').textContent = 'Cambiar foto';
      } catch { toast('No se pudo leer la imagen', { tipo: 'error' }); }
    });

    $('[data-guardar]').onclick = () => {
      const nombre = $('[data-nombre]').value.trim();
      if (!nombre) { toast('Ponle nombre a la receta', { tipo: 'error' }); $('[data-nombre]').focus(); return; }
      const dup = store.get('recetas').find(x => x.id !== previo?.id && normalizarTexto(x.nombre) === normalizarTexto(nombre));
      if (dup) { toast(`Ya existe una receta “${dup.nombre}”`, { tipo: 'error' }); return; }
      const rec = recetaActual();
      if (!rec.ingredientes.some(i => i.cantidad > 0)) { toast('Agrega al menos un ingrediente con cantidad', { tipo: 'error' }); return; }
      const presentaciones = r.presentaciones.filter(p => p.nombre.trim() && p.porciones > 0)
        .map(p => ({ ...p, nombre: p.nombre.trim(), extras: (p.extras || []).filter(e => e.insumoId && e.cantidad > 0) }));
      if (!presentaciones.length) { toast('Agrega al menos una forma de venderla', { tipo: 'error' }); return; }
      const guardada = acc.guardarReceta({
        ...rec,
        nombre,
        notas: $('[data-notas]').value.trim(),
        presentaciones,
        ingredientes: rec.ingredientes.filter(i => i.cantidad > 0),
        ...this._extra(),
        revisar: [],
      });
      toast(previo ? 'Receta actualizada' : '¡Receta guardada! 📖');
      ir(`#/recetas/${encodeURIComponent(guardada.id)}`);
    };

    const cPasos = $('[data-pasos]');
    const pintarPasos = () => {
      cPasos.innerHTML = r.pasos.length ? r.pasos.map((p, i) => `
        <div class="renglon-editable paso-editable" data-paso="${i}">
          <div class="cab-r"><span class="paso-num">${i + 1}</span>
            <textarea class="entrada" data-ptexto rows="2" placeholder="Ej. Batir mantequilla con azúcar hasta que esponje" style="flex:1">${esc(p.texto)}</textarea>
            <button type="button" class="btn-quitar" data-pborrar aria-label="Quitar paso">${icon('x', { size: 16 })}</button></div>
          <div class="flex" style="gap:8px;margin-top:8px;padding-left:38px">${icon('reloj', { size: 16 })}
            <input class="entrada" type="number" inputmode="numeric" min="0" data-pmin value="${esc(p.minutos || '')}" placeholder="min" style="width:90px;height:38px">
            <small class="tenue">temporizador (opcional)</small>
            ${i > 0 ? `<button type="button" class="btn btn-texto btn-chico" data-psubir style="margin-left:auto">Subir</button>` : ''}</div>
        </div>`).join('') : '<p class="tenue" style="font-size:.85rem;margin-bottom:10px">Escribe los pasos para seguirlos en el modo cocina, con temporizador.</p>';
    };
    cPasos.addEventListener('input', (e) => {
      const row = e.target.closest('[data-paso]'); if (!row) return;
      const p = r.pasos[Number(row.dataset.paso)];
      if (e.target.matches('[data-ptexto]')) p.texto = e.target.value;
      if (e.target.matches('[data-pmin]')) p.minutos = parseFloat(e.target.value) || 0;
    });
    cPasos.addEventListener('click', (e) => {
      const row = e.target.closest('[data-paso]'); if (!row) return;
      const i = Number(row.dataset.paso);
      if (e.target.closest('[data-pborrar]')) { r.pasos.splice(i, 1); pintarPasos(); }
      if (e.target.closest('[data-psubir]')) { [r.pasos[i - 1], r.pasos[i]] = [r.pasos[i], r.pasos[i - 1]]; pintarPasos(); }
    });
    $('[data-mas-paso]').onclick = () => { r.pasos.push({ texto: '', minutos: 0 }); pintarPasos(); cPasos.lastElementChild?.querySelector('textarea')?.focus(); };

    let extras = new Set(r.alergenosExtra || []);
    const pintarAlergenos = () => {
      const auto = alergenosDe({ ...recetaActual(), alergenosExtra: [] }, mapa(store.get('insumos')));
      $('[data-alergenos]').innerHTML = ALERGENOS_OPC.map(a => {
        const esAuto = auto.includes(a);
        return `<button type="button" class="chip ${esAuto || extras.has(a) ? 'activo' : ''}" data-alerg="${a}" ${esAuto ? 'disabled title="Detectado en los ingredientes"' : ''}>${esAuto ? icon('check', { size: 13 }) : ''}${a}</button>`;
      }).join('');
    };
    $('[data-alergenos]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-alerg]'); if (!b || b.disabled) return;
      const a = b.dataset.alerg; extras.has(a) ? extras.delete(a) : extras.add(a); pintarAlergenos();
    });
    cIngs.addEventListener('change', () => setTimeout(pintarAlergenos));

    pintarIngs();
    pintarPres();
    pintarPasos();
    pintarAlergenos();
    this._extra = () => ({
      minutosTrabajo: Number($('[data-mtrab]').value) || 0,
      minutosHorno: Number($('[data-mhorno]').value) || 0,
      temperatura: Number($('[data-temp]').value) || 0,
      vidaUtil: Number($('[data-vida]').value) || 0,
      conservacion: $('[data-conserva]').value,
      descripcion: $('[data-desc]').value.trim(),
      enCatalogo: $('[data-catalogo]').checked,
      alergenosExtra: [...extras],
      pasos: r.pasos.filter(p => String(p.texto).trim()).map(p => ({ texto: String(p.texto).trim(), minutos: Number(p.minutos) || 0 })),
    });
  },
};
