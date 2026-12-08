import { z } from 'zod';

export const googleLoginSchema = z.object({
  credential: z.string().min(20).max(4096),
  nonce: z.string().min(8).max(128),
});

export const refreshSchema = z.object({}).passthrough().optional();

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80).optional(),
    businessName: z.string().trim().max(120).nullable().optional(),
    businessType: z.string().trim().max(80).nullable().optional(),
  })
  .strict();

export const updatePreferencesSchema = z
  .object({
    preferredLanguage: z.enum(['ms', 'en', 'zh']),
  })
  .strict();

export const BUSINESS_CATEGORY_IDS = [
  'food', 'beverage', 'bakery', 'clothing', 'accessories', 'grocery', 'beauty', 'handmade', 'services', 'other',
] as const;

export const completeOnboardingSchema = z
  .object({
    businessName: z.string().trim().max(120).optional(),
    businessType: z.enum(BUSINESS_CATEGORY_IDS).optional(),
    status: z.literal('completed'),
  })
  .strict();

export const skipOnboardingSchema = z
  .object({ status: z.literal('skipped') })
  .strict();
