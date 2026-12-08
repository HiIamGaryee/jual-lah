import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useWorkspaceStore } from '@/stores/workspace.store';
import type { SalesGoalId } from '@jual-lah/shared';
import { GOAL_IDS } from '@/features/promotions/constants.filters';
import { useUiStore } from '@/stores/ui.store';
import { safeMemberRedirect } from '@/features/auth/utils/safe-redirect';
import { TextField } from '@/components/forms/fields';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IllustrationMarketStall } from '@/components/illustrations';
import { PatternConcentricCircles } from '@/components/illustrations/patterns';
import { BUSINESS_CATEGORIES, type BusinessCategoryId } from '@/constants/business-categories';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { LanguageSwitcher } from '@/components/common/language-switcher';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';

/**
 * Lightweight first-time business setup (single page, skippable).
 * Status persists on the account so returning users are never re-prompted.
 */
export default function OnboardingPage(): JSX.Element {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const workspace = useWorkspaceStore((state) => state.workspace);
  const updateWorkspace = useWorkspaceStore((state) => state.update);
  const locale = useUiStore((state) => state.locale);
  const [goal, setGoal] = useState<SalesGoalId | null>(workspace.primarySalesGoal);
  const [businessName, setBusinessName] = useState(workspace.businessName);
  const [category, setCategory] = useState<BusinessCategoryId | null>(
    workspace.businessType as BusinessCategoryId | null,
  );
  const [submitting, setSubmitting] = useState(false);

  const finish = async (status: 'completed' | 'skipped') => {
    setSubmitting(true);
    try {
      const saved = updateWorkspace({ onboardingStatus: status, businessName: businessName.trim(), businessType: category, primarySalesGoal: goal, preferredLanguage: locale });
      if (!saved) toast.warning(t('localWorkspace.storageError'));
      const destination = safeMemberRedirect(searchParams.get('redirect'));
      navigate(destination, { replace: true });
    } catch {
      toast.error(t('onboarding.saveError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6 py-4">
      <div className="flex justify-end"><LanguageSwitcher /></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_3fr]">
        {/* Orange brand illustration card */}
        <Card variant="orange" padding="lg" className="relative hidden overflow-hidden sm:flex sm:flex-col sm:justify-between">
          <PatternConcentricCircles className="opacity-60" color="rgba(19,19,19,0.12)" />
          <IllustrationMarketStall className="relative z-10 h-36 w-36" aria-hidden />
          <p className="relative z-10 text-small-text font-bold">jual lah!</p>
        </Card>

        <Card variant="cream-light" padding="none" className="flex flex-col gap-6 p-5 pb-6 sm:p-6 lg:p-8">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-page-heading">{t('onboarding.title')}</h1>
            <p className="text-small-text text-muted-foreground">{t('onboarding.subtitle')}</p>
          </div>

          <div className="flex flex-col gap-6">
            <div className="[&>div]:gap-2"><TextField
              label={t('onboarding.businessName')}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder={t('onboarding.businessNamePlaceholder')}
              hint={t('onboarding.optionalHint')}
              maxLength={120}
            /></div>

            <fieldset className="flex flex-col gap-3">
              <legend className="text-small-heading">{t('onboarding.categoryLabel')}</legend>
              <div className="grid grid-cols-2 gap-3 min-[360px]:grid-cols-3">
                {BUSINESS_CATEGORIES.map((item) => {
                  const Icon = item.icon;
                  const selected = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setCategory(selected ? null : item.id)}
                      className={cn(
                        'flex h-[108px] min-h-[100px] min-w-0 flex-col items-center justify-center gap-2.5 rounded-[20px] border-[1.5px] px-3 py-4 text-center text-[14px] font-semibold leading-[1.4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2',
                        selected
                          ? 'border-brand-primary bg-brand-cream text-brand-black'
                          : 'border-border bg-brand-cream-light text-brand-black hover:bg-brand-cream',
                      )}
                    >
                      <Icon className="size-6 shrink-0" aria-hidden />
                      <span className="min-w-0 max-w-full break-words">{t(`categories.${item.labelKey}`)}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className="flex flex-col gap-2 text-small-text font-semibold">
              <span id="onboarding-goal-label">{t('localWorkspace.salesGoal')}</span>
              <Select value={goal ?? 'optional'} onValueChange={(value) => setGoal(value === 'optional' ? null : value as SalesGoalId)}>
                <SelectTrigger aria-labelledby="onboarding-goal-label"><SelectValue placeholder={t('localWorkspace.optional')} /></SelectTrigger>
                <SelectContent side="bottom" sideOffset={8} collisionPadding={8}>
                  <SelectItem value="optional">{t('localWorkspace.optional')}</SelectItem>
                  {GOAL_IDS.map((item) => <SelectItem key={item.id} value={item.id}>{t(`promotions.goals.${item.labelKey}`)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-end">
            <Button
              variant="outline"
              className="h-12 min-h-12 w-full rounded-full border-[1.5px] border-brand-black bg-transparent px-6 py-3 text-sm font-semibold text-brand-black sm:w-auto"
              disabled={submitting}
              onClick={() => void finish('skipped')}
            >
              {t('onboarding.skip')}
            </Button>
            <Button
              variant="primary"
              className="h-12 min-h-12 w-full rounded-full bg-brand-black px-6 py-3 text-sm font-semibold text-brand-cream-light sm:w-auto"
              loading={submitting}
              onClick={() => void finish('completed')}
            >
              {t('onboarding.save')}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
