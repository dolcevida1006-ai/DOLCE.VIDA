import { store } from '../core/store.js';
import { dinero, esc, hoyISO, sumarDias, nuevoId, normalizarTexto } from '../core/format.js';
import { costoALaMedida, costoPresentacion, mapa, margenDe, ESTADOS } from '../core/calc.js';
import * as acc from '../core/actions.js';
import { icon } from '../ui/icons.js';
import { activarSegmentado, confeti, segmentado, toast, vibrar, vacio } from '../ui/ui.js';
import { cabeceraVolver, activarVolver, ir } from './comun.js';
import { entregaDe, esEnvio, guardable, renglonEnvio } from '../core/entrega.js';
import { envioPorKm, kmEntre, sinUbicar } from '../core/pagina.js';
import { ajustesPagina, clientePorTelefono, guardaLugar, guardaPagina, preciosPublicados } from '../core/conexion.js';
import { abrirMapa } from './mapa.js';
import { abrirCotizacion, abrirWhatsApp, textoPedido } from './cotizacion.js';

function nuevoItem() {
  return { id: nuevoId('l'), recetaId: '', presentacionId: '', cantidad: 1, precio: 0, precioTocado: false };
}

/** Renglón sin presentación del recetario: viene de la página, es un cargo (envío) o es de antes */
const esLibre = (it) => !!(it.libre || (!it.recetaId && it.nombre));

export default {
  nav: 'pedidos',
  live: false,
  sinNav: true,
  render(el, params, query) {
    const recetas = [...store.get('recetas')].sort((a, b) => a.nombre.localeCompare(b.nombre));
    const insumosMap = mapa(store.get('insumos'));
    let previo = null;
    let modo = 'nuevo';
    if (params[0] === 'repetir') { previo = acc.duplicarPedido(params[1]); modo = 'repetir'; }
    else if (params[0] && params[0] !== 'nuevo') { previo = store.byId('pedidos', params[0]); modo = previo ? 'editar' : 'nuevo'; }

    const clienteQuery = query.get('cliente') ? store.byId('clientes', query.get('cliente')) : null;
    const f = previo ? JSON.parse(JSON.stringify(previo)) : {
      cliente: clienteQuery?.nombre || '', clienteId: clienteQuery?.id || null, items: [nuevoItem()],
      fecha: query.get('fecha') || hoyISO(), hora: '16:00', notas: '', estado: 'Pendiente', pagos: [],
    };
    // La entrega se edita aparte: se separa de las notas y de los productos
    const era = previo ? entregaDe(previo) : null, E = era ? { ...era } : { ...entregaDe({}), modo: 'recoger' };
    f.notas = era ? era.notas : f.notas; if (era?.folio) f.folio = era.folio;
    const cobro = (f.items || []).find(esEnvio), otros = (f.items || []).filter(it => it !== cobro);
    let envio = cobro ? Number(cobro.precio) || 0 : ''; f.items = otros;
    f.items = (f.items || []).map(it => ({ ...it, precioTocado: true }));
    if (!f.items.length) f.items.push(nuevoItem());
    let telefono = store.byId('clientes', f.clienteId)?.telefono || '';
    let anticipo = '';

    if (!recetas.length && !f.items.some(esLibre)) {
      el.innerHTML = `${cabeceraVolver('Nuevo pedido')}<div class="tarjeta">${vacio({ icono: 'recetas', titulo: 'Primero crea una receta', texto: 'Los pedidos se arman con los productos de tu recetario.', accion: '<a class="btn btn-primario" href="#/receta/nueva">Crear receta</a>' })}</div>`;
      activarVolver(el);
      return;
    }

    const titulo = modo === 'editar' ? 'Editar pedido' : modo === 'repetir' ? 'Repetir pedido' : 'Nuevo pedido';
    el.innerHTML = `
      ${cabeceraVolver(titulo)}
      <form data-form novalidate>
        <div class="tarjeta">
          <div class="campo">
            <label for="f-cliente">Cliente</label>
            <input id="f-cliente" list="lista-clientes" autocomplete="off" placeholder="Nombre del cliente" value="${esc(f.cliente)}" required>
            <datalist id="lista-clientes">${store.get('clientes').map(c => `<option value="${esc(c.nombre)}">`).join('')}</datalist>
          </div>
          <div class="campo" style="margin-bottom:0">
            <label for="f-tel">WhatsApp / teléfono <span class="tenue">(opcional)</span></label>
            <input id="f-tel" type="tel" inputmode="tel" placeholder="10 dígitos" value="${esc(telefono)}">
          </div>
        </div>

        <div class="seccion"><h2>Productos</h2></div>
        <div data-items></div>
        <button type="button" class="btn btn-suave btn-bloque" data-agregar>${icon('plus', { size: 18 })}Agregar producto</button>
        <button type="button" class="btn btn-texto btn-bloque" data-cargo>Agregar otro cargo</button>

        <div class="seccion"><h2>Entrega</h2></div>
        <div class="tarjeta">
          <div class="chips" style="margin:0 0 12px;padding:0">
            ${[['Hoy', 0], ['Mañana', 1], ['Pasado mañana', 2], ['En una semana', 7]].map(([t, n]) => `<button type="button" class="chip" data-dias="${n}">${t}</button>`).join('')}
          </div>
          <div class="fila">
            <div class="campo"><label for="f-fecha">Fecha</label><input id="f-fecha" type="date" value="${esc(f.fecha)}" required></div>
            <div class="campo"><label for="f-hora">Hora</label><input id="f-hora" type="time" value="${esc(f.hora)}"></div>
          </div>
          <div class="pag-fichas" data-horarios style="margin:0"></div>
        </div>
        <div class="tarjeta mt" data-lugar></div>

        <div class="seccion"><h2>Detalles</h2></div>
        <div class="tarjeta">
          <div class="fila">
            <div class="campo"><label for="f-estado">Estado</label>
              <select id="f-estado">${ESTADOS.map(e => `<option ${e === f.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></div>
            ${modo !== 'editar' ? `<div class="campo"><label for="f-anticipo">Anticipo</label>
              <div class="prefijo"><span>$</span><input id="f-anticipo" type="number" inputmode="decimal" min="0" step="any" placeholder="0"></div></div>` : '<div></div>'}
          </div>
          <div class="campo" style="margin:0"><label for="f-notas">Notas</label>
            <textarea id="f-notas" placeholder="Dedicatoria, decoración, alergias…">${esc(f.notas)}</textarea></div>
        </div>

        <div class="rejilla mt2 dos-botones">
          <button type="button" class="btn btn-borde" data-cotizar>${icon("pdf", { size: 18 })}Crear cotización</button>
          <button type="button" class="btn btn-borde" data-wa>${icon('whatsapp', { size: 18 })}Enviar por WA</button>
        </div>
        <div data-resumen class="mt"></div>
      </form>
      <div class="total-barra">
        <div class="t"><small>Total</small><b data-total>$0</b></div>
        <button class="btn btn-primario" data-guardar>${icon('check', { size: 18, trazo: 2.4 })}Guardar</button>
      </div>`;

    activarVolver(el);
    const $ = (s) => el.querySelector(s);
    const contItems = $('[data-items]');

    const recetaDe = (it) => recetas.find(r => r.id === it.recetaId);
    const presDe = (it) => recetaDe(it)?.presentaciones?.find(p => p.id === it.presentacionId);

    const pintarItems = () => {
      contItems.innerHTML = f.items.map((it, i) => {
        if (esLibre(it)) return `<div class="renglon-editable" data-i="${i}">
          <div class="cab-r"><input class="entrada" data-nombre maxlength="80" placeholder="Ej. Renta de base" aria-label="Concepto" value="${esc(it.nombre)}" style="flex:1">
            ${f.items.length > 1 ? `<button type="button" class="btn-quitar" data-quitar aria-label="Quitar">${icon('x', { size: 16 })}</button>` : ''}</div>
          ${it.presentacion ? `<p class="muted" style="font-size:.86rem;margin:0 2px 10px">${esc(it.presentacion)}</p>` : ''}
          <div class="fila" style="align-items:flex-end">
            ${it.cargo ? '' : `<div class="campo" style="margin:0"><label>Cantidad</label><input type="number" inputmode="decimal" min="0" step="any" value="${esc(it.cantidad)}" data-cant></div>`}
            <div class="campo" style="margin:0"><label>Precio</label><div class="prefijo"><span>$</span><input type="number" inputmode="decimal" min="0" step="any" value="${esc(it.precio)}" data-precio></div></div></div>
          <div data-linea class="mt" style="font-size:.84rem"></div></div>`;
        const r = recetaDe(it);
        return `<div class="renglon-editable" data-i="${i}">
          <div class="cab-r">
            <select class="entrada" data-receta style="flex:1">
              <option value="">Elige un producto…</option>
              ${recetas.filter(x => x.activa !== false || x.id === it.recetaId).map(x => `<option value="${esc(x.id)}" ${x.id === it.recetaId ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}
            </select>
            ${f.items.length > 1 ? `<button type="button" class="btn-quitar" data-quitar aria-label="Quitar">${icon('x', { size: 16 })}</button>` : ''}
          </div>
          ${r ? `
            <div class="pres-chips">${(r.presentaciones || []).map(p => `<button type="button" data-pres="${esc(p.id)}" class="${p.id === it.presentacionId ? 'activo' : ''}">${esc(p.nombre)}<small>${dinero(p.precio)}</small></button>`).join('')}</div>
            <div class="fila" style="align-items:flex-end">
              <div><span class="etq">Cantidad</span><div class="stepper mt" style="margin-top:6px">
                <button type="button" data-menos aria-label="Menos">${icon('minus', { size: 18, trazo: 2.4 })}</button>
                <input type="number" inputmode="decimal" min="0" step="any" value="${esc(it.cantidad)}" data-cant>
                <button type="button" data-mas aria-label="Más">${icon('plus', { size: 18, trazo: 2.4 })}</button></div></div>
              <div class="campo" style="margin:0"><label>Precio c/u</label>
                <div class="prefijo"><span>$</span><input type="number" inputmode="decimal" min="0" step="any" value="${esc(it.precio)}" data-precio></div></div>
            </div>
            <div data-linea class="mt" style="font-size:.84rem"></div>` : ''}
        </div>`;
      }).join('');
      actualizarTotales();
    };

    const actualizarTotales = () => {
      let total = E.modo === 'domicilio' ? Number(envio) || 0 : 0; let costo = 0;
      contItems.querySelectorAll('[data-i]').forEach(row => {
        const it = f.items[Number(row.dataset.i)];
        const r = recetaDe(it); const p = presDe(it);
        const linea = row.querySelector('[data-linea]');
        if (esLibre(it)) {
          const c = Number(it.cantidad) || 0, pr = Number(it.precio) || 0, cu = it.porciones != null && r ? costoALaMedida(it, r, insumosMap) : Number(it.costo) || 0, m = margenDe(pr, cu);
          total += c * pr; costo += c * cu;
          linea.innerHTML = cu > 0 ? `<div class="flex entre"><span class="muted">Subtotal <b style="color:var(--tinta)">${dinero(c * pr)}</b> · costo ${dinero(cu * c)}</span><span class="etiqueta ${m < 0 ? 'rojo' : m < 25 ? 'miel' : 'verde'}">${m < 0 ? 'Pérdida' : `${Math.round(m)}% ganancia`}</span></div>` : '';
          return;
        }
        if (!r || !p || !linea) return;
        const cu = costoPresentacion(r, p, insumosMap);
        const sub = (Number(it.cantidad) || 0) * (Number(it.precio) || 0);
        const m = margenDe(Number(it.precio) || 0, cu);
        total += sub; costo += cu * (Number(it.cantidad) || 0);
        linea.innerHTML = `<div class="flex entre">
          <span class="muted">Subtotal <b style="color:var(--tinta)">${dinero(sub)}</b> · costo ${dinero(cu * it.cantidad)}</span>
          <span class="etiqueta ${m < 0 ? 'rojo' : m < 25 ? 'miel' : 'verde'}">${m < 0 ? 'Pérdida' : `${Math.round(m)}% ganancia`}</span></div>
          ${m < 0 ? `<div class="aviso rojo mt" style="font-size:.8rem">${icon('alerta', { size: 18 })}<div>Producirlo cuesta ${dinero(cu)} y lo vendes en ${dinero(it.precio)}. Revisa el precio o los costos de la receta.
            <a class="btn btn-borde btn-chico" href="#/receta/${encodeURIComponent(r.id)}">Revisar receta</a></div></div>` : ''}`;
      });
      $('[data-total]').textContent = dinero(total);
      const pagado = (f.pagos || []).reduce((a, x) => a + (Number(x.monto) || 0), 0) + (Number(anticipo) || 0);
      $('[data-resumen]').innerHTML = total > 0 ? `<div class="tarjeta" style="box-shadow:none;background:var(--tarjeta-2)">
        <div class="flex entre"><span class="muted">Ganancia estimada</span><b class="${total - costo >= 0 ? 'ganancia' : 'perdida'}">${dinero(total - costo)}</b></div>
        ${pagado > 0 ? `<div class="flex entre mt"><span class="muted">Resta por cobrar</span><b>${dinero(Math.max(0, total - pagado))}</b></div>` : ''}
      </div>` : '';
    };

    contItems.addEventListener('change', (e) => {
      const row = e.target.closest('[data-i]'); if (!row) return;
      const it = f.items[Number(row.dataset.i)];
      if (e.target.matches('[data-receta]')) {
        it.recetaId = e.target.value;
        const r = recetaDe(it);
        const p = r?.presentaciones?.[0];
        it.presentacionId = p?.id || '';
        it.precio = p?.precio || 0;
        it.precioTocado = false;
        pintarItems();
      }
    });
    contItems.addEventListener('input', (e) => {
      const row = e.target.closest('[data-i]'); if (!row) return;
      const it = f.items[Number(row.dataset.i)];
      if (e.target.matches('[data-nombre]')) it.nombre = e.target.value;
      if (e.target.matches('[data-cant]')) it.cantidad = parseFloat(e.target.value) || 0;
      if (e.target.matches('[data-precio]')) { it.precio = parseFloat(e.target.value) || 0; it.precioTocado = true; }
      actualizarTotales();
    });
    contItems.addEventListener('click', (e) => {
      const row = e.target.closest('[data-i]'); if (!row) return;
      const i = Number(row.dataset.i); const it = f.items[i];
      const pres = e.target.closest('[data-pres]');
      if (pres) {
        it.presentacionId = pres.dataset.pres;
        const p = presDe(it);
        it.precio = p?.precio || 0; it.precioTocado = false;
        vibrar(5); pintarItems(); return;
      }
      if (e.target.closest('[data-mas]') || e.target.closest('[data-menos]')) {
        const d = e.target.closest('[data-mas]') ? 1 : -1;
        it.cantidad = Math.max(0, Math.round(((Number(it.cantidad) || 0) + d) * 100) / 100);
        row.querySelector('[data-cant]').value = it.cantidad;
        vibrar(4); actualizarTotales(); return;
      }
      if (e.target.closest('[data-quitar]')) { f.items.splice(i, 1); pintarItems(); }
    });
    $('[data-agregar]').onclick = () => { f.items.push(nuevoItem()); pintarItems(); contItems.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };

    $('[data-cargo]').onclick = () => {
      if (f.items.length === 1 && !esLibre(f.items[0]) && !f.items[0].recetaId) f.items = [];
      f.items.push({ id: nuevoId('l'), libre: true, cargo: true, recetaId: '', presentacionId: '', nombre: '', presentacion: '', cantidad: 1, precio: 0 }); pintarItems();
      contItems.lastElementChild.querySelector('[data-nombre]').focus();
    };

    // ---------- Hora y lugar ----------
    const lugarDe = $('[data-lugar]'); let tarifas, local, ubicada;
    const leeTarifas = () => { tarifas = preciosPublicados(); if (sinUbicar(tarifas.negocio)) tarifas = ajustesPagina(); local = tarifas.negocio; ubicada = !sinUbicar(local); }; leeTarifas();
    const kmDe = (lat, lng) => (ubicada ? kmEntre(local, lat, lng) : null), sugerido = () => (E.km == null ? null : envioPorKm(tarifas.entrega, E.km));
    if (E.lat && E.km == null) E.km = kmDe(E.lat, E.lng);
    const horarios = [...new Set([...tarifas.fechas.horarios, E.horario].filter(Boolean))];
    const empieza = (h) => { const m = /^(\d{1,2})(?::(\d\d))?\s*a\s*\d/.exec(h); return m ? `${String(+m[1] < 8 ? +m[1] + 12 : +m[1]).padStart(2, '0')}:${m[2] || '00'}` : ''; };
    const pintarHoras = () => { $('[data-horarios]').innerHTML = horarios.map((h, i) => `<button type="button" class="chip ${h === E.horario ? 'activo' : ''}" data-horario="${i}" aria-pressed="${h === E.horario}">${esc(h)}</button>`).join(''); };
    $('[data-horarios]').onclick = (e) => { const b = e.target.closest('[data-horario]'); if (!b) return; const h = horarios[+b.dataset.horario]; E.horario = E.horario === h ? '' : h; if (E.horario && empieza(h)) $('#f-hora').value = empieza(h); vibrar(5); pintarHoras(); };
    $('#f-hora').addEventListener('change', () => { E.horario = ''; pintarHoras(); });
    const conocidos = () => { const c = store.byId('clientes', f.clienteId) || clientePorTelefono($('#f-tel').value); return c?.direcciones || []; };
    const esEste = (d) => d.dir === E.dir && (d.lat || null) === (E.lat || null);
    const textoCobro = () => {
      const s = sugerido();
      if (!ubicada) return 'Para que se calcule solo, falta saber dónde está tu pastelería. <button type="button" class="enlace" data-mi-local>Marcarla</button>';
      if (E.km == null) return 'Marca el punto en el mapa y se calcula solo.';
      if (s == null) return `Está a ${E.km} km, fuera de tu zona. Escribe tú el costo.`;
      return envio !== '' && Number(envio) !== s ? `Con tus tarifas, a ${E.km} km serían ${dinero(s)}. <button type="button" class="enlace" data-usa>Usar ese</button>` : `Con tus tarifas, a ${E.km} km.`;
    };
    const pintaCobro = () => { const t = lugarDe.querySelector('[data-cobro]'); if (t) t.innerHTML = textoCobro(); };
    /** Cambia el punto. El costo se recalcula solo si no lo habías escrito a mano */
    const ponPunto = (d) => { const antes = sugerido(), libre = envio === '' || Number(envio) === antes; Object.assign(E, { lat: d.lat || null, lng: d.lng || null, km: d.lat ? kmDe(d.lat, d.lng) : null }); if (libre) envio = sugerido() ?? ''; };
    const pintarLugar = () => {
      const l = conocidos();
      lugarDe.innerHTML = `${segmentado('modo', [{ valor: 'domicilio', label: 'A domicilio' }, { valor: 'recoger', label: 'Pasa a recoger' }], E.modo)}
        ${E.modo !== 'domicilio' ? '' : `
          ${l.length ? `<div class="pag-fichas mt">${l.map((d, i) => `<button type="button" class="chip chip-dir ${esEste(d) ? 'activo' : ''}" data-dir-de="${i}" aria-pressed="${esEste(d)}">${esc(d.dir)}</button>`).join('')}<button type="button" class="chip ${!E.dir && !E.lat ? 'activo' : ''}" data-otro-lugar>Otro lugar</button></div>` : ''}
          <button type="button" class="pag-mapa mapa-boton mt" data-mapa>${icon('diana', { size: 22 })}<span><b>${E.lat ? 'Punto marcado' : 'Marcar en el mapa'}</b><small>${E.lat ? 'Toca para moverlo' : 'Busca la dirección o pega la ubicación que te mandaron'}</small></span>${icon('derecha', { size: 18 })}</button>
          <div class="campo mt"><label for="f-dir">Dirección</label><textarea id="f-dir" rows="2" maxlength="180" placeholder="Calle, número y colonia">${esc(E.dir)}</textarea></div>
          <div class="campo"><label for="f-ref">Referencias <span class="tenue">(opcional)</span></label><input id="f-ref" maxlength="140" placeholder="Ej. Portón negro" value="${esc(E.ref)}"></div>
          <div class="campo" style="margin:0"><label for="f-envio">Costo de envío</label><div class="prefijo"><span>$</span><input id="f-envio" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${esc(envio)}"></div>
            <p class="muted" style="font-size:.84rem;margin-top:6px" data-cobro>${textoCobro()}</p></div>`}`;
      activarSegmentado(lugarDe, (_, v) => { E.modo = v; if (v === 'domicilio' && !E.dir && !E.lat && conocidos()[0]) eligeLugar(conocidos()[0]); vibrar(5); pintarLugar(); });
      actualizarTotales();
    };
    const eligeLugar = (d) => { E.dir = d.dir || ''; E.ref = d.ref || ''; ponPunto(d); };
    lugarDe.addEventListener('input', (e) => {
      if (e.target.id === 'f-dir') E.dir = e.target.value; if (e.target.id === 'f-ref') E.ref = e.target.value;
      if (e.target.id === 'f-envio') { envio = e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0); pintaCobro(); actualizarTotales(); }
    });
    lugarDe.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.dirDe) { eligeLugar(conocidos()[+d.dirDe]); vibrar(5); pintarLugar(); }
      if ('otroLugar' in d) { eligeLugar({}); pintarLugar(); $('#f-dir').focus(); }
      if ('usa' in d) { envio = sugerido(); $('#f-envio').value = envio; pintaCobro(); actualizarTotales(); }
      if ('miLocal' in d) abrirMapa({ titulo: 'Tu pastelería', subtitulo: 'Mueve el mapa hasta que el punto quede en tu local', centro: [local.lat, local.lng], zoom: 13,
        alElegir: (p) => { const a = ajustesPagina(); a.negocio.lat = p.lat; a.negocio.lng = p.lng; guardaPagina(a); leeTarifas(); if (E.lat) ponPunto(E); toast('Ubicación guardada'); pintarLugar(); } });
      if ('mapa' in d) abrirMapa({ titulo: 'Dónde se entrega', centro: E.lat ? [E.lat, E.lng] : [local.lat, local.lng], zoom: E.lat ? 17 : 14, tienda: ubicada ? [local.lat, local.lng] : null, busca: E.lat ? '' : E.dir.trim(), direccion: true, ok: 'Entregar aquí', pin: 'regalo',
        info: (lat, lng) => { const km = kmDe(lat, lng), s = km == null ? null : envioPorKm(tarifas.entrega, km); return km == null ? '' : s == null ? `A ${km} km, fuera de tu zona de envío` : `Envío ${dinero(s)}, a ${km} km aprox.`; },
        alElegir: (p) => { const movio = E.lat && Math.hypot(E.lat - p.lat, E.lng - p.lng) > 0.0008; if (p.dir && (!E.dir.trim() || movio)) { E.dir = p.dir; if (movio) E.ref = ''; } ponPunto(p); pintarLugar(); } });
    });

    $('#f-tel').addEventListener('change', () => { const c = !f.clienteId && clientePorTelefono($('#f-tel').value); if (c && !$('#f-cliente').value.trim()) { $('#f-cliente').value = c.nombre; f.clienteId = c.id; } pintarLugar(); });
    $('#f-cliente').addEventListener('change', () => {
      const c = store.get('clientes').find(x => normalizarTexto(x.nombre) === normalizarTexto($('#f-cliente').value));
      if (c) { f.clienteId = c.id; if (c.telefono && !$('#f-tel').value) $('#f-tel').value = c.telefono; } else f.clienteId = null;
      pintarLugar();
    });
    el.querySelectorAll('[data-dias]').forEach(b => b.onclick = () => { $('#f-fecha').value = sumarDias(hoyISO(), Number(b.dataset.dias)); vibrar(5); });
    $('#f-anticipo')?.addEventListener('input', (e) => { anticipo = e.target.value; actualizarTotales(); });

    const leer = () => {
      f.cliente = $('#f-cliente').value.trim();
      telefono = $('#f-tel').value.trim();
      f.fecha = $('#f-fecha').value;
      f.hora = $('#f-hora').value;
      f.estado = $('#f-estado').value;
      f.notas = $('#f-notas').value.trim();
      const items = f.items.filter(it => (esLibre(it) ? String(it.nombre).trim() : it.recetaId && it.presentacionId) && Number(it.cantidad) > 0)
        .map(({ precioTocado, ...it }) => ({ ...it, cantidad: Number(it.cantidad), precio: Number(it.precio) || 0 }));
      if (!f.cliente) { toast('Escribe el nombre del cliente', { tipo: 'error' }); $('#f-cliente').focus(); return null; }
      if (!items.length) { toast('Agrega al menos un producto', { tipo: 'error' }); return null; }
      if (!f.fecha) { toast('Elige la fecha de entrega', { tipo: 'error' }); return null; }
      if (E.modo === 'domicilio' && envio !== '') items.push(renglonEnvio(E, envio, cobro || { id: nuevoId('l') }));
      const datos = { ...f, items, entrega: guardable(E) };
      const a = Number(anticipo) || 0;
      if (a > 0) datos.pagos = [...(f.pagos || []), { id: nuevoId('$'), monto: a, fecha: hoyISO(), nota: 'Anticipo' }];
      return datos;
    };

    const guardar = (estadoForzado = null) => {
      const datos = leer();
      if (!datos) return null;
      if (estadoForzado) datos.estado = estadoForzado;
      const eraEntregado = previo?.estado === 'Entregado' && modo === 'editar';
      const p = acc.guardarPedido(datos, { telefono });
      const n = p.entrega; if (n.modo === 'domicilio' && n.dir && (modo !== 'editar' || n.dir !== era.dir || p.clienteId !== previo.clienteId)) guardaLugar(p.clienteId, n);
      anticipo = '';
      if (p.estado === 'Entregado' && !eraEntregado) confeti();
      return p;
    };

    $('[data-guardar]').onclick = () => {
      const p = guardar();
      if (!p) return;
      toast(modo === 'editar' ? 'Pedido actualizado' : p.estado === 'Cotización' ? 'Cotización guardada' : '¡Pedido guardado! 🎀');
      ir(p.estado === 'Cotización' ? '#/pedidos/cotizaciones' : '#/inicio');
    };
    // Tras cotizar regresamos a Pedidos y abrimos la hoja de la cotización encima
    const volverAPedidos = (p) => {
      const destino = p.estado === 'Cotización' ? '#/pedidos/cotizaciones' : '#/pedidos';
      toast(p.estado === 'Cotización' ? 'Cotización guardada' : 'Pedido guardado');
      ir(destino);
      return new Promise(r => setTimeout(r, 260));
    };
    $('[data-cotizar]').onclick = async () => {
      const p = guardar(modo === 'editar' ? null : 'Cotización');
      if (!p) return;
      await volverAPedidos(p);
      abrirCotizacion(p);
    };
    $('[data-wa]').onclick = async () => {
      const p = guardar(modo === 'editar' ? null : 'Cotización');
      if (!p) return;
      abrirWhatsApp(telefono, textoPedido(p));
      await volverAPedidos(p);
    };
    $('[data-form]').addEventListener('submit', (e) => e.preventDefault());

    pintarHoras(); pintarLugar(); pintarItems();
    // Si es pedido nuevo, selecciona la primera presentación al elegir producto
    if (modo === 'nuevo' && !f.items[0].recetaId) setTimeout(() => contItems.querySelector('[data-receta]')?.focus({ preventScroll: true }), 400);
  },
};
