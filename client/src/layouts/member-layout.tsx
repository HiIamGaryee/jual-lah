import { Outlet } from 'react-router-dom';
import { MemberSidebar } from '@/components/navigation/member-sidebar';
import { MobileBottomNavigation } from '@/components/navigation/mobile-bottom-navigation';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useTranslation } from 'react-i18next';

/**
 * Member workspace layout.
 *
 * Desktop (md+): fixed 248px black sidebar; the main workspace scrolls
 * independently (sidebar is `h-dvh sticky` and never scrolls with content).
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
    <div className="flex min-h-dvh bg-brand-cream">
      <div className="sticky top-0 hidden h-dvh md:flex">
        <MemberSidebar />
      </div>
      <div className="flex min-h-dvh flex-1 flex-col">
        <main className="flex-1 px-4 pb-32 pt-4 xs:px-5 md:px-6 md:pb-10 lg:px-8">
          {(persistenceStatus === 'invalid' || persistenceStatus === 'unavailable' || persistenceStatus === 'write-failed') && (
            <p role="alert" className="mb-4 rounded-lg bg-feedback-error-surface p-3 text-small-text text-feedback-error">{t('localWorkspace.storageError')}</p>
          )}
          <Outlet />
        </main>
      </div>
      <MobileBottomNavigation />
    </div>
  );
}
