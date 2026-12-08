import * as React from 'react';
import { Loader2, AlertCircle, WifiOff, CheckCircle2, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/* ── LoadingSpinner ──────────────────────────────────────────────────── */

export function LoadingSpinner({
  label = 'Sedang memuatkan...',
  size = 'md',
  className,
}: {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}): JSX.Element {
  const sizeClass = size === 'sm' ? 'size-4' : size === 'lg' ? 'size-8' : 'size-6';
  return (
    <span role="status" className={cn('inline-flex items-center gap-2 text-small-text', className)}>
      <Loader2 aria-hidden className={cn('animate-spin text-accent', sizeClass)} />
      <span>{label}</span>
    </span>
  );
}

/* ── Skeletons ───────────────────────────────────────────────────────── */

export function Skeleton({ className }: { className?: string }): JSX.Element {
  return <div aria-hidden className={cn('animate-pulse rounded-[var(--radius-badge)] bg-brand-cream', className)} />;
}

export function CardSkeleton(): JSX.Element {
  return (
    <Card aria-hidden className="gap-4" padding="md">
      <Skeleton className="h-11 w-11 rounded-[var(--radius-icon-container)]" />
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </Card>
  );
}

export function PageSkeleton(): JSX.Element {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <Skeleton className="h-10 w-1/2" />
      <Skeleton className="h-4 w-1/3" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  );
}

/* ── State cards ─────────────────────────────────────────────────────── */

type StateIcon = React.ComponentType<{ className?: string }>;

interface StateCardProps {
  icon: StateIcon;
  title: string;
  description?: string;
  iconVariant?: 'cream' | 'orange' | 'coral' | 'navy' | 'black';
  action?: React.ReactNode;
  className?: string;
}

function StateCard({ icon: Icon, title, description, iconVariant = 'cream', action, className }: StateCardProps): JSX.Element {
  return (
    <Card
      variant="cream-light"
      className={cn('items-center py-10 text-center', className)}
      padding="lg"
    >
      <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[var(--radius-pill)] bg-brand-cream">
        <Icon className="size-10 text-brand-navy" aria-hidden />
      </span>
      <h3 className="text-card-heading">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-small-text text-muted-foreground">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
      <span style={{ display: 'none' }} data-icon-variant={iconVariant} />
    </Card>
  );
}

export function EmptyState(props: Omit<StateCardProps, 'icon'>): JSX.Element {
  return <StateCard icon={Inbox} {...props} />;
}

export function ErrorState({ onRetry, ...props }: Omit<StateCardProps, 'icon'> & { onRetry?: () => void }): JSX.Element {
  return (
    <StateCard
      icon={AlertCircle}
      {...props}
      action={
        onRetry ? (
          <Button variant="primary" onClick={onRetry}>
            Cuba semula
          </Button>
        ) : (
          props.action
        )
      }
    />
  );
}

export function OfflineState({ onRetry, ...props }: Omit<StateCardProps, 'icon'> & { onRetry?: () => void }): JSX.Element {
  return (
    <StateCard
      icon={WifiOff}
      {...props}
      action={
        onRetry ? (
          <Button variant="primary" onClick={onRetry}>
            Cuba semula
          </Button>
        ) : (
          props.action
        )
      }
    />
  );
}

export function SuccessState(props: Omit<StateCardProps, 'icon'>): JSX.Element {
  return <StateCard icon={CheckCircle2} {...props} />;
}

/* ── InlineAlert ─────────────────────────────────────────────────────── */

export type InlineAlertKind = 'info' | 'success' | 'warning' | 'error';

const ALERT_STYLES: Record<InlineAlertKind, { surface: string; text: string; icon: StateIcon; label: string }> = {
  info: { surface: 'bg-feedback-warning-surface', text: 'text-feedback-warning', icon: AlertCircle, label: 'Makluman' },
  success: { surface: 'bg-feedback-success-surface', text: 'text-feedback-success', icon: CheckCircle2, label: 'Berjaya' },
  warning: { surface: 'bg-feedback-warning-surface', text: 'text-feedback-warning', icon: AlertTriangleIcon, label: 'Amaran' },
  error: { surface: 'bg-feedback-error-surface', text: 'text-feedback-error', icon: AlertCircle, label: 'Ralat' },
};

function AlertTriangleIcon({ className }: { className?: string }): JSX.Element {
  return <AlertCircle className={className} />;
}

export function InlineAlert({
  kind,
  message,
  className,
}: {
  kind: InlineAlertKind;
  message: string;
  className?: string;
}): JSX.Element {
  const style = ALERT_STYLES[kind];
  const Icon = style.icon;
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={cn('flex w-full min-w-0 items-start gap-2.5 rounded-2xl p-4 text-small-text font-medium', style.surface, style.text, className)}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <span className="min-w-0 break-words">
        <span className="sr-only">{style.label}: </span>
        {message}
      </span>
    </div>
  );
}
