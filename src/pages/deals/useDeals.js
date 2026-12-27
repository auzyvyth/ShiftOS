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
import { GIFTS } from "../../components/offers/offerIcons";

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

// What a set of offers gives, read from the rows themselves (never a typed figure): the highest dealer rebate
// (an offer's `rebate` is already the seller's "up to" amount) and every gift any of them lists, in the fixed order.
function offerFacts(deals) {
  const has = new Set(deals.flatMap((d) => d.gifts || []));
  return {
    rebate: deals.reduce((n, d) => Math.max(n, Number(d.rebate) || 0), 0) || null,
    gifts: GIFTS.map((g) => g.key).filter((k) => has.has(k)),
  };
}

// Terms behind one figure that the offer row has no field for. Each entry holds only while that exact figure and end
// date stand, so a changed or renewed offer drops it. Staria: Hyundai Malaysia's year-end page (read 26 Dec 2026)
// gives RM98,000 for the 2025-make 7-seater Prestige and counts trade-in support.
const REBATE_TERMS = { "Hyundai|Staria|98000|2026-12-31": "2025 units, incl. trade-in support" };
export const rebateTerms = (d) => REBATE_TERMS[`${d.brand}|${d.model}|${Number(d.rebate)}|${d.until}`] || null;

// When only some versions of a model get its top rebate (VARIANT-REBATES offers): which version, and the most any
// other version gets (owner 2026-12-26: say which one, "up to" alone is not enough). null = not tied to a version.
// `deals` must all be the same model's.
export function rebateVersion(deals, rebate) {
  if (!rebate) return null;
  const at = deals.filter((d) => Number(d.rebate) === rebate);
  if (!at.length || at.some((d) => !Array.isArray(d.variants))) return null;
  const rows = (d) => d.variants.filter((v) => v && v.variant);
  const top = new Set(at.flatMap(rows).filter((v) => Number(v.rebate) === rebate).map((v) => v.variant));
  const rest = at.flatMap(rows).filter((v) => !top.has(v.variant));
  if (!top.size || !rest.length) return null;
  const others = deals.reduce((n, d) => Math.max(n, ...(Array.isArray(d.variants)
    ? rows(d).filter((v) => !top.has(v.variant)).map((v) => Number(v.rebate) || 0)
    : [Number(d.rebate) || 0])), 0);
  const name = top.size === 1 ? [...top][0] : `${top.size} versions`;
  const terms = at.map(rebateTerms).find(Boolean);
  return { label: terms ? `${name}, ${terms}` : name, others: others || null };
}

// The models of one brand that have offers, with their count, photo, "from" price, top rebate and gifts.
export function dealModels(s, brand) {
  const by = new Map();
  for (const d of s?.deals || []) {
    if (d.brand !== brand) continue;
    if (!by.has(d.model)) by.set(d.model, []);
    by.get(d.model).push(d);
  }
  return [...by.entries()].map(([model, deals]) => ({
    model, count: deals.length,
    ...offerFacts(deals),
    version: rebateVersion(deals, offerFacts(deals).rebate),
    photo: s.photos.get(`${brand}|${model}`) || null,
    from: s.from.get(`${brand}|${model}`) || null,
  }));
}

const byOffers = (a, b) => b.count - a.count || (b.rebate || 0) - (a.rebate || 0) || a.model.localeCompare(b.model);

// Every model with offers, across brands, most offers first and then the bigger rebate (the home banner).
export const dealTopModels = (s) =>
  dealBrands(s?.deals).flatMap((brand) => dealModels(s, brand).map((m) => ({ ...m, brand }))).sort(byOffers);

// The home page's model list: the brands take turns (each brand's best model, then each brand's second), so one
// brand with big rebates cannot fill the whole list.
export function dealHomeModels(s, max = 8) {
  const lists = dealBrands(s?.deals).map((brand) => dealModels(s, brand).map((m) => ({ ...m, brand })).sort(byOffers));
  const out = [];
  for (let i = 0; out.length < max && lists.some((l) => l[i]); i += 1) {
    for (const l of lists) if (l[i] && out.length < max) out.push(l[i]);
  }
  return out;
}

// One brand card per brand with offers: counts, the official "from" price, and the brand's biggest rebate with
// the model it is on. The card shows THAT model's cut-out when we have one (same colour as the marketplace
// brand card, FEATURE_THEMES), so the car and the figure always belong together. `ends` is set only when
// every offer of the brand ends on the same day.
export function dealBrandCards(s) {
  return dealBrands(s?.deals).map((brand) => {
    const models = dealModels(s, brand);
    const deals = (s.deals || []).filter((d) => d.brand === brand);
    const froms = models.map((m) => m.from).filter(Boolean);
    const ranked = models.slice().sort((a, b) => (b.rebate || 0) - (a.rebate || 0) || b.count - a.count);
    const pick = FEATURE_PHOTOS[brand];
    const pickUrl = pick ? pick.url || `${SUPABASE_URL}/storage/v1/object/public/car-images/${pick.path}` : null;
    // A coloured card takes a cut-out only: a plain photo would sit on it as a rectangle.
    const hero = ranked.find((m) => (pick && m.model === pick.model) || isSeeThroughPhoto(m.photo));
    const usePick = !!pick && (!hero || hero.model === pick.model);
    const best = ranked[0]?.rebate ? ranked[0] : null;
    const ends = new Set(deals.map((d) => d.until));
    return {
      brand,
      offers: deals.length,
      models: models.length,
      from: froms.length ? Math.min(...froms) : null,
      best: best ? { model: best.model, rebate: best.rebate, version: best.version } : null,
      gifts: offerFacts(deals).gifts,
      ends: ends.size === 1 ? [...ends][0] : null,
      photo: usePick ? pickUrl : hero?.photo || null,
      photoModel: usePick ? pick.model : hero?.model || null,
      flip: usePick && !!pick.flip,
      theme: FEATURE_THEMES[brand] || DEFAULT_THEME,
    };
  }).sort((a, b) => b.offers - a.offers || b.models - a.models || a.brand.localeCompare(b.brand));
}
