// The Premium page's own sections (PAGE-SITE 2, owner 2026-11-25: "a face people
// trust"): promos of the month, delivery towns, and the order the seller wants
// their page in. ONE rules file, shared by the Settings editor
// (premium/PageSiteCard.jsx) and the public page (agent/site/*). The database
// repeats the limits in `_page_site_ok` (migration 20261125b);
// `npm run test:pagesite` checks the JS side.
//
// Everything here is the SELLER'S OWN CLAIM, typed by them:
//  - a promo MUST carry an end date and hides itself after it (a promo with no
//    end is how a stale offer stays on a public page for months);
//  - a promo price is "set by the seller", never a Drevo price;
//  - delivery km / minutes are the seller's estimate and are labelled so.
// No phone number can be typed into any field (CDP-3): a run of 7+ digits is refused.

import { malaysiaDate } from './myDay.js';
import { NEW_CAR_BRANDS } from './newCars.js';
import { UNITS_MAX, TAG_KEYS } from './offerUrgency.js';
import { stillShown, hasEnded, endedDay } from './offerNote.js';

export const SITE_VERSION = 1;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const HERO_HIDE_MAX = 100;
// PAGE-DARK (owner, 2026-11-29): the seller's ONE Light | Dark switch for the public page. Light = default, not written.
export const PAGE_MODES = ['light', 'dark'];
// RECON-PAGE (owner 2026-12-04): the seller's Page style, picked in Settings > Your page. 'standard' is the default and is
// never written; 'recon' turns on the recon hero, ruled sections and the recon stock list. The DB check ignores unknown keys.
export const PAGE_STYLES = ['standard', 'recon', 'profile'];
export const SITE_SECTIONS = ['models', 'cars', 'promos', 'delivery', 'calculator', 'handover', 'steps', 'book', 'faq'];
// How much of the row a section takes on a wide screen (owner, 2026-11-25: "everything is too
// wide"): a half section sits beside the next half one; a full one has its own row.
export const SECTION_SPAN = { models: 'full', cars: 'full', promos: 'full', delivery: 'half', calculator: 'full', handover: 'full', steps: 'full', book: 'full', faq: 'half' };
export const SECTION_LABEL = {
  promos: 'Promos of the month',
  models: 'Pick a model',
  cars: 'Cars for sale',
  calculator: 'Instalment calculator',
  delivery: 'Delivery to your town',
  handover: 'Handover day + photos',
  steps: 'How buying works',
  book: 'Book a visit',
  faq: 'Questions buyers ask',
};
// Sections whose switch means something to the seller (cars + calculator hide on their own when empty).
// The page background is NOT the seller's pick any more (owner, 2026-11-26: the black look of the
// reference he sent; a seller-chosen colour fights black-and-white). page_site.ground is ignored.

// Offers per page: migration 20261215b (limit 50) was APPLIED to the live DB on 2026-12-16 00:47 MYT, so DB_PROMO_CAP_50 is open.
// 20261215a (limit 40) was never applied and is superseded. Never open a flag before its migration runs, or the app would send
// more offers than the DB accepts. npm run test:pagesite compares the gates with the SQL files.
export const DB_PROMO_CAP_40 = false;
export const DB_PROMO_CAP_50 = true;
export const PROMO_MAX = DB_PROMO_CAP_50 ? 50 : DB_PROMO_CAP_40 ? 40 : 12;
// VARIANT-REBATES: an offer can carry a rebate per variant, `vr` = { "<new_car_models.id>": RM } (1 to VR_MAX variants), and then
// `rebate` is the highest of them. Migration 20261216a_variant_rebates.sql teaches the DB to accept `vr` (and lifts the page
// size cap to 32,000 characters). APPLIED 2026-12-17, so the gate is on. Setting it false again only hides the per-variant
// choice in the offer sheet; a `vr` already in the data is still kept and shown. npm run test:pagesite checks this gate against the SQL file.
export const DB_VARIANT_REBATES = true;
// OFFER-UNITS (owner 2026-12-21, "urgency badge ... limited stock"): an offer may carry the seller's own count of units left,
// `units` (1..UNITS_MAX in utils/offerUrgency.js) + `ua` (YYYY-MM-DD, the day she last set it). Migration
// 20261224b_offer_units.sql teaches the DB to check both and get_deals() to return them. APPLIED 2026-12-21 ~10:57 MYT (owner:
// "Apply the database now. No one is live."), so the gate is open. Closed, cleanSite drops the fields and the offer sheet
// hides the box, so nothing is saved that /deals and the car page cannot show. npm run test:offerurgency checks the SQL file.
export const DB_OFFER_UNITS = true;
// OFFER-TAGS (owner 2026-12-21, "Build the five labels"): an offer may carry ONE label `tag` from TAG_KEYS (utils/offerUrgency.js):
// Stok terhad, Unit terakhir, Jarang ditemui, Permintaan tinggi, Tawaran hujung tahun. Migration 20261224c_offer_tags.sql makes
// _page_site_ok accept only those keys and get_deals() return `tag`. APPLIED 2026-12-21 ~11:10 MYT on the owner's word, gate on.
export const DB_OFFER_TAGS = true;
export const VR_MAX = 8;
export const DELIVERY_MAX = 12;
export const MODEL_MAX = 40;
export const NOTE_MAX = 160;   // the seller's own line about a model
export const NOTES_MAX = 12;
export const TEXT_MAX = 80;
export const TOWN_MAX = 40;
export const PRICE_MAX = 2000000;
export const KM_MAX = 3000;
export const MIN_MAX = 2880;
export const PROMO_DAYS_MAX = 120; // an end date further out than this is refused
// OFFERS-1 (owner 2026-12-14): a promo may also carry a rebate in RM and gifts picked from ONE fixed list, so Drevo Deals can
// compare advisors on the same car. GIFT_KEYS must equal GIFTS in components/offers/offerIcons.jsx and the list in
// `_page_site_ok` (migration 20261214a); `npm run test:pagesite` checks the first, the migration is the second.
export const GIFT_KEYS = ['tint', 'dashcam', 'fuel', 'service', 'coating', 'cover', 'mats', 'insurance', 'roadtax', 'warranty'];
export const REBATE_MAX = 100000;
export const BRAND_MAX = 30;
// PAGE-SITE 3 (owner, 2026-11-26, after a Proton advisor's site): handover checklist, buying steps,
// FAQ, labelled rankings, best sellers. (Booking times are the seller's Availability, src/utils/pageBooking.js.) All the seller's own words.
export const LIST_MAX = 8;        // handover lines, buying steps
export const LINE_T_MAX = 60;     // a line's title
export const LINE_D_MAX = 200;    // a line's explanation
export const FAQ_MAX = 10;
export const FAQ_Q_MAX = 120;
export const FAQ_A_MAX = 500;
export const RANK_MAX = 6;
export const RANK_TITLE_MAX = 60;
export const BEST_MAX = 80;
// Starters the editor offers (the seller adds, edits or deletes them; nothing shows until saved).
export const HANDOVER_STARTERS = [
  { t: 'We check the car together', d: 'Body, paint, tyres and papers, before the keys are yours.' },
  { t: 'Every feature, one by one', d: 'Infotainment, drive modes and the safety features.' },
  { t: 'Your phone connected', d: 'Apple CarPlay or Android Auto, where the car has it.' },
  { t: 'Service and warranty', d: 'When the first service is due and what the warranty covers.' },
  { t: 'A handover photo', d: 'For you to keep and share with family.' },
];
export const STEP_STARTERS = [
  { t: 'Test drive', d: 'Try the car at the showroom, or ask if I can bring it to you.' },
  { t: 'Price and quote', d: 'The full price, what is included and the monthly, in writing.' },
  { t: 'Loan application', d: 'I send your documents to the bank. The bank decides.' },
  { t: 'Trade-in', d: 'Bring your current car; I get you a valuation.' },
  { t: 'Booking', d: 'Booking fee and the car is held for you.' },
  { t: 'Insurance and registration', d: 'Insurance, road tax and the number plate, done for you.' },
  { t: 'Handover', d: 'Checked together, explained, keys handed over.' },
];

const SEP = /[\s\-.+()]/g;
export const hasNumberRun = (s) => /[0-9]{7,}/.test(String(s || '').replace(SEP, ''));
const clean = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// Today in Malaysia, as YYYY-MM-DD (the end date is a Malaysian calendar day).
export const myToday = (now = new Date()) => malaysiaDate(now);

// ADVISOR-START (owner, 2026-12-09): a NEW Premium signup who sells one of the brands (NEW_CAR_BRANDS) starts on the
// owner's own page look (airymotors): the Showroom hero and this section order. Stamped ONCE at signup
// (SalesmanOnboarding.jsx, `advisorStartSite`), never applied to an existing page. `heroStart` is only the hero
// layout to use while the hero link has not recorded a pick (`hl=`); the seller's own pick always wins.
export const ADVISOR_ORDER = ['models', 'cars', 'promos', 'delivery', 'book', 'calculator', 'handover', 'steps', 'faq'];
export const HERO_STARTS = ['showroom', 'card'];
// SHOWCASE-BRAND (owner, 2026-12-20): `ringBrand` = which brand the Showroom showcase shows when the hero photo link
// carries no brand pick (`hb`), e.g. a seller with no hero photo. Set by the team; the hero photo's own pick still wins.
export const advisorStartSite = () => ({ v: SITE_VERSION, order: [...ADVISOR_ORDER], heroStart: 'showroom' });
// START-LOOK (owner, 2026-12-11; changed 2026-12-22): every NEW Premium page starts on a finished look, and that look
// is now the Showroom for EVERYONE (owner, 2026-12-22: "use that for all new user account layout").
// - A brand advisor: Showroom + the advisor section order (advisorStartSite, above).
// - Everyone else (broker, used, recon, private): Showroom with the default section order (stockStartSite).
// Until 2026-12-22 the others got the Recon style, because the Showroom needed see-through (cut-out) car photos. It
// no longer does: a car with no cut-out shows its whole photo in a uniform frame (PHOTO-FRAME, CarRing.jsx FULL_BOX,
// drawn by ShowroomHero.jsx). Stamped once, never over a saved look, so existing pages keep their look.
// CONNECTS TO: src/lib/startLook.js (applies it) and supabase/functions/create-salesman/index.ts (keeps its OWN copy
// of both looks: change both together).
const isAdvisorBrand = (b) => NEW_CAR_BRANDS.includes(b);
export const stockStartSite = () => ({ v: SITE_VERSION, heroStart: 'showroom' });
export const startSiteFor = (newCarBrand) => (isAdvisorBrand(newCarBrand) ? advisorStartSite() : stockStartSite());

export const EMPTY_SITE = { v: SITE_VERSION, order: [...SITE_SECTIONS], off: [], promos: [], notes: [], delivery: { base: '', items: [] },
  handover: [], steps: [], faq: [], ranks: [], rankTitle: '', best: '' };

// Any saved value -> a valid full site. Never throws, never invents: bad rows are dropped.

// A per-variant rebate map as the DB accepts it: lowercase variant ids, whole RM 1..REBATE_MAX, 1..VR_MAX entries.
// Anything else is dropped (an empty map becomes no map), so a bad entry never blocks the whole page from saving.
export function cleanVr(vr) {
  if (!vr || typeof vr !== 'object' || Array.isArray(vr)) return null;
  const out = {};
  for (const [k, v] of Object.entries(vr)) {
    const id = String(k).toLowerCase();
    const n = Number(v);
    if (!UUID.test(id) || !Number.isInteger(n) || n < 1 || n > REBATE_MAX) continue;
    out[id] = n;
    if (Object.keys(out).length >= VR_MAX) break;
  }
  return Object.keys(out).length ? out : null;
}
// The rebate words for an offer: "up to" when it differs by variant.
export const hasVr = (p) => !!(p?.vr && typeof p.vr === 'object' && Object.keys(p.vr).length);

export function cleanSite(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const order = [];
  for (const id of Array.isArray(r.order) ? r.order : []) if (SITE_SECTIONS.includes(id) && !order.includes(id)) order.push(id);
  for (const id of SITE_SECTIONS) if (!order.includes(id)) order.push(id); // a new section appears, never vanishes
  const off = (Array.isArray(r.off) ? r.off : []).filter((id, i, a) => SITE_SECTIONS.includes(id) && a.indexOf(id) === i);
  const promos = [];
  for (const p of Array.isArray(r.promos) ? r.promos : []) {
    const model = clean(p?.model, MODEL_MAX);
    const text = clean(p?.text, TEXT_MAX);
    const until = isDate(p?.until) ? p.until : '';
    const price = Math.round(Number(p?.price));
    if (!model || !until) continue;
    const brand = clean(p?.brand, BRAND_MAX);
    const rebate = Math.round(Number(p?.rebate));
    const gifts = (Array.isArray(p?.gifts) ? p.gifts : []).filter((g, i, a) => GIFT_KEYS.includes(g) && a.indexOf(g) === i);
    const vr = cleanVr(p?.vr);
    // With a per-variant map the main rebate is always its highest amount (the DB checks the same), so sorting and the
    // "up to" figure read the right number.
    const top = vr ? Math.max(...Object.values(vr)) : rebate;
    // OFFER-UNITS: the units-left count rides only with its day, and only once the DB checks it (DB_OFFER_UNITS).
    const units = Number(p?.units);
    const keepUnits = DB_OFFER_UNITS && Number.isInteger(units) && units >= 1 && units <= UNITS_MAX && isDate(p?.ua);
    const keepTag = DB_OFFER_TAGS && TAG_KEYS.includes(p?.tag);
    promos.push({ model, ...(brand && !hasNumberRun(brand) ? { brand } : {}), text, until, ...(price > 0 && price <= PRICE_MAX ? { price } : {}),
      ...(top > 0 && top <= REBATE_MAX ? { rebate: top } : {}), ...(vr ? { vr } : {}), ...(gifts.length ? { gifts } : {}),
      ...(keepUnits ? { units, ua: p.ua } : {}), ...(keepTag ? { tag: p.tag } : {}) });
    if (promos.length >= PROMO_MAX) break;
  }
  const notes = [];
  for (const x of Array.isArray(r.notes) ? r.notes : []) {
    const model = clean(x?.model, MODEL_MAX);
    const text = clean(x?.text, NOTE_MAX);
    if (!model || !text || notes.some((y) => y.model.toLowerCase() === model.toLowerCase())) continue;
    notes.push({ model, text });
    if (notes.length >= NOTES_MAX) break;
  }
  const d = r.delivery && typeof r.delivery === 'object' ? r.delivery : {};
  const items = [];
  for (const it of Array.isArray(d.items) ? d.items : []) {
    const town = clean(it?.town, TOWN_MAX);
    const km = Math.round(Number(it?.km));
    const min = Math.round(Number(it?.min));
    if (!town || !(km > 0 && km <= KM_MAX)) continue;
    items.push({ town, km, ...(min > 0 && min <= MIN_MAX ? { min } : {}) });
    if (items.length >= DELIVERY_MAX) break;
  }
  const lines = (arr, max) => {
    const out = [];
    for (const x of Array.isArray(arr) ? arr : []) {
      const t = clean(x?.t, LINE_T_MAX);
      const dd = clean(x?.d, LINE_D_MAX);
      if (!t || hasNumberRun(t) || hasNumberRun(dd)) continue;
      out.push(dd ? { t, d: dd } : { t });
      if (out.length >= max) break;
    }
    return out;
  };
  const faq = [];
  for (const x of Array.isArray(r.faq) ? r.faq : []) {
    const q = clean(x?.q, FAQ_Q_MAX);
    const a = clean(x?.a, FAQ_A_MAX);
    if (!q || !a || hasNumberRun(q) || hasNumberRun(a)) continue;
    faq.push({ q, a });
    if (faq.length >= FAQ_MAX) break;
  }
  const ranks = [];
  for (const x of Array.isArray(r.ranks) ? r.ranks : []) {
    const m = /^\d{4}-\d{2}$/.test(String(x?.m || '')) && +String(x.m).slice(5) >= 1 && +String(x.m).slice(5) <= 12 ? x.m : '';
    const n = Math.round(Number(x?.n));
    if (!m || !(n >= 1 && n <= 99) || ranks.some((y) => y.m === m)) continue;
    ranks.push({ m, n });
    if (ranks.length >= RANK_MAX) break;
  }
  ranks.sort((a, b) => a.m.localeCompare(b.m));
  // RECON-TOP (owner, 2026-12-11): the Recon top's photos. heroHide = cars the seller unticked (a hide list, so a
  // car listed later shows by itself); heroCover = the cover photo as the first slide. Ids only, never a URL.
  const heroHide = (Array.isArray(r.heroHide) ? r.heroHide : [])
    .filter((id, i, a) => typeof id === 'string' && UUID.test(id) && a.indexOf(id) === i).slice(0, HERO_HIDE_MAX);
  const rankTitle = clean(r.rankTitle, RANK_TITLE_MAX);
  const best = clean(r.best, BEST_MAX);
  return {
    v: SITE_VERSION, ...(r.mode === 'dark' ? { mode: 'dark' } : {}), ...(r.style === 'recon' || r.style === 'profile' ? { style: r.style } : {}),
    ...(HERO_STARTS.includes(r.heroStart) ? { heroStart: r.heroStart } : {}),
    ...(clean(r.ringBrand, BRAND_MAX) && !hasNumberRun(r.ringBrand) ? { ringBrand: clean(r.ringBrand, BRAND_MAX) } : {}),
    ...(heroHide.length ? { heroHide } : {}), ...(r.heroCover === true ? { heroCover: true } : {}), order, off, promos, notes, delivery: { base: clean(d.base, TOWN_MAX), items },
    handover: lines(r.handover, LIST_MAX), steps: lines(r.steps, LIST_MAX), faq, ranks,
    rankTitle: hasNumberRun(rankTitle) ? '' : rankTitle, best: hasNumberRun(best) ? '' : best,
  };
}

export function lineProblem(x) {
  if (!clean(x?.t, LINE_T_MAX)) return 'Type the title.';
  if (hasNumberRun(x?.t) || hasNumberRun(x?.d)) return "Don't type a phone number here.";
  return '';
}
export function faqProblem(x) {
  if (!clean(x?.q, FAQ_Q_MAX)) return 'Type the question.';
  if (!clean(x?.a, FAQ_A_MAX)) return 'Type your answer.';
  if (hasNumberRun(x?.q) || hasNumberRun(x?.a)) return "Don't type a phone number here.";
  return '';
}
export function rankProblem(x, now = new Date()) {
  if (!/^\d{4}-\d{2}$/.test(String(x?.m || ''))) return 'Pick the month.';
  if (String(x.m) > malaysiaDate(now).slice(0, 7)) return 'That month has not happened yet.';
  const n = Number(x?.n);
  if (!(n >= 1 && n <= 99 && Number.isInteger(n))) return 'Rank is a number from 1 to 99.';
  return '';
}
// "Sep" / "Sept 2026" for a rank tile.
export const rankMonth = (m) => new Date(`${m}-01T00:00:00Z`).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
// "11:30" -> "11:30 am"
export function slotLabel(t) {
  const [h, m] = String(t).split(':').map(Number);
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

// What is wrong with one promo row, in words for the seller, or '' when fine.
export function promoProblem(p, today = myToday()) {
  if (!clean(p?.model, MODEL_MAX)) return 'Type the model.';
  if (hasNumberRun(p?.model) || hasNumberRun(p?.text)) return "Don't type a phone number here.";
  if (!isDate(p?.until)) return 'Pick the last day of the promo.';
  if (p.until < today) return 'That date has passed.';
  if (p.until > addDays(today, PROMO_DAYS_MAX)) return `Promos can run ${PROMO_DAYS_MAX} days at most. Add the next one when it renews.`;
  const price = Number(p?.price);
  if (p?.price !== '' && p?.price != null && !(price > 0 && price <= PRICE_MAX)) return 'The price looks wrong.';
  return '';
}
// OFFERS-1: the offer sheet's check. An offer needs at least ONE thing (rebate, a gift or a line), and an end date.
export function offerProblem(o, today = myToday()) {
  const rebate = o?.rebate;
  const okAmount = (x) => Number(x) >= 1 && Number(x) <= REBATE_MAX && Number.isInteger(Number(x));
  if (rebate !== '' && rebate != null && !okAmount(rebate)) return `Rebate is RM 1 to RM ${REBATE_MAX.toLocaleString('en-MY')}.`;
  // Per-variant amounts (VARIANT-REBATES): each filled one must be a whole RM 1..REBATE_MAX; an empty one means no rebate.
  const vrVals = o?.vr && typeof o.vr === 'object' ? Object.values(o.vr).filter((x) => x !== '' && x != null) : [];
  if (vrVals.some((x) => !okAmount(x))) return `Rebate is RM 1 to RM ${REBATE_MAX.toLocaleString('en-MY')}.`;
  // OFFER-UNITS: units left is optional; when typed it is a whole 1..UNITS_MAX.
  const units = o?.units;
  if (units !== '' && units != null && !(Number.isInteger(Number(units)) && Number(units) >= 1 && Number(units) <= UNITS_MAX)) return `Units left is 1 to ${UNITS_MAX}.`;
  if (o?.tag && !TAG_KEYS.includes(o.tag)) return 'Pick a label from the list.';
  const hasRebate = (rebate !== '' && rebate != null) || vrVals.length > 0;
  if (!hasRebate && !(o?.gifts || []).length && !clean(o?.text, TEXT_MAX)) return 'Add a rebate, a gift or a line.';
  return promoProblem({ model: o?.model || 'x', text: o?.text, until: o?.until }, today);
}
// The seller's offer for one model (case-insensitive), still running, or null.
export const findOffer = (site, model, today = myToday()) => {
  const m = clean(model, MODEL_MAX).toLowerCase();
  return (site?.promos || []).find((p) => p.until >= today && p.model.toLowerCase() === m) || null;
};
// The seller's own model card a promo is about (case-insensitive model, and brand when the promo has one), or null.
// The page reads the public view, which has `is_model_card`. A promo typed by hand for a model with no card has no
// car: the board then shows its words without a picture.
// How big a promo's gift icons are on a wide screen (owner, 2026-12-14: "2 or 3 free gifts, make the icons bigger,
// more than that, smaller, gradually"): 84px up to 3 gifts, easing down to 40px at 10, so the card never looks empty.
export const giftSize = (n) => {
  const c = Math.max(0, Math.min(10, Math.floor(Number(n) || 0)));
  return c <= 3 ? 84 : Math.round(40 + 44 * Math.pow((10 - c) / 7, 1.3));
};
export const promoCar = (p, cars) => {
  const m = clean(p?.model, MODEL_MAX).toLowerCase();
  if (!m) return null;
  const b = clean(p?.brand, BRAND_MAX).toLowerCase();
  return (cars || []).find((c) => c?.is_model_card && String(c.model || '').trim().toLowerCase() === m
    && (!b || String(c.brand || '').trim().toLowerCase() === b) && Array.isArray(c.images) && c.images[0]) || null;
};
// "RM 3,000 rebate + 3 gifts" for the car card.
export const offerSummary = (p) => [p?.rebate ? `Up to RM ${Math.round(p.rebate).toLocaleString('en-MY')} rebate` : '',
  (p?.gifts || []).length ? `${p.gifts.length} gift${p.gifts.length > 1 ? 's' : ''}` : '', p?.text && !p?.rebate && !(p?.gifts || []).length ? p.text : ''].filter(Boolean).join(' + ');
export function noteProblem(x) {
  if (!clean(x?.model, MODEL_MAX)) return 'Pick or type the model.';
  if (!clean(x?.text, NOTE_MAX)) return 'Write your note.';
  if (hasNumberRun(x?.model) || hasNumberRun(x?.text)) return "Don't type a phone number here.";
  return '';
}
export function deliveryProblem(it) {
  if (!clean(it?.town, TOWN_MAX)) return 'Type the town.';
  if (hasNumberRun(it?.town)) return "Don't type a phone number here.";
  const km = Number(it?.km);
  if (!(km > 0 && km <= KM_MAX)) return `Distance is 1 to ${KM_MAX} km.`;
  if (it?.min !== '' && it?.min != null && !(Number(it.min) > 0 && Number(it.min) <= MIN_MAX)) return 'The minutes look wrong.';
  return '';
}

// Promos still running today (the end day counts), soonest end first.
export const activePromos = (site, today = myToday()) =>
  (site?.promos || []).filter((p) => p.until >= today).sort((a, b) => a.until.localeCompare(b.until) || a.model.localeCompare(b.model));

// OFFER-NOTE: what a VISITOR sees = the running offers plus the just-ended year-end ones (utils/offerNote.js), each drawn
// with the precaution line. The seller's dashboard keeps using activePromos / findOffer above.
export const publicPromos = (site, today = myToday()) =>
  (site?.promos || []).filter((p) => stillShown(p.until, today)).sort((a, b) => a.until.localeCompare(b.until) || a.model.localeCompare(b.model));
export const findPublicOffer = (site, model, today = myToday()) => {
  const m = String(model || '').trim().toLowerCase();
  if (!m) return null;
  return findOffer(site, model, today) || (site?.promos || []).find((p) => stillShown(p.until, today) && p.model.toLowerCase() === m) || null;
};

export const daysLeft = (until, today = myToday()) => Math.round((Date.parse(`${until}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);

// "Ends today" / "Ends tomorrow" / "Ends 30 Nov".
// Malay first on the public page (owner, 2026-12-02): `lang` is 'ms' or 'en'; the Settings editor passes nothing (English).
const MONTHS_MS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];
const isMs = (lang) => String(lang || '').startsWith('ms');
export function untilLabel(until, today = myToday(), lang = 'en') {
  const n = daysLeft(until, today);
  const ms = isMs(lang);
  if (hasEnded(until, today)) return `${ms ? 'Tamat' : 'Ended'} ${endedDay(until, lang)}`;
  if (n <= 0) return ms ? 'Tamat hari ini' : 'Ends today';
  if (n === 1) return ms ? 'Tamat esok' : 'Ends tomorrow';
  const d = new Date(`${until}T00:00:00Z`);
  const mon = ms ? MONTHS_MS[d.getUTCMonth()] : d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
  return `${ms ? 'Tamat' : 'Ends'} ${d.getUTCDate()} ${mon}`;
}

// One line the ticker scrolls and the WhatsApp message repeats.
export const promoLine = (p, lang = 'en') => {
  const ms = isMs(lang);
  return [p.model,
    p.rebate ? (ms ? `rebat sehingga RM ${Math.round(p.rebate).toLocaleString('en-MY')}`
      : `up to RM ${Math.round(p.rebate).toLocaleString('en-MY')} rebate`) : '',
    (p.gifts || []).length ? (ms ? `${p.gifts.length} hadiah` : `${p.gifts.length} gift${p.gifts.length > 1 ? 's' : ''}`) : '',
    p.text, p.price ? `${ms ? 'dari' : 'from'} RM ${Math.round(p.price).toLocaleString('en-MY')}` : ''].filter(Boolean).join(' · ');
};

// "38 km · about 45 min" (the seller's estimate).
export const deliveryLine = (it, lang = 'en') => `${it.km} km${it.min ? ` · ${isMs(lang) ? 'kira-kira' : 'about'} ${it.min >= 90 ? `${Math.floor(it.min / 60)} ${isMs(lang) ? 'j' : 'h'} ${it.min % 60 ? `${it.min % 60} min` : ''}`.trim() : `${it.min} min`}` : ''}`;

// The sections to show, in the seller's order, minus the ones they switched off and the ones with nothing to show.
export function visibleSections(site, has, today = myToday()) {
  const s = cleanSite(site);
  const filled = {
    promos: publicPromos(s, today).length > 0,
    models: !!has.models,
    cars: !!has.cars,
    calculator: !!has.calculator,
    delivery: s.delivery.items.length > 0,
    handover: s.handover.length > 0 || !!has.photos,
    steps: s.steps.length > 0,
    book: !!has.book,
    faq: s.faq.length > 0,
  };
  return s.order.filter((id) => !s.off.includes(id) && filled[id]);
}

export function siteErrorText(err) {
  const m = String(err?.message || err || '');
  if (/set_my_page_site|does not exist|PGRST202/.test(m)) return 'Saving your page is not available yet. Try again later.';
  if (/page_site_invalid/.test(m)) return 'Something in your page is not valid. Check the dates and numbers.';
  if (/not_a_seller|not_premium|not_signed_in/.test(m)) return 'Sign in again and retry. These sections are for Drive pages.';
  if (!m || /failed to fetch|networkerror|load failed|network request failed|timed? ?out|aborted/i.test(m)) {
    return "Couldn't reach our server. Check your connection and try again.";
  }
  if (/jwt|refresh token/i.test(m)) return 'Your sign-in ran out. Sign in again and retry.';
  return `Couldn't save: ${m}`;
}

// Lay sections out in rows: a full section is a row of its own, half sections go two to a
// row, and a half section with no half neighbour stays alone (the page caps it at half
// the width, so it never stretches). items = [{ id, span: 'full' | 'half', ... }].
export function flowRows(items) {
  const rows = [];
  let open = null;
  for (const it of items || []) {
    if (it.span === 'half') {
      if (open) { open.push(it); rows.push(open); open = null; } else open = [it];
    } else {
      if (open) { rows.push(open); open = null; }
      rows.push([it]);
    }
  }
  if (open) rows.push(open);
  return rows;
}

// Owner-only SAMPLE content (owner, 2026-11-26: "add dummy data so I can see it"). When the seller
// looks at their OWN page, an empty section is filled with example rows so they can see what it
// would look like. Never shown to anyone else and never saved: the database stays as typed.
// `models` = names of the seller's own model cards (for the promo and best-seller lines).
export const SAMPLE_FAQ = [
  { q: 'Can I test drive before booking?', a: 'Yes. Book a visit below and I will have the car ready for you.' },
  { q: 'How long does the loan take?', a: 'Usually a few working days after the bank has all your documents. The bank decides.' },
  { q: 'Do you take trade-ins?', a: 'Yes. Bring your car and I will get you a valuation on the spot.' },
];
export function withSampleSite(site, { models = [], today = myToday() } = {}) {
  const s = cleanSite(site);
  const filled = [];
  const out = { ...s };
  const m = models.filter(Boolean);
  if (!s.handover.length) { out.handover = HANDOVER_STARTERS; filled.push('handover'); }
  if (!s.steps.length) { out.steps = STEP_STARTERS.slice(0, 5); filled.push('steps'); }
  if (!s.faq.length) { out.faq = SAMPLE_FAQ; filled.push('faq'); }
  if (!s.delivery.items.length) {
    out.delivery = { base: s.delivery.base || 'Kuala Lumpur', items: [{ town: 'Shah Alam', km: 25, min: 40 }, { town: 'Seremban', km: 65, min: 70 }, { town: 'Ipoh', km: 200, min: 150 }] };
    filled.push('delivery');
  }
  if (!activePromos(s, today).length && m[0]) {
    out.promos = [{ model: m[0], text: 'Sample offer: free tint and a full tank', until: addDays(today, 14) }];
    filled.push('promos');
  }
  if (!s.ranks.length) {
    const ym = (k) => { const d = new Date(`${today}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - k); return d.toISOString().slice(0, 7); };
    out.ranks = [{ m: ym(3), n: 3 }, { m: ym(2), n: 2 }, { m: ym(1), n: 1 }];
    out.rankTitle = s.rankTitle || 'Top salesman, my branch';
    filled.push('ranks');
  }
  if (!s.best && m.length) { out.best = m.slice(0, 2).join(', '); filled.push('best'); }
  return { site: out, filled };
}

// A new-car MODEL card = a listing made from a catalogue model, not a single unit. The advisor's own
// listings come from the car_listings TABLE, which has no `is_model_card` column (only the public view
// computes it), so test the two real columns. Matches the view's own rule.
export function isModelCard(c) {
  return !!c && !!c.new_car_model_id && !c.new_car_unit;
}

// BRAND-DEALS-WIZARD: the end date the wizard pre-fills (an offer must have one). Last day of this month, or of next
// month when fewer than 7 days of this one remain. Always inside PROMO_DAYS_MAX.
const lastOfMonth = (ymd, plus = 0) => {
  const [y, m] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m + plus, 0)).toISOString().slice(0, 10);
};
export const defaultOfferUntil = (today) => {
  const end = lastOfMonth(today);
  const left = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  return left < 7 ? lastOfMonth(today, 1) : end;
};
