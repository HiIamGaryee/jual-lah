import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { m as motion } from 'motion/react';
import { Button } from '@/components/ui/button';

/** 404 page — route not found. */
export function NotFoundPage(): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col items-center gap-4 py-16 text-center"
    >
      <p className="text-6xl font-extrabold text-brand-primary">404</p>
      <h1 className="text-2xl font-extrabold text-brand-navy">{t('errors.notFoundTitle')}</h1>
      <p className="max-w-sm text-sm opacity-70">{t('errors.notFoundBody')}</p>
      <Button asChild variant="brand">
        <Link to="/">{t('errors.backHome')}</Link>
      </Button>
    </motion.div>
  );
}
