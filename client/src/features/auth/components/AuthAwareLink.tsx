import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';

/** Legacy component name retained for visual compatibility; entry is local. */
export function AuthAwareLink({ to = '/app', className, children }: { to?: string; className?: string; children: ReactNode }): JSX.Element {
  return <Link to={to} className={className}>{children}</Link>;
}
