import '@/styles/globals.css';
import '@/config/i18n';
import { AppRouter } from '@/router';
import { Toaster } from 'sonner';

/**
 * Application root: i18n bootstrap, global routing and the Sonner toaster
 * (used by later steps for operation feedback).
 */
export default function App(): JSX.Element {
  return (
    <>
      <AppRouter />
      <Toaster position="top-center" richColors />
    </>
  );
}
