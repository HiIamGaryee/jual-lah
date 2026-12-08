import {
  House,
  Package,
  Plus,
  ChartNoAxesCombined,
  Bookmark,
  Lightbulb,
  Sparkles,
  BookOpen,
  Scale,
  Image,
  Settings,
  ArrowLeft,
  type LucideIcon,
} from 'lucide-react';

export type MemberRouteId =
  | 'home'
  | 'products'
  | 'promotions'
  | 'builder'
  | 'recommendations'
  | 'references'
  | 'profit'
  | 'compare'
  | 'poster'
  | 'saved'
  | 'settings';

export interface MemberNavItem {
  id: MemberRouteId;
  /** i18n key under `member.nav`. */
  labelKey: string;
  icon: LucideIcon;
  route: string;
  /** Present in the 5-item mobile bottom bar. */
  primary: boolean;
}

/**
 * Single source of truth for member navigation.
 * Mobile bottom bar, desktop sidebar and the member header all derive from
 * this array — no duplicated route configuration.
 */
export const MEMBER_NAV: MemberNavItem[] = [
  { id: 'home', labelKey: 'home', icon: House, route: '/app', primary: true },
  { id: 'products', labelKey: 'products', icon: Package, route: '/app/products', primary: true },
  { id: 'builder', labelKey: 'builder', icon: Plus, route: '/app/builder', primary: true },
  { id: 'profit', labelKey: 'profit', icon: ChartNoAxesCombined, route: '/app/profit', primary: true },
  { id: 'saved', labelKey: 'saved', icon: Bookmark, route: '/app/saved', primary: true },
  { id: 'promotions', labelKey: 'promotions', icon: Lightbulb, route: '/app/promotions', primary: false },
  { id: 'recommendations', labelKey: 'recommendations', icon: Sparkles, route: '/app/recommendations', primary: false },
  { id: 'references', labelKey: 'references', icon: BookOpen, route: '/app/references', primary: false },
  { id: 'compare', labelKey: 'compare', icon: Scale, route: '/app/compare', primary: false },
  { id: 'poster', labelKey: 'poster', icon: Image, route: '/app/poster', primary: false },
];

export const MOBILE_BOTTOM_NAV = MEMBER_NAV.filter((item) => item.primary);

export const SIDEBAR_WORKSPACE_NAV = MEMBER_NAV;

export const SIDEBAR_ACCOUNT_NAV: MemberNavItem[] = [
  { id: 'settings', labelKey: 'settings', icon: Settings, route: '/app/settings', primary: false },
];

export const RETURN_TO_SITE_NAV = {
  id: 'return' as const,
  labelKey: 'return',
  icon: ArrowLeft,
  route: '/',
};

export const APP_NAME = 'Jual Lah!';
