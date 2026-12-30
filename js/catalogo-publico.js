// Página pública del catálogo: el cliente arma su pedido y lo envía.
// Lee lo publicado en Firestore (negocios/{id}/catalogo) y escribe en .../solicitudes.
// Con "#demo" muestra una vista previa con los datos de este teléfono (no envía nada).
import { firebaseConfig, negocioId } from './firebase-config.js';

const CDN = 'https://www.gstatic.com/firebasejs/10.12.2';
const DEGRADADOS = ['#F3A3BA,#D0688A', '#C9B3F0,#9B7FD1', '#FFC7A8,#E8907A', '#A8DCC2,#5FAE86', '#F6D28B,#E09A35', '#F7B6D2,#C77DB5'];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dinero = (n) => `$${(Number(n) || 0).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const manana = () => { const d = new Date(); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const menu = document.getElementById('menu');
const botonCarrito = document.querySelector('[data-carrito]');
const hoja = document.getElementById('hoja');
const carrito = new Map(); // "productoId|presId" → cantidad
let productos = [];
let info = {};
let fs = null; let db = null;
const demo = location.hash.includes('demo');

function configDelEnlace() {
  const m = location.hash.match(/c=([\w-]+)/);
  if (!m) return null;
  try { return JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return null; }
}

async function cargar() {
  if (demo) {
    // Vista previa con los datos guardados en este dispositivo
    const s = JSON.parse(localStorage.getItem('dolcevida_v2') || '{}');
    info = { negocio: s.ajustes?.negocio, telefono: s.ajustes?.telefonoNegocio, anticipoPct: s.ajustes?.anticipoPct ?? 50 };
    productos = (s.recetas || []).filter(r => r.activa !== false && r.enCatalogo !== false && (r.presentaciones || []).some(p => p.precio > 0))
      .map((r, i) => ({ id: String(r.id), nombre: r.nombre.trim(), descripcion: r.descripcion || '', foto: r.foto, orden: (r.foto ? 0 : 100) + i, alergenos: [], presentaciones: r.presentaciones.filter(p => p.precio > 0) }));
    return;
  }
  const cfg = firebaseConfig?.apiKey ? firebaseConfig : configDelEnlace();
  if (!cfg) throw new Error('sin-config');
  const [app, fsMod] = await Promise.all([import(`${CDN}/firebase-app.js`), import(`${CDN}/firebase-firestore.js`)]);
  fs = fsMod;
  db = fs.getFirestore(app.initializeApp(cfg));
  const snap = await fs.getDocs(fs.collection(db, 'negocios', negocioId, 'catalogo'));
  const docs = snap.docs.map(d => d.data());
  info = docs.find(d => d.id === '_info') || {};
  productos = docs.filter(d => !String(d.id).startsWith('_'));
}

function pintarMenu() {
  if (info.negocio) { document.querySelector('[data-negocio]').textContent = info.negocio; document.title = `${info.negocio} · Menú`; }
  if (!productos.length) { menu.innerHTML = '<p class="pub-error">El menú se está actualizando. Vuelve en un ratito ✨</p>'; return; }
  menu.innerHTML = (demo ? '<p class="pub-error" style="padding:8px">Vista previa: así lo verán tus clientes. Desde aquí no se envían pedidos.</p>' : '')
    + [...productos].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)).map((p, i) => `
    <article class="pub-prod">
      ${p.foto ? `<img class="pub-foto" src="${p.foto}" alt="${esc(p.nombre)}" loading="lazy">`
        : `<div class="pub-foto sin" style="background:linear-gradient(135deg,${DEGRADADOS[i % DEGRADADOS.length]})" aria-hidden="true">${esc(p.nombre.charAt(0))}</div>`}
      <div class="pub-info">
        <h2>${esc(p.nombre)}</h2>
        ${p.descripcion ? `<p class="pub-desc">${esc(p.descripcion)}</p>` : ''}
        ${p.alergenos?.length ? `<p class="pub-alerg">Contiene: ${esc(p.alergenos.join(', '))}</p>` : ''}
        ${p.presentaciones.map(pr => {
          const k = `${p.id}|${pr.id}`;
          const n = carrito.get(k) || 0;
          return `<div class="pub-pres"><span>${esc(pr.nombre)}</span><b>${dinero(pr.precio)}</b>
            <div class="pub-sum">${n ? `<button data-menos="${esc(k)}" aria-label="Quitar uno de ${esc(p.nombre)} ${esc(pr.nombre)}">−</button><output>${n}</output>` : ''}
              <button class="mas" data-mas="${esc(k)}" aria-label="Agregar ${esc(p.nombre)} ${esc(pr.nombre)}">+</button></div></div>`;
        }).join('')}
      </div>
    </article>`).join('');
}

function lineas() {
  return [...carrito].filter(([, n]) => n > 0).map(([k, n]) => {
    const [pid, prid] = k.split('|');
    const p = productos.find(x => x.id === pid);
    const pr = p?.presentaciones.find(x => x.id === prid);
    return p && pr ? { recetaId: p.id, presentacionId: pr.id, nombre: p.nombre, presentacion: pr.nombre, cantidad: n, precio: pr.precio } : null;
  }).filter(Boolean);
}

function pintarCarrito() {
  const ls = lineas();
  const n = ls.reduce((a, x) => a + x.cantidad, 0);
  botonCarrito.hidden = !n;
  botonCarrito.innerHTML = `<span>Ver mi pedido · ${n}</span><span>${dinero(ls.reduce((a, x) => a + x.cantidad * x.precio, 0))}</span>`;
}

function cerrarHoja() { hoja.innerHTML = ''; document.body.style.overflow = ''; }

function textoWhatsApp(ls, d) {
  return [`¡Hola! 🎀 Quiero hacer un pedido:`, '', ...ls.map(x => `• ${x.cantidad} × ${x.nombre} (${x.presentacion}) — ${dinero(x.cantidad * x.precio)}`), '',
    `Total: ${dinero(ls.reduce((a, x) => a + x.cantidad * x.precio, 0))}`, `Para el: ${d.fecha}`, `A nombre de: ${d.nombre}`, d.notas ? `Notas: ${d.notas}` : ''].filter(x => x !== '').join('\n');
}

function abrirPedido() {
  const ls = lineas();
  const total = ls.reduce((a, x) => a + x.cantidad * x.precio, 0);
  const tel = String(info.telefono || '').replace(/\D/g, '');
  document.body.style.overflow = 'hidden';
  hoja.innerHTML = `<div class="pub-hoja-fondo" data-cerrar></div>
    <div class="pub-hoja" role="dialog" aria-modal="true" aria-label="Tu pedido">
      <h2>Tu pedido</h2>
      ${ls.map(x => `<div class="pub-linea"><span>${x.cantidad} × ${esc(x.nombre)} <span class="tenue">· ${esc(x.presentacion)}</span></span><b>${dinero(x.cantidad * x.precio)}</b></div>`).join('')}
      <div class="pub-total"><span>Total</span><span>${dinero(total)}</span></div>
      ${info.anticipoPct > 0 ? `<p class="pub-anticipo">Para apartar tu fecha se pide un anticipo del ${info.anticipoPct}% (${dinero(Math.ceil(total * info.anticipoPct / 100 / 10) * 10)}). Te mandamos los datos para pagarlo por WhatsApp.</p>` : ''}
      <form data-form>
        <div class="campo"><label for="p-nombre">Tu nombre</label><input id="p-nombre" required maxlength="80" autocomplete="name"></div>
        <div class="campo"><label for="p-tel">Tu WhatsApp</label><input id="p-tel" type="tel" inputmode="tel" required maxlength="20" autocomplete="tel" placeholder="10 dígitos"></div>
        <div class="campo"><label for="p-fecha">¿Para cuándo?</label><input id="p-fecha" type="date" required min="${manana()}" value="${manana()}"></div>
        <div class="campo"><label for="p-notas">Notas (opcional)</label><textarea id="p-notas" maxlength="500" placeholder="Dedicatoria, sabor del betún, alergias…"></textarea></div>
        <p class="error" data-error></p>
        ${demo ? '' : `<button class="btn btn-primario btn-bloque" type="submit" data-enviar>Enviar pedido</button>`}
        ${tel ? `<button class="btn btn-borde btn-bloque mt" type="button" data-wa>Enviar por WhatsApp</button>` : ''}
        <button class="btn btn-texto btn-bloque" type="button" data-cerrar>Seguir viendo el menú</button>
      </form>
    </div>`;
  const q = (s) => hoja.querySelector(s);
  hoja.querySelectorAll('[data-cerrar]').forEach(b => b.onclick = cerrarHoja);
  const datos = () => ({ nombre: q('#p-nombre').value.trim(), telefono: q('#p-tel').value.trim(), fecha: q('#p-fecha').value, notas: q('#p-notas').value.trim() });
  q('[data-wa]')?.addEventListener('click', () => {
    const d = datos();
    if (!d.nombre) { q('[data-error]').textContent = 'Escribe tu nombre.'; return; }
    window.open(`https://wa.me/${tel.length === 10 ? '52' + tel : tel}?text=${encodeURIComponent(textoWhatsApp(ls, d))}`, '_blank');
  });
  q('[data-form]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = datos();
    if (d.telefono.replace(/\D/g, '').length < 10) { q('[data-error]').textContent = 'Revisa tu número: deben ser al menos 10 dígitos.'; return; }
    const btn = q('[data-enviar]');
    btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      const ref = fs.doc(fs.collection(db, 'negocios', negocioId, 'solicitudes'));
      await fs.setDoc(ref, { id: ref.id, ...d, items: ls, creado: Date.now() });
      carrito.clear(); pintarCarrito(); pintarMenu();
      q('.pub-hoja').innerHTML = `<div class="pub-ok"><div class="icono"><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
        <h2>¡Pedido enviado!</h2><p class="muted">Te escribiremos por WhatsApp con los datos para el anticipo. Tu pedido queda apartado cuando lo recibamos.</p>
        <button class="btn btn-borde mt" data-cerrar>Volver al menú</button></div>`;
      q('[data-cerrar]').onclick = cerrarHoja;
    } catch (err) {
      console.error(err);
      q('[data-error]').textContent = tel ? 'No se pudo enviar. Usa el botón de WhatsApp de abajo.' : 'No se pudo enviar. Revisa tu conexión e intenta otra vez.';
      btn.disabled = false; btn.textContent = 'Enviar pedido';
    }
  });
}

menu.addEventListener('click', (e) => {
  const mas = e.target.closest('[data-mas]'); const menos = e.target.closest('[data-menos]');
  const k = mas?.dataset.mas || menos?.dataset.menos;
  if (!k) return;
  carrito.set(k, Math.max(0, (carrito.get(k) || 0) + (mas ? 1 : -1)));
  try { navigator.vibrate?.(6); } catch { /* iOS */ }
  pintarMenu(); pintarCarrito();
});
botonCarrito.onclick = abrirPedido;

cargar().then(pintarMenu).catch((e) => {
  console.error(e);
  menu.innerHTML = `<p class="pub-error">${e.message === 'sin-config' ? 'Este enlace está incompleto. Pide uno nuevo a la pastelería.' : 'No pudimos cargar el menú. Revisa tu conexión y vuelve a intentar.'}</p>`;
});
