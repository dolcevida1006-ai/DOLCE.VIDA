// Mi página: aquí se decide qué ven y cuánto pagan los clientes en la página 3D (menu/).
// Los cambios se guardan como borrador al momento; nadie los ve hasta tocar "Publicar".
import { store } from '../core/store.js';
import * as nube from '../core/cloud.js';
import { dinero, esc, fechaAmigable, isoLocal, hoyISO, nuevoId, telefonoCorto } from '../core/format.js';
import { CATEGORIAS, DOC_PAGINA, FABRICA, LLAVE, MAX_DISENOS, MAX_LISTONES, MODELOS, enTemporada, envioPorKm, huella, limpia, nombreDiseno, recorteCss, sinUbicar } from '../core/pagina.js';
import { abrePagina, ajustesPagina, cambiaClave, enlacePagina, enlacePrueba, guardaPagina, hayCambios, paginaAbierta, paginaPublicada, programa, publica, seVende, sinFotos } from '../core/conexion.js';
import { recorta } from '../core/recorte.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, activarSegmentado, confirmar, copiarTexto, segmentado, toast, vibrar } from '../ui/ui.js';
import { cabeceraVolver, activarVolver } from './comun.js';
import { abrirMapa } from './mapa.js';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DETALLES = [['letrero', 'Letrero'], ['velas', 'Velas'], ['flores', 'Flores'], ['chispas', 'Perlas']];
const foto = (modelo) => `menu/img/${modelo}.webp`, deFabrica = (modelo) => FABRICA.productos.find(p => p.modelo === modelo);
const figura = (d) => `<i class="dis-figura" style="${recorteCss(d, 'menu/')}"></i>`;
const imagen = (p) => p.disenos ? `<span class="pag-foto dis-foto">${p.disenos[0] ? figura(p.disenos[0]) : ''}</span>` : `<img class="pag-foto" src="${foto(p.modelo)}" alt="" loading="lazy" width="56" height="56">`;
// Temporada: se guarda mes y día, y se repite cada año
const mesDia = (t) => new Date(`2024-${t}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
const cuando = (p) => !p.temporada ? '' : enTemporada(p) ? `Hasta el ${mesDia(p.temporada.hasta)}` : `Regresa el ${mesDia(p.temporada.desde)}`;
const estado = { tab: 'productos' };

// ---------------------------------------------------------------------
// Borrador y publicación
// ---------------------------------------------------------------------
/** La vista previa lee el borrador de este mismo teléfono */
const dejaVista = () => { try { localStorage.setItem(LLAVE, JSON.stringify(publica())); } catch { /* sin espacio */ } };

async function publicar() {
  const datos = publica();
  await nube.escribir('catalogo', { id: DOC_PAGINA, datos: JSON.stringify(datos), actualizado: Date.now() });
  store.setAjustes({ paginaPublicada: { huella: huella(datos), fecha: Date.now(), datos: sinFotos(datos) } });
}

const falla = (err) => { console.error(err); toast(/permission/.test(`${err.code}${err.message}`) ? 'La nube no dio permiso' : 'No se pudo. Revisa tu conexión.', { tipo: 'error' }); };
export async function compartirPagina() {
  if (!paginaAbierta()) return compartirPrueba();
  const url = enlacePagina();
  if (navigator.share) { try { await navigator.share({ title: store.ajustes.negocio || 'Dolce.vida', text: 'Elige tu postre y pide tu cotización:', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await copiarTexto(url); toast('Enlace copiado');
}

/** Con la página cerrada, este enlace deja entrar a quien ayuda a revisarla */
async function compartirPrueba() {
  let url; try { url = await enlacePrueba(); } catch (e) { return falla(e); }
  const sheet = abrirSheet({ titulo: 'Enlace de prueba', contenido: `<p>Tu página está cerrada. Quien abra este enlace sí puede entrar y hacer pedidos de prueba. Compártelo solo con quien te ayuda a revisarla.</p>`,
    pie: `<button class="btn btn-borde" data-otro>Cambiar enlace</button><button class="btn btn-primario" data-copia>${icon('compartir', { size: 18 })}Compartir</button>` });
  const q = (s) => sheet.el.querySelector(s);
  q('[data-copia]').onclick = async () => { if (navigator.share) { try { await navigator.share({ title: 'Prueba de Dolce.vida', url }); return; } catch (e) { if (e.name === 'AbortError') return; } } await copiarTexto(url); toast('Enlace de prueba copiado'); };
  q('[data-otro]').onclick = async () => { if (!await confirmar({ titulo: 'Cambiar enlace', mensaje: 'Quien tenga el enlace anterior ya no podrá entrar.', ok: 'Cambiar' })) return; try { await cambiaClave(); url = await enlacePrueba(); toast('Enlace cambiado. El anterior ya no sirve.'); } catch (e) { falla(e); } };
}

export function verPagina() {
  dejaVista();
  abrirSheet({ alto: 'full', clase: 'hoja-previa', titulo: 'Vista previa', subtitulo: 'Con tus cambios. Desde aquí no se envían pedidos.', contenido: '<iframe title="Vista previa de tu página" src="menu/index.html?vista=1"></iframe>' });
}

// ---------------------------------------------------------------------
// Controles
// ---------------------------------------------------------------------
let A = null;
const val = (r) => r.split('.').reduce((o, k) => o?.[k], A);
const pon = (r, v) => { const k = r.split('.'), u = k.pop(); k.reduce((o, q) => o[q], A)[u] = v; };
const sw = (r, nombre) => `<label class="interruptor"><input type="checkbox" role="switch" data-r="${r}" aria-label="${esc(nombre)}" ${val(r) ? 'checked' : ''}><span></span></label>`;
const num = (r, t, mas = '') => `<div class="campo"><label for="${r}">${t}</label><input id="${r}" type="number" inputmode="decimal" min="0" step="any" data-r="${r}" value="${val(r) ?? ''}" ${mas}></div>`;
const pesos = (r, t) => `<div class="campo"><label for="${r}">${t}</label><div class="prefijo"><span>$</span><input id="${r}" type="number" inputmode="decimal" min="0" step="any" data-r="${r}" value="${val(r) ?? ''}"></div></div>`;
const texto = (r, t, max) => `<div class="campo"><label for="${r}">${t}</label><input id="${r}" type="text" maxlength="${max}" data-r="${r}" value="${esc(val(r))}"></div>`;
const linea = (t, control, sub = '', antes = '') => `<div class="pag-linea">${antes}<span>${t}${sub ? `<small>${sub}</small>` : ''}</span>${control}</div>`;
const precioChico = (r, t) => `<div class="prefijo pag-precio"><span>$</span><input class="entrada" type="number" inputmode="decimal" min="0" step="any" data-r="${r}" value="${val(r)}" aria-label="Precio de ${t}"></div>`;

function graba(mensaje = '', { deshacer = false } = {}) {
  const antes = store.ajustes.pagina;
  const recetas = guardaPagina(A);
  A = ajustesPagina(); // lo guardado no se toca: así "Deshacer" regresa al estado anterior
  dejaVista();
  if (mensaje) toast(mensaje, deshacer ? { accion: { label: 'Deshacer', fn: () => { store.setAjustes({ pagina: antes }); programa(); A = ajustesPagina(); dejaVista(); pintar(); } } } : {});
  pintar();
  return recetas;
}

/** Escucha los campos de una zona. Devuelve true si el cambio se guardó. */
function escucha(zona, alGuardar) {
  zona.addEventListener('change', (e) => {
    const i = e.target, r = i.dataset.r; if (!r) return;
    const no = (t) => { toast(t, { tipo: 'error' }); if (i.type === 'checkbox') i.checked = true; else i.value = val(r) ?? ''; };
    if (i.type === 'checkbox') {
      if (!i.checked && /^productos.*activo$/.test(r) && A.productos.filter(p => p.activo).length === 1) return no('Deja al menos un producto');
      if (!i.checked && r.startsWith('listones') && A.listones.filter(l => l.activo).length === 1) return no('Deja al menos un color');
      if (!i.checked && /^entrega\.(domicilio|recoger)$/.test(r) && !(r.endsWith('recoger') ? A.entrega.domicilio : A.entrega.recoger)) return no('Deja al menos una forma de entrega');
      const deProducto = /^productos.*activo$/.test(r), q = deProducto && A.productos[Number(r.split('.')[1])], era = q && store.byId('recetas', q.receta);
      pon(r, i.checked); vibrar(6); const rs = graba();
      if (rs.length && era) toast(`${era.nombre.trim()} ${i.checked ? 'está de vuelta en tu página y en tu recetario' : 'se pausó en tu página y en tu recetario'}`, { accion: { label: 'Deshacer', fn: () => { store.upsert('recetas', { ...store.byId('recetas', era.id), activa: era.activa !== false, enCatalogo: era.enCatalogo !== false }); A = ajustesPagina(); pintar(); } } });
      else if (era && !i.checked) toast('Se apagó solo aquí: su receta también la usa otro producto de la página');
    } else {
      const n = i.type === 'number' || 'num' in i.dataset;
      if (n && i.value === '' && !/lote$|pza\.min$/i.test(r)) return no('Escribe un número');
      if (r.endsWith('.nombre') && !i.value.trim()) return no('El nombre no puede quedar vacío');
      pon(r, n && i.value !== '' ? Number(i.value) : i.value); const rs = graba();
      if (rs.length) toast(`El precio también cambió en la receta ${rs[0].nombre}`);
    }
    alGuardar?.(r);
  });
}

// ---------------------------------------------------------------------
// Pestañas
// ---------------------------------------------------------------------
const resumen = (p) => [p.entero && (p.entero.fijo ? `${esc(p.entero.fijo)} ${dinero(p.entero.precio)}` : `${p.entero.base} personas ${dinero(p.entero.precio)}`), p.pza && `${esc(p.pza.nombre)} ${dinero(p.pza.precio)}`].filter(Boolean).join(', ');
const decoraciones = () => `<div class="tarjeta pag-lista">
      ${DETALLES.map(([k, t]) => linea(t, precioChico(`detalles.${k}.precio`, t) + sw(`detalles.${k}.activo`, `Ofrecer ${t}`))).join('')}
      ${linea('Segundo piso', precioChico('segundoPiso', 'segundo piso'), 'Se suma al precio por personas')}</div>`;
const tarifas = () => { const e = A.entrega, km = Math.min(e.maxKm, Math.max(8, e.incluyeKm + 5)); return `<div class="tarjeta"><div class="pag-dos">${pesos('entrega.base', 'Envío mínimo')}${num('entrega.incluyeKm', 'Incluye hasta (km)')}${pesos('entrega.porKm', 'Cada km extra')}${num('entrega.maxKm', 'Más lejos se confirma (km)')}</div>
      <p class="muted" style="font-size:.85rem">Por ejemplo, a ${km} km cobra ${dinero(envioPorKm(e, km))}.</p></div>`; };
const VER = {
  productos: () => `${CATEGORIAS.map(c => {
    const l = A.productos.map((p, i) => [p, i]).filter(([p]) => p.cat === c.id);
    return l.length ? `<div class="seccion"><h2>${c.nombre}</h2></div><div class="tarjeta pag-lista">${l.map(([p, i]) => `<div class="pag-linea ${p.activo ? '' : 'apagado'}">
      <button class="pag-prod" data-edita="${esc(p.id)}">${imagen(p)}<span><b>${esc(p.nombre)}</b><small>${p.activo ? p.disenos && !p.disenos.some(d => d.activo) ? 'Agrega un diseño para mostrarlo' : [resumen(p), cuando(p)].filter(Boolean).join('. ') : store.byId('recetas', p.receta)?.activa === false ? 'Pausado' : 'No se muestra'}${store.byId('recetas', p.receta) ? '' : '. Sin receta ligada'}</small></span></button>
      ${sw(`productos.${i}.activo`, `Mostrar ${p.nombre}`)}</div>`).join('')}</div>` : '';
  }).join('')}<button class="btn btn-suave btn-bloque mt" data-nuevo>${icon('plus', { size: 18 })}Agregar producto</button>`,

  extras: () => `<div class="seccion"><h2>Detalles del pastel</h2></div>${decoraciones()}
    <div class="seccion"><h2>Color del listón</h2></div><div class="tarjeta pag-lista">${A.listones.map((l, i) => `<div class="pag-linea ${l.activo ? '' : 'apagado'}"><button class="pag-prod" data-liston="${i}"><i class="pag-color" style="background:${l.c}"></i><span><b>${esc(l.nombre)}</b></span></button>${sw(`listones.${i}.activo`, `Ofrecer listón ${l.nombre}`)}</div>`).join('')}</div>${A.listones.length < MAX_LISTONES ? `<button class="btn btn-suave btn-bloque mt" data-liston="nuevo">${icon('plus', { size: 18 })}Agregar color</button>` : ''}`,

  entrega: () => {
    const e = A.entrega;
    return `<div class="seccion"><h2>Cómo entregas</h2></div><div class="tarjeta pag-lista">${linea('A domicilio', sw('entrega.domicilio', 'Entregar a domicilio'))}${linea('Pasan a recoger', sw('entrega.recoger', 'Pasan a recoger'))}</div>
    ${e.domicilio ? `<div class="seccion"><h2>Costo de envío</h2></div>${tarifas()}
    <div class="seccion"><h2>Desde dónde sale</h2></div>
    <button class="tarjeta tocable pag-mapa" data-mapa>${icon('diana', { size: 24 })}<span><b>${sinUbicar(A.negocio) ? 'Marca tu pastelería en el mapa' : 'Ubicación guardada'}</b><small>${sinUbicar(A.negocio) ? 'Ahora está en el centro de Puebla' : 'Toca para moverla. Se publica solo aproximada, a unos 100 m.'}</small></span>${icon('derecha', { size: 18 })}</button>` : ''}`;
  },

  fechas: () => {
    const f = A.fechas, h = (v) => `${v % 12 || 12} ${v % 24 < 12 ? 'a.m.' : 'p.m.'}`;
    const sel = (r, t, a, b) => `<div class="campo"><label for="${r}">${t}</label><select id="${r}" data-r="${r}" data-num>${Array.from({ length: b - a + 1 }, (_, i) => `<option value="${a + i}" ${val(r) === a + i ? 'selected' : ''}>${h(a + i)}</option>`).join('')}</select></div>`;
    return `<div class="seccion"><h2>Días</h2></div><div class="tarjeta">${num('fechas.anticipacion', 'Días de anticipación que necesitas', 'max="60"')}
      <p class="etq">Días que entregas</p><div class="pag-fichas">${DIAS.map((d, i) => `<button class="chip ${f.cerrados.includes(i) ? '' : 'activo'}" data-semana="${i}" aria-pressed="${!f.cerrados.includes(i)}">${d}</button>`).join('')}</div>
      <p class="etq mt">Fechas que no puedes entregar</p><div class="pag-fichas">${f.bloqueados.map((d, i) => `<button class="chip" data-libera="${i}" aria-label="Quitar ${d}">${new Date(`${d}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}${icon('x', { size: 14 })}</button>`).join('')}</div>
      <div class="fila mt"><input class="entrada" type="date" min="${hoyISO()}" aria-label="Fecha que no puedes entregar" data-fecha><button class="btn btn-borde" style="flex:0 0 auto" data-bloquea>Agregar</button></div></div>
    <div class="seccion"><h2>Horarios</h2></div><div class="tarjeta">
      <div class="pag-fichas">${f.horarios.map((x, i) => `<button class="chip" data-quitahora="${i}" aria-label="Quitar horario ${esc(x)}">${esc(x)}${icon('x', { size: 14 })}</button>`).join('') || '<span class="muted">Sin horarios: solo podrán elegir una hora exacta.</span>'}</div>
      ${f.horarios.length < 8 ? '<div class="fila mt"><input class="entrada" type="text" maxlength="14" placeholder="Ej. 10 a 1" aria-label="Horario nuevo" data-hora><button class="btn btn-borde" style="flex:0 0 auto" data-mashora>Agregar</button></div>' : ''}
      <p class="etq mt">Si eligen otra hora</p><div class="pag-dos">${sel('fechas.abre', 'Desde', 6, 22)}${sel('fechas.cierra', 'Hasta', 7, 23)}</div></div>`;
  },
};

// ---------------------------------------------------------------------
// Tus datos: lo que hay que revisar antes de abrir la página, cada cosa editable ahí mismo
// ---------------------------------------------------------------------
const tel = () => store.ajustes.telefonoNegocio || '', pct = () => store.ajustes.anticipoPct ?? 50;
const enteros = () => A.productos.map((p, i) => [p, i]).filter(([p]) => p.entero && !p.entero.fijo);
const DATOS = [
  { k: 'contacto', t: 'WhatsApp y anticipo', falta: () => !tel(), dice: () => (tel() ? `${tel()}, anticipo de ${pct()}%` : 'Falta tu número'), sub: 'Los usan tu página, las cotizaciones y el menú PDF',
    ver: () => `<div class="tarjeta"><div class="campo"><label for="d-tel">WhatsApp del negocio</label><input id="d-tel" type="tel" inputmode="tel" placeholder="10 dígitos" value="${esc(tel())}"></div>
      <div class="campo" style="margin:0"><label for="d-pct">Anticipo para apartar (%)</label><input id="d-pct" type="number" inputmode="numeric" min="0" max="100" step="5" value="${pct()}"></div></div>`,
    cambia: (i) => { if (i.id === 'd-tel') { i.value = telefonoCorto(i.value); store.setAjustes({ telefonoNegocio: i.value }); } else if (i.id === 'd-pct') { i.value = Math.min(100, Math.max(0, Number(i.value) || 0)); store.setAjustes({ anticipoPct: Number(i.value) }); } } },
  { k: 'lugar', t: 'Dónde está la pastelería', falta: () => A.entrega.domicilio && sinUbicar(A.negocio), dice: () => (sinUbicar(A.negocio) ? 'Falta marcarla en el mapa' : 'Marcada en el mapa'), abre: () => ubicar() },
  { k: 'envio', t: 'Costo de envío', dice: () => `${dinero(A.entrega.base)} hasta ${A.entrega.incluyeKm} km, ${dinero(A.entrega.porKm)} por km extra`, ver: () => tarifas() },
  { k: 'fechas', t: 'Días y horarios', dice: () => `${A.fechas.horarios.join(', ') || 'Solo hora exacta'}`, ver: () => VER.fechas() },
  { k: 'rinde', t: 'Para cuántas personas rinde', dice: () => enteros().slice(0, 2).map(([p]) => `${esc(p.nombre)} ${p.entero.base}`).join(', '), sub: 'Con esto se calcula el precio según las personas',
    ver: () => `<div class="tarjeta pag-lista">${enteros().map(([p, i]) => `<div class="pag-rinde"><b>${esc(p.nombre)}</b><div class="pag-dos">${num(`productos.${i}.entero.base`, 'Personas')}${pesos(`productos.${i}.entero.precio`, 'Precio')}</div></div>`).join('')}</div>` },
  { k: 'detalles', t: 'Decoraciones y segundo piso', dice: () => `Segundo piso ${dinero(A.segundoPiso)}, letrero ${dinero(A.detalles.letrero.precio)}`, ver: () => decoraciones() },
];
const lista = (d) => !d.falta?.() && (d.k === 'lugar' || !!store.ajustes.paginaRevisado?.[d.k]);
function pintaDatos() {
  const n = DATOS.filter(d => !lista(d)).length, z = raiz.querySelector('[data-datos]'), abierto = z.querySelector('details')?.open ?? false;
  z.innerHTML = `<details class="tarjeta pag-datos mb" ${abierto ? 'open' : ''}><summary><span><b>${n ? 'Revisa tus datos' : 'Tus datos'}</b><small>${n ? `${n === 1 ? 'Falta 1' : `Faltan ${n}`} por revisar antes de abrir` : 'Todo revisado. Toca para cambiar algo.'}</small></span>${icon('abajo', { size: 18 })}</summary>
    ${DATOS.map(d => `<button class="pag-dato" data-dato="${d.k}"><i class="${lista(d) ? 'ok' : ''}">${icon(lista(d) ? 'check' : 'editar', { size: 15, trazo: 2.4 })}</i><span><b>${d.t}</b><small>${d.dice()}</small></span>${icon('derecha', { size: 18 })}</button>`).join('')}</details>`;
}
function abrirDato(k) {
  const d = DATOS.find(x => x.k === k); if (d.abre) return d.abre();
  const sheet = abrirSheet({ alto: d.k === 'fechas' || d.k === 'rinde' ? 'full' : 'auto', titulo: d.t, subtitulo: d.sub || '', contenido: '<div data-c></div>', pie: '<button class="btn btn-primario btn-bloque" data-bien>Así está bien</button>' });
  const c = sheet.cuerpo.querySelector('[data-c]');
  // Los mismos campos pueden estar abiertos en la pestaña de atrás: aquí llevan otro id
  const pinta = () => { const r = document.activeElement?.dataset?.r, y = sheet.cuerpo.scrollTop; c.innerHTML = d.ver().replace(/ (id|for)="/g, d.cambia ? ' $1="' : ' $1="h-'); if (r && !d.cambia) c.querySelector(`[data-r="${r}"]`)?.focus({ preventScroll: true }); sheet.cuerpo.scrollTop = y; };
  pinta();
  if (d.cambia) c.addEventListener('change', (e) => { d.cambia(e.target); pintaEstado(); });
  else { escucha(c, () => setTimeout(pinta, 0)); toques(c, pinta); }
  sheet.el.querySelector('[data-bien]').onclick = () => {
    document.activeElement?.blur(); // guarda lo que se estaba escribiendo
    if (d.falta?.()) { toast('Escribe tu WhatsApp', { tipo: 'error' }); c.querySelector('input').focus(); return; }
    store.setAjustes({ paginaRevisado: { ...store.ajustes.paginaRevisado, [k]: true } }); vibrar(8); sheet.cerrar(); pintaEstado();
  };
}
/** Botones de fechas y horarios, en la pestaña o en la hoja */
function toques(zona, luego = () => {}) {
  zona.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; if ('hora' in e.target.dataset) zona.querySelector('[data-mashora]').click(); if ('fecha' in e.target.dataset) zona.querySelector('[data-bloquea]').click(); });
  zona.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && tocaFecha(b, zona)) luego(); });
}
function tocaFecha(b, zona) {
  const d = b.dataset, f = A.fechas, error = (t) => { toast(t, { tipo: 'error' }); return false; };
  if (d.semana) { const i = +d.semana, k = f.cerrados.indexOf(i); if (k >= 0) f.cerrados.splice(k, 1); else if (f.cerrados.length === 6) return error('Deja al menos un día'); else f.cerrados.push(i); graba(); return true; }
  if (d.libera) { f.bloqueados.splice(+d.libera, 1); graba('Fecha disponible', { deshacer: true }); return true; }
  if ('bloquea' in d) { const v = zona.querySelector('[data-fecha]').value; if (!v) return error('Elige una fecha'); f.bloqueados.push(v); graba('Fecha bloqueada'); return true; }
  if (d.quitahora) { f.horarios.splice(+d.quitahora, 1); graba('Horario quitado', { deshacer: true }); return true; }
  if ('mashora' in d) { const v = zona.querySelector('[data-hora]').value.trim(); if (!v) return error('Escribe el horario'); if (!f.horarios.includes(v)) f.horarios.push(v); graba(); return true; }
  return false;
}

// ---------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------
let raiz = null, off = null;
function pintar() {
  if (!raiz?.isConnected && raiz?.dataset.puesta) return;
  const foco = document.activeElement?.closest?.('[data-zona]') ? document.activeElement.dataset.r : null;
  raiz.querySelector('[data-zona]').innerHTML = VER[estado.tab]();
  if (foco) raiz.querySelector(`[data-r="${foco}"]`)?.focus({ preventScroll: true });
  pintaEstado();
}
function pintaEstado() {
  const p = paginaPublicada(), cambios = hayCambios(); pintaDatos();
  raiz.querySelector('[data-aviso]').innerHTML = store.nubeActiva || store.sync.modo === 'nube' ? '' : `<div class="aviso mb">${icon('nubeOff')}<div><b>Sin la nube no se puede publicar</b>Puedes editar y ver cómo queda. Para publicarla, inicia sesión en Ajustes.</div></div>`;
  const abierta = paginaAbierta();
  raiz.querySelector('[data-puerta]').innerHTML = store.nubeActiva ? `<div class="tarjeta pag-lista mb">${linea(abierta ? 'Abierta al público' : 'Cerrada por ajustes', `<label class="interruptor"><input type="checkbox" role="switch" data-abre aria-label="Página abierta al público" ${abierta ? 'checked' : ''}><span></span></label>`, abierta ? 'Cualquiera con el enlace puede entrar' : 'Los clientes ven que se están haciendo ajustes')}${abierta ? '' : `<button class="btn btn-suave btn-bloque" style="margin:10px 0" data-prueba>${icon('compartir', { size: 18 })}Enlace de prueba</button>`}</div>` : '';
  raiz.querySelector('[data-estado]').innerHTML = `<b>${!p ? 'Sin publicar' : cambios ? 'Cambios sin publicar' : 'Publicada'}</b><span>${!p ? 'Todavía nadie la ve' : cambios ? 'La página sigue con la versión anterior' : `Al día, ${esc(fechaAmigable(isoLocal(new Date(p.fecha))).toLowerCase())}`}</span>`;
  raiz.querySelector('[data-publicar]').disabled = !store.nubeActiva || (p && !cambios);
  raiz.querySelector('[data-comparte]').hidden = !p;
}

export default {
  nav: 'recetas',
  live: false,
  sinNav: true,
  render(el) {
    A = ajustesPagina(); raiz = el;
    el.innerHTML = `
      ${cabeceraVolver('Mi página', { extra: `<button class="btn btn-suave btn-chico" data-ver>${icon('ojo', { size: 17 })}Ver</button>` })}
      <div data-aviso></div><div data-puerta></div><div data-datos></div>
      ${segmentado('pagina', [{ valor: 'productos', label: 'Productos' }, { valor: 'extras', label: 'Detalles' }, { valor: 'entrega', label: 'Entrega' }, { valor: 'fechas', label: 'Fechas' }], estado.tab)}
      <div data-zona></div>
      <div class="total-barra pag-barra"><div class="t" data-estado role="status"></div>
        <button class="btn-icono" data-comparte aria-label="Compartir enlace">${icon('compartir', { size: 20 })}</button>
        <button class="btn btn-primario" data-publicar>${icon('subir', { size: 18 })}Publicar</button></div>`;
    pintar();
    requestAnimationFrame(() => { el.dataset.puesta = '1'; });
    // Al conectar la nube o cambiar algo desde otro teléfono, se pone al día sin interrumpir lo que se escribe
    off?.(); off = store.on((m) => {
      if (el.dataset.puesta && !el.isConnected) { off?.(); off = null; return; }
      if (m.tipo === 'remoto' && m.col === 'ajustes' && !document.activeElement?.matches('input, textarea, select') && !document.querySelector('.sheet')) { A = ajustesPagina(); pintar(); } else if (m.tipo === 'sync' || m.tipo === 'remoto') pintaEstado();
    });
    activarVolver(el);
    activarSegmentado(el, (_, v) => { estado.tab = v; pintar(); scrollTo({ top: 0 }); });
    const zona = el.querySelector('[data-zona]');
    escucha(zona); toques(zona);
    el.querySelector('[data-datos]').onclick = (e) => { const b = e.target.closest('[data-dato]'); if (b) abrirDato(b.dataset.dato); };
    zona.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.edita) return editarProducto(d.edita);
      if ('nuevo' in d) return nuevoProducto();
      if (d.liston) return editarListon(d.liston === 'nuevo' ? null : +d.liston);
      if ('mapa' in d) return ubicar();
    });
    const puerta = el.querySelector('[data-puerta]');
    puerta.onclick = (e) => { if (e.target.closest('[data-prueba]')) compartirPrueba(); };
    puerta.onchange = async (e) => {
      const i = e.target, abrir = i.checked; i.disabled = true;
      try {
        if (abrir && !paginaPublicada()) toast('Primero publica tu página', { tipo: 'error' });
        else if (!abrir || await confirmar({ titulo: 'Abrir al público', mensaje: `Cualquiera con el enlace podrá entrar, ver tus precios y mandarte solicitudes.${DATOS.some(d => !lista(d)) ? ` Aún no revisas: ${DATOS.filter(d => !lista(d)).map(d => d.t.toLowerCase()).join(', ')}.` : ''}`, ok: 'Abrir' })) { if (!navigator.onLine) throw new Error('sin-red'); await abrePagina(abrir); toast(abrir ? 'Tu página ya está abierta' : 'Página cerrada. Solo entran con el enlace de prueba.'); }
      } catch (err) { falla(err); }
      pintaEstado();
    };
    el.querySelector('[data-ver]').onclick = verPagina;
    el.querySelector('[data-comparte]').onclick = compartirPagina;
    el.querySelector('[data-publicar]').onclick = async (e) => {
      const b = e.currentTarget, falta = [!store.ajustes.telefonoNegocio && 'tu WhatsApp', A.entrega.domicilio && sinUbicar(A.negocio) && 'tu ubicación para calcular el envío'].filter(Boolean);
      if (!paginaPublicada() || falta.length) {
        const ok = await confirmar({ titulo: paginaPublicada() ? 'Publicar cambios' : 'Publicar tu página', mensaje: `${paginaPublicada() ? '' : paginaAbierta() ? 'Cualquiera con el enlace podrá ver tus productos y precios, y mandarte solicitudes.' : 'Por ahora está cerrada: solo entra quien tenga tu enlace de prueba.'}${falta.length ? ` Te falta ${falta.join(' y ')}.` : ''}`, ok: 'Publicar' });
        if (!ok) return;
      }
      const html = b.innerHTML; b.disabled = true; b.innerHTML = '<span class="girando"></span>';
      try {
        if (!navigator.onLine) throw new Error('sin-red');
        await publicar(); toast('Página publicada');
      } catch (err) { console.error(err); toast(/permission/.test(`${err.code}${err.message}`) ? 'La nube no dio permiso para publicar' : 'No se pudo publicar. Revisa tu conexión.', { tipo: 'error' }); }
      b.innerHTML = html; pintar();
    };
  },
};

// ---------------------------------------------------------------------
// Editar y agregar productos
// ---------------------------------------------------------------------
function editarProducto(id) {
  const sheet = abrirSheet({ alto: 'full', titulo: ' ', contenido: '<div data-c></div>', pie: '<button class="btn btn-primario btn-bloque" data-listo>Listo</button>' });
  const pinta = () => {
    const i = A.productos.findIndex(p => p.id === id); if (i < 0) return sheet.cerrar();
    const p = A.productos[i], r = `productos.${i}`, e = p.entero, z = p.pza, m = MODELOS[p.modelo], propio = !FABRICA.productos.some(f => f.id === id), mismos = A.productos.filter(x => x.cat === p.cat), k = mismos.indexOf(p);
    sheet.el.querySelector('.sheet-cab h2').textContent = p.nombre;
    const y = sheet.cuerpo.scrollTop, foco = document.activeElement?.dataset?.r;
    sheet.cuerpo.querySelector('[data-c]').innerHTML = `
      ${linea('Se muestra en la página', sw(`${r}.activo`, 'Se muestra en la página'), '', imagen(p))}
      ${texto(`${r}.nombre`, 'Nombre', 32)}
      <div class="campo"><label for="${r}.desc">Descripción</label><textarea id="${r}.desc" rows="2" maxlength="110" data-r="${r}.desc">${esc(p.desc)}</textarea></div>
      ${e ? (e.fijo ? `<div class="pag-dos">${texto(`${r}.entero.fijo`, 'Cómo se vende', 30)}${pesos(`${r}.entero.precio`, 'Precio')}</div>`
        : `<h3 class="pag-h3">Pastel completo</h3><div class="pag-dos">${num(`${r}.entero.base`, 'Tu receta rinde (personas)')}${pesos(`${r}.entero.precio`, 'Precio de ese tamaño')}${num(`${r}.entero.min`, 'Mínimo de personas')}${num(`${r}.entero.max`, 'Máximo de personas')}</div>
          <p class="muted mb" style="font-size:.85rem">Sale a ${dinero(Math.round(e.precio / e.base * 100) / 100)} por persona. Los demás tamaños se calculan solos.</p>
          ${m.tope2 ? linea('Se puede pedir de dos pisos', sw(`${r}.entero.pisos`, 'Dos pisos')) : ''}`) : ''}
      ${e && !e.fijo && m.piezas ? linea('También se vende por pieza', `<label class="interruptor"><input type="checkbox" role="switch" data-pza aria-label="También se vende por pieza" ${z ? 'checked' : ''}><span></span></label>`) : ''}
      ${z ? `<div class="pag-dos">${texto(`${r}.pza.nombre`, 'La pieza se llama', 16)}${pesos(`${r}.pza.precio`, 'Precio de una')}${e ? '' : num(`${r}.pza.lote`, 'Paquete de (piezas)', 'placeholder="Sin paquete"') + pesos(`${r}.pza.precioLote`, 'Precio del paquete') + num(`${r}.pza.min`, 'Pedido mínimo (piezas)', 'placeholder="Sin mínimo"')}</div>` : ''}
      ${p.disenos ? `<h3 class="pag-h3">Diseños</h3><div class="pag-lista dis-lista">${p.disenos.map((d, k) => `<div class="pag-linea ${d.activo ? '' : 'apagado'}"><button class="pag-prod" data-diseno="${k}"><span class="pag-foto dis-foto">${figura(d)}</span><span><b>${esc(d.nombre)}</b><small>${dinero(d.precio ?? z.precio)}</small></span></button>${sw(`${r}.disenos.${k}.activo`, `Ofrecer ${d.nombre}`)}</div>`).join('')}</div>${p.disenos.length < MAX_DISENOS ? `<button class="btn btn-suave btn-bloque mt" data-diseno="nuevo">${icon('plus', { size: 18 })}Agregar diseño</button>` : ''}` : ''}
      ${z && !e && !p.disenos ? linea('Se combina en la misma caja', `<label class="interruptor"><input type="checkbox" role="switch" data-surtido aria-label="Se combina en la misma caja" ${p.surtido === false ? '' : 'checked'}><span></span></label>`, `Con otros de la misma vitrina que se vendan por ${esc(z.nombre)}`) : ''}
      <h3 class="pag-h3">Temporada</h3>
      ${linea('Solo por temporada', `<label class="interruptor"><input type="checkbox" role="switch" data-temporada aria-label="Solo por temporada" ${p.temporada ? 'checked' : ''}><span></span></label>`, p.temporada ? (enTemporada(p) ? 'Hoy se muestra. Se repite cada año.' : `Regresa solo el ${mesDia(p.temporada.desde)}`) : 'Se muestra todo el año')}
      ${p.temporada ? `<div class="pag-dos">${[['desde', 'Desde'], ['hasta', 'Hasta']].map(([q, t]) => `<div class="campo"><label for="tem-${q}">${t}</label><input id="tem-${q}" type="date" data-tem="${q}" value="${+hoyISO().slice(0, 4) + (q === 'hasta' && p.temporada.hasta < p.temporada.desde ? 1 : 0)}-${p.temporada[q]}"></div>`).join('')}</div>` : ''}
      <h3 class="pag-h3">Organización</h3>
      <div class="pag-dos"><div class="campo"><label for="${r}.cat">Vitrina</label><select id="${r}.cat" data-r="${r}.cat">${CATEGORIAS.map(c => `<option value="${c.id}" ${c.id === p.cat ? 'selected' : ''}>${c.nombre}</option>`).join('')}</select></div>
        <div class="campo"><label for="${r}.receta">Receta que usa</label><select id="${r}.receta" data-r="${r}.receta"><option value="no">Ninguna</option>${store.get('recetas').map(x => `<option value="${esc(x.id)}" ${String(x.id) === p.receta ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></div></div>
      <p class="muted mb" style="font-size:.85rem">Con la receta sabes tu ganancia y se descuentan los insumos cuando entregas.</p>
      <div class="pag-fichas"><button class="btn btn-borde btn-chico" data-mueve="-1" ${k ? '' : 'disabled'}>Mostrar antes</button><button class="btn btn-borde btn-chico" data-mueve="1" ${k < mismos.length - 1 ? '' : 'disabled'}>Mostrar después</button>${propio ? `<button class="btn btn-texto" style="color:var(--rojo)" data-borra>${icon('basura', { size: 16 })}Eliminar</button>` : ''}</div>`;
    sheet.cuerpo.scrollTop = y; if (foco) sheet.cuerpo.querySelector(`[data-r="${foco}"]`)?.focus({ preventScroll: true });
  };
  pinta();
  escucha(sheet.cuerpo, pinta);
  sheet.cuerpo.addEventListener('change', (e) => {
    const p = A.productos.find(x => x.id === id), q = e.target.dataset;
    if ('temporada' in q) { if (e.target.checked) p.temporada = { desde: hoyISO().slice(5), hasta: isoLocal(new Date(Date.now() + 30 * 864e5)).slice(5) }; else delete p.temporada; graba(); return pinta(); }
    if (q.tem) { if (e.target.value) p.temporada[q.tem] = e.target.value.slice(5); graba(); return pinta(); }
    if ('surtido' in q) { if (e.target.checked) delete p.surtido; else p.surtido = false; return void graba(); }
    if (!('pza' in q)) return;
    if (e.target.checked) p.pza = { ...(FABRICA.productos.find(f => f.id === p.modelo).pza || { nombre: 'rebanada', precio: 30 }) }; else delete p.pza;
    graba(); pinta();
  });
  sheet.cuerpo.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.diseno) return editarDiseno(id, b.dataset.diseno === 'nuevo' ? null : +b.dataset.diseno, pinta);
    if (b.dataset.mueve) { const i = A.productos.findIndex(p => p.id === id), l = A.productos.map((x, k) => [x, k]).filter(([x]) => x.cat === A.productos[i].cat).map(([, k]) => k), o = l[l.indexOf(i) + Number(b.dataset.mueve)]; if (o == null) return; [A.productos[i], A.productos[o]] = [A.productos[o], A.productos[i]]; graba(); pinta(); toast('Orden guardado'); }
    if ('borra' in b.dataset) { A.productos = A.productos.filter(p => p.id !== id); sheet.cerrar(); graba('Producto eliminado', { deshacer: true }); }
  });
  sheet.el.querySelector('[data-listo]').onclick = () => { document.activeElement?.blur(); sheet.cerrar(); };
}

// ---------------------------------------------------------------------
// Diseños de galleta: de una foto a su figura. En la página salen en 3D con ese mismo contorno
// ---------------------------------------------------------------------
function editarDiseno(pid, k, alTerminar) {
  const p = A.productos.find(x => x.id === pid), nuevo = k == null, d = nuevo ? { id: nuevoId('d-'), nombre: '', activo: true } : { ...p.disenos[k] };
  const sheet = abrirSheet({ alto: 'full', titulo: nuevo ? 'Agregar diseño' : 'Editar diseño', contenido: `
      <div data-ver></div><div class="dis-encuadre" hidden><canvas width="600" height="600" aria-label="Arrastra para acomodar la galleta"></canvas></div>
      <div data-ajuste hidden><div class="campo"><label for="dz">Acercar</label><input id="dz" type="range" min="1" max="8" step="0.05" value="1"></div>
        <div class="campo"><label for="dt">Quitar más fondo</label><input id="dt" type="range" min="8" max="40" step="1" value="20"></div></div>
      <label class="btn btn-suave btn-bloque mb" data-elige>${icon('plus', { size: 18 })}<span></span><input type="file" accept="image/*" hidden></label>
      <div class="campo"><label for="dn">Nombre</label><input id="dn" type="text" maxlength="20" value="${esc(d.nombre)}" placeholder="Ej. Arbolito"></div>
      <div class="campo"><label for="dp">Precio, si es distinto</label><div class="prefijo"><span>$</span><input id="dp" type="number" inputmode="decimal" min="0" step="any" value="${d.precio ?? ''}" placeholder="${p.pza.precio}"></div></div>`,
    pie: `${nuevo ? '' : `<button class="btn btn-texto" data-borra style="color:var(--rojo);flex:0 0 auto">${icon('basura', { size: 18 })}Eliminar</button>`}<button class="btn btn-primario" style="flex:1" data-ok>${nuevo ? 'Agregar' : 'Guardar'}</button>` });
  const q = (s) => sheet.el.querySelector(s), cv = q('canvas'), x = cv.getContext('2d'), v = { x: 0, y: 0, z: 1 }; let img = null, t;
  const muestra = () => { q('[data-ver]').innerHTML = d.foto ? `<div class="dis-ver">${figura(d)}</div>` : `<p class="muted mb">${img ? 'No se distingue la galleta. Acércala, mueve el control o usa una foto con fondo liso.' : 'Usa una foto tomada desde arriba, con fondo liso y claro. Si salen varias galletas, después eliges una.'}</p>`; q('[data-elige] span').textContent = d.foto || img ? 'Cambiar foto' : 'Elegir foto'; };
  const corta = () => { const r = recorta(cv, { tol: +q('#dt').value }); if (r) Object.assign(d, r); else { delete d.foto; delete d.borde; } muestra(); };
  const dibuja = () => { if (!img) return; const l = Math.min(img.width, img.height) / v.z; v.x = Math.min(img.width - l / 2, Math.max(l / 2, v.x)); v.y = Math.min(img.height - l / 2, Math.max(l / 2, v.y)); x.imageSmoothingQuality = 'high'; x.drawImage(img, v.x - l / 2, v.y - l / 2, l, l, 0, 0, 600, 600); clearTimeout(t); t = setTimeout(corta, 140); };
  muestra();
  q('input[type=file]').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; const i = new Image(), u = URL.createObjectURL(f);
    try { await new Promise((ok, mal) => { i.onload = ok; i.onerror = mal; i.src = u; }); } catch { return toast('No se pudo abrir esa foto', { tipo: 'error' }); }
    const m = Math.min(1, 1800 / Math.max(i.naturalWidth, i.naturalHeight)); img = document.createElement('canvas'); img.width = Math.round(i.naturalWidth * m); img.height = Math.round(i.naturalHeight * m); img.getContext('2d').drawImage(i, 0, 0, img.width, img.height); URL.revokeObjectURL(u);
    Object.assign(v, { x: img.width / 2, y: img.height / 2, z: 1 }); q('#dz').value = 1; q('#dt').value = 20; q('.dis-encuadre').hidden = q('[data-ajuste]').hidden = false; dibuja();
  };
  q('#dz').oninput = (e) => { v.z = +e.target.value; dibuja(); }; q('#dt').oninput = () => { clearTimeout(t); t = setTimeout(corta, 140); };
  let a = null; cv.onpointerdown = (e) => { a = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); }; cv.onpointerup = cv.onpointercancel = () => { a = null; };
  cv.onpointermove = (e) => { if (!a || !img) return; const f = Math.min(img.width, img.height) / v.z / cv.clientWidth; v.x -= (e.clientX - a[0]) * f; v.y -= (e.clientY - a[1]) * f; a = [e.clientX, e.clientY]; dibuja(); };
  q('[data-ok]').onclick = () => {
    if (img) { clearTimeout(t); corta(); } d.nombre = nombreDiseno(q('#dn').value); const pr = q('#dp').value;
    if (!d.foto) return toast(img ? 'Acomoda la galleta hasta que se vea recortada' : 'Elige una foto', { tipo: 'error' });
    if (!d.nombre) { toast('Escribe el nombre', { tipo: 'error' }); q('#dn').focus(); return; }
    const P = A.productos.find(y => y.id === pid); if (P.disenos.some((y, i) => i !== k && y.nombre.toLowerCase() === d.nombre.toLowerCase())) return toast('Ya tienes un diseño con ese nombre', { tipo: 'error' });
    if (pr === '') delete d.precio; else d.precio = Number(pr);
    if (nuevo && JSON.stringify(A).length + d.foto.length > 600000) return toast('Ya son muchas fotos. Elimina un diseño que no uses.', { tipo: 'error' });
    if (nuevo) P.disenos.push(d); else P.disenos[k] = d; sheet.cerrar(); graba(nuevo ? 'Diseño agregado' : 'Diseño guardado'); alTerminar();
  };
  q('[data-borra]')?.addEventListener('click', () => { A.productos.find(y => y.id === pid).disenos.splice(k, 1); sheet.cerrar(); graba('Diseño eliminado', { deshacer: true }); alTerminar(); });
}

// ---------------------------------------------------------------------
// Colores de listón
// ---------------------------------------------------------------------
const TONOS = ['#8E1F2F', '#C2476B', '#E7A9B8', '#B9A3CF', '#5D3A6E', '#1F3354', '#7FA6C4', '#2F5D4A', '#A9B89A', '#E3B23C', '#D9774B', '#5A3A28', '#F7F3EC', '#A8A9AD', '#1E1A1B'];
function editarListon(i) {
  const nuevo = i == null, l = nuevo ? { id: nuevoId('l-'), nombre: '', c: TONOS.find(c => !A.listones.some(x => x.c === c)) || TONOS[0], activo: true } : { ...A.listones[i] };
  const sheet = abrirSheet({ titulo: nuevo ? 'Agregar color' : 'Editar color', contenido: `
      <div class="lis-muestra"><svg viewBox="0 0 220 120" aria-hidden="true"><rect x="30" y="34" width="160" height="80" rx="4" fill="#FBF7F0" stroke="#DCCDB8"/><path d="M99 34h22v80H99z"/><path d="M30 66h160v18H30z" opacity=".94"/><path d="M110 36C96 8 62 4 62 20s30 20 48 16ZM110 36c14-28 48-32 48-16s-30 20-48 16Z"/><path d="M104 36 84 60l12-2 4 10 14-30ZM116 36l20 24-12-2-4 10-14-30Z" opacity=".86"/><circle cx="110" cy="36" r="7"/></svg></div>
      <div class="campo"><label for="ln">Nombre</label><input id="ln" type="text" maxlength="20" value="${esc(l.nombre)}" placeholder="Ej. Azul marino"></div>
      <p class="etq">Color</p><div class="lis-tonos">${TONOS.map(c => `<button data-tono="${c}" style="background:${c}" aria-label="Tono ${c}"></button>`).join('')}<label class="lis-otro">${icon('plus', { size: 18 })}<input type="color" data-otro aria-label="Elegir otro color"></label></div>`,
    pie: `${nuevo || A.listones.length === 1 ? '' : `<button class="btn btn-texto" data-borra style="color:var(--rojo);flex:0 0 auto">${icon('basura', { size: 18 })}Eliminar</button>`}<button class="btn btn-primario" style="flex:1" data-ok>${nuevo ? 'Agregar' : 'Guardar'}</button>` });
  const q = (s) => sheet.el.querySelector(s), pinta = () => { q('.lis-muestra').style.color = l.c; q('[data-otro]').value = l.c; sheet.el.querySelectorAll('[data-tono]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tono.toLowerCase() === l.c.toLowerCase())); };
  pinta(); sheet.el.querySelectorAll('[data-tono]').forEach(b => b.onclick = () => { l.c = b.dataset.tono; vibrar(5); pinta(); }); q('[data-otro]').oninput = (e) => { l.c = e.target.value; pinta(); };
  q('[data-ok]').onclick = () => {
    l.nombre = q('#ln').value.trim(); if (!l.nombre) { toast('Escribe el nombre', { tipo: 'error' }); q('#ln').focus(); return; }
    if (A.listones.some((x, k) => k !== i && x.nombre.toLowerCase() === l.nombre.toLowerCase())) return toast('Ya tienes un color con ese nombre', { tipo: 'error' });
    if (nuevo) A.listones.push(l); else A.listones[i] = l; sheet.cerrar(); graba(nuevo ? 'Color agregado' : 'Color guardado');
  };
  q('[data-borra]')?.addEventListener('click', () => { if (l.activo && A.listones.filter(x => x.activo).length === 1) return toast('Deja al menos un color', { tipo: 'error' }); A.listones.splice(i, 1); sheet.cerrar(); graba('Color eliminado', { deshacer: true }); });
}

function nuevoProducto() {
  const n = { nombre: '', cat: 'pasteles', modelo: 'pastel-red-velvet' }, sueltas = store.get('recetas').filter(r => seVende(r) && !A.productos.some(p => p.receta === String(r.id)));
  const sheet = abrirSheet({
    alto: 'full', titulo: 'Agregar producto', contenido: `
      ${sueltas.length ? `<div class="campo"><label for="pr">Receta</label><select id="pr"><option value="">Sin receta</option>${sueltas.map(r => `<option value="${esc(r.id)}">${esc(r.nombre)}</option>`).join('')}</select></div>` : ''}
      <div class="campo"><label for="pn">Nombre</label><input id="pn" type="text" maxlength="32"></div>
      <div class="campo"><label for="pc">Vitrina</label><select id="pc">${CATEGORIAS.map(c => `<option value="${c.id}">${c.nombre}</option>`).join('')}</select></div>
      <p class="etq">¿A cuál se parece?</p><p class="muted" style="font-size:.85rem;margin:2px 0 10px">Usa ese dibujo y empieza con sus precios. Después los cambias.</p>
      <div class="pag-moldes">${Object.keys(MODELOS).map(m => `<button data-molde="${m}" aria-pressed="${m === n.modelo}" aria-label="${esc(MODELOS[m].disenos ? 'Galletas decoradas' : deFabrica(m).nombre)}">${MODELOS[m].disenos ? `<span class="dis-molde">${deFabrica(m).disenos.slice(0, 1).map(figura).join('')}</span>` : `<img src="${foto(m)}" alt="" loading="lazy">`}</button>`).join('')}</div>`,
    pie: '<button class="btn btn-primario btn-bloque" data-crea>Agregar</button>',
  });
  const q = (s) => sheet.el.querySelector(s);
  sheet.el.querySelectorAll('[data-molde]').forEach(b => b.onclick = () => { n.modelo = b.dataset.molde; sheet.el.querySelectorAll('[data-molde]').forEach(x => x.setAttribute('aria-pressed', x === b)); vibrar(5); });
  q('#pr')?.addEventListener('change', (e) => { const r = store.byId('recetas', e.target.value); if (r) q('#pn').value = r.nombre.trim().slice(0, 32); });
  q('[data-crea]').onclick = () => {
    n.nombre = q('#pn').value.trim(); if (!n.nombre) { toast('Escribe el nombre', { tipo: 'error' }); q('#pn').focus(); return; }
    const m = structuredClone(deFabrica(n.modelo)), id = nuevoId('p-'); delete m.temporada; if (m.disenos) m.disenos = [];
    const r = store.byId('recetas', q('#pr')?.value || '');
    if (r) { // empieza con lo que ya dice la receta
      const v = (k) => Number((r.presentaciones || []).find(x => Number(x.porciones) === k)?.precio) || 0, rinde = Number(r.rinde) || 1;
      if (m.entero && v(rinde)) { m.entero.precio = v(rinde); if (!m.entero.fijo && rinde > 1) m.entero.base = rinde; }
      if (m.pza && v(1)) m.pza.precio = v(1); if (m.pza?.lote && rinde > 1 && v(rinde)) { m.pza.lote = rinde; m.pza.precioLote = v(rinde); }
    }
    A.productos.push({ ...m, id, nombre: n.nombre, cat: q('#pc').value, desc: String(r?.descripcion || '').slice(0, 110), ...(r ? { receta: String(r.id) } : {}) }); graba(); sheet.cerrar(); pintar(); toast('Producto agregado'); editarProducto(id);
  };
}

// ---------------------------------------------------------------------
// Ubicación de la pastelería
// ---------------------------------------------------------------------
function ubicar() {
  return abrirMapa({ titulo: 'Tu pastelería', subtitulo: 'Mueve el mapa hasta que el punto quede en tu local', centro: [A.negocio.lat, A.negocio.lng], zoom: sinUbicar(A.negocio) ? 13 : 17,
    alElegir: (p) => { A.negocio.lat = p.lat; A.negocio.lng = p.lng; graba('Ubicación guardada'); } });
}
