import { Platform } from 'react-native';

/**
 * Mostra o app na web depois que ele renderizou com o tema e o layout certos.
 * O conteúdo pré-gerado fica escondido por scripts/add-pwa-tags.js para não piscar
 * (tema claro e layout de celular trocando pelo certo logo depois de abrir).
 */
export function revealWebApp(isDark: boolean): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', isDark ? 'dark' : 'light');
  // Um instante depois, para a renderização com o tema certo já estar na tela.
  // (setTimeout e não requestAnimationFrame, que não dispara com a aba em segundo plano.)
  setTimeout(() => root.classList.add('app-ready'), 16);
}
