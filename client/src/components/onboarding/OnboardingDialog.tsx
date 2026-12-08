import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Store } from 'lucide-react';
import { toast } from 'sonner';
import type { SalesGoalId } from '@jual-lah/shared';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useUiStore } from '@/stores/ui.store';
import { GOAL_IDS } from '@/features/promotions/constants.filters';
import { BUSINESS_CATEGORIES, type BusinessCategoryId } from '@/constants/business-categories';
import { TextField } from '@/components/forms/fields';
import { Button } from '@/components/ui/button';
import { IconContainer } from '@/components/ui/icon-container';
import { LanguageSwitcher } from '@/components/common/language-switcher';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

const preventDismiss = (event: Event) => event.preventDefault();

/** First-time business setup shown over any member page while the workspace is pending. */
export function OnboardingDialog(): JSX.Element {
  const pending = useWorkspaceStore((state) => state.workspace.onboardingStatus === 'pending');
  return (
    <Dialog open={pending}>
      <DialogContent
        showClose={false}
        onEscapeKeyDown={preventDismiss}
        onInteractOutside={preventDismiss}
        overlayClassName="bg-brand-black/45 backdrop-blur-[4px]"
        className="inset-auto left-1/2 top-1/2 flex max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-0 overflow-hidden rounded-[24px] bg-brand-cream-light p-5 sm:max-h-[90dvh] sm:w-[calc(100%-48px)] sm:max-w-[640px] sm:rounded-[28px] sm:p-7"
      >
        {pending && <OnboardingForm />}
      </DialogContent>
    </Dialog>
  );
}

function OnboardingForm(): JSX.Element {
  const { t } = useTranslation('common');
  const workspace = useWorkspaceStore((state) => state.workspace);
  const updateWorkspace = useWorkspaceStore((state) => state.update);
  const locale = useUiStore((state) => state.locale);
  const [goal, setGoal] = useState<SalesGoalId | null>(workspace.primarySalesGoal);
  const [businessName, setBusinessName] = useState(workspace.businessName);
  const [category, setCategory] = useState<BusinessCategoryId | null>(workspace.businessType as BusinessCategoryId | null);

  const finish = (status: 'completed' | 'skipped') => {
    try {
      const patch = status === 'completed' ? { businessName: businessName.trim(), businessType: category, primarySalesGoal: goal } : {};
      if (!updateWorkspace({ ...patch, onboardingStatus: status, preferredLanguage: locale })) toast.warning(t('localWorkspace.storageError'));
    } catch {
      toast.error(t('onboarding.saveError'));
    }
  };

  return (
    <>
      <DialogHeader className="shrink-0 flex-row items-start gap-3 pr-0">
        <IconContainer variant="orange" size="md" aria-hidden><Store /></IconContainer>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <DialogTitle>{t('onboarding.title')}</DialogTitle>
          <DialogDescription>{t('onboarding.subtitle')}</DialogDescription>
        </div>
        <LanguageSwitcher />
      </DialogHeader>

      <div className="mt-5 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overflow-x-hidden">
        <div className="[&>div]:gap-2"><TextField
          label={t('onboarding.businessName')}
          value={businessName}
          onChange={(event) => setBusinessName(event.target.value)}
          placeholder={t('onboarding.businessNamePlaceholder')}
          hint={t('onboarding.optionalHint')}
          maxLength={120}
        /></div>

        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 text-small-heading">{t('onboarding.categoryLabel')}</legend>
          <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 min-[440px]:grid-cols-[repeat(3,minmax(0,1fr))]">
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
                    'flex h-full min-h-[88px] min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] p-3 text-center text-[13px] font-semibold leading-[1.3] text-brand-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2',
                    selected ? 'border-brand-primary bg-brand-cream' : 'border-border bg-brand-cream-light hover:bg-brand-cream',
                  )}
                >
                  <Icon className="size-[22px] shrink-0" aria-hidden />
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

      <DialogFooter className="shrink-0 grid grid-cols-2 gap-3 pt-6 sm:flex sm:flex-row sm:justify-end">
        <Button variant="outline" className="h-12 min-h-12 w-full rounded-full border-[1.5px] border-brand-black bg-transparent px-6 text-sm font-semibold text-brand-black sm:w-auto" onClick={() => finish('skipped')}>
          {t('onboarding.skip')}
        </Button>
        <Button variant="primary" className="h-12 min-h-12 w-full rounded-full bg-brand-black px-6 text-sm font-semibold text-brand-cream-light sm:w-auto" onClick={() => finish('completed')}>
          {t('onboarding.save')}
        </Button>
      </DialogFooter>
    </>
  );
}
