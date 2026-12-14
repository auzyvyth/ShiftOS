// "Explore your favourite brand" cards on the marketplace home (BRAND-FEATURE, owner 2026-12-09).
// One card per new-car brand that has a LIVE advisor card, ranked by how many advisors sell it
// (our sellers decide the order, never a payment). Every number is counted from the rows:
// advisors = distinct sellers (assigned rep, else the dealer / self-owned seller), models =
// distinct models with a card, from = the cheapest card price. Never a typed number.
import { NEW_CAR_BRANDS } from "./newCars.js";

// The photo per brand is the OWNER'S pick from the console catalogue (new_car_model_media /
// new_car_colours), as a path under the car-images bucket. `flip` mirrors it so every car faces
// left (owner, 2026-12-09). A brand missing here falls back to its cheapest live card's photo.
const CATALOGUE = "d34d145d-ccd1-4a07-b14b-43db42a20a56/new-car-models/";
export const FEATURE_PHOTOS = {
  Proton: { model: "S70 RS", path: CATALOGUE + "1796739300630-44jax6e85b3-fit.webp", flip: true },
  Perodua: { model: "Myvi", path: CATALOGUE + "1795792523226-t2xw12v4zqh-fit.webp" },
  Honda: { model: "CR-V", path: CATALOGUE + "1795666678070-u36yp835vbo.webp", flip: true },
  // AI-made catalogue photo (owner's pick until a real one is uploaded in the console).
  Toyota: { model: "Camry", path: CATALOGUE + "ai-toyota-camry-v1.webp" },
  Jaecoo: { model: "J5", url: "/new-cars/jaecoo/j5.webp" },
};

// Card colours, one per brand (owner's mockup). `light` = dark words on a light card.
export const FEATURE_THEMES = {
  Proton: { bg: "linear-gradient(135deg,#0b2a6b 0%,#1d4ed8 45%,#5b8fd9 100%)" },
  Perodua: { bg: "linear-gradient(135deg,#0b3d3a 0%,#0f766e 45%,#4aa79a 100%)" },
  Honda: { bg: "linear-gradient(135deg,#5b0a12 0%,#b91c1c 50%,#e25555 100%)" },
  Toyota: { bg: "linear-gradient(135deg,#dbe7f5 0%,#eef3fa 50%,#c9d8ec 100%)", light: true },
  Jaecoo: { bg: "linear-gradient(135deg,#1e293b 0%,#334155 50%,#64748b 100%)", wordmark: true },
  BYD: { bg: "linear-gradient(135deg,#0c2d5a 0%,#1e40af 50%,#60a5fa 100%)", wordmark: true },
};
export const DEFAULT_THEME = { bg: "linear-gradient(135deg,#1f2937 0%,#374151 50%,#6b7280 100%)" };

export function brandFeatureCards(rows, storageBase = "") {
  const by = new Map();
  for (const r of rows || []) {
    const brand = NEW_CAR_BRANDS.find((b) => b.toLowerCase() === String(r.brand || "").toLowerCase());
    if (!brand || !r.model) continue;
    const seller = r.assigned_to || r.dealer_id;
    if (!by.has(brand)) by.set(brand, { sellers: new Set(), models: new Set(), from: null, cheapPhoto: null });
    const b = by.get(brand);
    if (seller) b.sellers.add(seller);
    b.models.add(r.model);
    const p = Number(r.selling_price) > 0 ? Number(r.selling_price) : null;
    const photo = Array.isArray(r.images) ? r.images[0] || null : null;
    if (p && (b.from == null || p < b.from)) { b.from = p; if (photo) b.cheapPhoto = photo; }
    if (!b.cheapPhoto && photo) b.cheapPhoto = photo;
  }
  return [...by.entries()]
    .filter(([, b]) => b.sellers.size > 0)
    .map(([brand, b]) => {
      const pick = FEATURE_PHOTOS[brand];
      const photo = pick ? (pick.url || `${storageBase}/storage/v1/object/public/car-images/${pick.path}`) : b.cheapPhoto;
      return {
        brand,
        advisors: b.sellers.size,
        models: b.models.size,
        from: b.from,
        photo,
        photoModel: pick?.model || null,
        flip: !!pick?.flip,
        theme: FEATURE_THEMES[brand] || DEFAULT_THEME,
      };
    })
    .sort((a, b) => b.advisors - a.advisors || b.models - a.models || a.brand.localeCompare(b.brand));
}

// Rows of 3 on a wide screen; a short last row's cards widen to fill it (6-column grid).
export function featureSpans(n) {
  const spans = [];
  for (let i = 0; i < n; i += 3) {
    const inRow = Math.min(3, n - i);
    for (let j = 0; j < inRow; j++) spans.push(6 / inRow);
  }
  return spans;
}
