import { useTranslation } from 'react-i18next';
import { formatMoney } from '@/utils/money';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, Info, XCircle } from 'lucide-react';
import type { PromotionFinancialResult, VolumeCompensation, FinancialWarning } from '../types/profit.types';
import { cn } from '@/lib/utils';

const bpsToPercent = (bps: number | null): string => (bps === null ? '—' : `${(bps / 100).toFixed(2)}%`);

/** Navy financial result panel — the core result display. */
export function ProfitResultPanel({ result, volume }: { result: PromotionFinancialResult; volume: VolumeCompensation | null }): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <Card variant="navy" padding="lg" className="gap-4 text-brand-cream">
      <div className="flex items-center justify-between">
        <h2 className="text-card-heading">{t('profit.result.title')}</h2>
        <StatusBadge status={result.status} />
      </div>
      <p className="text-caption opacity-75">{t(`profit.status.${result.status}`)}</p>

      {result.contributionSen !== null && (
        <div className="flex flex-col gap-1">
          <span className="text-caption uppercase tracking-wider opacity-70">{t('profit.result.contribution')}</span>
          <span
            data-financial
            className={cn(
              'text-financial tabular-nums',
              result.contributionStatus === 'negative' && 'text-brand-secondary',
            )}
          >
            {result.contributionSen < 0 ? '−' : ''}{formatMoney(Math.abs(result.contributionSen))}
          </span>
          <span className="text-small-text opacity-80 tabular-nums">
            {t('profit.result.margin')}: {bpsToPercent(result.contributionMarginBps)}
          </span>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-small-text">
        <Metric label={t('profit.result.normalValue')} value={result.normalMerchandiseValueSen} />
        <Metric label={t('profit.result.discount')} value={result.discountSen} />
        <Metric label={t('profit.result.revenue')} value={result.revenueSen} />
        <Metric label={t('profit.result.savings')} value={result.customerSavingsSen} />
        <Metric label={t('profit.result.breakEven')} value={result.breakEvenRevenueSen} />
        <Metric label={t('profit.result.minTarget')} value={result.minimumTargetRevenueSen} />
      </dl>

      {result.costBreakdown && (
        <div className="flex flex-col gap-1.5 rounded-[var(--radius-card-sm)] bg-white/10 p-3 text-small-text">
          <Row label={t('profit.breakdown.paidProducts')} value={result.costBreakdown.paidProductsSen} />
          <Row label={t('profit.breakdown.freeProducts')} value={result.costBreakdown.freeProductsSen} />
          <Row label={t('profit.breakdown.additional')} value={result.costBreakdown.additionalVariableCostsSen} />
          <Row label={t('profit.breakdown.total')} value={result.costBreakdown.totalVariableCostSen} strong />
        </div>
      )}

      {volume && <VolumeCompensationCard volume={volume} />}

      <FinancialWarningsList warnings={result.warnings} />
      <p className="text-caption opacity-60">{t('profit.disclaimer')}</p>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: number | null }): JSX.Element {
  return (
    <div className="flex flex-col">
      <dt className="text-caption opacity-70">{label}</dt>
      <dd className="font-semibold tabular-nums" data-financial>
        {value === null ? '—' : formatMoney(value)}
      </dd>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: number; strong?: boolean }): JSX.Element {
  return (
    <div className="flex justify-between">
      <span className={cn('opacity-80', strong && 'font-bold')}>{label}</span>
      <span className={cn('tabular-nums', strong && 'font-extrabold')} data-financial>{formatMoney(value)}</span>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }): JSX.Element {
  const { t } = useTranslation('common');
  const tone =
    status === 'calculated' ? 'bg-feedback-success text-white'
    : status === 'conditional' || status === 'requires_input' ? 'bg-brand-secondary text-brand-black'
    : 'bg-feedback-error text-white';
  return <span className={cn('rounded-[var(--radius-badge)] px-2.5 py-1 text-caption font-bold', tone)}>{t(`profit.status.${status}`)}</span>;
}

export function VolumeCompensationCard({ volume }: { volume: VolumeCompensation }): JSX.Element {
  const { t } = useTranslation('common');
  if (volume.requiredPromotionTransactions === null) {
    return (
      <p className="rounded-[var(--radius-card-sm)] bg-white/10 p-3 text-small-text" role="status">
        {t('profit.volume.cannotRecover')}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1.5 rounded-[var(--radius-card-sm)] bg-white/10 p-3 text-small-text">
      <p className="font-semibold">
        {t('profit.volume.requiredMessage', {
          required: volume.requiredPromotionTransactions,
          baseline: volume.baselineTransactionCount ?? 0,
        })}
      </p>
      <p className="text-caption opacity-75 tabular-nums">
        +{volume.additionalTransactions} {t('profit.volume.additional')} · +{volume.volumeIncreasePercent}%
      </p>
      <p className="text-caption opacity-60">{t('profit.volume.notPrediction')}</p>
    </div>
  );
}

export function FinancialWarningsList({ warnings }: { warnings: FinancialWarning[] }): JSX.Element {
  const { t } = useTranslation('common');
  if (warnings.length === 0) return <></>;
  const Icon = (severity: string) =>
    severity === 'error' ? XCircle : severity === 'warning' ? AlertTriangle : Info;
  return (
    <div className="flex flex-col gap-1.5">
      {warnings.map((warning, i) => {
        const WarningIcon = Icon(warning.severity);
        return (
          <p
            key={i}
            role={warning.severity === 'error' ? 'alert' : 'status'}
            className={cn(
              'flex items-start gap-2 rounded-[var(--radius-badge)] p-2 text-caption font-semibold',
              warning.severity === 'error' && 'bg-feedback-error-surface text-feedback-error',
              warning.severity === 'warning' && 'bg-feedback-warning-surface text-feedback-warning',
              warning.severity === 'info' && 'bg-white/10 text-brand-cream',
            )}
          >
            <WarningIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t(`profit.warnings.${warning.messageKey}`)}
          </p>
        );
      })}
    </div>
  );
}

export function TracePanel({ result }: { result: PromotionFinancialResult }): JSX.Element {
  const { t } = useTranslation('common');
  if (result.evaluationTrace.length === 0) return <></>;
  return (
    <Card variant="cream-light" padding="md">
      <CardHeader>
        <CardTitle>{t('profit.trace.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-1.5 pl-4">
          {result.evaluationTrace.map((entry, i) => (
            <li key={i} className="list-decimal text-small-text text-muted-foreground">
              {t(`profit.trace.stages.${entry.stageKey}`)}
              {entry.amountSen !== undefined && (
                <span className="ml-1 font-semibold tabular-nums" data-financial>· {formatMoney(entry.amountSen)}</span>
              )}
              {entry.subtotalAfterSen !== undefined && (
                <span className="ml-1 opacity-70 tabular-nums">→ {formatMoney(entry.subtotalAfterSen)}</span>
              )}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
