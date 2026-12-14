import { Platform } from 'react-native';

import { WEB_BASE_PATH } from '@/constants/web';

/**
 * Registra o service worker (public/sw.js), que deixa o app abrir sem internet
 * e instalável como PWA. Só no navegador e só no build de produção.
 */
export function registerServiceWorker(): void {
  if (Platform.OS !== 'web' || __DEV__) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register(`${WEB_BASE_PATH}/sw.js`, { scope: `${WEB_BASE_PATH}/` }).catch(() => undefined);
}
