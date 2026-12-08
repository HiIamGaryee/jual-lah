import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Lightweight horizontal carousel: native scrolling with scroll snapping,
 * touch gestures, keyboard support and optional desktop prev/next controls.
 * No autoplay; never overflows the page (overflow is contained to the track).
 */
export function Carousel({
  label,
  children,
  showControls = true,
  className,
}: {
  /** Accessible name for the carousel region. */
  label: string;
  children: React.ReactNode;
  showControls?: boolean;
  className?: string;
}): JSX.Element {
  const trackRef = React.useRef<HTMLUListElement>(null);

  const scrollBy = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector('li');
    const step = card ? card.getBoundingClientRect().width + 16 : 280;
    track.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <div className={cn('relative w-full min-w-0 max-w-full', className)}>
      {showControls && (
        <div className="mb-2 flex justify-end gap-2">
          <Button variant="outline" size="icon-sm" aria-label={`${label}: sebelum`} onClick={() => scrollBy(-1)}>
            <ChevronLeft aria-hidden />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label={`${label}: seterusnya`} onClick={() => scrollBy(1)}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      )}
      <ul
        ref={trackRef}
        aria-label={label}
        tabIndex={0}
        className="flex w-full min-w-0 max-w-full snap-x snap-mandatory gap-4 overflow-x-auto pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ scrollbarWidth: 'thin' }}
      >
        {React.Children.map(children, (child, index) => (
          <li key={index} className="w-[280px] shrink-0 snap-start">
            {child}
          </li>
        ))}
      </ul>
    </div>
  );
}
