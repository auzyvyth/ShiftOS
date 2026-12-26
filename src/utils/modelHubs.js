// Brand + model landing pages ("hubs"): /used-cars, /used-cars/:brand,
// /used-cars/:brand/:model. ONE module shared by the SPA page
// (src/pages/UsedCarsHubPage.jsx), the crawler prerender (api/og.js) and the
// sitemap (api/sitemap.js), so the URL, the grouping and every sentence Google
// or an AI answer reads are computed in exactly one place.
//
// Every number in the copy comes from the rows passed in. Nothing here may
// state a price, rate or fact the data does not hold (see CLAUDE.md, AI trust
// boundary + legal rules): prices are "asking prices", counts are "on Drevo".
//
// Grouping goes through canonicalModel (src/utils/modelKey.js) — the same
// resolver the showroom model filter uses — on top of the DB trigger
// trg_normalize_car_model (migration 20260925a). One notion of "a model".

import { canonicalModel } from "./modelKey.js";

export const HUB_BASE = "/used-cars";
export const HUB_LIVE = ["available", "reserved"];
// Rows the hubs are built from. Small on purpose: the anon view is public.
export const HUB_ROW_COLS = "brand,model,status,selling_price,year,state,mileage,condition";

// Buyer guides written for a specific model, keyed by hub path. The hub links
// down to the guide and the guide links back up, so each one lends the other
// its relevance. Add a line here when a model gets its own article.
export const HUB_GUIDES = {
  "/used-cars/toyota/alphard": { path: "/articles/harga-alphard-recon-malaysia", title: "Harga Toyota Alphard Recon: 2.5 SC vs 2.5 Z" },
  "/used-cars/toyota/harrier": { path: "/articles/harga-harrier-recon-malaysia", title: "Harga Toyota Harrier Recon: 2.0 Petrol vs Hybrid Rasmi" },
};

// SEO-GUIDE (2026-12-26): models buyers search for keep a page even with no car listed. The page
// carries buying points and a Find Me link, never a Drevo count or price we do not hold. The outside
// prices are dated: change them together with the price guide article they come from.
const newMs = (r) => `Harga baharu (Semenanjung, Disember 2026): ${r}.`;
const newEn = (r) => `New price (Peninsular, December 2026): ${r}.`;
const askMs = (r) => `Harga diminta terpakai dalam sampel iklan Carsome pada 26 Disember 2026: ${r}. Ini harga iklan, bukan harga jualan.`;
const askEn = (r) => `Used asking prices in a sample of Carsome ads on 26 December 2026: ${r}. These are ad prices, not sale prices.`;

export const MODEL_GUIDES = {
  "/used-cars/perodua/axia": {
    brand: "Perodua", model: "Axia", priced: true,
    ms: ["Hatchback kecil dengan enjin 1.0 liter.", "Generasi kedua mula dijual pada Februari 2023, jadi banding harga dalam generasi yang sama.", newMs("RM33,900 hingga RM49,000, serta varian E manual generasi lama pada RM22,000"), askMs("RM23,900 hingga RM37,300 (tahun 2016 hingga 2023)")],
    en: ["A small hatchback with a 1.0 litre engine.", "The second generation went on sale in February 2023, so compare prices within one generation.", newEn("RM33,900 to RM49,000, plus the older-generation E manual at RM22,000"), askEn("RM23,900 to RM37,300 (2016 to 2023)")],
  },
  "/used-cars/perodua/myvi": {
    brand: "Perodua", model: "Myvi", priced: true,
    ms: ["Hatchback dengan enjin 1.3 atau 1.5 liter. Tanya varian tepat sebelum banding harga.", newMs("RM46,500 hingga RM59,900"), askMs("RM16,000 hingga RM49,500 (tahun 2010 hingga 2022)")],
    en: ["A hatchback with a 1.3 or 1.5 litre engine. Ask for the exact variant before comparing prices.", newEn("RM46,500 to RM59,900"), askEn("RM16,000 to RM49,500 (2010 to 2022)")],
  },
  "/used-cars/proton/saga": {
    brand: "Proton", model: "Saga", priced: true,
    ms: ["Sedan kecil yang sudah beberapa kali dikemas kini, jadi tanya tahun dan varian, bukan \"Saga\" sahaja.", newMs("RM38,990 hingga RM49,990"), askMs("RM12,900 hingga RM48,000 (tahun 2014 hingga 2025)")],
    en: ["A small sedan that has been updated several times, so ask for the year and variant, not just \"Saga\".", newEn("RM38,990 to RM49,990"), askEn("RM12,900 to RM48,000 (2014 to 2025)")],
  },
  "/used-cars/perodua/bezza": {
    brand: "Perodua", model: "Bezza", priced: true,
    ms: ["Sedan kecil dengan enjin 1.0 atau 1.3 liter.", newMs("RM34,580 hingga RM49,980"), askMs("RM23,400 hingga RM38,200 (tahun 2016 hingga 2024)")],
    en: ["A small sedan with a 1.0 or 1.3 litre engine.", newEn("RM34,580 to RM49,980"), askEn("RM23,400 to RM38,200 (2016 to 2024)")],
  },
  "/used-cars/proton/iriz": {
    brand: "Proton", model: "Iriz", priced: false,
    ms: ["Hatchback dengan enjin 1.3 atau 1.6 liter. Tanya varian tepat.", "Proton tidak lagi menjualnya baharu, jadi anda akan mencari unit terpakai.", "Sebelum beli, tanya bengkel anda tentang servis dan alat ganti."],
    en: ["A hatchback with a 1.3 or 1.6 litre engine. Ask for the exact variant.", "Proton no longer sells it new, so you will be looking for a used one.", "Before you buy, ask your workshop about servicing and parts."],
  },
};

// The reading each model page links to. The articles are in Malay.
export function modelGuideLinks(guide) {
  return [
    ...(guide.priced ? [{ path: "/articles/harga-axia-myvi-saga-bezza-terpakai", title: "Harga Axia, Myvi, Saga & Bezza terpakai ikut tahun" }] : []),
    { path: "/articles/risiko-beli-kereta-bawah-rm30000", title: "Risiko dan penipuan bila beli kereta murah" },
    { path: "/articles/checklist-puspakom-b2-pembeli", title: "Checklist Puspakom B2 untuk pembeli" },
    { path: "/articles/cara-kira-ansuran-kereta-dan-dsr", title: "Cara kira ansuran kereta dan DSR" },
  ];
}

// The Find Me form opened on this model.
export const findMePath = (brand, model) => `/find-me?condition=used&brand=${encodeURIComponent(brand)}&model=${encodeURIComponent(model)}`;

export function hubSlug(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

export function hubPath(brand, model) {
  if (!brand) return HUB_BASE;
  return model
    ? `${HUB_BASE}/${hubSlug(brand)}/${hubSlug(model)}`
    : `${HUB_BASE}/${hubSlug(brand)}`;
}

const rm = (n) => `RM ${Math.round(n).toLocaleString("en-MY")}`;
const span = (lo, hi, f) => (lo === hi ? f(lo) : `${f(lo)} to ${f(hi)}`);

// Live cars per model year, newest first: [{ year, count, minPrice, maxPrice,
// minKm, maxKm }]. A hub mixes years, and "RM 193k to RM 299k" alone says
// nothing about what a 2024 costs; this is the question a buyer actually asks.
function yearRows(live) {
  const by = new Map();
  for (const r of live) {
    const y = Number(r.year);
    if (!y) continue;
    if (!by.has(y)) by.set(y, []);
    by.get(y).push(r);
  }
  return [...by.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, rs]) => {
      const p = rs.map((r) => Number(r.selling_price)).filter((n) => n > 0);
      const m = rs.map((r) => Number(r.mileage)).filter((n) => n > 0);
      return {
        year,
        count: rs.length,
        minPrice: p.length ? Math.min(...p) : null,
        maxPrice: p.length ? Math.max(...p) : null,
        minKm: m.length ? Math.min(...m) : null,
        maxKm: m.length ? Math.max(...m) : null,
      };
    });
}

// "8 recon, 1 used" — only the condition values a seller actually picked.
function conditionCounts(live) {
  const out = {};
  for (const r of live) {
    const c = String(r.condition || "").toLowerCase().trim();
    if (c) out[c] = (out[c] || 0) + 1;
  }
  return out;
}

// One line per year for copy: "2024: RM 274,000 to RM 287,000 (4 cars, 3,000 to 17,612 km)".
export function yearLine(y, lang = "en") {
  const ms = lang === "ms";
  const price = y.minPrice == null ? (ms ? "hubungi penjual untuk harga" : "contact the seller for the price") : span(y.minPrice, y.maxPrice, rm);
  const n = (v) => Math.round(v).toLocaleString("en-MY");
  const kms = y.minKm == null ? "" : `, ${span(y.minKm, y.maxKm, n)} km`;
  return `${y.year}: ${price} (${ms ? `${y.count} kereta` : `${y.count} ${y.count === 1 ? "car" : "cars"}`}${kms})`;
}

function summarise(rows) {
  const live = rows.filter((r) => HUB_LIVE.includes(r.status));
  const prices = live.map((r) => Number(r.selling_price)).filter((n) => n > 0);
  const years = live.map((r) => Number(r.year)).filter(Boolean);
  const states = [...new Set(live.map((r) => r.state).filter(Boolean))].sort();
  return {
    count: live.length,
    sold: rows.filter((r) => r.status === "sold").length,
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
    avgPrice: prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null,
    minYear: years.length ? Math.min(...years) : null,
    maxYear: years.length ? Math.max(...years) : null,
    states,
    byYear: yearRows(live),
    conditions: conditionCounts(live),
  };
}

// rows -> [{ brand, slug, path, ...summary, models: [{ model, slug, path, ...summary }] }]
// Only brands/models with at least one live car are returned: a hub over an
// empty filter is a dead end (same rule as the Hot Deals nav gate).
export function buildHubs(rows) {
  const byBrand = new Map();
  for (const r of rows || []) {
    if (!r?.brand || !r?.model) continue;
    const c = canonicalModel(r.brand, r.model);
    const brand = c.brand || String(r.brand).trim();
    const model = c.matched ? c.model : String(r.model).trim();
    const bk = hubSlug(brand);
    if (!byBrand.has(bk)) byBrand.set(bk, { brand, rows: [], models: new Map() });
    const b = byBrand.get(bk);
    b.rows.push(r);
    const mk = hubSlug(model);
    if (!b.models.has(mk)) b.models.set(mk, { model, rows: [], pairs: new Map() });
    const m = b.models.get(mk);
    m.rows.push(r);
    // The exact stored spellings behind this hub, so a page can fetch
    // precisely the cars it counted (see hubCarFilter).
    m.pairs.set(`${r.brand}\u0000${r.model}`, { brand: r.brand, model: r.model });
  }
  return [...byBrand.values()]
    .map((b) => ({
      brand: b.brand,
      slug: hubSlug(b.brand),
      path: hubPath(b.brand),
      ...summarise(b.rows),
      models: [...b.models.values()]
        .map((m) => ({ model: m.model, slug: hubSlug(m.model), path: hubPath(b.brand, m.model), pairs: [...m.pairs.values()], ...summarise(m.rows) }))
        .filter((m) => m.count > 0)
        .sort((x, y) => y.count - x.count || x.model.localeCompare(y.model)),
    }))
    .filter((b) => b.count > 0)
    .sort((x, y) => y.count - x.count || x.brand.localeCompare(y.brand));
}

// findHub, plus the guided models that have no live car: they get an empty entry, not a 404.
// A brand with no live car has no brand page, so its entry is marked `empty` and left out of crumbs.
export function findHubOrGuide(hubs, brandSlug, modelSlug) {
  const found = findHub(hubs, brandSlug, modelSlug);
  const path = `${HUB_BASE}/${brandSlug}/${modelSlug}`;
  const g = modelSlug ? MODEL_GUIDES[path] : null;
  if (!g || found.model) return found;
  return {
    brand: found.brand || { ...summarise([]), brand: g.brand, slug: brandSlug, path: hubPath(g.brand), models: [], empty: true },
    model: { ...summarise([]), model: g.model, slug: modelSlug, path, pairs: [] },
  };
}

// PostgREST or() filter selecting exactly the cars behind a hub:
// or=(and(brand.eq.Toyota,model.eq.Alphard),...). Values are quoted so a
// comma or bracket in a stored name cannot break out of the filter tree.
export function hubCarFilter(brand, model) {
  const q = (v) => `"${String(v).replace(/["\\]/g, "")}"`;
  const pairs = model ? model.pairs : brand.models.flatMap((m) => m.pairs);
  return pairs.map((p) => `and(brand.eq.${q(p.brand)},model.eq.${q(p.model)})`).join(",");
}

export function findHub(hubs, brandSlug, modelSlug) {
  const brand = hubs.find((b) => b.slug === brandSlug) || null;
  const model = brand && modelSlug ? brand.models.find((m) => m.slug === modelSlug) || null : null;
  return { brand, model };
}

function listStates(states, lang = "en") {
  if (!states.length) return "Malaysia";
  if (states.length <= 3) return states.join(", ");
  return `${states.slice(0, 3).join(", ")} ${lang === "ms" ? "dan" : "and"} ${states.length - 3} ${lang === "ms" ? "lagi" : "more"}`;
}

// Page copy for a hub. `brand` is a buildHubs() brand entry; `model` optional.
export function hubCopy(brand, model, lang = "ms") {
  if (model && model.count === 0) return emptyModelCopy(brand, model, lang);
  if (lang === "ms") return hubCopyMs(brand, model);
  if (!brand) {
    return {
      title: "Used Cars for Sale in Malaysia by Brand & Model | Drevo",
      description: "Browse used and recon cars for sale on Drevo by brand and model. Kereta terpakai dijual — compare asking prices and contact sellers directly.",
      h1: "Used cars by brand and model",
      listName: "Brands and models",
      intro: "Every brand and model with cars for sale on Drevo right now.",
      faqs: [],
    };
  }
  const h = model || brand;
  const name = model ? `${brand.brand} ${model.model}` : brand.brand;
  const price = h.minPrice == null ? "" : h.minPrice === h.maxPrice ? ` at ${rm(h.minPrice)}` : ` from ${rm(h.minPrice)} to ${rm(h.maxPrice)}`;
  const yearsTxt = h.minYear == null ? "" : h.minYear === h.maxYear ? `${h.minYear}` : `${h.minYear}–${h.maxYear}`;
  const carWord = h.count === 1 ? "car" : "cars";

  const faqs = [
    {
      q: `How much is a used ${name} on Drevo?`,
      a: `${h.count} used ${name} ${h.count === 1 ? "is" : "are"} listed on Drevo right now${price}${h.avgPrice && h.count > 1 ? `, averaging ${rm(h.avgPrice)}` : ""}. These are asking prices set by each seller — confirm the final price with the seller.`,
    },
  ];
  if (yearsTxt) {
    faqs.push({ q: `Which years of ${name} are for sale?`, a: `Listings on Drevo cover ${yearsTxt} ${name} models.` });
  }
  if (model && h.byYear.length > 1) {
    faqs.push({
      q: `How much is a used ${name} by model year?`,
      a: `Asking prices on Drevo right now: ${h.byYear.map(yearLine).join("; ")}.`,
    });
  }
  const conds = Object.entries(h.conditions).sort((a, b) => b[1] - a[1]);
  if (conds.length) {
    faqs.push({
      q: `Are these ${name} recon or used?`,
      a: `Of the ${h.count} listed, ${conds.map(([c, n]) => `${n} ${c}`).join(", ")}, as stated by each seller. Ask the seller for the auction report or service record before you pay a deposit.`,
    });
  }
  faqs.push({ q: `Where are the ${name} for sale located?`, a: `Cars are listed in ${listStates(h.states)}.` });
  if (!model && brand.models.length) {
    faqs.push({
      q: `Which ${brand.brand} models are for sale on Drevo?`,
      a: brand.models.map((m) => `${m.model} (${m.count})`).join(", ") + ".",
    });
  }
  if (h.sold > 0) {
    faqs.push({ q: `Have ${name} been sold on Drevo before?`, a: `Yes — ${h.sold} ${name} ${h.sold === 1 ? "has" : "have"} been sold through Drevo.` });
  }

  // "Recon" is a big Malaysian search word, but it only goes in the title when
  // a live car on this page really is recon (seller-stated condition).
  const recon = (h.conditions.recon || 0) > 0 ? " & Recon" : "";

  return {
    title: `Used${recon} ${name} for Sale in Malaysia | Drevo`,
    description: `${h.count} used${recon ? " and recon" : ""} ${name} ${carWord} for sale in Malaysia${price}${yearsTxt ? `, ${yearsTxt}` : ""}. ${name} terpakai dijual di ${listStates(h.states)}. Compare asking prices and contact sellers directly on Drevo.`,
    // Same words a buyer types ("... for sale Malaysia"); "Recon" only when a live car is recon.
    h1: `Used${recon} ${name} for Sale in Malaysia`,
    listName: `${name} listings`,
    intro: `${h.count} ${name} ${carWord} for sale on Drevo${price}${yearsTxt ? ` (${yearsTxt})` : ""}, in ${listStates(h.states)}.`,
    faqs,
  };
}

// Malay first (I18N-7): the same facts as hubCopy "en", in Malay. Numbers come from the rows only.
function hubCopyMs(brand, model) {
  if (!brand) {
    return {
      title: "Kereta Terpakai Dijual di Malaysia ikut Jenama & Model | Drevo",
      description: "Layari kereta terpakai dan recon dijual di Drevo ikut jenama dan model. Banding harga mintaan dan hubungi penjual terus. Used cars for sale in Malaysia.",
      h1: "Kereta terpakai ikut jenama dan model",
      listName: "Jenama dan model",
      intro: "Setiap jenama dan model yang ada kereta dijual di Drevo sekarang.",
      faqs: [],
    };
  }
  const h = model || brand;
  const name = model ? `${brand.brand} ${model.model}` : brand.brand;
  const price = h.minPrice == null ? "" : h.minPrice === h.maxPrice ? ` pada ${rm(h.minPrice)}` : ` dari ${rm(h.minPrice)} hingga ${rm(h.maxPrice)}`;
  const yearsTxt = h.minYear == null ? "" : h.minYear === h.maxYear ? `${h.minYear}` : `${h.minYear}–${h.maxYear}`;
  const states = listStates(h.states, "ms");
  const faqs = [
    { q: `Berapa harga ${name} terpakai di Drevo?`,
      a: `${h.count} ${name} terpakai disenaraikan di Drevo sekarang${price}${h.avgPrice && h.count > 1 ? `, purata ${rm(h.avgPrice)}` : ""}. Ini harga mintaan yang ditetapkan setiap penjual, jadi sahkan harga akhir dengan penjual.` },
  ];
  if (yearsTxt) faqs.push({ q: `Tahun mana ${name} yang dijual?`, a: `Senarai di Drevo merangkumi model ${name} tahun ${yearsTxt}.` });
  if (model && h.byYear.length > 1) faqs.push({ q: `Berapa harga ${name} terpakai ikut tahun model?`, a: `Harga mintaan di Drevo sekarang: ${h.byYear.map((y) => yearLine(y, "ms")).join("; ")}.` });
  const conds = Object.entries(h.conditions).sort((a, b) => b[1] - a[1]);
  const CM = { used: "terpakai", recon: "recon", new: "baharu" };
  if (conds.length) faqs.push({ q: `Adakah ${name} ini recon atau terpakai?`, a: `Daripada ${h.count} yang disenaraikan, ${conds.map(([c, n]) => `${n} ${CM[c] || c}`).join(", ")}, seperti yang dinyatakan setiap penjual. Minta laporan lelongan atau rekod servis daripada penjual sebelum bayar deposit.` });
  faqs.push({ q: `Di mana ${name} dijual?`, a: `Kereta disenaraikan di ${states}.` });
  if (!model && brand.models.length) faqs.push({ q: `Model ${brand.brand} apa yang dijual di Drevo?`, a: brand.models.map((m) => `${m.model} (${m.count})`).join(", ") + "." });
  if (h.sold > 0) faqs.push({ q: `Pernahkah ${name} dijual melalui Drevo?`, a: `Pernah. ${h.sold} ${name} telah dijual melalui Drevo.` });
  const recon = (h.conditions.recon || 0) > 0 ? " & Recon" : "";
  return {
    title: `${name} Terpakai${recon} Dijual di Malaysia | Drevo`,
    description: `${h.count} ${name} terpakai${recon ? " dan recon" : ""} dijual di Malaysia${price}${yearsTxt ? `, ${yearsTxt}` : ""}. ${name} terpakai dijual di ${states}. Banding harga mintaan dan hubungi penjual terus di Drevo.`,
    h1: `${name} terpakai${recon} dijual di Malaysia`,
    listName: `Senarai ${name}`,
    intro: `${h.count} kereta ${name} dijual di Drevo${price}${yearsTxt ? ` (${yearsTxt})` : ""}, di ${states}.`,
    faqs,
  };
}

// A guided model with nothing listed: no count, price or FAQ about Drevo stock.
function emptyModelCopy(brand, model, lang) {
  const name = `${brand.brand} ${model.model}`;
  const priced = !!MODEL_GUIDES[model.path]?.priced;
  if (lang === "ms") {
    return {
      title: `${name} Terpakai: Panduan Beli di Malaysia | Drevo`,
      description: `Apa nak semak sebelum beli ${name} terpakai${priced ? ", harga diminta di pasaran" : ""}, dan cara namakan kereta supaya penjual yang ada unitnya menjawab.`,
      h1: `${name} terpakai: panduan beli`,
      listName: `Panduan ${name}`,
      intro: `Tiada ${name} tersenarai di Drevo sekarang. Namakan kereta yang anda cari dan penjual yang ada unitnya boleh menjawab. Tidak semua permintaan mendapat jawapan.`,
      faqs: [],
    };
  }
  return {
    title: `Used ${name}: Buying Guide Malaysia | Drevo`,
    description: `What to check before buying a used ${name}${priced ? ", market asking prices" : ""}, and how to name the car so a seller who has one can answer.`,
    h1: `Used ${name}: buying guide`,
    listName: `${name} guide`,
    intro: `No ${name} is listed on Drevo right now. Name the car you want and a seller who has one can answer. Not every request gets an answer.`,
    faqs: [],
  };
}

// Breadcrumb trail: [{ name, path }]
export function hubCrumbs(brand, model, lang = "en") {
  const c = lang === "ms" ? [{ name: "Laman utama", path: "/" }, { name: "Kereta terpakai", path: HUB_BASE }] : [{ name: "Home", path: "/" }, { name: "Used cars", path: HUB_BASE }];
  if (brand && !brand.empty) c.push({ name: brand.brand, path: brand.path });
  if (model) c.push({ name: model.model, path: model.path });
  return c;
}

export function faqLd(faqs) {
  return faqs.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      }
    : null;
}

export function breadcrumbLd(crumbs, site) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    // The current page may be passed with path: null — Google allows the last
    // crumb without an item URL.
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem", position: i + 1, name: c.name,
      ...(c.path == null ? {} : { item: `${site}${c.path === "/" ? "" : c.path}` }),
    })),
  };
}
