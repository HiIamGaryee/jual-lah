export const SETUP_STEP = {
  step: 1,
  totalSteps: 16,
  title: 'Project Foundation',
} as const;

/** Route map shared by the router and the setup status screen. */
export const APP_ROUTES = {
  landing: '/',
  login: '/login',
  about: '/about',
  privacy: '/privacy',
  terms: '/terms',
  appHome: '/app',
  products: '/app/products',
  promotions: '/app/promotions',
  promotionDetail: '/app/promotions/:slug',
  builder: '/app/builder',
  recommendations: '/app/recommendations',
  references: '/app/references',
  profit: '/app/profit',
  profitCheck: '/app/profit-check',
  compare: '/app/compare',
  poster: '/app/poster',
  saved: '/app/saved',
  settings: '/app/settings',
  onboarding: '/app/onboarding',
  notFound: '*',
} as const;
