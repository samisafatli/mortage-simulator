import { TEXTS } from '@/constants/texts';
import {
  hasCosts,
  hasPrepayment,
  type AmortizationSystem,
  type ExtraFrequency,
  type ExtraPayment,
  type LoanCosts,
  type LoanInput,
  type Prepayment,
} from './amortization';

export const LIMITS = {
  maxPropertyValue: 100_000_000,
  maxAnnualRate: 50,
  minYears: 1,
  maxYears: 40,
  /** A maioria dos bancos financia no máximo 80% do valor do imóvel. */
  recommendedMinDownPaymentRatio: 0.2,
  /** Seguros e TR, em % ao mês. */
  maxMonthlyCostRate: 1,
  maxAdminFee: 1_000,
  maxExtraPayments: 10,
};

export type LoanField = 'propertyValue' | 'downPayment' | 'annualRate' | 'years' | keyof LoanCosts;
export type LoanErrors = Partial<Record<LoanField, string>> & {
  /** Erros das amortizações extras, pelo índice do item. */
  extras?: Record<number, string>;
};

export function validateLoanInput(input: LoanInput): LoanErrors {
  const errors: LoanErrors = {};

  if (!(input.propertyValue > 0)) {
    errors.propertyValue = TEXTS.ERROR_PROPERTY_REQUIRED;
  } else if (input.propertyValue > LIMITS.maxPropertyValue) {
    errors.propertyValue = TEXTS.ERROR_PROPERTY_TOO_HIGH;
  }

  if (!(input.downPayment >= 0)) {
    errors.downPayment = TEXTS.ERROR_DOWN_PAYMENT_INVALID;
  } else if (input.propertyValue > 0 && input.downPayment >= input.propertyValue) {
    errors.downPayment = TEXTS.ERROR_DOWN_PAYMENT_TOO_HIGH;
  }

  if (!(input.annualRate > 0) || input.annualRate > LIMITS.maxAnnualRate) {
    errors.annualRate = TEXTS.ERROR_RATE_RANGE;
  }

  if (!Number.isInteger(input.years) || input.years < LIMITS.minYears || input.years > LIMITS.maxYears) {
    errors.years = TEXTS.ERROR_YEARS_RANGE;
  }

  const costs = input.costs;
  if (costs) {
    for (const field of ['mipRate', 'dfiRate', 'trRate'] as const) {
      if (!(costs[field] >= 0) || costs[field] > LIMITS.maxMonthlyCostRate) {
        errors[field] = TEXTS.ERROR_COST_RATE_RANGE;
      }
    }
    if (!(costs.adminFee >= 0) || costs.adminFee > LIMITS.maxAdminFee) {
      errors.adminFee = TEXTS.ERROR_ADMIN_FEE_RANGE;
    }
  }

  if (input.prepayment) {
    const months = Math.round(input.years * 12);
    const principal = input.propertyValue - input.downPayment;
    const extras: Record<number, string> = {};
    input.prepayment.items.forEach((item, index) => {
      if (!(item.amount > 0) || item.amount > principal) {
        extras[index] = TEXTS.ERROR_EXTRA_AMOUNT;
      } else if (!Number.isInteger(item.month) || item.month < 1 || (months > 0 && item.month > months)) {
        extras[index] = TEXTS.ERROR_EXTRA_MONTH(months);
      }
    });
    if (Object.keys(extras).length > 0) errors.extras = extras;
  }

  return errors;
}

export function hasErrors(errors: LoanErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Parâmetros de rota que descrevem uma simulação, na ordem usada pelas telas. */
export const LOAN_PARAM_KEYS = [
  'propertyValue',
  'downPayment',
  'annualRate',
  'years',
  'system',
  'mipRate',
  'dfiRate',
  'adminFee',
  'trRate',
  'extraMode',
  'extras',
] as const satisfies readonly (keyof LoanParams)[];

export function isLowDownPayment(input: Pick<LoanInput, 'propertyValue' | 'downPayment'>): boolean {
  return (
    input.propertyValue > 0 &&
    input.downPayment < input.propertyValue * LIMITS.recommendedMinDownPaymentRatio
  );
}

export type LoanParams = {
  propertyValue?: string;
  downPayment?: string;
  annualRate?: string;
  years?: string;
  system?: string;
  mipRate?: string;
  dfiRate?: string;
  adminFee?: string;
  trRate?: string;
  /** Modo da amortização extra: "term" ou "payment". */
  extraMode?: string;
  /** Amortizações extras como "mês:valor:frequência", separadas por vírgula. */
  extras?: string;
};

const FREQUENCIES: readonly ExtraFrequency[] = ['once', 'monthly', 'yearly'];

function encodeExtras(items: ExtraPayment[]): string {
  return items.map((item) => `${item.month}:${item.amount}:${item.frequency}`).join(',');
}

function decodeExtras(text: string): ExtraPayment[] | null {
  const items: ExtraPayment[] = [];
  for (const part of text.split(',')) {
    const [month, amount, frequency] = part.split(':');
    if (!FREQUENCIES.includes(frequency as ExtraFrequency)) return null;
    items.push({ month: Number(month), amount: Number(amount), frequency: frequency as ExtraFrequency });
  }
  return items;
}

const COST_FIELDS = ['mipRate', 'dfiRate', 'adminFee', 'trRate'] as const;

export function toLoanParams(input: LoanInput): LoanParams {
  const params: LoanParams = {
    propertyValue: String(input.propertyValue),
    downPayment: String(input.downPayment),
    annualRate: String(input.annualRate),
    years: String(input.years),
    system: input.system,
  };
  if (hasCosts(input.costs)) {
    for (const field of COST_FIELDS) params[field] = String(input.costs[field]);
  }
  if (hasPrepayment(input.prepayment)) {
    params.extraMode = input.prepayment.mode;
    params.extras = encodeExtras(input.prepayment.items);
  }
  return params;
}

/** Converte os parâmetros da rota de volta em LoanInput, ou null se forem inválidos. */
export function parseLoanParams(params: LoanParams): LoanInput | null {
  const system: AmortizationSystem | null =
    params.system === 'sac' || params.system === 'price' ? params.system : null;
  if (!system) return null;

  const input: LoanInput = {
    propertyValue: Number(params.propertyValue),
    downPayment: Number(params.downPayment),
    annualRate: Number(params.annualRate),
    years: Number(params.years),
    system,
  };

  // Encargos só entram quando algum foi informado na rota.
  if (COST_FIELDS.some((field) => params[field] !== undefined && params[field] !== '')) {
    const costs = Object.fromEntries(
      COST_FIELDS.map((field) => [field, params[field] ? Number(params[field]) : 0]),
    ) as LoanCosts;
    if (hasCosts(costs)) input.costs = costs;
  }

  if (params.extras) {
    const items = decodeExtras(params.extras);
    if (!items || (params.extraMode !== 'term' && params.extraMode !== 'payment')) return null;
    const prepayment: Prepayment = { mode: params.extraMode, items };
    if (hasPrepayment(prepayment)) input.prepayment = prepayment;
  }

  return hasErrors(validateLoanInput(input)) ? null : input;
}
