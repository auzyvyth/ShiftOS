// OFFERS-1 (IDEA-64): the data behind /deals. ONE read of every live offer (get_deals: Premium
// sellers only, offers not past their end date, checked in the database) plus the platform's model
// photos and Peninsular "from" prices. Read once per visit and shared by the three screens, so
// moving between Home, Browse and Deals costs no request. publicClient: a public page never waits
// on a login (see CLAUDE.md "A failed storefront lookup").
import { useEffect, useState } from "react";
import { publicClient, SUPABASE_URL } from "../../supabaseClient";
import { NEW_CAR_BRANDS } from "../../utils/newCars";
import { FEATURE_PHOTOS, FEATURE_THEMES, DEFAULT_THEME } from "../../utils/brandFeature";
import { isSeeThroughPhoto } from "../../utils/img";
import { loadLiveOffers } from "../../hooks/useLiveOffers";

let cache = null;
let inflight = null;

function load() {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = Promise.all([
    loadLiveOffers(), // shared with the car page and the model page (OFFER-PRICE): one get_deals read per visit
    publicClient.from("new_car_model_media").select("brand,model,images"),
    publicClient.from("new_car_models").select("brand,model,price_peninsular").eq("is_active", true),
  ]).then(([d, media, prices]) => {
    const photos = new Map();
    for (const m of media.data || []) if (Array.isArray(m.images) && m.images[0]) photos.set(`${m.brand}|${m.model}`, m.images[0]);
    const from = new Map();
    for (const p of prices.data || []) {
      const k = `${p.brand}|${p.model}`;
      const n = Number(p.price_peninsular);
      if (n > 0 && (!from.has(k) || n < from.get(k))) from.set(k, n);
    }
    const out = { deals: d.error ? [] : d.data || [], photos, from, error: !!d.error };
    if (!d.error) cache = out;
    return out;
  }).finally(() => { inflight = null; });
  return inflight;
}

export function useDeals() {
  const [state, setState] = useState(cache);
  useEffect(() => {
    let alive = true;
    load().then((s) => { if (alive) setState(s); }).catch(() => { if (alive) setState({ deals: [], photos: new Map(), from: new Map(), error: true }); });
    return () => { alive = false; };
  }, []);
  return state;
}

// Brands that have at least one live offer, in the platform's brand order.
export const dealBrands = (deals) => NEW_CAR_BRANDS.filter((b) => (deals || []).some((d) => d.brand === b));

// The models of one brand that have offers, with their count, photo and "from" price.
export function dealModels(s, brand) {
  const by = new Map();
  for (const d of s?.deals || []) {
    if (d.brand !== brand) continue;
    by.set(d.model, (by.get(d.model) || 0) + 1);
  }
  return [...by.entries()].map(([model, count]) => ({
    model, count,
    photo: s.photos.get(`${brand}|${model}`) || null,
    from: s.from.get(`${brand}|${model}`) || null,
  }));
}

// Every model with offers, across brands, most offers first (the home page's "Popular models").
export const dealTopModels = (s) =>
  dealBrands(s?.deals).flatMap((brand) => dealModels(s, brand).map((m) => ({ ...m, brand })))
    .sort((a, b) => b.count - a.count || a.model.localeCompare(b.model));

// One brand card per brand with offers, in the marketplace brand strip's look (BrandCard). Same
// photo and colour as the marketplace card (FEATURE_PHOTOS / FEATURE_THEMES); counts are offers and
// models with an offer; "from" = the cheapest of those models on the official price list.
export function dealBrandCards(s) {
  return dealBrands(s?.deals).map((brand) => {
    const models = dealModels(s, brand);
    const froms = models.map((m) => m.from).filter(Boolean);
    // A coloured card takes a cut-out only: a plain photo would sit on it as a rectangle.
    const top = models.slice().sort((a, b) => b.count - a.count).find((m) => isSeeThroughPhoto(m.photo));
    const pick = FEATURE_PHOTOS[brand];
    return {
      brand,
      offers: models.reduce((n, m) => n + m.count, 0),
      models: models.length,
      from: froms.length ? Math.min(...froms) : null,
      photo: pick ? pick.url || `${SUPABASE_URL}/storage/v1/object/public/car-images/${pick.path}` : top?.photo || null,
      photoModel: pick ? pick.model : top?.model || null,
      flip: !!pick?.flip,
      theme: FEATURE_THEMES[brand] || DEFAULT_THEME,
    };
  }).sort((a, b) => b.offers - a.offers || b.models - a.models || a.brand.localeCompare(b.brand));
}
