// Utilidades de formato: dinero, fechas (siempre en hora LOCAL) y texto seguro.

const fmtDinero = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 2 });
const fmtDineroCorto = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });

export const dinero = (n) => fmtDinero.format(Number(n) || 0);
export const dineroCorto = (n) => fmtDineroCorto.format(Math.round(Number(n) || 0));
export const pct = (n) => `${Math.round(Number(n) || 0)}%`;

/** Escapa texto del usuario antes de meterlo en HTML */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function nuevoId(prefijo = '') {
  const r = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/-/g, '').slice(0, 12);
  return `${prefijo}${Date.now().toString(36)}${r}`.slice(0, 20);
}

// ---------- Fechas ----------
// Las fechas se guardan como texto "YYYY-MM-DD" y la hora "HH:MM".
// NUNCA usar new Date("YYYY-MM-DD"): JavaScript lo interpreta en UTC
// y en México eso cae en el día anterior.

export function fechaLocal(fecha, hora = '00:00') {
  if (!fecha) return null;
  const [y, m, d] = String(fecha).split('-').map(Number);
  const [hh, mm] = String(hora || '00:00').split(':').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, hh || 0, mm || 0);
}

export function isoLocal(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const hoyISO = () => isoLocal(new Date());

export function sumarDias(iso, n) {
  const d = fechaLocal(iso);
  d.setDate(d.getDate() + n);
  return isoLocal(d);
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export { DIAS, DIAS_CORTOS, MESES, MESES_CORTOS };

export function hora12(hora) {
  if (!hora) return '';
  const [h, m] = hora.split(':').map(Number);
  const suf = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suf}`;
}

/** "Hoy", "Mañana", "Ayer", "Jue 14 ago" */
export function fechaAmigable(iso) {
  const d = fechaLocal(iso);
  if (!d) return 'Sin fecha';
  const dif = Math.round((fechaLocal(iso) - fechaLocal(hoyISO())) / 86400000);
  if (dif === 0) return 'Hoy';
  if (dif === 1) return 'Mañana';
  if (dif === -1) return 'Ayer';
  const base = `${DIAS_CORTOS[d.getDay()]} ${d.getDate()} ${MESES_CORTOS[d.getMonth()].toLowerCase()}`;
  return d.getFullYear() !== new Date().getFullYear() ? `${base} ${d.getFullYear()}` : base;
}

export function fechaLarga(iso) {
  const d = fechaLocal(iso);
  if (!d) return '';
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

/** Texto relativo: "en 3 h", "hace 2 días" */
export function relativo(date) {
  const ms = date - new Date();
  const abs = Math.abs(ms);
  const h = abs / 36e5;
  let t;
  if (h < 1) t = `${Math.max(1, Math.round(abs / 6e4))} min`;
  else if (h < 48) t = `${Math.round(h)} h`;
  else t = `${Math.round(h / 24)} días`;
  return ms >= 0 ? `en ${t}` : `hace ${t}`;
}

export function saludo() {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

export function normalizarTexto(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** "+52 1 221 000 0000" → "221 000 0000". Otros países se quedan como se escribieron */
export function telefonoCorto(tel) {
  const t = String(tel ?? '').replace(/\D/g, '').replace(/^52(1?)(?=\d{10}$)/, '');
  return t.length === 10 ? `${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6)}` : String(tel ?? '').trim();
}

export function telefonoWhatsApp(tel) {
  let t = String(tel ?? '').replace(/\D/g, '');
  if (/^521\d{10}$/.test(t)) t = '52' + t.slice(3); // el 1 de los celulares ya no se usa
  if (t.length === 10) t = '52' + t; // número mexicano a 10 dígitos
  return t;
}
