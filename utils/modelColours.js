// Colour palette + colour extras for a new-car model (COLOUR-1, owner 2026-12-05).
// Rows come from new_car_colours (migration 20261205b): colour, surcharge (0 = standard),
// applies_to (null = every variant, else exact variant names). OUR table is the default;
// a seller's own typed extra (kept on their device, like a rebate) wins for that colour.
// A model with no rows has no palette at all: never an invented price, never RM 0.
export const COLOUR_EXTRAS_KEY = 'xd_live_colour_extras';
// Rows that apply to one variant, in the table's order.
export function coloursFor(rows, variantName) {
    const list = Array.isArray(rows) ? rows : [];
    return list
        .filter((r) => r && r.colour && (r.is_active !== false))
        .filter((r) => !Array.isArray(r.applies_to) || r.applies_to.length === 0 || (variantName && r.applies_to.includes(variantName)))
        .slice()
        .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
}
// Live (owner, 2026-12-08): when ANY colour of the model has its own photo, drop the colours that have none,
// since picking one could only show the cover photo (another colour). No photos at all = every colour stays.
export function withPhotoOnly(rows) {
    const list = Array.isArray(rows) ? rows : [];
    return list.some((r) => r && r.image_url) ? list.filter((r) => r && r.image_url) : list;
}
export const colourKey = (r) => `${r.brand}|${r.model}|${r.colour}`;
// The extra for a colour: the seller's typed number when there is one, else ours.
// overrides = { [colourKey]: number | string }. A blank or non-number falls back to ours.
export function colourExtra(row, overrides) {
    if (!row)
        return 0;
    const typed = overrides?.[colourKey(row)];
    if (typed !== undefined && typed !== null && String(typed).trim() !== '' && Number.isFinite(Number(typed))) {
        return Math.min(20000, Math.max(0, Math.round(Number(typed))));
    }
    return Math.max(0, Math.round(Number(row.surcharge) || 0));
}
// A drawn dot for the palette. The NAME is the truth; the dot is an approximation from
// the colour's words, unless the table carries an exact hex.
const WORDS = [
    [/two-tone/, 'linear-gradient(135deg,#b3131b 55%,#14161a 55%)'],
    [/white|frost|championship/, '#f1f1ee'],
    [/red|ignite|rallye|blazing/, '#b3131b'],
    [/black/, '#15171a'],
    [/blue/, '#2f5d8a'],
    [/orange/, '#e0701f'],
    [/aqua|topaz/, '#2f8f94'],
    [/diamond|silver/, '#c4c8cc'],
    [/gr[ae]y/, '#7b8086'],
];
export function swatchFor(name, hex) {
    if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex))
        return hex;
    const n = String(name || '').toLowerCase();
    for (const [re, css] of WORDS)
        if (re.test(n))
            return css;
    return '#9aa0a6';
}
export function loadColourExtras() {
    try {
        const v = JSON.parse(window.localStorage.getItem(COLOUR_EXTRAS_KEY) || '{}');
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    }
    catch {
        return {};
    }
}
export function saveColourExtras(map) {
    try {
        const keep = Object.fromEntries(Object.entries(map || {}).filter(([, v]) => String(v).trim() !== ''));
        window.localStorage.setItem(COLOUR_EXTRAS_KEY, JSON.stringify(keep));
    }
    catch { /* storage blocked */ }
}
// COLOUR-PHOTO on the buyer pages (owner, 2026-12-08): the model picker on a Premium page, the car page
// and /new-cars/:brand/:model show the colours named on the brand's spec sheet; the photo and exact hex
// come from new_car_colours, matched by NAME (case and spaces ignored). One lookup, used by all three.
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
export function colourRow(rows, name) {
    const n = norm(name);
    if (!n || !Array.isArray(rows))
        return null;
    return rows.find((r) => r && r.is_active !== false && norm(r.colour) === n) || null;
}
// The table's exact hex when it has one, else the caller's drawn guess.
export function colourDot(rows, name, guess) {
    const hex = colourRow(rows, name)?.hex;
    return typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : guess;
}
// The colour's photo, or null.
export const colourPhoto = (rows, name) => colourRow(rows, name)?.image_url || null;
// The gallery with the picked colour's photo first (the same rule as Live). No photo = unchanged.
export function withColourPhoto(images, photo) {
    const list = Array.isArray(images) ? images.filter(Boolean) : [];
    return photo ? [photo, ...list.filter((u) => u !== photo)] : list;
}
