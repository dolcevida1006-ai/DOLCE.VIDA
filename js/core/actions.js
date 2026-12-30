// =====================================================================
// ACCIONES DEL NEGOCIO — reglas que cambian datos (stock, pedidos, etc.)
// Las vistas llaman a estas funciones; nunca tocan el stock directamente.
// =====================================================================
import { store } from './store.js';
import { nuevoId, hoyISO, normalizarTexto } from './format.js';
import { mapa, consumoPedido, costoALaMedida, costoPresentacion, totalPedido, saldoPedido } from './calc.js';

const clonar = (o) => JSON.parse(JSON.stringify(o));

// ---------- Stock ----------

function moverStock(pedido, signo) {
  const recetasMap = mapa(store.get('recetas'));
  const cambios = [];
  for (const [insumoId, cantidad] of consumoPedido(pedido, recetasMap)) {
    const ins = store.byId('insumos', insumoId);
    if (!ins) continue;
    const nuevo = Math.max(0, (Number(ins.stock) || 0) + signo * cantidad);
    cambios.push({ ...ins, stock: Math.round(nuevo * 1000) / 1000 });
  }
  store.upsertMuchos('insumos', cambios);
}

export function registrarCompra(insumoId, { cantidad, precio = 0, nota = '' }) {
  const ins = clonar(store.byId('insumos', insumoId));
  if (!ins) return;
  const cant = Number(cantidad) || 0;
  ins.stock = (Number(ins.stock) || 0) + cant;
  if (precio > 0 && cant > 0) {
    ins.costo = precio / cant;
    ins.historial = [...(ins.historial || []), { fecha: hoyISO(), costo: ins.costo, cantidad: cant, precio, nota }].slice(-40);
  }
  store.upsert('insumos', ins);
  return ins;
}

export function ajustarStock(insumoId, nuevoStock) {
  const ins = clonar(store.byId('insumos', insumoId));
  if (!ins) return;
  ins.stock = Math.max(0, Number(nuevoStock) || 0);
  store.upsert('insumos', ins);
}

export function guardarInsumo(datos) {
  const previo = datos.id ? store.byId('insumos', datos.id) : null;
  const ins = { historial: [], minimo: 0, categoria: 'ingrediente', ...(previo ? clonar(previo) : {}), ...datos };
  if (!ins.id) ins.id = nuevoId('i');
  if (previo && ins.costo !== previo.costo && ins.costo > 0) {
    ins.historial = [...(ins.historial || []), { fecha: hoyISO(), costo: ins.costo, nota: 'Precio editado' }].slice(-40);
  } else if (!previo && ins.costo > 0) {
    ins.historial = [{ fecha: hoyISO(), costo: ins.costo, nota: 'Precio inicial' }];
  }
  // Si cambió la familia (ej. de g a pz), las recetas que lo usan quedan marcadas
  if (previo && previo.familia !== ins.familia) ins.revisar = [...(ins.revisar || []), `Cambiaste la unidad de “${ins.nombre}”. Revisa las recetas que lo usan.`];
  return store.upsert('insumos', ins);
}

export function recetasQueUsan(insumoId) {
  return store.get('recetas').filter(r =>
    (r.ingredientes || []).some(i => i.insumoId === insumoId) ||
    (r.presentaciones || []).some(p => (p.extras || []).some(e => e.insumoId === insumoId)));
}

export function eliminarInsumo(id) {
  const usadas = recetasQueUsan(id);
  if (usadas.length) return { bloqueado: usadas.map(r => r.nombre) };
  const antes = store.remove('insumos', id);
  return { deshacer: () => store.upsert('insumos', antes) };
}

// ---------- Recetas ----------

export function guardarReceta(receta) {
  const r = clonar(receta);
  if (!r.id) r.id = nuevoId('r');
  r.nombre = String(r.nombre || '').trim();
  r.revisar = r.revisar || [];
  return store.upsert('recetas', r);
}

export function duplicarReceta(id) {
  const r = clonar(store.byId('recetas', id));
  r.id = nuevoId('r');
  r.nombre = `${r.nombre} (copia)`;
  r.presentaciones = (r.presentaciones || []).map(p => ({ ...p, id: nuevoId('p') }));
  r.revisar = [];
  return store.upsert('recetas', r);
}

export function eliminarReceta(id) {
  const antes = store.remove('recetas', id);
  return { deshacer: () => store.upsert('recetas', antes) };
}

// ---------- Clientes ----------

export function asegurarCliente({ clienteId, nombre, telefono }) {
  const n = String(nombre || '').trim() || 'Sin nombre';
  let c = clienteId ? store.byId('clientes', clienteId) : null;
  if (!c || normalizarTexto(c.nombre) !== normalizarTexto(n)) {
    c = store.get('clientes').find(x => normalizarTexto(x.nombre) === normalizarTexto(n)) || null;
  }
  if (!c) {
    c = { id: nuevoId('c'), nombre: n, telefono: telefono || '', notas: '', creado: Date.now() };
    store.upsert('clientes', c, { silencioso: true });
  } else if (telefono && telefono !== c.telefono) {
    c = { ...c, telefono };
    store.upsert('clientes', c, { silencioso: true });
  }
  return c;
}

export function guardarCliente(datos) {
  const c = { notas: '', telefono: '', creado: Date.now(), ...datos };
  if (!c.id) c.id = nuevoId('c');
  const r = store.upsert('clientes', c);
  // Mantener el nombre actualizado en sus pedidos
  const cambios = store.get('pedidos').filter(p => p.clienteId === c.id && p.cliente !== c.nombre).map(p => ({ ...p, cliente: c.nombre }));
  if (cambios.length) store.upsertMuchos('pedidos', cambios);
  return r;
}

// ---------- Pedidos ----------

/** Recalcula costo unitario de cada renglón con precios actuales */
export function costearItems(items) {
  const insumosMap = mapa(store.get('insumos'));
  return items.map(it => {
    const r = store.byId('recetas', it.recetaId);
    if (r && it.porciones != null) return { ...it, costo: costoALaMedida(it, r, insumosMap) };
    const pres = r?.presentaciones?.find(p => p.id === it.presentacionId);
    return r && pres ? { ...it, nombre: r.nombre, presentacion: pres.nombre, costo: costoPresentacion(r, pres, insumosMap) } : it;
  });
}

export function guardarPedido(datos, { telefono } = {}) {
  const previo = datos.id ? store.byId('pedidos', datos.id) : null;
  const cliente = asegurarCliente({ clienteId: datos.clienteId, nombre: datos.cliente, telefono });
  const p = {
    pagos: [], notas: '', estado: 'Pendiente', stockDescontado: false, creado: Date.now(),
    ...(previo ? clonar(previo) : {}),
    ...clonar(datos),
    clienteId: cliente.id,
    cliente: cliente.nombre,
  };
  if (!p.id) p.id = nuevoId('o');
  p.items = costearItems(p.items || []);
  p.total = totalPedido(p);

  // Si un pedido entregado se edita, primero devolvemos su consumo anterior
  if (previo?.stockDescontado) { moverStock(previo, +1); p.stockDescontado = false; }
  if (p.estado === 'Entregado' && !p.stockDescontado) { moverStock(p, -1); p.stockDescontado = true; }
  return store.upsert('pedidos', p);
}

export function cambiarEstado(id, estado) {
  const p = clonar(store.byId('pedidos', id));
  if (!p) return null;
  const anterior = p.estado;
  if (estado === 'Entregado' && !p.stockDescontado) {
    p.items = costearItems(p.items || []);
    moverStock(p, -1);
    p.stockDescontado = true;
    const saldo = saldoPedido(p);
    if (saldo > 0.009) p.pagos = [...(p.pagos || []), { id: nuevoId('$'), monto: saldo, fecha: hoyISO(), nota: 'Liquidado al entregar' }];
  }
  if (anterior === 'Entregado' && estado !== 'Entregado' && p.stockDescontado) {
    moverStock(p, +1);
    p.stockDescontado = false;
    p.pagos = (p.pagos || []).filter(x => x.nota !== 'Liquidado al entregar');
  }
  p.estado = estado;
  store.upsert('pedidos', p);
  return { pedido: p, anterior };
}

export function registrarPago(id, monto, nota = '') {
  const p = clonar(store.byId('pedidos', id));
  if (!p || !(monto > 0)) return;
  const pago = { id: nuevoId('$'), monto: Number(monto), fecha: hoyISO(), nota };
  p.pagos = [...(p.pagos || []), pago];
  store.upsert('pedidos', p);
  return pago;
}

export function eliminarPago(id, pagoId) {
  const p = clonar(store.byId('pedidos', id));
  if (!p) return;
  p.pagos = (p.pagos || []).filter(x => x.id !== pagoId);
  store.upsert('pedidos', p);
}

export function eliminarPedido(id) {
  const antes = store.remove('pedidos', id);
  return { deshacer: () => store.upsert('pedidos', antes) };
}

export function duplicarPedido(id) {
  const p = clonar(store.byId('pedidos', id));
  delete p.solicitudId; delete p.solicitado; delete p.folio; // el pedido repetido ya no es aquella solicitud
  return {
    ...p,
    id: null,
    estado: 'Pendiente',
    pagos: [],
    stockDescontado: false,
    fecha: hoyISO(),
    items: p.items.map(it => ({ ...it, id: nuevoId('l') })),
  };
}

export function descartarRevision(idProblema) {
  const lista = [...(store.ajustes.revisionesDescartadas || []), idProblema];
  store.setAjustes({ revisionesDescartadas: lista.slice(-300) });
}
