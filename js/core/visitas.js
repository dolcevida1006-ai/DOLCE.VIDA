// =====================================================================
// VISITAS — qué hacen los clientes en la página. Todo es puro, sin pantalla ni nube.
// Cada visita trae: v (teléfono), inicio, fin, paso (hasta dónde llegó, 0-10), total, vistos, pedido, solicitud.
// El nombre no viaja en la visita: se sabe quién es solo si ese teléfono ya mandó una solicitud.
// =====================================================================
export const ETAPAS = [
  { id: 'entro', desde: 0, nombre: 'Entraron' }, { id: 'producto', desde: 2, nombre: 'Vieron un producto' }, { id: 'armo', desde: 5, nombre: 'Armaron su pedido' },
  { id: 'fecha', desde: 6, nombre: 'Llegaron a la entrega' }, { id: 'precio', desde: 9, nombre: 'Vieron el precio final' }, { id: 'pidio', desde: 10, nombre: 'Pidieron cotización' },
];
export const SE_QUEDO = ['En la entrada', 'En la vitrina', 'Viendo el producto', 'Eligiendo la cantidad', 'Eligiendo los detalles', 'En el empaque', 'Eligiendo la fecha', 'Poniendo la dirección, ya con envío', 'Poniendo sus datos', 'Al ver el precio final', 'Pidió cotización'];
const partes = (t) => String(t || '').split(', ').map(x => x.trim()).filter(Boolean);
const DIA = 864e5;
const pon = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
export const mediana = (l) => { if (!l.length) return 0; const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** De qué cliente es cada teléfono, según las solicitudes que ha mandado */
export function quienEs(visitas, { pedidos = [], clientes = [] }, solicitudes = []) {
  const de = new Map(), tel = (t) => String(t || '').replace(/\D/g, '').slice(-10);
  for (const p of pedidos) if (p.solicitudId) { const c = clientes.find(x => x.id === p.clienteId); de.set(p.solicitudId, { clienteId: p.clienteId, nombre: c?.nombre || p.cliente, telefono: c?.telefono || '' }); }
  for (const s of solicitudes) if (!de.has(s.id)) { const c = clientes.find(x => tel(x.telefono).length === 10 && tel(x.telefono) === tel(s.telefono)); de.set(s.id, { clienteId: c?.id || null, nombre: c?.nombre || s.nombre, telefono: s.telefono }); }
  const quien = new Map();
  for (const x of [...visitas].sort((a, b) => a.inicio - b.inicio)) for (const id of partes(x.solicitud)) if (de.has(id)) quien.set(x.v, de.get(id));
  return quien;
}

export function analizaVisitas(todas, state, solicitudes, { dias = 30, ahora = Date.now() } = {}) {
  const hoy = new Date(ahora); hoy.setHours(0, 0, 0, 0);
  const ini = new Date(hoy); ini.setDate(ini.getDate() - dias + 1); const desde = ini.getTime(), antesDe = new Date(ini); antesDe.setDate(antesDe.getDate() - dias);
  const buenas = todas.filter(x => x && typeof x.v === 'string' && Number.isFinite(x.inicio)), V = buenas.filter(x => x.inicio >= desde).sort((a, b) => b.inicio - a.inicio), previas = buenas.filter(x => x.inicio < desde && x.inicio >= antesDe.getTime());
  const quien = quienEs(buenas, state, solicitudes), pidio = (x) => !!x.solicitud || x.paso >= 10;
  // el mismo cliente en dos teléfonos es una sola persona
  const llave = (x) => { const q = quien.get(x.v); return q?.clienteId || (q ? `t${q.telefono}` : x.v); };

  const embudo = ETAPAS.map((e, i) => { const n = V.filter(x => (pidio(x) ? 10 : x.paso) >= e.desde).length; return { ...e, n, aqui: i < ETAPAS.length - 1 ? V.filter(x => !pidio(x) && x.paso >= e.desde && x.paso < ETAPAS[i + 1].desde) : V.filter(pidio) }; });
  let fuga = null; for (let i = 1; i < embudo.length - 1; i++) { const de = embudo[i], a = embudo[i + 1]; if (de.n >= 5 && (!fuga || (de.n - a.n) / de.n > fuga.parte)) fuga = { de, a, parte: (de.n - a.n) / de.n }; }

  const ultima = new Map(); for (const x of buenas) if (pidio(x)) ultima.set(llave(x), Math.max(ultima.get(llave(x)) || 0, x.inicio));
  const medias = V.filter(x => !pidio(x) && x.paso >= 3 && x.pedido).map(x => ({ ...x, quien: quien.get(x.v) || null, regreso: (ultima.get(llave(x)) || 0) > x.inicio, veces: buenas.filter(y => y.v === x.v).length }));
  const perdidas = medias.filter(x => !x.regreso);

  const dia = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }, porDia = [];
  for (let i = 0; i < dias; i++) { const d = new Date(ini); d.setDate(d.getDate() + i); porDia.push({ t: d.getTime(), n: 0, s: 0 }); }
  const ix = new Map(porDia.map((d, i) => [d.t, i])); for (const x of V) { const d = porDia[ix.get(dia(x.inicio))]; if (d) { d.n++; if (pidio(x)) d.s++; } }

  const vistos = new Map(), pedidos = new Map(), origen = new Map(), franja = [0, 0, 0, 0], semana = Array(7).fill(0);
  for (const x of V) { for (const p of new Set([...partes(x.vistos), ...(pidio(x) ? partes(x.pedido) : [])])) pon(vistos, p); if (pidio(x)) for (const p of new Set(partes(x.pedido))) pon(pedidos, p); pon(origen, x.origen || 'directo'); const d = new Date(x.inicio), h = d.getHours(); franja[h < 6 ? 3 : h < 12 ? 0 : h < 18 ? 1 : 2]++; semana[d.getDay()]++; }

  const gente = new Map();
  for (const x of V) { const k = llave(x), g = gente.get(k) || { k, quien: quien.get(x.v) || null, n: 0, pidio: 0, ultima: 0, vistos: new Map() }; g.n++; if (pidio(x)) g.pidio++; g.ultima = Math.max(g.ultima, x.inicio); partes(x.vistos).forEach(p => pon(g.vistos, p)); gente.set(k, g); }
  const conPrecio = V.filter(x => pidio(x) && x.total > 0).map(x => x.total), seFue = perdidas.filter(x => x.paso === 9 && x.total > 0).map(x => x.total);
  const env = V.filter(pidio).length, ids = new Set(V.flatMap(x => partes(x.solicitud)));
  return {
    quien, veces: (v) => buenas.filter(y => y.v === v).length, n: V.length, antes: previas.length, personas: gente.size, solicitudes: env, solicitudesAntes: previas.filter(pidio).length, enVivo: V.filter(x => ahora - x.fin < 5 * 60e3 && !pidio(x)).length,
    aprobados: state.pedidos.filter(p => ids.has(p.solicitudId) && ['Pendiente', 'Preparado', 'Entregado'].includes(p.estado)).length,
    embudo, fuga, medias, perdido: perdidas.filter(x => x.paso >= 6).reduce((a, x) => a + (x.total || 0), 0), porDia, franja, semana,
    productos: [...vistos].map(([nombre, n]) => ({ nombre, n, pedidos: pedidos.get(nombre) || 0 })).sort((a, b) => b.n - a.n), origen: [...origen].sort((a, b) => b[1] - a[1]),
    gente: [...gente.values()].map(g => ({ ...g, favorito: [...g.vistos].sort((a, b) => b[1] - a[1])[0]?.[0] || '' })).sort((a, b) => b.n - a.n || b.ultima - a.ultima),
    precio: { pidieron: mediana(conPrecio), nPidieron: conPrecio.length, seFueron: mediana(seFue), nSeFueron: seFue.length },
  };
}
