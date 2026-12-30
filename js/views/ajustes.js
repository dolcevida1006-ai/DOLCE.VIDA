import { store } from '../core/store.js';
import * as nube from '../core/cloud.js';
import { esc, hoyISO, nuevoId, telefonoCorto } from '../core/format.js';
import { detectarProblemas } from '../core/calc.js';
import * as acc from '../core/actions.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, comprimirImagen, confirmar, copiarTexto, descargarArchivo, toast, vacio } from '../ui/ui.js';
import { reemplazarRuta } from '../router.js';
import { PLANTILLAS, CONDICIONES_DEFAULT, desdePersonalizada, vistaMiniatura } from './cotizacion.js';
import { cabeceraVolver, activarVolver } from './comun.js';
import { estadoSync } from './sync.js';
import { abrirDetalleInsumo } from './stock.js';
import { abrirDetalleReceta } from './recetas.js';
import { aplicarTema } from '../tema.js';

const VERSION_APP = '2.8.1';

// Abre Canva con un diseño en blanco de la medida exacta (1588 × 2246 px)
export const CANVA_PLANTILLA = 'https://www.canva.com/design?create=true&width=1588&height=2246&units=px';

const INSTRUCCIONES_IA = `Diseña un fondo para la cotización de una pastelería casera llamada Dolce.vida.
Medidas exactas: 1588 × 2246 px (A4 vertical), formato JPG o PNG.

Zonas (la app escribe encima, así que esas partes deben quedar limpias):
• Encabezado, de 0 a 500 px de alto: la app pone a la izquierda el logo (círculo de 264 px centrado en x 244, y 250), al centro el nombre del negocio y a la derecha la palabra "Cotización". Usa un fondo suave o una banda de color; decora solo las orillas.
• Recuadro de contenido: x 80, y 552, de 1428 × 1614 px con esquinas redondeadas de 56 px. La app pone ahí un recuadro blanco con los productos y el total: no pongas nada importante debajo.
• Lo demás (margen de 80 px alrededor del recuadro y el fondo) es zona libre para decorar: flores, listones, esquinas, texturas.

Estilo: [describe aquí la temporada o el evento, por ejemplo "Navidad, tonos rojo y dorado, acuarela"].
Sin texto escrito en la imagen.`;

async function descargarGuia() {
  const img = new Image();
  img.src = 'img/guia-cotizacion.svg';
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 1588; c.height = 2246;
  c.getContext('2d').drawImage(img, 0, 0, 1588, 2246);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const archivo = new File([blob], 'Guia_cotizacion_DolceVida.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [archivo] })) { try { await navigator.share({ files: [archivo] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  descargarArchivo(archivo.name, blob, 'image/png');
}

function abrirEditorPlantilla() {
  const t = { id: nuevoId('t'), nombre: '', imagen: null, acento: '#C9577A', saludo: '', oscuro: false, encabezadoPropio: false, recuadroPropio: false };
  const sheet = abrirSheet({
    alto: 'full', titulo: 'Nueva plantilla', subtitulo: 'Tu propio diseño de fondo para las cotizaciones',
    contenido: `
      <details class="tarjeta guia-plantilla">
        <summary>${icon('regla', { size: 18 })}<b>Medidas para tu diseño</b></summary>
        <ul>
          <li>Tamaño: <b>1588 × 2246 px</b> (A4 vertical), JPG o PNG.</li>
          <li><b>Arriba (0 a 500 px)</b> la app escribe el logo, el nombre y "Cotización": deja ese espacio suave.</li>
          <li><b>Al centro</b> va un recuadro blanco de 1428 × 1614 px (empieza en x 80, y 552) con los productos y el total.</li>
          <li>El margen de 80 px alrededor es para decorar: flores, listones, esquinas.</li>
        </ul>
        <div class="rejilla mt" style="grid-template-columns:1fr 1fr">
          <button class="btn btn-borde btn-chico" data-guia>${icon('descargar', { size: 16 })}Guía en imagen</button>
          <button class="btn btn-borde btn-chico" data-ia>${icon('copiar', { size: 16 })}Texto para una IA</button>
        </div>
        ${CANVA_PLANTILLA ? `<a class="btn btn-suave btn-bloque mt" href="${CANVA_PLANTILLA}" target="_blank" rel="noopener">${icon('enlace', { size: 16 })}Crear diseño en Canva (medida exacta)</a>` : ''}
        <ol class="pasos-canva">
          <li>En Canva, abre <b>Subidos</b> y pon la imagen <b>guia-cotizacion</b> (o la “Guía en imagen” de arriba) ocupando toda la hoja.</li>
          <li>Decora alrededor del recuadro y en las orillas del encabezado.</li>
          <li>Borra la guía y descarga en <b>PNG</b>. Súbelo aquí abajo.</li>
        </ol>
      </details>
      <div class="campo mt"><label>Nombre</label><input data-n placeholder="Ej. Navidad 2026, Bautizo, Primavera"></div>
      <label class="btn btn-borde btn-bloque">${icon('camara', { size: 18 })}<span data-lbl>Elegir imagen de fondo</span><input type="file" accept="image/*" hidden data-img></label>
      <p class="tenue" data-aviso-medida style="font-size:.8rem;margin:8px 2px 0"></p>
      <div class="fila mt">
        <div class="campo" style="margin:0"><label>Color principal</label><input type="color" data-c value="#C9577A" style="height:48px;padding:4px"></div>
        <div class="campo" style="margin:0"><label>Letras</label><select data-o><option value="0">Oscuras (fondo claro)</option><option value="1">Claras (fondo oscuro)</option></select></div>
      </div>
      <label class="interruptor-fila mt"><input type="checkbox" data-encab><span>Mi diseño ya trae el logo y el nombre</span></label>
      <label class="interruptor-fila"><input type="checkbox" data-recuadro><span>Mi diseño ya trae el recuadro para el texto</span></label>
      <div class="campo mt"><label>Frase de despedida</label><input data-s placeholder="Ej. ¡Felices fiestas!"></div>
      <div class="seccion"><h2>Así se verá</h2></div>
      <div class="cot-preview" data-prev></div>`,
    pie: `<button class="btn btn-primario" data-ok>${icon('check', { size: 18 })}Guardar plantilla</button>`,
  });
  const q = (x) => sheet.el.querySelector(x);
  const vista = () => vistaMiniatura(q('[data-prev]'), desdePersonalizada({ ...t, nombre: t.nombre || 'Mi plantilla' }));
  q('[data-guia]').onclick = () => descargarGuia().catch(() => toast('No se pudo crear la guía', { tipo: 'error' }));
  q('[data-ia]').onclick = async () => { await copiarTexto(INSTRUCCIONES_IA); toast('Instrucciones copiadas: pégalas en ChatGPT, Gemini o Canva IA'); };
  q('[data-n]').oninput = (e) => { t.nombre = e.target.value; };
  q('[data-s]').oninput = (e) => { t.saludo = e.target.value; vista(); };
  q('[data-c]').oninput = (e) => { t.acento = e.target.value; vista(); };
  q('[data-o]').onchange = (e) => { t.oscuro = e.target.value === '1'; vista(); };
  q('[data-encab]').onchange = (e) => { t.encabezadoPropio = e.target.checked; vista(); };
  q('[data-recuadro]').onchange = (e) => { t.recuadroPropio = e.target.checked; vista(); };
  q('[data-img]').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    t.imagen = await comprimirImagen(f, 1600, 0.78);
    q('[data-lbl]').textContent = 'Cambiar imagen';
    // Avisa si la imagen no es vertical A4 (se recortaría)
    const im = new Image(); im.src = t.imagen; await im.decode();
    const proporcion = im.naturalHeight / im.naturalWidth;
    q('[data-aviso-medida]').textContent = Math.abs(proporcion - 2246 / 1588) > 0.05
      ? `Tu imagen mide ${im.naturalWidth} × ${im.naturalHeight}: no es A4 vertical, así que se recortará un poco. Lo ideal es 1588 × 2246 px.`
      : '✓ Medidas correctas.';
    vista();
  };
  q('[data-ok]').onclick = () => {
    if (!t.nombre.trim()) { toast('Ponle un nombre a la plantilla', { tipo: 'error' }); return; }
    if (!t.imagen) { toast('Elige una imagen de fondo', { tipo: 'error' }); return; }
    store.upsert('plantillas', { ...t, nombre: t.nombre.trim() });
    toast('Plantilla guardada');
    sheet.cerrar();
  };
  requestAnimationFrame(vista);
}

function seccionPlantillas(a) {
  const todas = [...PLANTILLAS, ...store.get('plantillas').map(desdePersonalizada)];
  const actual = a.plantilla || 'auto';
  return `<div class="seccion" id="plantillas"><h2>${icon('pdf', { size: 22 })}Plantillas de cotización</h2></div>
    <p class="muted" style="font-size:.85rem;margin:-4px 0 12px">La marcada se usa por defecto. Con <b>Según la fecha</b> se elige sola: Navidad en diciembre, Halloween en octubre, y Día de Muertos, San Valentín, Día del Niño, Día de las Madres y Fiestas Patrias en sus fechas.</p>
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

      <button class="tarjeta tocable pag-mapa mt" data-pagina>${icon('tienda', { size: 24 })}<span><b>Mi página de clientes</b><small>Productos, precios, envíos y fechas</small></span>${icon('derecha', { size: 18 })}</button>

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

    q('[data-pagina]').onclick = () => { location.hash = '#/pagina'; };
    q('[data-negocio]').addEventListener('change', (e) => { store.setAjustes({ negocio: e.target.value.trim() || 'Dolce.vida' }); toast('Guardado'); });
    q('[data-telneg]').addEventListener('change', (e) => { e.target.value = telefonoCorto(e.target.value); store.setAjustes({ telefonoNegocio: e.target.value }); toast('Guardado'); });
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
          store.remove('plantillas', quitar.dataset.quitar);
          store.setAjustes({ plantilla: store.ajustes.plantilla === quitar.dataset.quitar ? 'auto' : store.ajustes.plantilla });
        });
        return;
      }
      store.setAjustes({ plantilla: b.dataset.pdef });
    });
    q('[data-nueva-plantilla]').onclick = abrirEditorPlantilla;
    requestAnimationFrame(() => {
      const todas = [...PLANTILLAS, ...store.get('plantillas').map(desdePersonalizada)];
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
