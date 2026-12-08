import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { m as motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Info, ShieldAlert } from 'lucide-react';
import { usePromotionLibrary } from '../hooks/usePromotionLibrary';
import { relatedPromotions } from '../utils/promotion-filters';
import { PromotionIdeaCard } from './PromotionIdeaCard';
import { promotionIllustration, promotionSurface } from '../constants';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useUiStore } from '@/stores/ui.store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingSpinner, ErrorState, CardSkeleton } from '@/components/feedback';
import { formatMoney } from '@/utils/money';
import { Carousel } from '@/components/layout/carousel';
import { SectionHeader } from '@/components/navigation/headers';
import { cn } from '@/lib/utils';
import type { PromotionDefinition, LocalizedText } from '@jual-lah/shared';
import type { LegacyAlias, PromotionMapping, PsychologyEntry } from '@jual-lah/shared/knowledge';
import { knowledgeService } from '@/features/knowledge/services/knowledge.service';


/**
 * Promotion details — full guide with examples, cautions, optional
 * psychology section, related ideas, and the template-selection CTA.
 */
export default function PromotionDetailPage(): JSX.Element {
  const { t } = useTranslation('common');
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const locale = useUiStore((state) => state.locale);
  const { data, status, retry } = usePromotionLibrary();
  const [psychologyOpen, setPsychologyOpen] = useState(false);
  const [knowledge, setKnowledge] = useState<{ mappings: PromotionMapping[]; principles: PsychologyEntry[]; aliases: LegacyAlias[] } | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([knowledgeService.getPromotionPsychologyMappings(), knowledgeService.getPsychologyPrinciples(), knowledgeService.getPsychologyAliases()])
      .then(([mappings, principles, aliases]) => { if (active) setKnowledge({ mappings, principles, aliases }); })
      .catch(() => { if (active) setKnowledge(null); });
    return () => { active = false; };
  }, []);

  const promotion = useMemo(
    () => (status === 'ready' ? data?.promotions.find((p) => p.slug === slug) ?? null : null),
    [data, status, slug],
  );

  if (status === 'loading') {
    return (
      <div className="flex flex-col gap-5 py-8">
        <LoadingSpinner label={t('promotions.detail.loading')} />
        <CardSkeleton />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <ErrorState
        title={t('promotions.errors.loadFailed')}
        description={t('common.retryHint')}
        onRetry={retry}
      />
    );
  }

  if (!promotion) {
    // Invalid slug — honest not-found state, no redirect elsewhere.
    return (
      <div className="flex flex-col gap-4">
        <Button variant="outline" size="sm" onClick={() => navigate('/app/promotions')} className="w-fit">
          <ArrowLeft aria-hidden />
          {t('promotions.detail.backToLibrary')}
        </Button>
        <Card variant="cream-light" padding="lg" className="items-center py-10 text-center">
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand-cream">
            <Info className="size-7 text-brand-navy" aria-hidden />
          </span>
          <h1 className="text-card-heading">{t('promotions.detail.notFoundTitle')}</h1>
          <p className="mt-1 text-small-text text-muted-foreground">{t('promotions.detail.notFoundDesc')}</p>
          <Button asChild variant="primary" size="lg" className="mt-4">
            <Link to="/app/promotions">{t('promotions.detail.backToLibrary')}</Link>
          </Button>
        </Card>
      </div>
    );
  }

  return <PromotionDetail promotion={promotion} locale={locale} onTogglePsychology={() => setPsychologyOpen((o) => !o)} psychologyOpen={psychologyOpen} allPromotions={data?.promotions ?? []} knowledge={knowledge} />;
}

function PromotionDetail({
  promotion, locale, allPromotions, psychologyOpen, onTogglePsychology, knowledge,
}: {
  promotion: PromotionDefinition;
  locale: 'ms' | 'en' | 'zh';
  allPromotions: PromotionDefinition[];
  psychologyOpen: boolean;
  onTogglePsychology: () => void;
  knowledge: { mappings: PromotionMapping[]; principles: PsychologyEntry[]; aliases: LegacyAlias[] } | null;
}): JSX.Element {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const user = useWorkspaceStore((state) => state.workspace);
  const Illustration = promotionIllustration(promotion.id);
  const related = useMemo(() => relatedPromotions(promotion, allPromotions), [promotion, allPromotions]);
  const guideLists = promotion.merchantGuide;
  const surface = promotionSurface(0);

  const useTemplate = () => {
    // Template selection contract — Step 08 reads ?type=Pxx.
    navigate(`/app/builder?type=${encodeURIComponent(promotion.id)}`);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Back navigation */}
      <Button variant="ghost" size="sm" onClick={() => navigate('/app/promotions')} className="w-fit">
        <ArrowLeft aria-hidden />
        {t('promotions.detail.backToLibrary')}
      </Button>

      {/* Hero card */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          'relative overflow-hidden rounded-[var(--radius-hero)] p-6 sm:p-8',
          surface === 'cream-light' ? 'bg-brand-primary text-brand-black' : 'bg-brand-primary text-brand-black',
        )}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex max-w-xl flex-col gap-2">
            <span className="text-caption font-bold uppercase tracking-widest opacity-70">
              {promotion.id} · {promotion.categoryIds.map((c) => t(`promotionCategories.${c}`)).join(' · ')}
            </span>
            <h1 className="text-page-heading">{promotion.name[locale]}</h1>
            <p className="text-body-large font-medium">{promotion.description[locale]}</p>
            <p className="text-small-text font-semibold">
              {t('promotions.card.exampleLabel')}: {promotion.example[locale]}
            </p>
          </div>
          <Illustration className="h-28 w-28 shrink-0" aria-hidden />
        </div>
      </motion.section>

      {/* Guide: what / when / how */}
      <Card variant="cream-light" padding="lg">
        <CardHeader>
          <CardTitle>{t('promotions.detail.guideTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="gap-4">
          <div className="flex flex-col gap-1.5">
            <h3 className="text-small-heading">{t('promotions.detail.whatIsIt')}</h3>
            <p className="text-small-text text-muted-foreground">{guideLists.whatIsIt[locale]}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <h3 className="text-small-heading">{t('promotions.detail.whenToUse')}</h3>
            <ul className="flex flex-col gap-1 pl-4">
              {guideLists.whenToUse[locale].map((item) => (
                <li key={item} className="list-disc text-small-text text-muted-foreground">{item}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-1.5">
            <h3 className="text-small-heading">{t('promotions.detail.howToDo')}</h3>
            <ol className="flex flex-col gap-1 pl-4">
              {guideLists.howToDo[locale].map((item, i) => (
                <li key={item} className="list-decimal text-small-text text-muted-foreground">
                  {item}
                  <span className="sr-only"> ({i + 1})</span>
                </li>
              ))}
            </ol>
          </div>
        </CardContent>
      </Card>

      {/* Example offers (clearly labelled illustrative) */}
      <section className="flex flex-col gap-3">
        <SectionHeader title={t('promotions.detail.examplesTitle')} as="h2" eyebrow={t('promotions.card.exampleLabel')} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {promotion.examples.map((example) => (
            <Card key={example.description.en} variant="cream-light" padding="md" className="gap-2">
              <p className="text-small-heading">{example.description[locale]}</p>
              <ul className="flex flex-col gap-1 text-caption text-muted-foreground">
                {example.products.map((product) => (
                  <li key={product.name.en} className="flex justify-between gap-2">
                    <span>{product.name[locale]} ×{product.quantity}</span>
                    <span className="tabular-nums" data-financial>
                      {formatMoney(product.sellingPriceSen)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="flex items-center justify-between rounded-[var(--radius-badge)] bg-brand-navy px-3 py-1.5 text-small-text font-bold text-brand-cream">
                <span>{t('promotions.detail.promoPrice')}</span>
                <span className="tabular-nums" data-financial>{formatMoney(example.promotionPriceSen)}</span>
              </p>
            </Card>
          ))}
        </div>
        <p className="text-caption text-muted-foreground">{t('promotions.detail.exampleDisclaimer')}</p>
      </section>

      {/* Cautions */}
      <Card variant="cream-light" padding="md" className="gap-2 border-2 border-feedback-warning/40">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-[var(--radius-icon-container)] bg-feedback-warning-surface">
            <ShieldAlert className="size-5 text-feedback-warning" aria-hidden />
          </span>
          <h2 className="text-small-heading text-feedback-warning">{t('promotions.detail.cautionsTitle')}</h2>
        </div>
        <ul className="flex flex-col gap-1 pl-4">
          {guideLists.cautions[locale].map((item) => (
            <li key={item} className="list-disc text-small-text text-muted-foreground">{item}</li>
          ))}
        </ul>
        {promotion.operationalRequirements.includes('future_tracking_required') && (
          <p role="status" className="text-caption font-semibold text-feedback-warning">
            {t('promotions.detail.trackingNote')}
          </p>
        )}
      </Card>

      {/* Optional psychology section (expandable, secondary) */}
      <Card variant="cream-light" padding="md">
        <button
          type="button"
          aria-expanded={psychologyOpen}
          onClick={onTogglePsychology}
          className="flex w-full items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[var(--radius-card-sm)]"
        >
          <span className="text-small-heading">{t('promotions.detail.psychologyTitle')}</span>
          {psychologyOpen ? <ChevronUp className="size-5" aria-hidden /> : <ChevronDown className="size-5" aria-hidden />}
        </button>
        {psychologyOpen && (
          <div className="mt-3 flex flex-col gap-3">
            {promotion.psychologyCandidates.map((candidate) => {
              const canonicalId = knowledge?.aliases.find((item) => item.legacyId === candidate.candidateId)?.psychologyId;
              const mapping = knowledge?.mappings.find((item) => item.promotionId === promotion.id && item.psychologyId === canonicalId);
              const principle = knowledge?.principles.find((item) => item.id === mapping?.psychologyId);
              return (
              <div key={candidate.candidateId} className="flex flex-col gap-1.5 rounded-[var(--radius-card-sm)] bg-card p-3">
                <span className="text-caption font-bold uppercase tracking-wide text-accent">
                  {principle?.localizedName[locale] ?? t(`psychologyCandidates.${candidate.candidateId}`)}
                </span>
                <p className="text-small-text">{candidate.explanation[locale]}</p>
                <p className="text-caption text-muted-foreground">
                  {t('promotions.detail.psychologyLimitation')}: {candidate.limitation[locale]}
                </p>
                <p className="text-caption font-semibold text-muted-foreground">
                  {t('promotions.detail.psychologyEvidence')}: {t(`evidenceStatus.${candidate.evidenceStatus}`)}
                </p>
              </div>
            ); })}
            <p className="text-caption text-muted-foreground">
              {t('promotions.detail.psychologyPendingNote')}
            </p>
          </div>
        )}
      </Card>

      {/* References: none verified yet — honest unavailable state */}
      {promotion.sourceReferences.length === 0 && (
        <p className="text-caption text-muted-foreground" role="status">
          {t('promotions.detail.referencesPending')}
        </p>
      )}

      {/* Related ideas */}
      {related.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title={t('promotions.detail.relatedTitle')} as="h2" />
          <Carousel label={t('promotions.detail.relatedTitle')}>
            {related.map((rel, index) => (
              <PromotionIdeaCard key={rel.id} promotion={rel} index={index} locale={locale} />
            ))}
          </Carousel>
          <p className="text-caption text-muted-foreground">{t('promotions.detail.relatedNote')}</p>
        </section>
      )}

      {/* Primary action — template selection contract for Step 08 */}
      <Card variant="navy" padding="lg" className="items-center gap-3 text-center">
        <h2 className="text-card-heading">{t('promotions.detail.useCtaTitle', { name: promotion.name[locale] })}</h2>
        <p className="text-small-text opacity-80">{t('promotions.detail.useCtaDesc')}</p>
        <Button variant="brand" size="xl" onClick={useTemplate}>
          {t('promotions.detail.useCta')}
          <ArrowRight aria-hidden />
        </Button>
        <p className="text-caption opacity-60">{t('promotions.detail.builderPendingNote')}</p>
      </Card>

      {/* Business suitability (informational, not a restriction) */}
      <p className="text-caption text-muted-foreground">
        {t('promotions.detail.suitableBusinesses')}:{' '}
        {promotion.suitableBusinessTypes.map((b) => t(`categories.${b}`)).join(', ')}
        {user?.businessType && ` · ${t('promotions.detail.yourBusiness')}: ${t(`categories.${user.businessType}`)}`}
      </p>
    </div>
  );
}

export function pickDetailLocalized(text: LocalizedText, locale: 'ms' | 'en' | 'zh'): string {
  return text[locale];
}
