import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowRight, BookOpen } from 'lucide-react';
import { BUSINESS_CATEGORY_IDS, PROMOTION_IDS, type PromotionDefinition } from '@jual-lah/shared';
import type { BusinessReference, LocalExample } from '@jual-lah/shared/knowledge';
import { knowledgeService } from '../services/knowledge.service';
import { fetchPromotionLibrary } from '@/features/promotions/services/promotion-knowledge.service';
import { useUiStore } from '@/stores/ui.store';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LoadingSpinner, ErrorState } from '@/components/feedback';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type PageData = { references: BusinessReference[]; examples: LocalExample[]; promotions: PromotionDefinition[]; sourceUrls: Map<string, string> };

export default function ReferencesPage(): JSX.Element {
  const { t } = useTranslation('common');
  const locale = useUiStore((state) => state.locale);
  const [data, setData] = useState<PageData | null>(null);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [business, setBusiness] = useState('');
  const [promotion, setPromotion] = useState('');

  useEffect(() => {
    let active = true;
    void Promise.all([knowledgeService.getBusinessReferences(), knowledgeService.getLocalExamples(), knowledgeService.getSources(), fetchPromotionLibrary()])
      .then(([references, examples, sources, library]) => { if (active) setData({ references, examples, promotions: library.promotions, sourceUrls: new Map(sources.map((source) => [source.id, source.originalUrl])) }); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);

  const matching = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    const includes = (value: string) => value.toLocaleLowerCase().includes(term);
    return {
      references: (data?.references ?? []).filter((item) => (!business || item.businessType === business) && (!promotion || item.promotionId === promotion) && (!term || includes(item.brandName) || includes(item.campaignTitle) || includes(item.documentedOffer))),
      examples: (data?.examples ?? []).filter((item) => (!business || item.businessType === business) && (!promotion || item.promotionId === promotion) && (!term || item.exampleProducts.some((product) => includes(product[locale])) || includes(item.illustrativeConfiguration[locale]))),
    };
  }, [business, data, locale, promotion, search]);
  const promotionName = (id: string) => data?.promotions.find((item) => item.id === id)?.name[locale] ?? id;

  if (error) return <ErrorState title={t('knowledgeReferences.loadError')} description={t('common.retryHint')} />;
  if (!data) return <LoadingSpinner label={t('common.loading')} />;

  return <div className="flex flex-col gap-5">
    <PageHeader title={t('knowledgeReferences.title')} description={t('knowledgeReferences.description')} />
    <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,180px)_minmax(0,180px)]">
      <label className="relative"><Search aria-hidden className="pointer-events-none absolute left-3 top-3 size-5 text-muted-foreground" /><Input aria-label={t('knowledgeReferences.search')} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('knowledgeReferences.search')} className="pl-10" /></label>
      <Select value={business || 'all'} onValueChange={(value) => setBusiness(value === 'all' ? '' : value)}><SelectTrigger aria-label={t('knowledgeReferences.businessFilter')}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{t('knowledgeReferences.allBusinesses')}</SelectItem>{BUSINESS_CATEGORY_IDS.map((id) => <SelectItem key={id} value={id}>{t(`categories.${id}`)}</SelectItem>)}</SelectContent></Select>
      <Select value={promotion || 'all'} onValueChange={(value) => setPromotion(value === 'all' ? '' : value)}><SelectTrigger aria-label={t('knowledgeReferences.promotionFilter')}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{t('knowledgeReferences.allPromotions')}</SelectItem>{PROMOTION_IDS.map((id) => <SelectItem key={id} value={id}>{promotionName(id)}</SelectItem>)}</SelectContent></Select>
    </div>
    <section className="flex flex-col gap-3"><h2 className="text-section-heading">{t('knowledgeReferences.verifiedTitle')}</h2>
      {matching.references.length === 0 ? <Card variant="cream-light" padding="lg" className="gap-2"><BookOpen aria-hidden className="size-7 text-brand-primary" /><p className="text-small-heading">{t('knowledgeReferences.noVerified')}</p><p className="text-small-text text-muted-foreground">{t('knowledgeReferences.noVerifiedHint')}</p></Card> : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{matching.references.map((item) => <Card key={item.id} variant="cream-light" padding="md" className="gap-2"><span className="text-caption font-bold text-accent">{promotionName(item.promotionId)}</span><h3 className="text-card-heading">{item.brandName}</h3><p className="text-small-text">{item.documentedOffer}</p><p className="text-caption text-muted-foreground">{item.localizedMerchantApplication[locale]}</p>{item.sourceReferences.map((id) => data.sourceUrls.get(id) ? <a key={id} href={data.sourceUrls.get(id)} target="_blank" rel="noopener noreferrer" className="text-small-text font-semibold text-accent">{t('knowledgeReferences.originalSource')}</a> : null)}</Card>)}</div>}
    </section>
    <section className="flex flex-col gap-3"><div><h2 className="text-section-heading">{t('knowledgeReferences.exampleTitle')}</h2><p className="text-small-text text-muted-foreground">{t('knowledgeReferences.exampleNotice')}</p></div>
      {matching.examples.length === 0 ? <p className="text-small-text text-muted-foreground">{t('knowledgeReferences.noExamples')}</p> : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{matching.examples.map((item) => <Card key={item.id} variant="cream-light" padding="md" className="gap-3"><span className="text-caption font-bold uppercase text-accent">{t('knowledgeReferences.illustrative')}</span><h3 className="text-card-heading">{item.exampleProducts.map((product) => product[locale]).join(' + ')}</h3><p className="text-small-text">{item.illustrativeConfiguration[locale]}</p><p className="text-caption text-muted-foreground">{promotionName(item.promotionId)}</p><Button asChild variant="outline" size="sm" className="w-fit"><Link to={`/app/builder?type=${item.promotionId}`}>{t('knowledgeReferences.usePromotion')}<ArrowRight aria-hidden /></Link></Button></Card>)}</div>}
    </section>
  </div>;
}
