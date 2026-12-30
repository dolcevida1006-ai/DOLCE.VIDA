// Ajustes ya revisados, listos para usarse en la página. Se cambian en la app, en "Mi página".
import { ajustes, vista } from './nube.js';
export const AJUSTES = await ajustes();
export const NEGOCIO = { nombre: 'Dolce.vida', ...AJUSTES.negocio };
export const ENVIO = AJUSTES.entrega;
export const FECHAS = AJUSTES.fechas;
export const HORARIOS = FECHAS.horarios;
export const ANTICIPO = NEGOCIO.anticipo;
export const ENVIAR = !vista; // en la vista previa no se manda nada
export const OCASIONES = ['Cumpleaños', 'Boda', 'XV años', 'Bautizo', 'Baby shower', 'Graduación', 'Empresa', 'Otra'];

export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dia = (mas) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + mas); return d; };
/** ¿Se puede pedir para ese día? */
export const disponible = (d) => { const s = iso(d); return s >= iso(dia(FECHAS.anticipacion)) && s <= iso(dia(366)) && !FECHAS.cerrados.includes(d.getDay()) && !FECHAS.bloqueados.includes(s); };
export function proximos(n) { const l = []; for (let i = FECHAS.anticipacion; l.length < n && i <= 366; i++) { const d = dia(i); if (disponible(d)) l.push(d); } return l; }
