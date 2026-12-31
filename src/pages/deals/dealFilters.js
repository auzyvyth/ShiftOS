// The filters on /deals: brand, price band and order. Shared by the everyday page (DealsPage.jsx) and the
// festive one (components/season/FestiveDeals.jsx), so both narrow the list the same way.
// The price is the model's official Peninsular "from" price (useDeals).
import { dealBrands, dealModels } from './useDeals';

export const PRICE_BANDS = [
  { key: 'all', max: Infinity, min: 0 },
  { key: 'under60', min: 0, max: 60000 },
  { key: '60to120', min: 60000, max: 120000 },
  { key: 'over120', min: 120000, max: Infinity },
];

export const BAND_LABEL = {
  en: { all: 'All prices', under60: 'Under RM60k', '60to120': 'RM60k to 120k', over120: 'Over RM120k' },
  ms: { all: 'Semua harga', under60: 'Bawah RM60k', '60to120': 'RM60k–120k', over120: 'Atas RM120k' },
};

// Every model with offers. Brands take turns (each brand's biggest first), so one brand cannot fill the top.
export function allDealModels(s) {
  const lists = dealBrands(s?.deals).map((brand) => dealModels(s, brand).map((m) => ({ ...m, brand }))
    .sort((a, b) => b.count - a.count || (b.rebate || 0) - (a.rebate || 0)));
  const out = [];
  for (let i = 0; lists.some((l) => l[i]); i += 1) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

// sort: null (as given) | 'rebate' (biggest first) | 'price' (cheapest first). A model with no price on file
// shows under "all prices" only.
export function filterModels(models, { brand, band = 'all', sort = null }) {
  const b = PRICE_BANDS.find((x) => x.key === band) || PRICE_BANDS[0];
  const out = models.filter((m) => (!brand || m.brand === brand)
    && (b.key === 'all' || (m.from != null && m.from >= b.min && (m.from < b.max))));
  if (sort === 'rebate') out.sort((x, y) => (y.rebate || 0) - (x.rebate || 0));
  if (sort === 'price') out.sort((x, y) => (x.from ?? Infinity) - (y.from ?? Infinity));
  return out;
}
