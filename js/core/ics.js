// Recordatorios en el Calendario del iPhone (archivo .ics).
// iOS no deja que una app web programe avisos con la app cerrada sin un
// servidor; el Calendario sí avisa siempre, aunque no haya internet.
import { cuandoLlega, enlaceMapa, entregaDe, aDonde } from './entrega.js';

const pad = (n) => String(n).padStart(2, '0');
const escapar = (t) => String(t ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => `\\${m}`);

function fechaHora(fecha, hora) {
  const [y, m, d] = fecha.split('-').map(Number);
  const [h, mi] = (hora || '12:00').split(':').map(Number);
  return `${y}${pad(m)}${pad(d)}T${pad(h)}${pad(mi)}00`;
}

function sumarMinutos(fecha, hora, min) {
  const [y, m, d] = fecha.split('-').map(Number);
  const [h, mi] = (hora || '12:00').split(':').map(Number);
  const t = new Date(y, m - 1, d, h, mi + min);
  return `${t.getFullYear()}${pad(t.getMonth() + 1)}${pad(t.getDate())}T${pad(t.getHours())}${pad(t.getMinutes())}00`;
}

/** Plegado de líneas a 75 caracteres, como pide el estándar */
const plegar = (linea) => {
  const cs = [...linea]; // por caracteres completos (no parte emojis ni acentos)
  const partes = [];
  for (let i = 0; i < cs.length; i += 35) partes.push(cs.slice(i, i + 35).join(''));
  return partes.join('\r\n ');
};

export function eventoPedido(p, negocio = 'Dolce.vida') {
  const productos = (p.items || []).map(it => `${it.cantidad} × ${it.nombre}${it.presentacion ? ` (${it.presentacion})` : ''}`).join('\n');
  const e = entregaDe(p), pagado = (p.pagos || []).reduce((a, x) => a + x.monto, 0);
  const desc = [productos, '', `Total: $${p.total}`, pagado < p.total ? `Por cobrar: $${p.total - pagado}` : 'Pagado', aDonde(e), e.ref ? `Referencias: ${e.ref}` : '', e.modo === 'domicilio' ? enlaceMapa(e) : '', e.notas ? `Notas: ${e.notas}` : ''].filter(x => x !== '').join('\n');
  const ahora = new Date();
  const stamp = `${ahora.getUTCFullYear()}${pad(ahora.getUTCMonth() + 1)}${pad(ahora.getUTCDate())}T${pad(ahora.getUTCHours())}${pad(ahora.getUTCMinutes())}00Z`;
  return [
    'BEGIN:VEVENT',
    `UID:pedido-${p.id}@dolcevida`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${fechaHora(p.fecha, p.hora)}`,
    `DTEND:${sumarMinutos(p.fecha, p.hora, 30)}`,
    plegar(`SUMMARY:${escapar(`🎂 Entregar a ${p.cliente}${cuandoLlega(p) ? ` · ${cuandoLlega(p)}` : ''}`)}`),
    ...(e.modo === 'domicilio' && e.dir ? [plegar(`LOCATION:${escapar(e.dir)}`)] : []),
    plegar(`DESCRIPTION:${escapar(desc)}`),
    `CATEGORIES:${escapar(negocio)}`,
    // Avisos: el día anterior a las 6 pm (para hornear) y 2 horas antes de entregar
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(`Mañana entregas a ${p.cliente}`)}`, `TRIGGER;VALUE=DATE-TIME:${sumarMinutos(p.fecha, '18:00', -24 * 60)}`, 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(`Entrega a ${p.cliente} en 2 horas`)}`, 'TRIGGER:-PT2H', 'END:VALARM',
    'END:VEVENT',
  ].join('\r\n');
}

export function calendario(pedidos, negocio = 'Dolce.vida') {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dolce.vida//Pedidos//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapar(`Entregas ${negocio}`)}`,
    ...pedidos.map(p => eventoPedido(p, negocio)),
    'END:VCALENDAR',
  ].join('\r\n');
}

/** Abre el archivo para que el iPhone ofrezca "Agregar al calendario" */
export function abrirEnCalendario(texto, nombre = 'entregas.ics') {
  const blob = new Blob([texto], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) {
    // En iOS el Calendario abre el archivo directamente desde una pestaña
    window.open(url, '_blank') || (location.href = url);
  } else {
    const a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
