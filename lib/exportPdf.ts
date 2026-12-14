import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { TEXTS } from '@/constants/texts';
import type { LoanInput } from './amortization';
import { buildReportHtml } from './report';

function printHtmlOnWeb(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  Object.assign(iframe.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  if (!frameWindow) {
    iframe.remove();
    throw new Error('iframe indisponível');
  }
  frameWindow.document.open();
  frameWindow.document.write(html);
  frameWindow.document.close();

  const cleanup = () => setTimeout(() => iframe.remove(), 1000);
  frameWindow.addEventListener('afterprint', cleanup, { once: true });
  // Espera o layout do relatório antes de abrir a janela de impressão.
  setTimeout(() => {
    frameWindow.focus();
    frameWindow.print();
  }, 100);
}

/**
 * Gera o PDF da simulação e abre o compartilhamento do sistema
 * (salvar em arquivos, enviar por WhatsApp, e-mail...).
 * No navegador abre a janela de impressão, onde dá para salvar como PDF.
 */
export async function exportSimulationPdf(input: LoanInput): Promise<void> {
  const html = buildReportHtml(input, new Date());

  if (Platform.OS === 'web') {
    // No navegador o expo-print imprime a página atual e ignora o HTML,
    // então o relatório é impresso a partir de um iframe invisível.
    printHtmlOnWeb(html);
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: TEXTS.REPORT_TITLE,
    });
  } else {
    await Print.printAsync({ uri });
  }
}
