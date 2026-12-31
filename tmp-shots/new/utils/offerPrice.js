// OFFER-PRICE (owner 2026-12-21, "Build the first fix"): a new-car seller's offer shown NEXT TO the official
// list price, on their page's price list (agent/site/ModelPicker.jsx), on their car page (pages/CarDetailPage.jsx)
// and beside them on the brand's model page (pages/NewCarModelPage.jsx). Before this the offer only lived on the
// Promo board, the ticker and /deals, so a buyer reading the price list saw the original price only.
//
// ONE rule, used by all three: the rebate is the seller's own "up to" figure (REBATE-UP-TO), and the price after it
// is the variant's official price minus that rebate, shown as "as low as ... with the full rebate", never a promise
// (not every buyer gets the whole rebate). No rebate, or a rebate that is not below the price = no line at all.
// A same-for-all rebate that is a large share of the price gives no price line either (REBATE-PER-VARIANT, below).
//
// An offer comes in one of two shapes, and both work here:
//  - the seller's own page_site promo (cleanSite in utils/pageSite.js): { rebate, vr?: { "<variant id>": RM } }
//  - a get_deals() row (hooks/useLiveOffers.js):                         { rebate, variants?: [{ id, rebate }] }
// `rebate` is the highest amount; with a per-variant map only the variants listed carry a rebate.
// Variant ids are new_car_models.id, the `model_id` every variant list in the app carries.
// Pure: no imports, so `npm run test:offerprice` runs without the project's packages.
const amount = (v) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n > 0 ? n : 0;
};
// Does the offer set a different rebate per variant?
export const isPerVariant = (offer) => !!offer && ((offer.vr && typeof offer.vr === 'object' && Object.keys(offer.vr).length > 0) || Array.isArray(offer.variants));
// The rebate (RM) for one variant of an offer; 0 = none. With no variant id, the offer's top figure.
export function rebateFor(offer, variantId) {
    if (!offer)
        return 0;
    if (!isPerVariant(offer) || !variantId)
        return amount(offer.rebate);
    const id = String(variantId).toLowerCase();
    if (offer.vr && typeof offer.vr === 'object' && Object.keys(offer.vr).length)
        return amount(offer.vr[id]);
    const row = offer.variants.find((v) => v && String(v.id || '').toLowerCase() === id);
    return amount(row?.rebate);
}
// REBATE-PER-VARIANT (owner 2026-12-21, "make sure this does not happen next time"): a seller once set ONE RM98,000
// rebate on the Hyundai Staria. Hyundai gives that on one variant only, but the same-for-all rebate made the cheapest
// variant read "Serendah RM81,888", a price nobody could get. So a SAME-FOR-ALL rebate only gives a "Serendah" price
// when it is at most this share of that variant's official price; above it, the buyer still reads "Rebat sehingga RM X"
// but no price after it. A per-variant rebate (`vr` / `variants`) always gives its own variant's price: the seller set
// that amount for that exact variant. 30% clears every honest same-for-all offer live on 21 Dec 2026 (highest: Tucson
// RM41,000 = 26% of RM159,800) and stops the Staria case (54%). Also used by pages/deals/DealsPage.jsx (afterRebate).
export const SAME_FOR_ALL_MAX_SHARE = 0.3;
// The price after a rebate, or null when it should not be shown (unknown price, rebate not below it, or a
// same-for-all rebate above SAME_FOR_ALL_MAX_SHARE of this price).
export function netAfter(price, rebate, perVariant = false) {
    const p = amount(price);
    const r = amount(rebate);
    if (!p || !r || r >= p)
        return null;
    if (!perVariant && r > p * SAME_FOR_ALL_MAX_SHARE)
        return null;
    return p - r;
}
// { rebate, net } for one variant at one price, or null when there is nothing honest to show.
// `net` is null when netAfter says so (the rebate line still shows).
export function offerPrice(offer, variantId, price) {
    const rebate = rebateFor(offer, variantId);
    if (!rebate)
        return null;
    return { rebate, net: netAfter(price, rebate, isPerVariant(offer) && !!variantId) };
}
const rm = (v) => `RM ${Math.round(Number(v) || 0).toLocaleString('en-MY')}`;
const isMs = (lang) => String(lang || '').startsWith('ms');
// The two lines, in the page's language. Professional Malay (owner rule): no short forms, no English mixed in.
export function offerWords(o, lang = 'en') {
    if (!o)
        return null;
    const ms = isMs(lang);
    return {
        rebate: ms ? `Rebat sehingga ${rm(o.rebate)}` : `Up to ${rm(o.rebate)} rebate`,
        net: o.net ? (ms ? `Serendah ${rm(o.net)} dengan rebat penuh` : `As low as ${rm(o.net)} with the full rebate`) : '',
    };
}
