import '@/styles/globals.css';
import '@/config/i18n';
import { AppRouter } from '@/router';
import { Toaster } from 'sonner';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { useEffect, useState } from 'react';

function ResponsiveToaster(): JSX.Element {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640);
  useEffect(() => {
    const media = window.matchMedia?.('(max-width: 639px)');
    if (!media) return;
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return <Toaster position={mobile ? 'top-center' : 'bottom-right'} richColors />;
}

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
        <ResponsiveToaster />
      </MotionConfig>
    </LazyMotion>
  );
}
