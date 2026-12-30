// Mapa para señalar un punto: el pin queda fijo al centro y se mueve el mapa.
// Lo usan "Mi página" (dónde está la pastelería) y los pedidos (dónde se entrega).
import { esc } from '../core/format.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, toast } from '../ui/ui.js';

const OSM = 'https://nominatim.openstreetmap.org';
// El servicio de direcciones pide máximo una consulta por segundo
let ultima = 0;
async function consulta(ruta) {
  const falta = ultima + 1100 - Date.now(); ultima = Math.max(Date.now(), ultima + 1100);
  if (falta > 0) await new Promise(r => setTimeout(r, falta));
  const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
  try { const r = await fetch(`${OSM}/${ruta}&format=jsonv2&accept-language=es`, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
}
const corta = (r) => { const a = r.address || {}, calle = [a.road || a.pedestrian || a.footway || r.name, a.house_number].filter(Boolean).join(' '); return [...new Set([calle, a.neighbourhood || a.suburb || a.quarter, a.postcode && `C.P. ${a.postcode}`, a.city || a.town || a.village || a.municipality, a.state])].filter(Boolean).join(', ') || r.display_name || ''; };
/** Coordenadas pegadas de WhatsApp o Google Maps: "19.04,-98.20" o un enlace que las traiga */
export function coordenadas(t) {
  const m = /[@=/:\s]?(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/.exec(decodeURIComponent(String(t).replace(/%(?![0-9a-f]{2})/gi, '%25'))); if (!m) return null;
  const lat = +m[1], lng = +m[2]; return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}
let L = null;
async function carga() {
  if (L) return;
  if (!document.querySelector('[data-leaflet]')) { const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'menu/vendor/leaflet/leaflet.css'; c.dataset.leaflet = ''; const ya = new Promise((ok, mal) => { c.onload = ok; c.onerror = () => { c.remove(); mal(new Error('mapa')); }; }); document.head.append(c); await ya; }
  L = await import('../../menu/vendor/leaflet/leaflet-src.esm.js');
}

/**
 * centro: [lat, lng]; tienda: [lat, lng] para dibujarla; busca: texto para empezar buscando;
 * direccion: true para averiguar la calle del punto; info(lat, lng): texto bajo el mapa.
 */
export async function abrirMapa({ titulo, subtitulo = '', centro, zoom = 14, tienda = null, busca = '', direccion = false, info = null, ok = 'Guardar', pin = 'tienda', alElegir }) {
  let mapa = null, vez = 0, espera = 0, dir = '';
  const sheet = abrirSheet({ alto: 'full', titulo, subtitulo, clase: 'hoja-mapa',
    contenido: `<form class="mapa-busca" data-busca><input class="entrada" type="search" placeholder="Busca calle o colonia, o pega una ubicación" aria-label="Buscar dirección" enterkeyhint="search" autocomplete="off" value="${esc(busca)}"><button class="btn-icono" aria-label="Buscar">${icon('buscar', { size: 19 })}</button></form><ul class="mapa-halla" data-halla hidden></ul>
      <div class="pag-lienzo"><div data-lienzo></div><i class="pag-pin" aria-hidden="true">${icon(pin, { size: 20 })}</i></div>${direccion || info ? '<p class="mapa-info" aria-live="polite"><b data-dir></b><span data-info></span></p>' : ''}`,
    pie: `<button class="btn btn-borde" data-yo>${icon('diana', { size: 18 })}Estoy aquí</button><button class="btn btn-primario" data-ok disabled>${ok}</button>`, onClose: () => { clearTimeout(espera); vez++; mapa?.remove(); mapa = null; } });
  const q = (s) => sheet.el.querySelector(s), di = (t) => { if (q('[data-dir]')) q('[data-dir]').textContent = t; };
  try {
    await carga(); await new Promise(r => setTimeout(r, 400)); if (!q('[data-lienzo]')?.isConnected || !sheet.el.classList.contains('visible')) return;
    mapa = L.map(q('[data-lienzo]'), { center: centro, zoom, zoomControl: matchMedia('(min-width:900px)').matches }); mapa.attributionControl.setPrefix(false);
    let mal = 0; L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).on('tileerror', () => { if (++mal === 4) toast('El mapa no está cargando. Revisa tu conexión.', { tipo: 'error' }); }).addTo(mapa);
  } catch (e) { console.error(e); sheet.cerrar(); toast('No se pudo abrir el mapa. Revisa tu conexión.', { tipo: 'error' }); return; }
  let linea = null;
  if (tienda) { L.marker(tienda, { interactive: false, icon: L.divIcon({ className: 'mapa-tienda', html: 'Tu pastelería', iconSize: [104, 26], iconAnchor: [52, 13] }) }).addTo(mapa); linea = L.polyline([], { color: '#C2476B', weight: 2, dashArray: '2 7', interactive: false }).addTo(mapa); }
  const pinta = () => { const c = mapa.getCenter(); linea?.setLatLngs([tienda, c]); if (info) q('[data-info]').textContent = info(c.lat, c.lng); };
  const lee = () => { if (!direccion || !mapa) return; const v = ++vez, c = mapa.getCenter(); di('Buscando la dirección'); dir = ''; consulta(`reverse?lat=${c.lat.toFixed(6)}&lon=${c.lng.toFixed(6)}&zoom=18`).then(r => { if (v !== vez) return; dir = corta(r); di(dir || 'Punto marcado'); }).catch(() => { if (v === vez) di('Punto marcado. Escribe la dirección al regresar.'); }); };
  mapa.on('move', pinta).on('moveend', () => { vez++; clearTimeout(espera); dir = ''; espera = setTimeout(lee, 700); }); pinta();
  if (direccion) di('Mueve el mapa hasta el punto de entrega');
  const ve = (lat, lng) => { q('[data-halla]').hidden = true; mapa.setView([lat, lng], 17); };
  const lista = (h) => { const u = q('[data-halla]'); u.hidden = false; u.innerHTML = h; return u; };
  const encuentra = async () => {
    const t = q('[data-busca] input').value.trim(); if (t.length < 3) return;
    const p = coordenadas(t); if (p) return ve(...p);
    if (/^https?:\/\//i.test(t)) return void lista('<li>Ese enlace no trae el punto. Ábrelo en Google Maps, copia las coordenadas y pégalas aquí.</li>');
    lista('<li>Buscando</li>'); const c = mapa.getCenter();
    try {
      // Primero cerca de donde está el mapa; si no hay nada, en todo México
      const busco = (cerca) => consulta(`search?countrycodes=mx&limit=5&addressdetails=1&viewbox=${c.lng - 0.4},${c.lat + 0.4},${c.lng + 0.4},${c.lat - 0.4}${cerca ? '&bounded=1' : ''}&q=${encodeURIComponent(t)}`);
      let r = await busco(true); if (!mapa) return; if (!r.length) r = await busco(false); if (!mapa) return;
      lista(r.length ? r.map((x, i) => `<li><button type="button" data-i="${i}">${esc(corta(x))}</button></li>`).join('') : '<li>No apareció. Prueba con calle y colonia, o mueve el mapa.</li>').querySelectorAll('button').forEach(b => { b.onclick = () => ve(+r[b.dataset.i].lat, +r[b.dataset.i].lon); });
    } catch { if (mapa) lista('<li>No se pudo buscar. Mueve el mapa hasta el punto.</li>'); }
  };
  q('[data-busca]').onsubmit = (e) => { e.preventDefault(); q('[data-busca] input').blur(); encuentra(); };
  q('[data-yo]').onclick = () => navigator.geolocation?.getCurrentPosition(p => mapa && ve(p.coords.latitude, p.coords.longitude), () => toast('No pude ver tu ubicación. Mueve el mapa.', { tipo: 'error' }), { enableHighAccuracy: true, timeout: 9000 });
  q('[data-ok]').disabled = false;
  q('[data-ok]').onclick = () => { const c = mapa.getCenter(); alElegir({ lat: c.lat, lng: c.lng, dir }); sheet.cerrar(); };
  if (busca) encuentra();
}
