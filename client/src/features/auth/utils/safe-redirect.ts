import { APP_ROUTES } from '@/config/app';

const MEMBER_PATHS = new Set<string>(Object.values(APP_ROUTES).filter((path) => path.startsWith('/app') && !path.includes(':') && path !== APP_ROUTES.onboarding));
const PROMOTION_DETAIL_PATH = /^\/app\/promotions\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The input has already been decoded once by URLSearchParams. */
export function validateMemberDestination(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 500 || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /%(?![0-9a-f]{2})/i.test(raw)) return null;
  try {
    const url = new URL(raw, 'https://jual-lah.local');
    if (url.origin !== 'https://jual-lah.local' || /%2f|%5c/i.test(url.pathname)) return null;
    if (!MEMBER_PATHS.has(url.pathname) && !PROMOTION_DETAIL_PATH.test(url.pathname)) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/**
 * Validates a post-login redirect destination.
 *
 * Allows only known internal member routes. Rejects external URLs,
 * protocol-relative URLs, unsafe schemes and encoded bypasses.
 */
export function safeMemberRedirect(raw: string | null | undefined): string {
  return validateMemberDestination(raw) ?? APP_ROUTES.appHome;
}
