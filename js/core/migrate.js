// =====================================================================
// MIGRACIÓN v1 -> v2
// Convierte los datos del formato anterior (localStorage *_dolce_vida o
// el archivo backup_dolce_vida.json) al nuevo modelo con unidades base,
// presentaciones de venta y referencias por id. No borra nada del original.
// =====================================================================
import { aBase, familiaDe, normalizarUnidad } from './units.js';
import { nuevoId, hoyISO, normalizarTexto } from './format.js';
import { costoReceta, costoPresentacion, mapa, totalPedido } from './calc.js';

export const VERSION = 2;

export const AJUSTES_DEFAULT = {
  id: 'general',
  negocio: 'Dolce.vida',
  margen: 70,
  tema: 'auto',
  diasSuper: 4,
  revisionesDescartadas: [],
  horasTrabajo: 20,   // horas de trabajo a la semana (plan de producción)
  horasHorno: 12,     // horas de horno disponibles a la semana
  presupuestoSemana: 0,
};

const EMPAQUE = /(caja|domo|base pastel|capacillo|etiqueta|papel|vaso|bolsa|listón|liston|charola)/i;

function parseMaybe(v) {
  if (v == null) return [];
  if (typeof v === 'string') { try { return JSON.parse(v) || []; } catch { return []; } }
  return Array.isArray(v) ? v : [];
}

export function esV1(obj) {
  return !!obj && typeof obj === 'object' && ('pedidos_dolce_vida' in obj || 'inventario_dolce_vida' in obj || 'recetas_dolce_vida' in obj);
}

export function esV2(obj) {
  return !!obj && typeof obj === 'object' && obj.version === VERSION && Array.isArray(obj.insumos);
}

const moda = (arr) => {
  const c = new Map();
  arr.forEach(x => c.set(x, (c.get(x) || 0) + 1));
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};

export function migrarV1(raw) {
  const invV1 = parseMaybe(raw.inventario_dolce_vida);
  const recV1 = parseMaybe(raw.recetas_dolce_vida);
  const pedV1 = parseMaybe(raw.pedidos_dolce_vida);

  // ---------- Insumos ----------
  const insumos = [];
  const porNombre = new Map();
  for (const v of invV1) {
    const nombre = String(v.nombre || '').trim();
    if (!nombre) continue;
    const unidad = normalizarUnidad(v.unidad) || 'pz';
    let familia = familiaDe(unidad) || 'pieza';
    const revisar = [];
    let stock = aBase(v.cantidad, unidad);
    const base = Number(v.cantidadBase) || 0;
    let costo = base > 0 ? (Number(v.precioCompra) || 0) / aBase(base, unidad) : 0;
    // "Base Pastel 70x50" estaba en gramos pero es una pieza: se detecta por cubrir 1 unidad con precio alto
    if (familia !== 'pieza' && base > 0 && base <= 1 && (Number(v.precioCompra) || 0) >= 5) {
      familia = 'pieza';
      stock = Number(v.cantidad) || 0;
      costo = (Number(v.precioCompra) || 0) / base;
      revisar.push(`“${nombre}” estaba registrado en ${unidad} pero parece ser una pieza. Lo cambié a piezas; verifica.`);
    }
    const ins = {
      id: nuevoId('i'),
      nombre,
      familia,
      unidad: familia === 'pieza' ? 'pz' : unidad,
      stock: Math.max(0, stock),
      costo,
      minimo: 0,
      categoria: EMPAQUE.test(nombre) ? 'empaque' : 'ingrediente',
      historial: costo > 0 ? [{ fecha: hoyISO(), costo, nota: 'Precio inicial (migrado)' }] : [],
      revisar,
    };
    insumos.push(ins);
    porNombre.set(normalizarTexto(nombre), ins);
  }

  const obtenerInsumo = (nombre, unidadIng) => {
    const k = normalizarTexto(nombre);
    if (porNombre.has(k)) return porNombre.get(k);
    const familia = familiaDe(unidadIng) || 'pieza';
    const ins = {
      id: nuevoId('i'), nombre: String(nombre).trim(), familia, unidad: familia === 'peso' ? 'g' : familia === 'volumen' ? 'ml' : 'pz',
      stock: 0, costo: 0, minimo: 0, categoria: EMPAQUE.test(nombre) ? 'empaque' : 'ingrediente', historial: [],
      revisar: [`“${String(nombre).trim()}” se usaba en una receta pero no existía en el stock. Lo creé sin precio.`],
    };
    insumos.push(ins);
    porNombre.set(k, ins);
    return ins;
  };

  // ---------- Recetas (ingredientes) ----------
  const recetas = [];
  const recetaPorIdV1 = new Map();
  const recetaPorNombre = new Map();
  for (const r of recV1) {
    const nombre = String(r.nombre || '').trim();
    const revisar = [];
    const ingredientes = (r.ingredientes || []).map(ing => {
      const ins = obtenerInsumo(ing.nombre, ing.unidad);
      const u = normalizarUnidad(ing.unidad) || (ins.familia === 'peso' ? 'g' : ins.familia === 'volumen' ? 'ml' : 'pz');
      let cantidad;
      let unidad = u;
      if (familiaDe(u) === ins.familia) {
        cantidad = aBase(ing.cantidad, u);
      } else {
        cantidad = Number(ing.cantidad) || 0;
        unidad = ins.familia === 'peso' ? 'g' : ins.familia === 'volumen' ? 'ml' : 'pz';
        revisar.push(`En “${nombre}”, “${ins.nombre}” estaba en ${ing.unidad || 'sin unidad'} pero se mide en ${unidad}. Dejé ${cantidad} ${unidad}; verifica.`);
      }
      return { insumoId: ins.id, cantidad, unidad };
    });
    const receta = {
      id: String(r.id || nuevoId('r')),
      nombre,
      rinde: Math.max(1, Number(r.porciones) || 1),
      ingredientes,
      presentaciones: [],
      foto: null,
      notas: '',
      revisar,
      _precioV1: Number(r.precioVenta) || 0,
    };
    recetas.push(receta);
    recetaPorIdV1.set(String(r.id), receta);
    recetaPorNombre.set(normalizarTexto(nombre), receta);
  }

  const buscarReceta = (item) => recetaPorIdV1.get(String(item.recetaId)) || recetaPorNombre.get(normalizarTexto(item.nombre));

  // ---------- Inferir rendimiento de recetas "de 1" que se vendían por pieza ----------
  const ventasPorReceta = new Map();
  for (const p of pedV1) {
    for (const it of p.productos || []) {
      const r = buscarReceta(it);
      if (!r) continue;
      if (!ventasPorReceta.has(r.id)) ventasPorReceta.set(r.id, []);
      ventasPorReceta.get(r.id).push({ cantidad: Number(it.cantidad) || 0, precio: Number(it.precioFinal) || 0 });
    }
  }

  const insumosMap = mapa(insumos);
  for (const r of recetas) {
    const pv = r._precioV1;
    const ventas = ventasPorReceta.get(r.id) || [];
    let precioPieza = null;
    if (r.rinde === 1 && pv > 0) {
      const porPieza = ventas.filter(v => v.precio > 0 && v.precio < pv * 0.3 && v.cantidad > 1);
      if (porPieza.length >= 2) {
        const nuevoRinde = moda(porPieza.map(v => v.cantidad));
        if (nuevoRinde > 1) {
          r.rinde = nuevoRinde;
          precioPieza = moda(porPieza.map(v => v.precio));
          r.revisar.push(`“${r.nombre}” decía rendir 1, pero la vendías por pieza a $${precioPieza}. Calculé que rinde ${nuevoRinde} piezas; verifica.`);
        }
      }
    }
    const costoTotal = costoReceta(r, insumosMap).total;
    // Si ya la vendías por pieza, ese precio manda (es el dato real)
    if (precioPieza == null && r.rinde > 1) {
      const precioCompleto = pv > costoTotal * 0.6 ? pv : pv * r.rinde;
      const piezas = ventas.filter(v => v.precio > 0 && v.precio < precioCompleto * 0.5).map(v => v.precio);
      if (piezas.length) precioPieza = moda(piezas);
    }
    if (r.rinde === 1) {
      r.presentaciones = [{ id: nuevoId('p'), nombre: 'Completo', porciones: 1, precio: pv, extras: [] }];
    } else {
      // ¿El precio anterior era por la receta completa o por pieza?
      const esPrecioCompleto = pv > costoTotal * 0.6;
      const pieza = precioPieza ?? (esPrecioCompleto ? Math.ceil(pv / r.rinde) : pv);
      const completo = esPrecioCompleto ? pv : Math.round(pieza * r.rinde);
      r.presentaciones = [
        { id: nuevoId('p'), nombre: 'Pieza', porciones: 1, precio: pieza, extras: [] },
        { id: nuevoId('p'), nombre: `Completo (${r.rinde} pz)`, porciones: r.rinde, precio: completo, extras: [] },
      ];
      if (/cupcake/i.test(r.nombre) && r.rinde >= 6) {
        r.presentaciones.splice(1, 0, { id: nuevoId('p'), nombre: 'Caja de 6', porciones: 6, precio: pieza * 6, extras: [] });
      }
    }
    delete r._precioV1;
  }

  // ---------- Clientes ----------
  const clientes = [];
  const clientePorNombre = new Map();
  const obtenerCliente = (nombre, creado) => {
    const n = String(nombre || 'Sin nombre').trim() || 'Sin nombre';
    const k = normalizarTexto(n);
    if (!clientePorNombre.has(k)) {
      const c = { id: nuevoId('c'), nombre: n, telefono: '', notas: '', creado: creado || Date.now() };
      clientes.push(c);
      clientePorNombre.set(k, c);
    }
    return clientePorNombre.get(k);
  };

  // ---------- Pedidos ----------
  const recetasMap = mapa(recetas);
  const pedidos = pedV1.map(p => {
    const creado = Number(p.id) > 1e12 ? Number(p.id) : Date.now();
    const cliente = obtenerCliente(p.cliente, creado);
    const lista = p.productos || [{ recetaId: p.recetaId, nombre: p.producto, cantidad: p.cantidad, precioFinal: 0 }];
    const items = lista.map(it => {
      const r = buscarReceta(it);
      const precio = Number(it.precioFinal) || 0;
      let pres = null;
      if (r) {
        const completo = r.presentaciones.find(x => Number(x.porciones) === Number(r.rinde)) || r.presentaciones[r.presentaciones.length - 1];
        const pieza = r.presentaciones.find(x => Number(x.porciones) === 1);
        pres = (pieza && completo !== pieza && precio < (completo.precio || 0) * 0.5) ? pieza : completo;
      }
      return {
        id: nuevoId('l'),
        recetaId: r ? r.id : null,
        presentacionId: pres ? pres.id : null,
        nombre: r ? r.nombre : String(it.nombre || 'Producto').trim(),
        presentacion: pres ? pres.nombre : '',
        cantidad: Number(it.cantidad) || 0,
        precio,
        costo: r && pres ? costoPresentacion(recetasMap.get(r.id), pres, insumosMap) : Number(it.costoProduccion) || 0,
      };
    });
    const total = parseFloat(p.total);
    const ped = {
      id: String(p.id || nuevoId('o')),
      clienteId: cliente.id,
      cliente: cliente.nombre,
      items,
      total: Number.isFinite(total) ? total : 0,
      pagos: [],
      fecha: p.fecha || hoyISO(),
      hora: p.hora || '12:00',
      notas: p.notas || '',
      estado: ['Cotización', 'Pendiente', 'Preparado', 'Entregado'].includes(p.estado) ? p.estado : 'Pendiente',
      stockDescontado: p.estado === 'Entregado',
      creado,
      actualizado: Date.now(),
    };
    if (!ped.total) ped.total = totalPedido(ped);
    if (ped.estado === 'Entregado' && ped.total > 0) {
      ped.pagos.push({ id: nuevoId('$'), monto: ped.total, fecha: ped.fecha, nota: 'Pagado (histórico)' });
    }
    return ped;
  });

  const estado = {
    version: VERSION,
    insumos,
    recetas,
    pedidos,
    clientes,
    gastos: [],
    plantillas: [],
    ajustes: { ...AJUSTES_DEFAULT },
  };
  aplicarCorrecciones(estado);
  return estado;
}

/**
 * Correcciones verificadas a mano sobre los datos reales de Dolce.vida.
 * Se aplican una sola vez (ajustes.correcciones) y regresan la lista de cambios.
 */
export const VERSION_CORRECCIONES = 1;
export function aplicarCorrecciones(estado) {
  const cambios = [];
  if ((estado.ajustes?.correcciones || 0) >= VERSION_CORRECCIONES) return cambios;
  const n = (t) => normalizarTexto(t);
  const hoy = new Date().toISOString().slice(0, 10);
  for (const ins of estado.insumos || []) {
    // Existencias imposibles (errores de captura): se ponen en 0 para recontar
    const limite = ins.familia === 'pieza' ? 400 : 60000;
    if ((ins.stock || 0) > limite) {
      ins.historial = [...(ins.historial || []), { fecha: hoy, costo: ins.costo, nota: `Existencia corregida: ${Math.round(ins.stock)} era un error de captura` }];
      ins.stock = 0;
      cambios.push(`${ins.nombre}: existencia imposible, puesta en 0 para recontar`);
    }
    // "Base Pastel 70x50" es una pieza (ya convertida); la nota queda resuelta
    if (n(ins.nombre).includes('base pastel 70x50')) ins.revisar = [];
  }
  for (const r of estado.recetas || []) {
    const nombre = n(r.nombre);
    // Verificado: la Carlota rinde 12 rebanadas y usa 12 domos; la plancha usa 1 base
    if (nombre.includes('carlota') || nombre.includes('plancha')) {
      if (r.revisar?.length) cambios.push(`${r.nombre.trim()}: conversiones confirmadas`);
      r.revisar = [];
    }
  }
  estado.ajustes = { ...(estado.ajustes || {}), correcciones: VERSION_CORRECCIONES };
  return cambios;
}

/** Acepta v1 o v2 y regresa siempre v2 */
export function normalizarRespaldo(obj) {
  if (esV2(obj)) {
    return {
      version: VERSION,
      insumos: obj.insumos || [],
      recetas: obj.recetas || [],
      pedidos: obj.pedidos || [],
      clientes: obj.clientes || [],
      gastos: obj.gastos || [],
      plantillas: [...(obj.plantillas || []), ...(obj.ajustes?.plantillas || [])],
      ajustes: { ...AJUSTES_DEFAULT, ...(obj.ajustes || {}), plantillas: undefined },
    };
  }
  if (esV1(obj)) return migrarV1(obj);
  throw new Error('El archivo no parece un respaldo de Dolce.vida');
}
