import type { LucideIcon } from 'lucide-react';
import {
  Megaphone,
  Calculator,
  TrendingUp,
  Lightbulb,
  BookOpen,
  Image,
  Layers,
  Gift,
  ShoppingCart,
  BadgePercent,
  Percent,
  Clock,
  Users,
  BarChart3,
  Sparkles,
} from 'lucide-react';

/** Landing page data — copy lives in locale files; this holds structure only. */

export interface AnchorNavItem {
  labelKey: string;
  anchor: string;
}

export const LANDING_NAV: AnchorNavItem[] = [
  { labelKey: 'features', anchor: '/#features' },
  { labelKey: 'howItWorks', anchor: '/#how-it-works' },
  { labelKey: 'promotionIdeas', anchor: '/#promotion-ideas' },
  { labelKey: 'aboutUs', anchor: '/about' },
];

export const MARQUEE_ITEMS = [
  'BUAT PROMO',
  'KIRA UNTUNG',
  'TERUS JUAL',
  'MADE IN MALAYSIA',
  'PROMO BIJAK',
  'UNTUNG TERJAGA',
] as const;

export interface ProblemItem {
  number: string;
  titleKey: string;
  descKey: string;
  illustration: 'tags' | 'calculator' | 'growth';
}

export const PROBLEMS: ProblemItem[] = [
  { number: '01', titleKey: 'one', descKey: 'oneDesc', illustration: 'tags' },
  { number: '02', titleKey: 'two', descKey: 'twoDesc', illustration: 'calculator' },
  { number: '03', titleKey: 'three', descKey: 'threeDesc', illustration: 'growth' },
];

export interface FeatureItem {
  id: string;
  titleKey: string;
  descKey: string;
  visual: 'builder' | 'profit' | 'ai' | 'ideas' | 'references' | 'poster';
}

export const FEATURES: FeatureItem[] = [
  { id: 'builder', titleKey: 'builder', descKey: 'builderDesc', visual: 'builder' },
  { id: 'profit', titleKey: 'profit', descKey: 'profitDesc', visual: 'profit' },
  { id: 'ai', titleKey: 'ai', descKey: 'aiDesc', visual: 'ai' },
  { id: 'ideas', titleKey: 'ideas', descKey: 'ideasDesc', visual: 'ideas' },
  { id: 'references', titleKey: 'references', descKey: 'referencesDesc', visual: 'references' },
  { id: 'poster', titleKey: 'poster', descKey: 'posterDesc', visual: 'poster' },
];

export interface HowItWorksStep {
  number: string;
  titleKey: string;
  descKey: string;
  visual: 'product' | 'dropdown' | 'summary';
}

export const HOW_IT_WORKS: HowItWorksStep[] = [
  { number: '01', titleKey: 'stepOne', descKey: 'stepOneDesc', visual: 'product' },
  { number: '02', titleKey: 'stepTwo', descKey: 'stepTwoDesc', visual: 'dropdown' },
  { number: '03', titleKey: 'stepThree', descKey: 'stepThreeDesc', visual: 'summary' },
];

export interface PromotionIdea {
  id: string;
  number: string;
  nameKey: string;
  descKey: string;
  exampleKey: string;
  goalKey: string;
  icon: LucideIcon;
  surface: 'orange' | 'coral' | 'navy' | 'cream' | 'black';
}

export const PROMOTION_IDEAS: PromotionIdea[] = [
  { id: 'combo', number: '01', nameKey: 'combo', descKey: 'comboDesc', exampleKey: 'comboExample', goalKey: 'comboGoal', icon: Layers, surface: 'orange' },
  { id: 'bogo', number: '02', nameKey: 'bogo', descKey: 'bogoDesc', exampleKey: 'bogoExample', goalKey: 'bogoGoal', icon: Gift, surface: 'coral' },
  { id: 'addon', number: '03', nameKey: 'addon', descKey: 'addonDesc', exampleKey: 'addonExample', goalKey: 'addonGoal', icon: ShoppingCart, surface: 'navy' },
  { id: 'bulk', number: '04', nameKey: 'bulk', descKey: 'bulkDesc', exampleKey: 'bulkExample', goalKey: 'bulkGoal', icon: BadgePercent, surface: 'cream' },
  { id: 'gift', number: '05', nameKey: 'gift', descKey: 'giftDesc', exampleKey: 'giftExample', goalKey: 'giftGoal', icon: Percent, surface: 'black' },
  { id: 'limited', number: '06', nameKey: 'limited', descKey: 'limitedDesc', exampleKey: 'limitedExample', goalKey: 'limitedGoal', icon: Clock, surface: 'orange' },
  { id: 'duo', number: '07', nameKey: 'duo', descKey: 'duoDesc', exampleKey: 'duoExample', goalKey: 'duoGoal', icon: Users, surface: 'coral' },
  { id: 'tiered', number: '08', nameKey: 'tiered', descKey: 'tieredDesc', exampleKey: 'tieredExample', goalKey: 'tieredGoal', icon: BarChart3, surface: 'navy' },
];

export interface MerchantCategory {
  id: string;
  nameKey: string;
  illustration: 'stall' | 'food' | 'bakery' | 'kuih' | 'drink' | 'retail' | 'accessories' | 'online';
}

export const MERCHANT_CATEGORIES: MerchantCategory[] = [
  { id: 'pasar-malam', nameKey: 'pasarMalam', illustration: 'stall' },
  { id: 'gerai', nameKey: 'gerai', illustration: 'food' },
  { id: 'bakery', nameKey: 'bakery', illustration: 'bakery' },
  { id: 'kuih', nameKey: 'kuih', illustration: 'kuih' },
  { id: 'minuman', nameKey: 'minuman', illustration: 'drink' },
  { id: 'runcit', nameKey: 'runcit', illustration: 'retail' },
  { id: 'aksesori', nameKey: 'aksesori', illustration: 'accessories' },
  { id: 'online', nameKey: 'online', illustration: 'online' },
];

/** Hero sample data — clearly labelled as example figures, not real earnings. */
export const HERO_SAMPLE = {
  productNameKey: 'comboName',
  profitSen: 320,
  savingsSen: 100,
} as const;

export const AI_PIPELINE_STEPS = [
  'products',
  'rules',
  'ilmu',
  'suggestions',
  'profitCheck',
] as const;

export const FAQ_KEYS = [
  'whatIs',
  'whoFor',
  'needMarketing',
  'howProfit',
  'guaranteedSales',
  'mobile',
  'needAccount',
  'aiQuestion',
] as const;

export const LANDING_ICONS = { Megaphone, Calculator, TrendingUp, Lightbulb, BookOpen, Image, Sparkles };
