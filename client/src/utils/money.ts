import { CURRENCY, type MoneySen } from '@jual-lah/shared';

/**
 * Formats an integer-sen amount for display.
 *
 * All persistence and calculation uses integer sen; conversion to RM happens
 * only here, at the presentation boundary. Default output: `RM 0.00`.
 */
export function formatMoney(amountSen: number, options?: { locale?: string }): string {
  if (!Number.isInteger(amountSen)) {
    throw new TypeError(`formatMoney expects integer sen, received ${amountSen}`);
  }
  const formatter = new Intl.NumberFormat(options?.locale ?? CURRENCY.locale, {
    style: 'currency',
    currency: CURRENCY.code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const formatted = formatter.format(amountSen / 100);
  // Ensure the RM symbol is separated by a space (ms-MY sometimes renders "RM0.00").
  return formatted.replace(/^RM/, 'RM ');
}

/** Wraps an integer sen value in the canonical MoneySen shape. */
export function toMoneySen(amountSen: number): MoneySen {
  return { amountSen, currency: 'MYR' };
}

export function parseMoneySen(input: string): number {
  const value = input.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) throw new Error('INVALID_MONEY');
  const [ringgit, fraction = ''] = value.split('.');
  const sen = BigInt(ringgit!) * 100n + BigInt(fraction.padEnd(2, '0') || '0');
  if (sen > 100_000_000n) throw new Error('INVALID_MONEY');
  return Number(sen);
}
