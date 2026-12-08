import { describe, it, expect } from 'vitest';
import { formatMoney, parseMoneySen } from '@/utils/money';
import { rmStringToSen } from '@/components/forms/fields';

describe('formatMoney', () => {
  it('formats integer sen as RM 0.00 by default', () => {
    expect(formatMoney(0)).toMatch(/RM\s+0\.00/);
    expect(formatMoney(1250)).toMatch(/RM\s+12\.50/);
  });

  it('formats negative amounts', () => {
    expect(formatMoney(-999)).toMatch(/-RM\s+9\.99/);
  });

  it('rejects non-integer sen values', () => {
    expect(() => formatMoney(12.5)).toThrow(TypeError);
  });

  it('parses decimal RM inputs without floating-point multiplication', () => {
    expect(rmStringToSen('6.50')).toBe(650);
    expect(parseMoneySen('0.80')).toBe(80);
    expect(Number.isNaN(rmStringToSen('999999999999999999999999'))).toBe(true);
    expect(() => parseMoneySen('1.234')).toThrow('INVALID_MONEY');
  });
});
