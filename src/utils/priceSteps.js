// The showroom's price wheel steps (owner, 2026-12-14: "very detailed, 5,000, 10,000, 20...").
// Every RM5k to RM100k, every RM10k to RM400k (where most cars sit), every RM50k to RM1M, then
// RM1.5M, 2M, 3M. These are the prices a /showroom or /cars link may carry (min_price, max_price).
//
// PRICE_STEPS (components/PriceDrumPicker.jsx) stays the SHORT list: dealer sites build their
// budget cards and dropdowns from it, and 66 options there would be a wall. Every short step is
// also a fine step, so an old link or a dealer-site button still opens the showroom filtered.
const label = (n) => (n >= 1000000 ? `RM ${n / 1000000}M` : `RM ${n / 1000}k`);

function build() {
  const v = [];
  for (let n = 5000; n <= 100000; n += 5000) v.push(n);
  for (let n = 110000; n <= 400000; n += 10000) v.push(n);
  for (let n = 450000; n <= 1000000; n += 50000) v.push(n);
  v.push(1500000, 2000000, 3000000);
  return v;
}

export const PRICE_WHEEL_VALUES = build();
// Same shape as PRICE_STEPS, so sanitizePrice and the labels read either.
export const PRICE_STEPS_FINE = [{ value: '', label: 'Any' }, ...PRICE_WHEEL_VALUES.map((n) => ({ value: String(n), label: label(n) }))];
export const priceStepLabel = label;
