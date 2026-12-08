import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Store, Settings, Globe } from 'lucide-react';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';

export function AccountMenu(): JSX.Element {
  const { t } = useTranslation('common');
  const workspace = useWorkspaceStore((state) => state.workspace);
  return <DropdownMenu>
    <DropdownMenuTrigger aria-label={t('localWorkspace.title')} className="flex items-center gap-2 rounded-[var(--radius-pill)] p-1 pr-3 transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex size-9 items-center justify-center rounded-full bg-brand-primary"><Store className="size-5" aria-hidden /></span>
      <span className="hidden max-w-[120px] truncate text-small-text font-semibold text-brand-black sm:block">{workspace.businessName || workspace.displayName}</span>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-60">
      <DropdownMenuLabel>{t('localWorkspace.title')}</DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild><Link to="/app/settings"><Settings aria-hidden />{t('localWorkspace.profile')}</Link></DropdownMenuItem>
      <DropdownMenuItem asChild><Link to="/"><Globe aria-hidden />{t('member.nav.return')}</Link></DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}
