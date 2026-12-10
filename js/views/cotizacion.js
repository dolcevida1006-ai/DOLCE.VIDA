// Cotizaciones: PDF bonito con el logo y texto listo para WhatsApp.
import { store } from '../core/store.js';
import { dinero, esc, fechaLarga, hora12, telefonoWhatsApp } from '../core/format.js';
import { pagadoPedido, saldoPedido } from '../core/calc.js';
import { cargarScript, toast } from '../ui/ui.js';

const HTML2PDF = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';

const lineaItem = (it) => `${it.nombre}${it.presentacion && it.presentacion !== 'Completo' ? ` · ${it.presentacion}` : ''}`;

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
    '', '¡Gracias por tu preferencia! ✨',
  ].filter(x => x !== '').join('\n').replace(/\n\n\n+/g, '\n\n');
}

export function abrirWhatsApp(telefono, texto) {
  const tel = telefonoWhatsApp(telefono);
  const url = `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`;
  window.open(url, '_blank');
}

function plantilla(p) {
  const negocio = esc(store.ajustes.negocio || 'Dolce.vida');
  const pagado = pagadoPedido(p);
  return `
  <div style="width:190mm;min-height:270mm;padding:12mm;font-family:Nunito,Arial,sans-serif;color:#4A2C37;background:#FFF5F7;box-sizing:border-box">
    <div style="display:flex;align-items:center;gap:18px;background:#fff;border-radius:18px;padding:18px;border:1.5px solid #F7C9D6">
      <img src="img/logo-600.jpg" style="width:96px;height:96px;border-radius:50%;object-fit:cover">
      <div style="flex:1">
        <div style="font-family:'Cormorant Garamond',Georgia,serif;font-size:30px;letter-spacing:5px;color:#C9577A;text-transform:uppercase">${negocio}</div>
        <div style="font-size:11px;letter-spacing:3px;color:#B4979F;text-transform:uppercase;font-weight:800">Cotización</div>
      </div>
      <div style="text-align:right;font-size:12px;color:#7E5E69;line-height:1.7">
        <b style="color:#4A2C37">Cliente:</b> ${esc(p.cliente)}<br>
        <b style="color:#4A2C37">Entrega:</b> ${esc(fechaLarga(p.fecha))}<br>
        ${p.hora ? `<b style="color:#4A2C37">Hora:</b> ${esc(hora12(p.hora))}` : ''}
      </div>
    </div>
    <table style="width:100%;border-collapse:separate;border-spacing:0;margin-top:18px;background:#fff;border-radius:18px;overflow:hidden;font-size:13px">
      <thead><tr style="background:#E5869F;color:#fff">
        <th style="text-align:left;padding:12px 14px">Producto</th><th style="padding:12px">Cant.</th>
        <th style="text-align:right;padding:12px">Precio</th><th style="text-align:right;padding:12px 14px">Importe</th></tr></thead>
      <tbody>
        ${(p.items || []).map(it => `<tr>
          <td style="padding:12px 14px;border-bottom:1px solid #F4DEE5">${esc(lineaItem(it))}</td>
          <td style="padding:12px;text-align:center;border-bottom:1px solid #F4DEE5">${it.cantidad}</td>
          <td style="padding:12px;text-align:right;border-bottom:1px solid #F4DEE5">${dinero(it.precio)}</td>
          <td style="padding:12px 14px;text-align:right;border-bottom:1px solid #F4DEE5;font-weight:800">${dinero(it.cantidad * it.precio)}</td></tr>`).join('')}
      </tbody>
    </table>
    <div style="margin-top:16px;text-align:right;font-size:13px;color:#7E5E69;line-height:1.8">
      ${pagado > 0 ? `Anticipo: ${dinero(pagado)}<br>Resta: <b>${dinero(saldoPedido(p))}</b><br>` : ''}
      <span style="font-family:'Cormorant Garamond',Georgia,serif;font-size:30px;color:#C9577A;font-weight:700">Total ${dinero(p.total)}</span>
    </div>
    ${p.notas ? `<div style="margin-top:16px;background:#fff;border-radius:14px;padding:12px 14px;font-size:12px"><b>Notas:</b> ${esc(p.notas)}</div>` : ''}
    <div style="margin-top:28px;text-align:center;font-size:11px;letter-spacing:3px;color:#B4979F;text-transform:uppercase">✦ Hecho en casa con amor ✦</div>
  </div>`;
}

export async function descargarPDF(p) {
  toast('Preparando PDF…', { tipo: 'info', duracion: 1800 });
  try {
    await cargarScript(HTML2PDF);
    const cont = document.createElement('div');
    cont.style.cssText = 'position:fixed;left:-10000px;top:0;';
    cont.innerHTML = plantilla(p);
    document.body.appendChild(cont);
    await window.html2pdf().set({
      margin: 0,
      filename: `Cotizacion_${String(p.cliente).replace(/[^\w]+/g, '_')}.pdf`,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, backgroundColor: '#FFF5F7' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    }).from(cont.firstElementChild).save();
    cont.remove();
  } catch (e) {
    console.error(e);
    toast('No se pudo generar el PDF (¿sin internet?)', { tipo: 'error' });
  }
}
