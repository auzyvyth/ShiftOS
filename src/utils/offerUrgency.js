// OFFER-UNITS (owner 2026-12-21, "build an urgency badge, no pills, just like how she said, limited stock etc"): the one
// urgency line a buyer reads on a seller's brand deal offer, e.g. "Unit terhad: baki 3 unit · Tamat dalam 4 hari".
// A Jetour advisor asked for promo flyers "n limited units"; this is the limited units part, plus the end date said plainly
// when it is close. Nothing here is invented by Drevo: both parts come from what the seller typed.
//
// Two parts, either may be missing:
//  1. Units left: the seller's own count, typed in the offer sheet (components/offers/OfferSheet.jsx) and updated by her as
//     units sell. Stored on the offer row as `units` (1..UNITS_MAX) + `ua` (the day she last set it). The count is her claim,
//     so when it was set more than STALE_DAYS ago the line also says when ("dikemas kini 18 Dis"), never a hidden guess.
//  2. Ending soon: from the offer's end date (`until`, already required on every offer), only in its last ENDING_DAYS days.
//
// An offer comes in one of two shapes, and both work here (same as utils/offerPrice.js):
//  - the seller's own page_site promo (cleanSite in utils/pageSite.js): { until, units?, ua? }
//  - a get_deals() row (hooks/useLiveOffers.js):                         { until, units?, units_at? }
// Where it shows: ModelPicker (seller page price list), PromoBoard (seller page), NewCarListingInfo OfferPriceLine (car page),
// NewCarModelPage (each advisor's offer), DealsPage (offer card + details). Design rule (owner): a plain text line inside the
// offer's existing white bordered box, colour on the text only. No pill, no badge, no tint.
// Pure: no imports, so `npm run test:offerurgency` runs without the project's packages.

export const UNITS_MAX = 99;     // must equal the limit in _page_site_ok (migration 20261224b_offer_units.sql)
export const ENDING_DAYS = 7;    // "Tamat dalam N hari" shows in the last week only
export const STALE_DAYS = 3;     // older count = say the day it was set

const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const days = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const isMs = (lang) => String(lang || '').startsWith('ms');
const MONTHS_MS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayMonth = (ymd, ms) => { const d = new Date(`${ymd}T00:00:00Z`); return `${d.getUTCDate()} ${(ms ? MONTHS_MS : MONTHS_EN)[d.getUTCMonth()]}`; };

// The seller's unit count, 0 = none set.
export function unitsLeft(offer) {
  const n = Number(offer?.units);
  return Number.isInteger(n) && n >= 1 && n <= UNITS_MAX ? n : 0;
}

// { units, ending } words for one offer, or null when there is nothing to say. `today` is the Malaysian date (YYYY-MM-DD).
export function urgencyWords(offer, today, lang = 'en') {
  if (!offer || !isDate(today)) return null;
  const ms = isMs(lang);
  let units = '';
  const n = unitsLeft(offer);
  if (n) {
    units = ms ? `Unit terhad: baki ${n} unit` : `Limited units: ${n} left`;
    const at = offer.ua || offer.units_at;
    if (isDate(at) && days(at, today) > STALE_DAYS) units += ms ? ` (dikemas kini ${dayMonth(at, true)})` : ` (updated ${dayMonth(at, false)})`;
  }
  let ending = '';
  if (isDate(offer.until)) {
    const left = days(today, offer.until);
    if (left >= 0 && left <= ENDING_DAYS) {
      ending = left === 0 ? (ms ? 'Tamat hari ini' : 'Ends today')
        : left === 1 ? (ms ? 'Tamat esok' : 'Ends tomorrow')
          : (ms ? `Tamat dalam ${left} hari` : `Ends in ${left} days`);
    }
  }
  return units || ending ? { units, ending } : null;
}

// The two parts as one line: "Unit terhad: baki 3 unit · Tamat dalam 4 hari". '' when there is nothing.
export const urgencyLine = (w) => (w ? [w.units, w.ending].filter(Boolean).join(' · ') : '');
