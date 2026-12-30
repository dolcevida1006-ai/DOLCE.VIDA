// Acomodos alternativos de la hoja de cotización (además del clásico con banda).
// Reciben `d` (datos ya escapados y con formato) y `t` (colores de la plantilla).
// Todo va con estilos en línea: html2canvas "fotografía" la hoja tal cual.
// Las fotos van como fondo porque html2canvas no respeta object-fit.
const ANCHO = 794;
const ALTO = 1000;
const SERIF = "'Cormorant Garamond',Georgia,serif";

export const foto = (src, estilo) => `<div style="${estilo};background-image:url('${src}');background-size:cover;background-position:center"></div>`;
const logo = (tam, extra = '') => foto('img/logo-600.jpg', `width:${tam}px;height:${tam}px;border-radius:50%;flex:none;${extra}`);
const hoja = (t, estilo, contenido) => `<div style="width:${ANCHO}px;min-height:${ALTO}px;position:relative;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;background:${t.fondo};color:${t.tinta};font-family:Nunito,Arial,sans-serif;${estilo}">${contenido}</div>`;
const detalle = (it) => [it.presentacion, it.cantidad !== 1 ? `${it.cantidad} × ${it.precio}` : ''].filter(Boolean).join('&nbsp;&nbsp;');
const abonos = (d, t) => d.pagado ? `<div>Anticipo recibido <b style="color:${t.tinta}">${d.pagado}</b></div><div>Resta por pagar <b style="color:${t.tinta}">${d.saldo}</b></div>` : '';
const inicial = (it, t, tam) => `<div style="height:${tam}px;background:${t.linea};display:flex;align-items:center;justify-content:center;font-family:${SERIF};font-size:${Math.round(tam * .5)}px;color:${t.acento}">${it.inicial}</div>`;

/** Mucho aire, letra grande y líneas finas */
function minimal(d, t) {
  return hoja(t, 'padding:72px 76px 56px', `
    <div style="display:flex;align-items:center;gap:20px">${logo(72)}
      <div style="flex:1;font-family:${SERIF};font-size:32px;font-weight:600">${d.negocio}</div>
      <div style="text-align:right;font-size:13px;line-height:1.6;color:${t.suave}">Folio ${d.folio}<br>${d.emitida}</div></div>
    <div style="font-family:${SERIF};font-size:82px;font-weight:500;line-height:1;margin-top:64px">Cotización</div>
    <div style="font-size:17px;line-height:1.7;margin-top:22px;color:${t.suave}">Para <b style="color:${t.tinta}">${d.cliente}</b><br>Entrega: <b style="color:${t.tinta}">${d.entrega}${d.hora ? `, ${d.hora}` : ''}</b></div>
    <div style="margin-top:44px;border-top:1.5px solid ${t.tinta}">${d.items.map(it => `
      <div style="display:flex;gap:24px;align-items:baseline;padding:20px 0;border-bottom:1px solid ${t.linea}">
        <div style="flex:1"><div style="font-size:19px;font-weight:700">${it.nombre}</div><div style="font-size:14px;color:${t.suave};margin-top:3px">${detalle(it)}</div></div>
        <div style="font-size:19px;white-space:nowrap">${it.importe}</div></div>`).join('')}</div>
    <div style="display:flex;align-items:flex-end;margin-top:30px"><div style="flex:1;font-size:14px;line-height:1.7;color:${t.suave}">${abonos(d, t)}</div>
      <div style="text-align:right"><div style="font-size:15px;color:${t.suave}">Total</div><div style="font-family:${SERIF};font-size:58px;font-weight:600;line-height:1">${d.total}</div></div></div>
    ${d.notas ? `<div style="margin-top:30px;font-size:15px;line-height:1.6"><b>Notas.</b> ${d.notas}</div>` : ''}
    <div style="flex:1;min-height:40px"></div>
    <div style="font-size:13px;line-height:1.6;color:${t.suave}">${d.condiciones}${d.contacto ? `<br>${d.contacto}` : ''}</div>`);
}

const RAMA = (c) => `<svg width="150" height="150" viewBox="0 0 150 150" style="display:block"><g fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"><path d="M8,142 C14,80 60,26 142,8"/></g><g fill="${c}">${[[16, 104, -72], [30, 74, -58], [52, 48, -44], [80, 28, -30], [112, 15, -18]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0,0 C6,-12 20,-14 28,-8 C20,0 8,4 0,0Z" opacity=".9"/><path d="M0,0 C6,12 20,14 28,8 C20,0 8,-4 0,0Z" opacity=".55"/></g>`).join('')}<circle cx="142" cy="8" r="5"/><circle cx="8" cy="142" r="5"/></g></svg>`;

/** Todo centrado dentro de un marco, como invitación */
function marco(d, t) {
  const esquina = (pos, giro) => `<div style="position:absolute;${pos};width:150px;height:150px;transform:rotate(${giro}deg)">${RAMA(t.acento)}</div>`;
  return hoja(t, 'padding:84px 104px 76px;text-align:center', `
    <div style="position:absolute;top:26px;right:26px;bottom:26px;left:26px;border:1.5px solid ${t.acento}"></div>
    <div style="position:absolute;top:34px;right:34px;bottom:34px;left:34px;border:1px solid ${t.linea}"></div>
    ${esquina('top:42px;left:42px', 0)}${esquina('top:42px;right:42px', 90)}${esquina('bottom:42px;right:42px', 180)}${esquina('bottom:42px;left:42px', 270)}
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;flex:1">
      ${logo(104)}
      <div style="font-family:${SERIF};font-size:30px;font-weight:600;margin-top:12px">${d.negocio}</div>
      <div style="font-family:${SERIF};font-style:italic;font-size:24px;color:${t.acento};margin-top:26px">${t.dedicatoria || 'Con cariño para'}</div>
      <div style="font-family:${SERIF};font-size:60px;font-weight:500;line-height:1.1">${d.cliente}</div>
      <div style="font-size:16px;color:${t.suave};margin-top:12px">${d.entrega}${d.hora ? `, ${d.hora}` : ''}</div>
      <div style="width:100%;margin-top:34px">${d.items.map(it => `
        <div style="padding:13px 0;border-bottom:1px solid ${t.linea};display:flex;align-items:center;gap:18px;text-align:left">
          <div style="flex:1"><div style="font-family:${SERIF};font-size:26px;font-weight:600;line-height:1.1">${it.nombre}</div><div style="font-size:13px;color:${t.suave};margin-top:3px">${detalle(it)}</div></div>
          <div style="font-family:${SERIF};font-size:25px;font-weight:600;white-space:nowrap">${it.importe}</div></div>`).join('')}</div>
      <div style="font-family:${SERIF};font-style:italic;font-size:24px;color:${t.acento};margin-top:28px">Total</div>
      <div style="font-family:${SERIF};font-size:56px;font-weight:600;line-height:1">${d.total}</div>
      <div style="font-size:14px;line-height:1.7;color:${t.suave};margin-top:10px">${abonos(d, t)}</div>
      ${d.notas ? `<div style="font-size:15px;line-height:1.6;margin-top:18px;max-width:460px">${d.notas}</div>` : ''}
      <div style="flex:1;min-height:30px"></div>
      <div style="font-family:${SERIF};font-style:italic;font-size:26px;color:${t.acento}">${d.saludo}</div>
      <div style="font-size:12.5px;line-height:1.6;color:${t.suave};margin-top:12px;max-width:400px">${d.condiciones}${d.contacto ? `<br>${d.contacto}` : ''}</div>
      <div style="font-size:12px;color:${t.suave};margin-top:8px">Folio ${d.folio}</div>
    </div>`);
}

/** Las fotos de los productos en grande, dos por renglón */
function galeria(d, t) {
  const sola = d.items.length === 1;
  const ancho = sola ? 682 : 329;
  const alto = sola ? 380 : 230;
  return hoja(t, '', `
    <div style="display:flex;align-items:center;gap:20px;padding:40px 56px 34px;background:${t.banda};color:${t.bandaTinta}">${logo(84)}
      <div style="flex:1"><div style="font-family:${SERIF};font-size:42px;font-weight:600;line-height:1">${d.negocio}</div><div style="font-size:14px;margin-top:7px;opacity:.85">Cotización ${d.folio}, ${d.emitida}</div></div></div>
    <div style="padding:34px 56px 44px;display:flex;flex-direction:column;flex:1">
      <div style="font-family:${SERIF};font-size:44px;font-weight:600;line-height:1.1">${d.cliente}, esto es para ti</div>
      <div style="font-size:16px;color:${t.suave};margin-top:8px">Lo recibes el <b style="color:${t.tinta}">${d.entrega}${d.hora ? `, ${d.hora}` : ''}</b></div>
      <div style="display:flex;flex-wrap:wrap;gap:24px;margin-top:28px">${d.items.map(it => `
        <div style="width:${ancho}px;background:${t.papel};border-radius:22px;overflow:hidden;border:1px solid ${t.linea}">
          ${it.foto ? foto(it.foto, `height:${alto}px`) : inicial(it, t, sola ? 240 : alto)}
          <div style="padding:16px 20px 18px;display:flex;gap:12px;align-items:flex-start">
            <div style="flex:1"><div style="font-family:${SERIF};font-size:24px;font-weight:700;line-height:1.1">${it.nombre}</div><div style="font-size:13px;color:${t.suave};margin-top:4px">${detalle(it)}</div></div>
            <div style="font-size:18px;font-weight:800;color:${t.acento};white-space:nowrap">${it.importe}</div></div></div>`).join('')}</div>
      ${d.notas ? `<div style="font-size:15px;line-height:1.6;margin-top:26px"><b>Notas.</b> ${d.notas}</div>` : ''}
      <div style="flex:1;min-height:28px"></div>
      <div style="display:flex;align-items:center;background:${t.sello};color:${t.selloTinta};border-radius:22px;padding:20px 28px">
        <div style="flex:1;font-size:14px;line-height:1.6">${d.pagado ? `Anticipo recibido ${d.pagado}<br>Resta por pagar ${d.saldo}` : d.saludo}</div>
        <div style="font-size:16px;margin-right:16px">Total</div><div style="font-family:${SERIF};font-size:46px;font-weight:700;line-height:1">${d.total}</div></div>
      <div style="font-size:13px;line-height:1.6;color:${t.suave};text-align:center;margin-top:22px">${d.condiciones}${d.contacto ? `<br>${d.contacto}` : ''}</div>
    </div>`);
}

/** Notita de compra sobre fondo de cuadritos, como mantel */
function notita(d, t) {
  const ancho = 520;
  const dientes = (abajo) => `<svg width="${ancho}" height="14" viewBox="0 0 ${ancho} 14" style="display:block"><path d="${abajo ? `M0,0 H${ancho} ${Array.from({ length: 26 }, (_, i) => `L${ancho - i * 20 - 10},14 L${ancho - (i + 1) * 20},0`).join(' ')}Z` : `M0,14 ${Array.from({ length: 26 }, (_, i) => `L${i * 20 + 10},0 L${(i + 1) * 20},14`).join(' ')}Z`}" fill="${t.papel}"/></svg>`;
  const corte = `<div style="border-top:2px dashed ${t.linea};margin:20px 0"></div>`;
  const cuadros = Array.from({ length: 10 }, (_, i) => `<div style="position:absolute;top:0;bottom:0;left:${i * 80}px;width:40px;background:${t.banda};opacity:.5"></div>`).join('')
    + `<svg width="${ANCHO}" height="3000" style="position:absolute;top:0;left:0">${Array.from({ length: 38 }, (_, i) => `<rect x="0" y="${i * 80}" width="${ANCHO}" height="40" fill="${t.banda}" opacity=".5"/>`).join('')}</svg>`;
  return hoja(t, 'align-items:center;justify-content:center;padding:52px 0', `${cuadros}
    <div style="position:relative;width:${ancho}px">${dientes(false)}
      <div style="background:${t.papel};padding:24px 44px 30px">
        <div style="display:flex;flex-direction:column;align-items:center;text-align:center">${logo(96)}
          <div style="font-family:${SERIF};font-size:38px;font-weight:700;margin-top:8px;line-height:1.1">${d.negocio}</div>
          <div style="font-size:14px;color:${t.suave};margin-top:6px">Cotización ${d.folio}<br>${d.emitida}</div></div>
        ${corte}
        <div style="font-size:16px;line-height:1.8"><div style="display:flex"><span style="flex:1;color:${t.suave}">Para</span><b>${d.cliente}</b></div>
          <div style="display:flex;gap:12px"><span style="flex:1;color:${t.suave}">Entrega</span><b style="text-align:right">${d.entrega}${d.hora ? `<br>${d.hora}` : ''}</b></div></div>
        ${corte}
        ${d.items.map(it => `<div style="display:flex;gap:14px;padding:8px 0;font-size:17px"><b style="color:${t.acento};width:28px">${it.cantidad}</b><div style="flex:1"><b>${it.nombre}</b><div style="font-size:13px;color:${t.suave}">${[it.presentacion, `${it.precio} c/u`].filter(Boolean).join('&nbsp;&nbsp;')}</div></div><b style="white-space:nowrap">${it.importe}</b></div>`).join('')}
        ${corte}
        <div style="display:flex;align-items:baseline"><span style="flex:1;font-size:22px;font-weight:800">Total</span><span style="font-size:36px;font-weight:900;color:${t.acento}">${d.total}</span></div>
        <div style="font-size:14px;line-height:1.7;color:${t.suave};margin-top:6px">${abonos(d, t)}</div>
        ${d.notas ? `<div style="background:${t.fondo};border-radius:12px;padding:12px 16px;font-size:14px;line-height:1.5;margin-top:16px">${d.notas}</div>` : ''}
        <div style="text-align:center;font-family:${SERIF};font-style:italic;font-size:25px;color:${t.acento};margin-top:24px">${d.saludo}</div>
        <div style="text-align:center;font-size:12.5px;line-height:1.6;color:${t.suave};margin-top:10px">${d.condiciones}${d.contacto ? `<br>${d.contacto}` : ''}</div>
      </div>${dientes(true)}</div>`);
}

/** Columna de color a la izquierda con los datos; productos a la derecha */
function lateral(d, t) {
  const dato = (titulo, valor) => `<div style="margin-top:26px"><div style="font-size:13px;opacity:.75">${titulo}</div><div style="font-size:17px;font-weight:700;line-height:1.35;margin-top:3px">${valor}</div></div>`;
  return hoja(t, 'flex-direction:row', `
    <div style="width:262px;box-sizing:border-box;flex:none;background:${t.banda};color:${t.bandaTinta};padding:52px 32px 44px;display:flex;flex-direction:column">
      ${logo(128)}
      <div style="font-family:${SERIF};font-size:38px;font-weight:600;line-height:1;margin-top:22px">${d.negocio}</div>
      <div style="height:16px"></div>
      ${dato('Para', d.cliente)}${dato('Entrega', `${d.entrega}${d.hora ? `<br>${d.hora}` : ''}`)}${dato('Folio', d.folio)}${dato('Emitida', d.emitida)}
      <div style="flex:1;min-height:40px"></div>
      <div style="font-size:13px;line-height:1.7">${d.contacto.replace(/(&nbsp;){3}/g, '<br>')}</div></div>
    <div style="flex:1;min-width:0;padding:56px 44px 44px;display:flex;flex-direction:column">
      <div style="font-family:${SERIF};font-size:62px;font-weight:600;line-height:1;color:${t.acento}">Cotización</div>
      <div style="margin-top:32px">${d.items.map(it => `
        <div style="display:flex;align-items:center;gap:18px;padding:16px 0;border-bottom:1px solid ${t.linea}">
          ${it.foto ? foto(it.foto, 'width:84px;height:84px;border-radius:18px;flex:none') : `<div style="width:84px;border-radius:18px;overflow:hidden;flex:none">${inicial(it, t, 84)}</div>`}
          <div style="flex:1;min-width:0"><div style="font-size:18px;font-weight:800;line-height:1.25">${it.nombre}</div><div style="font-size:14px;color:${t.suave};margin-top:3px">${detalle(it)}</div></div>
          <div style="font-size:18px;font-weight:800;white-space:nowrap">${it.importe}</div></div>`).join('')}</div>
      <div style="display:flex;align-items:baseline;margin-top:28px"><span style="flex:1;font-size:20px;font-weight:700">Total</span><span style="font-family:${SERIF};font-size:54px;font-weight:700;line-height:1;color:${t.acento}">${d.total}</span></div>
      <div style="font-size:14px;line-height:1.7;color:${t.suave};text-align:right;margin-top:8px">${abonos(d, t)}</div>
      ${d.notas ? `<div style="background:${t.papel};border-radius:18px;padding:16px 20px;font-size:14.5px;line-height:1.6;margin-top:24px"><b>Notas.</b> ${d.notas}</div>` : ''}
      <div style="flex:1;min-height:36px"></div>
      <div style="font-family:${SERIF};font-style:italic;font-size:26px;color:${t.acento}">${d.saludo}</div>
      <div style="font-size:13px;line-height:1.6;color:${t.suave};margin-top:10px">${d.condiciones}</div></div>`);
}

export const DISENOS = { minimal, marco, galeria, notita, lateral };
