import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SectionHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Carousel } from '@/components/layout/carousel';
import { Eyebrow } from '@/components/cards';
import { useUiStore } from '@/stores/ui.store';
import { PUBLIC_PROMOTION_PREVIEWS } from '@/features/promotions/public-preview';
import type { PublicPromotionPreview } from '@jual-lah/shared';

const SURFACE_CLASSES = {
  orange: 'bg-brand-primary text-brand-black',
  coral: 'bg-brand-secondary text-brand-black',
  navy: 'bg-brand-navy text-brand-cream',
  cream: 'bg-brand-cream text-brand-black',
  black: 'bg-brand-black text-brand-cream',
} as const;

/** Landing promotion carousel driven by the canonical dataset's public projection. */
export function PromotionCarousel(): JSX.Element {
  const { t } = useTranslation('common');
  const locale = useUiStore((state) => state.locale);
  const [active, setActive] = useState<PublicPromotionPreview | null>(null);

  return (
    <section id="promotion-ideas" className="scroll-mt-24 py-14 lg:py-20">
      <SectionHeader eyebrow={t('landing.promotions.eyebrow')} title={t('landing.promotions.title')} />
      <p className="mt-3 max-w-2xl text-body-large text-muted-foreground">
        {t('landing.promotions.description')}
      </p>

      <Carousel label={t('landing.promotions.carouselLabel')} className="mt-8">
        {PUBLIC_PROMOTION_PREVIEWS.map((idea, index) => (
          <button
            key={idea.id}
            type="button"
            onClick={() => setActive(idea)}
            className="h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            aria-haspopup="dialog"
            aria-label={idea.name[locale]}
          >
            <Card
              variant="default"
              padding="lg"
              className={`h-full gap-3 ${SURFACE_CLASSES[idea.surface]}`}
            >
              <div className="flex items-center justify-between">
                <span className="flex size-9 items-center justify-center rounded-full bg-black/15 text-small-text font-extrabold tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="text-caption font-bold uppercase tracking-wider opacity-60">
                  {idea.categoryIds[0]}
                </span>
              </div>
              <h3 className="text-card-heading leading-tight">{idea.name[locale]}</h3>
              <p className="text-small-text opacity-80">{idea.description[locale]}</p>
              <p className="mt-1 text-caption font-semibold opacity-90">
                {t('landing.promotions.exampleLabel')}: {idea.example[locale]}
              </p>
              <span className="mt-auto flex items-center gap-1 text-small-text font-bold">
                {t('landing.promotions.moreLabel')}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </span>
            </Card>
          </button>
        ))}
      </Carousel>

      <Dialog open={active !== null} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent>
          {active && (
            <>
              <DialogHeader>
                <Eyebrow className="text-accent">{t('landing.promotions.ideaLabel')}</Eyebrow>
                <DialogTitle>{active.name[locale]}</DialogTitle>
                <DialogDescription>{active.description[locale]}</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-2 rounded-[var(--radius-card-sm)] bg-brand-cream-light p-4 text-small-text text-brand-black">
                <p>
                  <strong>{t('landing.promotions.exampleLabel')}:</strong> {active.example[locale]}
                </p>
                <p className="text-muted-foreground">{t('landing.promotions.dialogNote')}</p>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">{t('common.close')}</Button>
                </DialogClose>
                <Button asChild variant="primary">
                  <Link to={`/app/builder?type=${active.id}`}>{t('landing.promotions.dialogCta')}</Link>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
