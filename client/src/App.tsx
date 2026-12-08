import '@/styles/globals.css';
import '@/config/i18n';
import { AppRouter } from '@/router';
import { Toaster } from 'sonner';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';

/**
 * Application root: i18n bootstrap, global routing and the Sonner toaster
 * (used by later steps for operation feedback).
 */
export default function App(): JSX.Element {
  return (
    // LazyMotion + `m` keeps only the DOM animation features in the bundle;
    // reducedMotion="user" makes JS animations honour prefers-reduced-motion.
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <AppRouter />
        <Toaster position="top-center" richColors />
      </MotionConfig>
    </LazyMotion>
  );
}
