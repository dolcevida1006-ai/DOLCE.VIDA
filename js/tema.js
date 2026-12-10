import { store } from './core/store.js';

const media = matchMedia('(prefers-color-scheme: dark)');

export function aplicarTema() {
  const t = store.ajustes?.tema || 'auto';
  const oscuro = t === 'oscuro' || (t === 'auto' && media.matches);
  document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oscuro ? '#1A1114' : '#FDD3DE');
}

media.addEventListener?.('change', aplicarTema);
