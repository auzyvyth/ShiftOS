import { PLAN_CONFIG, OPS_WHATSAPP } from './planConfig.js';
import { LITE_POSTERS_PER_MONTH } from './loanPoster.js';

/*
 * The seller plan catalogue, in ONE place.
 *
 * Price, listing cap and seat cap are NOT typed here. They are read out of
 * PLAN_CONFIG (src/utils/planConfig.js), which mirrors the `plan_config` table
 * that the listing-cap triggers actually enforce on. PlanPickerModal used to
 * hardcode its own copy of all three, so the pricing shown to a seller and the
 * caps enforced on them were two independent strings that could disagree — and
 * a price we display but do not charge is the worst kind of drift.
 *
 * What lives here is only what PLAN_CONFIG has no business holding: which
 * onboarding route a plan starts, the feature bullets, the trial line, and
 * which card is flagged most popular.
 *
 * There is deliberately NO buyer entry. Buying a car is not a plan — it has no
 * price and no cap — and putting a free "Buyer" card next to RM1,199 Dealer Pro
 * reframes browsing as a tier and gives every visitor a reason to click the
 * cheapest thing and leave. Buyers get in through the marketplace and are asked
 * to sign in only when they need something kept (see useSavedCars).
 */

// Salesman Premium's feature list, the ONE copy. The /for-salesmen landing
// page (salesmanLandingCopy.js), the Premium signup screen
// (SalesmanOnboarding.jsx) and the plan cards below all read it. Every line
// must be something the Premium panel actually does today: "priority
// marketplace placement" and a "custom profile subdomain" were advertised on
// all three for months and neither existed (nothing ranks by plan; no
// standalone salesman has a subdomain). A paid feature we describe but do not
// ship is a false claim to the person paying for it.
// Each line carries its Bahasa Melayu twin so the Malay-first /for-salesmen
// page reads the SAME list (SALESMAN_PREMIUM_FEATURES_MS) instead of a
// hand-kept translation that drifts. Lite is "get found, get the lead";
// working the lead is Premium (owner, 2026-10-13), which is why follow-up
// reminders, call logging, bulk WhatsApp, Telegram booking reminders, the
// services catalogue and page customisation are listed here and not on Lite.
// Live presentation: a BASIC version is on Lite (owner, 2026-10-18, cut down
// 2026-11-01, LIVE-BASIC); the full one (Budget, Viewer, Docs, rebates,
// insurance) is the first Premium line.
// No AI line (owner, 2026-10-28: "we don't have that yet"). Do not list an AI
// feature here until it ships for sellers.
export const SALESMAN_PREMIUM_FEATURE_LINES = [
  { group: 'live', en: 'Full Live presentation: Budget + Viewer, Docs, totals, salary guide', ms: 'Live presentation penuh: Bajet + Penonton, Dokumen, jumlah bayaran, panduan gaji' },
  { group: 'dash', en: 'Assistant: bookings to confirm, buyers waiting and quiet cars in one feed', ms: 'Pembantu: tempahan nak disahkan, pembeli menunggu dan kereta senyap dalam satu senarai' },
  { group: 'dash', en: '"This week" call list + drafted follow-ups', ms: 'Senarai "Minggu ini" untuk dihubungi + mesej susulan siap ditulis' },
  { group: 'dash', en: 'Follow-up reminders + call log', ms: 'Peringatan susulan + log panggilan' },
  { group: 'leads', en: 'WhatsApp all your quiet leads in one go', ms: 'WhatsApp semua pembeli yang senyap sekali gus' },
  { group: 'calc', en: 'Loan desk: affordability check + bank comparison', ms: 'Meja pinjaman: semak kemampuan + banding bank' },
  { group: 'leads', en: 'Handover checklist + customer list', ms: 'Senarai semak serahan + senarai pelanggan' },
  { group: 'more', en: 'TikTok poster studio for every car', ms: 'Studio poster TikTok untuk setiap kereta' },
  { group: 'dash', en: 'Commission tracking', ms: 'Jejak komisen' },
  { group: 'dash', en: 'Performance: close rate + where deals are lost', ms: 'Prestasi: kadar jualan + di mana jualan terlepas' },
  { group: 'more', en: 'Telegram booking reminders', ms: 'Peringatan tempahan di Telegram' },
  { group: 'more', en: 'Services and add-ons catalogue', ms: 'Katalog servis dan tambahan' },
  { group: 'more', en: 'Customise your page: bio + social links', ms: 'Ubah suai halaman: bio + pautan media sosial' },
];
export const SALESMAN_PREMIUM_FEATURES = SALESMAN_PREMIUM_FEATURE_LINES.map((l) => l.en);
export const SALESMAN_PREMIUM_FEATURES_MS = SALESMAN_PREMIUM_FEATURE_LINES.map((l) => l.ms);
const PRESENTATION = {
  salesman_lite: {
    tier: 'lite', route: '/salesman-onboarding/lite',
    // Lite = get found, get the lead (owner, 2026-10-13). The listing cap is
    // added by buildCard from PLAN_CONFIG, never typed here.
    features: [
      'Your own page at drevo.my/s/yourname',
      'Cars listed on the Drevo marketplace',
      'Buyers reach you by WhatsApp, chat + booking',
      'Live loan calculator for TikTok / FB lives: deposit, rebate, insurance + NCD',
      'Alerts on new leads',
      'Simple lead list with stages',
      'Views + WhatsApp taps for each car',
      'No credit card required',
    ],
  },
  salesman_full: {
    tier: 'premium', route: '/salesman-onboarding/premium',
    features: SALESMAN_PREMIUM_FEATURES,
  },
  dealer_starter: {
    tier: 'starter', route: '/dealer-onboarding/starter', trial: '14-day free trial',
    features: [
      'Full dealer dashboard',
      'Lead CRM + pipeline',
      'Analytics & reports',
      'Custom subdomain',
    ],
  },
  dealer_growth: {
    tier: 'growth', route: '/dealer-onboarding/growth', trial: '14-day free trial',
    popular: true,
    features: [
      'Everything in Starter',
      'Priority WhatsApp support',
      'Assisted onboarding & stock import',
    ],
  },
  dealer_pro: {
    tier: 'pro', route: '/dealer-onboarding/pro', trial: '14-day free trial',
    features: [
      'Everything in Growth',
      'AI Sales Manager chat',
      'Dedicated account manager',
      'SLA-backed uptime',
    ],
  },
};

function buildCard(planKey) {
  const cfg = PLAN_CONFIG[planKey];
  const pres = PRESENTATION[planKey];
  const caps = [];
  if (cfg.listingCap) caps.push(`Up to ${cfg.listingCap} listings`);
  if (cfg.seatCap) caps.push(cfg.seatCap === 1 ? '1 user' : `Team of ${cfg.seatCap}`);
  return {
    ...pres,
    planKey,
    label: cfg.label,
    price: cfg.price > 0 ? `RM ${cfg.price.toLocaleString('en-MY')}` : 'FREE',
    priceSub: cfg.price > 0 ? '/month' : 'forever',
    caps,
  };
}

const PF = PLAN_CONFIG.salesman_full;

export const SALESMAN_PLANS = ['salesman_lite', 'salesman_full'].map(buildCard);
export const DEALER_PLANS = ['dealer_starter', 'dealer_growth', 'dealer_pro'].map(buildCard);

// Dealer cards for /plans in EN or BM (I18N-5). The plan names, prices and caps
// come from PLAN_CONFIG; only the words around them live here. DEALER_PLANS above
// stays English for the onboarding picker.
const DEALER_CARD_MS = {
  starter: { trial: 'Percubaan percuma 14 hari', features: ['Dashboard dealer penuh', 'CRM lead + pipeline', 'Analitik & laporan', 'Subdomain sendiri'] },
  growth: { trial: 'Percubaan percuma 14 hari', features: ['Semua dalam Starter', 'Sokongan WhatsApp keutamaan', 'Bantuan onboarding & import stok'] },
  pro: { trial: 'Percubaan percuma 14 hari', features: ['Semua dalam Growth', 'Chat AI Sales Manager', 'Pengurus akaun khas', 'Uptime dijamin SLA'] },
};
export function dealerPricingCards(lang = 'en') {
  const ms = lang === 'ms';
  return DEALER_PLANS.map((p) => {
    const m = DEALER_CARD_MS[p.tier];
    const cap = p.planKey && PLAN_CONFIG[p.planKey];
    const caps = !ms ? p.caps.slice(0, 1) : [
      cap?.listingCap ? `Sehingga ${cap.listingCap} listing` : null,
    ].filter(Boolean);
    return {
      key: p.tier, name: p.label, price: p.price.replace(/^RM /, 'RM'), per: ms ? '/bulan' : p.priceSub,
      desc: ms ? m.trial : p.trial,
      cta: ms ? 'Mula di WhatsApp' : 'Start on WhatsApp',
      features: [...caps, ...(ms ? m.features : p.features)],
      href: waLink(ms
        ? `Hi, saya urus dealership kereta dan nak cuba Drevo ${p.label}. Boleh tolong setupkan?`
        : `Hi, I run a car dealership and want to try Drevo ${p.label}. Can you set it up for us?`),
      selfTo: p.route, selfLabel: ms ? 'Atau daftar sendiri' : 'Or sign up yourself',
    };
  });
}

// The three seller pricing cards (owner, 2026-11-03: "too cheap looking and too big").
// ONE copy of their words, EN + BM, read by /plans and /for-salesmen through
// PricingCards. Five short lines a card: the full feature list lives in the
// sections above the cards, not in them. Prices and caps come from PLAN_CONFIG.
const LITE = PLAN_CONFIG.salesman_lite;
// What the yearly payment saves against 12 monthly payments at today's price. Worked out, never typed:
// the card once said "about 2 months free", which was not true at this price.
const YEARLY_SAVE = PF.price * 12 - PF.yearlyPrice;
const CARD_WORDS = {
  en: {
    per: '/month', once: ' one-time setup', free: 'Free', foundingBadge: 'Founding price', self: 'Or sign up yourself',
    lite: { name: 'Salesman Lite', desc: 'Your cars on one page of your own, and every enquiry on your phone.', cta: 'Start free on WhatsApp',
      wa: "Hi, I'm a car salesman and want to start on Drevo Lite (free). Can you set it up for me?",
      features: [`Up to ${LITE.listingCap} cars on your page and the Drevo marketplace`, 'Buyers reach you by WhatsApp, chat or booking', 'A phone alert the moment someone enquires', 'Views and WhatsApp taps on every car', `Live loan calculator, plus ${LITE_POSTERS_PER_MONTH} loan posters a month`] },
    premium: { name: 'Salesman Premium', desc: 'Know who to call today, what to send them, and what a viewer pays each month.', cta: `Try ${PF.trialDays} days free on WhatsApp`,
      wa: `Hi, I'm a car salesman and want to try Drevo Premium free for ${PF.trialDays} days. Can you set it up for me?`,
      notes: [`Or RM${PF.yearlyPrice} a year, paid once${YEARLY_SAVE > 0 ? ` (saves RM${YEARLY_SAVE} against paying monthly)` : ''}.`, `Founding price for the first ${PF.foundingSpots} sellers, yours while you stay. Then RM${PF.listPrice}.`],
      features: [`Everything in Lite, up to ${PF.listingCap} cars`, 'A "This week" call list with follow-ups already written. You read them and press send', 'An Assistant: bookings to confirm, buyers waiting and cars gone quiet, with a button for each', 'Full Live presentation for TikTok: Budget, Viewer and Docs screens', 'Loan check before the bank sees the file, and unlimited loan posters'] },
    dfy: { name: 'Done for you', desc: 'We build your Premium page for you. Send us your photos and get a working page.', cta: 'WhatsApp us',
      wa: `Hi, I want Drevo Done for you (RM${PF.doneForYouPrice} setup, then Premium RM${PF.price}/month).`,
      notes: [`Setup paid once. After that, Premium at RM${PF.price}/month.`, `RM${PF.price} is the founding price for the first ${PF.foundingSpots} sellers. Then RM${PF.listPrice}.`],
      features: ['Everything in Premium', 'We set up your page', `Your first ${PF.doneForYouCars} cars listed from your photos`, 'A loan poster made for each one', 'WhatsApp help when you get stuck'] },
    pro: { name: 'Seller Pro', badge: PF.proOpen ? undefined : 'Coming soon', desc: 'For recon and used car sellers. Every car you add posts itself to your own Facebook Page and Instagram.', cta: PF.proOpen ? 'Start Pro on WhatsApp' : 'Register interest on WhatsApp',
      wa: PF.proOpen ? `Hi, I want to start Drevo Seller Pro (RM${PF.proPrice}/month, ${PF.proAccountsIncluded} social accounts included).` : `Hi, I'm interested in Drevo Seller Pro (auto-post to my Facebook, Instagram and TikTok, RM${PF.proPrice}/month). Please tell me more.`,
      notes: [`${PF.proAccountsIncluded} social accounts included: Facebook Page, Instagram and TikTok.`, ...(PF.proOpen ? [] : ['Not open yet. Tell us you are interested and we will message you first.'])],
      features: ['Everything in Premium', 'New cars and price drops posted to your Facebook Page and Instagram', 'TikTok posts ready for you. You approve each one with a tap, as TikTok requires', 'Which platform brought each car\'s views', 'You connect your own pages. Drevo never sees your password'] },
  },
  ms: {
    per: '/bulan', once: ' setup sekali bayar', free: 'Percuma', foundingBadge: 'Harga pengasas', self: 'Atau daftar sendiri',
    lite: { name: 'Salesman Lite', desc: 'Kereta anda dalam satu page sendiri, dan setiap pertanyaan terus ke telefon anda.', cta: 'Mula percuma di WhatsApp',
      wa: 'Hi, saya salesman kereta dan nak mula guna Drevo Lite (percuma). Boleh tolong setupkan?',
      features: [`Sampai ${LITE.listingCap} kereta di page anda dan marketplace Drevo`, 'Pembeli hubungi melalui WhatsApp, chat atau booking', 'Alert di telefon sebaik sahaja ada pertanyaan', 'Jumlah view dan tap WhatsApp untuk setiap kereta', `Kalkulator loan live, dan ${LITE_POSTERS_PER_MONTH} poster loan sebulan`] },
    premium: { name: 'Salesman Premium', desc: 'Tahu siapa nak call hari ini, apa nak hantar, dan berapa ansuran bulanan pembeli.', cta: `Cuba ${PF.trialDays} hari percuma di WhatsApp`,
      wa: `Hi, saya salesman kereta dan nak cuba Drevo Premium percuma ${PF.trialDays} hari. Boleh tolong setupkan?`,
      notes: [`Atau RM${PF.yearlyPrice} setahun, bayar sekali${YEARLY_SAVE > 0 ? ` (jimat RM${YEARLY_SAVE} berbanding bayaran bulanan)` : ''}.`, `Harga pengasas untuk ${PF.foundingSpots} seller pertama, kekal selagi melanggan. Lepas tu RM${PF.listPrice}.`],
      features: [`Semua dalam Lite, sampai ${PF.listingCap} kereta`, 'Senarai call "Minggu ini" dengan mesej follow up sudah ditulis. Anda baca dan tekan hantar', 'Pembantu: booking nak disahkan, pembeli menunggu dan kereta senyap, dengan butang untuk setiap satu', 'Live presentation penuh untuk TikTok: skrin Bajet, Penonton dan Dokumen', 'Semakan loan sebelum fail sampai bank, dan poster loan tanpa had'] },
    dfy: { name: 'Kami setkan untuk anda', desc: 'Kami siapkan page Premium anda. Hantar gambar, dapat page yang siap.', cta: 'WhatsApp kami',
      wa: `Hi, saya nak Drevo Kami setkan untuk anda (RM${PF.doneForYouPrice} setup, lepas tu Premium RM${PF.price}/bulan).`,
      notes: [`Setup bayar sekali sahaja. Lepas tu, Premium RM${PF.price}/bulan.`, `RM${PF.price} ialah harga pengasas untuk ${PF.foundingSpots} seller pertama. Lepas tu RM${PF.listPrice}.`],
      features: ['Semua dalam Premium', 'Kami setkan page anda', `${PF.doneForYouCars} kereta pertama disenaraikan dari gambar anda`, 'Poster loan dibuat untuk setiap kereta', 'Bantuan WhatsApp bila anda tersekat'] },
    pro: { name: 'Seller Pro', badge: PF.proOpen ? undefined : 'Akan datang', desc: 'Untuk seller kereta recon dan terpakai. Setiap kereta yang ditambah disiarkan sendiri ke Halaman Facebook dan Instagram seller.', cta: PF.proOpen ? 'Mula Pro di WhatsApp' : 'Daftar minat di WhatsApp',
      wa: PF.proOpen ? `Salam, saya ingin mula Drevo Seller Pro (RM${PF.proPrice}/bulan, ${PF.proAccountsIncluded} akaun media sosial termasuk).` : `Salam, saya berminat dengan Drevo Seller Pro (siaran automatik ke Facebook, Instagram dan TikTok, RM${PF.proPrice}/bulan). Boleh terangkan lebih lanjut?`,
      notes: [`${PF.proAccountsIncluded} akaun media sosial termasuk: Halaman Facebook, Instagram dan TikTok.`, ...(PF.proOpen ? [] : ['Belum dibuka. Daftar minat dan kami akan menghubungi lebih awal.'])],
      features: ['Semua dalam Premium', 'Kereta baru dan penurunan harga disiarkan ke Halaman Facebook dan Instagram', 'Siaran TikTok disediakan. Setiap satu diluluskan dengan satu ketikan, seperti yang TikTok minta', 'Platform mana yang membawa pelawat bagi setiap kereta', 'Halaman disambung sendiri. Drevo tidak pernah melihat kata laluan'] },
  },
};

export const PRICING_FEATURES_LABEL = { en: 'Features', ms: 'Ciri-ciri' };

// Every card's button opens WhatsApp for now (owner, 2026-11-05): at a handful
// of visitors a day the owner sets each account up by hand. The signup page is
// still one tap away as the small "sign up yourself" link (`selfTo`).
export const waLink = (text) => `https://wa.me/${OPS_WHATSAPP}?text=${encodeURIComponent(text)}`;

// `withPro` adds the Seller Pro interest card (only /plans passes it; the /for-salesmen ad page does not).
export function salesmanPricingCards(lang = 'en', { withPro = false } = {}) {
  const w = CARD_WORDS[lang] || CARD_WORDS.en;
  const cards = [
    { key: 'lite', ...w.lite, price: w.free, per: '', href: waLink(w.lite.wa), selfTo: PRESENTATION.salesman_lite.route, selfLabel: w.self },
    { key: 'premium', ...w.premium, price: `RM${PF.price}`, per: w.per, featured: true, badge: w.foundingBadge, href: waLink(w.premium.wa), selfTo: PRESENTATION.salesman_full.route, selfLabel: w.self },
    // Done for you = a ONE-TIME setup fee, then ordinary Premium (owner, 2026-12-11; it read as RM99/month).
    { key: 'dfy', ...w.dfy, price: `RM${PF.doneForYouPrice}`, per: w.once,
      href: waLink(w.dfy.wa) },
  ];
  if (withPro) cards.push({ key: 'pro', ...w.pro, price: `RM${PF.proPrice}`, per: w.per, href: waLink(w.pro.wa) });
  return cards;
}
