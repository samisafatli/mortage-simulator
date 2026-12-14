import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { TEXTS } from '@/constants/texts';
import type { LoanInput } from './amortization';
import { buildReportHtml } from './report';

/**
 * Gera o PDF da simulação e abre o compartilhamento do sistema
 * (salvar em arquivos, enviar por WhatsApp, e-mail...).
 * No navegador abre a janela de impressão, onde dá para salvar como PDF.
 */
export async function exportSimulationPdf(input: LoanInput): Promise<void> {
  const html = buildReportHtml(input, new Date());

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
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
