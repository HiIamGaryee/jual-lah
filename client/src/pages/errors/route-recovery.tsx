import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, X } from 'lucide-react';
import { toast } from 'sonner';
import i18n from '@/config/i18n';

type InvalidRouteKind = 'page' | 'promotion';

export function notifyInvalidRoute(kind: InvalidRouteKind): void {
  const title = i18n.t(`common:errors.${kind === 'promotion' ? 'promotionNotFoundTitle' : 'invalidPageTitle'}`);
  const description = i18n.t(`common:errors.${kind === 'promotion' ? 'promotionNotFoundBody' : 'invalidPageBody'}`);
  toast.custom((id) => (
    <div role="status" className="flex max-w-[calc(100vw-32px)] items-start gap-3 rounded-2xl bg-brand-black p-4 text-brand-cream shadow-[var(--shadow-level-2)]">
      <AlertTriangle className="size-5 shrink-0 text-brand-primary" aria-hidden />
      <div className="min-w-0 flex-1"><p className="text-small-text font-bold">{title}</p><p className="text-caption text-brand-cream">{description}</p></div>
      <button type="button" onClick={() => toast.dismiss(id)} aria-label={i18n.t('common:common.close')} className="flex size-8 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"><X className="size-4" aria-hidden /></button>
    </div>
  ), { duration: 5000 });
}

export function InvalidRouteRedirect({ kind = 'page' }: { kind?: InvalidRouteKind }): null {
  const navigate = useNavigate();
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    notifyInvalidRoute(kind);
    navigate('/', { replace: true });
  }, [kind, navigate]);
  return null;
}
