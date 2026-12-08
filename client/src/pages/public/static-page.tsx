import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface StaticSection {
  headingKey: string;
  bodyKey: string;
}

interface StaticPageProps {
  titleKey: string;
  introKey?: string;
  sections?: StaticSection[];
  /** Fallback for pages without structured sections yet. */
  bodyKey?: string;
}

/**
 * Legal page scaffold. Privacy and Terms describe the *implemented*
 * authentication functionality truthfully, including remaining work.
 */
export function StaticPage({ titleKey, introKey, sections, bodyKey }: StaticPageProps): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <Card className="mx-auto max-w-2xl bg-white">
      <CardHeader>
        <CardTitle>{t(titleKey)}</CardTitle>
      </CardHeader>
      <CardContent>
        {introKey && <p className="text-small-text opacity-70">{t(introKey)}</p>}
        {sections
          ? sections.map((section) => (
              <div key={section.headingKey} className="mt-4 flex flex-col gap-1.5">
                <h2 className="text-small-heading">{t(section.headingKey)}</h2>
                <p className="text-small-text leading-relaxed opacity-80">
                  {t(section.bodyKey)}
                </p>
              </div>
            ))
          : bodyKey && <p className="text-sm opacity-70">{t(bodyKey)}</p>}
      </CardContent>
    </Card>
  );
}
