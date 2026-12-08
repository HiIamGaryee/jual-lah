import { Outlet } from 'react-router-dom';
import { MemberSidebar } from '@/components/navigation/member-sidebar';
import { MobileBottomNavigation } from '@/components/navigation/mobile-bottom-navigation';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useTranslation } from 'react-i18next';
import { OnboardingDialog } from '@/components/onboarding/OnboardingDialog';

/**
 * Member workspace layout.
 *
 * Desktop (md+): the sidebar owns its width; the remaining workspace scrolls
 * independently without expanding the document.
 * Mobile: compact top header comes from pages via MemberHeader; floating
 * black bottom navigation with safe-area support; extra bottom padding
 * prevents content being covered.
 *
 * Workspace identity is local to this browser. No cloud account is implied.
 */
export function MemberLayout(): JSX.Element {
  const { t } = useTranslation('common');
  const persistenceStatus = useWorkspaceStore((state) => state.persistenceStatus);
  return (
    <div className="flex h-dvh w-full min-w-0 bg-brand-cream">
      <div className="hidden h-full shrink-0 md:flex">
        <MemberSidebar />
      </div>
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full min-w-0 max-w-[1600px] px-4 pb-[calc(112px+env(safe-area-inset-bottom,0px))] pt-4 md:px-6 md:pb-10 xl:px-8">
          {(persistenceStatus === 'invalid' || persistenceStatus === 'unavailable' || persistenceStatus === 'write-failed') && (
            <p role="alert" className="mb-4 rounded-lg bg-feedback-error-surface p-3 text-small-text text-feedback-error">{t('localWorkspace.storageError')}</p>
          )}
          <Outlet />
        </div>
      </main>
      <MobileBottomNavigation />
      <OnboardingDialog />
    </div>
  );
}
