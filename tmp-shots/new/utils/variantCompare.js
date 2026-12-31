// Variant comparison on Live: which variants sit side by side and which rows differ.
//
// How it connects:
//   data/protonEquipment.js (equipment per variant, from Proton's brochures)
//     + the Live's priced variants of the model on screen (new_car_models, via get_new_car_listing_info)
//     -> buildSheet() here (tests/variantCompare.test.mjs)
//     -> components/live/LiveCompare.jsx draws it; LivePresenter prices each column.
//
// Sellers show this to real buyers, so: a model without a brochure list here gets no comparison,
// and a variant the brochure does not cover is left out (and named), never guessed.
// Pure: no React, no Supabase.
import { PROTON_EQUIPMENT } from '../data/protonEquipment.js';
const key = (s) => String(s || '').trim().toLowerCase();
export const shortName = (variant) => String(variant || '').replace(/^1\.5(TD)?\s+/i, '') || String(variant || '');
function sheetOf(car) {
    if (key(car?.brand) !== 'proton')
        return null;
    const name = Object.keys(PROTON_EQUIPMENT).find((m) => key(m) === key(car?.model));
    return name ? PROTON_EQUIPMENT[name] : null;
}
// `variants` = [{ model_id, variant, price, specs }] for the model on screen.
// null = nothing honest to compare.
export function buildSheet(car, variants) {
    const sheet = sheetOf(car);
    if (!sheet)
        return null;
    const live = (variants || []).filter((v) => v && Number(v.price) > 0);
    const byName = new Map(live.map((v) => [key(v.variant), v]));
    if (!sheet.variants.some((n) => byName.has(key(n))))
        return null;
    const cols = [];
    sheet.variants.forEach((name, i) => {
        const v = byName.get(key(name));
        const extra = sheet.extraPrices?.[name];
        if (!v && !extra)
            return;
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
    if (cols.length < 2)
        return null;
    cols.sort((a, b) => a.price - b.price);
    const rows = sheet.rows.map(([group, en, ms, values]) => {
        const picked = cols.map((c) => values[c.index]);
        const differs = new Set(picked.map((x) => JSON.stringify(x))).size > 1;
        return { group, en, ms, values: picked, differs };
    });
    const listed = new Set(sheet.variants.map(key));
    return { cols, rows, year: sheet.year, missing: live.filter((v) => !listed.has(key(v.variant))).map((v) => v.variant) };
}
