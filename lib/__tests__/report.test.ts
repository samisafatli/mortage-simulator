import type { LoanInput } from '../amortization';
import { simulateLoan } from '../amortization';
import { formatBRL } from '../format';
import { buildReportHtml } from '../report';

const input: LoanInput = { propertyValue: 500_000, downPayment: 100_000, annualRate: 10.5, years: 30, system: 'sac' };
const date = new Date(2026, 11, 14);

describe('buildReportHtml', () => {
  it('gera um documento com os dados e os totais da simulação', () => {
    const html = buildReportHtml(input, date);
    const result = simulateLoan(input);
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('14/12/2026');
    for (const value of [input.propertyValue, result.principal, result.firstPayment, result.totalPaid]) {
      expect(html).toContain(formatBRL(value));
    }
    expect(html).toContain('SAC x Price');
    // Uma linha por ano na tabela.
    expect(html.match(/<tbody>([\s\S]*)<\/tbody>/)?.[1].match(/<tr>/g)).toHaveLength(30);
  });

  it('só inclui seguros e amortização extra quando existem', () => {
    const plain = buildReportHtml(input, date);
    expect(plain).not.toContain('Seguro MIP');
    expect(plain).not.toContain('Economia total');

    const full = buildReportHtml(
      {
        ...input,
        costs: { mipRate: 0.025, dfiRate: 0.0071, adminFee: 25, trRate: 0.1 },
        prepayment: { mode: 'term', items: [{ month: 12, amount: 50_000, frequency: 'once' }] },
      },
      date,
    );
    expect(full).toContain('Seguro MIP');
    expect(full).toContain('Correção pela TR');
    expect(full).toContain('no mês 12');
    expect(full).toContain('Economia total');
    expect(full).toContain('Reduzir prazo');
  });

  it('mostra "Parcela fixa" só quando a parcela é constante', () => {
    expect(buildReportHtml({ ...input, system: 'price' }, date)).toContain('Parcela fixa');
    expect(buildReportHtml(input, date)).toContain('Última parcela');
  });
});
