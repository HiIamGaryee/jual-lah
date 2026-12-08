import {
  IllustrationStackedCards, IllustrationGiftBox, IllustrationDrinkCup, IllustrationCoins,
  IllustrationSparkle, IllustrationPriceTag, IllustrationShoppingBag, IllustrationPackage,
  IllustrationMarketStall, IllustrationPoster, IllustrationFoodCombo, IllustrationWallet,
  IllustrationCalculator, type IllustrationProps,
} from '@/components/illustrations';
import type { PromotionId } from '@jual-lah/shared';

/**
 * Illustration configuration per promotion — original SVG components reused
 * from the Step 02 library (no 30 bespoke files needed).
 */
const ILLUSTRATION_BY_ID: Record<PromotionId, React.ComponentType<IllustrationProps>> = {
  P01: IllustrationStackedCards,   // Bundle Deal — stacked products
  P02: IllustrationGiftBox,        // BOGO — twin product boxes
  P03: IllustrationPackage,        // Buy X Free Y — quantity gift
  P04: IllustrationStackedCards,   // Mix & Match — mix cards
  P05: IllustrationDrinkCup,       // Add-on — plus symbol + drink
  P06: IllustrationShoppingBag,    // Quantity Discount — multiple bags
  P07: IllustrationGiftBox,        // Free Gift — gift box
  P08: IllustrationPriceTag,       // Flash Sale — lightning + price tag
  P09: IllustrationCoins,          // Happy Hour — clock/time value
  P10: IllustrationMarketStall,    // Closing Sale — closing stall
  P11: IllustrationSparkle,        // Early Bird — sunrise
  P12: IllustrationFoodCombo,      // Family Package — family food set
  P13: IllustrationDrinkCup,       // Couple Package — two drinks
  P14: IllustrationPackage,        // Student Deal — student bag
  P15: IllustrationPoster,         // Loyalty Reward — reward stamp
  P16: IllustrationPriceTag,       // First Purchase — new customer ticket
  P17: IllustrationPoster,         // Return Voucher — voucher
  P18: IllustrationSparkle,        // Referral — two connected people
  P19: IllustrationPackage,        // Mystery Bag — mystery package
  P20: IllustrationPackage,        // Trial Size — small product
  P21: IllustrationDrinkCup,       // Free Sample — sample cup
  P22: IllustrationCoins,          // Premium Upgrade — upgrade arrows
  P23: IllustrationFoodCombo,      // Cross-selling — complementary products
  P24: IllustrationSparkle,        // Seasonal — festival decorations
  P25: IllustrationShoppingBag,    // Group Purchase — group shopping
  P26: IllustrationWallet,         // Threshold — spending threshold
  P27: IllustrationPriceTag,       // Limited Edition — limited tag
  P28: IllustrationPriceTag,       // Fixed Price — fixed price label
  P29: IllustrationStackedCards,   // Build Your Own — custom selection
  P30: IllustrationCalculator,     // Good-Better-Best — three tiers
};

export function promotionIllustration(
  id: PromotionId,
): React.ComponentType<IllustrationProps> {
  return ILLUSTRATION_BY_ID[id] ?? IllustrationSparkle;
}

/** Deterministic card surface rotation across the brand palette. */
const SURFACES = ['orange', 'coral', 'navy', 'black', 'cream-light'] as const;

export function promotionSurface(index: number): (typeof SURFACES)[number] {
  return SURFACES[index % SURFACES.length] ?? 'cream-light';
}
