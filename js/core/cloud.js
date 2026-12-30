// =====================================================================
// NUBE — Firebase (Auth + Firestore con caché sin conexión)
// Se carga solo si hay configuración; si no, la app funciona local.
// =====================================================================
import { firebaseConfig as configArchivo, negocioId } from '../firebase-config.js';

const VERSION_FB = '10.12.2';
const CDN = `https://www.gstatic.com/firebasejs/${VERSION_FB}`;
const LS_CONFIG = 'dolcevida_firebase_config';

let fs = null; let au = null;
let db = null; let auth = null;

export function obtenerConfig() {
  if (configArchivo?.apiKey) return configArchivo;
  try { const c = JSON.parse(localStorage.getItem(LS_CONFIG)); return c?.apiKey ? c : null; } catch { return null; }
}

export const nubeConfigurada = () => !!obtenerConfig();
export const configDesdeArchivo = () => !!configArchivo?.apiKey;

/** Acepta el bloque que copia Firebase (con o sin "const firebaseConfig =") */
export function guardarConfigTexto(texto) {
  const m = String(texto).match(/\{[\s\S]*\}/);
  if (!m) throw new Error('No encontré la configuración. Copia el bloque { apiKey: ... } completo.');
  const json = m[0]
    .replace(/\/\/.*$/gm, '')
    .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":')
    .replace(/'/g, '"')
    .replace(/,\s*}/g, '}');
  const cfg = JSON.parse(json);
  if (!cfg.apiKey || !cfg.projectId) throw new Error('Faltan apiKey o projectId.');
  localStorage.setItem(LS_CONFIG, JSON.stringify(cfg));
  return cfg;
}

export function borrarConfigLocal() { localStorage.removeItem(LS_CONFIG); }

export async function iniciarNube() {
  if (db) return;
  const [app, authMod, fsMod] = await Promise.all([
    import(`${CDN}/firebase-app.js`),
    import(`${CDN}/firebase-auth.js`),
    import(`${CDN}/firebase-firestore.js`),
  ]);
  fs = fsMod; au = authMod;
  const fbApp = app.initializeApp(obtenerConfig());
  auth = au.initializeAuth(fbApp, { persistence: [au.indexedDBLocalPersistence, au.browserLocalPersistence] });
  auth.languageCode = 'es';
  try {
    db = fs.initializeFirestore(fbApp, {
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
      experimentalAutoDetectLongPolling: true, // algunas redes de datos móviles bloquean la conexión continua
    });
  } catch {
    db = fs.getFirestore(fbApp);
  }
}

export function observarUsuario(cb) { return au.onAuthStateChanged(auth, cb); }
export const usuarioActual = () => auth?.currentUser ?? null;

export async function iniciarSesion(correo, clave) {
  try {
    return await au.signInWithEmailAndPassword(auth, correo.trim(), clave);
  } catch (e) {
    throw new Error(traducirError(e));
  }
}

export async function recuperarClave(correo) {
  try { await au.sendPasswordResetEmail(auth, correo.trim()); } catch (e) { throw new Error(traducirError(e)); }
}

export const cerrarSesion = () => au.signOut(auth);

function traducirError(e) {
  const c = e?.code || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Correo o contraseña incorrectos.';
  if (c.includes('too-many-requests')) return 'Demasiados intentos. Espera unos minutos.';
  if (c.includes('network')) return 'Sin conexión a internet.';
  if (c.includes('invalid-email')) return 'El correo no es válido.';
  if (c.includes('permission-denied')) return 'Tu cuenta no tiene permiso para ver estos datos.';
  return e?.message || 'Ocurrió un error.';
}

const ref = (col) => fs.collection(db, 'negocios', negocioId, col);
const limpio = (o) => JSON.parse(JSON.stringify(o)); // Firestore no acepta undefined

export function suscribir(col, cb, onError) {
  return fs.onSnapshot(ref(col), { includeMetadataChanges: true }, (snap) => {
    cb(snap.docs.map(d => d.data()), { pendiente: snap.metadata.hasPendingWrites, cache: snap.metadata.fromCache });
  }, (err) => onError?.(new Error(traducirError(err))));
}

/** Solo lo reciente de una colección que crece (las visitas), sin bajarla toda */
export function suscribirDesde(col, campo, desde, max, cb, onError) {
  const q = fs.query(ref(col), fs.where(campo, '>=', desde), fs.orderBy(campo, 'desc'), fs.limit(max));
  return fs.onSnapshot(q, (snap) => cb(snap.docs.map(d => d.data())), (err) => onError?.(err));
}

export function escribir(col, obj) {
  return fs.setDoc(fs.doc(ref(col), String(obj.id)), limpio(obj)).catch(e => { console.error(e); throw e; });
}

export function borrar(col, id) {
  return fs.deleteDoc(fs.doc(ref(col), String(id)));
}

export async function estaVacia(colecciones) {
  for (const col of colecciones) {
    const s = await fs.getDocs(fs.query(ref(col), fs.limit(1)));
    if (!s.empty) return false;
  }
  return true;
}

/** Sube todo en lotes y borra en la nube lo que ya no existe localmente */
export async function reemplazarTodo(data, colecciones, conservar = []) {
  const ops = [];
  for (const col of colecciones) {
    const existentes = await fs.getDocs(ref(col));
    const nuevos = new Set((data[col] || []).map(x => String(x.id)));
    existentes.forEach(d => { if (!nuevos.has(d.id) && !conservar.includes(d.id)) ops.push(b => b.delete(d.ref)); });
    for (const obj of data[col] || []) ops.push(b => b.set(fs.doc(ref(col), String(obj.id)), limpio(obj)));
  }
  for (let i = 0; i < ops.length; i += 400) {
    const batch = fs.writeBatch(db);
    ops.slice(i, i + 400).forEach(op => op(batch));
    await batch.commit();
  }
}
