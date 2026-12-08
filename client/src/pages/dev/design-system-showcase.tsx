import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { m as motion } from 'motion/react';
import { toast } from 'sonner';
import {
  Button,
} from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel, AlertDialogAction,
} from '@/components/ui/alert-dialog';
import {
  Checkbox, RadioGroup, RadioGroupItem, Switch, Slider,
} from '@/components/ui/controls';
import { Label } from '@/components/ui/label';
import {
  TextField, TextareaField, CurrencyField, QuantityField, PercentageField, SelectField, SearchField, FormSection, rmStringToSen,
} from '@/components/forms/fields';
import {
  PromotionTypeSelect, CategorySelector, MultiSelect, AddItemButton, RemoveItemButton, DynamicFieldContainer, ReorderableSection,
} from '@/components/forms/promotion-selectors';
import {
  CurrencyDisplay, ProfitValue, MarginIndicator, FinancialBreakdown, CostProfitBar, MetricComparison, PriceDisplay, SavingsDisplay, FinancialWarning,
} from '@/components/financial';
import {
  FeatureCard, ActionCard, ProductCard, PromotionCard, FinancialMetricCard, RecommendationCard, SummaryCard, ReferenceCard, WarningCard,
} from '@/components/cards';
import {
  LoadingSpinner, PageSkeleton, CardSkeleton, EmptyState, ErrorState, OfflineState, SuccessState, InlineAlert,
} from '@/components/feedback';
import * as Ill from '@/components/illustrations';
import * as Patterns from '@/components/illustrations/patterns';
import { BentoGrid, BentoItem } from '@/components/layout/bento-grid';
import { Carousel } from '@/components/layout/carousel';
import { PresentationLayout } from '@/layouts/presentation-layout';
import { PageHeader } from '@/components/navigation/headers';
import { LanguageSwitcher } from '@/components/common/language-switcher';
import { useUiStore } from '@/stores/ui.store';
import i18n from '@/config/i18n';
import { SAMPLE_PROMOTION_TYPES } from '@/components/forms/promotion-selectors';

/**
 * Development-only UI showcase (route /dev/design-system).
 *
 * Excluded from production builds via import.meta.env.DEV gating in the
 * router. Demonstrates every design-system component with genuine working
 * interactions. All financial values are development demonstration data.
 */

const COLOR_TOKENS = [
  { name: 'Primary', value: '#EC6541', css: 'bg-brand-primary' },
  { name: 'Secondary', value: '#F9815E', css: 'bg-brand-secondary' },
  { name: 'Navy', value: '#00283D', css: 'bg-brand-navy' },
  { name: 'Black', value: '#131313', css: 'bg-brand-black' },
  { name: 'Cream', value: '#E4D8CF', css: 'bg-brand-cream' },
  { name: 'Surface Cream', value: '#F7F2ED', css: 'bg-brand-cream-light' },
];

const TYPE_SCALE = [
  { className: 'text-hero', label: 'Hero Display' },
  { className: 'text-display', label: 'Display Heading' },
  { className: 'text-page-heading', label: 'Page Heading' },
  { className: 'text-section-heading', label: 'Section Heading' },
  { className: 'text-card-heading', label: 'Card Heading' },
  { className: 'text-small-heading', label: 'Small Heading' },
  { className: 'text-body-large', label: 'Body Large' },
  { className: 'text-body', label: 'Body' },
  { className: 'text-small-text', label: 'Small Text' },
  { className: 'text-caption', label: 'Caption' },
  { className: 'text-financial', label: 'Financial Display' },
];

const BUTTON_VARIANTS = [
  'primary', 'brand', 'secondary', 'navy', 'outline', 'ghost', 'destructive', 'link',
] as const;

const SAMPLE_OPTIONS = [
  { id: 'nasi-lemak', label: 'Nasi Lemak' },
  { id: 'kuih', label: 'Kuih Lapis' },
  { id: 'teh', label: 'Teh Ais' },
  { id: 'kopi', label: 'Kopi O' },
];

const ILLUSTRATIONS: Array<{ name: string; Component: React.ComponentType<{ className?: string; title?: string }> }> = [
  { name: 'Megaphone', Component: Ill.IllustrationMegaphone },
  { name: 'Price Tag', Component: Ill.IllustrationPriceTag },
  { name: 'Shopping Bag', Component: Ill.IllustrationShoppingBag },
  { name: 'Coins', Component: Ill.IllustrationCoins },
  { name: 'Food Combo', Component: Ill.IllustrationFoodCombo },
  { name: 'Drink Cup', Component: Ill.IllustrationDrinkCup },
  { name: 'Market Stall', Component: Ill.IllustrationMarketStall },
  { name: 'Wallet', Component: Ill.IllustrationWallet },
  { name: 'Sales Chart', Component: Ill.IllustrationSalesChart },
  { name: 'Package', Component: Ill.IllustrationPackage },
  { name: 'Poster', Component: Ill.IllustrationPoster },
  { name: 'Sparkle', Component: Ill.IllustrationSparkle },
  { name: 'Stacked Cards', Component: Ill.IllustrationStackedCards },
  { name: 'Calculator', Component: Ill.IllustrationCalculator },
  { name: 'Gift Box', Component: Ill.IllustrationGiftBox },
];

const PATTERN_SAMPLES: Array<{ name: string; Component: React.ComponentType<{ className?: string }> }> = [
  { name: 'ConcentricCircles', Component: Patterns.PatternConcentricCircles },
  { name: 'Contours', Component: Patterns.PatternContours },
  { name: 'Stars', Component: Patterns.PatternStars },
  { name: 'Waves', Component: Patterns.PatternWaves },
  { name: 'Diagonals', Component: Patterns.PatternDiagonals },
  { name: 'LayeredRects', Component: Patterns.PatternLayeredRects },
  { name: 'Dots', Component: Patterns.PatternDots },
];

export function DesignSystemShowcase(): JSX.Element {
  const { t } = useTranslation('common');
  const locale = useUiStore((state) => state.locale);

  // Local, genuinely working showcase state.
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [switchOn, setSwitchOn] = useState(true);
  const [sliderValue, setSliderValue] = useState([40]);
  const [quantity, setQuantity] = useState(2);
  const [currency, setCurrency] = useState('12.50');
  const [percent, setPercent] = useState(15);
  const [promoType, setPromoType] = useState('');
  const [category, setCategory] = useState('food');
  const [selected, setSelected] = useState<ReadSet>(new Set(['nasi-lemak']));
  const [search, setSearch] = useState('');
  const [textField, setTextField] = useState('');
  const [slideIndex, setSlideIndex] = useState(0);
  const [motionKey, setMotionKey] = useState(0);

  const SAMPLE_SLIDES = [
    { id: '01', variant: 'orange' as const, content: <h2 className="text-display">{t('common.showcaseTitle')}</h2> },
    { id: '02', variant: 'navy' as const, content: <h2 className="text-page-heading">Buat Promo. Kira Untung. Terus Jual.</h2> },
    { id: '03', variant: 'cream' as const, content: <h2 className="text-page-heading">2026</h2> },
    { id: '04', variant: 'black' as const, content: <h2 className="text-page-heading">jual lah!</h2> },
  ];

  return (
    <div className="flex flex-col gap-10 py-8">
      <PageHeader
        eyebrow={t('common.showcaseBadge')}
        title={t('common.showcaseTitle')}
        description={t('common.devDataNotice')}
      />

      {/* 1. Brand identity */}
      <ShowcaseSection title="1 · Brand identity">
        <Card variant="cream-light" className="items-start gap-2">
          <p className="text-display lowercase">jual lah!</p>
          <p className="text-body-large font-semibold text-accent">Buat Promo. Kira Untung. Terus Jual.</p>
        </Card>
      </ShowcaseSection>

      {/* 2. Color palette */}
      <ShowcaseSection title="2 · Color palette">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {COLOR_TOKENS.map((token) => (
            <Card key={token.name} padding="none" className="overflow-hidden">
              <div className={`h-16 ${token.css}`} />
              <div className="p-3">
                <p className="text-small-text font-semibold">{token.name}</p>
                <p className="text-caption text-muted-foreground">{token.value}</p>
              </div>
            </Card>
          ))}
        </div>
      </ShowcaseSection>

      {/* 3. Typography scale */}
      <ShowcaseSection title="3 · Typography scale">
        <Card variant="cream-light" className="gap-4">
          {TYPE_SCALE.map((item) => (
            <div key={item.label} className="flex flex-col gap-0.5">
              <span className="text-caption text-muted-foreground">{item.label}</span>
              <span className={`${item.className} truncate`}>Jual Lah! RM 12.50</span>
            </div>
          ))}
        </Card>
      </ShowcaseSection>

      {/* 4. Spacing system */}
      <ShowcaseSection title="4 · Spacing system">
        <Card variant="cream-light" className="gap-2">
          {[4, 8, 12, 16, 24, 32, 40, 64].map((px) => (
            <div key={px} className="flex items-center gap-3">
              <span className="w-12 text-caption text-muted-foreground tabular-nums">{px}px</span>
              <span className="h-4 rounded-[var(--radius-badge)] bg-accent" style={{ width: px }} />
            </div>
          ))}
        </Card>
      </ShowcaseSection>

      {/* 5. Radius system */}
      <ShowcaseSection title="5 · Radius system">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'badge 8', cls: 'rounded-[var(--radius-badge)]' },
            { label: 'input 16', cls: 'rounded-[var(--radius-input)]' },
            { label: 'card 24', cls: 'rounded-[var(--radius-card)]' },
            { label: 'hero 32', cls: 'rounded-[var(--radius-hero)]' },
          ].map((item) => (
            <div key={item.label} className={`flex h-20 items-center justify-center bg-brand-secondary text-caption font-bold text-brand-black ${item.cls}`}>
              {item.label}
            </div>
          ))}
        </div>
      </ShowcaseSection>

      {/* 6. Button variants */}
      <ShowcaseSection title="6 · Button variants">
        <Card variant="cream-light" className="flex flex-wrap items-center gap-3">
          {BUTTON_VARIANTS.map((variant) => (
            <Button key={variant} variant={variant} onClick={() => toast.info(`${variant}: ${t('common.tryAgain')}`)}>
              {variant}
            </Button>
          ))}
          <Button variant="brand" size="lg">{t('common.confirm')} lg</Button>
          <Button variant="primary" size="xl">XL 60px</Button>
          <Button variant="primary" loading>Loading</Button>
          <Button variant="primary" disabled>Disabled</Button>
          <Button variant="brand" fullWidth>Full width</Button>
        </Card>
      </ShowcaseSection>

      {/* 7. Icon buttons */}
      <ShowcaseSection title="7 · Icon buttons">
        <Card variant="cream-light" className="flex flex-wrap items-center gap-3">
          <Button variant="primary" size="icon" aria-label="Tambah"><Ill.IllustrationSparkle className="size-5" /></Button>
          <Button variant="brand" size="icon" aria-label="Promosi">+</Button>
          <Button variant="outline" size="icon" aria-label="Cari">?</Button>
          <Button variant="ghost" size="icon-sm" aria-label="Tutup">×</Button>
        </Card>
      </ShowcaseSection>

      {/* 8. Card variants */}
      <ShowcaseSection title="8 · Card variants">
        <BentoGrid>
          <BentoItem colSpan={7}><FeatureCard featured heading="FeatureCard (orange)" description="7-column featured surface" icon={Ill.IllustrationMegaphone} iconVariant="black" /></BentoItem>
          <BentoItem colSpan={5}><FeatureCard heading="FeatureCard (compact)" description="Default feature card" icon={Ill.IllustrationSparkle} /></BentoItem>
          <BentoItem colSpan={4}><ActionCard heading="ActionCard" description="Pressable" onClick={() => toast.info('ActionCard clicked')} icon={Ill.IllustrationShoppingBag} /></BentoItem>
          <BentoItem colSpan={4}><Card variant="navy"><h3 className="text-card-heading">Navy card</h3></Card></BentoItem>
          <BentoItem colSpan={4}><Card variant="black"><h3 className="text-card-heading">Black card</h3></Card></BentoItem>
          <BentoItem colSpan={6}><WarningCard title="WarningCard" description="Semantic warning surface" /></BentoItem>
          <BentoItem colSpan={6}>
            <Card variant="outlined"><h3 className="text-card-heading">Outlined card</h3><p className="text-small-text text-muted-foreground">Thin border when necessary</p></Card>
          </BentoItem>
        </BentoGrid>
      </ShowcaseSection>

      {/* 9. Financial metrics (demo data) */}
      <ShowcaseSection title="9 · Financial metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FinancialMetricCard label={t('financial.profit')} amountSen={12500} supporting={<ProfitValue amountSen={12500} />} />
          <FinancialMetricCard label={t('financial.cost')} amountSen={8200} tone="black" />
          <FinancialMetricCard label={t('financial.price')} amountSen={20700} />
          <FinancialMetricCard label="Loss (demo)" amountSen={-4500} tone="black" supporting={<ProfitValue amountSen={-4500} />} />
        </div>
        <Card variant="cream-light" className="gap-4">
          <FinancialBreakdown rows={[
            { label: t('financial.price'), amountSen: 20700 },
            { label: t('financial.cost'), amountSen: -8200 },
            { label: t('financial.profit'), amountSen: 12500, emphasize: true },
          ]} />
          <MarginIndicator percent={8} />
          <CostProfitBar costSen={8200} profitSen={12500} />
          <MetricComparison label="Sebelum / Selepas" baseSen={10000} compareSen={12500} />
          <PriceDisplay originalSen={15000} promoSen={12000} />
          <SavingsDisplay amountSen={3000} />
          <FinancialWarning message={t('common.priceTooLow')} />
          <InlineAlert kind="success" message={t('common.saved')} />
          <InlineAlert kind="error" message={t('common.saveFailed')} />
        </Card>
      </ShowcaseSection>

      {/* 10. Product cards */}
      <ShowcaseSection title="10 · Product cards">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ProductCard name={t('common.sampleProductName')} priceSen={600} costSen={320} marginPercent={47} />
          <ProductCard name="Teh Ais" priceSen={250} costSen={90} marginPercent={64} />
          <ProductCard name="Kuih (demo)" priceSen={150} costSen={140} marginPercent={7} />
        </div>
      </ShowcaseSection>

      {/* 11. Promotion cards */}
      <ShowcaseSection title="11 · Promotion cards">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <PromotionCard typeName="Combo Jimat" title={t('common.samplePromoTitle')} description={t('common.samplePromoDesc')} estimatedProfitSen={2100} />
          <RecommendationCard rank={1} title="Beli 1 Percuma 1" reason="Recommended by demo rules" metric={<SavingsDisplay amountSen={400} />} />
          <SummaryCard label="Ringkasan demo" value={<CurrencyDisplay amountSen={5000} size="md" />} />
          <ReferenceCard title="Consumer psychology (demo)" source="Research" summary="Reference card foundation." />
        </div>
      </ShowcaseSection>

      {/* 12. Inputs */}
      <ShowcaseSection title="12 · Input fields">
        <Card variant="cream-light">
          <FormSection title={t('common.fieldsTitle')}>
            <TextField label="Nama produk" value={textField} onChange={(e) => setTextField(e.target.value)} placeholder="Nasi Lemak" hint="Supporting text" />
            <TextField label="Required field" required />
            <TextField label="With error" error="Field wajib diisi" />
            <SearchField label="Cari" value={search} onValueChange={setSearch} placeholder="Cari produk..." />
            <TextareaField label="Catatan" placeholder="Notes..." />
          </FormSection>
        </Card>
      </ShowcaseSection>

      {/* 13. Currency fields */}
      <ShowcaseSection title="13 · Currency fields">
        <Card variant="cream-light" className="gap-3">
          <CurrencyField label="Harga jualan (RM)" value={currency} onChangeValue={setCurrency} hint="Decimal RM → integer sen" />
          <p className="text-small-text">
            Sen value: <strong className="tabular-nums">{rmStringToSen(currency)}</strong>
          </p>
        </Card>
      </ShowcaseSection>

      {/* 14. Quantity selectors */}
      <ShowcaseSection title="14 · Quantity selectors">
        <Card variant="cream-light" className="gap-3">
          <QuantityField label="Kuantiti" value={quantity} onChangeValue={setQuantity} min={0} max={10} />
          <PercentageField label="Diskaun" value={percent} onChangeValue={setPercent} min={0} max={50} hint="0–50% range" />
        </Card>
      </ShowcaseSection>

      {/* 15. Dropdowns */}
      <ShowcaseSection title="15 · Dropdowns">
        <Card variant="cream-light" className="gap-4">
          <PromotionTypeSelect value={promoType} onValueChange={setPromoType} />
          <p className="text-small-text">
            Selected: <strong>{promoType ? SAMPLE_PROMOTION_TYPES.find((o) => o.id === promoType)?.name : '—'}</strong>
          </p>
          <SelectField label="Kategori" value={category} onValueChange={setCategory} options={[{ value: 'food', label: 'Makanan' }, { value: 'drink', label: 'Minuman' }]} />
          <CategorySelector categories={[{ id: 'food', label: 'Makanan' }, { id: 'drink', label: 'Minuman' }, { id: 'bundle', label: 'Combo' }]} value={category} onValueChange={setCategory} />
          <MultiSelect label="Produk terlibat" options={SAMPLE_OPTIONS} selectedIds={selected} onToggle={(id) =>
              setSelected((prev) => {
                const next = new Set(prev);
                if (next.has(id)) {
                  next.delete(id);
                } else {
                  next.add(id);
                }
                return next;
              })
            } />
          <DynamicFieldContainer>
            <span className="flex-1 text-small-text">Dynamic item</span>
            <RemoveItemButton label="Buang" onClick={() => toast.info(t('common.deleted'))} />
          </DynamicFieldContainer>
          <AddItemButton label="Tambah item" onClick={() => toast.info('Item ditambah (demo)')} />
          <ReorderableSection><span className="text-small-text">Reorderable section foundation</span></ReorderableSection>
        </Card>
      </ShowcaseSection>

      {/* 16. Checkboxes and radio groups */}
      <ShowcaseSection title="16 · Checkboxes & radio groups">
        <Card variant="cream-light" className="gap-4">
          <div className="flex items-center gap-3">
            <Checkbox id="sc-check" defaultChecked />
            <Label htmlFor="sc-check">Checkbox</Label>
          </div>
          <RadioGroup defaultValue="a">
            <div className="flex items-center gap-3"><RadioGroupItem value="a" id="sc-ra" /><Label htmlFor="sc-ra">Pilihan A</Label></div>
            <div className="flex items-center gap-3"><RadioGroupItem value="b" id="sc-rb" /><Label htmlFor="sc-rb">Pilihan B</Label></div>
          </RadioGroup>
        </Card>
      </ShowcaseSection>

      {/* 17. Switches and sliders */}
      <ShowcaseSection title="17 · Switches & sliders">
        <Card variant="cream-light" className="gap-4">
          <div className="flex items-center gap-3">
            <Switch id="sc-switch" checked={switchOn} onCheckedChange={setSwitchOn} />
            <Label htmlFor="sc-switch">Switch {switchOn ? 'ON' : 'OFF'}</Label>
          </div>
          <div className="flex flex-col gap-2">
            <Label>Slider: {sliderValue[0]}%</Label>
            <Slider value={sliderValue} onValueChange={setSliderValue} min={0} max={100} className="max-w-sm" />
          </div>
        </Card>
      </ShowcaseSection>

      {/* 18. Dialogs and bottom sheets */}
      <ShowcaseSection title="18 · Dialogs & bottom sheets">
        <Card variant="cream-light" className="flex flex-wrap gap-3">
          <Button variant="primary" onClick={() => setDialogOpen(true)}>{t('common.openDialog')}</Button>
          <Button variant="navy" onClick={() => setSheetOpen(true)}>{t('common.openSheet')}</Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">{t('common.confirmDelete')}</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>{t('common.confirmDelete')}</AlertDialogTitle>
              <AlertDialogDescription>{t('common.deleteConfirmation')}</AlertDialogDescription>
              <div className="flex gap-2 sm:justify-end">
                <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => toast.error(t('common.deleted'))}>{t('common.confirm')}</AlertDialogAction>
              </div>
            </AlertDialogContent>
          </AlertDialog>
        </Card>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('common.dialogTitle')}</DialogTitle>
              <DialogDescription>{t('common.dialogBody')}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">{t('common.close')}</Button></DialogClose>
              <DialogClose asChild><Button variant="primary">{t('common.confirm')}</Button></DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t('common.openSheet')}</DialogTitle>
              <DialogDescription>{t('common.dialogBody')}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3 py-2">
              {SAMPLE_OPTIONS.map((option) => (
                <div key={option.id} className="rounded-[var(--radius-card-sm)] bg-brand-cream-light p-3 text-small-text">{option.label}</div>
              ))}
            </div>
            <DialogFooter><DialogClose asChild><Button variant="primary" fullWidth>{t('common.close')}</Button></DialogClose></DialogFooter>
          </DialogContent>
        </Dialog>
      </ShowcaseSection>

      {/* 19. Toasts */}
      <ShowcaseSection title="19 · Toast notifications">
        <Card variant="cream-light" className="flex flex-wrap gap-3">
          <Button variant="primary" onClick={() => toast.success(t('common.saved'))}>Success</Button>
          <Button variant="destructive" onClick={() => toast.error(t('common.saveFailed'))}>Error</Button>
          <Button variant="navy" onClick={() => toast.warning(t('common.priceTooLow'))}>Warning</Button>
          <Button variant="brand" onClick={() => toast.loading(t('common.generating'))}>Loading</Button>
        </Card>
      </ShowcaseSection>

      {/* 20. Skeletons */}
      <ShowcaseSection title="20 · Loading skeletons">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
        <PageSkeleton />
      </ShowcaseSection>

      {/* 21. Empty states */}
      <ShowcaseSection title="21 · Empty states">
        <EmptyState title="Tiada produk" description="Tambah produk pertama anda untuk mula." iconVariant="cream" />
      </ShowcaseSection>

      {/* 22. Error states */}
      <ShowcaseSection title="22 · Error states">
        <ErrorState title="Gagal dimuatkan" description="Sila cuba lagi." onRetry={() => toast.info(t('common.tryAgain'))} />
        <OfflineState title="Tiada sambungan" description="Semak internet anda." />
        <SuccessState title="Berjaya!" description="Produk telah disimpan." />
        <LoadingSpinner />
      </ShowcaseSection>

      {/* 23. Illustrations */}
      <ShowcaseSection title="23 · Illustrations">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {ILLUSTRATIONS.map(({ name, Component }) => (
            <Card key={name} variant="cream-light" padding="sm" className="items-center gap-2">
              <Component className="h-20 w-20" />
              <span className="text-caption text-muted-foreground">{name}</span>
            </Card>
          ))}
        </div>
      </ShowcaseSection>

      {/* 24. Decorative patterns */}
      <ShowcaseSection title="24 · Decorative patterns">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {PATTERN_SAMPLES.map(({ name, Component }) => (
            <Card key={name} variant="orange" padding="none" className="relative h-28 overflow-hidden">
              <Component className="absolute inset-0" />
              <span className="absolute bottom-2 left-3 z-10 text-caption font-bold text-brand-black">{name}</span>
            </Card>
          ))}
        </div>
      </ShowcaseSection>

      {/* 25. Bento grids */}
      <ShowcaseSection title="25 · Bento grids">
        <BentoGrid>
          <BentoItem colSpan={7} tabletSpan={2}><FeatureCard featured heading="7 cols" description="Large feature card" /></BentoItem>
          <BentoItem colSpan={5}><FeatureCard heading="5 cols" description="Supporting" /></BentoItem>
          <BentoItem colSpan={3}><SummaryCard label="3 cols metric" value="RM 45" /></BentoItem>
          <BentoItem colSpan={3}><SummaryCard label="3 cols metric" value="32" /></BentoItem>
          <BentoItem colSpan={3}><SummaryCard label="3 cols metric" value="12%" /></BentoItem>
          <BentoItem colSpan={3}><SummaryCard label="3 cols metric" value="8 hari" /></BentoItem>
          <BentoItem colSpan={4} mobileSpan={2}><ActionCard heading="Quick action" description="2-col mobile" /></BentoItem>
          <BentoItem colSpan={4} mobileSpan={2}><ActionCard heading="Quick action" description="2-col mobile" /></BentoItem>
        </BentoGrid>
      </ShowcaseSection>

      {/* 26. Carousels */}
      <ShowcaseSection title="26 · Horizontal carousels">
        <Carousel label={t('common.carouselLabel')}>
          {[1, 2, 3, 4, 5].map((n) => (
            <PromotionCard key={n} typeName="Demo" title={`${t('common.samplePromoTitle')} #${n}`} description={t('common.samplePromoDesc')} />
          ))}
        </Carousel>
      </ShowcaseSection>

      {/* 27. Navigation previews */}
      <ShowcaseSection title="27 · Navigation previews">
        <Card variant="cream-light" className="gap-4">
          <p className="text-small-text text-muted-foreground">
            Resize the window: the member layout shows the desktop sidebar on md+ and the floating mobile bottom navigation on small screens. This page (dev route) is outside the member layout on purpose.
          </p>
          <div className="flex max-w-full flex-col gap-2 rounded-[var(--radius-nav)] bg-brand-black p-4">
            <span className="text-caption text-brand-cream/60">Bottom-nav preview</span>
            <div className="flex max-w-full flex-wrap gap-3">
              {['Utama', 'Produk', '+', 'Untung', 'Simpan'].map((label) => (
                <span key={label} className="flex size-12 shrink-0 items-center justify-center rounded-[var(--radius-card-sm)] text-caption text-brand-cream">{label}</span>
              ))}
            </div>
          </div>
        </Card>
      </ShowcaseSection>

      {/* 28. Motion examples */}
      <ShowcaseSection title="28 · Motion examples">
        <Card variant="cream-light" className="flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={() => setMotionKey((k) => k + 1)}>Replay</Button>
          <motion.div key={`fade-${motionKey}`} variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }} initial="hidden" animate="visible">
            <span className="rounded-[var(--radius-badge)] bg-brand-cream px-3 py-1.5 text-small-text">FadeIn</span>
          </motion.div>
          <motion.div key={`up-${motionKey}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            <span className="rounded-[var(--radius-badge)] bg-brand-cream px-3 py-1.5 text-small-text">SlideUp</span>
          </motion.div>
          <motion.div key={`scale-${motionKey}`} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.2 }}>
            <span className="rounded-[var(--radius-badge)] bg-brand-cream px-3 py-1.5 text-small-text">ScaleIn</span>
          </motion.div>
          <motion.div key={`stagger-${motionKey}`} initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: 0.06 } } }} className="flex gap-2">
            {['A', 'B', 'C'].map((letter) => (
              <motion.span key={letter} variants={{ hidden: { opacity: 0, y: 8 }, visible: { opacity: 1, y: 0 } }} className="rounded-[var(--radius-badge)] bg-brand-cream px-3 py-1.5 text-small-text">
                {letter}
              </motion.span>
            ))}
          </motion.div>
        </Card>
      </ShowcaseSection>

      {/* 29. Presentation preview */}
      <ShowcaseSection title="29 · Presentation layout preview">
        <PresentationLayout slides={SAMPLE_SLIDES} index={slideIndex} onNavigate={setSlideIndex} />
      </ShowcaseSection>

      {/* 30. Language switching */}
      <ShowcaseSection title="30 · Language switching">
        <Card variant="cream-light" className="gap-3">
          <LanguageSwitcher />
          <p className="text-small-text">
            Current locale: <strong>{locale}</strong> ({i18n.t('common.samplePromoTitle')} / {i18n.t('common.saved')})
          </p>
        </Card>
      </ShowcaseSection>
    </div>
  );
}

type ReadSet = Set<string>;

function ShowcaseSection({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-section-heading">{title}</h2>
      {children}
    </section>
  );
}
