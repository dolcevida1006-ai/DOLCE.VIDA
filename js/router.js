// Router mínimo basado en el hash: #/vista/param1/param2?clave=valor
export const ruta = { nombre: 'inicio', params: [], query: new URLSearchParams() };

export function parsear(hash = location.hash) {
  const limpio = hash.replace(/^#\/?/, '');
  const [camino, qs = ''] = limpio.split('?');
  const partes = camino.split('/').filter(Boolean).map(decodeURIComponent);
  return { nombre: partes[0] || 'inicio', params: partes.slice(1), query: new URLSearchParams(qs) };
}

/** Cambia la URL sin volver a dibujar (ej. al abrir una hoja desde un enlace directo) */
export function reemplazarRuta(hash) {
  history.replaceState(null, '', hash);
  Object.assign(ruta, parsear(hash));
}
