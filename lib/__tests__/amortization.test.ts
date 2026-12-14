import {
  annualToMonthlyRate,
  buildSchedule,
  extraForMonth,
  prepaymentSavings,
  groupByYear,
  pricePayment,
  simulateLoan,
  yearlyBalances,
} from '../amortization';

describe('annualToMonthlyRate', () => {
  it('converte taxa efetiva anual em mensal equivalente', () => {
    expect(annualToMonthlyRate(12.682503)).toBeCloseTo(0.01, 8);
    expect(annualToMonthlyRate(0)).toBe(0);
  });

  it('compõe de volta para a taxa anual', () => {
    const monthly = annualToMonthlyRate(10.5);
    expect((Math.pow(1 + monthly, 12) - 1) * 100).toBeCloseTo(10.5, 10);
  });
});

describe('Price', () => {
  it('calcula a parcela fixa pela fórmula PMT', () => {
    expect(pricePayment(100_000, 0.01, 12)).toBeCloseTo(8884.88, 2);
  });

  it('divide o principal igualmente quando a taxa é zero', () => {
    expect(pricePayment(12_000, 0, 12)).toBe(1000);
  });

  it('mantém parcelas constantes e zera o saldo', () => {
    const schedule = buildSchedule(100_000, 0.01, 12, 'price');
    expect(schedule).toHaveLength(12);
    schedule.forEach((item) => expect(item.payment).toBeCloseTo(8884.88, 2));
    expect(schedule[11].balance).toBe(0);
    const amortized = schedule.reduce((sum, item) => sum + item.amortization, 0);
    expect(amortized).toBeCloseTo(100_000, 6);
  });
});

describe('SAC', () => {
  const schedule = buildSchedule(120_000, 0.01, 12, 'sac');

  it('amortiza valor constante com parcelas decrescentes', () => {
    schedule.forEach((item) => expect(item.amortization).toBeCloseTo(10_000, 6));
    expect(schedule[0].payment).toBeCloseTo(11_200, 6);
    expect(schedule[11].payment).toBeCloseTo(10_100, 6);
    for (let i = 1; i < schedule.length; i++) {
      expect(schedule[i].payment).toBeLessThan(schedule[i - 1].payment);
    }
  });

  it('cobra juros totais de i·P·(n+1)/2', () => {
    const interest = schedule.reduce((sum, item) => sum + item.interest, 0);
    expect(interest).toBeCloseTo(7_800, 6);
    expect(schedule[11].balance).toBe(0);
  });
});

describe('simulateLoan', () => {
  const base = { propertyValue: 500_000, downPayment: 100_000, annualRate: 10, years: 30 };

  it('calcula principal, prazo e totais', () => {
    const result = simulateLoan({ ...base, system: 'sac' });
    expect(result.principal).toBe(400_000);
    expect(result.months).toBe(360);
    expect(result.schedule).toHaveLength(360);
    expect(result.totalPaid).toBeCloseTo(result.principal + result.totalInterest, 6);
    expect(result.firstPayment).toBeGreaterThan(result.lastPayment);
  });

  it('SAC paga menos juros que Price nas mesmas condições', () => {
    const sac = simulateLoan({ ...base, system: 'sac' });
    const price = simulateLoan({ ...base, system: 'price' });
    expect(sac.totalInterest).toBeLessThan(price.totalInterest);
    expect(sac.firstPayment).toBeGreaterThan(price.firstPayment);
  });

  it('agrupa o cronograma por ano com totais consistentes', () => {
    const result = simulateLoan({ ...base, system: 'price' });
    const years = groupByYear(result.schedule);
    expect(years).toHaveLength(30);
    expect(years[0].year).toBe(1);
    expect(years[0].installments).toHaveLength(12);
    expect(years[0].installments[0].month).toBe(1);
    expect(years[29].installments[11].month).toBe(360);
    expect(years[0].paid).toBeCloseTo(years[0].interest + years[0].amortization + years[0].charges, 6);
    expect(years[0].balance).toBe(result.schedule[11].balance);
    expect(years[29].balance).toBe(0);
    const totalPaid = years.reduce((sum, y) => sum + y.paid, 0);
    expect(totalPaid).toBeCloseTo(result.totalPaid, 6);
  });

  it('devolve o saldo no fim de cada ano', () => {
    const result = simulateLoan({ ...base, years: 2, system: 'sac' });
    const balances = yearlyBalances(result);
    expect(balances).toHaveLength(3);
    expect(balances[0]).toBe(400_000);
    expect(balances[1]).toBeCloseTo(200_000, 6);
    expect(balances[2]).toBe(0);
  });
});

describe('seguros, taxa de administração e TR', () => {
  const base = { propertyValue: 500_000, downPayment: 100_000, annualRate: 10, years: 30 };
  const noCosts = { mipRate: 0, dfiRate: 0, adminFee: 0, trRate: 0 };

  it('sem encargos dá o mesmo resultado de antes', () => {
    for (const system of ['sac', 'price'] as const) {
      const plain = simulateLoan({ ...base, system });
      const zero = simulateLoan({ ...base, system, costs: noCosts });
      expect(zero.totalPaid).toBeCloseTo(plain.totalPaid, 6);
      expect(zero.totalCharges).toBe(0);
      expect(zero.totalCorrection).toBe(0);
      expect(plain.totalPaid).toBeCloseTo(plain.principal + plain.totalInterest, 4);
    }
  });

  it('soma MIP sobre o saldo, DFI sobre o imóvel e a taxa fixa', () => {
    const costs = { mipRate: 0.02, dfiRate: 0.01, adminFee: 25, trRate: 0 };
    const [first, second] = buildSchedule(120_000, 0.01, 12, 'sac', costs, 200_000);
    expect(first.insurance).toBeCloseTo(120_000 * 0.0002 + 200_000 * 0.0001, 6); // 24 + 20
    expect(first.adminFee).toBe(25);
    expect(first.payment).toBeCloseTo(10_000 + 1_200 + 44 + 25, 6);
    // MIP cai com o saldo; DFI e taxa ficam iguais.
    expect(second.insurance).toBeCloseTo(110_000 * 0.0002 + 20, 6);
  });

  it('não altera juros nem amortização quando só há seguros e taxa', () => {
    const costs = { mipRate: 0.03, dfiRate: 0.008, adminFee: 25, trRate: 0 };
    const plain = simulateLoan({ ...base, system: 'price' });
    const withCosts = simulateLoan({ ...base, system: 'price', costs });
    expect(withCosts.totalInterest).toBeCloseTo(plain.totalInterest, 6);
    expect(withCosts.totalPaid).toBeCloseTo(plain.totalPaid + withCosts.totalCharges, 4);
    expect(withCosts.totalCharges).toBeGreaterThan(360 * 25);
  });

  it('TR corrige o saldo antes dos juros e ainda zera a dívida', () => {
    const costs = { ...noCosts, trRate: 0.1 };
    const [first] = buildSchedule(120_000, 0.01, 12, 'sac', costs, 0);
    expect(first.correction).toBeCloseTo(120, 6);
    expect(first.interest).toBeCloseTo(120_120 * 0.01, 6);
    expect(first.amortization).toBeCloseTo(120_120 / 12, 6);

    for (const system of ['sac', 'price'] as const) {
      const result = simulateLoan({ ...base, system, costs });
      const plain = simulateLoan({ ...base, system });
      expect(result.schedule[359].balance).toBe(0);
      expect(result.totalCorrection).toBeGreaterThan(0);
      const amortized = result.schedule.reduce((sum, item) => sum + item.amortization, 0);
      expect(amortized).toBeCloseTo(result.principal + result.totalCorrection, 4);
      expect(result.totalPaid).toBeGreaterThan(plain.totalPaid);
    }
  });
});

describe('amortização extra', () => {
  const base = { propertyValue: 500_000, downPayment: 100_000, annualRate: 10, years: 30 };

  it('distribui extras únicas, mensais e anuais pelos meses certos', () => {
    const items = [
      { month: 3, amount: 1_000, frequency: 'once' as const },
      { month: 2, amount: 100, frequency: 'monthly' as const },
      { month: 12, amount: 5_000, frequency: 'yearly' as const },
    ];
    expect(extraForMonth(items, 1)).toBe(0);
    expect(extraForMonth(items, 2)).toBe(100);
    expect(extraForMonth(items, 3)).toBe(1_100);
    expect(extraForMonth(items, 4)).toBe(100);
    expect(extraForMonth(items, 12)).toBe(5_100);
    expect(extraForMonth(items, 24)).toBe(5_100);
    expect(extraForMonth(items, 25)).toBe(100);
  });

  it('abate o saldo depois da parcela do mês', () => {
    const prepayment = { mode: 'payment' as const, items: [{ month: 1, amount: 10_000, frequency: 'once' as const }] };
    const [first] = buildSchedule(120_000, 0.01, 12, 'sac', undefined, 0, prepayment);
    expect(first.payment).toBeCloseTo(11_200, 6);
    expect(first.extra).toBe(10_000);
    expect(first.balance).toBeCloseTo(100_000, 6);
  });

  for (const system of ['sac', 'price'] as const) {
    describe(system, () => {
      const items = [{ month: 12, amount: 50_000, frequency: 'once' as const }];

      it('reduzir parcela: mantém o prazo e a parcela cai', () => {
        const input = { ...base, system, prepayment: { mode: 'payment' as const, items } };
        const result = simulateLoan(input);
        const plain = simulateLoan({ ...base, system });
        expect(result.schedule).toHaveLength(360);
        expect(result.schedule[12].payment).toBeLessThan(plain.schedule[12].payment);
        expect(result.schedule[359].balance).toBe(0);
        expect(result.totalExtra).toBe(50_000);
        expect(prepaymentSavings(input, result).interestSaved).toBeGreaterThan(0);
      });

      it('reduzir prazo: mantém a parcela e termina antes', () => {
        const input = { ...base, system, prepayment: { mode: 'term' as const, items } };
        const result = simulateLoan(input);
        const plain = simulateLoan({ ...base, system });
        const savings = prepaymentSavings(input, result);
        expect(result.schedule.length).toBeLessThan(360);
        expect(savings.monthsSaved).toBe(360 - result.schedule.length);
        expect(result.schedule[result.schedule.length - 1].balance).toBe(0);
        if (system === 'price') {
          expect(result.schedule[100].payment).toBeCloseTo(plain.schedule[100].payment, 6);
        } else {
          expect(result.schedule[100].amortization).toBeCloseTo(plain.schedule[100].amortization, 6);
        }
        // Reduzir prazo economiza mais juros que reduzir parcela.
        const payment = simulateLoan({ ...base, system, prepayment: { mode: 'payment', items } });
        expect(result.totalInterest).toBeLessThan(payment.totalInterest);
      });

      it('fecha a conta: total pago = financiado + juros + encargos + TR', () => {
        const costs = { mipRate: 0.02, dfiRate: 0.007, adminFee: 25, trRate: 0.1 };
        for (const mode of ['term', 'payment'] as const) {
          const result = simulateLoan({
            ...base,
            system,
            costs,
            prepayment: { mode, items: [{ month: 1, amount: 1_000, frequency: 'monthly' }] },
          });
          expect(result.totalPaid).toBeCloseTo(
            result.principal + result.totalInterest + result.totalCharges + result.totalCorrection,
            4,
          );
          const years = groupByYear(result.schedule);
          expect(years.reduce((sum, y) => sum + y.paid, 0)).toBeCloseTo(result.totalPaid, 4);
          expect(yearlyBalances(result).at(-1)).toBe(0);
        }
      });
    });
  }

  it('não cobra extra maior que o saldo e encerra o financiamento', () => {
    const result = simulateLoan({
      ...base,
      system: 'sac',
      prepayment: { mode: 'term', items: [{ month: 2, amount: 400_000, frequency: 'once' }] },
    });
    expect(result.schedule).toHaveLength(2);
    expect(result.totalExtra).toBeLessThan(400_000);
    expect(yearlyBalances(result)).toEqual([400_000, 0]);
  });
});
