export type AmortizationSystem = 'sac' | 'price';

/**
 * Encargos opcionais cobrados junto com a parcela. Valores ausentes contam como zero.
 * Percentuais em porcentagem (ex.: 0.02 = 0,02% ao mês).
 */
export type LoanCosts = {
  /** Seguro MIP (morte e invalidez), % ao mês sobre o saldo devedor. */
  mipRate: number;
  /** Seguro DFI (danos físicos ao imóvel), % ao mês sobre o valor do imóvel. */
  dfiRate: number;
  /** Taxa de administração, em reais por mês. */
  adminFee: number;
  /** TR (Taxa Referencial), % ao mês aplicada ao saldo antes dos juros. */
  trRate: number;
};

export const NO_COSTS: LoanCosts = { mipRate: 0, dfiRate: 0, adminFee: 0, trRate: 0 };

export type ExtraFrequency = 'once' | 'monthly' | 'yearly';

/** Amortização extra: valor pago além da parcela, a partir de um mês. */
export type ExtraPayment = {
  /** Mês (1 = primeira parcela) da extra única, ou da primeira das recorrentes. */
  month: number;
  amount: number;
  frequency: ExtraFrequency;
};

/** Reduzir o prazo (mantém a parcela) ou reduzir a parcela (mantém o prazo). */
export type PrepaymentMode = 'term' | 'payment';

export type Prepayment = {
  mode: PrepaymentMode;
  items: ExtraPayment[];
};

export type LoanInput = {
  propertyValue: number;
  downPayment: number;
  /** Taxa efetiva anual, em porcentagem (ex.: 10.5 = 10,5% a.a.). */
  annualRate: number;
  years: number;
  system: AmortizationSystem;
  /** Seguros, taxa de administração e TR. Ausente = sem encargos. */
  costs?: LoanCosts;
  /** Amortizações extras. Ausente = nenhuma. */
  prepayment?: Prepayment;
};

export type Installment = {
  month: number;
  /** Parcela do mês: amortização + juros + seguros + taxa (sem a amortização extra). */
  payment: number;
  /** Amortização extra paga no mês, além da parcela. */
  extra: number;
  interest: number;
  amortization: number;
  /** Seguro MIP + seguro DFI. */
  insurance: number;
  adminFee: number;
  /** Quanto a TR somou ao saldo devedor neste mês. */
  correction: number;
  /** Saldo devedor após o pagamento. */
  balance: number;
};

export type LoanResult = {
  principal: number;
  monthlyRate: number;
  months: number;
  schedule: Installment[];
  firstPayment: number;
  lastPayment: number;
  totalPaid: number;
  totalInterest: number;
  /** Soma dos seguros e da taxa de administração. */
  totalCharges: number;
  /** Soma da correção pela TR acrescentada ao saldo. */
  totalCorrection: number;
  /** Soma das amortizações extras. */
  totalExtra: number;
};

export function hasPrepayment(prepayment: Prepayment | undefined): prepayment is Prepayment {
  return !!prepayment && prepayment.items.some((item) => item.amount > 0);
}

/** Quanto de amortização extra cai em um mês. */
export function extraForMonth(items: ExtraPayment[], month: number): number {
  let total = 0;
  for (const item of items) {
    if (month < item.month) continue;
    const elapsed = month - item.month;
    if (
      item.frequency === 'monthly' ||
      (item.frequency === 'once' && elapsed === 0) ||
      (item.frequency === 'yearly' && elapsed % 12 === 0)
    ) {
      total += item.amount;
    }
  }
  return total;
}

/** Parcela constante do início ao fim: só na Price, sem encargos e sem extras que reduzam a parcela. */
export function isFixedPayment(input: LoanInput): boolean {
  return (
    input.system === 'price' &&
    !hasCosts(input.costs) &&
    !(hasPrepayment(input.prepayment) && input.prepayment.mode === 'payment')
  );
}

export function hasCosts(costs: LoanCosts | undefined): costs is LoanCosts {
  return !!costs && (costs.mipRate > 0 || costs.dfiRate > 0 || costs.adminFee > 0 || costs.trRate > 0);
}

/**
 * Converte a taxa efetiva anual (padrão dos bancos brasileiros) para a taxa
 * mensal equivalente: (1 + a)^(1/12) - 1.
 */
export function annualToMonthlyRate(annualRatePercent: number): number {
  return Math.pow(1 + annualRatePercent / 100, 1 / 12) - 1;
}

export function pricePayment(principal: number, monthlyRate: number, months: number): number {
  if (monthlyRate === 0) return principal / months;
  const factor = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * factor) / (factor - 1);
}

/**
 * Monta o cronograma mês a mês. A cada mês:
 * 1. a TR corrige o saldo devedor;
 * 2. os juros incidem sobre o saldo corrigido;
 * 3. a amortização é recalculada sobre o saldo corrigido e o prazo restante
 *    (SAC: saldo / meses restantes; Price: nova parcela PMT). Sem TR isso
 *    equivale à amortização constante do SAC e à parcela fixa da Price;
 * 4. MIP incide sobre o saldo corrigido e DFI sobre o valor do imóvel;
 * 5. a amortização extra do mês abate o saldo depois da parcela.
 *
 * Amortização extra:
 * - "reduzir parcela": nada muda na regra; como a amortização já é recalculada
 *   sobre o saldo e o prazo restante, a parcela cai e o prazo se mantém;
 * - "reduzir prazo": mantém a amortização (SAC) ou a parcela (Price) do
 *   contrato original, que é acompanhado em paralelo; o saldo zera antes.
 */
export function buildSchedule(
  principal: number,
  monthlyRate: number,
  months: number,
  system: AmortizationSystem,
  costs: LoanCosts = NO_COSTS,
  propertyValue = 0,
  prepayment?: Prepayment,
): Installment[] {
  const schedule: Installment[] = [];
  const trRate = costs.trRate / 100;
  const dfi = (costs.dfiRate / 100) * propertyValue;
  const extras = hasPrepayment(prepayment) ? prepayment.items : [];
  const keepPayment = extras.length > 0 && prepayment?.mode === 'term';

  /** Amortização do mês pela regra do sistema, sobre um saldo já corrigido. */
  const regularAmortization = (balance: number, remaining: number) =>
    system === 'price'
      ? pricePayment(balance, monthlyRate, remaining) - balance * monthlyRate
      : balance / remaining;

  let balance = principal;
  // Contrato sem extras, usado para manter a parcela no modo "reduzir prazo".
  let originalBalance = principal;

  for (let month = 1; month <= months && balance > 0; month++) {
    const correction = balance * trRate;
    balance += correction;
    const remaining = months - month + 1;
    const interest = balance * monthlyRate;
    const mip = (costs.mipRate / 100) * balance;

    let amortization: number;
    if (keepPayment) {
      originalBalance *= 1 + trRate;
      const originalInterest = originalBalance * monthlyRate;
      const originalAmortization = regularAmortization(originalBalance, remaining);
      originalBalance -= originalAmortization;
      // SAC mantém a amortização; Price mantém a parcela (juros menores => amortiza mais).
      amortization =
        system === 'price' ? originalAmortization + originalInterest - interest : originalAmortization;
    } else {
      amortization = regularAmortization(balance, remaining);
    }

    // Quita o saldo na última parcela (ou antes, se a parcela já cobre tudo),
    // eliminando resíduos de ponto flutuante.
    if (month === months || amortization >= balance) amortization = balance;
    balance -= amortization;

    const extra = Math.min(extraForMonth(extras, month), balance);
    balance -= extra;
    if (balance < 1e-6) balance = 0;

    schedule.push({
      month,
      payment: amortization + interest + mip + dfi + costs.adminFee,
      extra,
      interest,
      amortization,
      insurance: mip + dfi,
      adminFee: costs.adminFee,
      correction,
      balance,
    });
  }

  return schedule;
}

export function simulateLoan(input: LoanInput): LoanResult {
  const principal = input.propertyValue - input.downPayment;
  const months = Math.round(input.years * 12);
  const monthlyRate = annualToMonthlyRate(input.annualRate);
  const schedule = buildSchedule(
    principal,
    monthlyRate,
    months,
    input.system,
    input.costs ?? NO_COSTS,
    input.propertyValue,
    input.prepayment,
  );
  const sum = (pick: (item: Installment) => number) => schedule.reduce((total, item) => total + pick(item), 0);

  return {
    principal,
    monthlyRate,
    months,
    schedule,
    firstPayment: schedule[0]?.payment ?? 0,
    lastPayment: schedule[schedule.length - 1]?.payment ?? 0,
    totalPaid: sum((item) => item.payment + item.extra),
    totalInterest: sum((item) => item.interest),
    totalCharges: sum((item) => item.insurance + item.adminFee),
    totalCorrection: sum((item) => item.correction),
    totalExtra: sum((item) => item.extra),
  };
}

export type PrepaymentSavings = {
  /** Resultado do mesmo financiamento sem as amortizações extras. */
  baseline: LoanResult;
  interestSaved: number;
  /** Economia total: juros, seguros, taxa e TR que deixaram de ser pagos. */
  totalSaved: number;
  monthsSaved: number;
};

/** Compara a simulação com o mesmo financiamento sem amortizações extras. */
export function prepaymentSavings(input: LoanInput, result: LoanResult): PrepaymentSavings {
  const baseline = simulateLoan({ ...input, prepayment: undefined });
  return {
    baseline,
    interestSaved: baseline.totalInterest - result.totalInterest,
    totalSaved: baseline.totalPaid - result.totalPaid,
    monthsSaved: baseline.schedule.length - result.schedule.length,
  };
}

export type YearSummary = {
  year: number;
  /** Soma das parcelas pagas no ano. */
  paid: number;
  interest: number;
  /** Amortização das parcelas mais as amortizações extras. */
  amortization: number;
  /** Seguros + taxa de administração pagos no ano. */
  charges: number;
  /** Saldo devedor ao fim do ano. */
  balance: number;
  installments: Installment[];
};

/** Agrupa o cronograma em anos de 12 parcelas, com os totais de cada ano. */
export function groupByYear(schedule: Installment[]): YearSummary[] {
  const years: YearSummary[] = [];
  for (let start = 0; start < schedule.length; start += 12) {
    const installments = schedule.slice(start, start + 12);
    years.push({
      year: start / 12 + 1,
      paid: installments.reduce((sum, item) => sum + item.payment + item.extra, 0),
      interest: installments.reduce((sum, item) => sum + item.interest, 0),
      amortization: installments.reduce((sum, item) => sum + item.amortization + item.extra, 0),
      charges: installments.reduce((sum, item) => sum + item.insurance + item.adminFee, 0),
      balance: installments[installments.length - 1].balance,
      installments,
    });
  }
  return years;
}

/**
 * Saldo devedor ao fim de cada ano, começando pelo valor financiado (ano 0).
 * Se o financiamento terminar no meio de um ano, esse ano entra com saldo zero.
 */
export function yearlyBalances(result: LoanResult): number[] {
  const balances = [result.principal];
  const { schedule } = result;
  for (let end = 12; end - 12 < schedule.length; end += 12) {
    balances.push(schedule[Math.min(end, schedule.length) - 1].balance);
  }
  return balances;
}
