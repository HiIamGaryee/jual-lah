import { cn } from '@/lib/utils';

export type StatusKind = 'ok' | 'warn' | 'error' | 'muted';

const STATUS_STYLES: Record<StatusKind, { dot: string; text: string }> = {
  ok: { dot: 'bg-feedback-success', text: 'text-feedback-success' },
  warn: { dot: 'bg-feedback-warning', text: 'text-feedback-warning' },
  error: { dot: 'bg-feedback-error', text: 'text-feedback-error' },
  muted: { dot: 'bg-brand-navy/40', text: 'text-brand-navy' },
};

interface StatusPillProps {
  kind: StatusKind;
  label: string;
  detail?: string;
  className?: string;
}

/**
 * Inline status indicator with a coloured dot and optional detail line.
 * Used by the setup screen for live frontend/backend/database status.
 */
export function StatusPill({ kind, label, detail, className }: StatusPillProps): JSX.Element {
  const styles = STATUS_STYLES[kind];
  return (
    <div className={cn('flex items-start gap-2.5', className)}>
      <span className={cn('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', styles.dot)} aria-hidden />
      <div className="flex flex-col">
        <span className={cn('text-sm font-semibold', styles.text)}>{label}</span>
        {detail ? <span className="text-xs opacity-70">{detail}</span> : null}
      </div>
    </div>
  );
}
