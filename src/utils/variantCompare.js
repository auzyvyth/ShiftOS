// Variant comparison on Live: which variants sit side by side and which rows differ.
//
// How it connects:
//   the Live's priced variants of the model on screen (new_car_models, via get_new_car_listing_info)
//     -> buildSheet() here (tests/variantCompare.test.mjs)
//          Proton:       data/protonEquipment.js, full lists typed from the brochures (ticks and crosses)
//          other brands: utils/variantSpecs.js, the saved spec lists (ticks and "not listed")
//     -> components/live/LiveCompare.jsx draws it; LivePresenter prices each column.
//
// Sellers show this to real buyers, so nothing is guessed. A Proton model without a brochure list
// gets no comparison (its saved lists are short and had errors), and a variant the brochure does
// not cover is left out and named. Pure: no React, no Supabase.
import { PROTON_EQUIPMENT } from '../data/protonEquipment.js';
import { specsRows } from './variantSpecs.js';

const key = (s) => String(s || '').trim().toLowerCase();

export const shortName = (variant) => String(variant || '').replace(/^1\.5(TD)?\s+/i, '') || String(variant || '');

// Words every column shares say nothing: "1.5L E", "1.5L V" -> "E", "V".
export function columnNames(variants) {
  const words = variants.map((v) => String(v || '').trim().split(/\s+/));
  let cut = 0;
  while (words.every((w) => w.length > cut + 1 && key(w[cut]) === key(words[0][cut]))) cut += 1;
  return words.map((w) => w.slice(cut).join(' '));
}

function sheetOf(car) {
  const name = Object.keys(PROTON_EQUIPMENT).find((m) => key(m) === key(car?.model));
  return name ? PROTON_EQUIPMENT[name] : null;
}

// `variants` = [{ model_id, variant, price, specs }] for the model on screen.
// null = nothing honest to compare.
export function buildSheet(car, variants) {
  const live = (variants || []).filter((v) => v && Number(v.price) > 0);
  if (key(car?.brand) !== 'proton') return fromSpecs(live);
  const sheet = sheetOf(car);
  if (!sheet) return null;
  const byName = new Map(live.map((v) => [key(v.variant), v]));
  if (!sheet.variants.some((n) => byName.has(key(n)))) return null;

  const cols = [];
  sheet.variants.forEach((name, i) => {
    const v = byName.get(key(name));
    const extra = sheet.extraPrices?.[name];
    if (!v && !extra) return;
    cols.push({
      id: v ? v.model_id : `brochure:${name}`,
      variant: name,
      name: shortName(name),
      price: Number(v ? v.price : extra),
      specs: v?.specs || {},
      index: i,
      // Priced from a switched-off row, or the price is a placeholder: say so on screen.
      confirmed: !!v && !v.specs?.price_status,
    });
  });
  if (cols.length < 2) return null;
  cols.sort((a, b) => a.price - b.price);

  const rows = sheet.rows.map(([group, en, ms, values]) => {
    const picked = cols.map((c) => values[c.index]);
    const differs = new Set(picked.map((x) => JSON.stringify(x))).size > 1;
    return { group, en, ms, values: picked, differs };
  });
  const listed = new Set(sheet.variants.map(key));
  const missing = live.filter((v) => !listed.has(key(v.variant))).map((v) => v.variant);
  const electric = rows.some((r) => r.group === 'Battery');
  return { cols, rows, year: sheet.year, missing, kind: 'brochure', listed: true, electric };
}

// Every brand but Proton: the saved spec lists (utils/variantSpecs.js).
function fromSpecs(live) {
  if (live.length < 2) return null;
  const sorted = [...live].sort((a, b) => Number(a.price) - Number(b.price));
  const { rows, listed } = specsRows(sorted);
  if (!rows.length) return null;
  const names = columnNames(sorted.map((v) => v.variant));
  const cols = sorted.map((v, i) => ({
    id: v.model_id,
    variant: v.variant,
    name: names[i],
    price: Number(v.price),
    specs: v.specs || {},
    confirmed: !v.specs?.price_status,
  }));
  const checked = sorted.map((v) => v.specs?.specs_checked).filter(Boolean).sort()[0] || null;
  return { cols, rows, missing: [], kind: 'specs', listed, checked, electric: sorted.every((v) => v.fuel_type === 'Electric') };
}
