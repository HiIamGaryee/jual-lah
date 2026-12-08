import { useTranslation } from 'react-i18next';
import { StaticPage } from './static-page';

interface LegalSection {
  headingKey: string;
  bodyKey: string;
}

function useSections(rootKey: string): Array<LegalSection> {
  const { t } = useTranslation('common');
  const raw = t(`${rootKey}.sections`, { returnObjects: true }) as unknown;
  return Array.isArray(raw) ? (raw as Array<LegalSection>) : [];
}

/** Privacy policy describing implemented functionality truthfully. */
export function PrivacyPage(): JSX.Element {
  const sections = useSections('privacyPage');
  return (
    <StaticPage
      titleKey="public.privacyTitle"
      introKey="privacyPage.intro"
      sections={sections.map((s) => ({ headingKey: `privacyPage.${s.headingKey}`, bodyKey: `privacyPage.${s.bodyKey}` }))}
    />
  );
}

/** Terms of use describing implemented functionality truthfully. */
export function TermsPage(): JSX.Element {
  const sections = useSections('termsPage');
  return (
    <StaticPage
      titleKey="public.termsTitle"
      introKey="termsPage.intro"
      sections={sections.map((s) => ({ headingKey: `termsPage.${s.headingKey}`, bodyKey: `termsPage.${s.bodyKey}` }))}
    />
  );
}
