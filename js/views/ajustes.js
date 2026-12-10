import { store } from '../core/store.js';
import * as nube from '../core/cloud.js';
import { esc, hoyISO, nuevoId } from '../core/format.js';
import { detectarProblemas } from '../core/calc.js';
import * as acc from '../core/actions.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, comprimirImagen, confirmar, descargarArchivo, toast, vacio } from '../ui/ui.js';
import { reemplazarRuta } from '../router.js';
import { PLANTILLAS, CONDICIONES_DEFAULT, desdePersonalizada, vistaMiniatura } from './cotizacion.js';
import { cabeceraVolver, activarVolver } from './comun.js';
import { estadoSync } from './sync.js';
import { abrirDetalleInsumo } from './stock.js';
import { abrirDetalleReceta } from './recetas.js';
import { aplicarTema } from '../tema.js';

const VERSION_APP = '2.2.1';

function abrirEditorPlantilla() {
  const t = { id: nuevoId('t'), nombre: '', imagen: null, acento: '#C9577A', saludo: '', oscuro: false };
  const sheet = abrirSheet({
    alto: 'full', titulo: 'Nueva plantilla', subtitulo: 'Sube una imagen de fondo y elige tu color',
    contenido: `
      <div class="campo"><label>Nombre</label><input data-n placeholder="Ej. Navidad 2026, Bautizo, Primavera"></div>
      <label class="btn btn-borde btn-bloque">${icon('camara', { size: 18 })}<span data-lbl>Elegir imagen de fondo</span><input type="file" accept="image/*" hidden data-img></label>
      <p class="tenue" style="font-size:.8rem;margin:8px 2px 0">Funciona mejor una imagen vertical y suave (texturas, flores, nieve…). Encima se pone un recuadro para que el texto se lea.</p>
      <div class="fila mt">
        <div class="campo" style="margin:0"><label>Color principal</label><input type="color" data-c value="#C9577A" style="height:48px;padding:4px"></div>
        <div class="campo" style="margin:0"><label>Fondo</label><select data-o><option value="0">Claro</option><option value="1">Oscuro</option></select></div>
      </div>
      <div class="campo mt"><label>Frase de despedida</label><input data-s placeholder="Ej. ¡Felices fiestas!"></div>
      <div class="seccion"><h2>Así se verá</h2></div>
      <div class="cot-preview" data-prev></div>`,
    pie: `<button class="btn btn-primario" data-ok>${icon('check', { size: 18 })}Guardar plantilla</button>`,
  });
  const q = (x) => sheet.el.querySelector(x);
  const vista = () => vistaMiniatura(q('[data-prev]'), desdePersonalizada({ ...t, nombre: t.nombre || 'Mi plantilla' }));
  q('[data-n]').oninput = (e) => { t.nombre = e.target.value; };
  q('[data-s]').oninput = (e) => { t.saludo = e.target.value; vista(); };
  q('[data-c]').oninput = (e) => { t.acento = e.target.value; vista(); };
  q('[data-o]').onchange = (e) => { t.oscuro = e.target.value === '1'; vista(); };
  q('[data-img]').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    t.imagen = await comprimirImagen(f, 1100, 0.8);
    q('[data-lbl]').textContent = 'Cambiar imagen';
    vista();
  };
  q('[data-ok]').onclick = () => {
    if (!t.nombre.trim()) { toast('Ponle un nombre a la plantilla', { tipo: 'error' }); return; }
    if (!t.imagen) { toast('Elige una imagen de fondo', { tipo: 'error' }); return; }
    store.setAjustes({ plantillas: [...(store.ajustes.plantillas || []), { ...t, nombre: t.nombre.trim() }] });
    toast('Plantilla guardada');
    sheet.cerrar();
  };
  requestAnimationFrame(vista);
}

function seccionPlantillas(a) {
  const todas = [...PLANTILLAS, ...(a.plantillas || []).map(desdePersonalizada)];
  const actual = a.plantilla || 'auto';
  return `<div class="seccion" id="plantillas"><h2>${icon('pdf', { size: 22 })}Plantillas de cotización</h2></div>
    <p class="muted" style="font-size:.85rem;margin:-4px 0 12px">La marcada se usa por defecto. Con <b>Según la fecha</b> se elige sola: Navidad en diciembre, Halloween a finales de octubre, San Valentín y Día de las Madres en sus fechas.</p>
    <div class="chips" style="margin:0 0 12px"><button class="chip ${actual === 'auto' ? 'activo' : ''}" data-pdef="auto">Según la fecha</button></div>
    <div class="plantillas-rejilla">
      ${todas.map(t => `<button class="plantilla-tarjeta ${actual === t.id ? 'activo' : ''}" data-pdef="${esc(t.id)}">
        <div class="cot-preview" data-mini="${esc(t.id)}"></div><b>${esc(t.nombre)}</b>
        ${t.propia ? `<span class="quitar" data-quitar="${esc(t.id)}" role="button" aria-label="Eliminar plantilla">${icon('basura', { size: 16 })}</span>` : ''}</button>`).join('')}
    </div>
    <button class="btn btn-borde btn-bloque mt" data-nueva-plantilla>${icon('plus', { size: 18 })}Crear plantilla con mi imagen</button>`;
}

function seccionNube() {
  const s = store.sync;
  if (!nube.nubeConfigurada()) {
    return `<div class="tarjeta">
      <div class="flex">${icon('nubeOff', { size: 26 })}<div><b>La nube no está activada</b><p class="muted" style="font-size:.85rem">Tus datos solo viven en este teléfono. Si lo pierdes o se borra el navegador, se pierden.</p></div></div>
      <p class="muted mt" style="font-size:.85rem">Sigue la guía <b>SETUP-NUBE.md</b> del proyecto (≈10 min, gratis) y pega aquí la configuración que te da Firebase:</p>
      <div class="campo mt"><textarea data-config placeholder='const firebaseConfig = { apiKey: "...", ... }' style="font-family:monospace;font-size:.8rem;min-height:120px"></textarea></div>
      <button class="btn btn-primario btn-bloque" data-guardar-config>${icon('nube', { size: 18 })}Activar nube</button>
    </div>`;
  }
  return `<div class="tarjeta">
    <div class="flex entre">${estadoSync()}</div>
    ${s.modo === 'nube' ? `<p class="mt">Sesión: <b>${esc(s.usuario || '')}</b></p>
      <p class="muted" style="font-size:.85rem">Cada cambio se guarda en la nube al instante. Si no hay internet, se guarda en el teléfono y se sube al volver la señal.</p>
      ${s.estado === 'error' ? `<div class="aviso rojo mt">${icon('alerta')}<div>${esc(s.error || 'Error de sincronización')}</div></div>` : ''}
      <button class="btn btn-borde btn-bloque mt" data-salir>${icon('salir', { size: 18 })}Cerrar sesión</button>`
      : `<p class="muted mt" style="font-size:.85rem">La nube está configurada pero no has iniciado sesión.</p>
      <button class="btn btn-primario btn-bloque mt" data-entrar>${icon('nube', { size: 18 })}Iniciar sesión</button>`}
    ${!nube.configDesdeArchivo() ? `<button class="btn btn-texto btn-bloque mt" data-quitar-config style="color:var(--tinta-3)">Quitar configuración de este teléfono</button>` : ''}
  </div>`;
}

export default {
  nav: 'inicio',
  live: true,
  render(el, params) {
    const a = store.ajustes;
    const problemas = detectarProblemas(store.state);
    el.innerHTML = `
      ${cabeceraVolver('Ajustes', { destino: '#/inicio' })}

      <div class="seccion"><h2>${icon('nube', { size: 22 })}Nube</h2></div>
      ${seccionNube()}

      <div class="seccion" id="revision"><h2>${icon('revisar', { size: 22 })}Revisión de datos ${problemas.length ? `<span class="contador">${problemas.length}</span>` : ''}</h2></div>
      ${problemas.length ? `<div class="lista">${problemas.map(p => `
        <div class="tarjeta" style="padding:14px">
          <div class="flex" style="align-items:flex-start">
            <span style="color:${p.nivel === 'alta' ? 'var(--rojo)' : 'var(--miel)'}">${icon('alerta', { size: 20 })}</span>
            <p style="flex:1;font-size:.9rem">${esc(p.texto)}</p></div>
          <div class="flex mt" style="justify-content:flex-end">
            <button class="btn btn-texto btn-chico" data-ok="${esc(p.id)}">Ya está bien</button>
            <button class="btn btn-suave btn-chico" data-ver="${esc(p.tipo)}:${esc(p.ref)}">Revisar ${icon('derecha', { size: 14 })}</button></div>
        </div>`).join('')}</div>`
        : `<div class="tarjeta">${vacio({ icono: 'check', titulo: 'Todo en orden', texto: 'No encontré precios faltantes, cantidades raras ni productos con pérdida.' })}</div>`}

      <div class="seccion"><h2>${icon('tienda', { size: 22 })}Negocio</h2></div>
      <div class="tarjeta">
        <div class="campo"><label>Nombre</label><input data-negocio value="${esc(a.negocio)}"></div>
        <div class="campo"><label>Ganancia que buscas sobre el costo (%)</label>
          <input type="number" inputmode="numeric" min="0" step="5" data-margen value="${a.margen ?? 70}">
          <span class="ayuda">Se usa para el “precio sugerido”. Con 70%, algo que cuesta $100 se sugiere a $170.</span></div>
        <div class="fila">
          <div class="campo"><label>WhatsApp del negocio</label><input type="tel" inputmode="tel" data-telneg value="${esc(a.telefonoNegocio || '')}" placeholder="Sale en la cotización"></div>
          <div class="campo"><label>Instagram</label><input data-insta value="${esc(a.instagram || '')}" placeholder="@dolce.vida"></div>
        </div>
        <div class="campo"><label>Condiciones en la cotización</label><textarea data-cond>${esc(a.condiciones || CONDICIONES_DEFAULT)}</textarea></div>
        <div class="campo"><label>Anticipo para apartar la fecha (%)</label>
          <input type="number" inputmode="numeric" min="0" max="100" step="5" data-antpct value="${a.anticipoPct ?? 50}"></div>
        <div class="campo"><label>Cómo te pagan</label><textarea data-pago placeholder="Transferencia BBVA&#10;CLABE 0123 4567 8901 2345 67&#10;A nombre de Ilse …&#10;o link de Mercado Pago">${esc(a.datosPago || '')}</textarea>
          <span class="ayuda">Se manda por WhatsApp cuando confirmas un pedido o una cotización. No aparece en el catálogo público.</span></div>
      </div>

      ${seccionPlantillas(a)}

      <div class="seccion"><h2>${icon('sol', { size: 22 })}Apariencia</h2></div>
      <div class="chips" style="margin:0">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([v, t]) => `<button class="chip ${a.tema === v ? 'activo' : ''}" data-tema="${v}">${t}</button>`).join('')}</div>

      <div class="seccion"><h2>${icon('descargar', { size: 22 })}Respaldo</h2></div>
      <div class="tarjeta">
        <p class="muted" style="font-size:.85rem">Descarga una copia de todo en un archivo. Sirve también para pasar datos de la versión anterior.</p>
        <div class="fila mt"><button class="btn btn-borde" data-descargar>${icon('descargar', { size: 18 })}Descargar</button>
          <label class="btn btn-borde">${icon('subir', { size: 18 })}Importar<input type="file" accept=".json,application/json" hidden data-importar></label></div>
      </div>

      <div class="seccion"><h2>${icon('telefono', { size: 22 })}Instalar en iPhone</h2></div>
      <div class="tarjeta"><ol style="padding-left:20px;font-size:.9rem;line-height:1.9" class="muted">
        <li>Abre la página en <b>Safari</b>.</li>
        <li>Toca el botón <b>Compartir</b> ${icon('compartir', { size: 16 })}.</li>
        <li>Elige <b>“Agregar a inicio”</b>.</li>
        <li>Ábrela desde el ícono: se verá como app, sin barras del navegador.</li></ol></div>

      <p class="tenue centro mt2" style="font-size:.75rem">Dolce.vida · versión ${VERSION_APP}</p>`;
    activarVolver(el);
    const q = (s) => el.querySelector(s);

    q('[data-guardar-config]')?.addEventListener('click', () => {
      try { nube.guardarConfigTexto(q('[data-config]').value); toast('Configuración guardada. Reiniciando…'); setTimeout(() => location.reload(), 900); } catch (e) { toast(e.message, { tipo: 'error' }); }
    });
    q('[data-salir]')?.addEventListener('click', async () => {
      if (await confirmar({ titulo: 'Cerrar sesión', mensaje: 'Tus datos quedan guardados en la nube.', ok: 'Cerrar sesión' })) nube.cerrarSesion();
    });
    q('[data-entrar]')?.addEventListener('click', () => { sessionStorage.removeItem('dolcevida_sin_nube'); location.reload(); });
    q('[data-quitar-config]')?.addEventListener('click', async () => {
      if (!(await confirmar({ titulo: 'Quitar nube', mensaje: 'Este teléfono dejará de sincronizar. Los datos en la nube no se borran.', ok: 'Quitar', peligro: true }))) return;
      nube.borrarConfigLocal(); location.reload();
    });

    el.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => acc.descartarRevision(b.dataset.ok));
    el.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => {
      const [tipo, ref] = b.dataset.ver.split(':');
      if (tipo === 'insumo') abrirDetalleInsumo(ref); else abrirDetalleReceta(ref);
    });

    q('[data-negocio]').addEventListener('change', (e) => { store.setAjustes({ negocio: e.target.value.trim() || 'Dolce.vida' }); toast('Guardado'); });
    q('[data-telneg]').addEventListener('change', (e) => { store.setAjustes({ telefonoNegocio: e.target.value.trim() }); toast('Guardado'); });
    q('[data-insta]').addEventListener('change', (e) => { store.setAjustes({ instagram: e.target.value.trim() }); toast('Guardado'); });
    q('[data-antpct]').addEventListener('change', (e) => { store.setAjustes({ anticipoPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }); toast('Guardado'); });
    q('[data-pago]').addEventListener('change', (e) => { store.setAjustes({ datosPago: e.target.value.trim() }); toast('Guardado'); });
    q('[data-cond]').addEventListener('change', (e) => { store.setAjustes({ condiciones: e.target.value.trim() }); toast('Guardado'); });
    el.querySelectorAll('[data-pdef]').forEach(b => b.onclick = (e) => {
      const quitar = e.target.closest('[data-quitar]');
      if (quitar) {
        e.stopPropagation();
        confirmar({ titulo: 'Eliminar plantilla', mensaje: 'Las cotizaciones ya enviadas no cambian.', ok: 'Eliminar', peligro: true }).then(ok => {
          if (!ok) return;
          const resto = (store.ajustes.plantillas || []).filter(t => t.id !== quitar.dataset.quitar);
          store.setAjustes({ plantillas: resto, plantilla: store.ajustes.plantilla === quitar.dataset.quitar ? 'auto' : store.ajustes.plantilla });
        });
        return;
      }
      store.setAjustes({ plantilla: b.dataset.pdef });
    });
    q('[data-nueva-plantilla]').onclick = abrirEditorPlantilla;
    requestAnimationFrame(() => {
      const todas = [...PLANTILLAS, ...(a.plantillas || []).map(desdePersonalizada)];
      el.querySelectorAll('[data-mini]').forEach(c => { const t = todas.find(x => x.id === c.dataset.mini); if (t) vistaMiniatura(c, t); });
    });
    q('[data-margen]').addEventListener('change', (e) => { store.setAjustes({ margen: Math.max(0, Number(e.target.value) || 0) }); toast('Guardado'); });
    el.querySelectorAll('[data-tema]').forEach(b => b.onclick = () => { store.setAjustes({ tema: b.dataset.tema }); aplicarTema(); });

    q('[data-descargar]').onclick = () => {
      descargarArchivo(`respaldo_dolcevida_${hoyISO()}.json`, JSON.stringify(store.exportar(), null, 1));
      toast('Respaldo descargado');
    };
    q('[data-importar]').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        const ok = await confirmar({
          titulo: 'Importar respaldo',
          mensaje: `Esto <b>reemplaza todos</b> los datos actuales${store.nubeActiva ? ' (también en la nube)' : ''} por los del archivo. Te recomiendo descargar un respaldo antes.`,
          ok: 'Reemplazar', peligro: true,
        });
        if (!ok) return;
        await store.reemplazarTodo(obj);
        toast('Respaldo importado');
      } catch (err) {
        toast(err.message || 'Archivo no válido', { tipo: 'error' });
      } finally { e.target.value = ''; }
    });

    if (params[0] === 'revision' || params[0] === 'plantillas') setTimeout(() => q('#' + params[0])?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 160);
    if (params[0] === 'plantillas') { reemplazarRuta('#/ajustes'); setTimeout(abrirEditorPlantilla, 500); }
    // Tras la primera migración, abrir revisión una sola vez
    if (params[0] === 'revision') store.migradoAhora = false;
  },
};
