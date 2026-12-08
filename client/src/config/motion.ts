import type { Variants, Transition } from 'motion/react';

/**
 * Standardized motion variants for the Jual Lah! design system.
 * Timings follow the design spec: quick button feedback, moderate cards,
 * slightly longer page/dialog entrances. All are decorative entrances only —
 * nothing blocks navigation or data entry.
 */

const REDUCED: Variants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1 },
};

export const fadeTransition: Transition = { duration: 0.2, ease: 'easeOut' };

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: fadeTransition },
};

export const slideUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' } },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.97 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.2, ease: 'easeOut' } },
};

/** Hover elevation for interactive cards (use with whileHover). */
export const cardHover = { y: -2, transition: { duration: 0.15, ease: 'easeOut' } } as const;

/** Press feedback for buttons (use with whileTap). */
export const buttonPress = { scale: 0.97, transition: { duration: 0.1 } } as const;

/** Parent wrapper: stagger child card entrances. */
export const staggerChildren: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};

export const drawerOpen: Variants = {
  hidden: { y: '100%' },
  visible: { y: 0, transition: { duration: 0.3, ease: [0.32, 0.72, 0, 1] } },
  exit: { y: '100%', transition: { duration: 0.25, ease: 'easeIn' } },
};

export const dialogOpen: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 8 },
  visible: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' } },
  exit: { opacity: 0, scale: 0.97, transition: { duration: 0.15 } },
};

export const pageTransition: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
};

/**
 * Returns static (non-moving) variants. The app root sets
 * `<MotionConfig reducedMotion="user">`, so JS animations already follow
 * `prefers-reduced-motion`; this helper is for an explicit static fallback.
 */
export function staticVariants(variants: Variants): Variants {
  void variants;
  return REDUCED;
}
