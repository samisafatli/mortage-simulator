/** Cores e logo da marca Amortiza+ (casa com barras de saldo caindo). */
export const BRAND_BLUE = '#1A4FB8';
export const BRAND_TEAL = '#2DD4BF';

/** Símbolo sem fundo, em um quadrado 100x100. */
export const LOGO_GLYPH = `<path d="M20 48 L50 22 L80 48" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><rect x="31" y="48" width="9" height="28" rx="3" fill="#fff"/><rect x="45.5" y="56" width="9" height="20" rx="3" fill="#fff"/><rect x="60" y="64" width="9" height="12" rx="3" fill="${BRAND_TEAL}"/>`;

/** Logo completa (fundo azul arredondado), para HTML/PDF. */
export function logoSvg(size: number, radius = 24): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><rect width="100" height="100" rx="${radius}" fill="${BRAND_BLUE}"/>${LOGO_GLYPH}</svg>`;
}
