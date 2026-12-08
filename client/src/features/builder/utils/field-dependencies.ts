import type { PromotionConfigurationField } from '@jual-lah/shared';
import type { FieldValue } from '../types/builder.types';

/**
 * Typed field-dependency registry.
 *
 * The canonical dataset never contains executable expressions — dependencies
 * are declared HERE as typed rules. A dependency maps a parent field's value
 * to which child fields are visible. Hidden child values are cleared (never
 * silently submitted) unless the rule explicitly preserves them.
 */

export interface FieldDependencyRule {
  /** Parent field key. */
  parentKey: string;
  /** Child field keys shown when the predicate passes. */
  childKeys: string[];
  /** Typed predicate over the parent's value — no code from JSON. */
  isVisible: (parentValue: FieldValue | undefined) => boolean;
}

/**
 * Known dependency rules per promotion id. Rules are hand-authored from the
 * Step 07 configuration semantics; unknown promotions have no dependencies.
 */
const DEPENDENCIES: Record<string, FieldDependencyRule[]> = {
  // P26: discount type drives percentage vs fixed-amount children.
  P26: [
    {
      parentKey: 'discountType',
      childKeys: ['discountPercent'],
      isVisible: (v) => v?.type === 'customer_group' && v.group === 'percentage',
    },
    {
      parentKey: 'discountType',
      childKeys: ['discountSen'],
      isVisible: (v) => v?.type === 'customer_group' && v.group === 'fixed_amount',
    },
  ],
  // P02: same-product rule hides the separate free-product selector.
  P02: [
    {
      parentKey: 'freeProductRule',
      childKeys: ['freeProduct'],
      isVisible: (v) => v?.type === 'customer_group' && v.group === 'different_product',
    },
  ],
};

export function dependenciesFor(promotionId: string): FieldDependencyRule[] {
  return DEPENDENCIES[promotionId] ?? [];
}

/** Returns the set of field keys currently visible for a block's values. */
export function visibleFieldKeys(
  promotionId: string,
  fields: PromotionConfigurationField[],
  values: Record<string, FieldValue>,
): Set<string> {
  const visible = new Set(fields.map((f) => f.key));
  for (const rule of dependenciesFor(promotionId)) {
    if (!visible.has(rule.parentKey)) continue;
    const parentValue = values[rule.parentKey];
    if (!rule.isVisible(parentValue)) {
      for (const childKey of rule.childKeys) {
        visible.delete(childKey);
      }
    }
  }
  return visible;
}

/**
 * Clears hidden child values so they are never silently submitted.
 * Returns the cleaned values (new object; input untouched).
 */
export function clearHiddenValues(
  promotionId: string,
  fields: PromotionConfigurationField[],
  values: Record<string, FieldValue>,
): Record<string, FieldValue> {
  const visible = visibleFieldKeys(promotionId, fields, values);
  const next: Record<string, FieldValue> = {};
  for (const [key, value] of Object.entries(values)) {
    if (visible.has(key)) {
      next[key] = value;
    }
  }
  return next;
}
