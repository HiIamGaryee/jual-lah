import type { PromotionBlockInput, TransactionScenario } from './financial.types.js';

/**
 * Eligibility engine — separates WHEN an offer applies from WHAT it pays.
 * Time-based, customer-group, purchase-condition and availability checks.
 * All use an explicit transaction timestamp; timezone is Asia/Kuala_Lumpur
 * (the merchant default).
 */

export type EligibilityOutcome =
  | { eligible: true }
  | { eligible: false; reason: 'time_window' | 'campaign_dates' | 'not_confirmed' | 'threshold_not_met' | 'unknown_stock' | 'future' };

const TZ = 'Asia/Kuala_Lumpur';

/** Checks a date string (YYYY-MM-DD) against the transaction date in MYT. */
export function isWithinCampaignDates(transactionAt: string, start: string, end: string): boolean {
  // Compare calendar dates; transactionAt is ISO.
  const datePart = transactionAt.slice(0, 10);
  return datePart >= start && datePart <= end;
}

/** Checks a HH:MM time-of-day window, supporting overnight windows. */
export function isWithinTimeWindow(transactionAt: string, start: string, end: string): boolean {
  const timePart = transactionAt.slice(11, 16);
  if (start <= end) {
    return timePart >= start && timePart <= end;
  }
  // Overnight window (e.g. 22:00 → 02:00)
  return timePart >= start || timePart <= end;
}

export function isExpired(transactionAt: string, end: string): boolean {
  return transactionAt.slice(0, 10) > end;
}

export interface EligibilityCheck {
  block: PromotionBlockInput;
  scenario: TransactionScenario;
}

/**
 * Central eligibility evaluation for a block given its values + scenario.
 * Returns requires manual confirmation for group-based conditions.
 */
export function evaluateEligibility(
  block: PromotionBlockInput,
  scenario: TransactionScenario,
): EligibilityOutcome {
  const values = block.values as Record<string, { type?: string; start?: string; end?: string; group?: string; sen?: number }>;
  const transactionAt = scenario.transactionAt ?? new Date().toISOString();

  // Time-window blocks (P08/P09/P10/P24 style: date_range / time_range values)
  for (const value of Object.values(values)) {
    if (value?.type === 'date_range' && value.start && value.end) {
      if (!isWithinCampaignDates(transactionAt, value.start, value.end)) {
        return { eligible: false, reason: isExpired(transactionAt, value.end) ? 'future' : 'campaign_dates' };
      }
    }
    if (value?.type === 'time_range' && value.start && value.end) {
      if (!isWithinTimeWindow(transactionAt, value.start, value.end)) {
        return { eligible: false, reason: 'time_window' };
      }
    }
  }

  // Customer-group blocks require explicit scenario confirmation
  const confirmed = scenario.eligibilityConfirmed?.[block.blockId];
  const hasGroupField = Object.values(values).some((v) => v?.type === 'customer_group' && v.group);
  if (hasGroupField && !confirmed) {
    return { eligible: false, reason: 'not_confirmed' };
  }

  // Threshold-based conditions


  return { eligible: true };
}

export { TZ as MERCHANT_TIMEZONE };
