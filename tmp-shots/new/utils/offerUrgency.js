// OFFER-UNITS (owner 2026-12-21, "build an urgency badge, no pills, just like how she said, limited stock etc"): the one
// urgency line a buyer reads on a seller's brand deal offer, e.g. "Stok terhad: baki 3 unit · Tamat dalam 4 hari".
// A Jetour advisor asked for promo flyers "n limited units"; this is the limited units part, plus the end date said plainly
// when it is close. Nothing here is invented by Drevo: both parts come from what the seller typed.
//
// OFFER-TAGS (owner 2026-12-21, "create some options like limited stocks etc, like rare finds"): the seller also picks ONE
// label from a fixed list (OFFER_TAGS below, the same list as _page_site_ok in migration 20261224c_offer_tags.sql), stored as
// `tag` on the offer row. "Stok terhad" can carry the units-left count ("Stok terhad: baki 3 unit"). A count with no tag reads
// as "Stok terhad" too, so offers saved before the labels keep their line.
//
// Two parts, either may be missing:
//  1. The label (and units left): the seller's own count, typed in the offer sheet (components/offers/OfferSheet.jsx) and updated by her as
//     units sell. Stored on the offer row as `units` (1..UNITS_MAX) + `ua` (the day she last set it). The count is her claim,
//     so when it was set more than STALE_DAYS ago the line also says when ("dikemas kini 18 Dis"), never a hidden guess.
//  2. Ending soon: from the offer's end date (`until`, already required on every offer), only in its last ENDING_DAYS days.
//
// An offer comes in one of two shapes, and both work here (same as utils/offerPrice.js):
//  - the seller's own page_site promo (cleanSite in utils/pageSite.js): { until, tag?, units?, ua? }
//  - a get_deals() row (hooks/useLiveOffers.js):                         { until, tag?, units?, units_at? }
// Where it shows: ModelPicker (seller page price list), PromoBoard (seller page), NewCarListingInfo OfferPriceLine (car page),
// NewCarModelPage (each advisor's offer), DealsPage (offer card + details). Design rule (owner): a plain text line inside the
// offer's existing white bordered box, colour on the text only. No pill, no badge, no tint.
// Pure: no imports, so `npm run test:offerurgency` runs without the project's packages.
export const UNITS_MAX = 99; // must equal the limit in _page_site_ok (migration 20261224b_offer_units.sql)
export const ENDING_DAYS = 7; // "Tamat dalam N hari" shows in the last week only
export const STALE_DAYS = 3; // older count = say the day it was set
// The labels a seller can pick, in the order the offer sheet lists them. Keys are stored; words are shown.
// Professional Malay (owner rule). Must equal the list in _page_site_ok (migration 20261224c_offer_tags.sql).
export const OFFER_TAGS = [
    { key: 'limited', ms: 'Stok terhad', en: 'Limited stock' },
    { key: 'last', ms: 'Unit terakhir', en: 'Last unit' },
    { key: 'rare', ms: 'Jarang ditemui', en: 'Rare find' },
    { key: 'demand', ms: 'Permintaan tinggi', en: 'High demand' },
    { key: 'yearend', ms: 'Tawaran hujung tahun', en: 'Year-end offer' },
];
export const TAG_KEYS = OFFER_TAGS.map((t) => t.key);
export const tagWord = (key, lang = 'en') => { const t = OFFER_TAGS.find((x) => x.key === key); return t ? t[String(lang || '').startsWith('ms') ? 'ms' : 'en'] : ''; };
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
// { label, ending } words for one offer, or null when there is nothing to say. `today` is the Malaysian date (YYYY-MM-DD).
export function urgencyWords(offer, today, lang = 'en') {
    if (!offer || !isDate(today))
        return null;
    // OFFER-NOTE: an ended offer still on show carries no units, label or countdown.
    if (isDate(offer.until) && offer.until < today)
        return null;
    const ms = isMs(lang);
    const n = unitsLeft(offer);
    // The units count belongs to "Stok terhad"; a count with no label is read as that label.
    const tag = TAG_KEYS.includes(offer.tag) ? offer.tag : (n ? 'limited' : '');
    let label = tag ? tagWord(tag, lang) : '';
    if (tag === 'limited' && n) {
        label += ms ? `: baki ${n} unit` : `: ${n} left`;
        const at = offer.ua || offer.units_at;
        if (isDate(at) && days(at, today) > STALE_DAYS)
            label += ms ? ` (dikemas kini ${dayMonth(at, true)})` : ` (updated ${dayMonth(at, false)})`;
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
    return label || ending ? { label, ending } : null;
}
// The two parts as one line: "Stok terhad: baki 3 unit · Tamat dalam 4 hari". '' when there is nothing.
export const urgencyLine = (w) => (w ? [w.label, w.ending].filter(Boolean).join(' · ') : '');
// OFFER-LOOK (owner 2026-12-21: "make sure the status badge ... looks more exclusive and gets more urgency"): the same words
// split into parts, so components/offers/OfferUrgency.jsx can draw the label word in capitals with its own icon, the units
// detail beside it, and the end date apart (red when 1 day or less). Same rules as urgencyWords; null when nothing to say.
//   { tag: 'limited'|'last'|'rare'|'demand'|'yearend'|'', word: 'Stok terhad', detail: 'baki 3 unit (dikemas kini 18 Dis)',
//     ending: 'Tamat dalam 4 hari', daysLeft: 4 | null }
export function urgencyParts(offer, today, lang = 'en') {
    if (!offer || !isDate(today))
        return null;
    if (isDate(offer.until) && offer.until < today)
        return null;
    const ms = isMs(lang);
    const n = unitsLeft(offer);
    const tag = TAG_KEYS.includes(offer.tag) ? offer.tag : (n ? 'limited' : '');
    const word = tag ? tagWord(tag, lang) : '';
    let detail = '';
    if (tag === 'limited' && n) {
        detail = ms ? `baki ${n} unit` : `${n} left`;
        const at = offer.ua || offer.units_at;
        if (isDate(at) && days(at, today) > STALE_DAYS)
            detail += ms ? ` (dikemas kini ${dayMonth(at, true)})` : ` (updated ${dayMonth(at, false)})`;
    }
    const w = urgencyWords(offer, today, lang);
    const daysLeft = isDate(offer.until) ? days(today, offer.until) : null;
    const ending = w?.ending || '';
    return word || ending ? { tag, word, detail, ending, daysLeft: ending ? daysLeft : null } : null;
}
