import { Outlet } from 'react-router-dom';

/**
 * Minimal centered layout for authentication screens. The actual Google
 * Identity Services flow arrives in Step 04.
 */
export function AuthLayout(): JSX.Element {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-brand-cream px-4 py-8 xs:px-5 md:px-6">
      <Outlet />
    </div>
  );
}
