# Jual Lah! — Design System

This document is the single reference for all UI implementation. Future steps
must reuse these tokens and components rather than inventing new styles.

## Brand identity

- Wordmark: `jual lah!` (lowercase, extrabold, tight tracking)
- Tagline: **Buat Promo. Kira Untung. Terus Jual.**
- Feel: friendly, affordable, practical — never enterprise software.

## Brand palette (exact, no other brand colors)

| Token | Hex | Tailwind class | Use |
|---|---|---|---|
| `brand-primary` | `#EC6541` | `bg-brand-primary` / `text-accent` | Feature cards, active items |
| `brand-secondary` | `#F9815E` | `bg-brand-secondary` / `bg-secondary` | Secondary cards, illustrations |
| `brand-navy` | `#00283D` | `bg-brand-navy` | Financial/analytical surfaces |
| `brand-black` | `#131313` | `bg-brand-black` / `bg-primary` | Navigation, primary buttons, headings |
| `brand-cream` | `#E4D8CF` | `bg-brand-cream` / `bg-muted` | Main application background |
| `brand-cream-light` | `#F7F2ED` | `bg-brand-cream-light` / `bg-card` | Forms, product/content surfaces |

### Semantic tokens (aliases, defined in `styles/globals.css`)

`background`, `foreground`, `card`, `card-foreground`, `primary`,
`primary-foreground`, `secondary`, `secondary-foreground`, `muted`,
`muted-foreground`, `accent`, `border`, `input`, `ring`, `destructive`,
`destructive-foreground`, plus functional `feedback-success/error/warning`
(+ `-surface` variants).

### Contrast rules

- Orange surfaces → **black text** (never white; contrast is insufficient).
- Navy/black surfaces → **cream text**.
- Essential readable text is black or navy, never orange small copy on cream.
- Do not communicate status by color alone (icon + text + style).

## Typography

Plus Jakarta Sans (self-hosted variable WOFF2 via Fontsource, no external
requests). Chinese fallbacks: PingFang SC, Hiragino Sans GB, Microsoft YaHei,
Noto Sans SC.

| Role | Class | Desktop | Mobile | Weight |
|---|---|---|---|---|
| Hero Display | `text-hero` | 80px | 44px | 800 |
| Display | `text-display` | 64px | 36px | 800 |
| Page Heading | `text-page-heading` | 40px | 30px | 800 |
| Section Heading | `text-section-heading` | 28px | 22px | 700 |
| Card Heading | `text-card-heading` | 22px | 20px | 700 |
| Small Heading | `text-small-heading` | 18px | 17px | 600 |
| Body Large | `text-body-large` | 18px | 16px | 500 |
| Body | `text-body` | 16px | 16px | 400 |
| Small Text | `text-small-text` | 14px | 13–14px | 400 |
| Caption | `text-caption` | 12px | 12px | 500 |
| Financial | `text-financial` | 48px | 36px | 800 |

Large headings use tightened letter spacing (built into the tokens). All
scale entries use `clamp()` where fluid. Use `tabular-nums` (or
`data-financial`) for all currency and metrics.

## Spacing (4px base)

4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64 / 80 / 96. Named tokens:
`--spacing-card` (24), `--spacing-card-lg` (32), `--spacing-section` (40),
`--spacing-section-lg` (64), `--spacing-page-mobile` (20). Responsive page
padding: 16 (small mobile) → 20 (mobile) → 24 (tablet) → 32 (desktop) → 40
(large desktop).

## Radius tokens

| Token | px | Use |
|---|---|---|
| `--radius-badge` | 8 | Badges, small chips |
| `--radius-icon-container` | 12 | Icon containers |
| `--radius-input` | 16 | Inputs, selects |
| `--radius-card-sm` | 20 | Small cards, popovers |
| `--radius-card` | 24 | Standard cards |
| `--radius-card-lg` | 28 | Feature cards, nav container, sheets |
| `--radius-hero` | 32 | Hero cards |
| `--radius-modal` | 28 | Modals |
| `--radius-pill` | 9999 | Buttons |

## Elevation

Level 0 flat surfaces (default) → `--shadow-level-1` subtle card elevation →
`--shadow-level-2` floating nav/dropdowns/dialogs. No glassmorphism, neon, or
unrelated gradients.

## Components

### Buttons (`components/ui/button.tsx`)

Variants: `primary` (black/cream, pill), `brand` (orange/black), `secondary`
(coral/black), `navy`, `outline`, `ghost`, `destructive`, `link`, `icon`.
Sizes: sm 36px, md 44px, lg 52px, xl 60px, icon. Supports `loading` (spinner +
`aria-busy`), `disabled`, `asChild`, `fullWidth`. Always real `<button>` or
router `<Link>`.

### Cards (`components/ui/card.tsx`, `components/cards/index.tsx`)

Foundation variants: `default`, `cream`, `cream-light`, `orange`, `coral`,
`navy`, `black`, `outlined` + `interactive` (keyboard operable, Enter/Space).
Composites: FeatureCard, ActionCard, ProductCard, PromotionCard,
FinancialMetricCard, RecommendationCard, SummaryCard, ReferenceCard,
WarningCard, EmptyState/CardSkeleton (in feedback).

### Financial (`components/financial/index.tsx`)

CurrencyDisplay, ProfitValue, MarginIndicator, FinancialBreakdown,
CostProfitBar, MetricComparison, PriceDisplay, SavingsDisplay,
FinancialWarning. All accept integer sen; presentation-only — the profit
engine (Step 09) is authoritative. Warnings pair icon + text + style.

### Forms (`components/forms/fields.tsx`, `promotion-selectors.tsx`)

Wrappers: TextField, CurrencyField (`rmStringToSen` exact sen conversion),
QuantityField (steppers + limits), PercentageField (range), SelectField,
SearchField, TextareaField, FormSection. Promotion foundation:
PromotionTypeSelect (icon + name + category), SearchableOptionList,
CategorySelector, MultiSelect, DynamicFieldContainer, Add/RemoveItemButton,
ReorderableSection. Sample promotion options exist **only** in the showcase.

### Dialogs (`dialog.tsx`, `alert-dialog.tsx`)

Bottom sheet on mobile (28px top corners, `pb-safe`, max 85dvh), centered
28px modal on `sm:`. AlertDialog for destructive confirmations.

### Feedback (`components/feedback/index.tsx`)

LoadingSpinner, Skeleton, CardSkeleton, PageSkeleton, EmptyState, ErrorState,
OfflineState, SuccessState, InlineAlert. Toasts via Sonner (navy/cream
surfaces, no fake success on failure).

### Icons & illustrations

Lucide React only (16 inline / 20 actions / 24 nav / 28–32 feature / 40–48
empty states) in `IconContainer` (cream/orange/coral/navy/black/transparent).
`components/illustrations/` holds 15 original flat SVG illustrations +
7 decorative patterns; decorative art is `aria-hidden`, clipped, and
`pointer-events-none`.

## Navigation

Single config source: `constants/navigation.ts`. Mobile bottom nav
(`MobileBottomNavigation`): floating black capsule, 5 items, central orange
Plus, safe-area aware, active state from React Router. Desktop sidebar
(`MemberSidebar`): fixed 248px, black, cream labels, orange active item,
collapsible with tooltips; Workspace + Account groups. Headers: PublicHeader
(mobile drawer), MemberHeader (compact), PageHeader, SectionHeader,
LanguageSwitcher (live i18next), BackButton pattern.

## Layouts

- **PublicLayout**: sticky header, max-w 1280 container, footer.
- **MemberLayout**: sidebar `sticky h-dvh` (own scroll); main scrolls
  independently; mobile bottom nav + `pb-32` content clearance.
- **PresentationLayout**: 16:9 stage, orange/cream/navy/black slide
  variants, prev/next, progress bar, fullscreen. Final deck = Step 14.
- **BentoGrid/BentoItem**: 12-col desktop, 2-col tablet, 1-col mobile;
  natural heights.
- **Carousel**: native scroll + snap, keyboard focusable, optional controls.

## Motion (`config/motion.ts`)

fadeIn, slideUp, scaleIn, cardHover, buttonPress, staggerChildren,
drawerOpen, dialogOpen, pageTransition. Button feedback ≤150ms, cards
200–300ms, pages 250–350ms, stagger 60ms. `prefers-reduced-motion` honored
globally in CSS.

## Responsive breakpoints

320–374 (xs-) / 375–479 / 480–639 (xs) / 640–1023 (sm–lg) / 1024–1439 (lg–xl)
/ 1440+ (3xl). No horizontal page overflow except intentional carousels.

## Accessibility (WCAG 2.2 AA principles)

Semantic HTML, correct heading order, 44px touch targets, visible
`:focus-visible` ring, labelled fields, aria for meters/alerts/status,
dialogs trap focus with Escape, reduced-motion support, screen-reader text
for icon-only controls.

## Showcase

`/dev/design-system` — development-only (`import.meta.env.DEV` gating in the
router; route and chunk are excluded from production builds). All financial
values there are demo data and labelled as such.

## Acceptable vs unacceptable patterns

**Acceptable:** flat brand surfaces, black-on-orange text, cream-on-navy,
pill buttons, bento composition, subtle shadows, tabular-nums finance.
**Unacceptable:** default shadcn black/white dashboard look, white text on
orange, purple AI gradients, glassmorphism, heavy shadows, raw hex in
components (use tokens), emojis as icons, fake success/loading states,
inert language switchers, clickable `<div>`s.
