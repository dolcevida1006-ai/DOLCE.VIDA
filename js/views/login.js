import * as nube from '../core/cloud.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/ui.js';
import { usarSinNube } from '../sesion.js';

export function pintarLogin(el, { continuarSinNube }) {
  document.querySelector('.nav')?.classList.add('escondida');
  el.innerHTML = `
    <div class="login">
      <img class="login-logo" src="img/logo-600.jpg" alt="Dolce.vida">
      <h1>Dolce.vida</h1>
      <p class="sub">Homemade bakery</p>
      <form data-form>
        <div class="campo"><label for="l-correo">Correo</label><input id="l-correo" type="email" autocomplete="username" inputmode="email" required></div>
        <div class="campo"><label for="l-clave">Contraseña</label><input id="l-clave" type="password" autocomplete="current-password" required></div>
        <p class="error" data-error></p>
        <button class="btn btn-primario btn-bloque" type="submit" data-entrar>${icon('nube', { size: 18 })}Entrar</button>
      </form>
      <button class="btn btn-texto btn-bloque mt" data-olvide>Olvidé mi contraseña</button>
      <button class="btn btn-texto btn-bloque" data-sin style="color:var(--tinta-3);font-weight:700">Usar sin nube en este teléfono</button>
    </div>`;
  const q = (s) => el.querySelector(s);
  q('[data-form]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = q('[data-entrar]');
    btn.disabled = true; btn.textContent = 'Entrando…';
    q('[data-error]').textContent = '';
    try {
      await nube.iniciarSesion(q('#l-correo').value, q('#l-clave').value);
    } catch (err) {
      q('[data-error]').textContent = err.message;
      btn.disabled = false; btn.innerHTML = `${icon('nube', { size: 18 })}Entrar`;
    }
  });
  q('[data-olvide]').onclick = async () => {
    const correo = q('#l-correo').value;
    if (!correo) { q('[data-error]').textContent = 'Escribe tu correo arriba primero.'; return; }
    try { await nube.recuperarClave(correo); toast('Te enviamos un correo para cambiar la contraseña'); } catch (err) { q('[data-error]').textContent = err.message; }
  };
  q('[data-sin]').onclick = () => { usarSinNube(); continuarSinNube(); };
}
