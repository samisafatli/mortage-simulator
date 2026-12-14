import { Platform } from 'react-native';

const STYLE_ID = 'app-scrollbars';

/**
 * Barras de rolagem finas e discretas na web, nas cores do tema.
 * O padrão do navegador (branco, com setas) destoa do app, principalmente no modo escuro.
 */
export function applyWebScrollbars(thumb: string, thumbHover: string): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;

  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }

  style.textContent = `
* { scrollbar-width: thin; scrollbar-color: ${thumb} transparent; }
*::-webkit-scrollbar { width: 8px; height: 8px; }
*::-webkit-scrollbar-track { background: transparent; }
*::-webkit-scrollbar-button { display: none; height: 0; width: 0; }
*::-webkit-scrollbar-thumb { background: ${thumb}; border-radius: 8px; border: 2px solid transparent; background-clip: padding-box; }
*::-webkit-scrollbar-thumb:hover { background: ${thumbHover}; background-clip: padding-box; }
`;
}
