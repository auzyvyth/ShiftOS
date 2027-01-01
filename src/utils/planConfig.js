// The owner's WhatsApp: where sellers pay and where Done for you is bought. One copy.
export const OPS_WHATSAPP = '601111521742';

// Mirrors plan_config table — single source of truth for UI labels/caps/prices
export const PLAN_CONFIG = {
  salesman_lite: {
    label: 'Drevo Spark',
    price: 0,
    listingCap: 10,
    seatCap: 1,
    isDealer: false,
  },
  salesman_full: {
    label: 'Drevo Drive',
    // What a seller is CHARGED today: the founding price (owner, 2026-11-03).
    price: 35,
    // The STANDARD price, and the price after the founding spots are gone.
    // Founders keep `price` while they stay subscribed. The renewal pop-up
    // (RenewSheet, owner 2026-12-09: "use the standard price but cut it out")
    // shows it crossed out next to the founder price, ALWAYS labelled
    // "standard", never "was". Unverified risk: a crossed-out price nobody has
    // paid can be a misleading price indication (Trade Descriptions Act 2011
    // s.14); it goes away once sellers really pay RM49.
    listPrice: 49,
    foundingSpots: 10,
    // Paid once a year (owner, 2026-11-03). At the founding price it saves less than one month, so never
    // call it "months free": the plan cards work the saving out from these numbers (src/utils/plans.js).
    yearlyPrice: 390,
    // Renewal plans (owner, 2026-12-09). Founding: RM35 x 6 = RM210 for 6 months.
    // After the founding spots are gone: 6 months RM264 (RM44/mo), 1 year RM490
    // (2 months free) so paying upfront still saves something. Pure rules:
    // src/utils/renewPlans.js (npm run test:renewplans).
    sixMonthPrice: 210,
    standardSixMonthPrice: 264,
    standardYearlyPrice: 490,
    // "Done for you" (owner, 2026-11-03): Premium plus the owner setting the seller up by
    // hand. Not a separate plan in the DB: it is a Premium payment of this amount.
    // ONE-TIME setup fee (owner, 2026-12-11), then Premium at `price` a month like anyone else.
    doneForYouPrice: 99,
    doneForYouCars: 10,
    // Pro = the plan above Premium for recon and used sellers (IDEA-34, SELLER-SOCIAL, docs/PRO.md):
    // Premium + posting to the seller's own Facebook / Instagram / TikTok + per-car platform views.
    // ONE fixed price a month, no founding step (owner, 2026-12-23). 3 social accounts included:
    // Facebook Page, Instagram and TikTok, which is every network a seller can connect today
    // (PLATFORMS in supabase/functions/zernio-seller/publish.ts), so there is no paid extra account.
    // Zernio bills Drevo per connected account. Paid by WhatsApp and logged by the owner
    // (record_pro_payment).
    proPrice: 129,
    proAccountsIncluded: 3,
    // false = /plans shows Pro as "Coming soon" with a WhatsApp interest button (CPA 1999 s.10: never
    // sell it before it works). true since 2026-12-28 (owner: ready; a seller's social accounts are
    // bought and connected when they sign up).
    proOpen: true,
    // Free trial length for a new Premium seller (owner, 2026-10-25: was 30).
    // Same number as the DB trigger apply_premium_free_month().
    trialDays: 7,
    listingCap: 30,
    seatCap: 1,
    isDealer: false,
  },
  dealer_starter: {
    label: 'Dealer Starter',
    price: 299,
    listingCap: 100,
    seatCap: 4,
    isDealer: true,
  },
  dealer_growth: {
    label: 'Dealer Growth',
    price: 599,
    listingCap: 300,
    seatCap: 8,
    isDealer: true,
  },
  dealer_pro: {
    label: 'Dealer Pro',
    price: 1199,
    listingCap: 800,
    seatCap: 15,
    isDealer: true,
  },
  dealer_group: {
    label: 'Dealer Group',
    price: 2999,
    listingCap: null,
    seatCap: null,
    isDealer: true,
  },
};

export function getPlanConfig(plan) {
  return PLAN_CONFIG[plan] ?? PLAN_CONFIG.dealer_starter;
}

// Ordered upgrade path for dealer plans
export const DEALER_PLAN_ORDER = [
  'dealer_starter',
  'dealer_growth',
  'dealer_pro',
  'dealer_group',
];

export function nextDealerPlan(currentPlan) {
  const idx = DEALER_PLAN_ORDER.indexOf(currentPlan);
  if (idx === -1 || idx === DEALER_PLAN_ORDER.length - 1) return null;
  return DEALER_PLAN_ORDER[idx + 1];
}
