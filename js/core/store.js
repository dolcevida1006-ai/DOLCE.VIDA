// =====================================================================
// STORE — fuente única de datos de la app.
// Guarda siempre una copia en el teléfono (localStorage) y, si la nube
// está activa, sincroniza cada cambio con Firestore en tiempo real.
// =====================================================================
import { migrarV1, AJUSTES_DEFAULT, VERSION, normalizarRespaldo, aplicarCorrecciones } from './migrate.js';
import * as nube from './cloud.js';

const LS_KEY = 'dolcevida_v2';
const V1_KEYS = ['pedidos_dolce_vida', 'inventario_dolce_vida', 'recetas_dolce_vida'];
// Las plantillas de cotización van aparte: sus imágenes no caben en el documento de ajustes (límite de 1 MB)
export const COLECCIONES = ['insumos', 'recetas', 'pedidos', 'clientes', 'gastos', 'plantillas'];

const vacio = () => ({ version: VERSION, insumos: [], recetas: [], pedidos: [], clientes: [], gastos: [], plantillas: [], ajustes: { ...AJUSTES_DEFAULT } });

class Store {
  constructor() {
    this.state = vacio();
    this.listeners = new Set();
    this.sync = { modo: 'local', estado: 'ok', usuario: null };
    this.nubeActiva = false;
    this.migradoAhora = false;
    this._unsubs = [];
    this._timer = null;
    this.solicitudes = []; // pedidos que mandan los clientes desde el catálogo (solo con nube)
  }

  init() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(LS_KEY)); } catch { data = null; }
    if (data?.version === VERSION) {
      this.state = { ...vacio(), ...data, ajustes: { ...AJUSTES_DEFAULT, ...(data.ajustes || {}) } };
      let cambio = aplicarCorrecciones(this.state).length > 0;
      // Versiones anteriores guardaban las plantillas dentro de ajustes
      if (this.state.ajustes.plantillas?.length) {
        this.state.plantillas = [...this.state.plantillas, ...this.state.ajustes.plantillas];
        cambio = true;
      }
      if ('plantillas' in this.state.ajustes) { delete this.state.ajustes.plantillas; cambio = true; }
      if (cambio) this._guardarLocal(true);
    } else {
      const v1 = {};
      V1_KEYS.forEach(k => { const v = localStorage.getItem(k); if (v) v1[k] = v; });
      if (Object.keys(v1).length) {
        // Primera vez con la nueva versión: migramos sin borrar los datos viejos
        this.state = migrarV1(v1);
        this.migradoAhora = true;
        this._guardarLocal(true);
      }
    }
    return this;
  }

  // ---------- Suscripción ----------
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(meta = {}) { this.listeners.forEach(fn => { try { fn(meta); } catch (e) { console.error(e); } }); }

  // ---------- Lectura ----------
  get(col) { return this.state[col] || []; }
  byId(col, id) { return this.get(col).find(x => String(x.id) === String(id)) || null; }
  get ajustes() { return this.state.ajustes; }

  // ---------- Escritura ----------
  upsert(col, obj, { silencioso = false } = {}) {
    obj.actualizado = Date.now();
    const lista = this.get(col);
    const i = lista.findIndex(x => String(x.id) === String(obj.id));
    if (i >= 0) lista[i] = obj; else lista.push(obj);
    this._guardarLocal();
    if (this.nubeActiva) this._nube(() => nube.escribir(col, obj));
    if (!silencioso) this.emit({ col, tipo: 'upsert', id: obj.id });
    return obj;
  }

  upsertMuchos(col, objs) {
    objs.forEach(o => this.upsert(col, o, { silencioso: true }));
    this.emit({ col, tipo: 'upsert' });
  }

  remove(col, id) {
    const antes = this.byId(col, id);
    this.state[col] = this.get(col).filter(x => String(x.id) !== String(id));
    this._guardarLocal();
    if (this.nubeActiva) this._nube(() => nube.borrar(col, id));
    this.emit({ col, tipo: 'remove', id });
    return antes;
  }

  setAjustes(patch) {
    this.state.ajustes = { ...this.state.ajustes, ...patch, id: 'general' };
    this._guardarLocal();
    if (this.nubeActiva) this._nube(() => nube.escribir('ajustes', this.state.ajustes));
    this.emit({ col: 'ajustes', tipo: 'upsert' });
  }

  /** Reemplaza TODO (importar respaldo). Acepta formato v1 o v2. */
  async reemplazarTodo(obj) {
    const data = normalizarRespaldo(obj);
    this.state = data;
    this._guardarLocal(true);
    if (this.nubeActiva) {
      this._setSync({ estado: 'pendiente' });
      await nube.reemplazarTodo({ ...data, ajustes: [data.ajustes] }, [...COLECCIONES, 'ajustes']);
      this._setSync({ estado: 'ok' });
    }
    this.emit({ tipo: 'reset' });
  }

  exportar() {
    return { ...this.state, version: VERSION, exportado: new Date().toISOString() };
  }

  // ---------- Persistencia local ----------
  _guardarLocal(inmediato = false) {
    const go = () => {
      try { localStorage.setItem(LS_KEY, JSON.stringify(this.state)); } catch (e) { console.error('No se pudo guardar localmente', e); }
    };
    clearTimeout(this._timer);
    if (inmediato) go(); else this._timer = setTimeout(go, 150);
  }

  // ---------- Nube ----------
  _setSync(patch) { this.sync = { ...this.sync, ...patch }; this.emit({ tipo: 'sync' }); }

  _nube(fn) {
    if (!navigator.onLine) this._setSync({ estado: 'offline' });
    Promise.resolve().then(fn).catch(e => { console.error(e); this._setSync({ estado: 'error', error: e.message }); });
  }

  /** Conecta con la nube tras iniciar sesión. */
  async conectarNube(usuario) {
    this.sync = { modo: 'nube', estado: 'pendiente', usuario: usuario?.email || null };
    this.emit({ tipo: 'sync' });
    const todas = [...COLECCIONES, 'ajustes'];
    const vacia = await nube.estaVacia(todas);
    const hayLocal = COLECCIONES.some(c => this.get(c).length);
    if (vacia && hayLocal) {
      // Primera vez: subimos lo que hay en este teléfono
      await nube.reemplazarTodo({ ...this.state, ajustes: [this.state.ajustes] }, todas);
      this.subidaInicial = true;
    }
    this.nubeActiva = true;
    this._unsubs.forEach(u => u());
    this._unsubs = todas.map(col => nube.suscribir(col, (docs, meta) => {
      if (col === 'ajustes') {
        const g = docs.find(d => d.id === 'general');
        if (g) this.state.ajustes = { ...AJUSTES_DEFAULT, ...g };
      } else {
        this.state[col] = docs;
      }
      this._guardarLocal();
      this.sync = { ...this.sync, estado: meta.pendiente ? 'pendiente' : (meta.cache && !navigator.onLine ? 'offline' : 'ok') };
      this.emit({ col, tipo: 'remoto' });
    }, (err) => this._setSync({ estado: 'error', error: err.message })));
    // Solicitudes del catálogo público: viven solo en la nube
    this._unsubs.push(nube.suscribir('solicitudes', (docs) => {
      this.solicitudes = docs.sort((a, b) => (b.creado || 0) - (a.creado || 0));
      this.emit({ col: 'solicitudes', tipo: 'remoto' });
    }, () => {}));
  }

  desconectarNube() {
    this._unsubs.forEach(u => u());
    this._unsubs = [];
    this.nubeActiva = false;
    this.solicitudes = [];
    this.sync = { modo: 'local', estado: 'ok', usuario: null };
    this.emit({ tipo: 'sync' });
  }
}

export const store = new Store();
window.addEventListener('online', () => store.nubeActiva && store._setSync({ estado: 'ok' }));
window.addEventListener('offline', () => store.nubeActiva && store._setSync({ estado: 'offline' }));
