import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { promotionIllustration, promotionSurface } from '../constants';
import type { PromotionDefinition, LocalizedText } from '@jual-lah/shared';
import { cn } from '@/lib/utils';

interface PromotionIdeaCardProps {
  promotion: PromotionDefinition;
  index: number;
  locale: 'ms' | 'en' | 'zh';
}

/** Reusable promotion card — one component for all 30, alternating surfaces. */
export function PromotionIdeaCard({ promotion, index, locale }: PromotionIdeaCardProps): JSX.Element {
  const { t } = useTranslation('common');
  const Illustration = promotionIllustration(promotion.id);
  const surface = promotionSurface(index);

  return (
    <Card
      variant={surface}
      padding="md"
      interactive
      className={cn('h-full gap-2.5', surface === 'navy' && 'text-brand-cream')}
      aria-label={promotion.name[locale]}
    >
      <Link
        to={`/app/promotions/${promotion.slug}`}
        className="flex h-full flex-col gap-2.5 focus-visible:outline-none"
      >
        <div className="flex items-start justify-between gap-2">
          <Illustration className="h-14 w-14 shrink-0" aria-hidden />
          <span
            className={cn(
              'text-caption font-extrabold tabular-nums',
              surface === 'navy' ? 'text-brand-cream/60' : 'opacity-50',
            )}
          >
            {promotion.id}
          </span>
        </div>
        <h3 className="text-card-heading leading-tight">{promotion.name[locale]}</h3>
        <p className={cn('text-small-text', surface === 'navy' ? 'opacity-85' : 'opacity-80')}>
          {promotion.description[locale]}
        </p>
        <p className={cn('text-caption font-semibold', surface === 'navy' ? 'text-brand-secondary' : 'text-accent')}>
          {t('promotions.card.exampleLabel')}: {promotion.example[locale]}
        </p>
        <span
          className={cn(
            'mt-auto flex items-center gap-1 text-small-text font-bold',
            surface === 'navy' ? 'text-brand-cream' : '',
          )}
        >
          {t('promotions.card.viewLabel')}
          <ArrowRight className="size-4" aria-hidden />
        </span>
      </Link>
    </Card>
  );
}

export function pickLocalized(text: LocalizedText, locale: 'ms' | 'en' | 'zh'): string {
  return text[locale];
}
