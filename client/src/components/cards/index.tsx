import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Card, type CardProps } from '@/components/ui/card';
import { IconContainer, type IconContainerVariant } from '@/components/ui/icon-container';
import { formatMoney } from '@/utils/money';
import { cn } from '@/lib/utils';

/**
 * Composite card components over the Card foundation.
 *
 * Cards support icon, eyebrow, heading, description, metric, action and
 * decorative children via composition. Sample data must come from callers —
 * these components contain no hardcoded business values.
 */

/* ── Eyebrow label ───────────────────────────────────────────────────── */

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }): JSX.Element {
  return (
    <span className={cn('text-caption font-bold uppercase tracking-wider opacity-70', className)}>
      {children}
    </span>
  );
}

interface CardCompositionProps {
  icon?: React.ComponentType<{ className?: string }>;
  iconVariant?: IconContainerVariant;
  eyebrow?: string;
  heading: string;
  description?: string;
  metric?: React.ReactNode;
  action?: React.ReactNode;
  decoration?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

function CardBody({ icon: Icon, iconVariant = 'orange', eyebrow, heading, description, metric, action, decoration, children }: CardCompositionProps): JSX.Element {
  return (
    <>
      {decoration}
      <div className="relative z-10 flex flex-col gap-3">
        {(Icon || eyebrow) && (
          <div className="flex items-center gap-3">
            {Icon && (<IconContainer variant={iconVariant}><Icon aria-hidden /></IconContainer>)}
            {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
          </div>
        )}
        <h3 className="text-card-heading leading-tight">{heading}</h3>
        {description && <p className="text-small-text opacity-80">{description}</p>}
        {metric}
        {children}
        {action && <div className="mt-1">{action}</div>}
      </div>
    </>
  );
}

/* ── FeatureCard ─────────────────────────────────────────────────────── */

export interface FeatureCardProps extends CardCompositionProps, Omit<CardProps, 'children' | 'title'> {
  /** Large feature surface variant. */
  featured?: boolean;
}

export function FeatureCard({ featured, className, ...props }: FeatureCardProps): JSX.Element {
  return (
    <Card
      variant="orange"
      padding={featured ? 'lg' : 'md'}
      className={cn('relative overflow-hidden rounded-[var(--radius-hero)]', className)}
      {...props}
    >
      <CardBody {...props} />
    </Card>
  );
}

/* ── ActionCard ──────────────────────────────────────────────────────── */

export function ActionCard({ className, onClick, ...props }: CardCompositionProps & { onClick?: () => void }): JSX.Element {
  return (
    <Card variant="cream-light" interactive={Boolean(onClick)} onClick={onClick} className={cn('relative gap-3', className)} padding="md">
      <CardBody {...props} />
    </Card>
  );
}

/* ── ProductCard ─────────────────────────────────────────────────────── */

export interface ProductCardProps {
  name: string;
  priceSen: number;
  costSen: number;
  /** Percentage 0–100. */
  marginPercent: number;
  action?: React.ReactNode;
  className?: string;
}

export function ProductCard({ name, priceSen, costSen, marginPercent, action, className }: ProductCardProps): JSX.Element {
  return (
    <Card variant="cream-light" className={cn('gap-3', className)} padding="md">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-card-heading leading-tight">{name}</h3>
        <span className="rounded-[var(--radius-badge)] bg-brand-cream px-2 py-0.5 text-caption font-bold text-brand-navy tabular-nums">
          {marginPercent}% margin
        </span>
      </div>
      <dl className="flex flex-col gap-1 text-small-text">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Harga</dt>
          <dd className="font-semibold tabular-nums" data-financial>{formatMoney(priceSen)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Kos</dt>
          <dd className="font-semibold tabular-nums" data-financial>{formatMoney(costSen)}</dd>
        </div>
      </dl>
      {action}
    </Card>
  );
}

/* ── PromotionCard ───────────────────────────────────────────────────── */

export interface PromotionCardProps {
  title: string;
  typeName: string;
  description?: string;
  /** Estimated profit as integer sen, when known. */
  estimatedProfitSen?: number;
  action?: React.ReactNode;
  className?: string;
}

export function PromotionCard({ title, typeName, description, estimatedProfitSen, action, className }: PromotionCardProps): JSX.Element {
  return (
    <Card variant="cream-light" className={cn('gap-3', className)} padding="md">
      <Eyebrow className="text-accent">{typeName}</Eyebrow>
      <h3 className="text-card-heading leading-tight">{title}</h3>
      {description && <p className="text-small-text opacity-75">{description}</p>}
      {typeof estimatedProfitSen === 'number' && (
        <p className="text-small-text font-semibold text-feedback-success tabular-nums" data-financial>
          Untung dijangka: {formatMoney(estimatedProfitSen)}
        </p>
      )}
      {action}
    </Card>
  );
}

/* ── FinancialMetricCard ─────────────────────────────────────────────── */

export interface FinancialMetricCardProps {
  label: string;
  /** Integer sen. */
  amountSen: number;
  /** Styling surface. */
  tone?: 'navy' | 'black' | 'cream';
  supporting?: React.ReactNode;
  className?: string;
}

export function FinancialMetricCard({ label, amountSen, tone = 'navy', supporting, className }: FinancialMetricCardProps): JSX.Element {
  return (
    <Card variant={tone} className={cn('gap-1.5', className)} padding="md">
      <Eyebrow>{label}</Eyebrow>
      <p className="text-financial tabular-nums" data-financial>
        {formatMoney(amountSen)}
      </p>
      {supporting && <div className="text-small-text opacity-80">{supporting}</div>}
    </Card>
  );
}

/* ── RecommendationCard ──────────────────────────────────────────────── */

export interface RecommendationCardProps {
  rank?: number;
  title: string;
  reason?: string;
  metric?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function RecommendationCard({ rank, title, reason, metric, action, className }: RecommendationCardProps): JSX.Element {
  return (
    <Card variant="cream-light" className={cn('gap-2', className)} padding="md">
      <div className="flex items-center gap-3">
        {typeof rank === 'number' && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-small-text font-extrabold text-brand-black">
            {rank}
          </span>
        )}
        <h3 className="text-card-heading leading-tight">{title}</h3>
      </div>
      {reason && <p className="text-small-text opacity-75">{reason}</p>}
      {metric}
      {action}
    </Card>
  );
}

/* ── SummaryCard ─────────────────────────────────────────────────────── */

export function SummaryCard({ label, value, className }: { label: string; value: React.ReactNode; className?: string }): JSX.Element {
  return (
    <Card variant="cream" className={cn('gap-1', className)} padding="md">
      <Eyebrow>{label}</Eyebrow>
      <p className="text-section-heading font-extrabold">{value}</p>
    </Card>
  );
}

/* ── ReferenceCard ───────────────────────────────────────────────────── */

export interface ReferenceCardProps {
  title: string;
  source: string;
  summary?: string;
  action?: React.ReactNode;
  className?: string;
}

export function ReferenceCard({ title, source, summary, action, className }: ReferenceCardProps): JSX.Element {
  return (
    <Card variant="outlined" className={cn('gap-2', className)} padding="md">
      <Eyebrow>{source}</Eyebrow>
      <h3 className="text-small-heading">{title}</h3>
      {summary && <p className="text-small-text text-muted-foreground">{summary}</p>}
      {action}
    </Card>
  );
}

/* ── WarningCard ─────────────────────────────────────────────────────── */

export function WarningCard({ title, description, className }: { title: string; description?: string; className?: string }): JSX.Element {
  return (
    <Card variant="cream-light" className={cn('border-2 border-feedback-warning/40 gap-2', className)} padding="md">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-[var(--radius-icon-container)] bg-feedback-warning-surface">
          <AlertTriangle className="size-5 text-feedback-warning" aria-hidden />
        </span>
        <h3 className="text-small-heading text-feedback-warning">{title}</h3>
      </div>
      {description && <p className="text-small-text text-muted-foreground">{description}</p>}
    </Card>
  );
}
