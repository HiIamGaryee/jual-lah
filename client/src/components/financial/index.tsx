import { AlertTriangle, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatMoney } from '@/utils/money';

/**
 * Presentational financial components.
 *
 * All values arrive as integer sen from callers; conversion happens inside
 * `formatMoney`. These components never compute or fabricate results — the
 * authoritative profit engine arrives in Step 09.
 *
 * Financial warnings never rely on color alone: icon + text + styling together.
 */

/* ── CurrencyDisplay ─────────────────────────────────────────────────── */

export interface CurrencyDisplayProps {
  /** Integer sen. */
  amountSen: number;
  /** Visual emphasis level. */
  size?: 'sm' | 'md' | 'lg' | 'display';
  className?: string;
  'aria-label'?: string;
}

const CURRENCY_SIZES = {
  sm: 'text-body font-semibold tabular-nums',
  md: 'text-card-heading tabular-nums',
  lg: 'text-section-heading font-extrabold tabular-nums',
  display: 'text-financial tabular-nums',
} as const;

export function CurrencyDisplay({ amountSen, size = 'md', className, ...props }: CurrencyDisplayProps): JSX.Element {
  const formatted = formatMoney(amountSen);
  return (
    <span data-financial className={cn(CURRENCY_SIZES[size], className)} {...props}>
      {formatted}
    </span>
  );
}

/* ── ProfitValue ─────────────────────────────────────────────────────── */

export interface ProfitValueProps {
  /** Integer sen; may be negative. */
  amountSen: number;
  /** Optional target margin (0–100) to flag below-target profits. */
  targetMarginPercent?: number;
  actualMarginPercent?: number;
  className?: string;
}

/** Shows profit with explicit sign, icon and semantic styling (not color alone). */
export function ProfitValue({ amountSen, targetMarginPercent, actualMarginPercent, className }: ProfitValueProps): JSX.Element {
  const positive = amountSen > 0;
  const zero = amountSen === 0;
  const belowTarget =
    !zero &&
    typeof targetMarginPercent === 'number' &&
    typeof actualMarginPercent === 'number' &&
    actualMarginPercent < targetMarginPercent;

  const status = zero ? 'zero' : positive ? 'positive' : 'negative';
  const Icon = zero ? Minus : positive ? TrendingUp : TrendingDown;
  const label = zero ? 'RM 0.00' : `${positive ? '+' : '−'}${formatMoney(Math.abs(amountSen)).replace('RM ', '')} RM`;

  return (
    <span
      data-financial
      className={cn(
        'inline-flex items-center gap-1.5 font-extrabold tabular-nums',
        status === 'positive' && 'text-feedback-success',
        status === 'negative' && 'text-feedback-error',
        status === 'zero' && 'text-muted-foreground',
        className,
      )}
    >
      <Icon className="size-5" aria-hidden />
      <span
        aria-label={
          belowTarget
            ? `Untung ${label}, di bawah sasaran`
            : `Untung ${label}`
        }
      >
        {label}
      </span>
      {belowTarget && (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-badge)] bg-feedback-warning-surface px-2 py-0.5 text-caption font-semibold text-feedback-warning">
          <AlertTriangle className="size-3.5" aria-hidden />
          <span aria-hidden>bawah sasaran</span>
        </span>
      )}
    </span>
  );
}

/* ── MarginIndicator ─────────────────────────────────────────────────── */

export interface MarginIndicatorProps {
  /** Margin percentage 0–100. */
  percent: number;
  className?: string;
}

export function MarginIndicator({ percent, className }: MarginIndicatorProps): JSX.Element {
  const clamped = Math.max(0, Math.min(100, percent));
  const low = clamped < 20;
  return (
    <span className={cn('inline-flex flex-col gap-1', className)}>
      <span data-financial className="text-small-text font-semibold tabular-nums">
        Margin: {clamped}%
      </span>
      <span
        role="meter"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Margin ${clamped}%`}
        className="h-2 w-full overflow-hidden rounded-full bg-brand-cream"
      >
        <span
          className={cn(
            'block h-full rounded-full',
            low ? 'bg-feedback-warning' : 'bg-feedback-success',
          )}
          style={{ width: `${clamped}%` }}
        />
      </span>
      {low && (
        <span className="text-caption font-medium text-feedback-warning">
          <AlertTriangle className="mr-1 inline size-3" aria-hidden />
          Margin rendah
        </span>
      )}
    </span>
  );
}

/* ── FinancialBreakdown ──────────────────────────────────────────────── */

export interface BreakdownRow {
  label: string;
  /** Integer sen. */
  amountSen: number;
  /** Emphasizes the row (e.g. totals). */
  emphasize?: boolean;
}

export function FinancialBreakdown({ rows, className }: { rows: BreakdownRow[]; className?: string }): JSX.Element {
  return (
    <dl data-financial className={cn('flex flex-col divide-y divide-border', className)}>
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-4 py-2">
          <dt className={cn('text-small-text', row.emphasize && 'font-bold')}>{row.label}</dt>
          <dd
            className={cn(
              'text-small-text font-semibold tabular-nums',
              row.emphasize && 'text-card-heading font-extrabold',
              row.amountSen < 0 && 'text-feedback-error',
            )}
          >
            {formatMoney(row.amountSen)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ── CostProfitBar ───────────────────────────────────────────────────── */

export interface CostProfitBarProps {
  /** Integer sen; both must be > 0 for a meaningful bar. */
  costSen: number;
  profitSen: number;
  className?: string;
}

/** Horizontal proportional bar of cost vs profit. Text labels carry the data. */
export function CostProfitBar({ costSen, profitSen, className }: CostProfitBarProps): JSX.Element {
  const total = costSen + profitSen;
  const costPct = total > 0 ? Math.round((costSen / total) * 100) : 0;
  const profitPct = total > 0 ? 100 - costPct : 0;
  return (
    <div data-financial className={cn('flex flex-col gap-2', className)}>
      <div className="flex h-4 w-full overflow-hidden rounded-[var(--radius-pill)] bg-brand-cream">
        <div className="h-full bg-brand-navy" style={{ width: `${costPct}%` }} />
        <div className="h-full bg-feedback-success" style={{ width: `${profitPct}%` }} />
      </div>
      <div className="flex justify-between text-caption font-medium">
        <span className="text-brand-navy">Kos {costPct}% · {formatMoney(costSen)}</span>
        <span className="text-feedback-success">Untung {profitPct}% · {formatMoney(profitSen)}</span>
      </div>
    </div>
  );
}

/* ── MetricComparison ────────────────────────────────────────────────── */

export interface MetricComparisonProps {
  label: string;
  /** Integer sen. */
  baseSen: number;
  /** Integer sen. */
  compareSen: number;
  className?: string;
}

export function MetricComparison({ label, baseSen, compareSen, className }: MetricComparisonProps): JSX.Element {
  const diff = compareSen - baseSen;
  const Icon = diff === 0 ? Minus : diff > 0 ? TrendingUp : TrendingDown;
  return (
    <div data-financial className={cn('flex flex-col gap-1', className)}>
      <span className="text-caption font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      <div className="flex items-baseline gap-3">
        <CurrencyDisplay amountSen={baseSen} size="sm" className="text-muted-foreground line-through" />
        <CurrencyDisplay amountSen={compareSen} size="md" />
        <span
          className={cn(
            'inline-flex items-center gap-1 text-caption font-bold tabular-nums',
            diff > 0 && 'text-feedback-success',
            diff < 0 && 'text-feedback-error',
          )}
        >
          <Icon className="size-3.5" aria-hidden />
          {diff > 0 ? '+' : diff < 0 ? '−' : '±'}
          {formatMoney(Math.abs(diff)).replace('RM ', '')} RM
        </span>
      </div>
    </div>
  );
}

/* ── PriceDisplay ────────────────────────────────────────────────────── */

export interface PriceDisplayProps {
  /** Original price, integer sen. */
  originalSen: number;
  /** Promotional price, integer sen. */
  promoSen: number;
  className?: string;
}

/** Original vs promotional price with genuine savings and percentage. */
export function PriceDisplay({ originalSen, promoSen, className }: PriceDisplayProps): JSX.Element {
  const savingSen = originalSen - promoSen;
  const percent = originalSen > 0 ? Math.round((savingSen / originalSen) * 100) : 0;
  return (
    <div data-financial className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-baseline gap-2.5">
        <CurrencyDisplay amountSen={originalSen} size="sm" className="text-muted-foreground line-through" />
        <CurrencyDisplay amountSen={promoSen} size="lg" />
        {percent > 0 && (
          <span className="rounded-[var(--radius-badge)] bg-accent px-2 py-0.5 text-caption font-bold text-brand-black">
            −{percent}%
          </span>
        )}
      </div>
      {savingSen > 0 && (
        <span className="text-small-text font-medium text-feedback-success">
          Jimat {formatMoney(savingSen)}
        </span>
      )}
    </div>
  );
}

/* ── SavingsDisplay ──────────────────────────────────────────────────── */

export function SavingsDisplay({ amountSen, className }: { amountSen: number; className?: string }): JSX.Element {
  return (
    <span
      data-financial
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[var(--radius-badge)] bg-feedback-success-surface px-2.5 py-1 text-small-text font-bold text-feedback-success tabular-nums',
        className,
      )}
    >
      <TrendingDown className="size-4" aria-hidden />
      Jimat {formatMoney(amountSen)}
    </span>
  );
}

/* ── FinancialWarning ────────────────────────────────────────────────── */

export function FinancialWarning({ message, className }: { message: string; className?: string }): JSX.Element {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-2.5 rounded-[var(--radius-card-sm)] bg-feedback-warning-surface p-3.5 text-small-text font-medium text-feedback-warning',
        className,
      )}
    >
      <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}
