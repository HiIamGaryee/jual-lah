import { Outlet } from 'react-router-dom';
import { PublicHeader } from '@/components/navigation/public-header';

/**
 * Public site layout foundation: sticky header (desktop nav + mobile
 * drawer), main content container (max 1280px) and footer. The final
 * landing page content arrives in Step 03.
 */
export function PublicLayout(): JSX.Element {
  return (
    <div className="flex min-h-dvh flex-col bg-brand-cream">
      <PublicHeader />
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 xs:px-5 md:px-6 lg:px-8">
        <Outlet />
      </main>
      <footer className="border-t border-border bg-brand-cream-light">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2 px-4 py-8 text-small-text text-muted-foreground xs:px-5 md:flex-row md:items-center md:justify-between md:px-6 lg:px-8">
          <p className="font-bold text-brand-black">jual lah!</p>
          <p>Buat Promo. Kira Untung. Terus Jual.</p>
        </div>
      </footer>
    </div>
  );
}
