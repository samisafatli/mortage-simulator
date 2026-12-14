import type { LoanInput } from '../amortization';
import { hasErrors, isLowDownPayment, parseLoanParams, toLoanParams, validateLoanInput } from '../validation';

const valid: LoanInput = { propertyValue: 500_000, downPayment: 100_000, annualRate: 10.5, years: 30, system: 'sac' };

describe('validateLoanInput', () => {
  it('aceita uma simulação válida', () => {
    expect(hasErrors(validateLoanInput(valid))).toBe(false);
  });

  it('aceita entrada zero', () => {
    expect(validateLoanInput({ ...valid, downPayment: 0 })).toEqual({});
  });

  it('rejeita entrada maior ou igual ao valor do imóvel', () => {
    expect(validateLoanInput({ ...valid, downPayment: 500_000 }).downPayment).toBeDefined();
  });

  it('valida faixas de taxa e prazo', () => {
    expect(validateLoanInput({ ...valid, annualRate: 0 }).annualRate).toBeDefined();
    expect(validateLoanInput({ ...valid, annualRate: 50.01 }).annualRate).toBeDefined();
    expect(validateLoanInput({ ...valid, years: 0 }).years).toBeDefined();
    expect(validateLoanInput({ ...valid, years: 41 }).years).toBeDefined();
    expect(validateLoanInput({ ...valid, years: 40 })).toEqual({});
  });

  it('valida faixas dos seguros, taxa e TR', () => {
    const costs = { mipRate: 0.02, dfiRate: 0.01, adminFee: 25, trRate: 0.1 };
    expect(validateLoanInput({ ...valid, costs })).toEqual({});
    expect(validateLoanInput({ ...valid, costs: { ...costs, mipRate: 1.5 } }).mipRate).toBeDefined();
    expect(validateLoanInput({ ...valid, costs: { ...costs, trRate: -1 } }).trRate).toBeDefined();
    expect(validateLoanInput({ ...valid, costs: { ...costs, adminFee: 1_001 } }).adminFee).toBeDefined();
  });

  it('valida valor e mês das amortizações extras', () => {
    const extra = (month: number, amount: number) => ({
      ...valid,
      prepayment: { mode: 'term' as const, items: [{ month, amount, frequency: 'once' as const }] },
    });
    expect(validateLoanInput(extra(12, 10_000))).toEqual({});
    expect(validateLoanInput(extra(12, 0)).extras?.[0]).toBeDefined();
    expect(validateLoanInput(extra(12, 400_001)).extras?.[0]).toBeDefined();
    expect(validateLoanInput(extra(0, 1_000)).extras?.[0]).toBeDefined();
    expect(validateLoanInput(extra(361, 1_000)).extras?.[0]).toBeDefined();
  });

  it('rejeita imóvel sem valor', () => {
    expect(validateLoanInput({ ...valid, propertyValue: 0, downPayment: 0 }).propertyValue).toBeDefined();
  });
});

describe('isLowDownPayment', () => {
  it('sinaliza entrada abaixo de 20%', () => {
    expect(isLowDownPayment({ propertyValue: 500_000, downPayment: 99_999 })).toBe(true);
    expect(isLowDownPayment({ propertyValue: 500_000, downPayment: 100_000 })).toBe(false);
  });
});

describe('parseLoanParams', () => {
  it('faz ida e volta pelos parâmetros da rota', () => {
    expect(parseLoanParams(toLoanParams(valid))).toEqual(valid);
  });

  it('faz ida e volta com seguros e taxas', () => {
    const withCosts: LoanInput = { ...valid, costs: { mipRate: 0.025, dfiRate: 0.0071, adminFee: 25, trRate: 0 } };
    expect(parseLoanParams(toLoanParams(withCosts))).toEqual(withCosts);
  });

  it('ignora encargos zerados', () => {
    const zero: LoanInput = { ...valid, costs: { mipRate: 0, dfiRate: 0, adminFee: 0, trRate: 0 } };
    expect(toLoanParams(zero).mipRate).toBeUndefined();
    expect(parseLoanParams({ ...toLoanParams(valid), mipRate: '0', adminFee: '0' })).toEqual(valid);
  });

  it('faz ida e volta com amortizações extras', () => {
    const withExtras: LoanInput = {
      ...valid,
      prepayment: {
        mode: 'term',
        items: [
          { month: 12, amount: 20_000, frequency: 'once' },
          { month: 1, amount: 500, frequency: 'monthly' },
        ],
      },
    };
    expect(parseLoanParams(toLoanParams(withExtras))).toEqual(withExtras);
    expect(parseLoanParams({ ...toLoanParams(withExtras), extraMode: 'x' })).toBeNull();
    expect(parseLoanParams({ ...toLoanParams(withExtras), extras: '1:100:daily' })).toBeNull();
  });

  it('retorna null para parâmetros ausentes ou inválidos', () => {
    expect(parseLoanParams({})).toBeNull();
    expect(parseLoanParams({ ...toLoanParams(valid), system: 'xyz' })).toBeNull();
    expect(parseLoanParams({ ...toLoanParams(valid), years: 'abc' })).toBeNull();
  });
});
