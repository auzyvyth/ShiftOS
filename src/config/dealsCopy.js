// OFFERS-1 (IDEA-64): the words and the grouping of the three /deals pages for everything that is NOT
// the React page: the crawler render (api/og.js) and the sitemap (api/sitemap.js). One file, so a bot
// reads what a buyer reads (the CLAUDE.md "every public page needs a crawler entry" rule).
// The rows are what get_deals() returns (public, no phone number). An offer is the advisor's OWN claim:
// never "best deal" / "real offers" / "Top Deal", never a distance, only numbers that are in the rows.
import { NEW_CAR_BRANDS, slugPart, modelDisplayName, brandFromSlug, rm, fmtDate } from "../utils/newCars.js";

// The fixed gift list, in words. Must hold the same keys as GIFT_KEYS (pageSite.js) and GIFTS
// (components/offers/offerIcons.jsx, `en`); tests/dealsCopy.test.mjs compares all three.
export const GIFT_NAMES = {
  tint: "Tinted glass", dashcam: "Dashcam", fuel: "Full tank", service: "Free service (labour)",
  coating: "Coating", cover: "Car cover", mats: "Floor mats", insurance: "Insurance help",
  roadtax: "Road tax", warranty: "Extended warranty",
};
export const giftName = (k) => GIFT_NAMES[k] || "";

export const DEALS_BASE = "/deals";
export const dealsPath = (brand, model) => `${DEALS_BASE}${brand ? `/${slugPart(brand)}` : ""}${model ? `/${slugPart(model)}` : ""}`;

const usable = (r) => r && r.slug && r.brand && r.model && NEW_CAR_BRANDS.includes(r.brand);

// Brands that have at least one offer (platform brand order), each with its models and counts.
export function groupDeals(rows) {
  const list = (Array.isArray(rows) ? rows : []).filter(usable);
  return NEW_CAR_BRANDS.filter((b) => list.some((r) => r.brand === b)).map((brand) => {
    const by = new Map();
    for (const r of list) if (r.brand === brand) by.set(r.model, (by.get(r.model) || 0) + 1);
    const models = [...by.entries()].map(([model, count]) => ({ model, count, path: dealsPath(brand, model) }))
      .sort((a, b) => b.count - a.count || a.model.localeCompare(b.model));
    return { brand, path: dealsPath(brand), count: models.reduce((n, m) => n + m.count, 0), models };
  });
}

// One model's offers, highest rebate first (the page's default order), then more gifts.
export function offersOf(rows, brand, model) {
  return (Array.isArray(rows) ? rows : []).filter((r) => usable(r) && r.brand === brand && r.model === model)
    .sort((a, b) => (Number(b.rebate) || 0) - (Number(a.rebate) || 0)
      || ((b.gifts || []).length + (b.other ? 1 : 0)) - ((a.gifts || []).length + (a.other ? 1 : 0))
      || String(a.full_name).localeCompare(String(b.full_name)));
}

// A malformed %-escape in the address is "no such page", never an error.
const dec = (s) => { try { return decodeURIComponent(s); } catch { return null; } };

export const resolveDealsPath = (brandSlug, modelSlug, rows) => {
  const bs = brandSlug ? dec(brandSlug) : null;
  const ms = modelSlug ? dec(modelSlug) : null;
  if ((brandSlug && bs == null) || (modelSlug && ms == null)) return null;
  const brand = bs ? brandFromSlug(bs) : null;
  if (brandSlug && !brand) return null;
  const g = groupDeals(rows);
  if (!brand) return { brand: null, model: null, groups: g };
  const grp = g.find((x) => x.brand === brand);
  if (!grp) return null; // a brand with no offers: no page for a bot (the buyer's page says so)
  if (!modelSlug) return { brand, model: null, groups: g, grp };
  const m = grp.models.find((x) => slugPart(x.model) === ms.toLowerCase());
  return m ? { brand, model: m.model, groups: g, grp } : null;
};

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const rebateRange = (offers) => {
  const v = offers.map((o) => Number(o.rebate)).filter((n) => n > 0);
  if (!v.length) return "";
  // Every rebate is a maximum (owner, 2026-12-16): advisors quote "total value up to", which includes trade-in and
  // voucher parts that not every buyer gets.
  const hi = Math.max(...v);
  return v.length === 1 || Math.min(...v) === hi ? ` Rebates up to ${rm(hi)}.` : ` Rebates up to ${rm(hi)}, depending on the advisor.`;
};
const cut = (s, n = 158) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

export const DEALS_REMINDER = "Offers are written by the advisors themselves, not by Drevo. Confirm the offer in writing before you pay anything.";

export function indexCopy(groups) {
  const n = groups.reduce((s, g) => s + g.count, 0);
  return {
    title: "Drevo Deals: compare new car offers | Drevo",
    h1: "Drevo Deals: compare new car offers",
    intro: n
      ? `${plural(n, "offer", "offers")} from sales advisors on ${plural(groups.length, "brand", "brands")}. Same car, same official price: compare the dealer rebate, gifts and end date each advisor offers.`
      : "Offers from sales advisors will be listed here: the dealer rebate, gifts and end date each one offers on the same official price.",
    description: cut(n
      ? `Compare ${plural(n, "offer", "offers")} from sales advisors on new cars in Malaysia. Same car, same official price: see the dealer rebate, gifts and end date each advisor offers.`
      : "Compare what each sales advisor offers on the official new car price in Malaysia: dealer rebate, gifts and end date."),
  };
}

export function brandCopy(brand, grp) {
  return {
    title: `${brand} offers from sales advisors | Drevo`,
    h1: `${brand} offers from sales advisors`,
    intro: `${plural(grp.count, "offer", "offers")} on ${plural(grp.models.length, "model", "models")}. Same official price, so compare the dealer rebate and gifts each advisor offers.`,
    description: cut(`Compare ${plural(grp.count, "offer", "offers")} on ${brand} models from sales advisors in Malaysia: rebate, gifts and end date on the same official price.`),
  };
}

export function modelCopy(brand, model, offers) {
  const name = modelDisplayName(brand, model);
  const gifts = [...new Set(offers.flatMap((o) => (o.gifts || []).map(giftName).filter(Boolean)))].slice(0, 3);
  return {
    title: `${name} offers from sales advisors | Drevo`,
    h1: `${name} offers from sales advisors`,
    intro: `${plural(offers.length, "advisor lists", "advisors list")} an offer on the ${name}.${rebateRange(offers)}${gifts.length ? ` Gifts include ${gifts.join(", ").replace(/, ([^,]*)$/, " and $1")}.` : ""}`,
    description: cut(`${plural(offers.length, "sales advisor lists", "sales advisors list")} an offer on the ${name}.${rebateRange(offers)}${gifts.length ? ` Gifts such as ${gifts.join(", ").replace(/, ([^,]*)$/, " and $1")}.` : ""}`),
  };
}

// Every /deals path that should be in the sitemap (only pages that exist: an offer behind each).
export function dealsSitemapPaths(rows) {
  const g = groupDeals(rows);
  if (!g.length) return [];
  return [DEALS_BASE, ...g.flatMap((b) => [b.path, ...b.models.map((m) => m.path)])];
}

export { fmtDate };
