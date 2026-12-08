/**
 * Money utils — the single rounding/precision policy for the financial engine.
 *
 * Policy (documented in docs/FINANCIAL-ENGINE.md):
 * - All money is integer sen; percentages are basis points.
 * - Discounts round HALF-UP to the nearest sen.
 * - Minimum required prices round UP (ceiling).
 * - Displayed percentages round independently of underlying money.
 * - Allocated discounts must sum exactly to the total.
 * - Safe-integer guards on every multiplication.
 */

const MAX_SEN = 100_000_000; // RM 1,000,000.00 per line
const MAX_QTY = 1000;

export function assertMoney(value: number, label = 'money'): void {
  if (!Number.isInteger(value)) {
    throw new FinancialInputError(`${label} must be integer sen`, 'INVALID_MONEY');
  }
  if (value < 0 || value > MAX_SEN || !Number.isSafeInteger(value)) {
    throw new FinancialInputError(`${label} out of range`, 'MONEY_OUT_OF_RANGE');
  }
}

export function assertQuantity(value: number, label = 'quantity'): void {
  if (!Number.isInteger(value) || value < 0 || value > MAX_QTY || !Number.isSafeInteger(value)) {
    throw new FinancialInputError(`${label} out of range`, 'QUANTITY_OUT_OF_RANGE');
  }
}

export function assertBps(value: number, label = 'percentage'): void {
  if (!Number.isInteger(value) || value < 0 || value > 9900) {
    throw new FinancialInputError(`${label} out of range`, 'PERCENTAGE_OUT_OF_RANGE');
  }
}

/** Multiplies sen by a quantity with a safe-integer guard. */
export function mulSen(sen: number, qty: number): number {
  assertQuantity(qty);
  const result = sen * qty;
  if (!Number.isSafeInteger(result) || result > MAX_SEN * 100) {
    throw new FinancialInputError('multiplication exceeds safe limits', 'OVERFLOW');
  }
  return result;
}

/** Half-up rounding of a fractional sen amount to the nearest sen. */
export function roundHalfUp(sen: number): number {
  // Works for positive values; guard negative inputs.
  if (sen < 0) return -Math.round(-sen);
  return Math.round(sen);
}

/** Percentage of an amount in bps, rounded half-up to sen. */
export function applyBps(amountSen: number, bps: number): number {
  return roundHalfUp((amountSen * bps) / 10000);
}

/** Ceiling to the next whole sen (for minimum required prices). */
export function ceilSen(sen: number): number {
  return Math.ceil(sen);
}

/** Display percentage: bps → rounded percentage with 2 decimals. */
export function bpsToPercent(bps: number): number {
  return Math.round(bps) / 100;
}

export class FinancialInputError extends Error {
  readonly code: string;
  constructor(message: string, code: string) {
    super(message);
    this.name = 'FinancialInputError';
    this.code = code;
  }
}

export const LIMITS = { MAX_SEN, MAX_QTY } as const;
