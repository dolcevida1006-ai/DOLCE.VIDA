// Alertas cuando sube el precio de un insumo: qué productos pierden margen
// y a cuánto subirlos para conservarlo.
import { store } from '../core/store.js';
import { dinero, esc, fechaAmigable } from '../core/format.js';
import { formatearCosto } from '../core/units.js';
import { alertasPrecio } from '../core/analitica.js';
import * as acc from '../core/actions.js';
import { icon } from '../ui/icons.js';
import { abrirSheet, toast } from '../ui/ui.js';
import { redondearPrecio } from './analisisPro.js';

const llave = (a) => `${a.insumo.id}@${a.fecha}`;

export function alertasPendientes() {
  const vistas = new Set(store.ajustes.alertasVistas || []);
  return alertasPrecio(store.state).filter(a => a.afectados.length && !vistas.has(llave(a)));
}

export function descartarAlerta(a) {
  store.setAjustes({ alertasVistas: [...(store.ajustes.alertasVistas || []), llave(a)].slice(-60) });
}

export function abrirAlertaPrecio(insumoId) {
  let off = null;
  const sheet = abrirSheet({ alto: 'full', titulo: 'Subió un insumo', contenido: '<div data-c></div>', onClose: () => off?.() });
  const pintar = () => {
    const a = alertasPrecio(store.state).find(x => x.insumo.id === insumoId);
    if (!a) { sheet.cerrar(); return; }
    const fam = a.insumo.familia;
    sheet.cuerpo.querySelector('[data-c]').innerHTML = `
      <div class="aviso rojo">${icon('alerta')}<div><b>${esc(a.insumo.nombre)} subió ${Math.round(a.subida * 100)}%</b>
        ${formatearCosto(a.antes, fam)} → ${formatearCosto(a.ahora, fam)} · ${esc(fechaAmigable(a.fecha))}</div></div>
      <p class="muted mt" style="font-size:.88rem">Estos productos lo usan. Para conservar el margen que tenían, te sugiero el precio de la derecha.</p>
      <div class="tarjeta mt" style="padding:4px 16px">${a.afectados.map((x, i) => {
        const sugerido = x.margenViejo < 100 ? redondearPrecio(x.costoNuevo / (1 - x.margenViejo / 100)) : x.pres.precio;
        const yaEsta = sugerido <= x.pres.precio;
        return `<div class="renglon">
          <div class="renglon-txt"><b>${esc(x.receta.nombre)} <span class="tenue">· ${esc(x.pres.nombre)}</span></b>
            <small>Costo ${dinero(x.costoViejo)} → ${dinero(x.costoNuevo)} · margen ${Math.round(x.margenViejo)}% → <b style="color:var(--rojo)">${Math.round(x.margenNuevo)}%</b></small></div>
          ${yaEsta ? `<span class="etiqueta verde">${dinero(x.pres.precio)} ok</span>`
            : `<button class="btn btn-suave btn-chico" data-subir="${i}" data-precio="${sugerido}">${dinero(x.pres.precio)} → ${dinero(sugerido)}</button>`}
        </div>`;
      }).join('')}</div>
      <button class="btn btn-borde btn-bloque mt" data-visto>${icon('check', { size: 18 })}Entendido, ya lo vi</button>`;
    sheet.cuerpo.querySelectorAll('[data-subir]').forEach(b => b.onclick = () => {
      const x = a.afectados[Number(b.dataset.subir)];
      const r = JSON.parse(JSON.stringify(store.byId('recetas', x.receta.id)));
      const pres = r.presentaciones.find(p => p.id === x.pres.id);
      const anterior = pres.precio;
      pres.precio = Number(b.dataset.precio);
      acc.guardarReceta(r);
      toast(`${r.nombre} · ${pres.nombre}: ahora ${dinero(pres.precio)}`, { accion: { label: 'Deshacer', fn: () => { pres.precio = anterior; acc.guardarReceta(r); } } });
    });
    sheet.cuerpo.querySelector('[data-visto]').onclick = () => { descartarAlerta(a); sheet.cerrar(); };
  };
  pintar();
  off = store.on((m) => { if (m.col === 'recetas' || m.col === 'insumos') pintar(); });
}
