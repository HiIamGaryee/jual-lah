import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Jual Lah! card foundation.
 *
 * Flat colored surfaces distinguish content; borders are used sparingly.
 * Surface variants map to the design system's card roles.
 */
const cardVariants = cva('min-w-0 rounded-[var(--radius-card)] transition-shadow', {
  variants: {
    variant: {
      default: 'bg-card text-card-foreground',
      cream: 'bg-brand-cream text-brand-black',
      'cream-light': 'bg-brand-cream-light text-brand-black',
      orange: 'bg-brand-primary text-brand-black',
      coral: 'bg-brand-secondary text-brand-black',
      navy: 'bg-brand-navy text-brand-cream',
      black: 'bg-brand-black text-brand-cream',
      outlined: 'bg-transparent text-card-foreground border border-border',
    },
    padding: {
      none: 'p-0',
      sm: 'p-4',
      md: 'p-[var(--spacing-card)]',
      lg: 'p-[var(--spacing-card-lg)]',
    },
    interactive: {
      true: 'cursor-pointer hover:shadow-[var(--shadow-level-1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
      false: '',
    },
    elevation: {
      '0': 'shadow-none',
      '1': 'shadow-[var(--shadow-level-1)]',
      '2': 'shadow-[var(--shadow-level-2)]',
    },
  },
  defaultVariants: {
    variant: 'default',
    padding: 'md',
    interactive: false,
    elevation: '0',
  },
});

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  /** Renders as a button-like card with keyboard activation semantics. */
  interactive?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, padding, interactive, elevation, onClick, tabIndex, role, onKeyDown, ...props }, ref) => {
    const interactiveProps = interactive
      ? {
          role: role ?? 'button',
          tabIndex: tabIndex ?? 0,
          onClick,
          onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              (event.currentTarget as HTMLDivElement).click();
            }
            onKeyDown?.(event);
          },
        }
      : { role, tabIndex, onClick, onKeyDown };
    return (
      <div
        ref={ref}
        className={cn(cardVariants({ variant, padding, interactive, elevation, className }))}
        {...interactiveProps}
        {...props}
      />
    );
  },
);
Card.displayName = 'Card';

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('mb-3 flex flex-col gap-1', className)} {...props} />
  ),
);
CardHeader.displayName = 'CardHeader';

export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3 ref={ref} className={cn('text-card-heading leading-tight', className)} {...props} />
  ),
);
CardTitle.displayName = 'CardTitle';

export const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <p ref={ref} className={cn('text-small-text opacity-80', className)} {...props} />
  ),
);
CardDescription.displayName = 'CardDescription';

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex flex-col gap-3', className)} {...props} />
  ),
);
CardContent.displayName = 'CardContent';

export const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('mt-3 flex items-center gap-3', className)} {...props} />
  ),
);
CardFooter.displayName = 'CardFooter';

export { cardVariants };
