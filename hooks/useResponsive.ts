import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

/** A partir desta largura o app usa layouts de várias colunas (tablet e desktop). */
export const WIDE_BREAKPOINT = 900;

/** Largura máxima do conteúdo em telas grandes, para não esticar em monitores largos. */
export const MAX_CONTENT_WIDTH = 1280;

export function useResponsive() {
  const { width } = useWindowDimensions();
  // Na web o HTML é pré-gerado sem janela (largura 0) e a hidratação reaproveita
  // esse HTML sem corrigir estilos. Só usamos a largura real depois de montar,
  // o que força uma nova renderização com o layout certo.
  const [mounted, setMounted] = useState(Platform.OS !== 'web');
  useEffect(() => setMounted(true), []);

  const effectiveWidth = mounted ? width : 0;
  return {
    width: effectiveWidth,
    isWide: effectiveWidth >= WIDE_BREAKPOINT,
  };
}
