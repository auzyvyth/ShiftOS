// BRAND-DEALS-DAILY (owner, 2026-12-19: "Later, most-listed"). The brand deals pop-up asks a salesman about ONE model a
// day, and this list says which model comes first: the models the most salesmen list as model cards come first.
// It only ever orders the salesman's OWN model cards, so a Proton advisor is never asked about a Myvi.
// Built from live data on 2026-12-19 (count of sellers with a live model card per model). Ties go alphabetically,
// except Myvi first among Perodua (owner, 2026-12-19: "first day ... we ask for Myvi"). To refresh, rerun:
//   select brand, lower(trim(model)) m, count(distinct dealer_id) from car_listings
//   where new_car_model_id is not null and coalesce(new_car_unit,false)=false and model is not null
//     and status not in ('sold','archived','rejected','pending_approval','private') group by 1,2 order by 3 desc, 1, 2;
// A model not on the list comes after every listed one, in the salesman's own order.
export const DEAL_MODEL_ORDER = [
  // Proton
  'x70', 'e.mas 5', 'e.mas 7 phev', 's70', 'saga', 'x50', 'x90', 'e.mas 7', 's70 rs',
  // Perodua
  'myvi', 'alza', 'axia', 'bezza', 'ativa', 'traz', 'aruz', 'qv-e',
  // Honda
  'city', 'city hatchback', 'hr-v', 'wr-v', 'civic', 'civic type r', 'cr-v', 'prelude',
  // Jetour, Toyota, Jaecoo
  'dashing', 't1', 't2', 't2 i-dm', 'vt9', 'vios', 'j5', 'camry', 'hilux',
];

export const modelKey = (model) => String(model || '').trim().toLowerCase();

const RANK = new Map(DEAL_MODEL_ORDER.map((m, i) => [m, i]));

// The cards in ask order: most-listed model first, then the rest as they came. One card per model.
export function orderForDeals(cards) {
  const seen = new Set();
  const list = [];
  (cards || []).forEach((c, i) => {
    const k = modelKey(c?.model);
    if (!k || seen.has(k)) return;
    seen.add(k);
    list.push({ c, i, r: RANK.has(k) ? RANK.get(k) : Infinity });
  });
  return list.sort((a, b) => (a.r - b.r) || (a.i - b.i)).map((x) => x.c);
}
