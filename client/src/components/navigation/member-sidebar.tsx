import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  SIDEBAR_WORKSPACE_NAV,
  SIDEBAR_ACCOUNT_NAV,
  RETURN_TO_SITE_NAV,
  type MemberNavItem,
} from '@/constants/navigation';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { AccountMenu } from '@/features/auth/components/AccountMenu';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/utils';

const COLLAPSED_PREF_KEY = 'jual-lah-sidebar-collapsed';

/** Reads the persisted layout preference (non-sensitive UI pref only). */
function initialCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Desktop/tablet sidebar: black surface, cream labels, orange active item,
 * account panel at the bottom, collapsible with accessible tooltips.
 * Persists only the layout preference — never authentication state.
 *
 * Nested routes highlight their parent via `end` matching.
 */
export function MemberSidebar(): JSX.Element {
  const { t } = useTranslation('common');
  const workspace = useWorkspaceStore((state) => state.workspace);
  const [collapsed, setCollapsed] = useState(initialCollapsed());

  return (
    <aside
      className={cn(
        'flex h-full w-full shrink-0 flex-col overflow-hidden bg-brand-black text-brand-cream md:w-[248px]',
        collapsed && 'md:w-[76px]',
        // Tablet: compact rail by default width behavior (md covers 768–1023)
        'md:w-[76px] lg:w-[248px]',
        collapsed ? 'lg:w-[76px]' : 'lg:w-[248px]',
      )}
      aria-label={t('member.nav.home')}
    >
      <div className={cn('flex items-center justify-between px-4 py-5', collapsed && 'lg:justify-center lg:px-0')}>
        <Link
          to="/app"
          className={cn(
            'text-lg font-extrabold tracking-tight text-brand-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            collapsed && 'lg:hidden',
          )}
        >
          jual lah!
        </Link>
        <Link
          to="/app"
          className={cn('text-lg font-extrabold tracking-tight text-brand-cream', collapsed ? 'hidden lg:block' : 'hidden')}
        >
          JL!
        </Link>
        <button
          type="button"
          onClick={() => {
            const next = !collapsed;
            setCollapsed(next);
            try {
              localStorage.setItem(COLLAPSED_PREF_KEY, String(next));
            } catch {
              // preference won't persist
            }
          }}
          aria-label={collapsed ? t('member.sidebar.expand') : t('member.sidebar.collapse')}
          aria-pressed={collapsed}
          className="hidden size-9 items-center justify-center rounded-[var(--radius-badge)] text-brand-cream/70 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:flex"
        >
          {collapsed ? <PanelLeftOpen className="size-5" aria-hidden /> : <PanelLeftClose className="size-5" aria-hidden />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-2">
        <SidebarGroup label={t('member.group.workspace')} collapsed={collapsed}>
          {SIDEBAR_WORKSPACE_NAV.map((item) => (
            <SidebarItem
              key={item.id}
              item={item}
              label={t(`member.nav.${item.labelKey}`)}
              collapsed={collapsed}
            />
          ))}
        </SidebarGroup>

        <SidebarGroup label={t('member.group.account')} collapsed={collapsed} className="mt-4">
          {SIDEBAR_ACCOUNT_NAV.map((item) => (
            <SidebarItem
              key={item.id}
              item={item}
              label={t(`member.nav.${item.labelKey}`)}
              collapsed={collapsed}
            />
          ))}
          <SidebarLink
            to={RETURN_TO_SITE_NAV.route}
            label={t(`member.nav.${RETURN_TO_SITE_NAV.labelKey}`)}
            icon={RETURN_TO_SITE_NAV.icon}
            collapsed={collapsed}
          />
        </SidebarGroup>
      </nav>

      {/* Account panel */}
      <div className={cn('border-t border-white/10 px-3 py-3', collapsed && 'lg:flex lg:justify-center lg:px-0')}>
        <div className="flex flex-col gap-2">
          {collapsed ? (
            <AccountMenu />
          ) : (
            <div className="hidden w-full items-center justify-between lg:flex">
              <AccountMenu />
            </div>
          )}
          {/* Tablet (md, expanded-by-identity rail) also shows the avatar-only menu */}
          <div className="flex lg:hidden">
            <AccountMenu />
          </div>
          {!collapsed && workspace && (
            <p className="hidden truncate text-caption text-brand-cream/50 lg:block">
              {t('localWorkspace.title')}
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}

function SidebarGroup({
  label,
  collapsed,
  children,
  className,
}: {
  label: string;
  collapsed: boolean;
  children: React.ReactNode;
  className?: string;
}): JSX.Element {
  return (
    <div className={cn('flex flex-col gap-0.5', className)}>
      {!collapsed && (
        <span className="mb-1 hidden px-3 text-caption font-semibold uppercase tracking-wider text-brand-cream/50 lg:block">
          {label}
        </span>
      )}
      {children}
    </div>
  );
}

function SidebarItem({ item, label, collapsed }: { item: MemberNavItem; label: string; collapsed: boolean }): JSX.Element {
  return <SidebarLink to={item.route} label={label} icon={item.icon} collapsed={collapsed} exact={item.route === '/app'} />;
}

function SidebarLink({
  to,
  label,
  icon: Icon,
  collapsed,
  exact,
}: {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  collapsed: boolean;
  exact?: boolean;
}): JSX.Element {
  return (
    <NavLink
      to={to}
      end={exact}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-[var(--radius-card-sm)] px-3 text-small-text font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          collapsed && 'lg:justify-center lg:px-0',
          isActive
            ? 'bg-accent text-brand-black'
            : 'text-brand-cream hover:bg-white/10',
        )
      }
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      {!collapsed && <span className="hidden truncate lg:block">{label}</span>}
    </NavLink>
  );
}
