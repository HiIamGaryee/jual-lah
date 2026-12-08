import { useTranslation } from 'react-i18next';
import { MARQUEE_ITEMS } from '../constants/landing.constants';

/** Abstract star separator for the brand marquee. */
function MarqueeStar(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" className="mx-5 h-4 w-4 shrink-0" aria-hidden focusable="false">
      <path
        d="M12 2 Q13.5 10.5 22 12 Q13.5 13.5 12 22 Q10.5 13.5 2 12 Q10.5 10.5 12 2 Z"
        fill="#EC6541"
      />
    </svg>
  );
}

function MarqueeContent(): JSX.Element {
  return (
    <div className="flex shrink-0 items-center" aria-hidden>
      {MARQUEE_ITEMS.map((item) => (
        <span key={item} className="flex items-center">
          <span className="whitespace-nowrap text-caption font-bold uppercase tracking-widest text-brand-cream">
            {item}
          </span>
          <MarqueeStar />
        </span>
      ))}
    </div>
  );
}

/**
 * Black horizontal brand strip. Slow CSS marquee animation; static
 * (wrapped, readable) presentation when the user prefers reduced motion —
 * handled by the global CSS reduced-motion rule and this component's
 * duplicate-aria-hidden structure.
 */
export function BrandMarquee(): JSX.Element {
  const { t } = useTranslation('common');
  void t; // marquee copy is fixed brand phrases (not translated per spec)

  return (
    <div
      className="overflow-hidden bg-brand-black py-3.5 sm:py-4"
      role="marquee"
      aria-label="Buat Promo. Kira Untung. Terus Jual."
    >
      <div className="jll-marquee-track flex w-max">
        <MarqueeContent />
        <MarqueeContent />
      </div>
    </div>
  );
}
