import { store } from '../core/store.js';
import { esc } from '../core/format.js';

/** Pastilla que indica si los datos están guardados en la nube */
export function estadoSync() {
  const s = store.sync;
  if (s.modo !== 'nube') return `<a href="#/ajustes" class="estado-sync local"><i></i>Solo en este teléfono</a>`;
  const t = { ok: 'Guardado en la nube', pendiente: 'Sincronizando…', offline: 'Sin internet · se guardará luego', error: 'Error al sincronizar' }[s.estado] || 'Nube';
  return `<a href="#/ajustes" class="estado-sync ${esc(s.estado)}" title="${esc(s.usuario || '')}"><i></i>${t}</a>`;
}
