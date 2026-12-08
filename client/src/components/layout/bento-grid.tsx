import { cn } from '@/lib/utils';

/**
 * Bento grid system: 12-column CSS grid on desktop, stacked/two-column on
 * mobile. Cards keep their natural heights — no forced equal heights.
 *
 * Use `colSpan`/`rowSpan` for asymmetric layouts. On mobile complex cards
 * stack vertically; quick-action grids can stay two-column via `mobileSpan`.
 */
export function BentoGrid({ className, children }: { className?: string; children: React.ReactNode }): JSX.Element {
  return (
    <div
      className={cn(
        'grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12',
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface BentoItemProps {
  children: React.ReactNode;
  className?: string;
  /** Desktop columns (1–12). */
  colSpan?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  /** Tablet columns (1–2). */
  tabletSpan?: 1 | 2;
  /** Mobile columns (1–2) for two-column quick actions. */
  mobileSpan?: 1 | 2;
}

const COL_CLASSES: Record<number, string> = {
  1: 'lg:col-span-1',
  2: 'lg:col-span-2',
  3: 'lg:col-span-3',
  4: 'lg:col-span-4',
  5: 'lg:col-span-5',
  6: 'lg:col-span-6',
  7: 'lg:col-span-7',
  8: 'lg:col-span-8',
  9: 'lg:col-span-9',
  10: 'lg:col-span-10',
  11: 'lg:col-span-11',
  12: 'lg:col-span-12',
};

export function BentoItem({ children, className, colSpan = 6, tabletSpan = 1, mobileSpan = 1 }: BentoItemProps): JSX.Element {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col',
        mobileSpan === 2 && 'col-span-2',
        tabletSpan === 2 && 'sm:col-span-2',
        COL_CLASSES[colSpan],
        className,
      )}
    >
      {children}
    </div>
  );
}
