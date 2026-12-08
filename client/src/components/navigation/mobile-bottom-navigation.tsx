import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MOBILE_BOTTOM_NAV } from '@/constants/navigation';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Floating black capsule bottom navigation for mobile member layout.
 *
 * Active state derives from React Router (NavLink), never manual state.
 * The central orange Plus button promotes the Promotion Builder. Rendered
 * from the constant config with .map(). Safe-area aware; does not intercept
 * page content (main content adds matching bottom padding).
 */
export function MobileBottomNavigation(): JSX.Element {
  const { t } = useTranslation('common');
  const builderItem = MOBILE_BOTTOM_NAV.find((item) => item.id === 'builder');
  const regularItems = MOBILE_BOTTOM_NAV.filter((item) => item.id !== 'builder');

  return (
    <nav
      aria-label={t('member.nav.home')}
      className="fixed inset-x-4 bottom-0 z-40 mb-4 pb-[env(safe-area-inset-bottom,0px)] sm:hidden"
    >
      <div className="flex h-[68px] min-w-0 items-center justify-between rounded-[var(--radius-nav)] bg-brand-black px-2 shadow-[var(--shadow-level-2)]">
        <ul className="flex min-w-0 flex-1 items-center justify-around">
          {regularItems.slice(0, 2).map((item) => (
            <li key={item.id} className="min-w-0 flex-1">
              <MobileNavItem item={item} label={t(`member.nav.${item.labelKey}`)} />
            </li>
          ))}
        </ul>
        {builderItem && (
          <NavLink
            to={builderItem.route}
            end
            aria-label={t('member.nav.builder')}
            className="mx-1 flex size-14 shrink-0 items-center justify-center rounded-full bg-accent text-brand-black shadow-[var(--shadow-level-1)] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-7" aria-hidden />
          </NavLink>
        )}
        <ul className="flex min-w-0 flex-1 items-center justify-around">
          {regularItems.slice(2).map((item) => (
            <li key={item.id} className="min-w-0 flex-1">
              <MobileNavItem item={item} label={t(`member.nav.${item.labelKey}`)} />
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function MobileNavItem({
  item,
  label,
}: {
  item: (typeof MOBILE_BOTTOM_NAV)[number];
  label: string;
}): JSX.Element {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.route}
      end={item.route === '/app'}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-card-sm)] text-caption font-medium leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          isActive ? 'text-accent' : 'text-brand-cream',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className="size-6 shrink-0" aria-hidden />
          <span className="w-full truncate text-center">{label}</span>
          {isActive && <span className="sr-only">(aktif)</span>}
        </>
      )}
    </NavLink>
  );
}
