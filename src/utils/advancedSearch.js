// The URL params the advanced search (header dropdown + hero) sets. Kept apart from the panel so
// the buttons can show "3 picked" without downloading the panel itself.
export const ADV_KEYS = [
  'condition', 'brand', 'model', 'variant', 'min_price', 'max_price', 'year_from', 'year_to',
  'mileage_max', 'body_type', 'transmission', 'fuel_type', 'drive', 'colour', 'state', 'area', 'seller_type',
];

// "From" and "to" of one range count once.
const SAME = { max_price: 'min_price', year_to: 'year_from' };

export function advFrom(params) {
  const out = {};
  for (const k of ADV_KEYS) {
    const v = params?.get(k);
    if (v) out[k] = v;
  }
  return out;
}

export function countAdv(values) {
  return new Set(ADV_KEYS.filter((k) => values?.[k]).map((k) => SAME[k] || k)).size;
}
