import { LandingHero } from '@/features/landing/components/LandingHero';
import { BrandMarquee } from '@/features/landing/components/BrandMarquee';
import { ProblemSection } from '@/features/landing/components/ProblemSection';
import { FeatureBentoGrid } from '@/features/landing/components/FeatureBentoGrid';
import { HowItWorks } from '@/features/landing/components/HowItWorks';
import { InteractivePromoDemo } from '@/features/landing/components/InteractivePromoDemo';
import { PromotionCarousel } from '@/features/landing/components/PromotionCarousel';
import { IntelligenceSection } from '@/features/landing/components/IntelligenceSection';
import { MerchantCategories } from '@/features/landing/components/MerchantCategories';
import { AboutSection } from '@/features/landing/components/AboutSection';
import { LandingFAQ } from '@/features/landing/components/LandingFAQ';
import { FinalCTA } from '@/features/landing/components/FinalCTA';
import { LandingFooter } from '@/features/landing/components/LandingFooter';

/**
 * Public landing page — 14 sections per the Step 03 structure.
 * Rendered inside PublicLayout (header + footer already provided there),
 * so this composition covers hero → final CTA and the dedicated footer.
 */
export default function LandingPage(): JSX.Element {
  return (
    <>
      <LandingHero />
      <BrandMarquee />
      <ProblemSection />
      <FeatureBentoGrid />
      <HowItWorks />
      <InteractivePromoDemo />
      <PromotionCarousel />
      <IntelligenceSection />
      <MerchantCategories />
      <AboutSection />
      <LandingFAQ />
      <FinalCTA />
      <LandingFooter />
    </>
  );
}
