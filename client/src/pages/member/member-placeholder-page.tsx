import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/navigation/headers';
import { InlineAlert } from '@/components/feedback';

const MEMBER_NAV_KEY_TO_ROUTE: ReadonlyArray<{ route: string; navKey: string }> = [
  { route: '/app/products', navKey: 'products' },
  { route: '/app/promotions', navKey: 'promotions' },
  { route: '/app/builder', navKey: 'builder' },
  { route: '/app/recommendations', navKey: 'recommendations' },
  { route: '/app/references', navKey: 'references' },
  { route: '/app/profit', navKey: 'profit' },
  { route: '/app/compare', navKey: 'compare' },
  { route: '/app/poster', navKey: 'poster' },
  { route: '/app/saved', navKey: 'saved' },
];

/** Validated goal ids accepted on the recommendations route (pre-fills the Step 12 form). */
const VALID_GOALS = new Set([
  'increase_sales_volume',
  'clear_inventory',
  'attract_new_customers',
  'increase_profit',
]);

/**
 * Generic foundation page for reserved member routes. Reserved modules show
 * an honest pending state; no premature business logic or fake data.
 */
export function MemberPlaceholderPage(): JSX.Element {
  const { t } = useTranslation('common');
  const [searchParams] = useSearchParams();
  const currentPath = window.location.pathname;
  const match = MEMBER_NAV_KEY_TO_ROUTE.find((item) => item.route === currentPath);
  const title = match ? t(`member.nav.${match.navKey}`) : t('member.devPreviewBadge');

  const goal = searchParams.get('goal');
  const validGoal = goal && VALID_GOALS.has(goal) ? goal : null;
  const builderType = searchParams.get('type');
  const validBuilderType = builderType && /^[Pp]\d{2}$/.test(builderType) ? builderType.toUpperCase() : null;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={title} description={t('member.modulePending')} />
      {currentPath === '/app/builder' && (
        <Card variant="cream-light" padding="lg">
          <div className="flex flex-col gap-3">
            {validBuilderType ? (
              <InlineAlert kind="info" message={t('member.builder.templateSelected', { id: validBuilderType })} />
            ) : (
              <InlineAlert kind="info" message={t('member.builder.noTemplate')} />
            )}
            <InlineAlert kind="info" message={t('member.builder.pendingNote')} />
          </div>
        </Card>
      )}
      {currentPath === '/app/recommendations' && (
        <Card variant="cream-light" padding="lg">
          <div className="flex flex-col gap-3">
            {validGoal ? (
              <InlineAlert kind="info" message={t('member.recommendations.goalSaved', { goal: t(`member.objectives.goal_${validGoal}`) })} />
            ) : (
              <InlineAlert kind="info" message={t('member.recommendations.noGoal')} />
            )}
            <InlineAlert kind="info" message={t('member.recommendations.pendingNote')} />
          </div>
        </Card>
      )}
      {!match && (
        <Card variant="cream-light" padding="lg">
          <CardHeader>
            <CardTitle>{title}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-small-text text-muted-foreground">{t('member.modulePending')}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
