import { z } from 'zod';
import type { CandidateRule } from '../knowledge/index.js';
import { BUSINESS_CATEGORY_IDS, SALES_GOAL_IDS } from '../constants/promotion-registry.js';

export type Truth = 'matched' | 'not_matched' | 'unknown';
export type RuleCondition = { field: string; operator: 'equals' | 'not_equals' | 'greater_than' | 'greater_than_or_equal' | 'less_than' | 'less_than_or_equal' | 'includes' | 'exists' | 'is_unknown'; value?: string | number | boolean };
export type RuleGroup = { all?: Array<RuleCondition | RuleGroup>; any?: Array<RuleCondition | RuleGroup>; not?: RuleCondition | RuleGroup };
const fieldKinds = {
  businessType: 'string', primarySalesGoal: 'string', productCategoryIds: 'string_array', activeProductCount: 'number', complementaryProductsConfirmed: 'boolean',
  knownStock: 'boolean', productMarginBps: 'number', targetMarginBps: 'number', genuineTimeLimitConfirmed: 'boolean', genuineReferencePriceConfirmed: 'boolean',
} as const;
export type RuleFacts = Partial<{ [K in keyof typeof fieldKinds]: string | number | boolean | string[] | null }>;
const conditionSchema = z.object({ field: z.enum(Object.keys(fieldKinds) as [keyof typeof fieldKinds, ...(keyof typeof fieldKinds)[]]), operator: z.enum(['equals','not_equals','greater_than','greater_than_or_equal','less_than','less_than_or_equal','includes','exists','is_unknown']), value: z.union([z.string(), z.number(), z.boolean()]).optional() }).strict();

export function evaluateCondition(input: RuleCondition, facts: RuleFacts): Truth {
  const parsed = conditionSchema.safeParse(input);
  if (!parsed.success) throw new Error('INVALID_RULE_CONDITION');
  const { field, operator, value } = parsed.data;
  const kind = fieldKinds[field];
  const actual = facts[field];
  if (operator === 'is_unknown') return actual === undefined || actual === null ? 'matched' : 'not_matched';
  if (operator === 'exists') return actual === undefined || actual === null ? 'not_matched' : 'matched';
  if (actual === undefined || actual === null) return 'unknown';
  if (field === 'businessType' && (!BUSINESS_CATEGORY_IDS.includes(actual as typeof BUSINESS_CATEGORY_IDS[number]) || !BUSINESS_CATEGORY_IDS.includes(value as typeof BUSINESS_CATEGORY_IDS[number]))) throw new Error('INVALID_RULE_VALUE');
  if (field === 'primarySalesGoal' && (!SALES_GOAL_IDS.includes(actual as typeof SALES_GOAL_IDS[number]) || !SALES_GOAL_IDS.includes(value as typeof SALES_GOAL_IDS[number]))) throw new Error('INVALID_RULE_VALUE');
  if (operator === 'includes') {
    if (kind !== 'string_array' || !Array.isArray(actual) || !actual.every((item) => BUSINESS_CATEGORY_IDS.includes(item as typeof BUSINESS_CATEGORY_IDS[number])) || typeof value !== 'string' || !BUSINESS_CATEGORY_IDS.includes(value as typeof BUSINESS_CATEGORY_IDS[number])) throw new Error('INVALID_RULE_OPERATOR');
    return actual.includes(value) ? 'matched' : 'not_matched';
  }
  if (kind === 'string_array' || typeof actual !== kind || typeof value !== kind) throw new Error('INVALID_RULE_VALUE');
  if (operator === 'equals') return actual === value ? 'matched' : 'not_matched';
  if (operator === 'not_equals') return actual !== value ? 'matched' : 'not_matched';
  if (kind !== 'number') throw new Error('INVALID_RULE_OPERATOR');
  const a = actual as number; const b = value as number;
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error('INVALID_RULE_VALUE');
  const matched = operator === 'greater_than' ? a > b : operator === 'greater_than_or_equal' ? a >= b : operator === 'less_than' ? a < b : a <= b;
  return matched ? 'matched' : 'not_matched';
}

export function evaluateGroup(group: RuleGroup, facts: RuleFacts): Truth {
  const result = (node: RuleCondition | RuleGroup): Truth => 'field' in node ? evaluateCondition(node, facts) : evaluateGroup(node, facts);
  const all = group.all?.map(result) ?? [];
  const any = group.any?.map(result) ?? [];
  const not = group.not ? result(group.not) : undefined;
  if (!all.length && !any.length && !not) throw new Error('EMPTY_RULE_GROUP');
  const allResult: Truth | undefined = all.length ? all.includes('not_matched') ? 'not_matched' : all.includes('unknown') ? 'unknown' : 'matched' : undefined;
  const anyResult: Truth | undefined = any.length ? any.includes('matched') ? 'matched' : any.includes('unknown') ? 'unknown' : 'not_matched' : undefined;
  const notResult: Truth | undefined = not ? not === 'unknown' ? 'unknown' : not === 'matched' ? 'not_matched' : 'matched' : undefined;
  const parts = [allResult, anyResult, notResult].filter((item): item is Truth => item !== undefined);
  return parts.includes('not_matched') ? 'not_matched' : parts.includes('unknown') ? 'unknown' : 'matched';
}

export interface RuleTrace { ruleId: string; status: Truth | 'disabled'; reviewStatus: string; affectedPromotionIds: string[]; inputFields: string[]; relatedPsychologyIds: string[]; relatedSourceIds: string[] }
export function executeRules(rules: CandidateRule[], facts: RuleFacts): RuleTrace[] {
  return rules.map((rule) => ({ ruleId: rule.ruleId, status: rule.reviewStatus === 'disabled' ? 'disabled' : evaluateGroup(rule.conditionGroup as RuleGroup, facts), reviewStatus: rule.reviewStatus, affectedPromotionIds: rule.candidatePromotionIds, inputFields: rule.requiredInputs, relatedPsychologyIds: rule.relatedPsychologyIds, relatedSourceIds: rule.relatedSourceIds }));
}
