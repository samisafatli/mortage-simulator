import { TEXTS } from '@/constants/texts';
import {
  groupByYear,
  hasCosts,
  hasPrepayment,
  isFixedPayment,
  prepaymentSavings,
  simulateLoan,
  yearlyBalances,
  type ExtraPayment,
  type LoanInput,
} from './amortization';
import { logoSvg } from './brand';
import { formatBRL, formatBRLShort, formatPercent } from './format';

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const row = (label: string, value: string, strong = false) =>
  `<tr${strong ? ' class="strong"' : ''}><td>${escapeHtml(label)}</td><td class="num">${escapeHtml(value)}</td></tr>`;

const section = (title: string, rows: string[]) =>
  `<h2>${escapeHtml(title)}</h2><table class="info">${rows.join('')}</table>`;

const systemLabel = (system: LoanInput['system']) =>
  system === 'price' ? TEXTS.AMORTIZATION_PRICE : TEXTS.AMORTIZATION_SAC;

/** Gráfico de barras do saldo devedor ao fim de cada ano, em SVG (funciona no PDF). */
function balanceChart(balances: number[]): string {
  const width = 640;
  const height = 160;
  const top = 18;
  const bottom = 18;
  const max = balances[0] || 1;
  const slot = width / balances.length;
  const barWidth = Math.max(slot * 0.7, 1);
  const bars = balances
    .map((balance, year) => {
      const barHeight = Math.max(((height - top - bottom) * balance) / max, balance > 0 ? 1 : 0);
      const x = year * slot + (slot - barWidth) / 2;
      const y = height - bottom - barHeight;
      const fill = year === 0 ? '#a9b8e0' : '#1f4fb3';
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="1.5" fill="${fill}" />`;
    })
    .join('');
  const last = balances.length - 1;
  const mid = Math.round(last / 2);
  const label = (year: number, anchor: string) =>
    `<text x="${(year * slot + slot / 2).toFixed(1)}" y="${height - 4}" text-anchor="${anchor}" font-size="9" fill="#5f6368">${escapeHtml(year === 0 ? TEXTS.REPORT_CHART_START : TEXTS.REPORT_CHART_YEAR(year))}</text>`;
  return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(TEXTS.LOAN_SUMMARY_CHART_TITLE)}">
<text x="0" y="10" font-size="9" fill="#5f6368">${escapeHtml(formatBRLShort(max))}</text>
<line x1="0" y1="${height - bottom}" x2="${width}" y2="${height - bottom}" stroke="#d5d8e0" />
${bars}${label(0, 'start')}${mid > 0 && mid < last ? label(mid, 'middle') : ''}${last > 0 ? label(last, 'end') : ''}
</svg>`;
}

const highlight = (label: string, value: string, note = '') =>
  `<div class="card"><div class="card-label">${escapeHtml(label)}</div><div class="card-value">${escapeHtml(value)}</div>${note ? `<div class="card-note">${escapeHtml(note)}</div>` : ''}</div>`;

function describeExtra(item: ExtraPayment): string {
  const amount = formatBRL(item.amount);
  if (item.frequency === 'once') return TEXTS.REPORT_EXTRA_ONCE(amount, item.month);
  if (item.frequency === 'monthly') return TEXTS.REPORT_EXTRA_MONTHLY(amount, item.month);
  return TEXTS.REPORT_EXTRA_YEARLY(amount, item.month);
}

/**
 * Relatório da simulação em HTML autocontido, pronto para virar PDF.
 * `generatedAt` é parâmetro para manter a função pura e testável.
 */
export function buildReportHtml(input: LoanInput, generatedAt: Date): string {
  const result = simulateLoan(input);
  const otherSystem = input.system === 'sac' ? 'price' : 'sac';
  const other = simulateLoan({ ...input, system: otherSystem });
  const years = groupByYear(result.schedule);
  const downPaymentRatio = (input.downPayment / input.propertyValue) * 100;
  const fixed = isFixedPayment(input);

  const parts: string[] = [];

  parts.push(
    `<div class="highlights">${[
      highlight(
        fixed ? TEXTS.LOAN_SUMMARY_FIXED_PAYMENT : TEXTS.LOAN_SUMMARY_FIRST_PAYMENT,
        formatBRL(result.firstPayment),
        fixed ? systemLabel(input.system) : `${systemLabel(input.system)} · ${TEXTS.REPORT_LAST_PAYMENT.toLowerCase()} ${formatBRL(result.lastPayment)}`,
      ),
      highlight(TEXTS.LOAN_SUMMARY_TOTAL_PAID, formatBRL(result.totalPaid), TEXTS.REPORT_PAID_OFF_IN(TEXTS.DURATION(result.schedule.length))),
      highlight(TEXTS.LOAN_SUMMARY_TOTAL_INTEREST, formatBRL(result.totalInterest)),
    ].join('')}</div>`,
  );

  parts.push(
    section(TEXTS.LOAN_SUMMARY_DETAILS, [
      row(TEXTS.LOAN_SUMMARY_AMORTIZATION_SYSTEM, systemLabel(input.system)),
      row(TEXTS.LOAN_SUMMARY_PROPERTY_VALUE, formatBRL(input.propertyValue)),
      row(TEXTS.LOAN_SUMMARY_DOWN_PAYMENT, `${formatBRL(input.downPayment)} (${formatPercent(downPaymentRatio, 1)})`),
      row(TEXTS.LOAN_SUMMARY_LOAN_AMOUNT, formatBRL(result.principal)),
      row(
        TEXTS.LOAN_SUMMARY_INTEREST_RATE,
        TEXTS.LOAN_SUMMARY_RATE_VALUE(formatPercent(input.annualRate), formatPercent(result.monthlyRate * 100, 4)),
      ),
      row(TEXTS.LOAN_SUMMARY_LOAN_TERM, TEXTS.LOAN_SUMMARY_TERM_VALUE(input.years, result.months)),
    ]),
  );

  parts.push(
    section(TEXTS.REPORT_RESULT, [
      row(fixed ? TEXTS.LOAN_SUMMARY_FIXED_PAYMENT : TEXTS.LOAN_SUMMARY_FIRST_PAYMENT, formatBRL(result.firstPayment), true),
      ...(fixed ? [] : [row(TEXTS.REPORT_LAST_PAYMENT, formatBRL(result.lastPayment))]),
      row(TEXTS.LOAN_SUMMARY_TOTAL_INTEREST, formatBRL(result.totalInterest)),
      ...(hasCosts(input.costs) ? [row(TEXTS.LOAN_SUMMARY_TOTAL_CHARGES, formatBRL(result.totalCharges))] : []),
      ...(result.totalCorrection > 0
        ? [row(TEXTS.LOAN_SUMMARY_TOTAL_CORRECTION, formatBRL(result.totalCorrection))]
        : []),
      ...(hasPrepayment(input.prepayment) ? [row(TEXTS.LOAN_SUMMARY_EXTRA_TOTAL, formatBRL(result.totalExtra))] : []),
      row(TEXTS.LOAN_SUMMARY_TOTAL_PAID, formatBRL(result.totalPaid), true),
    ]),
  );

  if (hasCosts(input.costs)) {
    const { costs } = input;
    parts.push(
      section(TEXTS.LOAN_FORM_COSTS_TITLE, [
        row(TEXTS.LOAN_FORM_MIP, `${formatPercent(costs.mipRate, 4)} a.m.`),
        row(TEXTS.LOAN_FORM_DFI, `${formatPercent(costs.dfiRate, 4)} a.m.`),
        row(TEXTS.LOAN_FORM_ADMIN_FEE, `${formatBRL(costs.adminFee)}${TEXTS.LOAN_FORM_FEE_SUFFIX}`),
        row(TEXTS.LOAN_FORM_TR, `${formatPercent(costs.trRate, 4)} a.m.`),
      ]),
    );
  }

  if (hasPrepayment(input.prepayment)) {
    const savings = prepaymentSavings(input, result);
    parts.push(
      section(TEXTS.LOAN_SUMMARY_EXTRA, [
        row(
          TEXTS.REPORT_EXTRA_MODE,
          input.prepayment.mode === 'term' ? TEXTS.LOAN_FORM_EXTRA_MODE_TERM : TEXTS.LOAN_FORM_EXTRA_MODE_PAYMENT,
        ),
        ...input.prepayment.items.map((item, index) => row(TEXTS.REPORT_EXTRA_ITEM(index + 1), describeExtra(item))),
        row(TEXTS.LOAN_SUMMARY_EXTRA_PAYOFF, TEXTS.DURATION(result.schedule.length)),
        ...(savings.monthsSaved > 0
          ? [row(TEXTS.LOAN_SUMMARY_EXTRA_TIME_SAVED, TEXTS.DURATION(savings.monthsSaved))]
          : []),
        row(TEXTS.LOAN_SUMMARY_EXTRA_INTEREST_SAVED, formatBRL(savings.interestSaved)),
        row(TEXTS.LOAN_SUMMARY_EXTRA_TOTAL_SAVED, formatBRL(savings.totalSaved), true),
      ]),
    );
  }

  parts.push(
    section(TEXTS.LOAN_SUMMARY_COMPARISON, [
      row(
        `${systemLabel(input.system)} · ${TEXTS.LOAN_SUMMARY_COMPARISON_FIRST} / ${TEXTS.LOAN_SUMMARY_TOTAL_PAID}`,
        `${formatBRL(result.firstPayment)} / ${formatBRL(result.totalPaid)}`,
      ),
      row(
        `${systemLabel(otherSystem)} · ${TEXTS.LOAN_SUMMARY_COMPARISON_FIRST} / ${TEXTS.LOAN_SUMMARY_TOTAL_PAID}`,
        `${formatBRL(other.firstPayment)} / ${formatBRL(other.totalPaid)}`,
      ),
    ]),
  );

  parts.push(`<h2>${escapeHtml(TEXTS.LOAN_SUMMARY_CHART_TITLE)}</h2>${balanceChart(yearlyBalances(result))}`);

  const header = [
    TEXTS.LOAN_SUMMARY_COL_YEAR,
    TEXTS.LOAN_SUMMARY_COL_PAID,
    TEXTS.LOAN_SUMMARY_COL_INTEREST,
    TEXTS.REPORT_COL_AMORTIZATION,
    TEXTS.REPORT_COL_CHARGES,
    TEXTS.LOAN_SUMMARY_COL_BALANCE,
  ]
    .map((label) => `<th>${escapeHtml(label)}</th>`)
    .join('');
  const body = years
    .map(
      (year) =>
        `<tr><td>${year.year}</td>${[year.paid, year.interest, year.amortization, year.charges, year.balance]
          .map((value) => `<td class="num">${escapeHtml(formatBRL(value))}</td>`)
          .join('')}</tr>`,
    )
    .join('');
  parts.push(
    `<h2>${escapeHtml(TEXTS.REPORT_SCHEDULE)}</h2><table class="schedule"><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>`,
  );

  const date = generatedAt.toLocaleDateString('pt-BR');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(TEXTS.REPORT_TITLE)}</title>
<style>
  @page { margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, "Segoe UI", Arial, sans-serif; color: #1b1b1f; font-size: 11pt; margin: 0; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  header .brand { display: flex; align-items: center; gap: 12px; }
  header .brand svg { flex-shrink: 0; border-radius: 9px; box-shadow: 0 0 0 1.5px rgba(255,255,255,0.35); }
  header { background: #1A4FB8; color: #fff; border-radius: 10px; padding: 14px 18px; margin-bottom: 14px; }
  h1 { font-size: 18pt; margin: 0; }
  .subtitle { opacity: 0.85; font-size: 9pt; margin-top: 2px; }
  h2 { font-size: 11pt; margin: 18px 0 6px; color: #1f4fb3; text-transform: uppercase; letter-spacing: 0.04em; page-break-after: avoid; }
  .highlights { display: flex; gap: 10px; }
  .card { flex: 1; border: 1px solid #d5d8e0; border-radius: 10px; padding: 10px 12px; background: #f5f7fc; }
  .card:first-child { background: #e6ecfa; border-color: #a9b8e0; }
  .card-label { color: #5f6368; font-size: 8.5pt; }
  .card-value { font-size: 15pt; font-weight: 700; margin-top: 2px; }
  .card-note { color: #5f6368; font-size: 8pt; margin-top: 2px; }
  .chart { width: 100%; height: auto; display: block; }
  .info { page-break-inside: avoid; }
  table { width: 100%; border-collapse: collapse; }
  td, th { padding: 4px 6px; }
  .info td { border-bottom: 1px solid #e3e3e8; }
  .info tr.strong td { font-weight: 700; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .schedule { font-size: 9pt; }
  .schedule th { background: #1f4fb3; color: #fff; text-align: right; font-weight: 600; }
  .schedule thead { display: table-header-group; }
  .schedule th:first-child, .schedule td:first-child { text-align: left; }
  .schedule tbody tr:nth-child(even) { background: #f7f8fb; }
  .schedule tr { page-break-inside: avoid; }
  footer { margin-top: 16px; color: #5f6368; font-size: 8pt; }
</style>
</head>
<body>
<header>
  <div class="brand">${logoSvg(40, 22)}<div>
  <h1>${escapeHtml(TEXTS.APP_NAME)}</h1>
  <div class="subtitle">${escapeHtml(TEXTS.REPORT_SUBTITLE(date))}</div>
  </div></div>
</header>
${parts.join('\n')}
<footer>${escapeHtml(TEXTS.REPORT_DISCLAIMER)}</footer>
</body>
</html>`;
}
