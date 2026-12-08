import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ChevronLeft, ArrowLeft } from 'lucide-react';
import { LanguageSwitcher } from '@/components/common/language-switcher';
import { AccountMenu } from '@/features/auth/components/AccountMenu';

/** Compact member workspace header. Minimal height; actions slot in. */
export function MemberHeader({ actions }: { actions?: React.ReactNode }): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 bg-brand-cream/95 px-4 backdrop-blur-sm xs:px-5 md:px-6">
      <Link to="/app" className="text-base font-extrabold tracking-tight text-brand-black md:hidden">
        jual lah!
      </Link>
      <span className="hidden text-small-text font-medium text-muted-foreground md:block">
        {t('member.workspaceTitle')}
      </span>
      <div className="flex items-center gap-2">
        {actions}
        <LanguageSwitcher className="h-11 w-auto min-w-[110px] rounded-[var(--radius-pill)]" />
        <AccountMenu />
      </div>
    </header>
  );
}

/**
 * Page-level header: eyebrow, heading, description, primary action and
 * optional back navigation. Breadcrumbs render on `lg:` when provided.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  backTo,
  backLabel,
  breadcrumbs,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  backTo?: string;
  backLabel?: string;
  breadcrumbs?: Array<{ label: string; to?: string }>;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="hidden lg:block">
          <ol className="flex items-center gap-1.5 text-caption text-muted-foreground">
            {breadcrumbs.map((crumb, index) => (
              <li key={index} className="flex items-center gap-1.5">
                {index > 0 && <ChevronLeft className="size-3 rotate-180" aria-hidden />}
                {crumb.to ? (
                  <Link to={crumb.to} className="font-medium hover:underline">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="font-semibold text-foreground">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          {backTo && (
            <Link
              to={backTo}
              className="mb-1 inline-flex min-h-11 w-fit items-center gap-1.5 text-small-text font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden />
              {backLabel}
            </Link>
          )}
          {eyebrow && (
            <span className="text-caption font-bold uppercase tracking-wider text-accent">{eyebrow}</span>
          )}
          <h1 className="text-page-heading">{title}</h1>
          {description && <p className="max-w-2xl text-body text-muted-foreground">{description}</p>}
        </div>
        {action && <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">{action}</div>}
      </div>
    </div>
  );
}

/** Section heading with optional eyebrow and action. */
export function SectionHeader({
  eyebrow,
  title,
  action,
  as: Tag = 'h2',
}: {
  eyebrow?: string;
  title: string;
  action?: React.ReactNode;
  as?: 'h2' | 'h3';
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div className="flex flex-col gap-0.5">
        {eyebrow && (
          <span className="text-caption font-bold uppercase tracking-wider text-accent">{eyebrow}</span>
        )}
        <Tag className="text-section-heading">{title}</Tag>
      </div>
      {action}
    </div>
  );
}
