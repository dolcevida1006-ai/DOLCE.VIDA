// Cotizaciones: hoja de papelería con plantillas de temporada, PDF, imagen y WhatsApp.
import { store } from '../core/store.js';
import { dinero, esc, fechaLarga, fechaLocal, hora12, hoyISO, telefonoWhatsApp } from '../core/format.js';
import { pagadoPedido, saldoPedido } from '../core/calc.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, cargarScript, descargarArchivo, toast } from '../ui/ui.js';

const HTML2PDF = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
const ANCHO = 794; // A4 a 96 ppp
const ALTO = 1000; // alto mínimo; crece si hay muchos productos
// Plantillas con imagen propia: hoja A4 exacta (en el diseño: 1588 × 2246 px, ver img/guia-cotizacion.svg)
export const ALTO_A4 = 1123;

export const CONDICIONES_DEFAULT = 'Para apartar tu fecha se pide un anticipo del 50%. Precios válidos por 7 días.';

const lineaItem = (it) => `${it.nombre}${it.presentacion && it.presentacion !== 'Completo' ? ` · ${it.presentacion}` : ''}`;

// ---------------------------------------------------------------------
// Texto para WhatsApp
// ---------------------------------------------------------------------
export function textoPedido(p, { tipo = 'cotizacion' } = {}) {
  const negocio = store.ajustes.negocio || 'Dolce.vida';
  const lineas = (p.items || []).map(it => `• ${it.cantidad} × ${lineaItem(it)} — ${dinero(it.cantidad * it.precio)}`).join('\n');
  const pagado = pagadoPedido(p);
  const cab = tipo === 'recordatorio'
    ? `¡Hola ${p.cliente}! 🎀 Te recordamos tu pedido de ${negocio}:`
    : `¡Hola ${p.cliente}! 🎀 Esta es tu cotización de ${negocio}:`;
  return [
    cab, '',
    lineas, '',
    `*Total: ${dinero(p.total)}*`,
    pagado > 0 ? `Anticipo recibido: ${dinero(pagado)}\nResta: ${dinero(saldoPedido(p))}` : '',
    `📅 Entrega: ${fechaLarga(p.fecha)}${p.hora ? `, ${hora12(p.hora)}` : ''}`,
    p.notas ? `📝 ${p.notas}` : '',
    pagado <= 0 && tipo === 'cotizacion' ? textoAnticipo(p.total) : '',
    '', '¡Gracias por tu preferencia! ✨',
  ].filter(x => x !== '').join('\n').replace(/\n\n\n+/g, '\n\n');
}

/** "Para apartar tu fecha: anticipo de $X" + datos de pago (si están en Ajustes) */
export function textoAnticipo(total) {
  const a = store.ajustes;
  const pct = a.anticipoPct ?? 50;
  if (!(pct > 0) || !(total > 0)) return '';
  const monto = Math.ceil((total * pct) / 100 / 10) * 10;
  return [`\n💳 Para apartar tu fecha: anticipo de *${dinero(Math.min(monto, total))}* (${pct}%)`,
    a.datosPago ? a.datosPago : '', 'Mándame tu comprobante por aquí y tu pedido queda confirmado.'].filter(Boolean).join('\n');
}

export function abrirWhatsApp(telefono, texto) {
  const tel = telefonoWhatsApp(telefono);
  const url = `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`;
  window.open(url, '_blank');
}

// ---------------------------------------------------------------------
// Adornos (SVG) — cada plantilla esparce los suyos sobre la banda
// ---------------------------------------------------------------------
const P_DESTELLO = 'M0,-10 C1,-2 2,-1 10,0 C2,1 1,2 0,10 C-1,2 -2,1 -10,0 C-2,-1 -1,-2 0,-10Z';
const P_CORAZON = 'M0,-3 C-2,-9 -11,-8 -11,-1 C-11,5 -4,8 0,12 C4,8 11,5 11,-1 C11,-8 2,-9 0,-3Z';
const P_MURCIELAGO = 'M0,-3 C2,-7 4,-7 4,-4 C8,-9 14,-8 18,-3 C14,-3 12,0 11,3 C8,0 5,1 4,4 C2,2 1,3 0,6 C-1,3 -2,2 -4,4 C-5,1 -8,0 -11,3 C-12,0 -14,-3 -18,-3 C-14,-8 -8,-9 -4,-4 C-4,-7 -2,-7 0,-3Z';

const formas = {
  destello: (c) => `<path d="${P_DESTELLO}" fill="${c}"/>`,
  corazon: (c) => `<path d="${P_CORAZON}" fill="${c}"/>`,
  murcielago: (c) => `<path d="${P_MURCIELAGO}" fill="${c}"/>`,
  copo: (c) => `<g stroke="${c}" stroke-width="1.6" stroke-linecap="round" fill="none">${[0, 60, 120].map(a => `<g transform="rotate(${a})"><line x1="0" y1="-11" x2="0" y2="11"/><path d="M-3,-8 L0,-5 L3,-8 M-3,8 L0,5 L3,8"/></g>`).join('')}</g>`,
  acebo: (c, c2) => `<path d="M0,0 C-6,-4 -14,-3 -18,-8 C-16,-1 -12,2 -16,6 C-10,4 -5,5 0,0Z" fill="${c}"/><path d="M0,0 C6,-4 14,-3 18,-8 C16,-1 12,2 16,6 C10,4 5,5 0,0Z" fill="${c}"/><circle cx="-3" cy="2" r="3.2" fill="${c2}"/><circle cx="3" cy="3" r="3.2" fill="${c2}"/><circle cx="0" cy="-2" r="3.2" fill="${c2}"/>`,
  calabaza: (c, c2) => `<ellipse cx="-6" cy="2" rx="8" ry="9" fill="${c}"/><ellipse cx="6" cy="2" rx="8" ry="9" fill="${c}"/><ellipse cx="0" cy="2" rx="8" ry="10" fill="${c}"/><path d="M0,-7 C0,-11 2,-13 4,-13" stroke="${c2}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  flor: (c, c2) => `${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-7" rx="4.6" ry="7" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="4" fill="${c2}"/>`,
  chispa: (c) => `<rect x="-6" y="-2" width="12" height="4" rx="2" fill="${c}"/>`,
};

// [x, y, escala, rotación, forma, color(0|1|2), opacidad]
function esparcir(puntos, colores) {
  return `<svg width="${ANCHO}" height="280" viewBox="0 0 ${ANCHO} 280" style="position:absolute;inset:0;pointer-events:none">
    ${puntos.map(([x, y, s, r, f, ci = 0, o = 1]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" opacity="${o}">${formas[f](colores[ci], colores[(ci + 1) % colores.length])}</g>`).join('')}
  </svg>`;
}

const REGADO = [
  [300, 38, 1.8, -8], [372, 212, 1.1, 12], [470, 26, 1.1, 10], [548, 150, 2.2, -14], [622, 52, 1.3, 20],
  [712, 205, 1.6, 6], [764, 34, 2, -10], [250, 226, 1, 0], [436, 116, .9, 30], [668, 130, .9, -20],
];
const conForma = (forma, colores = [0], opac = [1]) => REGADO.map((p, i) => [...p, forma, colores[i % colores.length], opac[i % opac.length]]);

// ---------------------------------------------------------------------
// Plantillas
// ---------------------------------------------------------------------
export const PLANTILLAS = [
  {
    id: 'clasica', nombre: 'Clásica', muestra: ['#F7C9D6', '#C9577A'],
    fondo: '#FFF7F9', papel: '#FFFFFF', tinta: '#4A2C37', suave: '#8E6B77', acento: '#C9577A', linea: '#F2D3DD',
    banda: '#F7C9D6', bandaTinta: '#5A2E3E', sello: '#C9577A', selloTinta: '#FFFFFF',
    saludo: 'Hecho en casa, con amor',
    decor: () => esparcir(conForma('destello', [0, 1], [.9, .6]), ['#FFFFFF', '#E5869F']),
  },
  {
    id: 'navidad', nombre: 'Navidad', muestra: ['#1F4D3A', '#B3263E'],
    fondo: '#F7F3EE', papel: '#FFFFFF', tinta: '#22302A', suave: '#6B7A70', acento: '#B3263E', linea: '#E6DCD0',
    banda: '#1F4D3A', bandaTinta: '#F7F3EE', sello: '#B3263E', selloTinta: '#FFFFFF',
    saludo: 'Felices fiestas y un dulce año nuevo',
    decor: () => esparcir(REGADO.map((p, i) => [...p, i % 3 === 0 ? 'acebo' : 'copo', i % 3 === 0 ? 0 : 2, i % 3 === 0 ? 1 : .55]), ['#3E7A5A', '#D6455C', '#FFFFFF']),
  },
  {
    id: 'halloween', nombre: 'Halloween', muestra: ['#2A1B36', '#F28C28'],
    fondo: '#1C1424', papel: '#281C33', tinta: '#F5EAF7', suave: '#B9A4C4', acento: '#F28C28', linea: '#3D2D4A',
    banda: '#120C18', bandaTinta: '#F5EAF7', sello: '#F28C28', selloTinta: '#1C1424',
    saludo: '¿Dulce o truco? Siempre dulce',
    decor: () => esparcir(REGADO.map((p, i) => [...p, i % 2 ? 'murcielago' : 'calabaza', i % 2 ? 2 : 0, i % 2 ? .7 : 1]), ['#F28C28', '#5E8C3A', '#8A6AA8']),
  },
  {
    id: 'sanvalentin', nombre: 'San Valentín', muestra: ['#D72C5A', '#FFD6E0'],
    fondo: '#FFF3F6', papel: '#FFFFFF', tinta: '#4D1A2A', suave: '#946270', acento: '#D72C5A', linea: '#F8D2DC',
    banda: '#D72C5A', bandaTinta: '#FFFFFF', sello: '#4D1A2A', selloTinta: '#FFFFFF',
    saludo: 'Para compartir con quien más quieres',
    decor: () => esparcir(conForma('corazon', [0, 1], [.85, .45]), ['#FFB3C6', '#FFFFFF']),
  },
  {
    id: 'madres', nombre: 'Día de las Madres', muestra: ['#C9B3F0', '#8A5BB8'],
    fondo: '#FAF6FD', papel: '#FFFFFF', tinta: '#3B2A4D', suave: '#7F6D92', acento: '#8A5BB8', linea: '#E7DDF2',
    banda: '#DCCBF5', bandaTinta: '#3B2A4D', sello: '#8A5BB8', selloTinta: '#FFFFFF',
    saludo: 'Para la mujer que lo endulza todo',
    decor: () => esparcir(conForma('flor', [0, 2], [1, .9]), ['#FFFFFF', '#F6C453', '#F3A3BA']),
  },
  {
    id: 'cumple', nombre: 'Cumpleaños', muestra: ['#FFE3A3', '#E5869F'],
    fondo: '#FFFBF4', papel: '#FFFFFF', tinta: '#41303A', suave: '#8B7680', acento: '#D0688A', linea: '#F3E3D6',
    banda: '#FFE7B3', bandaTinta: '#41303A', sello: '#D0688A', selloTinta: '#FFFFFF',
    saludo: '¡Que se cumplan todos tus deseos!',
    decor: () => esparcir(REGADO.flatMap((p, i) => [[...p, 'chispa', i % 4, 1], [p[0] - 40, (p[1] + 70) % 250, .8, p[3] + 50, 'chispa', (i + 2) % 4, 1]]), ['#E5869F', '#6FB7E0', '#7CC59B', '#B48AE0']),
  },
];

const PLANTILLA_BASE = PLANTILLAS[0];

/** Convierte una plantilla propia (imagen + color) en una plantilla completa */
function desdePersonalizada(t) {
  const oscuro = !!t.oscuro;
  return {
    ...PLANTILLA_BASE,
    id: t.id, nombre: t.nombre, propia: true, muestra: [t.acento, t.acento],
    fondo: oscuro ? '#1E1A1C' : '#FFFFFF', papel: oscuro ? 'rgba(30,26,28,.88)' : 'rgba(255,255,255,.9)',
    tinta: oscuro ? '#F7EEF1' : '#3A2A30', suave: oscuro ? '#CDBBC2' : '#7A6870', linea: oscuro ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.1)',
    acento: t.acento, banda: 'transparent', bandaTinta: oscuro ? '#FFFFFF' : '#3A2A30', sello: t.acento, selloTinta: '#FFFFFF',
    saludo: t.saludo || PLANTILLA_BASE.saludo, imagen: t.imagen, decor: () => '',
    encabezadoPropio: !!t.encabezadoPropio, recuadroPropio: !!t.recuadroPropio,
  };
}

export function plantillasDisponibles() {
  return [...PLANTILLAS, ...store.get('plantillas').map(desdePersonalizada)];
}

/** Sugiere la plantilla según la fecha de entrega */
export function plantillaSugerida(fecha) {
  const pref = store.ajustes.plantilla;
  if (pref && pref !== 'auto' && plantillasDisponibles().some(t => t.id === pref)) return pref;
  const d = fechaLocal(fecha || hoyISO());
  const m = d.getMonth() + 1, dia = d.getDate();
  if (m === 12 || (m === 1 && dia <= 6)) return 'navidad';
  if ((m === 10 && dia >= 15) || (m === 11 && dia <= 2)) return 'halloween';
  if (m === 2 && dia <= 15) return 'sanvalentin';
  if (m === 5 && dia <= 12) return 'madres';
  return 'clasica';
}

// ---------------------------------------------------------------------
// La hoja (HTML con estilos en línea: html2canvas la "fotografía" tal cual)
// ---------------------------------------------------------------------
function folio(p) {
  const n = Number(p.creado) || Date.now();
  return String(n).slice(-5);
}

function festón(color, fondo) {
  // Borde festoneado como el de una caja de pastelería
  const r = 14, n = Math.ceil(ANCHO / (r * 2)) + 1;
  return `<svg width="${ANCHO}" height="${r + 2}" viewBox="0 0 ${ANCHO} ${r + 2}" style="display:block">
    <rect width="${ANCHO}" height="${r + 2}" fill="${fondo}"/>
    ${Array.from({ length: n }, (_, i) => `<circle cx="${i * r * 2}" cy="0" r="${r}" fill="${color}"/>`).join('')}
  </svg>`;
}

export function htmlCotizacion(p, t) {
  const a = store.ajustes;
  const negocio = esc(a.negocio || 'Dolce.vida');
  const pagado = pagadoPedido(p);
  const serif = "'Cormorant Garamond',Georgia,serif";
  const contacto = [a.telefonoNegocio ? `WhatsApp ${esc(a.telefonoNegocio)}` : '', a.instagram ? `Instagram ${esc(a.instagram.startsWith('@') ? a.instagram : '@' + a.instagram)}` : ''].filter(Boolean).join('&nbsp;&nbsp;&nbsp;');
  const items = (p.items || []).map(it => {
    const receta = store.byId('recetas', it.recetaId);
    const foto = receta?.foto
      ? `<img src="${receta.foto}" style="width:64px;height:64px;border-radius:50%;object-fit:cover;border:3px solid ${t.linea};flex:none">`
      : `<div style="width:64px;height:64px;border-radius:50%;background:${t.linea};flex:none;display:flex;align-items:center;justify-content:center;font-family:${serif};font-size:30px;color:${t.acento}">${esc(String(it.nombre).trim().charAt(0).toUpperCase())}</div>`;
    return `<div style="display:flex;align-items:center;gap:18px;padding:14px 0;border-bottom:1px solid ${t.linea}">
      ${foto}
      <div style="flex:1;min-width:0">
        <div style="font-family:${serif};font-size:25px;font-weight:600;line-height:1.1">${esc(it.nombre)}</div>
        <div style="font-size:13px;color:${t.suave};margin-top:4px">${esc(it.presentacion || '')}${it.cantidad !== 1 ? `&nbsp;&nbsp;${it.cantidad} × ${dinero(it.precio)}` : ''}</div>
      </div>
      <div style="font-family:${serif};font-size:24px;font-weight:700;white-space:nowrap">${dinero(it.cantidad * it.precio)}</div>
    </div>`;
  }).join('');

  return `
  <div style="width:${ANCHO}px;min-height:${t.imagen ? ALTO_A4 : ALTO}px;position:relative;background:${t.fondo};color:${t.tinta};font-family:Nunito,Arial,sans-serif;overflow:hidden;display:flex;flex-direction:column">
    ${t.imagen ? `<img src="${t.imagen}" style="position:absolute;top:0;left:0;width:${ANCHO}px;height:${ALTO_A4}px;object-fit:cover;object-position:top">` : ''}

    <div style="position:relative;background:${t.banda};height:250px;padding:0 56px;display:flex;align-items:center;gap:26px">
      ${t.decor()}
      ${t.encabezadoPropio ? '<div style="flex:1"></div>' : `<img src="img/logo-600.jpg" style="position:relative;width:132px;height:132px;border-radius:50%;object-fit:cover;border:5px solid rgba(255,255,255,.9);box-shadow:0 8px 24px rgba(0,0,0,.15)">
      <div style="position:relative;flex:1;color:${t.bandaTinta}">
        <div style="font-family:${serif};font-size:52px;font-weight:600;letter-spacing:1px;line-height:1">${negocio}</div>
        <div style="font-family:${serif};font-style:italic;font-size:22px;opacity:.85;margin-top:6px">Homemade bakery</div>
      </div>`}
      <div style="position:relative;text-align:right;color:${t.bandaTinta}">
        <div style="font-family:${serif};font-style:italic;font-size:36px;font-weight:600;line-height:1">Cotización</div>
        <div style="font-size:13px;opacity:.85;margin-top:8px">Folio ${folio(p)}</div>
        <div style="font-size:13px;opacity:.85">Emitida el ${esc(fechaLarga(hoyISO()))}</div>
      </div>
    </div>
    ${t.banda !== 'transparent' ? festón(t.banda, 'transparent') : ''}

    <div style="position:relative;flex:1;display:flex;flex-direction:column;margin:${t.imagen ? '26px 40px 40px' : '18px 0 0'};padding:${t.imagen ? '34px 40px' : '10px 56px 40px'};background:${t.imagen && !t.recuadroPropio ? t.papel : 'transparent'};border-radius:${t.imagen ? '28px' : '0'}">
      <div style="display:flex;gap:24px;align-items:flex-end;padding-bottom:22px;border-bottom:2px solid ${t.acento}">
        <div style="flex:1">
          <div style="font-size:13px;color:${t.suave}">Preparado para</div>
          <div style="font-family:${serif};font-size:38px;font-weight:600;line-height:1.1">${esc(p.cliente)}</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:13px;color:${t.suave}">Entrega</div>
          <div style="font-size:17px;font-weight:800">${esc(fechaLarga(p.fecha))}</div>
          ${p.hora ? `<div style="font-size:15px;color:${t.suave}">${esc(hora12(p.hora))}</div>` : ''}
        </div>
      </div>

      <div style="margin-top:6px">${items}</div>

      <div style="display:flex;align-items:center;gap:30px;margin-top:34px">
        <div style="flex:1;font-size:14px;line-height:1.7;color:${t.suave}">
          ${pagado > 0 ? `<div>Anticipo recibido <b style="color:${t.tinta}">${dinero(pagado)}</b></div><div>Resta por pagar <b style="color:${t.tinta}">${dinero(saldoPedido(p))}</b></div>` : ''}
          ${p.notas ? `<div style="margin-top:12px;padding:14px 16px;border-radius:16px;background:${t.imagen ? 'transparent' : t.papel};border:1px solid ${t.linea};color:${t.tinta}"><b>Notas.</b> ${esc(p.notas)}</div>` : ''}
        </div>
        <div style="width:200px;height:200px;border-radius:50%;background:${t.sello};color:${t.selloTinta};display:flex;flex-direction:column;align-items:center;justify-content:center;transform:rotate(-7deg);box-shadow:0 14px 30px rgba(0,0,0,.18);position:relative;flex:none">
          <div style="position:absolute;inset:10px;border-radius:50%;border:2px dashed ${t.selloTinta};opacity:.55"></div>
          <div style="font-family:${serif};font-style:italic;font-size:24px">Total</div>
          <div style="font-family:${serif};font-size:${dinero(p.total).length > 9 ? 32 : 38}px;font-weight:700;line-height:1.1">${dinero(p.total)}</div>
        </div>
      </div>

      <div style="flex:1"></div>
      <div style="margin-top:36px;font-size:13px;line-height:1.6;color:${t.suave};text-align:center">${esc(a.condiciones || CONDICIONES_DEFAULT)}</div>
      <div style="margin-top:22px;text-align:center;font-family:${serif};font-style:italic;font-size:28px;color:${t.acento}">${esc(t.saludo)}</div>
      ${contacto ? `<div style="margin-top:10px;text-align:center;font-size:13px;color:${t.suave}">${contacto}</div>` : ''}
    </div>
  </div>`;
}

// ---------------------------------------------------------------------
// Captura → PDF / imagen
// ---------------------------------------------------------------------
async function esperarImagenes(el) {
  await Promise.all([...el.querySelectorAll('img')].map(img => img.complete ? null : new Promise(r => { img.onload = img.onerror = r; })));
  await document.fonts?.ready;
}

/** "Fotografía" un bloque de HTML (con estilos en línea) y regresa un canvas */
export async function capturarHTML(html, { ancho = ANCHO, fondo = '#ffffff', escala = 2 } = {}) {
  await cargarScript(HTML2PDF);
  const cont = document.createElement('div');
  cont.style.cssText = `position:absolute;left:-${ancho * 3}px;top:0;width:${ancho}px`;
  cont.innerHTML = html;
  document.body.appendChild(cont);
  try {
    const el = cont.firstElementChild;
    await esperarImagenes(el);
    // scrollX/scrollY en 0: sin esto la imagen sale desplazada si la página estaba bajada
    return await window.html2pdf().set({
      html2canvas: { scale: escala, scrollX: 0, scrollY: 0, windowWidth: ancho, backgroundColor: fondo, useCORS: true },
    }).from(el).toCanvas().get('canvas');
  } finally { cont.remove(); }
}

/** Arma un PDF con varias páginas (cada canvas es una página de 210 mm de ancho) */
export function pdfDeCanvas(canvases, nombre) {
  const { jsPDF } = window.jspdf;
  let doc = null;
  for (const c of canvases) {
    const alto = (c.height / c.width) * 210;
    if (!doc) doc = new jsPDF({ unit: 'mm', format: [210, alto], orientation: 'portrait' });
    else doc.addPage([210, alto], 'portrait');
    doc.addImage(c.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 210, alto);
  }
  doc?.save(nombre);
}

export const capturarCotizacion = (p, t) => capturarHTML(htmlCotizacion(p, t), { fondo: t.fondo });

const nombreArchivo = (p, ext) => `Cotizacion_${String(p.cliente).trim().replace(/[^\wÁÉÍÓÚÑáéíóúñ]+/g, '_')}_${p.fecha}.${ext}`;

async function guardarPDF(p, canvas) {
  const anchoMm = 210;
  const altoMm = (canvas.height / canvas.width) * anchoMm;
  const { jsPDF } = window.jspdf || {};
  if (jsPDF) {
    const doc = new jsPDF({ unit: 'mm', format: [anchoMm, altoMm], orientation: 'portrait' });
    doc.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, anchoMm, altoMm);
    doc.save(nombreArchivo(p, 'pdf'));
  } else {
    await window.html2pdf().set({ margin: 0, filename: nombreArchivo(p, 'pdf'), jsPDF: { unit: 'mm', format: [anchoMm, altoMm] } }).from(canvas, 'canvas').save();
  }
}

async function compartirImagen(p, canvas) {
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.92));
  const archivo = new File([blob], nombreArchivo(p, 'jpg'), { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: 'Cotización' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  descargarArchivo(archivo.name, blob, 'image/jpeg');
  toast('Imagen descargada');
}

// ---------------------------------------------------------------------
// Hoja con vista previa y plantillas
// ---------------------------------------------------------------------
export function abrirCotizacion(p, { alCerrar = null } = {}) {
  let elegida = plantillaSugerida(p.fecha);
  const sheet = abrirSheet({
    alto: 'full',
    titulo: 'Cotización',
    subtitulo: `${esc(p.cliente)} · ${dinero(p.total)}`,
    clase: 'sheet-cotizacion',
    contenido: `
      <div class="cot-plantillas" data-plantillas></div>
      <div class="cot-preview" data-preview><div class="cot-escala" data-escala></div></div>`,
    pie: `<div class="cot-acciones">
      <button class="btn btn-borde" data-wa>${icon('whatsapp', { size: 18 })}Texto</button>
      <button class="btn btn-borde" data-img>${icon('compartir', { size: 18 })}Imagen</button>
      <button class="btn btn-primario" data-pdf>${icon('pdf', { size: 18 })}PDF</button></div>`,
    onClose: alCerrar,
  });
  const q = (s) => sheet.el.querySelector(s);

  const pintarChips = () => {
    q('[data-plantillas]').innerHTML = plantillasDisponibles().map(t => `
      <button class="cot-chip ${t.id === elegida ? 'activo' : ''}" data-t="${esc(t.id)}" aria-pressed="${t.id === elegida}">
        <span class="cot-muestra" style="background:${t.imagen ? `url(${t.imagen}) center/cover` : `linear-gradient(135deg,${t.muestra[0]} 50%,${t.muestra[1]} 50%)`}"></span>${esc(t.nombre)}</button>`).join('')
      + `<button class="cot-chip" data-nueva>${icon('plus', { size: 16 })}Mi plantilla</button>`;
    sheet.el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { elegida = b.dataset.t; pintarChips(); pintarVista(); });
    q('[data-nueva]').onclick = () => { sheet.cerrar(); location.hash = '#/ajustes/plantillas'; };
  };
  const plantilla = () => plantillasDisponibles().find(t => t.id === elegida) || PLANTILLA_BASE;
  const pintarVista = () => {
    const caja = q('[data-preview]');
    const esc_ = q('[data-escala]');
    esc_.innerHTML = htmlCotizacion(p, plantilla());
    const k = caja.clientWidth / ANCHO;
    esc_.style.transform = `scale(${k})`;
    caja.style.height = `${esc_.firstElementChild.offsetHeight * k}px`;
  };
  pintarChips();
  requestAnimationFrame(pintarVista);

  const ocupado = async (btn, fn) => {
    const html = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '<span class="girando"></span>';
    try { await fn(await capturarCotizacion(p, plantilla())); } catch (e) { console.error(e); toast('No se pudo crear la cotización. Revisa tu conexión e intenta otra vez.', { tipo: 'error' }); }
    btn.disabled = false; btn.innerHTML = html;
  };
  q('[data-pdf]').onclick = (e) => ocupado(e.currentTarget, (c) => guardarPDF(p, c));
  q('[data-img]').onclick = (e) => ocupado(e.currentTarget, (c) => compartirImagen(p, c));
  q('[data-wa]').onclick = () => {
    const tel = store.byId('clientes', p.clienteId)?.telefono;
    abrirWhatsApp(tel, textoPedido(p, { tipo: p.estado === 'Cotización' ? 'cotizacion' : 'recordatorio' }));
  };
  return sheet;
}

/** Vista previa en miniatura para el editor de plantillas */
export function vistaMiniatura(caja, t) {
  const ejemplo = {
    id: 'ejemplo', cliente: 'Carla', fecha: hoyISO(), hora: '16:00', creado: 12345, notas: 'Con letrero de feliz cumpleaños',
    items: [{ nombre: 'Pastel Red Velvet', presentacion: 'Completo', cantidad: 1, precio: 650 }, { nombre: 'Cupcakes de chocolate', presentacion: 'Caja de 6', cantidad: 2, precio: 180 }],
    total: 1010, pagos: [],
  };
  caja.innerHTML = `<div class="cot-escala">${htmlCotizacion(ejemplo, t)}</div>`;
  const k = caja.clientWidth / ANCHO;
  const e = caja.firstElementChild;
  e.style.transform = `scale(${k})`;
  caja.style.height = `${e.firstElementChild.offsetHeight * k}px`;
}

export { desdePersonalizada };

// Compatibilidad con llamadas anteriores
export const descargarPDF = (p) => abrirCotizacion(p);
