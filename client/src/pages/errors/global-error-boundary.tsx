import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Route-level rendering recovery. Merchant browser data is never modified here. */
export function GlobalErrorBoundary(): JSX.Element {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  return (
    <main className="flex min-h-dvh items-center justify-center bg-brand-cream px-4 py-10">
      <section className="flex w-full max-w-lg flex-col items-start gap-4 rounded-[var(--radius-card)] bg-brand-cream-light p-6 sm:p-8">
        <AlertTriangle className="size-8 text-brand-primary" aria-hidden />
        <h1 className="text-page-heading text-brand-navy">{t('errors.unexpectedTitle')}</h1>
        <p className="text-small-text text-brand-black">{t('errors.unexpectedBody')}</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => window.location.reload()}>{t('common.tryAgain')}</Button>
          <Button variant="primary" onClick={() => navigate('/')}>{t('errors.backHome')}</Button>
        </div>
      </section>
    </main>
  );
}
