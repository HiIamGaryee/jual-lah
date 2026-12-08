import * as React from 'react';
import { cn } from '@/lib/utils';

export type IconContainerVariant = 'cream' | 'orange' | 'coral' | 'navy' | 'black' | 'transparent';

const CONTAINER_STYLES: Record<IconContainerVariant, string> = {
  cream: 'bg-brand-cream text-brand-black',
  orange: 'bg-brand-primary text-brand-black',
  coral: 'bg-brand-secondary text-brand-black',
  navy: 'bg-brand-navy text-brand-cream',
  black: 'bg-brand-black text-brand-cream',
  transparent: 'bg-transparent text-foreground',
};

export type IconContainerSize = 'sm' | 'md' | 'lg';

const CONTAINER_SIZES: Record<IconContainerSize, string> = {
  // 12px icon container radius per design system
  sm: 'h-9 w-9 rounded-[var(--radius-icon-container)] [&_svg]:size-4',
  md: 'h-11 w-11 rounded-[var(--radius-icon-container)] [&_svg]:size-5',
  lg: 'h-14 w-14 rounded-[var(--radius-icon-container)] [&_svg]:size-7',
};

interface IconContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: IconContainerVariant;
  size?: IconContainerSize;
  /** Icon-only containers need an explicit accessible label. */
  'aria-label'?: string;
}

/** Rounded square container behind Lucide icons, per the icon system spec. */
export function IconContainer({
  variant = 'cream',
  size = 'md',
  className,
  children,
  ...props
}: IconContainerProps): JSX.Element {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center',
        CONTAINER_STYLES[variant],
        CONTAINER_SIZES[size],
        className,
      )}
      aria-hidden={props['aria-label'] ? undefined : true}
      {...props}
    >
      {children}
    </div>
  );
}
