import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Utensils, CupSoda, Cookie, Shirt, Gem, ShoppingBasket, Sparkles, HandHeart, Wrench, Store,
  type LucideIcon,
} from 'lucide-react';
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

const ICONS: Record<string, LucideIcon> = {
  Utensils, CupSoda, Cookie, Shirt, Gem, ShoppingBasket, Sparkles, HandHeart, Wrench, Store,
};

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
      toast.error(t('auth.errors.generic'));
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

        <Card variant="cream-light" padding="lg" className="gap-5">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-page-heading">{t('onboarding.title')}</h1>
            <p className="text-small-text text-muted-foreground">{t('onboarding.subtitle')}</p>
          </div>

          <div className="flex flex-col gap-4">
            <TextField
              label={t('onboarding.businessName')}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder={t('onboarding.businessNamePlaceholder')}
              hint={t('onboarding.optionalHint')}
              maxLength={120}
            />

            <fieldset className="flex flex-col gap-2">
              <legend className="text-small-heading">{t('onboarding.categoryLabel')}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {BUSINESS_CATEGORIES.map((item) => {
                  const Icon = ICONS[item.icon] ?? Store;
                  const selected = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setCategory(selected ? null : item.id)}
                      className={cn(
                        'flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[var(--radius-card-sm)] border-2 p-2 text-caption font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        selected
                          ? 'border-accent bg-brand-cream text-brand-black'
                          : 'border-border bg-card text-foreground hover:bg-brand-cream',
                      )}
                    >
                      <Icon className="size-6" aria-hidden />
                      {t(`categories.${item.labelKey}`)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <label className="flex flex-col gap-2 text-small-text font-semibold">
              {t('localWorkspace.salesGoal')}
              <select value={goal ?? ''} onChange={(event) => setGoal(event.target.value ? event.target.value as SalesGoalId : null)} className="min-h-11 rounded-lg border border-border bg-card px-3">
                <option value="">{t('localWorkspace.optional')}</option>
                {GOAL_IDS.map((item) => <option key={item.id} value={item.id}>{t(`promotions.goals.${item.labelKey}`)}</option>)}
              </select>
            </label>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              size="lg"
              disabled={submitting}
              onClick={() => void finish('skipped')}
            >
              {t('onboarding.skip')}
            </Button>
            <Button
              variant="primary"
              size="lg"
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
