const MEMBER_PREFIXES = ['/app'];

/**
 * Validates a post-login redirect destination.
 *
 * Allows only known internal member routes. Rejects external URLs,
 * protocol-relative URLs, unsafe schemes and encoded bypasses.
 */
export function safeMemberRedirect(raw: string | null | undefined): string {
  if (!raw) return '/app';
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return '/app';
  }
  if (value.length > 200) return '/app';
  // Protocol-relative or scheme-bearing URLs are never allowed.
  if (value.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(value)) {
    return '/app';
  }
  if (value.includes('\\') || value.includes('<') || value.includes('"')) {
    return '/app';
  }
  const path = value.split('?')[0] ?? '';
  const isMember = MEMBER_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
  return isMember && path.length > 0 ? value : '/app';
}
