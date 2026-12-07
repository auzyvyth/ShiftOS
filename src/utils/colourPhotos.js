// Per-colour photos of a new-car model (IDEA-55, owner 2026-12-07). One photo per colour, same angle
// (front three-quarter, facing left), stored on new_car_model_media.colour_images as
// { "<colour name>": "<photo url>" }. The NAME is the key, exactly as the brand lists it in
// new_car_models.specs.colours; matching ignores case, spaces and punctuation.
// A colour with no photo here keeps the model's normal photo: never a faked colour.

export const MAX_COLOUR_PHOTOS = 12;

export const colourSlug = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const isUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);

// Anything the database hands back -> a clean { name: url } (bad rows dropped).
export function cleanColourImages(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out = {};
  for (const [k, u] of Object.entries(v)) {
    if (String(k).trim() && isUrl(u)) out[String(k).trim()] = u;
    if (Object.keys(out).length >= MAX_COLOUR_PHOTOS) break;
  }
  return out;
}

// The photo for the colour a viewer picked, or null.
export function colourPhotoFor(map, colour) {
  const want = colourSlug(colour);
  if (!want || !map) return null;
  for (const [k, u] of Object.entries(map)) if (colourSlug(k) === want && isUrl(u)) return u;
  return null;
}

// Every colour the brand lists for a model (union over its variants, first-seen order).
export function modelColourNames(variantRows) {
  const seen = new Set();
  const out = [];
  for (const r of Array.isArray(variantRows) ? variantRows : []) {
    const list = Array.isArray(r?.specs?.colours) ? r.specs.colours : [];
    for (const c of list) {
      const name = typeof c === 'string' ? c.trim() : '';
      const s = colourSlug(name);
      if (name && !seen.has(s)) { seen.add(s); out.push(name); }
    }
  }
  return out;
}

// "proton-x70_Armour Silver.png" -> "Armour Silver". The colour whose words appear in the file name
// as whole words; with two matches the longer name wins ("jet-grey" over "grey"). null = no match.
export function matchColourFile(fileName, colours) {
  const base = String(fileName || '').replace(/\.[a-z0-9]{2,5}$/i, '');
  const hay = `-${colourSlug(base)}-`;
  let best = null;
  for (const c of Array.isArray(colours) ? colours : []) {
    const s = colourSlug(c);
    if (s && hay.includes(`-${s}-`) && (!best || s.length > colourSlug(best).length)) best = c;
  }
  return best;
}
