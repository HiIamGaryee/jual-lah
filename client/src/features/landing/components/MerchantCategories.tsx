import { useTranslation } from 'react-i18next';
import { m as motion } from 'motion/react';
import { SectionHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import {
  IllustrationMarketStall,
  IllustrationFoodCombo,
  IllustrationDrinkCup,
  IllustrationPackage,
  IllustrationShoppingBag,
  IllustrationStackedCards,
  IllustrationCoins,
  IllustrationSparkle,
} from '@/components/illustrations';
import { MERCHANT_CATEGORIES } from '../constants/landing.constants';

/** Category → illustration mapping (reuses Step 02 artwork). */
const CATEGORY_ILLUSTRATIONS = {
  stall: IllustrationMarketStall,
  food: IllustrationFoodCombo,
  bakery: IllustrationPackage,
  kuih: IllustrationSparkle,
  drink: IllustrationDrinkCup,
  retail: IllustrationShoppingBag,
  accessories: IllustrationStackedCards,
  online: IllustrationCoins,
} as const;

/** Target merchant grid: eight friendly category cards. */
export function MerchantCategories(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <section className="py-14 lg:py-20">
      <SectionHeader eyebrow={t('landing.merchants.eyebrow')} title={t('landing.merchants.title')} />
      <p className="mt-3 max-w-2xl text-body-large text-muted-foreground">
        {t('landing.merchants.description')}
      </p>

      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: '-60px' }}
        variants={{ visible: { transition: { staggerChildren: 0.05 } } }}
        className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4"
      >
        {MERCHANT_CATEGORIES.map((category, index) => {
          const Illustration = CATEGORY_ILLUSTRATIONS[category.illustration];
          return (
            <motion.div key={category.id} variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}>
              <Card
                variant={index % 2 === 0 ? 'cream-light' : 'coral'}
                padding="md"
                className="h-full items-center gap-3 py-6 text-center"
              >
                <Illustration className="h-16 w-16" aria-hidden />
                <span className="text-small-text font-bold">
                  {t(`landing.merchants.categories.${category.nameKey}`)}
                </span>
              </Card>
            </motion.div>
          );
        })}
      </motion.div>
    </section>
  );
}
