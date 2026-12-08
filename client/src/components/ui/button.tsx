import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Jual Lah! button system.
 *
 * Surfaces are flat brand colors; orange uses black text for contrast,
 * navy/black use cream text. Primary actions are pill-shaped.
 */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'rounded-[var(--radius-pill)] bg-primary text-primary-foreground hover:bg-brand-navy',
        brand: 'rounded-[var(--radius-pill)] bg-accent text-accent-foreground hover:bg-brand-secondary',
        secondary:
          'rounded-[var(--radius-pill)] bg-secondary text-secondary-foreground hover:bg-accent',
        navy: 'rounded-[var(--radius-pill)] bg-brand-navy text-brand-cream hover:opacity-90',
        outline:
          'rounded-[var(--radius-pill)] border border-foreground bg-transparent text-foreground hover:bg-card',
        ghost: 'rounded-[var(--radius-pill)] text-foreground hover:bg-card',
        destructive:
          'rounded-[var(--radius-pill)] bg-destructive text-destructive-foreground hover:opacity-90',
        link: 'rounded-none text-accent underline-offset-4 hover:underline',
        icon: 'rounded-[var(--radius-pill)] bg-transparent text-foreground hover:bg-card',
      },
      size: {
        sm: 'h-9 px-4 text-sm [&_svg]:size-4',
        md: 'h-11 px-5 text-sm [&_svg]:size-[18px]',
        lg: 'h-[52px] px-7 text-base [&_svg]:size-5',
        xl: 'h-[60px] px-9 text-base [&_svg]:size-5',
        icon: 'h-11 w-11 [&_svg]:size-5',
        'icon-sm': 'h-9 w-9 [&_svg]:size-4',
      },
      fullWidth: {
        true: 'w-full',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
      fullWidth: false,
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Shows a spinner and disables interaction while an action is pending. */
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, fullWidth, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, fullWidth, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="animate-spin" aria-hidden />
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
