import { z } from 'zod';
import { PROMOTION_IDS } from '../constants/promotion-registry.js';

const copy = z.string().trim().min(1).max(800);
const note = z.string().trim().min(1).max(300);
export const aiRecommendationSchema = z.object({
  candidateId: z.string().min(1).max(200), promotionIds: z.array(z.enum(PROMOTION_IDS)).min(1).max(3),
  title: copy.max(100), shortDescription: copy.max(300), objectiveExplanation: copy.max(500),
  customerFacingCopy: copy.max(500), psychologyIds: z.array(z.string().regex(/^PSY-\d{3}$/)).max(8),
  socialMediaCaption: copy.max(500).optional(), callToAction: copy.max(160).optional(),
  referenceIds: z.array(z.string().regex(/^REF-\d{3}$/)).max(5),
  offerConditions: z.array(note).max(8), implementationSteps: z.array(note).min(1).max(8),
  assumptions: z.array(note).max(8), warnings: z.array(note).max(8),
}).strict();
export const aiResponseSchema = z.object({
  schemaVersion: z.literal(1), summary: copy.max(800), recommendations: z.array(aiRecommendationSchema).max(5),
  generalWarnings: z.array(note).max(10), missingInformation: z.array(note).max(10),
}).strict();
export type AiResponse = z.infer<typeof aiResponseSchema>;
export const AI_RESPONSE_CONTRACT = {
  schemaVersion: 1,
  summary: 'string (1-800 characters)',
  recommendations: [{
    candidateId: 'string: one provided actionable candidate ID', promotionIds: ['canonical P01-P30 IDs exactly matching candidate'],
    title: 'string (1-100)', shortDescription: 'string (1-300)', objectiveExplanation: 'string (1-500)',
    customerFacingCopy: 'string (1-500)', socialMediaCaption: 'optional string (1-500)', callToAction: 'optional string (1-160)', psychologyIds: ['provided PSY IDs only'], referenceIds: ['provided verified REF IDs only'],
    offerConditions: ['strings (max 8)'], implementationSteps: ['strings (1-8)'], assumptions: ['strings (max 8)'], warnings: ['strings (max 8)'],
  }],
  generalWarnings: ['strings (max 10)'], missingInformation: ['strings (max 10)'],
} as const;
