/**
 * Original SVG illustration library for Jual Lah!.
 *
 * All artwork is original, hand-authored vector geometry in the approved
 * palette: primary #EC6541, secondary #F9815E, navy #00283D, black #131313,
 * cream #E4D8CF, light cream #F7F2ED. Flat shapes, rounded geometry, bold
 * silhouettes, minimal outlines.
 *
 * Decorative illustrations render `aria-hidden` by default — they convey no
 * essential information. Pass `title` to expose an accessible label instead.
 */

import type { ReactNode } from 'react';

export interface IllustrationProps {
  /** Accessible label; when omitted the graphic is hidden from AT. */
  title?: string;
  className?: string;
}

export const BRAND_COLORS = {
  primary: '#EC6541',
  secondary: '#F9815E',
  navy: '#00283D',
  black: '#131313',
  cream: '#E4D8CF',
  creamLight: '#F7F2ED',
  white: '#FFFFFF',
} as const;

function Svg({
  viewBox,
  children,
  title,
  className,
}: IllustrationProps & { viewBox: string; children: ReactNode }): JSX.Element {
  return (
    <svg
      viewBox={viewBox}
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

/* 1. Megaphone */
export function IllustrationMegaphone(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="70" cy="22" r="16" fill={BRAND_COLORS.cream} />
      <path d="M18 42 L58 24 V70 L18 54 Z" fill={BRAND_COLORS.primary} />
      <rect x="58" y="26" width="10" height="42" rx="5" fill={BRAND_COLORS.secondary} />
      <path d="M24 52 v14 a6 6 0 0 0 12 0 v-10 Z" fill={BRAND_COLORS.navy} />
      <path d="M76 40 h10 M76 48 h7" stroke={BRAND_COLORS.navy} strokeWidth="4" strokeLinecap="round" />
    </Svg>
  );
}

/* 2. Discount price tag */
export function IllustrationPriceTag(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="24" cy="24" r="14" fill={BRAND_COLORS.cream} />
      <path d="M40 30 L78 34 L88 54 L58 88 L24 56 Z" fill={BRAND_COLORS.secondary} />
      <circle cx="46" cy="46" r="7" fill={BRAND_COLORS.creamLight} />
      <path d="M62 58 L50 70 M68 50 L56 62" stroke={BRAND_COLORS.black} strokeWidth="4" strokeLinecap="round" />
    </Svg>
  );
}

/* 3. Shopping bag */
export function IllustrationShoppingBag(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="72" cy="26" r="14" fill={BRAND_COLORS.cream} />
      <path d="M26 34 h44 l6 44 a8 8 0 0 1-8 8 H28 a8 8 0 0 1-8-8 Z" fill={BRAND_COLORS.primary} />
      <path d="M36 34 v-6 a12 12 0 0 1 24 0 v6" stroke={BRAND_COLORS.navy} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M34 52 c8 6 20 6 28 0" stroke={BRAND_COLORS.creamLight} strokeWidth="4" fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/* 4. Stacked coins */
export function IllustrationCoins(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="72" cy="24" r="12" fill={BRAND_COLORS.cream} />
      <ellipse cx="44" cy="74" rx="26" ry="9" fill={BRAND_COLORS.navy} />
      <ellipse cx="44" cy="58" rx="26" ry="9" fill={BRAND_COLORS.secondary} />
      <ellipse cx="44" cy="42" rx="26" ry="9" fill={BRAND_COLORS.primary} />
      <rect x="18" y="36" width="52" height="6" fill={BRAND_COLORS.primary} />
      <rect x="18" y="52" width="52" height="6" fill={BRAND_COLORS.secondary} />
      <rect x="18" y="68" width="52" height="6" fill={BRAND_COLORS.navy} />
    </Svg>
  );
}

/* 5. Malaysian food combo */
export function IllustrationFoodCombo(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="26" cy="24" r="12" fill={BRAND_COLORS.cream} />
      <ellipse cx="36" cy="72" rx="24" ry="14" fill={BRAND_COLORS.creamLight} />
      <ellipse cx="36" cy="66" rx="18" ry="9" fill={BRAND_COLORS.secondary} />
      <ellipse cx="36" cy="62" rx="14" ry="6" fill={BRAND_COLORS.primary} />
      <path d="M64 40 h18 l-4 34 a8 8 0 0 1-8 8 h0 a8 8 0 0 1-8-8 Z" fill={BRAND_COLORS.navy} />
      <path d="M62 40 h22 l-1.5 8 h-19 Z" fill={BRAND_COLORS.secondary} />
      <path d="M73 30 v6" stroke={BRAND_COLORS.black} strokeWidth="4" strokeLinecap="round" />
      <path d="M64 22 q3-5 6 0 q3 5 6 0" stroke={BRAND_COLORS.navy} strokeWidth="3" fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/* 6. Drink cup */
export function IllustrationDrinkCup(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="26" cy="24" r="12" fill={BRAND_COLORS.cream} />
      <path d="M32 32 h32 l-5 46 a8 8 0 0 1-8 8 h-6 a8 8 0 0 1-8-8 Z" fill={BRAND_COLORS.secondary} />
      <path d="M35 48 h26 l-2.5 30 a6 6 0 0 1-6 5.5 h-9 a6 6 0 0 1-6-5.5 Z" fill={BRAND_COLORS.primary} />
      <rect x="28" y="24" width="40" height="10" rx="5" fill={BRAND_COLORS.navy} />
      <path d="M52 8 l6 16" stroke={BRAND_COLORS.black} strokeWidth="5" strokeLinecap="round" />
    </Svg>
  );
}

/* 7. Market stall */
export function IllustrationMarketStall(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="76" cy="20" r="12" fill={BRAND_COLORS.cream} />
      <path d="M12 34 a36 16 0 0 1 72 0 Z" fill={BRAND_COLORS.secondary} />
      <path d="M12 34 h72 v6 a6 6 0 0 1-6 6 H18 a6 6 0 0 1-6-6 Z" fill={BRAND_COLORS.primary} />
      <rect x="18" y="46" width="6" height="38" fill={BRAND_COLORS.navy} />
      <rect x="72" y="46" width="6" height="38" fill={BRAND_COLORS.navy} />
      <rect x="14" y="58" width="68" height="18" rx="6" fill={BRAND_COLORS.creamLight} />
      <circle cx="30" cy="67" r="5" fill={BRAND_COLORS.primary} />
      <circle cx="44" cy="67" r="5" fill={BRAND_COLORS.secondary} />
      <rect x="56" y="62" width="18" height="10" rx="3" fill={BRAND_COLORS.cream} />
    </Svg>
  );
}

/* 8. Wallet */
export function IllustrationWallet(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="24" cy="24" r="12" fill={BRAND_COLORS.cream} />
      <path d="M18 36 h56 a6 6 0 0 1 6 6 v32 a6 6 0 0 1-6 6 H18 a6 6 0 0 1-6-6 V42 a6 6 0 0 1 6-6 Z" fill={BRAND_COLORS.primary} />
      <path d="M12 46 h34 a8 8 0 0 1 0 16 H12 Z" fill={BRAND_COLORS.secondary} />
      <circle cx="40" cy="54" r="4" fill={BRAND_COLORS.creamLight} />
    </Svg>
  );
}

/* 9. Growing sales chart */
export function IllustrationSalesChart(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="78" cy="20" r="12" fill={BRAND_COLORS.cream} />
      <rect x="16" y="56" width="14" height="24" rx="4" fill={BRAND_COLORS.secondary} />
      <rect x="36" y="44" width="14" height="36" rx="4" fill={BRAND_COLORS.primary} />
      <rect x="56" y="30" width="14" height="50" rx="4" fill={BRAND_COLORS.navy} />
      <path d="M14 36 q20-14 34-2 q16 13 34-8" stroke={BRAND_COLORS.black} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M74 20 l8-8 6 4" stroke={BRAND_COLORS.black} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/* 10. Product packaging */
export function IllustrationPackage(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="24" cy="22" r="12" fill={BRAND_COLORS.cream} />
      <path d="M20 40 L48 28 L76 40 L76 72 L48 84 L20 72 Z" fill={BRAND_COLORS.primary} />
      <path d="M20 40 L48 52 L76 40" stroke={BRAND_COLORS.navy} strokeWidth="4" fill="none" />
      <path d="M48 52 V84" stroke={BRAND_COLORS.navy} strokeWidth="4" />
      <path d="M34 34 L62 46 L62 56 L34 44 Z" fill={BRAND_COLORS.creamLight} />
    </Svg>
  );
}

/* 11. Promotion poster */
export function IllustrationPoster(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="76" cy="22" r="12" fill={BRAND_COLORS.cream} />
      <rect x="20" y="14" width="52" height="68" rx="8" fill={BRAND_COLORS.creamLight} />
      <rect x="28" y="26" width="36" height="10" rx="4" fill={BRAND_COLORS.primary} />
      <rect x="28" y="42" width="24" height="6" rx="3" fill={BRAND_COLORS.navy} />
      <rect x="28" y="54" width="30" height="6" rx="3" fill={BRAND_COLORS.secondary} />
      <rect x="28" y="66" width="18" height="8" rx="4" fill={BRAND_COLORS.black} />
    </Svg>
  );
}

/* 12. Sparkle / abstract star */
export function IllustrationSparkle(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="24" cy="26" r="10" fill={BRAND_COLORS.cream} />
      <path d="M52 12 c4 16 10 22 26 26 c-16 4-22 10-26 26 c-4-16-10-22-26-26 c16-4 22-10 26-26 Z" fill={BRAND_COLORS.secondary} />
      <path d="M74 56 c2 8 5 11 13 13 c-8 2-11 5-13 13 c-2-8-5-11-13-13 c8-2 11-5 13-13 Z" fill={BRAND_COLORS.primary} />
    </Svg>
  );
}

/* 13. Stacked promotion cards */
export function IllustrationStackedCards(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="22" cy="24" r="12" fill={BRAND_COLORS.cream} />
      <rect x="18" y="46" width="56" height="34" rx="8" fill={BRAND_COLORS.secondary} transform="rotate(-6 46 63)" />
      <rect x="20" y="40" width="56" height="34" rx="8" fill={BRAND_COLORS.primary} transform="rotate(-2 48 57)" />
      <rect x="22" y="36" width="56" height="34" rx="8" fill={BRAND_COLORS.navy} />
      <path d="M32 53 h20 M32 60 h14" stroke={BRAND_COLORS.creamLight} strokeWidth="4" strokeLinecap="round" />
    </Svg>
  );
}

/* 14. Calculator */
export function IllustrationCalculator(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="76" cy="24" r="12" fill={BRAND_COLORS.cream} />
      <rect x="26" y="14" width="44" height="68" rx="10" fill={BRAND_COLORS.primary} />
      <rect x="32" y="20" width="32" height="14" rx="5" fill={BRAND_COLORS.creamLight} />
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((col) => (
          <rect
            key={`${row}-${col}`}
            x={32 + col * 11}
            y={42 + row * 12}
            width="8"
            height="8"
            rx="3"
            fill={BRAND_COLORS.creamLight}
          />
        )),
      )}
    </Svg>
  );
}

/* 15. Gift box */
export function IllustrationGiftBox(props: IllustrationProps): JSX.Element {
  return (
    <Svg viewBox="0 0 96 96" {...props}>
      <circle cx="26" cy="22" r="12" fill={BRAND_COLORS.cream} />
      <rect x="20" y="40" width="56" height="42" rx="8" fill={BRAND_COLORS.secondary} />
      <rect x="16" y="32" width="64" height="14" rx="7" fill={BRAND_COLORS.primary} />
      <rect x="44" y="32" width="8" height="50" fill={BRAND_COLORS.creamLight} />
      <path d="M48 32 c-10-14-24-10-20 0 c2 6 12 4 20 0 Z" fill={BRAND_COLORS.navy} />
      <path d="M48 32 c10-14 24-10 20 0 c-2 6-12 4-20 0 Z" fill={BRAND_COLORS.navy} />
    </Svg>
  );
}
