// Catálogo para clientes:
//  · Imagen/PDF con fotos y precios (funciona sin nube, para mandar por WhatsApp)
//  · Página en línea donde el cliente arma su pedido (requiere la nube)
//  · Las solicitudes que llegan desde ahí se atienden en Pedidos (solicitudes.js)
import { store } from '../core/store.js';
import * as nube from '../core/cloud.js';
import { dinero, esc, fechaAmigable } from '../core/format.js';
import { mapa } from '../core/calc.js';
import { alergenosDe } from '../core/analitica.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, copiarTexto, descargarArchivo, toast } from '../ui/ui.js';
import { DOC_ACCESO, DOC_PAGINA } from '../core/pagina.js';
import { compartirPagina } from './pagina.js';
import { paginaPublicada, seVende } from '../core/conexion.js';
import { capturarHTML, pdfDeCanvas } from './cotizacion.js';

const DEGRADADOS = ['#F3A3BA,#D0688A', '#C9B3F0,#9B7FD1', '#FFC7A8,#E8907A', '#A8DCC2,#5FAE86', '#F6D28B,#E09A35', '#F7B6D2,#C77DB5'];

/** Productos que se muestran a clientes */
export function productosCatalogo() {
  const insumos = mapa(store.get('insumos'));
  return store.get('recetas')
    .filter(r => seVende(r) && (r.presentaciones || []).some(p => p.precio > 0))
    .sort((a, b) => (b.foto ? 1 : 0) - (a.foto ? 1 : 0) || a.nombre.localeCompare(b.nombre))
    .map((r, i) => ({
      id: String(r.id), nombre: r.nombre.trim(), descripcion: r.descripcion || '', foto: r.foto || null, orden: i,
      alergenos: alergenosDe(r, insumos),
      presentaciones: r.presentaciones.filter(p => p.precio > 0).map(p => ({ id: p.id, nombre: p.nombre, precio: p.precio })),
    }));
}

// ---------------------------------------------------------------------
// Imagen del catálogo (menú)
// ---------------------------------------------------------------------
function htmlMenu(productos, a) {
  const serif = "'Cormorant Garamond',Georgia,serif";
  const contacto = [a.telefonoNegocio ? `WhatsApp ${esc(a.telefonoNegocio)}` : '', a.instagram ? esc(a.instagram.startsWith('@') ? a.instagram : '@' + a.instagram) : ''].filter(Boolean).join('&nbsp;&nbsp;·&nbsp;&nbsp;');
  return `<div style="width:794px;background:#FFF7F9;color:#4A2C37;font-family:Nunito,Arial,sans-serif;padding:0 0 40px">
    <div style="background:#F7C9D6;padding:44px 56px 34px;display:flex;align-items:center;gap:24px">
      <img src="img/logo-600.jpg" style="width:110px;height:110px;border-radius:50%;object-fit:cover;border:5px solid #fff">
      <div style="flex:1"><div style="font-family:${serif};font-size:50px;font-weight:600;line-height:1">${esc(a.negocio || 'Dolce.vida')}</div>
        <div style="font-family:${serif};font-style:italic;font-size:24px;margin-top:6px">Nuestro menú</div></div>
    </div>
    <svg width="794" height="16" style="display:block">${Array.from({ length: 30 }, (_, i) => `<circle cx="${i * 28}" cy="0" r="14" fill="#F7C9D6"/>`).join('')}</svg>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:22px;padding:22px 48px 0">
      ${productos.map((p, i) => `<div style="background:#fff;border-radius:22px;overflow:hidden;box-shadow:0 6px 20px rgba(201,87,122,.12)">
        ${p.foto ? `<img src="${p.foto}" style="width:100%;height:200px;object-fit:cover;display:block">`
          : `<div style="height:120px;background:linear-gradient(135deg,${DEGRADADOS[i % DEGRADADOS.length]});display:flex;align-items:center;justify-content:center;font-family:${serif};font-style:italic;font-size:56px;color:#fff">${esc(p.nombre.charAt(0))}</div>`}
        <div style="padding:16px 18px 18px">
          <div style="font-family:${serif};font-size:27px;font-weight:700;line-height:1.05">${esc(p.nombre)}</div>
          ${p.descripcion ? `<div style="font-size:13px;color:#8E6B77;margin-top:6px;line-height:1.45">${esc(p.descripcion)}</div>` : ''}
          <div style="margin-top:12px">${p.presentaciones.map(pr => `<div style="display:flex;align-items:baseline;gap:8px;font-size:14px;padding:4px 0">
            <span>${esc(pr.nombre)}</span><span style="flex:1;border-bottom:1.5px dotted #E8B9C7;transform:translateY(-4px)"></span><b style="font-size:16px">${dinero(pr.precio)}</b></div>`).join('')}</div>
        </div></div>`).join('')}
    </div>
    <div style="text-align:center;margin-top:34px;font-family:${serif};font-style:italic;font-size:26px;color:#C9577A">Pedidos con anticipación · hecho en casa</div>
    ${contacto ? `<div style="text-align:center;margin-top:8px;font-size:14px;color:#8E6B77">${contacto}</div>` : ''}
  </div>`;
}

// ---------------------------------------------------------------------
// Enlace público
// ---------------------------------------------------------------------
const b64url = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function enlaceCatalogo() {
  const base = new URL('catalogo.html', location.href);
  base.hash = '';
  // Si la configuración solo está en este teléfono, va dentro del enlace (no es secreta)
  if (!nube.configDesdeArchivo()) base.hash = `c=${b64url(JSON.stringify(nube.obtenerConfig()))}`;
  return base.toString();
}

async function publicar() {
  const productos = productosCatalogo();
  const a = store.ajustes;
  const info = { id: '_info', negocio: a.negocio || 'Dolce.vida', telefono: a.telefonoNegocio || '', instagram: a.instagram || '', condiciones: a.condiciones || '', anticipoPct: a.anticipoPct ?? 50, actualizado: Date.now() };
  await nube.reemplazarTodo({ catalogo: [info, ...productos] }, ['catalogo'], [DOC_PAGINA, DOC_ACCESO]);
  store.setAjustes({ catalogoPublicado: Date.now() });
}

export function abrirCatalogo() {
  const productos = productosCatalogo();
  const enNube = store.nubeActiva;
  const a = store.ajustes;
  const sheet = abrirSheet({
    alto: 'full', titulo: 'Catálogo para clientes', subtitulo: `${productos.length} productos con precio`,
    contenido: `
      <div class="seccion" style="margin-top:0"><h2>${icon('tienda', { size: 22 })}Tu página</h2></div>
      <div class="tarjeta"><p style="font-size:.9rem">La pastelería en 3D: tus clientes eligen, ven el precio con envío y te mandan su solicitud.</p>
        <div class="fila mt"><button class="btn btn-primario" data-mipagina>${icon('editar', { size: 18 })}Editar</button>${paginaPublicada() ? `<button class="btn btn-borde" data-comparte-pagina>${icon('compartir', { size: 18 })}Compartir</button>` : ''}</div></div>

      <details class="mt"><summary class="etq" style="padding:10px 2px;cursor:pointer">Catálogo sencillo, sin 3D</summary>
      ${enNube ? `<div class="tarjeta">
          <p style="font-size:.9rem">Tus clientes abren el enlace, ven fotos y precios, arman su pedido y te llega aquí como solicitud.</p>
          <p class="tenue mt" style="font-size:.8rem">${a.catalogoPublicado ? `Última actualización: ${esc(fechaAmigable(new Date(a.catalogoPublicado).toISOString().slice(0, 10)))}. Vuelve a publicar cuando cambies fotos o precios.` : 'Aún no lo publicas.'}</p>
          <button class="btn btn-primario btn-bloque mt" data-publicar>${icon('subir', { size: 18 })}${a.catalogoPublicado ? 'Actualizar catálogo' : 'Publicar catálogo'}</button>
          ${a.catalogoPublicado ? `<div class="rejilla mt" style="grid-template-columns:1fr 1fr">
            <button class="btn btn-borde" data-copiar>${icon('copiar', { size: 18 })}Copiar enlace</button>
            <button class="btn btn-borde" data-compartir-enlace>${icon('compartir', { size: 18 })}Compartir</button></div>` : ''}
        </div>`
        : `<div class="aviso">${icon('nubeOff')}<div><b>Necesita la nube</b>Para que tus clientes vean el catálogo desde su teléfono y te manden pedidos, primero activa la nube en Ajustes. Mientras, puedes mandar el menú como imagen.</div></div>`}
      </details>

      <div class="seccion"><h2>${icon('compartir', { size: 22 })}Como imagen</h2></div>
      <p class="muted" style="font-size:.85rem;margin:-4px 0 10px">Para mandarlo por WhatsApp o subirlo a tus historias. Funciona sin internet.</p>
      <div class="cot-preview" data-prev></div>
      ${productos.some(p => !p.foto) ? `<p class="tenue mt" style="font-size:.8rem">${productos.filter(p => !p.foto).length} productos aún no tienen foto. Agrégala desde el detalle de cada receta.</p>` : ''}`,
    pie: `<div class="cot-acciones" style="grid-template-columns:1fr 1fr">
      <button class="btn btn-borde" data-pdf>${icon('pdf', { size: 18 })}PDF</button>
      <button class="btn btn-primario" data-img>${icon('compartir', { size: 18 })}Compartir imagen</button></div>`,
  });
  const q = (s) => sheet.el.querySelector(s);
  q('[data-mipagina]').onclick = () => { sheet.cerrar(); location.hash = '#/pagina'; };
  q('[data-comparte-pagina]')?.addEventListener('click', compartirPagina);
  requestAnimationFrame(() => {
    const caja = q('[data-prev]');
    caja.innerHTML = `<div class="cot-escala">${htmlMenu(productos, a)}</div>`;
    const k = caja.clientWidth / 794;
    caja.firstElementChild.style.transform = `scale(${k})`;
    caja.style.height = `${caja.firstElementChild.firstElementChild.offsetHeight * k}px`;
  });
  const ocupado = async (btn, fn) => {
    const html = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="girando"></span>';
    try { await fn(); } catch (e) { console.error(e); toast(e.message?.includes('permission') ? 'La nube no dio permiso. Revisa las reglas de Firestore (SETUP-NUBE.md).' : 'No se pudo completar. Revisa tu conexión e intenta otra vez.', { tipo: 'error' }); }
    btn.disabled = false; btn.innerHTML = html;
  };
  q('[data-img]').onclick = (e) => ocupado(e.currentTarget, async () => {
    const canvas = await capturarHTML(htmlMenu(productos, a), { fondo: '#FFF7F9' });
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));
    const archivo = new File([blob], 'Menu_DolceVida.jpg', { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [archivo] })) { try { await navigator.share({ files: [archivo], title: 'Menú' }); return; } catch (err) { if (err.name === 'AbortError') return; } }
    descargarArchivo(archivo.name, blob, 'image/jpeg');
  });
  q('[data-pdf]').onclick = (e) => ocupado(e.currentTarget, async () => pdfDeCanvas([await capturarHTML(htmlMenu(productos, a), { fondo: '#FFF7F9' })], 'Menu_DolceVida.pdf'));
  q('[data-publicar]')?.addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    await publicar();
    toast('¡Catálogo publicado!');
    sheet.cerrar(); abrirCatalogo();
  }));
  q('[data-copiar]')?.addEventListener('click', async () => { await copiarTexto(enlaceCatalogo()); toast('Enlace copiado'); });
  q('[data-compartir-enlace]')?.addEventListener('click', async () => {
    const url = enlaceCatalogo();
    if (navigator.share) { try { await navigator.share({ title: a.negocio || 'Dolce.vida', text: '¡Mira nuestro menú y haz tu pedido! 🎀', url }); return; } catch { /* cancelado */ } }
    await copiarTexto(url); toast('Enlace copiado');
  });
}
