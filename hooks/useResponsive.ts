import { useWindowDimensions } from 'react-native';

/** A partir desta largura o app usa layouts de várias colunas (tablet e desktop). */
export const WIDE_BREAKPOINT = 900;

/** Largura máxima do conteúdo em telas grandes, para não esticar em monitores largos. */
export const MAX_CONTENT_WIDTH = 1280;

export function useResponsive() {
  const { width } = useWindowDimensions();
  return {
    width,
    isWide: width >= WIDE_BREAKPOINT,
  };
}
