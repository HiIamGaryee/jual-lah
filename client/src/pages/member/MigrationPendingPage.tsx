import { useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/feedback';

/** Keeps legacy screens intact until their data providers migrate. */
export function MigrationPendingPage(): JSX.Element {
  const { t } = useTranslation('common');
  const location = useLocation();
  const [params] = useSearchParams();
  const template = location.pathname === '/app/builder' ? params.get('type') : null;
  return <div className="mx-auto mt-8 max-w-2xl">
    <EmptyState
      title={t('localWorkspace.migrationTitle')}
      description={template ? `${t('localWorkspace.migrationDescription')} ${t('localWorkspace.selectedTemplate', { template })}` : t('localWorkspace.migrationDescription')}
      action={<Button asChild variant="primary"><Link to="/app/promotions">{t('localWorkspace.browsePromotions')}</Link></Button>}
    />
  </div>;
}
