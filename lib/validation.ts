import { TEXTS } from '@/constants/texts';
import { hasCosts, type AmortizationSystem, type LoanCosts, type LoanInput } from './amortization';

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
};

export type LoanField = 'propertyValue' | 'downPayment' | 'annualRate' | 'years' | keyof LoanCosts;
export type LoanErrors = Partial<Record<LoanField, string>>;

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

  return errors;
}

export function hasErrors(errors: LoanErrors): boolean {
  return Object.keys(errors).length > 0;
}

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
};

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

  return hasErrors(validateLoanInput(input)) ? null : input;
}
