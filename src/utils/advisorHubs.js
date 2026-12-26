// SEO-HUBS (owner, 2026-12-20): advisor hub pages, /sales-advisors/{brand}/{state}/{city}.
//
// ONE file for the rules and the words. Three readers, all pure calls into here:
//   api/og.js                     -> the HTML Google and AI crawlers get (vercel.json sends bots there)
//   api/sitemap.js                -> which hub URLs exist + Lite/Premium priority of /s/ pages
//   src/pages/AdvisorHubPage.jsx  -> the page people see (same words, same JSON-LD)
// Data: rows of get_advisor_directory() (migration 20261222f_advisor_directory.sql).
// Tests: npm run test:advisorhubs (tests/advisorHubs.test.mjs).
//
// Lite vs Premium (owner: "Lite a little better, Premium better"):
//   both    -> listed in every hub for their brand, state and home city; in the sitemap;
//              Person schema with dealership + town; breadcrumb on their mini page.
//   Premium -> listed FIRST in every hub; ALSO listed in the town hub of each area typed in
//              Settings > About me > Areas covered (same state); photo, job title and areas on
//              the hub card; areas in the schema; sitemap priority 0.8 (Lite 0.6).
// Never a phone number, email or street address here: the RPC does not return them.

export const ADVISOR_BASE = "/sales-advisors";
export const TOP_IN_SCHEMA = 20; // ItemList length: the first 20 advisors on the page

// Malaysia's 13 states + 3 federal territories. name = what the page and schema say
// (addressRegion); aliases = what sellers actually type (checked against live rows 2026-12-20:
// "Penang", "Penang " with a space, "Kuala Lumpur", "Negeri Sembilan", "Melaka").
export const STATES = [
  { slug: "johor", name: "Johor", aliases: ["johor", "johore"] },
  { slug: "kedah", name: "Kedah", aliases: ["kedah"] },
  { slug: "kelantan", name: "Kelantan", aliases: ["kelantan"] },
  { slug: "melaka", name: "Melaka", aliases: ["melaka", "malacca"] },
  { slug: "negeri-sembilan", name: "Negeri Sembilan", aliases: ["negeri sembilan", "n sembilan", "n9", "ns"] },
  { slug: "pahang", name: "Pahang", aliases: ["pahang"] },
  { slug: "perak", name: "Perak", aliases: ["perak"] },
  { slug: "perlis", name: "Perlis", aliases: ["perlis"] },
  { slug: "pulau-pinang", name: "Pulau Pinang", aliases: ["pulau pinang", "penang", "p pinang", "pinang"] },
  { slug: "sabah", name: "Sabah", aliases: ["sabah"] },
  { slug: "sarawak", name: "Sarawak", aliases: ["sarawak"] },
  { slug: "selangor", name: "Selangor", aliases: ["selangor"] },
  { slug: "terengganu", name: "Terengganu", aliases: ["terengganu"] },
  { slug: "kuala-lumpur", name: "Kuala Lumpur", aliases: ["kuala lumpur", "kl", "wp kuala lumpur", "wilayah persekutuan kuala lumpur", "wilayah persekutuan"] },
  { slug: "putrajaya", name: "Putrajaya", aliases: ["putrajaya", "wp putrajaya"] },
  { slug: "labuan", name: "Labuan", aliases: ["labuan", "wp labuan"] },
];

// Sellers with no new-car brand (recon / used / private) get one "brand" of their own.
export const USED = { slug: "kereta-terpakai", name: { ms: "Kereta Terpakai & Recon", en: "Used & Recon Cars" } };

const plain = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ").trim();

export const slugify = (s) => plain(s).replace(/\s+/g, "-");

// "Sungai jawi" -> "Sungai Jawi". Keeps short all-caps words as typed (KLCC, USJ).
export const titleCase = (s) => String(s ?? "").replace(/\s+/g, " ").trim()
  .split(" ").map((w) => (w.length <= 4 && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())).join(" ");

export function stateOf(raw) {
  const p = plain(raw);
  if (!p) return null;
  return STATES.find((s) => s.aliases.includes(p) || s.slug === p.replace(/\s+/g, "-")) || null;
}

// Words that are not a town: a state, the whole country, a direction.
const NOT_A_TOWN = new Set(["malaysia", "seluruh malaysia", "semua", "semua kawasan", "all", "all areas",
  "utara", "selatan", "timur", "barat", "tengah", "pantai timur", "semenanjung", "wilayah persekutuan", "wp"]);

// A typed town -> { slug, name } or null when it is not a town (empty, a state, too long, has a number run).
export function townOf(raw) {
  const t = String(raw ?? "").replace(/\s+/g, " ").trim();
  const p = plain(t);
  if (!p || p.length < 2 || t.length > 40) return null;
  if (NOT_A_TOWN.has(p) || stateOf(p)) return null;
  // "Seluruh semenanjung Malaysia", "Semua kawasan Utara": a region or the whole country, never a town.
  if (/\b(seluruh|semua|malaysia|semenanjung|whole|nationwide)\b/.test(p)) return null;
  if (/[0-9]{4,}/.test(t)) return null; // never a phone or postcode run
  return { slug: slugify(p), name: titleCase(t) };
}

// Premium "Areas covered" free text ("Butterworth, Bukit Mertajam dan Seberang Jaya") -> towns, max 8.
export function areasOf(text) {
  const out = [];
  const seen = new Set();
  for (const part of String(text ?? "").split(/,|;|\/|\||\n|&|\band\b|\bdan\b/i)) {
    const t = townOf(part);
    if (t && !seen.has(t.slug)) { seen.add(t.slug); out.push(t); }
    if (out.length >= 8) break;
  }
  return out;
}

export const brandSlug = (brand) => (brand ? slugify(brand) : USED.slug);
export const brandName = (brand, lang = "ms") => brand || USED.name[lang === "en" ? "en" : "ms"];

// One row of get_advisor_directory -> what the hubs need.
export function toAdvisor(r) {
  if (!r || !r.slug) return null;
  const state = stateOf(r.state);
  const home = state ? townOf(r.city) : null;
  // A city typed with no state cannot be placed under one, so it stays off the town hubs.
  const premium = !!r.full_page;
  const extra = premium && state ? areasOf(r.areas).filter((a) => !home || a.slug !== home.slug) : [];
  return {
    slug: r.slug,
    name: String(r.name || r.slug).trim(),
    avatar: premium ? r.avatar_url || null : null,
    dealership: r.dealership || null,
    brand: r.brand || null,
    brandSlug: brandSlug(r.brand),
    state,
    home,
    towns: [home, ...extra].filter(Boolean), // every town hub this advisor appears in
    areas: premium ? areasOf(r.areas) : [],
    jobTitle: premium ? r.job_title || null : null,
    premium,
    verified: !!r.verified,
    cars: Number(r.cars) || 0,
    // STOCK-VS-CATALOGUE (owner, 2026-12-26): get_advisor_directory's `cars` counts new-car model cards too, so
    // for a new-car brand advisor it is not a stock number. null = never print it as "cars for sale".
    stock: r.brand ? null : Number(r.cars) || 0,
    lastmod: r.lastmod || null,
  };
}

// Premium first, then verified, then more cars, then name: the order of every hub list.
export function sortAdvisors(list) {
  return [...list].sort((a, b) =>
    (b.premium - a.premium) || (b.verified - a.verified) || (b.cars - a.cars) || a.name.localeCompare(b.name));
}

export const hubPath = (b, s, c) => [ADVISOR_BASE, b, s, c].filter(Boolean).join("/");

// Rows -> the whole tree. Only places with >= 1 advisor exist, so nothing here is an empty page.
// { advisors, brands: [{ slug, brand, count, states: [{ slug, name, count, towns: [{ slug, name, count }] }] }] }
export function buildDirectory(rows, { exclude = [] } = {}) {
  const skip = new Set(exclude.map((s) => String(s).toLowerCase()));
  const advisors = sortAdvisors((rows || []).map(toAdvisor).filter((a) => a && a.cars > 0 && !skip.has(a.slug.toLowerCase())));
  const brands = new Map();
  for (const a of advisors) {
    let b = brands.get(a.brandSlug);
    if (!b) brands.set(a.brandSlug, (b = { slug: a.brandSlug, brand: a.brand, count: 0, states: new Map() }));
    b.count++;
    if (!a.state) continue;
    let s = b.states.get(a.state.slug);
    if (!s) b.states.set(a.state.slug, (s = { slug: a.state.slug, name: a.state.name, count: 0, towns: new Map() }));
    s.count++;
    for (const t of a.towns) {
      const tw = s.towns.get(t.slug);
      if (tw) tw.count++; else s.towns.set(t.slug, { slug: t.slug, name: t.name, count: 1 });
    }
  }
  const byCount = (x, y) => (y.count - x.count) || String(x.name || x.slug).localeCompare(String(y.name || y.slug));
  const list = [...brands.values()].map((b) => ({
    ...b,
    states: [...b.states.values()].map((s) => ({ ...s, towns: [...s.towns.values()].sort(byCount) })).sort(byCount),
  }));
  // New-car brands first (by count), "used & recon" last.
  list.sort((x, y) => ((x.slug === USED.slug) - (y.slug === USED.slug)) || (y.count - x.count) || x.slug.localeCompare(y.slug));
  return { advisors, brands: list };
}

// A path's parts -> the hub, or null when that hub has no advisor (a real 404, never an empty page).
export function resolveHub(dir, bSlug, sSlug, cSlug) {
  if (!dir) return null;
  if (!bSlug) return dir.advisors.length ? { level: 0, advisors: dir.advisors } : null;
  const brand = dir.brands.find((b) => b.slug === bSlug);
  if (!brand) return null;
  const inBrand = dir.advisors.filter((a) => a.brandSlug === bSlug);
  if (!sSlug) return { level: 1, brand, advisors: inBrand };
  const state = brand.states.find((s) => s.slug === sSlug);
  if (!state) return null;
  const inState = inBrand.filter((a) => a.state?.slug === sSlug);
  if (!cSlug) return { level: 2, brand, state, advisors: inState };
  const town = state.towns.find((t) => t.slug === cSlug);
  if (!town) return null;
  return { level: 3, brand, state, town, advisors: inState.filter((a) => a.towns.some((t) => t.slug === cSlug)) };
}

// Every hub URL that exists, for the sitemap.
export function hubPaths(dir) {
  if (!dir || !dir.advisors.length) return [];
  const out = [ADVISOR_BASE];
  for (const b of dir.brands) {
    out.push(hubPath(b.slug));
    for (const s of b.states) {
      out.push(hubPath(b.slug, s.slug));
      for (const t of s.towns) out.push(hubPath(b.slug, s.slug, t.slug));
    }
  }
  return out;
}

// A hub's lastmod for the sitemap: the newest change among the advisors it lists.
export function hubLastmod(dir, path) {
  const [b, st, c] = String(path).replace(ADVISOR_BASE, "").split("/").filter(Boolean);
  const hub = resolveHub(dir, b, st, c);
  const ts = (hub?.advisors || []).map((a) => Date.parse(a.lastmod)).filter((n) => !Number.isNaN(n));
  return ts.length ? new Date(Math.max(...ts)).toISOString().split("T")[0] : undefined;
}

// The towns a hub's area filter offers: the hub's own towns (state/town level) or its states (brand level).
export function filterOptions(hub) {
  if (!hub) return [];
  if (hub.level === 2 || hub.level === 3) return hub.state.towns.map((t) => ({ key: t.slug, name: t.name, count: t.count }));
  if (hub.level === 1) return hub.brand.states.map((s) => ({ key: s.slug, name: s.name, count: s.count }));
  return [];
}
export function applyFilter(hub, key) {
  if (!hub || !key) return hub ? hub.advisors : [];
  if (hub.level === 1) return hub.advisors.filter((a) => a.state?.slug === key);
  return hub.advisors.filter((a) => a.towns.some((t) => t.slug === key));
}

// ── Words (Malay first; professional Malay, no pronoun, per docs/VOICE.md + owner's BM rule) ──
const place = (hub) => (hub.town ? `${hub.town.name}, ${hub.state.name}` : hub.state ? hub.state.name : "Malaysia");

export function hubCopy(hub, lang = "ms") {
  const en = lang === "en";
  const n = hub.advisors.length;
  const stockKnown = hub.advisors.every((a) => a.stock != null);
  const cars = stockKnown ? hub.advisors.reduce((t, a) => t + a.stock, 0) : null;
  const where = place(hub);
  const b = hub.brand ? brandName(hub.brand.brand, lang) : null;
  const isUsed = hub.brand?.slug === USED.slug;
  const who = en
    ? (b ? (isUsed ? "used & recon car sales advisors" : `${b} sales advisors`) : "car sales advisors")
    : (b ? (isUsed ? "penasihat jualan kereta terpakai & recon" : `penasihat jualan ${b}`) : "penasihat jualan kereta");
  const Who = who.charAt(0).toUpperCase() + who.slice(1);
  // A hub with new-car advisors states no car count: their listings are a model catalogue, not stock.
  if (!stockKnown) {
    const offer = hub.advisors.some((a) => a.stock != null)
      ? (en ? "cars and new car models" : "kereta dan model kereta baharu")
      : (en ? "new car models" : "model kereta baharu");
    return en ? {
      title: `${Who} in ${where} (${n}) | Drevo`,
      h1: `${Who} in ${where}`,
      description: `${n} ${who} in ${where} on Drevo. See each advisor's ${offer}, check the monthly payment and contact them directly.`,
      intro: `${n} ${n === 1 ? "advisor" : "advisors"} listed right now. Each page shows the advisor's own ${offer} and a way to reach them directly.`,
    } : {
      title: `${Who} di ${where} (${n}) | Drevo`,
      h1: `${Who} di ${where}`,
      description: `${n} ${who} di ${where} di Drevo. Lihat ${offer} setiap penasihat, semak bayaran bulanan dan hubungi penasihat secara terus.`,
      intro: `${n} penasihat disenaraikan sekarang. Setiap halaman memaparkan ${offer} penasihat itu sendiri dan cara untuk menghubunginya secara terus.`,
    };
  }
  if (en) {
    return {
      title: `${Who} in ${where} (${n}) | Drevo`,
      h1: `${Who} in ${where}`,
      description: `${n} ${who} in ${where} with ${cars} cars for sale on Drevo. See each advisor's cars, check the monthly payment and contact them directly.`,
      intro: `${n} ${n === 1 ? "advisor" : "advisors"} with ${cars} ${cars === 1 ? "car" : "cars"} for sale right now. Each page shows the advisor's own cars and a way to reach them directly.`,
    };
  }
  return {
    title: `${Who} di ${where} (${n}) | Drevo`,
    h1: `${Who} di ${where}`,
    description: `${n} ${who} di ${where} dengan ${cars} kereta untuk dijual di Drevo. Lihat kereta setiap penasihat, semak bayaran bulanan dan hubungi penasihat secara terus.`,
    intro: `${n} penasihat dengan ${cars} kereta untuk dijual sekarang. Setiap halaman memaparkan kereta penasihat itu sendiri dan cara untuk menghubunginya secara terus.`,
  };
}

// The FAQs shown on the page. FAQPage schema is built from THIS list only, so it always matches what is visible.
export function hubFaqs(hub, lang = "ms") {
  const en = lang === "en";
  const where = place(hub);
  const b = hub.brand ? brandName(hub.brand.brand, lang) : null;
  const n = hub.advisors.length;
  const top = hub.advisors.filter((a) => a.premium).length;
  const label = b || (en ? "car" : "kereta");
  const stockKnown = hub.advisors.every((a) => a.stock != null);
  if (en) {
    return [
      { q: `How many ${label} sales advisors are in ${where} on Drevo?`, a: stockKnown
        ? `${n} ${n === 1 ? "advisor has" : "advisors have"} cars for sale in ${where} right now. This list updates by itself when an advisor adds or sells a car.`
        : `${n} ${n === 1 ? "advisor is" : "advisors are"} listed in ${where} right now. This list updates by itself.` },
      { q: `How do I choose a sales advisor in ${where}?`, a: `Open each advisor's page to see the ${stockKnown ? "cars" : "models and cars"} they offer, the area they cover and how they can be reached.` + (top ? ` Advisors listed first keep a full page with more details; ${top} ${top === 1 ? "advisor here has" : "advisors here have"} one.` : "") },
      { q: "Can I check the monthly payment before meeting an advisor?", a: "Yes. Every car on Drevo has a loan calculator. The figure is an estimate; the bank makes the final decision." },
      { q: "Does a buyer pay Drevo to contact an advisor?", a: "No. Browsing and contacting an advisor through Drevo is free for buyers." },
    ];
  }
  return [
    { q: `Berapa ramai penasihat jualan ${label} di ${where} di Drevo?`, a: stockKnown
      ? `${n} penasihat mempunyai kereta untuk dijual di ${where} sekarang. Senarai ini dikemas kini secara automatik apabila penasihat menambah atau menjual kereta.`
      : `${n} penasihat disenaraikan di ${where} sekarang. Senarai ini dikemas kini secara automatik.` },
    { q: `Bagaimana memilih penasihat jualan di ${where}?`, a: `Buka halaman setiap penasihat untuk melihat ${stockKnown ? "kereta yang dijual" : "model dan kereta yang ditawarkan"}, kawasan yang diliputi dan cara untuk menghubunginya.` + (top ? ` Penasihat yang disenaraikan dahulu mempunyai halaman penuh dengan maklumat lebih lengkap; ${top} penasihat di sini mempunyai halaman penuh.` : "") },
    { q: "Bolehkah bayaran bulanan disemak sebelum berjumpa penasihat?", a: "Boleh. Setiap kereta di Drevo mempunyai kalkulator loan. Angka itu ialah anggaran; keputusan muktamad dibuat oleh bank." },
    { q: "Adakah pembeli perlu membayar Drevo untuk menghubungi penasihat?", a: "Tidak. Melayari Drevo dan menghubungi penasihat adalah percuma untuk pembeli." },
  ];
}

// Home > Sales Advisors > Brand > State > Town. Last crumb has no path (the current page).
export function hubCrumbs(hub, lang = "ms") {
  const en = lang === "en";
  const c = [{ name: "Drevo", path: "/" }, { name: en ? "Sales Advisors" : "Penasihat Jualan", path: ADVISOR_BASE }];
  if (hub.brand) c.push({ name: brandName(hub.brand.brand, lang), path: hubPath(hub.brand.slug) });
  if (hub.state) c.push({ name: hub.state.name, path: hubPath(hub.brand.slug, hub.state.slug) });
  if (hub.town) c.push({ name: hub.town.name, path: hubPath(hub.brand.slug, hub.state.slug, hub.town.slug) });
  c[c.length - 1] = { ...c[c.length - 1], path: null };
  return c;
}

// A mini page's own crumbs (for /s/:slug): Drevo > Sales Advisors > Brand > State > Town > Name.
export function advisorCrumbs(a, lang = "ms") {
  const en = lang === "en";
  const c = [{ name: "Drevo", path: "/" }, { name: en ? "Sales Advisors" : "Penasihat Jualan", path: ADVISOR_BASE },
    { name: brandName(a.brand, lang), path: hubPath(a.brandSlug) }];
  if (a.state) c.push({ name: a.state.name, path: hubPath(a.brandSlug, a.state.slug) });
  if (a.state && a.home) c.push({ name: a.home.name, path: hubPath(a.brandSlug, a.state.slug, a.home.slug) });
  c.push({ name: a.name, path: null });
  return c;
}

export function breadcrumbLd(crumbs, site) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem", position: i + 1, name: c.name,
      ...(c.path == null ? {} : { item: `${site}${c.path === "/" ? "" : c.path}` }),
    })),
  };
}

// One advisor as a schema.org Person. worksFor = the dealership (AutoDealer). Person has no
// "areaServed" in schema.org, so the towns served go in hasOccupation.occupationLocation, which
// validators accept; the home town is the PostalAddress (town + state + MY only, never a street).
export function personLd(a, site, lang = "ms") {
  const en = lang === "en";
  const brand = a.brand ? ` ${a.brand}` : "";
  const towns = (a.premium ? a.towns : [a.home]).filter(Boolean);
  const drop = (o) => JSON.parse(JSON.stringify(o));
  return drop({
    "@type": "Person",
    name: a.name,
    url: `${site}/s/${encodeURIComponent(a.slug)}`,
    image: a.avatar || undefined,
    jobTitle: a.jobTitle || (en ? `${(a.brand || "Car")} sales advisor` : `Penasihat jualan${brand || " kereta"}`),
    worksFor: a.dealership ? { "@type": "AutoDealer", name: a.dealership } : undefined,
    address: a.state ? { "@type": "PostalAddress", addressLocality: a.home?.name, addressRegion: a.state.name, addressCountry: "MY" } : undefined,
    hasOccupation: towns.length ? {
      "@type": "Occupation",
      name: en ? `${(a.brand || "Car")} sales advisor` : `Penasihat jualan${brand || " kereta"}`,
      occupationLocation: towns.map((t) => ({ "@type": "City", name: t.name, containedInPlace: a.state ? { "@type": "State", name: a.state.name } : undefined })),
    } : undefined,
  });
}

export function hubJsonLd(hub, advisors, faqs, site, lang = "ms") {
  const copy = hubCopy(hub, lang);
  const crumbs = hubCrumbs(hub, lang);
  const top = advisors.slice(0, TOP_IN_SCHEMA);
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: copy.h1,
    numberOfItems: top.length,
    itemListElement: top.map((a, i) => ({ "@type": "ListItem", position: i + 1, item: personLd(a, site, lang) })),
  };
  const faq = faqs.length ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  } : null;
  return [breadcrumbLd(crumbs, site), list, faq].filter(Boolean);
}

// Sitemap priority for a mini page.
export const profilePriority = (a) => (a?.premium ? "0.8" : "0.6");

// Small words on the page (AdvisorHubPage). Kept here so the page and api/og.js say the same thing.
export const HUB_UI = {
  ms: {
    filter: "Tapis mengikut kawasan", all: "Semua", byBrand: "Cari mengikut jenama", byArea: "Cari mengikut kawasan",
    faq: "Soalan lazim", cars: (n) => `${n} kereta`, models: "Model kereta baharu", covers: (s) => `Meliputi ${s}`, open: "Lihat halaman",
    loading: "Memuatkan penasihat...", failed: "Senarai penasihat tidak dapat dimuatkan. Sila cuba sebentar lagi.",
    none: "Tiada penasihat di kawasan ini buat masa ini.", forSellers: "Penasihat jualan? Dapatkan halaman percuma di Drevo",
  },
  en: {
    filter: "Filter by area", all: "All", byBrand: "Browse by brand", byArea: "Browse by area",
    faq: "Questions", cars: (n) => `${n} ${n === 1 ? "car" : "cars"}`, models: "New car models", covers: (s) => `Covers ${s}`, open: "View page",
    loading: "Loading advisors...", failed: "The advisor list could not load. Please try again shortly.",
    none: "No advisor in this area right now.", forSellers: "Sales advisor? Get a free page on Drevo",
  },
};
