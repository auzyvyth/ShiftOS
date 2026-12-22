// REBATE-CONFIRM (owner 2026-12-21): "create a confirmation gate if it's higher than 10,000". A seller typed RM98,000 on a
// Hyundai Staria (lowest official price RM179,888) and it saved. Now any rebate ABOVE RM10,000 stops at a "Semak semula
// jumlah rebat ini" step (components/offers/RebateConfirm.jsx) before it is written. Client-side only: the DB check
// (_page_site_ok) still accepts 1..REBATE_MAX, and the seller can still save a big rebate after pressing Sahkan.
//
// Where it connects:
//   OfferSheet.jsx  (one model, same-for-all or per variant `vr`)  -> bigRebates({ rebate, vr }, variants)
//   OfferWizard.jsx (the daily pop-up, one model or "same offer for all") -> bigRebates({ rebate }, variants) per model
//   `variants` is the model's priced list from useNewCarInfos (newcar/NewCarListingInfo.jsx), cheapest first.
// Pure functions only, so tests/rebateCheck.test.mjs can run them without React.
//
// REBATE-PER-VARIANT (owner 2026-12-21, "make sure this does not happen next time"): that RM98,000 was real for ONE Staria
// variant only. So a SAME-FOR-ALL rebate above RM10,000 on a model with two or more priced variants now carries `all` =
// how many variants it would cover, and the same confirm step leads with "Tetapkan ikut varian" (set it per variant).
// "Ya, sama untuk semua varian" still saves it, but only when pressed. The buyer side has its own guard
// (utils/offerPrice.js netAfter: no "Serendah" price from a same-for-all rebate above 30% of a variant's price).

export const REBATE_CONFIRM_OVER = 10000; // RM; a rebate strictly above this asks first

// The model's lowest official price, or null when the variants have not loaded (the step still shows, without a price).
export const lowestPrice = (variants) => {
  const prices = (variants || []).map((v) => Number(v?.price)).filter((n) => n > 0);
  return prices.length ? Math.min(...prices) : null;
};

// One row for the confirm step: what was typed, the price it comes off, what is left, and the share of the price.
const line = (label, amount, price) => ({
  label, amount, price,
  after: price ? Math.max(0, price - amount) : null,
  pct: price ? Math.round((amount / price) * 100) : null,
});

// The rebates in one offer that need the seller's second look, [] when none.
// - Same for all (`vr` empty): one row against the model's LOWEST price (the case where a typo hurts most).
// - Per variant (`vr` = { model_id: amount }): one row per variant above the line, against THAT variant's price.
// `label` is the variant name (per variant) or '' (same for all); the caller adds the model name.
export function bigRebates({ rebate, vr } = {}, variants = []) {
  const map = vr && typeof vr === 'object' ? vr : null;
  if (map && Object.keys(map).length) {
    return Object.entries(map)
      .map(([id, a]) => [id, Number(a)])
      .filter(([, a]) => a > REBATE_CONFIRM_OVER)
      .map(([id, a]) => {
        const v = (variants || []).find((x) => x?.model_id === id);
        return line(v?.variant || '', a, Number(v?.price) > 0 ? Number(v.price) : null);
      });
  }
  const n = Number(rebate);
  if (!(n > REBATE_CONFIRM_OVER)) return [];
  const all = pricedCount(variants);
  return [{ ...line('', n, lowestPrice(variants)), ...(all >= 2 ? { all } : {}) }];
}

// How many of the model's variants have an official price (the ones a same-for-all rebate would show on).
export const pricedCount = (variants) => (variants || []).filter((v) => Number(v?.price) > 0).length;

// True when the confirm rows hold a same-for-all rebate that would cover two or more variants (the per-variant ask).
export const spreadsAll = (rows) => (rows || []).some((r) => r && r.all >= 2);
