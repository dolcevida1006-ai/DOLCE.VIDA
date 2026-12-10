// Arranque de la nube: inicializa Firebase, escucha la sesión y conecta el store.
import * as nube from './core/cloud.js';
import { store } from './core/store.js';
import { toast } from './ui/ui.js';

const SIN_NUBE = 'dolcevida_sin_nube';
let unsubAuth = null;

export const usarSinNube = () => sessionStorage.setItem(SIN_NUBE, '1');
export const quiereSinNube = () => sessionStorage.getItem(SIN_NUBE) === '1';

export async function arrancarNube({ necesitaLogin, listo }) {
  if (!nube.nubeConfigurada()) { listo(); return; }
  try {
    await nube.iniciarNube();
  } catch (e) {
    console.error(e);
    toast('No se pudo conectar con la nube. Trabajando sin conexión.', { tipo: 'error' });
    listo();
    return;
  }
  unsubAuth?.();
  unsubAuth = nube.observarUsuario(async (usuario) => {
    if (usuario) {
      sessionStorage.removeItem(SIN_NUBE);
      try {
        await store.conectarNube(usuario);
        if (store.subidaInicial) { toast('Tus datos ya están respaldados en la nube ☁️'); store.subidaInicial = false; }
      } catch (e) {
        console.error(e);
        store.desconectarNube();
        toast(/permission/i.test(e.message) ? 'Tu cuenta no tiene permiso. Revisa las reglas de Firestore.' : `Error de nube: ${e.message}`, { tipo: 'error', duracion: 6000 });
      }
      listo();
    } else {
      store.desconectarNube();
      if (quiereSinNube()) listo(); else necesitaLogin();
    }
  });
}
