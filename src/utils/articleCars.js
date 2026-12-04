// Which real cars an article shows next to its calculator. Pure, so it is tested
// without the database (npm run test:articlecars).
//
// Rules (all of them are about not showing something untrue or useless):
//  - needs a slug (the link), a price above 0 and a photo: a card with none of those is a dead end
//  - one car per brand + model, so four Vellfires are not the whole strip
//  - not older than MAX_AGE years: the calculator offers up to 9 years, and banks usually
//    stop a loan when the car would be about 15 at the end (see tenuresFor, liveMaths.js)
//  - input is already newest-first; the order is kept
export const MAX_AGE = 6;

export function pickVariedCars(rows, { max = 4, year = new Date().getFullYear() } = {}) {
  const seen = new Set();
  const out = [];
  for (const r of rows || []) {
    const price = Number(r.selling_price);
    const photo = Array.isArray(r.images) ? r.images.find(Boolean) : null;
    if (!r.slug || !(price > 0) || !photo) continue;
    if (r.year && year - Number(r.year) > MAX_AGE) continue;
    const key = `${r.brand}|${r.model}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: r.id, slug: r.slug, brand: r.brand, model: r.model, year: r.year, price, photo });
    if (out.length >= max) break;
  }
  return out;
}
