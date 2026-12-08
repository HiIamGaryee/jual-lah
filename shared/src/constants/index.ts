import type { Locale } from '../types/index.js';

export const APP_NAME = 'Jual Lah' as const;
export const APP_TAGLINE = 'Buat Promo. Kira Untung. Terus Jual.' as const;
export const API_SERVICE_NAME = 'jual-lah-api' as const;

export const CLIENT_PORT = 5173 as const;
export const SERVER_PORT = 5000 as const;

/** Supported application locales, order defines selector display order. */
export const SUPPORTED_LOCALES: ReadonlyArray<{ code: Locale; label: string; flag: string }> = [
  { code: 'ms', label: 'Bahasa Melayu', flag: '🇲🇾' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'zh', label: '中文', flag: '🇨🇳' },
];

export const DEFAULT_LOCALE: Locale = 'ms' as const;

/** Currency formatting rules for the default financial display `RM 0.00`. */
export const CURRENCY = {
  code: 'MYR',
  symbol: 'RM',
  locale: 'ms-MY',
} as const;

/** REST API route prefixes reserved for future modules. */
export const API_ROUTES = {
  auth: '/api/auth',
  users: '/api/users',
  products: '/api/products',
  promotions: '/api/promotions',
  recommendations: '/api/recommendations',
  profit: '/api/profit',
  campaigns: '/api/campaigns',
} as const;
export * from './promotion-registry.js';
