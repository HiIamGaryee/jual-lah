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
  builder: '/app/builder',
  recommendations: '/app/recommendations',
  references: '/app/references',
  profit: '/app/profit',
  compare: '/app/compare',
  poster: '/app/poster',
  saved: '/app/saved',
  settings: '/app/settings',
  notFound: '*',
} as const;
