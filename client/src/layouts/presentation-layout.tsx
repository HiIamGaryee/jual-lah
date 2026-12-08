import * as React from 'react';
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type SlideVariant = 'orange' | 'cream' | 'navy' | 'black';

const SLIDE_SURFACES: Record<SlideVariant, string> = {
  orange: 'bg-brand-primary text-brand-black',
  cream: 'bg-brand-cream text-brand-black',
  navy: 'bg-brand-navy text-brand-cream',
  black: 'bg-brand-black text-brand-cream',
};

export interface PresentationSlide {
  id: string;
  variant: SlideVariant;
  content: React.ReactNode;
}

/**
 * Presentation layout foundation for /about (final pitch deck arrives in
 * Step 14). Provides a responsive 16:9 stage, slide canvas with variant
 * surfaces, prev/next controls, slide indicator and progress bar. Visually
 * distinct from the member sidebar/bottom navigation.
 */
export function PresentationLayout({
  slides,
  index,
  onNavigate,
  className,
}: {
  slides: PresentationSlide[];
  index: number;
  onNavigate: (nextIndex: number) => void;
  className?: string;
}): JSX.Element {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const slide = slides[Math.min(index, slides.length - 1)] ?? slides[0];
  if (!slide) {
    return <div className={className} />;
  }

  const toggleFullscreen = () => {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void stage.requestFullscreen();
    }
  };

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div
        ref={stageRef}
        className="relative aspect-video w-full overflow-hidden rounded-[var(--radius-hero)] shadow-[var(--shadow-level-1)]"
      >
        <div className={cn('absolute inset-0 flex flex-col p-6 sm:p-10 lg:p-14', SLIDE_SURFACES[slide.variant])}>
          <div className="flex flex-1 flex-col justify-center">{slide.content}</div>
          <span className="text-caption font-semibold opacity-60">{slide.id}</span>
        </div>
        <Button
          variant="icon"
          onClick={toggleFullscreen}
          aria-label="Skrin penuh"
          className="absolute right-3 top-3 bg-black/20 text-white hover:bg-black/30"
        >
          <Maximize2 aria-hidden />
        </Button>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Slaid sebelum"
            disabled={index === 0}
            onClick={() => onNavigate(index - 1)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Slaid seterusnya"
            disabled={index >= slides.length - 1}
            onClick={() => onNavigate(index + 1)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <div
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={slides.length}
            aria-valuenow={index + 1}
            aria-label="Kemajuan slaid"
            className="h-1.5 w-full overflow-hidden rounded-full bg-brand-cream"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width]"
              style={{ width: `${((index + 1) / slides.length) * 100}%` }}
            />
          </div>
          <span className="text-caption font-semibold text-muted-foreground tabular-nums">
            {index + 1} / {slides.length}
          </span>
        </div>
      </div>
    </div>
  );
}
