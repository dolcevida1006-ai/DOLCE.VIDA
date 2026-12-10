// Catálogo para clientes:
//  · Imagen/PDF con fotos y precios (funciona sin nube, para mandar por WhatsApp)
//  · Página en línea donde el cliente arma su pedido (requiere la nube)
//  · Solicitudes que llegan desde esa página → se convierten en cotización
import { store } from '../core/store.js';
import * as nube from '../core/cloud.js';
import { dinero, esc, fechaAmigable, hoyISO, nuevoId } from '../core/format.js';
import { mapa } from '../core/calc.js';
import { alergenosDe } from '../core/analitica.js';
import * as acc from '../core/actions.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, confirmar, copiarTexto, descargarArchivo, toast } from '../ui/ui.js';
import { abrirWhatsApp, capturarHTML, pdfDeCanvas, textoPedido } from './cotizacion.js';

const DEGRADADOS = ['#F3A3BA,#D0688A', '#C9B3F0,#9B7FD1', '#FFC7A8,#E8907A', '#A8DCC2,#5FAE86', '#F6D28B,#E09A35', '#F7B6D2,#C77DB5'];

/** Productos que se muestran a clientes */
export function productosCatalogo() {
  const insumos = mapa(store.get('insumos'));
  return store.get('recetas')
    .filter(r => r.activa !== false && r.enCatalogo !== false && (r.presentaciones || []).some(p => p.precio > 0))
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
  await nube.reemplazarTodo({ catalogo: [info, ...productos] }, ['catalogo']);
  store.setAjustes({ catalogoPublicado: Date.now() });
}

export function abrirCatalogo() {
  const productos = productosCatalogo();
  const enNube = store.nubeActiva;
  const a = store.ajustes;
  const sheet = abrirSheet({
    alto: 'full', titulo: 'Catálogo para clientes', subtitulo: `${productos.length} productos con precio`,
    contenido: `
      <div class="seccion" style="margin-top:0"><h2>${icon('enlace', { size: 22 })}En línea</h2></div>
      ${enNube ? `<div class="tarjeta">
          <p style="font-size:.9rem">Tus clientes abren el enlace, ven fotos y precios, arman su pedido y te llega aquí como solicitud.</p>
          <p class="tenue mt" style="font-size:.8rem">${a.catalogoPublicado ? `Última actualización: ${esc(fechaAmigable(new Date(a.catalogoPublicado).toISOString().slice(0, 10)))}. Vuelve a publicar cuando cambies fotos o precios.` : 'Aún no lo publicas.'}</p>
          <button class="btn btn-primario btn-bloque mt" data-publicar>${icon('subir', { size: 18 })}${a.catalogoPublicado ? 'Actualizar catálogo' : 'Publicar catálogo'}</button>
          ${a.catalogoPublicado ? `<div class="rejilla mt" style="grid-template-columns:1fr 1fr">
            <button class="btn btn-borde" data-copiar>${icon('copiar', { size: 18 })}Copiar enlace</button>
            <button class="btn btn-borde" data-compartir-enlace>${icon('compartir', { size: 18 })}Compartir</button></div>` : ''}
        </div>`
        : `<div class="aviso">${icon('nubeOff')}<div><b>Necesita la nube</b>Para que tus clientes vean el catálogo desde su teléfono y te manden pedidos, primero activa la nube en Ajustes. Mientras, puedes mandar el menú como imagen.</div></div>`}

      <div class="seccion"><h2>${icon('compartir', { size: 22 })}Como imagen</h2></div>
      <p class="muted" style="font-size:.85rem;margin:-4px 0 10px">Para mandarlo por WhatsApp o subirlo a tus historias. Funciona sin internet.</p>
      <div class="cot-preview" data-prev></div>
      ${productos.some(p => !p.foto) ? `<p class="tenue mt" style="font-size:.8rem">${productos.filter(p => !p.foto).length} productos aún no tienen foto. Agrégala desde el detalle de cada receta.</p>` : ''}`,
    pie: `<div class="cot-acciones" style="grid-template-columns:1fr 1fr">
      <button class="btn btn-borde" data-pdf>${icon('pdf', { size: 18 })}PDF</button>
      <button class="btn btn-primario" data-img>${icon('compartir', { size: 18 })}Compartir imagen</button></div>`,
  });
  const q = (s) => sheet.el.querySelector(s);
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

// ---------------------------------------------------------------------
// Solicitudes que llegan del catálogo
// ---------------------------------------------------------------------
export function abrirSolicitudes() {
  let off = null;
  const sheet = abrirSheet({ alto: 'full', titulo: 'Pedidos desde el catálogo', contenido: '<div data-c></div>', onClose: () => off?.() });
  const pintar = () => {
    const lista = store.solicitudes || [];
    if (!lista.length) { sheet.cerrar(); return; }
    sheet.cuerpo.querySelector('[data-c]').innerHTML = lista.map(s => {
      const total = (s.items || []).reduce((a, it) => a + it.cantidad * it.precio, 0);
      return `<div class="tarjeta mb">
        <div class="flex entre"><b style="font-size:1.05rem">${esc(s.nombre)}</b><span class="tenue" style="font-size:.78rem">${esc(new Date(s.creado).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}</span></div>
        <p class="muted" style="font-size:.85rem">${s.telefono ? `📱 ${esc(s.telefono)} · ` : ''}para el ${esc(fechaAmigable(s.fecha || hoyISO()))}</p>
        <div class="mt">${(s.items || []).map(it => `<div class="flex entre" style="font-size:.9rem;padding:3px 0"><span>${it.cantidad} × ${esc(it.nombre)} <span class="tenue">· ${esc(it.presentacion)}</span></span><b>${dinero(it.cantidad * it.precio)}</b></div>`).join('')}</div>
        ${s.notas ? `<div class="aviso rosa mt" style="font-size:.85rem">${icon('pedidos')}<div>${esc(s.notas)}</div></div>` : ''}
        <div class="flex entre mt"><span class="tenue">Total</span><b style="font-size:1.1rem">${dinero(total)}</b></div>
        <div class="rejilla mt" style="grid-template-columns:auto 1fr">
          <button class="btn btn-texto" data-descartar="${esc(s.id)}" aria-label="Descartar">${icon('basura', { size: 18 })}</button>
          <button class="btn btn-primario" data-aceptar="${esc(s.id)}">${icon('whatsapp', { size: 18 })}Aceptar y pedir anticipo</button></div>
        <p class="tenue" style="font-size:.75rem;margin-top:6px">Se crea la cotización y se abre WhatsApp con el total, el anticipo y tus datos de pago. Cuando te pague, registra el anticipo en el pedido y confírmalo.</p>
      </div>`;
    }).join('');
    const buscar = (id) => lista.find(x => x.id === id);
    sheet.cuerpo.querySelectorAll('[data-aceptar]').forEach(b => b.onclick = async () => {
      const s = buscar(b.dataset.aceptar);
      // El precio siempre sale de tus recetas (no del que mandó el navegador del cliente)
      const items = (s.items || []).map(it => {
        const r = store.byId('recetas', it.recetaId);
        const pres = r?.presentaciones?.find(p => p.id === it.presentacionId);
        return r && pres ? { id: nuevoId('it'), recetaId: r.id, presentacionId: pres.id, nombre: r.nombre, presentacion: pres.nombre, cantidad: Math.max(1, Math.round(Number(it.cantidad) || 1)), precio: pres.precio } : null;
      }).filter(Boolean);
      if (!items.length) { toast('Esos productos ya no existen en tus recetas', { tipo: 'error' }); return; }
      const p = acc.guardarPedido({ cliente: s.nombre, items, fecha: s.fecha || hoyISO(), hora: s.hora || '12:00', notas: s.notas || '', estado: 'Cotización' }, { telefono: s.telefono });
      // WhatsApp se abre antes de esperar a la nube: iPhone bloquea ventanas que no salen directo del toque
      if (s.telefono) abrirWhatsApp(s.telefono, textoPedido(p));
      await nube.borrar('solicitudes', s.id).catch(() => {});
      toast(`Cotización creada para ${s.nombre}`);
      sheet.cerrar();
      location.hash = `#/pedido/${encodeURIComponent(p.id)}`;
    });
    sheet.cuerpo.querySelectorAll('[data-descartar]').forEach(b => b.onclick = async () => {
      if (!(await confirmar({ titulo: 'Descartar solicitud', mensaje: 'Se borrará este pedido del catálogo.', ok: 'Descartar', peligro: true }))) return;
      await nube.borrar('solicitudes', b.dataset.descartar).catch(() => toast('No se pudo borrar. Revisa tu conexión.', { tipo: 'error' }));
    });
  };
  pintar();
  off = store.on((m) => { if (m.col === 'solicitudes') pintar(); });
}

