import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * Interactive pitch deck placeholder. The full pitch experience is a later
 * roadmap step; this page reserves the route.
 */
export function AboutPage(): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <Card className="mx-auto max-w-2xl bg-white">
      <CardHeader>
        <CardTitle>{t('public.aboutTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm opacity-70">{t('setup.devPreview')}</p>
      </CardContent>
    </Card>
  );
}
