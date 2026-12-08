import { useTranslation } from 'react-i18next';
import { SectionHeader } from '@/components/navigation/headers';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { FAQ_KEYS } from '../constants/landing.constants';

/** FAQ accordion: 8 questions, keyboard accessible, reduced-motion safe. */
export function LandingFAQ(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <section className="py-14 lg:py-20">
      <SectionHeader eyebrow={t('landing.faq.eyebrow')} title={t('landing.faq.title')} />
      <Accordion type="single" collapsible className="mt-8 max-w-3xl">
        {FAQ_KEYS.map((key, index) => (
          <AccordionItem key={key} value={key}>
            <AccordionTrigger>
              <span className="flex items-baseline gap-3 text-left">
                <span
                  aria-hidden
                  className="text-caption font-extrabold tabular-nums text-accent"
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
                {t(`landing.faq.${key}.question`)}
              </span>
            </AccordionTrigger>
            <AccordionContent className="text-small-text text-muted-foreground">
              {t(`landing.faq.${key}.answer`)}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
