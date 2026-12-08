import { describe, expect, it } from 'vitest';
import { httpUrl } from '@jual-lah/shared/knowledge';
import promotions from '../../shared/promotions.json';
import psychology from '../../shared/data/psychology.json';
import en from '../src/locales/en/common.json';
import ms from '../src/locales/ms/common.json';
import zh from '../src/locales/zh/common.json';

const lookup = (tree: unknown, key: string): unknown => key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], tree);
const STEP15_KEYS = ['onboarding.saveError', 'ai.copied', 'ai.copyFailed'] as const;

describe('final QA regressions', () => {
  it('rejects non-http reference URLs', () => {
    expect(httpUrl.safeParse('https://example.com/a').success).toBe(true);
    ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.com'].map((url) => expect(httpUrl.safeParse(url).success).toBe(false));
  });

  it('keeps the promotion and psychology datasets internally consistent', () => {
    const ids = promotions.promotions.map((promotion) => promotion.id);
    expect(ids).toEqual(Array.from({ length: 30 }, (_, index) => `P${String(index + 1).padStart(2, '0')}`));
    expect(promotions.promotions.reduce((total, promotion) => total + promotion.examples.length, 0)).toBe(60);
    const psychologyIds = psychology.records.map((record) => record.id);
    expect(new Set(psychologyIds).size).toBe(psychologyIds.length);
  });

  it('defines the Step 15 translation keys in every locale', () => {
    [en, ms, zh].map((locale) => STEP15_KEYS.map((key) => expect(typeof lookup(locale, key)).toBe('string')));
  });
});
