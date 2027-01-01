// Vercel Edge Function — crawler prerender for Drevo (bots are routed here by
// vercel.json). It must return REAL, UNIQUE, content-rich HTML per route, or
// Google flags pages as Soft 404 / Duplicate / "not indexed". Three kinds of
// output: (1) car detail pages, (2) listing index pages (with live car links so
// crawlers discover sublinks), (3) static content pages (/shiftos, articles,
// etc.) with route-specific meta + schema mirroring the SPA's Helmet.

import { getChassisCode } from "../src/utils/chassisCodes.js";
import * as SL from "../src/config/salesmanLandingCopy.js";
import * as SX from "../src/config/sensusCopy.js";
import { GUIDE_META, GUIDE_STEPS, GUIDE_FAQS, GUIDE_TIPS, GUIDE_FAQ_LD } from "../src/config/guidesCopy.js";
import { FEATURES as FEATURE_PAGES, ORDER as FEATURE_ORDER, featureTitle, featureMetaTitle } from "../src/config/featurePagesCopy.js";
import { SALESMAN_PLANS, DEALER_PLANS } from "../src/utils/plans.js";
import { TERMS, PRIVACY, DPA, LEGAL_META } from "../src/legal/legalDocs.js";
import {
  HUB_BASE, HUB_LIVE, HUB_ROW_COLS, buildHubs, hubSlug as hubSlugOf, findHub, hubCopy, hubCrumbs, hubCarFilter, faqLd, breadcrumbLd, yearLine, HUB_GUIDES, findHubOrGuide, findMePath, modelGuideLinks, MODEL_GUIDES,
} from "../src/utils/modelHubs.js";
import { canonicalModel } from "../src/utils/modelKey.js";
import { offerNote, hasEnded } from "../src/utils/offerNote.js";
import { malaysiaDate } from "../src/utils/myDay.js";
import { ARTICLE_PAGES as ARTICLES } from "../src/config/articlePages.generated.js";
import { FIND_ME_COPY, FIND_ME_SEO, FIND_ME_GUIDES } from "../src/config/findMeCopy.js";
import { ARTICLES as ARTICLE_LIST, BUYER_ARTICLE_CATEGORIES } from "../src/config/articleList.js";
import { CALC_META } from "../src/config/calculatorCopy.js";
import { LOAN_TENURES, LOAN_DEPOSIT_PCT, loanBrandFromSlug, loanPath, loanModels, loanCopy, loanMonthly, loanFaqLd, rmLoan, modelGuide, loanSections } from "../src/utils/brandLoan.js";
import { splitStock } from "../src/utils/stock.js";
import { agentName, agentNickname, agentLocation, agentPageTitle, agentPageDescription, agentShareImage, agentBodyCopy } from "../src/utils/agentSeo.js";
import { PRICE_ZONES, rm as newRm, brandFromSlug, modelRows, newModelCopy, modelDisplayName, newModelPath, NEW_CAR_BRANDS } from "../src/utils/newCars.js";
import { seoConfig, seoRows, seoContent, seoJsonLd, seoAlternates, seoPath, mergeAdvisors, dbModels } from "../src/utils/newCarSeo.js";
import { hubPath as brandHubPath, hubModels as brandHubModels, hubGroups as brandHubGroups, hubFaqs as brandHubFaqs, hubCopy as brandHubCopy, hubJsonLd as brandHubJsonLd } from "../src/utils/brandHub.js";
import { SITE_URL, ROOT_DOMAIN, storefrontSubdomain } from "../src/config/site.js";
import { dealerSchema } from "../src/utils/dealerSchema.js";
import { COMPARE_PAIRS, comparePair, comparePairPath, pairName } from "../src/config/comparePairs.js";
import { COMPARE_COPY, comparePairData, comparePairJsonLd, pairRows } from "../src/utils/comparePairs.js";
import { DEALS_BASE, DEALS_REMINDER, giftName, offersOf, resolveDealsPath, indexCopy as dealsIndexCopy, brandCopy as dealsBrandCopy, modelCopy as dealsModelCopy, fmtDate as dealsDate } from "../src/config/dealsCopy.js";
import { OG_IMAGES } from "../src/config/ogImages.js";
import { markedPhotoUrl } from "../src/utils/photoMark.js";
import { roundSellers, roundCars } from "../src/utils/sellerProof.js";
// SEO-HUBS: advisor hubs /sales-advisors/... + breadcrumbs on /s/ pages. All rules + words: advisorHubs.js.
import {
  buildDirectory, resolveHub as resolveAdvisorHub, hubCopy as advisorHubCopy, hubFaqs as advisorHubFaqs,
  hubCrumbs as advisorHubCrumbs, hubJsonLd as advisorHubJsonLd, advisorCrumbs, breadcrumbLd as advisorBreadcrumbLd,
  brandName as advisorBrandName, hubPath as advisorHubPath,
} from "../src/utils/advisorHubs.js";
import { OWNER_TEST_SLUGS } from "../src/utils/newsFunnel.js";
// SELLER-PROOF: rounded-down public counts from get_seller_proof(). Any failure = no line.
async function proofCounts() {
  try {
    const [pr] = await sbRpc("get_seller_proof", {});
    const n = roundSellers(pr?.sellers);
    if (n == null) return null;
    return { n, c: roundCars(pr?.cars), paying: pr?.paying };
  } catch { return null; }
}
const proofSentence = (p, lang) => !p ? "" : lang === "en"
  ? (p.c != null ? `${p.n}+ salesmen and ${p.c}+ live cars on Drevo` : `${p.n}+ salesmen use Drevo`)
  : (p.c != null ? `${p.n}+ salesman dan ${p.c}+ kereta aktif di Drevo` : `${p.n}+ salesman guna Drevo`);
// "Apa itu Drevo": Malay first, English under it (mirrors sp2.about in the locale files).
const ABOUT_DREVO = {
  ms: { h: "Apa itu Drevo?", p: "Drevo ialah pasaran kereta Malaysia. Salesman kereta dapat halaman sendiri secara percuma di drevo.my/s/nama, kalkulator loan secara langsung dan CRM untuk lead. Dealer urus lot mereka dengan DrevoOS.", findMe: "Carikan kereta untuk saya", salesmen: "Untuk salesman", dealers: "DrevoOS untuk dealer", calc: "Kalkulator loan", plans: "Pelan", articles: "Artikel" },
  en: { h: "What is Drevo?", p: "Drevo is a Malaysian car marketplace. Car salesmen get a free page of their own at drevo.my/s/name, a live loan calculator and a lead CRM. Dealers run their lot on DrevoOS.", findMe: "Find me a car", salesmen: "For salesmen", dealers: "DrevoOS for dealers", calc: "Loan calculator", plans: "Plans", articles: "Articles" },
};
const aboutDrevoHtml = () => {
  const one = (A, lang) => `<section${lang ? ` lang="${lang}"` : ""}>
    <h2>${esc(A.h)}</h2>
    <p>${esc(A.p)}</p>
    <p><a href="${SITE_URL}/find-me">${esc(A.findMe)}</a> · <a href="${SITE_URL}/for-salesmen">${esc(A.salesmen)}</a> · <a href="${SITE_URL}/dms">${esc(A.dealers)}</a> · <a href="${SITE_URL}/calculator">${esc(A.calc)}</a> · <a href="${SITE_URL}/plans">${esc(A.plans)}</a> · <a href="${SITE_URL}/articles">${esc(A.articles)}</a></p>
    </section>`;
  return `${one(ABOUT_DREVO.ms)}\n    ${one(ABOUT_DREVO.en, "en")}`;
};
import { carSeoCopy, CAR_SEO_DEFAULT_LANG } from "../src/config/carSeoCopy.js";
import { listingSeoCopy, LISTING_SEO_DEFAULT_LANG } from "../src/config/listingSeoCopy.js";
import { dealerShareImage } from "../src/utils/dealerShareImage.js";
import { SOURCE_WORDS, carTitle as storyCar, monthLabel as storyMonth, storyHeadline } from "../src/utils/storyRules.js";
import { hiddenPriceShort } from "../src/utils/hiddenPrice.js";
import { isCrawler } from "../src/config/crawlers.js";

export const config = { runtime: "edge" };

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

// The list lives in src/config/crawlers.js, shared with middleware.js: a visitor sent here but not
// recognised here is sent back to the same page, and round again.
function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Any of our domains (OWN_DOMAINS), so <sub>.drevo.my storefronts work.
function getSubdomain(host) {
  return storefrontSubdomain((host || "").split(":")[0]);
}

const sbHeaders = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };

// A slow or failing database is NOT "this page does not exist". Each read gets
// DB_TIMEOUT_MS; a timeout, a network error or a 5xx throws DbUnavailable, and
// the handler answers 503 + Retry-After (Google retries and keeps the page).
// Returning [] here used to turn a database stall into a 404 for a live car, and a
// read with no time limit left Google waiting ("server connectivity" failures).
const DB_TIMEOUT_MS = 6000;
class DbUnavailable extends Error {}

async function sbRequest(url, init = {}) {
  let res;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(DB_TIMEOUT_MS) });
  } catch {
    throw new DbUnavailable();
  }
  if (res.status >= 500) throw new DbUnavailable();
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function sbFetch(path) {
  const data = await sbRequest(`${SUPABASE_URL}/rest/v1/${path}`, { headers: sbHeaders });
  return Array.isArray(data) ? data : [];
}

// RPC caller — needed for SECURITY DEFINER functions like get_salesman_by_slug,
// which is the only anon-safe path to a salesman profile (RLS blocks anon from
// reading the profiles table directly, so a plain sbFetch would come back empty).
async function sbRpc(fn, body) {
  const data = await sbRequest(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { ...sbHeaders, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (Array.isArray(data)) return data;
  // A PostgREST error body ({code, message}) is not a row.
  if (data && typeof data === "object" && "code" in data && "message" in data) return [];
  return data ? [data] : [];
}

async function getSalesmanData(slug) {
  const [s] = await sbRpc("get_salesman_by_slug", { p_slug: slug });
  return s ?? null;
}

// Query the public_car_listings VIEW: the anon key has no grant on the base
// car_listings table, so hitting it here returned nothing and every car page
// 404'd for crawlers. The view exposes the same columns and is granted to anon.
async function getListingData(slug) {
  const [car] = await sbFetch(
    `public_car_listings?slug=eq.${encodeURIComponent(slug)}&select=brand,model,variant,year,selling_price,mileage,colour,transmission,fuel_type,body_type,engine_cc,images,status,city,state,slug,is_recon,auction_grade,dealer_id,options,features,specs,seller_role,salesman_slug,created_at,is_model_card&limit=1`,
  );
  return car ?? null;
}

async function getDealerData(dealerId) {
  if (!dealerId) return null;
  // Anon has no SELECT on profiles, so a direct profiles read here always came
  // back empty: no car page ever named its seller to Google. The SECURITY
  // DEFINER RPC is the anon-safe path (active dealer/owner rows only). Only the
  // fields the prerender uses are kept — no phone numbers leave this function.
  const [d] = await sbRpc("get_dealer_profile_by_id", { p_dealer_id: dealerId });
  return d ? { dealership: d.site_name || d.dealership, subdomain: d.subdomain, city: d.city, state: d.state } : null;
}

// Who is selling this car, for the page text and the schema. A salesman's car
// credits the agent and links their /s/ page; everything else is the dealer.
async function getSellerData(car) {
  if (car.seller_role === "salesman") {
    // salesman_slug is empty on most agent cars (17 of 18 live on 2026-11-04),
    // so look the agent up by the listing's dealer_id the way the car page
    // does (CarDetailPage get_salesman_by_id). Slug-only meant Google saw no
    // seller and no link to the agent's /s/ page on almost every agent car.
    const s = car.salesman_slug
      ? await getSalesmanData(car.salesman_slug)
      : car.dealer_id
        ? (await sbRpc("get_salesman_by_id", { p_id: car.dealer_id }))[0] ?? null
        : null;
    if (s?.slug) {
      return {
        kind: "agent",
        dealership: s.full_name || s.site_name || s.dealership || s.slug,
        url: `${SITE_URL}/s/${encodeURIComponent(s.slug)}`,
        city: s.city, state: s.state,
      };
    }
  }
  return getDealerData(car.dealer_id);
}

// Anon has no SELECT on profiles, so the direct profiles read this replaced
// always came back empty: every storefront then listed EVERY dealer's cars
// under its own /cars/ URLs (duplicate addresses for Google). The SECURITY
// DEFINER RPC is the same lookup the storefront itself uses (useTenant.js).
async function getDealerBySubdomain(subdomain) {
  if (!subdomain) return null;
  const [dealer] = await sbRpc("get_dealer_profile_by_subdomain", { p_subdomain: subdomain });
  return dealer?.id ? dealer : null;
}

// The one address a car lives at, matching CarDetailPage's canonical:
// drevo.my/showroom/<slug>, for EVERY seller, storefront dealers included
// (SEO-1, owner 2026-12-09). Storefront cars used to canonicalise to
// <sub>.drevo.my/cars/<slug>; Google treats each subdomain as a new site, so
// 164 of 187 live cars built up a brand-new subdomain instead of drevo.my.
// The storefront still SHOWS its cars at /cars/<slug>; it just no longer
// claims to be their real page.
function carCanonical(car) {
  return `${SITE_URL}/showroom/${encodeURIComponent(car.slug)}`;
}
// Same rule, for list rows.
function carHref(c) {
  return carCanonical(c);
}

async function getRecentListings(dealerId, limit = 48) {
  // The showroom list leaves out new-car model cards (one per advisor per model;
  // they live on /new-cars/:brand/:model). A dealer's own storefront keeps them.
  const filter = dealerId ? `&dealer_id=eq.${dealerId}` : "&is_model_card=eq.false";
  return sbFetch(
    `public_car_listings?status=eq.available${filter}&select=slug,dealer_id,brand,model,variant,year,selling_price,mileage,state&order=created_at.desc&limit=${limit}`,
  );
}

// A salesman's cars, collected the SAME way the mini page (SalesmanProfilePage)
// does: cars they own + cars assigned to them + dealer cars they feature via
// salesman_listings. Owned-only missed the last two, so a salesman under a
// dealer showed Google "New listings coming soon" over a page full of cars.
const SALESMAN_CAR_COLS = "id,slug,dealer_id,brand,model,variant,year,selling_price,mileage,state,images,status,condition,is_model_card";
async function getSalesmanCars(id) {
  const live = "status=in.(available,reserved)";
  const [owned, assigned, featured, stats] = await Promise.all([
    sbFetch(`public_car_listings?dealer_id=eq.${id}&${live}&select=${SALESMAN_CAR_COLS}&order=created_at.desc&limit=48`),
    sbFetch(`public_car_listings?assigned_to=eq.${id}&${live}&select=${SALESMAN_CAR_COLS}&order=created_at.desc&limit=48`),
    sbRpc("get_salesman_featured_listings", { p_salesman_id: id }),
    sbFetch(`seller_public_stats?seller_id=eq.${id}&select=sold_count&limit=1`),
  ]);
  const seen = new Set();
  const cars = [...owned, ...assigned, ...featured.filter((c) => ["available", "reserved"].includes(c.status))]
    .filter((c) => c?.slug && !seen.has(c.id) && seen.add(c.id))
    .slice(0, 48);
  return { cars, soldCount: Number(stats[0]?.sold_count) || 0 };
}

// ── Brand/model hubs (/used-cars/...) ────────────────────────────────────────
// All grouping + copy lives in src/utils/modelHubs.js (shared with the SPA page
// and the sitemap). Here: fetch the rows, render crawler HTML.
async function getHubs() {
  const rows = await sbFetch(`public_car_listings?status=in.(${[...HUB_LIVE, "sold"].join(",")})&is_model_card=eq.false&select=${HUB_ROW_COLS}&limit=5000`);
  return buildHubs(rows);
}

async function getHubCars(brand, model) {
  const or = encodeURIComponent(`(${hubCarFilter(brand, model)})`);
  return sbFetch(
    `public_car_listings?status=in.(${HUB_LIVE.join(",")})&is_model_card=eq.false&or=${or}&select=slug,dealer_id,brand,model,variant,year,selling_price,mileage,state,images&order=created_at.desc&limit=48`,
  );
}

const crumbHtml = (crumbs) =>
  `<nav aria-label="Breadcrumb">${crumbs.map((c) => `<a href="${SITE_URL}${c.path === "/" ? "" : c.path}">${esc(c.name)}</a>`).join(" › ")}</nav>`;

// I18N-7: Malay first, English kept in a block under it (same shape as buildListingHtml).
const LOCALE_HEAD = `\n  <meta property="og:locale" content="ms_MY" />\n  <meta property="og:locale:alternate" content="en_MY" />`;
const NEWCAR_L = {
  ms: { official: "Harga rasmi", variant: "Varian", ask: "Tanya penasihat", road: (b) => `Atas jalan tanpa insurans, seperti yang diterbitkan ${b}.`, advisors: (n) => `Penasihat yang menjual ${n}`, none: "Belum ada penasihat yang menyenaraikan model ini di Drevo.", offerFrom: (n, a) => `Tawaran ${n} daripada ${a}`, advisor: "Penasihat", browse: "Layari kereta terpakai", english: "English",
    allModels: (b) => `Semua model ${b}`, from: "dari", variants: (n) => `${n} varian`, prices: "Harga rasmi, untuk Semenanjung Malaysia, atas jalan tanpa insurans.", questions: (b) => `Soalan tentang ${b}`, others: "Jenama kereta baharu lain", newB: (b) => `${b} baharu` },
  en: { official: "Official price", variant: "Variant", ask: "Ask an advisor", road: (b) => `On the road without insurance, as published by ${b}.`, advisors: (n) => `Advisors who sell the ${n}`, none: "No advisor lists this model on Drevo yet.", offerFrom: (n, a) => `${n} offer from ${a}`, advisor: "Advisor", browse: "Browse used cars", english: "English",
    allModels: (b) => `All ${b} models`, from: "from", variants: (n) => `${n} ${n === 1 ? "variant" : "variants"}`, prices: "Prices are official, for Peninsular Malaysia, on the road without insurance.", questions: (b) => `${b} questions`, others: "Other new car brands", newB: (b) => `New ${b}` },
};

const HUB_L = {
  ms: { guideHead: (n) => `Sebelum beli ${n} terpakai`, find: "Namakan kereta anda di Find Me", modelGuides: "Panduan model popular", used: (b) => `${b} terpakai`, modelsFor: (b) => `Model ${b} yang dijual`, others: (b) => `Model ${b} yang lain`, byYear: (n) => `Harga mintaan ${n} ikut tahun`, guide: "Panduan pembeli", faq: "Soalan lazim", browse: "Layari semua kereta terpakai", calc: "Kalkulator loan kereta", guides: "Panduan pembeli", alt: (n, st) => `${n} dijual${st ? ` di ${st}` : ""}`, english: "English", crumbs: "ms" },
  en: { guideHead: (n) => `Before you buy a used ${n}`, find: "Name your car on Find Me", modelGuides: "Popular model guides", used: (b) => `Used ${b}`, modelsFor: (b) => `${b} models for sale`, others: (b) => `Other ${b} models`, byYear: (n) => `${n} asking prices by year`, guide: "Buyer's guide", faq: "FAQ", browse: "Browse all used cars", calc: "Car loan calculator", guides: "Buyer's guide", alt: (n, st) => `${n} for sale${st ? ` in ${st}` : ""}`, english: "English", crumbs: "en" },
};

function buildHubHtml(hubs, brand, model, cars) {
  const canonical = `${SITE_URL}${model ? model.path : brand ? brand.path : HUB_BASE}`;
  const carItems = cars.map((c) => {
    const name = [c.year, c.brand, c.model, c.variant].filter(Boolean).join(" ");
    const price = c.selling_price ? `RM ${Number(c.selling_price).toLocaleString("en-MY")}` : hiddenPriceShort(LISTING_SEO_DEFAULT_LANG);
    const km = c.mileage ? ` · ${Number(c.mileage).toLocaleString("en-MY")} km` : "";
    return `<li><a href="${esc(carHref(c))}">${esc(name)}</a> — ${esc(price)}${esc(km)}${c.state ? ` · ${esc(c.state)}` : ""}</li>`;
  }).join("\n      ");
  const hubLink = (h, label) => `<li><a href="${SITE_URL}${h.path}">${esc(label)}</a> (${h.count})</li>`;
  // Google builds the photo strip under a search result from <img> tags it can
  // read, and bots never run the SPA. First photo of the first few cars only.
  const photosFor = (L) => brand
    ? cars.filter((c) => c.images?.[0]).slice(0, 6).map((c) => {
        const name = [c.year, c.brand, c.model, c.variant].filter(Boolean).join(" ");
        return `<a href="${esc(carHref(c))}"><img src="${esc(c.images[0])}" alt="${esc(L.alt(name, c.state))}" width="800" height="600" loading="lazy" /></a>`;
      }).join("\n      ")
    : "";
  const parts = (lang) => {
    const L = HUB_L[lang];
    const copy = hubCopy(brand, model, lang);
    const guide = model ? MODEL_GUIDES[model.path] : null;
    let nav = "";
    if (!brand) {
      nav = hubs.map((b) => `<h2><a href="${SITE_URL}${b.path}">${esc(L.used(b.brand))}</a> (${b.count})</h2><ul>${b.models.map((m) => hubLink(m, `${b.brand} ${m.model}`)).join("")}</ul>`).join("\n    ");
    } else if (!model) {
      nav = `<h2>${esc(L.modelsFor(brand.brand))}</h2><ul>${brand.models.map((m) => hubLink(m, `${brand.brand} ${m.model}`)).join("")}</ul>`;
    } else {
      const others = brand.models.filter((m) => m.slug !== model.slug);
      nav = others.length ? `<h2>${esc(L.others(brand.brand))}</h2><ul>${others.map((m) => hubLink(m, `${brand.brand} ${m.model}`)).join("")}</ul>` : "";
    }
    const photos = photosFor(L);
    const inner = `${photos ? `<div>\n      ${photos}\n    </div>` : ""}
    ${brand && cars.length ? `<h2>${esc(copy.listName)}</h2>\n    <ul>\n      ${carItems}\n    </ul>` : ""}
    ${guide ? `<h2>${esc(L.guideHead(`${brand.brand} ${model.model}`))}</h2>\n    <ul>${guide[lang].map((t) => `<li>${esc(t)}</li>`).join("")}</ul>\n    <ul>${modelGuideLinks(guide).map((g) => `<li><a href="${SITE_URL}${g.path}">${esc(g.title)}</a></li>`).join("")}</ul>` : ""}
    ${model ? `<p><a href="${esc(SITE_URL + findMePath(brand.brand, model.model))}">${esc(L.find)}</a></p>` : ""}
    ${!brand ? `<h2>${esc(L.modelGuides)}</h2><ul>${Object.entries(MODEL_GUIDES).map(([path, g]) => `<li><a href="${SITE_URL}${path}">${esc(`${g.brand} ${g.model}`)}</a></li>`).join("")}</ul>` : ""}
    ${model && model.byYear.length > 1 ? `<h2>${esc(L.byYear(`${brand.brand} ${model.model}`))}</h2>\n    <ul>${model.byYear.map((y) => `<li>${esc(yearLine(y, lang))}</li>`).join("")}</ul>` : ""}
    ${model && HUB_GUIDES[model.path] ? `<p>${esc(L.guide)}: <a href="${SITE_URL}${HUB_GUIDES[model.path].path}">${esc(HUB_GUIDES[model.path].title)}</a></p>` : ""}
    ${nav}
    ${copy.faqs.length ? `<h2>${esc(L.faq)}</h2>\n    ${faqHtml(copy.faqs)}` : ""}
    <p><a href="${SITE_URL}/showroom">${esc(L.browse)}</a> · <a href="${SITE_URL}/calculator">${esc(L.calc)}</a> · <a href="${SITE_URL}/guides/buying">${esc(L.guides)}</a></p>`;
    return { copy, inner };
  };
  const ms = parts("ms");
  const en = parts("en");
  const crumbs = hubCrumbs(brand, model, "ms");
  const listLd = cars.length
    ? {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: ms.copy.listName,
        numberOfItems: cars.length,
        itemListElement: cars.map((c, i) => ({
          "@type": "ListItem", position: i + 1, url: carHref(c),
          name: [c.year, c.brand, c.model, c.variant].filter(Boolean).join(" "),
        })),
      }
    : null;
  const body = `  <main>
    ${crumbHtml(crumbs)}
    <h1>${esc(ms.copy.h1)}</h1>
    <p>${esc(ms.copy.intro)}</p>
    ${ms.inner}
    <section lang="en">
    <h2>${esc(HUB_L.en.english)}</h2>
    <p><strong>${esc(en.copy.h1)}</strong></p>
    <p>${esc(en.copy.intro)}</p>
    ${en.inner}
    </section>
  </main>`;
  return htmlShell({
    lang: "ms",
    title: ms.copy.title,
    description: ms.copy.description,
    canonical,
    image: cars[0]?.images?.[0] || undefined,
    jsonLd: [breadcrumbLd(crumbs, SITE_URL), listLd, faqLd(ms.copy.faqs)],
    body,
    extraHead: LOCALE_HEAD,
  });
}

// NEWCAR-1: /new-cars/:brand/:model. Same copy as NewCarModelPage (newCars.js).
// Prices and advisor names only; no numbers -- WhatsApp is never linked here.
function buildNewModelHtml(brand, rows, advisors) {
  const model = rows[0].model;
  const canonical = `${SITE_URL}${newModelPath(brand, model)}`;
  const section = (lang) => {
    const L = NEWCAR_L[lang];
    const copy = newModelCopy(brand, model, rows, lang);
    const head = PRICE_ZONES.map((z) => `<th>${esc(z.label)}</th>`).join("");
    const trs = rows.map((r) => `<tr><td>${esc(`${modelDisplayName(brand, r.model)} ${r.variant}`)}</td>${PRICE_ZONES.map((z) => `<td>${esc(newRm(r[z.col]) || L.ask)}</td>`).join("")}</tr>`).join("\n      ");
    // Each advisor links to their card for the model (the cards canonicalise back here) and to their page.
    const advLis = advisors.map((a) => {
      const name = esc(a.full_name || L.advisor);
      const where = a.city || a.state ? ` (${esc([a.city, a.state].filter(Boolean).join(", "))})` : "";
      const card = a.card_slug ? ` <a href="${SITE_URL}/showroom/${encodeURIComponent(a.card_slug)}">${esc(L.offerFrom(modelDisplayName(brand, model), a.full_name || L.advisor))}</a>` : "";
      return `<li><a href="${SITE_URL}/s/${encodeURIComponent(a.slug)}">${name}</a>${where}${card}</li>`;
    }).join("");
    return { copy, html: `<h2>${esc(L.official)}</h2>
    <table>
      <tr><th>${esc(L.variant)}</th>${head}</tr>
      ${trs}
    </table>
    <p>${esc(L.road(brand))}</p>
    <h2>${esc(L.advisors(modelDisplayName(brand, model)))}</h2>
    ${advLis ? `<ul>${advLis}</ul>` : `<p>${esc(L.none)}</p>`}
    <p><a href="${SITE_URL}/showroom">${esc(L.browse)}</a></p>` };
  };
  const ms = section("ms");
  const en = section("en");
  const body = `  <main>
    <h1>${esc(ms.copy.h1)}</h1>
    <p>${esc(ms.copy.intro)}</p>
    ${ms.html}
    <section lang="en">
    <h2>${esc(NEWCAR_L.en.english)}</h2>
    <p><strong>${esc(en.copy.h1)}</strong></p>
    <p>${esc(en.copy.intro)}</p>
    ${en.html}
    </section>
  </main>`;
  return htmlShell({ lang: "ms", title: ms.copy.title, description: ms.copy.description, canonical, image: OG_IMAGES.newCars, body, extraHead: LOCALE_HEAD });
}

// NEWCAR-SEO: a search-ready model page, one language per address. Same words and figures as
// NewCarModelPage + SeoSections (utils/newCarSeo.js).
function buildSeoModelHtml(cfg, lang, rows, advisors, photo, related) {
  const c = seoContent(cfg, rows, lang);
  const L = NEWCAR_L[lang];
  const table = (head, body) => `<table>\n      <tr>${head}</tr>\n      ${body}\n    </table>`;
  const th = (x) => `<th>${esc(x)}</th>`;
  const td = (x) => `<td>${esc(x)}</td>`;
  const advLis = advisors.map((a) => {
    const where = a.city || a.state ? ` (${esc([a.city, a.state].filter(Boolean).join(", "))})` : "";
    return `<li><a href="${SITE_URL}/s/${encodeURIComponent(a.slug)}">${esc(a.full_name || L.advisor)}</a>${where}</li>`;
  }).join("");
  const crumbs = [{ name: "Drevo", path: "/" }, { name: cfg.brand, path: `/new-cars/${cfg.brand.toLowerCase()}` }, { name: cfg.model, path: seoPath(cfg, lang) }];
  const body = `  <main>
    ${crumbHtml(crumbs)}
    <h1>${esc(c.h1)}</h1>
    ${photo ? `<img src="${esc(photo)}" alt="${esc(c.name)}" width="960" />` : ""}
    <p>${esc(c.intro)}</p>
    <h2>${esc(c.priceH)}</h2>
    ${table([c.cols.variant, c.cols.pen, c.cols.east, c.cols.mo(7), c.cols.mo(9)].map(th).join(""),
      c.priceRows.map((p) => `<tr>${th(p.variant)}${td(p.pen ? newRm(p.pen) : c.ask)}${td(p.east ? newRm(p.east) : c.ask)}${p.monthly.map((m) => td(m ? newRm(m) : "-")).join("")}</tr>`).join("\n      "))}
    <p>${esc(c.priceNote)}</p>
    ${c.promos.length ? `<h2>${esc(c.promoH)}</h2>${c.promos.map((p) => `<p>${esc(p)}</p>`).join("")}` : ""}
    ${c.compare.length ? `<h2>${esc(c.compareH)}</h2>
    ${table(th("") + c.variantNames.map(th).join(""), c.compare.map((r) => `<tr>${th(r.label)}${r.values.map(td).join("")}</tr>`).join("\n      "))}
    ${c.compareNote ? `<p>${esc(c.compareNote)}</p>` : ""}` : ""}
    ${c.size.length ? `<h2>${esc(c.sizeH)}</h2>
    <ul>${c.size.map((x) => `<li>${esc(x.label)}: ${esc(x.value)}</li>`).join("")}</ul>
    <p>${esc(c.sizeNote)}</p>` : ""}
    <h2>${esc(L.advisors(c.name))}</h2>
    ${advLis ? `<ul>${advLis}</ul>` : `<p>${esc(L.none)}</p>`}
    <h2>${esc(c.faqH)}</h2>
    ${c.faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n    ")}
    ${related.length ? `<p>${esc(c.relatedH)}: ${related.map((m) => `<a href="${SITE_URL}${newModelPath(cfg.brand, m)}">${esc(`${cfg.brand} ${m}`)}</a>`).join(", ")}</p>` : ""}
    <p>${esc(c.sourcesH)}: ${c.sources.map((x) => `<a href="${esc(x.url)}" rel="noopener">${esc(x.name)}</a>`).join(", ")}</p>
    <p><a href="${SITE_URL}${c.otherLang.href}">${esc(c.otherLang.label)}</a></p>
  </main>`;
  const alternates = seoAlternates(cfg, SITE_URL).map((a) => `\n  <link rel="alternate" hreflang="${a.lang}" href="${esc(a.href)}" />`).join("");
  return htmlShell({
    lang, title: c.title, description: c.description, canonical: `${SITE_URL}${seoPath(cfg, lang)}`, image: OG_IMAGES.newCars,
    jsonLd: seoJsonLd(cfg, c, rows, SITE_URL, photo), body,
    extraHead: `\n  <meta property="og:locale" content="${lang === "ms" ? "ms_MY" : "en_MY"}" />${alternates}`,
  });
}

// CMP-PAIRS: /compare/<pair>. Same words and figures as ComparePairPage (utils/comparePairs.js).
const pairLinks = (title, exclude) => `<h2>${esc(title)}</h2>
    <ul>${COMPARE_PAIRS.filter((p) => p.slug !== exclude).map((p) => `<li><a href="${SITE_URL}${comparePairPath(p.slug)}">${esc(pairName(p))}</a></li>`).join("")}</ul>`;

function buildComparePairHtml(pair, allRows) {
  const section = (lang) => {
    const L = COMPARE_COPY[lang];
    const d = comparePairData(pair, allRows, lang);
    const th = (x) => `<th>${esc(x)}</th>`;
    const tr = (cells) => `<tr>${cells}</tr>`;
    const main = pairRows(d.a.variants[0], d.b.variants[0], lang)
      .map((r) => tr(`${th(r.label)}<td>${esc(r.a)}</td><td>${esc(r.b)}</td>`)).join("\n      ");
    const prices = [d.a, d.b].map((s) => `<h3>${esc(s.full)}</h3>
    <table>
      ${tr([L.variant, L.price, L.monthly].map(th).join(""))}
      ${s.variants.map((v) => tr(`${th(v.label)}<td>${esc(newRm(v.price))}</td><td>${esc(newRm(v.monthly))}</td>`)).join("\n      ")}
    </table>
    <p><a href="${SITE_URL}${newModelPath(s.brand, s.model)}">${esc(`${L.model}: ${s.full}`)}</a></p>`).join("\n    ");
    const near = d.matches.map((m) => `<h3>${esc(m.heading)}</h3><ul>${m.cols.map((c) => `<li>${esc(`${c.name}: ${c.price}. ${c.has.join(", ")}`)}</li>`).join("")}</ul>`).join("");
    return { d, L, html: `<h2>${esc(L.main)}</h2>
    <table>
      ${tr(`<th></th>${th(`${d.a.model} ${d.a.variants[0].label}`)}${th(`${d.b.model} ${d.b.variants[0].label}`)}`)}
      ${main}
    </table>
    ${near ? `<h2>${esc(L.near)}</h2>${near}` : ""}
    <h2>${esc(L.all)}</h2>
    ${prices}
    <h2>${esc(L.faq)}</h2>
    ${d.faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n    ")}
    <p>${esc(L.checked(d.checked))}. ${esc(L.sourceText)}</p>` };
  };
  const ms = section("ms");
  const en = section("en");
  const body = `  <main>
    ${crumbHtml([{ name: "Drevo", path: "/" }, { name: ms.L.crumb, path: "/compare" }, { name: ms.d.short, path: comparePairPath(pair.slug) }])}
    <h1>${esc(ms.d.h1)}</h1>
    <p>${esc(ms.d.lead)}</p>
    ${ms.html}
    ${pairLinks(ms.L.other, pair.slug)}
    <section lang="en">
    <h2>${esc(en.L.english)}</h2>
    <p><strong>${esc(en.d.h1)}</strong></p>
    <p>${esc(en.d.lead)}</p>
    ${en.html}
    </section>
  </main>`;
  return htmlShell({ lang: "ms", title: ms.d.title, description: ms.d.description, canonical: `${SITE_URL}${comparePairPath(pair.slug)}`, image: OG_IMAGES.newCars, jsonLd: comparePairJsonLd(pair, ms.d, SITE_URL, "ms"), body, extraHead: LOCALE_HEAD });
}

// OFFERS-1: /deals, /deals/:brand, /deals/:brand/:model. Same words as DealsPage (src/config/dealsCopy.js). An offer is the
// advisor's own claim, so every page says so. The rows come from get_deals(): public names, no phone number.
function buildDealsHtml(hit) {
  const { brand, model, groups, grp } = hit;
  const own = (r) => `<a href="${SITE_URL}/s/${encodeURIComponent(r.slug)}">${esc(r.full_name || r.slug)}</a>`;
  let copy, canonical, main;
  if (model) {
    const offers = hit.offers;
    copy = dealsModelCopy(brand, model, offers);
    canonical = `${SITE_URL}${grp.models.find((m) => m.model === model).path}`;
    const items = offers.map((o) => {
      const gifts = (o.gifts || []).map(giftName).filter(Boolean);
      const where = [o.city, o.state].filter(Boolean).join(", ");
      return `<li><h3>${own(o)}${o.is_verified ? " (verified)" : ""}</h3>${where ? `<p>${esc(where)}</p>` : ""}${Number(o.rebate) > 0 ? `<p>Rebate: up to ${esc(newRm(o.rebate))}</p>` : ""}${gifts.length ? `<p>Gifts: ${esc(gifts.join(", "))}</p>` : ""}${o.other ? `<p>${esc(o.other)}</p>` : ""}<p>Offer ${hasEnded(o.until, malaysiaDate()) ? "ended" : "ends"} ${esc(dealsDate(o.until))}</p><p>${esc(offerNote(o.until, malaysiaDate(), "en"))}</p></li>`;
    }).join("");
    main = `<main>
    <h1>${esc(copy.h1)}</h1>
    <p>${esc(copy.intro)}</p>
    <ul>${items}</ul>
    <p>${esc(DEALS_REMINDER)}</p>
    <p><a href="${SITE_URL}${newModelPath(brand, model)}">${esc(modelDisplayName(brand, model))} official prices</a> · <a href="${SITE_URL}${grp.path}">All ${esc(brand)} offers</a> · <a href="${SITE_URL}${DEALS_BASE}">Drevo Deals</a></p>
  </main>`;
  } else if (brand) {
    copy = dealsBrandCopy(brand, grp);
    canonical = `${SITE_URL}${grp.path}`;
    main = `<main>
    <h1>${esc(copy.h1)}</h1>
    <p>${esc(copy.intro)}</p>
    <ul>${grp.models.map((m) => `<li><a href="${SITE_URL}${m.path}">${esc(modelDisplayName(brand, m.model))}</a>: ${m.count === 1 ? "1 offer" : `${m.count} offers`}</li>`).join("")}</ul>
    <p>${esc(DEALS_REMINDER)}</p>
    <p><a href="${SITE_URL}${brandHubPath(brand)}">New ${esc(brand)} prices</a> · <a href="${SITE_URL}${DEALS_BASE}">Drevo Deals</a></p>
  </main>`;
  } else {
    copy = dealsIndexCopy(groups);
    canonical = `${SITE_URL}${DEALS_BASE}`;
    main = `<main>
    <h1>${esc(copy.h1)}</h1>
    <p>${esc(copy.intro)}</p>
    ${groups.map((g) => `<h2><a href="${SITE_URL}${g.path}">${esc(g.brand)} offers</a></h2><ul>${g.models.map((m) => `<li><a href="${SITE_URL}${m.path}">${esc(modelDisplayName(g.brand, m.model))}</a>: ${m.count === 1 ? "1 offer" : `${m.count} offers`}</li>`).join("")}</ul>`).join("")}
    <p>${esc(DEALS_REMINDER)}</p>
  </main>`;
  }
  // /deals with nothing on it yet stays out of the index until the first offer.
  return htmlShell({ title: copy.title, description: copy.description, canonical, image: OG_IMAGES.deals, body: `  ${main}`, ...(groups.length ? {} : { robots: "noindex, follow" }) });
}

// BRAND-HUB: /new-cars/:brand. Same copy as BrandHubPage (brandHub.js). Prices, photos and links only.
function buildBrandHubHtml(brand, models) {
  const section = (lang) => {
    const L = NEWCAR_L[lang];
    const copy = brandHubCopy(brand, models, new Date(), lang);
    const faqs = brandHubFaqs(brand, models, new Date(), lang);
    const groups = brandHubGroups(brand, models, lang);
    const cards = models.map((m) => `<li>${m.photo ? `<img src="${esc(m.photo)}" alt="${esc(m.name)}" width="400" height="225" /> ` : ""}<a href="${SITE_URL}${m.path}">${esc(m.name)}</a> ${L.from} ${esc(newRm(m.from))} (${L.variants(m.nVariants)})</li>`).join("");
    const secs = groups.map((g) => `<h3>${esc(g.h2)}</h3><p>${esc(g.text)}</p><ul>${g.ms.map((m) => `<li><a href="${SITE_URL}${m.path}">${esc(m.name)}</a></li>`).join("")}</ul>`).join("");
    const faqHtml = faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("");
    const others = NEW_CAR_BRANDS.filter((b) => b !== brand).map((b) => `<li><a href="${SITE_URL}${brandHubPath(b)}">${esc(L.newB(b))}</a></li>`).join("");
    return { copy, faqs, html: `<h2>${esc(L.allModels(brand))}</h2>
    <ul>${cards}</ul>
    <p>${esc(L.prices)}</p>
    ${secs}
    ${lang === "ms" ? `<h2>${esc(copy.malay.h2)}</h2>
    <p>${esc(copy.malay.text)} <a href="${SITE_URL}${copy.malay.loanHref}">${esc(copy.malay.loanLabel)}</a></p>` : ""}
    <h2>${esc(L.questions(brand))}</h2>
    ${faqHtml}
    <h2>${esc(L.others)}</h2>
    <ul>${others}</ul>` };
  };
  const ms = section("ms");
  const en = section("en");
  const body = `  <main>
    <h1>${esc(ms.copy.h1)}</h1>
    <p>${esc(ms.copy.intro)}</p>
    ${ms.html}
    <section lang="en">
    <h2>${esc(NEWCAR_L.en.english)}</h2>
    <p><strong>${esc(en.copy.h1)}</strong></p>
    <p>${esc(en.copy.intro)}</p>
    ${en.html}
    </section>
  </main>`;
  const image = models.find((m) => m.photo)?.photo || undefined;
  return htmlShell({ lang: "ms", title: ms.copy.title, description: ms.copy.description, canonical: `${SITE_URL}${brandHubPath(brand)}`, jsonLd: brandHubJsonLd(brand, models, ms.faqs, SITE_URL), body, extraHead: LOCALE_HEAD, ...(image ? { image } : {}) });
}

// LOAN-SEO: /kalkulator-loan/:brand. Same copy + maths as BrandLoanPage (brandLoan.js).
function buildBrandLoanHtml(brand, models) {
  const copy = loanCopy(brand, models);
  const head = LOAN_TENURES.map((y) => `<th>${y} tahun</th>`).join("");
  const tables = models.map((m) => {
    const g = modelGuide(brand, m, copy.rate);
    const picks = g.picks.length > 1 ? `<h4>${esc(`${modelDisplayName(brand, m.model)}`)} varian mana untuk anda?</h4>
    <ul>${g.picks.map((p) => `<li><strong>${esc(p.labels.join(" / "))}: ${esc(p.variant)} (${esc(rmLoan(p.price))})</strong>. ${esc(p.why.map((w) => w[0].toUpperCase() + w.slice(1)).join(" "))}</li>`).join("")}</ul>` : "";
    const steps = g.steps.some((x) => x.items.length) ? `<h4>Apa yang anda dapat bila naik varian</h4>
    <ul>${g.steps.map((x) => `<li>${esc(`${x.over} ke ${x.variant}: +${rmLoan(x.plus)} (lebih kurang +${rmLoan(x.plusMo)} sebulan)${x.items.length ? `. Tambah: ${x.items.join(", ")}` : ""}.`)}</li>`).join("")}</ul>` : "";
    const c = g.costs;
    const costs = [
      `Gaji bersih sekitar ${rmLoan(c.salary)} untuk ansuran ${rmLoan(c.mo9)} (${m.variants[0].variant}, 9 tahun).`,
      c.roadTax != null ? `Cukai jalan ${rmLoan(c.roadTax)} setahun.` : "",
      c.insurance != null ? `Insurans sekitar ${rmLoan(c.insurance)} setahun tanpa NCD.` : "",
      c.fuel != null ? `Minyak sekitar ${rmLoan(c.fuel)} setahun (15,000 km, RON95).` : "",
      "Semua anggaran.",
    ].filter(Boolean).join(" ");
    return `<h3><a href="${SITE_URL}${m.path}">${esc(`${modelDisplayName(brand, m.model)}`)}</a></h3>
    ${g.facts ? `<p>${esc(g.facts)}</p>` : ""}
    <table>
      <tr><th>Varian</th><th>Harga</th>${head}</tr>
      ${m.variants.map((v) => `<tr><td>${esc(v.variant)}</td><td>${esc(rmLoan(v.price))}</td>${LOAN_TENURES.map((y) => `<td>${esc(rmLoan(loanMonthly(v.price, { years: y, rate: copy.rate })))}</td>`).join("")}</tr>`).join("\n      ")}
    </table>
    ${picks}
    ${steps}
    <p>${esc(costs)}</p>`;
  }).join("\n    ");
  const reading = loanSections(brand, models, copy.rate).map((x) => `<h2>${esc(x.h)}</h2>
    ${x.p.map((t) => `<p>${esc(t)}</p>`).join("\n    ")}${x.list ? `\n    <ul>${x.list.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}`).join("\n    ");
  const faqs = copy.faqs.map((f) => `<h3>${esc(f.q)}</h3>\n    <p>${esc(f.a)}</p>`).join("\n    ");
  const others = NEW_CAR_BRANDS.filter((b) => b !== brand).map((b) => `<a href="${SITE_URL}${loanPath(b)}">Kalkulator loan ${esc(b)}</a>`).join(" · ");
  const body = `  <main>
    <h1>${esc(copy.h1)}</h1>
    <p>${esc(copy.intro)}</p>
    <h2>Ansuran bulanan semua varian ${esc(brand)} (${esc(brand)} loan calculator)</h2>
    <p>Deposit ${LOAN_DEPOSIT_PCT}%, ${copy.rate}% EIR atas baki berkurangan, harga rasmi Semenanjung tanpa insurans. Bank yang menentukan kadar dan kelulusan.</p>
    ${tables}
    ${reading}
    <h2>Soalan lazim</h2>
    ${faqs}
    <p><a href="${SITE_URL}/articles/cara-kira-loan-kereta-excel">Cara kira loan kereta guna Excel (template percuma)</a> · <a href="${SITE_URL}/articles/car-loan-malaysia-flat-rate-vs-eir">Flat rate vs EIR</a> · <a href="${SITE_URL}/for-salesmen">Live presentation untuk sales advisor</a></p>
    <p>${others} · <a href="${SITE_URL}/calculator">Kalkulator loan kereta terpakai</a></p>
  </main>`;
  return htmlShell({ lang: "ms", title: copy.title, description: copy.description, canonical: `${SITE_URL}${loanPath(brand)}`, jsonLd: [loanFaqLd(copy.faqs)], body });
}

// ── HTML shell ────────────────────────────────────────────────────────────────
// ogUrl: the address a share stands for; differs from canonical only on a
// new-car model card (canonical = the model page, og:url = the card itself).
function htmlShell({ lang = "en", title, ogTitle = title, siteName = "drevo.my", description, canonical, ogUrl = canonical, image = OG_IMAGES.marketplace, robots, jsonLd = [], body, ogType = "website", extraHead = "" }) {
  const ld = jsonLd
    .filter(Boolean)
    // "<" escaped as \u003c: JSON-LD carries seller-typed text, and a literal
    // "</script>" in it would end the tag and run whatever follows.
    .map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`)
    .join("\n  ");
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  ${robots ? `<meta name="robots" content="${esc(robots)}" />` : `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />`}
  <link rel="canonical" href="${esc(canonical)}" />
  <meta property="og:type" content="${ogType}" />${extraHead}
  <meta property="og:site_name" content="${esc(siteName)}" />
  <meta property="og:url" content="${esc(ogUrl)}" />
  <meta property="og:title" content="${esc(ogTitle)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:image" content="${esc(image)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(ogTitle)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(image)}" />
  ${ld}
</head>
<body>
${body}
</body>
</html>`;
}

// Feature tags a buyer might search by ("bucket seats", "carbon pack", "360
// camera"). Prefer the structured options/features columns; fall back to specs
// only when it's a short, clean comma list, not a multi-line WhatsApp/emoji
// spec-sheet blob. De-duped and capped so alt/description stay natural.
function parseTags(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((s) => String(s).trim()).filter(Boolean);
  return String(raw).split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}
function carFeatures(car) {
  let tags = [...parseTags(car.options), ...parseTags(car.features)];
  if (!tags.length) {
    const s = (car.specs || "").trim();
    if (s && s.length <= 200 && !/[\n\r]|[─-➿]|[\u{1F000}-\u{1FAFF}]/u.test(s)) {
      tags = parseTags(s);
    }
  }
  const seen = new Set();
  return tags
    .filter((t) => {
      const k = t.toLowerCase();
      if (seen.has(k) || t.length > 40) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 12);
}

// The seller's own write-up ("About this car" in CarForm, stored in `specs`).
// The most specific text a car page has, and the only part not assembled from
// structured fields, so it is what separates one Alphard page from the next.
// Sellers paste WhatsApp-style markdown (**bold**, bullets); strip the markers.
function sellerText(car) {
  return String(car.specs || "")
    .replace(/\*\*|__/g, "")
    .split(/\n+/).map((l) => l.replace(/^\s*[•*\-]\s*/, "").trim()).filter(Boolean);
}

// ── Car detail ────────────────────────────────────────────────────────────────
function buildCarSchema(car, dealer, canonicalUrl, feats = [], code = null, lang = CAR_SEO_DEFAULT_LANG) {
  const C = carSeoCopy(lang);
  const baseName = [car.year, car.brand, car.model, car.variant].filter(Boolean).join(" ");
  const name = code ? `${baseName} (${code})` : baseName;
  const dealerUrl = dealer?.subdomain ? `https://${dealer.subdomain}.${ROOT_DOMAIN}` : SITE_URL;
  return JSON.parse(JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Car",
    name,
    description: (() => {
      const own = sellerText(car).join(" ");
      return own.length >= 40
        ? own.slice(0, 500)
        : C.schemaDescription({ name, colour: car.colour, feats });
    })(),
    brand: { "@type": "Brand", name: car.brand },
    model: car.model,
    vehicleModelDate: String(car.year ?? ""),
    vehicleConfiguration: car.variant ?? undefined,
    bodyType: car.body_type ?? undefined,
    vehicleTransmission: car.transmission ?? undefined,
    fuelType: car.fuel_type ?? undefined,
    color: car.colour ?? undefined,
    mileageFromOdometer: car.mileage ? { "@type": "QuantitativeValue", value: car.mileage, unitCode: "KMT" } : undefined,
    engineDisplacement: car.engine_cc ? { "@type": "QuantitativeValue", value: car.engine_cc, unitCode: "CMQ" } : undefined,
    image: car.images?.length ? car.images : undefined,
    url: canonicalUrl,
    offers: {
      "@type": "Offer",
      price: Number(car.selling_price) > 0 ? car.selling_price : undefined, // null = seller hid it
      priceCurrency: "MYR",
      availability: car.status === "available" ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
      itemCondition: car.is_recon ? "https://schema.org/RefurbishedCondition" : "https://schema.org/UsedCondition",
      seller: dealer
        ? {
            "@type": dealer.kind === "agent" ? "Person" : "AutoDealer",
            name: dealer.dealership ?? "drevo.my",
            url: dealer.url || dealerUrl,
            // NO telephone here. This block is served to crawlers (see the
            // user-agent rewrite in vercel.json), which includes googlebot,
            // bingbot and the AI scrapers (GPTBot, ClaudeBot, PerplexityBot,
            // ia_archiver). A telephone field handed every one of them the
            // seller's number in a structured, trivially-parsed form. Buyers
            // reach the seller through the Call button, which fetches the number
            // on tap via /api/call-number.
            address: { "@type": "PostalAddress", addressLocality: dealer.city ?? car.city ?? undefined, addressRegion: dealer.state ?? car.state ?? undefined, addressCountry: "MY" },
          }
        // Unknown seller: say nothing rather than name the marketplace as the
        // seller (it never is).
        : undefined,
    },
  }));
}

// "At a glance" facts for a car page. Most sellers write no "About this car"
// text, so without this every page of the same model reads the same. Every
// line is a number we hold (listing date, status, the model hub's live
// count/price range/sold count); nothing estimated, nothing about the car's
// condition. No "below/above average" line: the hub mixes model years, so a
// 2025 car would read as overpriced against 2021 ones. Hub numbers only exist on the root domain (a storefront must not
// quote other dealers' prices), so storefront pages get the first two lines.
export function carFacts(car, hubModel, lang = "en") {
  const C = carSeoCopy(lang);
  const label = [car.brand, hubModel?.model || car.model].filter(Boolean).join(" ");
  const dateStr = car.created_at
    ? new Date(car.created_at).toLocaleDateString(C.dateLocale, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" })
    : null;
  return C.facts({ car, label, dateStr, live: HUB_LIVE.includes(car.status), hub: hubModel });
}

function buildCarHtml(car, dealer, canonical, baseUrl, carBase, crumbs = null, hubModel = null, canonicalTo = null) {
  const L = CAR_SEO_DEFAULT_LANG;
  const C = carSeoCopy(L);
  const baseName = [car.year, car.brand, car.model, car.variant].filter(Boolean).join(" ");
  // Chassis/generation code (e.g. "G82") — enthusiasts search "m4 g82"; surfacing
  // it in the title/H1/description is what lets Google match those queries to us.
  const chassis = getChassisCode(car.brand, car.model, car.year, car.variant);
  const name = chassis ? `${baseName} (${chassis})` : baseName;
  // No price = the seller hid it (public_car_listings nulls it, hiddenPrice.js).
  const priceFormatted = Number(car.selling_price) > 0 ? `RM ${Number(car.selling_price).toLocaleString("en-MY")}` : C.enquireShort;
  const image = car.images?.[0] ?? OG_IMAGES.marketplace;
  const location = [car.city, car.state].filter(Boolean).join(", ") || C.malaysia;
  const specs = [
    car.variant,
    car.mileage ? `${Number(car.mileage).toLocaleString()} km` : null,
    car.colour, car.transmission, car.fuel_type,
    car.engine_cc ? `${Number(car.engine_cc).toLocaleString()} cc` : null,
  ].filter(Boolean).join(" · ");
  const feats = carFeatures(car);
  const featShort = feats.slice(0, 3).join(", ");
  // Natural, query-shaped alt: make/model/year + colour + top features +
  // location. Capped so it never spams.
  const heroAlt = C.heroAlt({ name, colour: car.colour, featShort, location });
  // Expose up to 6 photos to Google Images (was only the first); rest get
  // numbered alts so the whole gallery is discoverable.
  const gallery = (car.images || []).filter(Boolean).slice(0, 6);
  const imgs = (gallery.length ? gallery : [image]).map((src, i) =>
    `<img src="${esc(src)}" alt="${esc(i === 0 ? heroAlt : C.photoAlt({ name, i: i + 1, location }))}" width="1200" height="630" loading="${i === 0 ? "eager" : "lazy"}" />`,
  ).join("\n    ");
  const R = C.rows;
  const rows = [
    [R.year, car.year], [R.brand, car.brand], [R.model, car.model], [R.variant, car.variant],
    [R.mileage, car.mileage ? `${Number(car.mileage).toLocaleString()} km` : null],
    [R.transmission, car.transmission], [R.fuel, car.fuel_type], [R.body, car.body_type],
    [R.colour, car.colour], [R.engine, car.engine_cc ? `${Number(car.engine_cc).toLocaleString()} cc` : null],
    [R.condition, car.is_recon ? C.recon(car.auction_grade) : C.used],
    [R.location, location],
  ].filter(([, v]) => v).map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join("\n      ");
  const modelHub = crumbs && crumbs.length > 3 ? crumbs[crumbs.length - 1] : null;
  const facts = carFacts(car, hubModel, L);
  // Malay first, English kept under it so English searches ("alphard for sale
  // selangor") still match the page. Skipped when the default is already English.
  const E = carSeoCopy("en");
  const enBlock = L === "en" ? "" : `
    <section lang="en">
    <h2>${esc(E.about)} — English</h2>
    <p>${esc(E.description({ name, price: priceFormatted, specs, feats, location: [car.city, car.state].filter(Boolean).join(", ") || E.malaysia }))}</p>
    ${(() => { const f = carFacts(car, hubModel, "en"); return f.length ? `<ul>\n      ${f.map((l) => `<li>${esc(l)}</li>`).join("\n      ")}\n    </ul>` : ""; })()}
    </section>`;
  const body = `  <main>
    ${crumbs ? crumbHtml(crumbs) : ""}
    <h1>${esc(name)}</h1>
    <p><strong>${esc(priceFormatted)}</strong></p>
    ${imgs}
    <p>${esc([priceFormatted, specs, location].filter(Boolean).join(" · "))}</p>
    <ul>
      ${rows}
    </ul>
    ${(() => { const t = sellerText(car); return t.length ? `<h2>${esc(C.about)}</h2>\n    ${t.map((l) => `<p>${esc(l)}</p>`).join("\n    ")}` : ""; })()}
    ${feats.length ? `<p>${esc(C.features(feats.join(", ")))}</p>` : ""}
    ${facts.length ? `<h2>${esc(C.atAGlance)}</h2>\n    <ul>\n      ${facts.map((l) => `<li>${esc(l)}</li>`).join("\n      ")}\n    </ul>` : ""}
    ${dealer?.dealership ? `<p>${esc(C.soldBy)} ${dealer.url ? `<a href="${esc(dealer.url)}">${esc(dealer.dealership)}</a>` : esc(dealer.dealership)}${dealer.kind === "agent" ? esc(C.agentSuffix) : ""}.</p>` : ""}
    ${dealer?.kind === "agent" && dealer.url ? `<p><a href="${esc(dealer.url)}">${esc(C.moreFromSeller(dealer.dealership))}</a></p>` : ""}
    ${modelHub ? `<p><a href="${SITE_URL}${modelHub.path}">${esc(C.moreModel(car.brand, modelHub.name))}</a></p>` : ""}
    <p><a href="${baseUrl}${carBase}">${esc(C.browseMore)}</a></p>${enBlock}
  </main>`;
  return htmlShell({
    lang: C.htmlLang,
    // "dijual di <state>" / "for sale in <state>": the words a buyer types.
    title: C.title({ name, state: (car.state || "").trim(), price: priceFormatted }),
    description: C.description({ name, price: Number(car.selling_price) > 0 ? priceFormatted : C.enquireText, specs, feats, location, hidden: !(Number(car.selling_price) > 0) }),
    // PHOTO-MARK: the share preview shows the dealer's logo + the faint Drevo mark
    // (src/utils/photoMark.js); the page's own <img>s stay the original photos.
    canonical: canonicalTo || canonical, ogUrl: canonical, image: markedPhotoUrl(car, car.images?.[0], 1200, { jpg: true }) || image,
    extraHead: `\n  <meta property="og:locale" content="${C.ogLocale}" />\n  <meta property="og:locale:alternate" content="${E.ogLocale}" />`,
    jsonLd: [
      buildCarSchema(car, dealer, canonical, feats, chassis, L),
      crumbs ? breadcrumbLd([...crumbs, { name, path: null }], SITE_URL) : null,
    ],
    body,
  });
}

// ── Listing index pages ───────────────────────────────────────────────────────
// Brand identity schema for the root homepage — mirrors HomePage.jsx Helmet.
// This is what tells Google the domain IS the "Drevo" brand (brand-name ranking)
// and enables the sitelinks search box. The bot render omitted it before, so the
// crawler only ever saw an ItemList and never the Organization/WebSite signal.
const BRAND_LD = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Drevo",
    alternateName: "Drevo Malaysia",
    url: SITE_URL,
    logo: `${SITE_URL}/drevo-mark-512.png`,
    description:
      "Drevo ialah pasaran kereta Malaysia untuk kereta terpakai, recon dan baharu. Salesman kereta dapat halaman sendiri secara percuma di drevo.my/s/nama, kalkulator loan secara langsung dan CRM untuk lead; dealer urus lot dengan DrevoOS. Drevo is a Malaysian car marketplace: free personal pages for car salesmen, a live loan calculator, a lead CRM, and DrevoOS for dealers.",
    areaServed: "MY",
    sameAs: [
      "https://instagram.com/drevo.my",
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: "Drevo",
    alternateName: "Drevo Malaysia",
    url: SITE_URL,
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/showroom?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  },
];

// /find-me for crawlers: the page's own words, Malay first with English under it. No
// FAQPage markup: Google stopped showing FAQ results in May 2026.
function findMeBody() {
  const block = (c, H) => `<p>${esc(c.intro)}</p>
    <h${H}>${esc(c.howTitle)}</h${H}>
    <ol>${c.steps.map(([t, d]) => `<li><strong>${esc(t)}</strong> ${esc(d)}</li>`).join("")}</ol>
    <h${H}>${esc(c.faqTitle)}</h${H}>
    ${c.faq.map(([q, a]) => `<h${H + 1}>${esc(q)}</h${H + 1}><p>${esc(a)}</p>`).join("\n    ")}`;
  const { ms, en } = FIND_ME_SEO;
  return `  <main>
    <h1>${esc(ms.h1)}</h1>
    ${block(ms, 2)}
    <p><a href="${SITE_URL}/showroom">Lihat kereta di Drevo</a></p>
    <h2>${esc(FIND_ME_GUIDES.ms)}</h2>
    <ul>${FIND_ME_GUIDES.links.map(([path, title]) => `<li><a href="${SITE_URL}${path}">${esc(title)}</a></li>`).join("")}</ul>
    <section lang="en">
    <h2>English</h2>
    <p><strong>${esc(en.h1)}</strong></p>
    ${block(en, 3)}
    </section>
  </main>`;
}

function buildListingHtml({ title, description, h1, intro, cars, canonical, baseUrl, carBase, extraLd = [], hubs = [], image, lang = LISTING_SEO_DEFAULT_LANG, en = null, extraBody = "" }) {
  const L = listingSeoCopy(lang);
  const E = listingSeoCopy("en");
  const items = cars.map((c) => {
    const name = [c.year, c.brand, c.model, c.variant].filter(Boolean).join(" ");
    const price = c.selling_price ? `RM ${Number(c.selling_price).toLocaleString("en-MY")}` : hiddenPriceShort(lang);
    const loc = c.state ? ` · ${c.state}` : "";
    return `<li><a href="${esc(carHref(c))}">${esc(name)} — ${esc(price)}${esc(loc)}</a></li>`;
  }).join("\n      ");
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: cars.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: carHref(c),
      name: [c.year, c.brand, c.model, c.variant].filter(Boolean).join(" "),
    })),
  };
  // Malay first, English kept under it so English searches still match the page.
  const enBlock = en && L.htmlLang !== "en" ? `
    <section lang="en">
    <h2>${esc(E.english)}</h2>
    <p><strong>${esc(en.h1)}</strong></p>
    <p>${esc(en.desc)}</p>
    </section>` : "";
  const body = `  <main>
    <h1>${esc(h1)}</h1>
    <p>${esc(intro)}</p>
    ${extraBody}
    <h2>${esc(L.latest)}</h2>
    <ul>
      ${items || `<li>${esc(L.soon)}</li>`}
    </ul>
    ${hubs.length ? `<h2>${esc(L.browseHubs)}</h2>
    <ul>${hubs.map((b) => `<li><a href="${SITE_URL}${b.path}">${esc(b.brand)}</a> (${b.count}): ${b.models.map((m) => `<a href="${SITE_URL}${m.path}">${esc(m.model)}</a>`).join(", ")}</li>`).join("")}</ul>
    <p><a href="${SITE_URL}${HUB_BASE}">${esc(L.allHubs)}</a></p>` : ""}${enBlock}
  </main>`;
  return htmlShell({
    lang: L.htmlLang, title, description, canonical, image, jsonLd: [...extraLd, itemList], body,
    extraHead: `\n  <meta property="og:locale" content="${L.ogLocale}" />\n  <meta property="og:locale:alternate" content="${E.ogLocale}" />`,
  });
}

// ── Advisor hubs (/sales-advisors/{brand}/{state}/{city}) — SEO-HUBS ─────────
// get_advisor_directory (migration 20261222f). Before that migration runs the call
// returns nothing, so every hub is a 404 and /s/ pages simply carry no breadcrumb.
async function getAdvisorDir() {
  const rows = await sbRpc("get_advisor_directory", {});
  return buildDirectory(rows, { exclude: OWNER_TEST_SLUGS });
}
const crumbsHtml = (crumbs) => `<nav aria-label="Breadcrumb"><p>${crumbs
  .map((c) => (c.path == null ? esc(c.name) : `<a href="${SITE_URL}${c.path === "/" ? "" : c.path}">${esc(c.name)}</a>`))
  .join(" › ")}</p></nav>`;
function buildAdvisorHubHtml(dir, hub, pathname) {
  const copy = advisorHubCopy(hub, "ms");
  const en = advisorHubCopy(hub, "en");
  const faqs = advisorHubFaqs(hub, "ms");
  const canonical = `${SITE_URL}${pathname}`;
  const items = hub.advisors.map((a) => {
    const where = [a.home?.name, a.state?.name].filter(Boolean).join(", ");
    const extra = a.premium && a.areas.length ? ` · Meliputi ${a.areas.map((t) => t.name).join(", ")}` : "";
    return `<li><a href="${SITE_URL}/s/${encodeURIComponent(a.slug)}">${esc(a.name)}</a>${a.jobTitle ? `, ${esc(a.jobTitle)}` : ""}${a.dealership ? ` · ${esc(a.dealership)}` : ""}${where ? ` · ${esc(where)}` : ""} · ${a.stock == null ? "model kereta baharu" : `${a.stock} kereta`}${esc(extra)}</li>`;
  }).join("\n      ");
  // Links one level down, so every hub is reachable from the index.
  let more = "";
  if (hub.level === 0) more = dir.brands.map((b) => `<li><a href="${SITE_URL}${advisorHubPath(b.slug)}">${esc(advisorBrandName(b.brand))}</a> (${b.count})</li>`).join("");
  else if (hub.level === 1) more = hub.brand.states.map((st) => `<li><a href="${SITE_URL}${advisorHubPath(hub.brand.slug, st.slug)}">${esc(st.name)}</a> (${st.count})</li>`).join("");
  else more = hub.state.towns.map((t) => `<li><a href="${SITE_URL}${advisorHubPath(hub.brand.slug, hub.state.slug, t.slug)}">${esc(t.name)}</a> (${t.count})</li>`).join("");
  const body = `  <main>
    ${crumbsHtml(advisorHubCrumbs(hub, "ms"))}
    <h1>${esc(copy.h1)}</h1>
    <p>${esc(copy.intro)}</p>
    <ul>
      ${items}
    </ul>
    ${more ? `<h2>${hub.level === 0 ? "Cari mengikut jenama" : "Cari mengikut kawasan"}</h2><ul>${more}</ul>` : ""}
    <h2>Soalan lazim</h2>
    ${faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n    ")}
    <p><a href="${SITE_URL}/showroom">Lihat semua kereta</a> · <a href="${SITE_URL}/calculator">Kalkulator loan</a> · <a href="${SITE_URL}/for-salesmen">Halaman percuma untuk penasihat jualan</a></p>
    <section lang="en">
    <h2>${esc(en.h1)}</h2>
    <p>${esc(en.intro)}</p>
    </section>
  </main>`;
  return htmlShell({ lang: "ms", title: copy.title, description: copy.description, canonical, jsonLd: advisorHubJsonLd(hub, hub.advisors, faqs, SITE_URL, "ms"), body, extraHead: LOCALE_HEAD });
}

// ── Salesman mini page (/s/:slug) ─────────────────────────────────────────────
// The salesman's public storefront. The OG image is their cover with their
// profile photo on it (api/agent-card.js), else the site default, so a shared
// link previews the agent's page, not the generic site banner.
// Agent page text and schema read `bio` ONLY. `about_text` is the DEALER
// storefront's "About us" (same rule as SalesmanProfilePage) — reading it here
// put a linked salesman's dealership blurb under their own name in Google.
function socialUrl(v, base) {
  let t = String(v || "").trim();
  if (!t) return null;
  // Settings are free text, so a pasted link often arrives with junk in front
  // ("@testhttps://facebook.com/..."): keep the embedded URL if there is one.
  const embedded = t.match(/https?:\/\/\S+/i);
  if (embedded) t = embedded[0];
  // "facebook.com/ali" is a URL missing its scheme; "@ali" / "ali" is a handle.
  else if (!base || /[./]/.test(t.replace(/^@/, ""))) t = `https://${t.replace(/^\/+/, "")}`;
  else t = `${base}${t.replace(/^@/, "")}`;
  try {
    const u = new URL(t);
    // An agent typing "drevo.my" as their website is not a profile of THEM.
    if (u.hostname === ROOT_DOMAIN || u.hostname.endsWith(`.${ROOT_DOMAIN}`)) return null;
    return u.href;
  } catch {
    return null;
  }
}
function buildSalesmanHtml(s, cars, canonical, baseUrl, soldCount = 0, adv = null) {
  const name = agentName(s);
  const location = agentLocation(s);
  const image = agentShareImage(s, SITE_URL) || OG_IMAGES.marketplace;
  const bio = (s.bio || "").replace(/\s+/g, " ").trim();
  const L = LISTING_SEO_DEFAULT_LANG;
  const M = agentBodyCopy(L);
  const E = agentBodyCopy("en");
  const jobTitle = s.job_title || M.defaultJob;
  // Title + description come from agentSeo.js — the Premium settings preview
  // runs the same functions, so what the agent sees is what Google gets.
  const title = agentPageTitle(s, cars, L);
  const description = agentPageDescription(s, cars.length, cars, L);
  // The agent's own profiles elsewhere. sameAs is how a search engine ties
  // this page to the same person's Facebook/Instagram/TikTok, which is what
  // makes a search for their NAME land here.
  const sameAs = [
    socialUrl(s.facebook, "https://facebook.com/"),
    socialUrl(s.instagram, "https://instagram.com/"),
    socialUrl(s.tiktok, "https://www.tiktok.com/@"),
    socialUrl(s.website),
  ].filter(Boolean);
  // STOCK-VS-CATALOGUE: cars for sale and new-car model cards are listed under their own headings.
  const split = splitStock(cars);
  const carLi = (c) => {
    const cname = [c.year, c.brand, c.model, c.variant].filter(Boolean).join(" ");
    const price = c.selling_price ? `RM ${Number(c.selling_price).toLocaleString("en-MY")}` : hiddenPriceShort(LISTING_SEO_DEFAULT_LANG);
    const loc = c.state ? ` · ${c.state}` : "";
    return `<li><a href="${esc(carHref(c))}">${esc(cname)} — ${esc(price)}${esc(loc)}</a></li>`;
  };
  const carSection = (title, list) => `<h2>${esc(title)}</h2>
    <ul>
      ${list.map(carLi).join("\n      ")}
    </ul>`;
  const listSections = [
    split.cars.length && carSection(M.carsFrom(name), split.cars),
    split.models.length && carSection(M.modelsFrom(name), split.models),
  ].filter(Boolean).join("\n    ") || `<h2>${esc(M.carsFrom(name))}</h2>
    <ul><li>${esc(M.soon)}</li></ul>`;
  // ProfilePage + Person: Google's documented type for a page about one
  // person, so the name is read as the page's subject, not just text on it.
  const personLd = JSON.parse(
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url: canonical,
      mainEntity: {
        "@type": "Person",
        name,
        // The name buyers know them by on TikTok / Facebook (NICKNAME-1): how a search for it lands here.
        alternateName: agentNickname(s) || undefined,
        jobTitle,
        description: bio || undefined,
        image: s.avatar_url || undefined,
        url: canonical,
        sameAs: sameAs.length ? sameAs : undefined,
        worksFor: s.dealership ? { "@type": "AutoDealer", name: s.dealership } : undefined,
        // SEO-HUBS: Premium's towns served (Settings > About me > Areas covered). Person has no
        // areaServed in schema.org; occupationLocation is the valid place for it.
        hasOccupation: adv?.premium && adv.towns.length
          ? { "@type": "Occupation", name: jobTitle, occupationLocation: adv.towns.map((t) => ({ "@type": "City", name: t.name })) }
          : undefined,
        address: location
          ? { "@type": "PostalAddress", addressLocality: (s.city || "").trim() || undefined, addressRegion: (s.state || "").trim() || undefined, addressCountry: "MY" }
          : undefined,
        // NO telephone — same reason as the dealer block above: this HTML is
        // served to crawlers and AI scrapers, and an agent's personal mobile is
        // the last thing that should sit in a machine-readable field.
      },
    }),
  );
  const enDesc = agentPageDescription(s, cars.length, cars, "en");
  const enJob = s.job_title || E.defaultJob;
  // SEO-HUBS: Drevo > Penasihat Jualan > Brand > State > Town > Name, every plan.
  const crumbs = adv ? advisorCrumbs(adv, "ms") : null;
  const townHub = adv?.state ? advisorHubPath(adv.brandSlug, adv.state.slug, adv.home?.slug) : null;
  const body = `  <main>
    ${crumbs ? crumbsHtml(crumbs) : ""}
    <h1>${esc(name)}</h1>
    ${agentNickname(s) ? `<p>@${esc(agentNickname(s))}</p>` : ""}
    ${adv?.premium && adv.areas.length ? `<p>${esc(`Meliputi ${adv.areas.map((t) => t.name).join(", ")}`)}</p>` : ""}
    <p>${esc(jobTitle)}${s.dealership ? ` ${M.at} ${esc(s.dealership)}` : ""}${location ? `, ${esc(location)}` : ""}</p>
    ${bio ? `<p>${esc(bio)}</p>` : ""}
    ${s.specializations?.length ? `<p>${esc(M.specialises(s.specializations.join(", ")))}</p>` : ""}
    ${soldCount ? `<p>${esc(M.sold(soldCount))}</p>` : ""}
    ${listSections}
    <p><a href="${SITE_URL}/showroom">${esc(M.browse)}</a></p>
    ${townHub ? `<p><a href="${SITE_URL}${townHub}">${esc(`Penasihat jualan ${advisorBrandName(adv.brand)} lain di ${adv.home?.name || adv.state.name}`)}</a></p>` : ""}
    <p><a href="${SITE_URL}/for-salesmen">${esc(M.madeWith)}</a></p>
    <section lang="en">
    <h2>English</h2>
    <p>${esc(enDesc)}</p>
    <p><a href="${SITE_URL}/for-salesmen">${esc(E.madeWith)}</a></p>
    <p>${esc(enJob)}${s.dealership ? ` ${E.at} ${esc(s.dealership)}` : ""}${location ? `, ${esc(location)}` : ""}</p>
    ${s.specializations?.length ? `<p>${esc(E.specialises(s.specializations.join(", ")))}</p>` : ""}
    ${soldCount ? `<p>${esc(E.sold(soldCount))}</p>` : ""}
    </section>
  </main>`;
  // The agent's cars as ItemLists (stock and model catalogue apart), so the page reads as "this person's cars"
  // and each car URL is discoverable from structured data too.
  const itemList = (title, list) => list.length
    ? {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: title,
        numberOfItems: list.length,
        itemListElement: list.map((c, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: carHref(c),
          name: [c.year, c.brand, c.model, c.variant].filter(Boolean).join(" "),
        })),
      }
    : null;
  return htmlShell({
    lang: M.htmlLang, title, description, canonical, image, ogType: "profile", jsonLd: [personLd, itemList(M.carsFrom(name), split.cars), itemList(M.modelsFrom(name), split.models), crumbs ? advisorBreadcrumbLd(crumbs, SITE_URL) : null], body,
    extraHead: `\n  <meta property="og:locale" content="${M.ogLocale}" />\n  <meta property="og:locale:alternate" content="${E.ogLocale}" />`,
  });
}

// ── Static content pages (mirror SPA Helmet) ──────────────────────────────────
const SHIFTOS_DESC = "Drevo DMS ialah software dealer kereta Malaysia & used car DMS untuk urus stok kereta terpakai, lead CRM, rekod jualan dan komisen salesman. Sistem urus stok kereta terpakai untuk dealer & salesman.";

const SHIFTOS_FAQS = [
  { q: "Apa itu Drevo DMS?", a: "Drevo DMS ialah sistem urus stok kereta terpakai (used car DMS Malaysia) yang direka khas untuk dealer kereta di Malaysia. Ia satu app urus stok kereta dan app untuk dealer kereta terpakai yang menggabungkan CRM lead, rekod jualan, komisen salesman dan analitik keuntungan." },
  { q: "Berapa harga Drevo DMS?", a: "Harga Drevo DMS bermula RM0 untuk Drevo Spark (percuma) dan RM35/bulan untuk Drevo Drive. Untuk dealer: Dealer Starter RM299/bulan, Dealer Growth RM599/bulan dan Dealer Pro RM1,199/bulan. Ia software dealer kereta murah berbanding kos rekod manual." },
  { q: "Adakah Drevo DMS sesuai untuk dealer kecil?", a: "Ya. Drevo DMS sesuai untuk dealer kereta terpakai kecil dan besar. Dealer kecil boleh mula dengan Dealer Starter RM299/bulan, manakala salesman individu boleh guna Drevo Spark percuma — app salesman kereta Malaysia untuk urus listing, lead dan komisen sendiri." },
  { q: "Boleh ke guna Drevo DMS dengan Mudah dan Carlist?", a: "Boleh. Drevo DMS melengkapkan Mudah dan Carlist, bukan menggantikannya. Anda urus stok, lead dan jualan dalam Drevo DMS dan masih boleh iklan di Mudah atau Carlist. Setiap dealer juga dapat storefront Drevo sendiri." },
  { q: "Berapa kereta boleh saya senaraikan, dan adakah saya dapat laman web?", a: "Dealer Starter memuatkan 100 kereta, Dealer Growth 300 dan Dealer Pro 800. Setiap pelan pengedar disertakan laman web anda sendiri." },
  { q: "What is the best app for Malaysian used car dealers?", a: "Drevo DMS is a purpose-built used car dealer software Malaysia — combining car inventory management Malaysia, a car dealer CRM Malaysia, salesman commission tracking, F&I and revenue analytics, designed for local workflows." },
  { q: "Is there a DMS for used car dealers in Malaysia?", a: "Yes. Drevo DMS is a used car DMS Malaysia (dealer management system) and car dealer management app Malaysia built for independent dealers, replacing spreadsheets with one system for stock, leads, sales and reporting." },
];

const SOFTWARE_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Drevo DMS",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: `${SITE_URL}/dms`,
  description: "Drevo DMS is a used car dealer software Malaysia (used car DMS) for inventory management, leads CRM, sales records, salesman commission tracking and profit analytics. Built for Malaysian used car dealers.",
  inLanguage: ["ms-MY", "en-MY"],
  offers: [
    { "@type": "Offer", name: "Drevo Spark", price: "0", priceCurrency: "MYR" },
    { "@type": "Offer", name: "Drevo Drive", price: "35", priceCurrency: "MYR" },
    { "@type": "Offer", name: "Dealer Starter", price: "299", priceCurrency: "MYR" },
    { "@type": "Offer", name: "Dealer Growth", price: "599", priceCurrency: "MYR" },
    { "@type": "Offer", name: "Dealer Pro", price: "1199", priceCurrency: "MYR" },
  ],
  publisher: { "@type": "Organization", name: "Drevo", url: SITE_URL },
};

// Articles: title, dates, FAQ, JSON-LD and the FULL body come from
// src/config/articlePages.generated.js, which tools/generate-article-pages.mjs
// renders from the real components in src/pages/articles/. Nothing here is
// retyped, so the crawler reads exactly the article a visitor reads.
function buildArticleHtml(slug, canonical) {
  const a = ARTICLES[slug];
  // Articles are Malay unless they say otherwise (ARTICLE.lang). An English
  // article served as lang="ms" with Malay links reads to Google as Malay.
  // New copy says Drevo (BRAND-1); the Malay pages rename on switch day.
  const en = a.lang === "en";
  const forBuyers = !en && ARTICLE_LIST.some((x) => x.slug === slug && BUYER_ARTICLE_CATEGORIES.includes(x.category));
  const findMe = forBuyers ? ` · <a href="${SITE_URL}/find-me">Namakan kereta yang anda cari</a>` : "";
  const extraHead = `
  <meta property="article:published_time" content="${esc(a.datePublished)}" />
  <meta property="article:modified_time" content="${esc(a.dateModified)}" />`;
  const body = `  <main>
    <article>
${a.html}
      <p>${en
        ? `<a href="${SITE_URL}/articles">All guides</a> · <a href="${SITE_URL}/showroom">Browse cars for sale</a>`
        : `<a href="${SITE_URL}/articles">Semua panduan</a> · <a href="${SITE_URL}/showroom">Lihat kereta dijual</a>${findMe}`}</p>
    </article>
  </main>`;
  return htmlShell({ lang: en ? "en" : "ms", title: `${a.title} · ${en ? "Drevo" : "Drevo"}`, description: a.description, canonical, jsonLd: [a.jsonLd], body, ogType: "article", extraHead });
}

// ── Shared-copy pages (guides, plans, features, legal) ───────────────────────
// Every one of these reads the SAME config file its SPA page renders from, so
// the crawler copy cannot drift from what a visitor sees.
const faqHtml = (faqs) => faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n    ");
const liHtml = (xs) => xs.map((x) => `<li>${esc(x)}</li>`).join("");
const GUIDE_LINKS = `<p><a href="${SITE_URL}/guides">How it works</a> · <a href="${SITE_URL}/guides/buying">Buyer's guide</a> · <a href="${SITE_URL}/guides/faq">FAQ</a> · <a href="${SITE_URL}/showroom">Browse used cars</a> · <a href="${SITE_URL}/calculator">Loan calculator</a></p>`;

function guidePage(key, inner, jsonLd = []) {
  const m = GUIDE_META[key];
  return htmlShell({
    title: m.title, description: m.description, canonical: `${SITE_URL}${m.path}`, jsonLd,
    body: `  <main>
    <h1>${esc(m.h1)}</h1>
    ${m.intro ? `<p>${esc(m.intro)}</p>` : ""}
    ${inner}
    ${GUIDE_LINKS}
  </main>`,
  });
}

function planHtml(p) {
  return `<h3>${esc(p.label)} — ${esc(p.price)} ${esc(p.priceSub)}</h3><ul>${liHtml([...p.caps, ...p.features, ...(p.trial ? [p.trial] : [])])}</ul>`;
}

function buildFeatureHtml(slug) {
  const f = FEATURE_PAGES[slug];
  const others = FEATURE_ORDER.filter((s) => s !== slug)
    .map((s) => `<li><a href="${SITE_URL}/features/${s}">${esc(FEATURE_PAGES[s].kicker)}</a></li>`).join("");
  const steps = f.steps
    ? `<h2>${esc(f.steps.title)}</h2>${f.steps.sub ? `<p>${esc(f.steps.sub)}</p>` : ""}<ol>${f.steps.items.map((st) => `<li><strong>${esc(st.title)}</strong> — ${esc(st.desc)}</li>`).join("")}</ol>`
    : "";
  return htmlShell({
    title: featureMetaTitle(f),
    description: f.seo,
    canonical: `${SITE_URL}/features/${slug}`,
    jsonLd: [SOFTWARE_LD],
    body: `  <main>
    <p>${esc(f.kicker)}</p>
    <h1>${esc(featureTitle(f))}</h1>
    <p>${esc(f.sub)}</p>
    <h2>${esc(f.painTitle)}</h2><ul>${liHtml(f.pains)}</ul>
    <h2>${esc(f.solutionTitle)}</h2><ul>${liHtml(f.solutions)}</ul>
    <h2>What it does</h2>
    ${f.capabilities.map((c) => `<h3>${esc(c.title)}</h3><p>${esc(c.desc)}</p>`).join("\n    ")}
    ${steps}
    <h2>More Drevo DMS features</h2><ul>${others}</ul>
    <p><a href="${SITE_URL}/dms">Drevo DMS for dealers</a> · <a href="${SITE_URL}/plans">Plans &amp; pricing</a></p>
  </main>`,
  });
}

function legalHtml(doc) {
  return `<p>${esc(doc.intro)}</p>
    ${doc.sections.map((sec) => `<h2>${esc(sec.h)}</h2>${sec.p.map((x) => `<p>${esc(x)}</p>`).join("")}`).join("\n    ")}`;
}

// Static non-listing, non-article pages.
const STATIC_PAGES = {
  "/dms": () => {
    const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: SHIFTOS_FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
    const body = `  <main>
    <h1>Software dealer kereta Malaysia (Used Car DMS)</h1>
    <p>${esc(SHIFTOS_DESC)}</p>
    <h2>Soalan Lazim (FAQ)</h2>
    ${SHIFTOS_FAQS.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n    ")}
    <p><a href="${SITE_URL}/dms">Mula guna Drevo DMS</a></p>
  </main>`;
    return htmlShell({
      lang: "ms",
      title: "Drevo DMS — Software Dealer Kereta Malaysia | Used Car DMS & Sistem Urus Stok Kereta",
      description: SHIFTOS_DESC,
      canonical: `${SITE_URL}/dms`,
      image: OG_IMAGES.dealers,
      jsonLd: [SOFTWARE_LD, faqLd],
      body,
    });
  },
  // Salesman landing. Same copy as the SPA (shared config) — without this
  // entry crawlers got the generic buyer fallback ("Quality used cars").
  // Malay first (owner, 2026-10-13): crawlers get the BM copy, lang="ms", and
  // the BM FAQ JSON-LD, matching what the SPA shows by default.
  "/for-salesmen": async () => {
    const c = SL.landingCopy("ms");
    // SELLER-PROOF: the same two counts the page shows (counts only). Any failure = no line.
    const pc = await proofCounts();
    const proofLine = pc ? `<p><strong>${esc(proofSentence(pc, "ms"))}</strong></p>` : "";
    const li = (xs) => xs.map((x) => `<li>${esc(x)}</li>`).join("");
    const body = `  <main>
    <p>${esc(c.heroEyebrow)}</p>
    <h1>${esc(c.heroH1Lines.join(" "))}</h1>
    <p>${esc(c.heroIntro)}</p>
    ${proofLine}
    <p><a href="${SITE_URL}/salesman-onboarding/premium">${esc(c.premiumCta)}</a> · <a href="${SITE_URL}/salesman-onboarding/lite">${esc(c.liteCta)}</a> · <a href="${SL.EXAMPLE_PAGE.url}">${esc(c.showcase.example)} ${esc(SL.EXAMPLE_PAGE.label)}</a></p>
    <h2>${esc(c.live.title)}</h2>
    <p>${esc(c.live.lead)}</p>
    <ul>${li(c.live.points)}</ul>
    <p>${esc(c.live.note)}</p>
    <h2>${esc(c.compare.title)}</h2>
    <ul>${c.compare.rows.map((r) => `<li><strong>${esc(r.label)}:</strong> ${esc(c.compare.oldLabel)}: ${esc(r.old)}. ${esc(c.compare.newLabel)}: ${esc(r.now)}.</li>`).join("")}</ul>
    <h2>${esc(c.how.kicker)}</h2>
    <ol>${c.how.steps.map((st) => `<li><strong>${esc(st.title)}</strong>: ${esc(st.body)}</li>`).join("")}</ol>
    <h2>${esc(c.features.kicker)}: ${esc(c.features.title)}</h2>
    ${c.features.items.map((f) => `<h3>${esc(f.title)}</h3><p>${esc(f.body)}</p>`).join("\n    ")}
    <h2>${esc(c.short.apex.kicker)}: ${esc(c.short.apex.title)}</h2>
    <ul>${li([c.short.apex.post.title, c.short.apex.chat.title, c.short.apex.stats.title, c.short.apex.dash.title])}</ul>
    <ul>${li(Object.entries(c.short.apex.post.nets).map(([net, lines]) => `${{ facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok" }[net]}: ${lines.join(", ")}`))}</ul>
    <h2>${esc(c.crawler.pricing)}</h2>
    <h3>${esc(c.crawler.premiumPrice)}</h3><ul>${li(c.plans.premiumBullets)}</ul>
    <h3>${esc(c.crawler.litePrice)}</h3><ul>${li(c.plans.liteBullets)}</ul>
    <h2>${esc(c.crawler.faq)}</h2>
    ${c.faq.items.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n    ")}
    <p>${esc(c.faq.reviewed)} ${esc(c.faq.reviewedLabel)}.</p>
    <section lang="en">
    <h2>${esc(SL.landingCopy("en").crawler.faq)} (English)</h2>
    ${SL.FAQS_EN.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n    ")}
    </section>
    <p><a href="${SITE_URL}/showroom">${esc(c.crawler.browse)}</a> · <a href="${SITE_URL}/articles/cara-kira-komisen-salesman-kereta">Cara kira komisen salesman kereta</a> · <a href="${SITE_URL}/articles/cara-kira-loan-kereta-excel">Cara kira loan kereta guna Excel</a> · <a href="${SITE_URL}/articles/template-excel-rekod-prospek-salesman-kereta">Template Excel rekod prospek</a> · <a href="${SITE_URL}/dms">${esc(c.crawler.dealers)}</a></p>
  </main>`;
    return htmlShell({
      lang: "ms",
      title: c.seoTitle,
      description: c.seoDesc,
      canonical: SL.CANON,
      image: OG_IMAGES.salesmen,
      jsonLd: [SL.webpageLd("ms"), SL.SOFTWARE_LD, SL.FAQ_LD_BOTH],
      body,
    });
  },
  // SENSUS-1: Sensus AI landing (a separate company's product, presented by
  // the owner as an associate). Same copy as the SPA via sensusCopy.js.
  "/sensus-ai": () => {
    const li = (xs) => xs.map((x) => `<li>${esc(x)}</li>`).join("");
    const body = `  <main>
    <h1>${esc(SX.HERO.eyebrow)}: ${esc(SX.HERO.h1)}</h1>
    <p>${esc(SX.HERO.sub)}</p>
    <h2>${esc(SX.BEFORE_AFTER.title)}</h2>
    <ul>${SX.BEFORE_AFTER.rows.map((r) => `<li>Before: ${esc(r.before)}. After: ${esc(r.after)}.</li>`).join("")}</ul>
    <p>${esc(SX.TRUST_LINE)} ${esc(SX.BRANDS.join(", "))}. ${esc(SX.COMPANY_LINE)}</p>
    <h2>${esc(SX.PROBLEMS.title)}</h2>
    <ul>${SX.PROBLEMS.items.map((p) => `<li><strong>${esc(p.title)}:</strong> ${esc(p.stat)} ${esc(p.body)}</li>`).join("")}</ul>
    <p>${esc(SX.PROBLEMS.source)}</p>
    <h2>${esc(SX.HOW.title)}</h2>
    ${SX.HOW.steps.map((st) => `<h3>${esc(st.title)}</h3><p>${esc(st.body)}</p>`).join("\n    ")}
    <p>Channels: ${esc(SX.CHANNELS.join(", "))}.</p>
    <h2>${esc(SX.CIRCLE.title)}</h2>
    <p>${esc(SX.CIRCLE.lead)}</p>
    <ol>${SX.CIRCLE.stages.map((st) => `<li><strong>${esc(st.title)}</strong>: ${esc(st.body)}</li>`).join("")}</ol>
    <h2>${esc(SX.IMPACT.title)}</h2>
    ${SX.IMPACT.groups.map((g) => `<h3>${esc(g.title)}</h3><ul>${g.rows.map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join("")}</ul>`).join("\n    ")}
    <p>${esc(SX.IMPACT.note)}</p>
    <h2>${esc(SX.FIT.title)}</h2>
    <ul>${li(SX.FIT.items)}</ul>
    <h2>${esc(SX.NOT_FIT.title)}</h2>
    <ul>${li(SX.NOT_FIT.items)}</ul>
    <h2>${esc(SX.FORM.title)}</h2>
    <p>${esc(SX.FORM.lead)}</p>
    <h2>Questions dealers ask</h2>
    ${SX.FAQ.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n    ")}
    <p>${esc(SX.FOOTER.disclaimer)}</p>
  </main>`;
    return htmlShell({
      title: SX.SEO_TITLE,
      ogTitle: SX.OG_TITLE,
      siteName: SX.OG_SITE,
      image: SX.OG_IMAGE,
      description: SX.SEO_DESC,
      canonical: SX.CANON,
      jsonLd: [SX.SERVICE_LD, SX.FAQ_LD],
      body,
    });
  },
  "/guides": () => guidePage("how", `<ol>${GUIDE_STEPS.map((st) => `<li><h2>${esc(st.title)}</h2><p>${esc(st.body)}</p><ul>${liHtml(st.tips)}</ul></li>`).join("")}</ol>`),
  "/guides/faq": () => guidePage("faq", faqHtml(GUIDE_FAQS), [GUIDE_FAQ_LD]),
  "/guides/buying": () => guidePage("buying", GUIDE_TIPS.map((t) => `<h2>${esc(t.category)}</h2><ul>${liHtml(t.items)}</ul>`).join("\n    ")),
  "/plans": async () => { const pc = await proofCounts(); return htmlShell({
    title: "Plans & Pricing | Drevo",
    description: "Sell cars on Drevo. Free for individual salesmen, RM35/month for Drive, dealer plans from RM299/month with a 14-day free trial.",
    canonical: `${SITE_URL}/plans`,
    image: OG_IMAGES.salesmen,
    jsonLd: [SOFTWARE_LD],
    body: `  <main>
    <h1>Start selling on Drevo</h1>
    <p>Pick how you sell. You can change plan later without losing your listings.</p>
    ${pc ? `<p><strong>${esc(proofSentence(pc, "ms"))}</strong> · <span lang="en">${esc(proofSentence(pc, "en"))}</span></p>` : ""}
    <h2>For individual salesmen and agents</h2>
    <p>You sell cars yourself, under your own name. Your listings go live on the marketplace and enquiries come straight to you.</p>
    ${SALESMAN_PLANS.map(planHtml).join("\n    ")}
    <h2>For dealerships</h2>
    <p>You run a lot and a team. Adds the dealer dashboard, a shared lead pipeline, stock and profit tracking, and seats for your salesmen.</p>
    ${DEALER_PLANS.map(planHtml).join("\n    ")}
    <p>Browsing, saving and messaging sellers are free for buyers and need no plan.</p>
    <p><a href="${SITE_URL}/for-salesmen">For salesmen</a> · <a href="${SITE_URL}/dms">Drevo DMS for dealers</a></p>
  </main>`,
  }); },
  "/terms": () => htmlShell({
    title: "Terms of Service | Drevo",
    description: `Terms of Service for the ShiftOS platform and the drevo.my marketplace. Effective ${LEGAL_META.effectiveDate}.`,
    canonical: `${SITE_URL}/terms`,
    body: `  <main>
    <h1>Terms of Service</h1>
    ${legalHtml(TERMS)}
  </main>`,
  }),
  "/privacy": () => htmlShell({
    title: "Privacy Policy | Drevo",
    description: `How ShiftOS and drevo.my collect, use and protect personal data under Malaysia's PDPA 2010. Effective ${LEGAL_META.effectiveDate}.`,
    canonical: `${SITE_URL}/privacy`,
    body: `  <main>
    <h1>Privacy Policy</h1>
    ${legalHtml(PRIVACY)}
    <h2>Data Processing Agreement</h2>
    ${legalHtml(DPA)}
  </main>`,
  }),
  // Placeholder pages with no content yet — kept out of the index until they
  // are real, or Google files them as thin/soft-404.
  "/vehicle-services": () => htmlShell({ title: "Vehicle Services | Drevo", description: "Coming soon to Drevo.", canonical: `${SITE_URL}/vehicle-services`, robots: "noindex, follow", body: "  <main><h1>Vehicle Services</h1><p>Coming soon.</p></main>" }),
  "/automotive-products": () => htmlShell({ title: "Automotive Products | Drevo", description: "Coming soon to Drevo.", canonical: `${SITE_URL}/automotive-products`, robots: "noindex, follow", body: "  <main><h1>Automotive Products</h1><p>Coming soon.</p></main>" }),
  "/compare": () => htmlShell({
    title: "Compare Cars Side by Side | Drevo",
    description: "Free car comparison tool. Compare up to 4 used cars side by side — price, monthly instalment, mileage, year, running costs and an overall value score on Drevo.",
    canonical: `${SITE_URL}/compare`,
    body: `  <main>
    <h1>Compare cars side by side</h1>
    <p>Pick up to 4 used cars and weigh them up on price, mileage, year, running costs and our value score — all on one screen.</p>
    <p><a href="${SITE_URL}/showroom">Browse cars to compare</a></p>
    ${pairLinks("Popular comparisons")}
  </main>`,
  }),
  "/calculator": () => htmlShell({
    lang: "ms",
    title: CALC_META.ms.title,
    description: CALC_META.ms.description,
    canonical: `${SITE_URL}/calculator`,
    extraHead: LOCALE_HEAD,
    body: `  <main>
    <h1>${esc(CALC_META.ms.h1)}</h1>
    <p>${esc(CALC_META.ms.description)}</p>
    <p>${esc(CALC_META.ms.intro)}</p>
    <p><a href="${SITE_URL}/articles/akta-sewa-beli-2026-eir-pinjaman-kereta">${esc(CALC_META.ms.article)}</a> · <a href="${SITE_URL}/showroom">${esc(CALC_META.ms.browse)}</a></p>
    <section lang="en">
    <h2>English</h2>
    <p><strong>${esc(CALC_META.en.h1)}</strong></p>
    <p>${esc(CALC_META.en.description)}</p>
    <p>${esc(CALC_META.en.intro)}</p>
    <p><a href="${SITE_URL}/showroom">Browse used cars</a></p>
    </section>
  </main>`,
  }),
  "/articles": () => {
    const links = Object.entries(ARTICLES)
      .map(([slug, a]) => `<li><a href="${SITE_URL}/articles/${esc(slug)}">${esc(a.title)}</a> — ${esc(a.description)}</li>`)
      .join("\n      ");
    return htmlShell({
      lang: "ms",
      title: "Panduan Kereta Malaysia — Drevo",
      description: "Koleksi panduan lengkap untuk pembeli dan penjual kereta di Malaysia — pindah milik, Puspakom, urus stok dealer, komisen salesman dan lebih banyak lagi.",
      canonical: `${SITE_URL}/articles`,
      body: `  <main>
    <h1>Panduan & Artikel Kereta</h1>
    <p>Panduan lengkap dalam Bahasa Malaysia untuk pembeli dan dealer kereta terpakai.</p>
    <ul>
      ${links}
    </ul>
  </main>`,
    });
  },
  // The board's own posts are buyer-typed and expire in 30 days, so crawlers
  // get the explainer only; single posts (/find-me/<id>) are noindex below.
  "/find-me": () => htmlShell({ lang: "ms", title: FIND_ME_SEO.ms.title, description: FIND_ME_SEO.ms.description, canonical: `${SITE_URL}/find-me`, image: OG_IMAGES.findMe, body: findMeBody() }),
  "/saved": () => htmlShell({ title: "Saved Cars | Drevo", description: "Your saved used car listings on Drevo.", canonical: `${SITE_URL}/saved`, robots: "noindex, follow", body: "  <main><h1>Saved cars</h1></main>" }),
  "/account": () => htmlShell({ title: "My Account | Drevo", description: "Your Drevo account.", canonical: `${SITE_URL}/account`, robots: "noindex, follow", body: "  <main><h1>My account</h1></main>" }),
};

// SPA routes that are screens, not content. Everything else og.js does not
// render is a 404 for crawlers (see the end of the handler).
const APP_ONLY = [
  "/login", "/buyer-login", "/buyer-signup", "/signup", "/register", "/waitlist",
  "/unsubscribe", "/reset-password", "/choose-plan", "/salesman-setup", "/mindmap",
  "/style-guide", "/auth", "/onboarding", "/salesman-onboarding", "/dealer-onboarding",
  "/loan", "/semak-loan", "/q", "/deal", "/account", "/dashboard", "/salesman", "/salesman-lite",
  "/salesman-premium", "/manager", "/accountant", "/fi", "/admin", "/accounts", "/platform",
];

export default async function handler(req) {
  try {
    return await render(req);
  } catch (e) {
    if (!(e instanceof DbUnavailable)) throw e;
    return new Response("Temporarily unavailable", {
      status: 503,
      headers: { "Retry-After": "300", "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}


// Drevo Stories (STORIES-1): the crawler copy of <sub>.drevo.my/stories/<slug>, from the same frozen snapshot
// the page reads (get_dealer_story). Never a buyer name, phone, price, loan or plate: the snapshot has none.
const storyImg = (path) => (path ? `${SUPABASE_URL}/storage/v1/object/public/car-images/${path.split("/").map(encodeURIComponent).join("/")}` : "");
function buildStoryHtml(s, dealer, base) {
  const name = dealer?.site_name || dealer?.dealership || "The dealership";
  const head = storyHeadline(s);
  const canonical = `${base}/stories/${s.slug}`;
  const desc = `How ${name} prepared and delivered a ${storyCar(s.car)}${s.place ? ` in ${s.place}` : ""}: inspection, preparation and handover, published with the buyer's agreement.`;
  const img = storyImg(s.photos?.[0]?.path);
  const src = SOURCE_WORDS[s.enquiry?.source];
  const li = (arr, f) => arr.map((x) => `<li>${f(x)}</li>`).join("");
  const body = `  <main>
    <h1>${esc(head)}</h1>
    <p>${esc([s.delivered_month && `Delivered ${storyMonth(s.delivered_month)}`, s.place, src && `Enquiry by ${src}`].filter(Boolean).join(" · "))}</p>
    ${s.text ? `<h2>Why this car</h2><p>${esc(s.text)}</p>${s.signed_by ? `<p>${esc(s.signed_by)}, ${esc(name)}</p>` : ""}` : ""}
    ${s.inspection?.length ? `<h2>Inspection record</h2><p>${esc(name)}'s own grading. Drevo has not inspected this car.</p><ul>${li(s.inspection, (a) => `${esc(a.label)}: ${esc(a.grade)}`)}</ul>` : ""}
    ${s.preparation?.length ? `<h2>Preparation</h2><ul>${li(s.preparation, (r) => `${esc(r.label)} (${esc(storyMonth(r.month))})`)}</ul>` : ""}
    ${s.handover?.length ? `<h2>Paperwork and handover</h2><ol>${li(s.handover, (h) => esc(h.label))}</ol>` : ""}
    ${s.quote ? `<h2>In the buyer's words</h2><blockquote>${esc(s.quote)}</blockquote>` : ""}
    ${(s.photos || []).map((p, i) => `<img src="${esc(storyImg(p.path))}" alt="${esc(`${storyCar(s.car)}, photo ${i + 1}`)}" />`).join("")}
    <p><a href="${esc(base)}/cars">See the cars for sale at ${esc(name)}</a> · <a href="${esc(base)}/stories">More stories</a></p>
  </main>`;
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: head, description: desc, datePublished: s.published_at,
    image: img ? [img] : undefined, mainEntityOfPage: canonical, author: { "@type": "Organization", name }, publisher: { "@type": "Organization", name } };
  return htmlShell({ title: `${head} | ${name}`, siteName: name, description: desc, canonical, image: img || OG_IMAGES.marketplace, jsonLd: [ld], body, ogType: "article" });
}
function buildStoriesHtml(list, dealer, base) {
  const name = dealer?.site_name || dealer?.dealership || "The dealership";
  const body = `  <main><h1>Delivered stories | ${esc(name)}</h1>
    <ul>${list.map((x) => `<li><a href="${esc(base)}/stories/${esc(x.slug)}">${esc(storyCar(x.car))}</a>${x.delivered_month ? `, delivered ${esc(storyMonth(x.delivered_month))}` : ""}</li>`).join("")}</ul></main>`;
  return htmlShell({ title: `Stories | ${name}`, siteName: name, description: `Cars ${name} prepared and delivered, each published with the buyer's agreement.`,
    canonical: `${base}/stories`, robots: list.length ? undefined : "noindex, follow", body });
}

async function render(req) {
  const url = new URL(req.url);
  const pathname = (url.searchParams.get("path") || url.pathname).replace(/\/+$/, "") || "/";
  const ua = req.headers.get("user-agent") ?? "";
  const host = req.headers.get("host") ?? ROOT_DOMAIN;
  const subdomain = getSubdomain(host);
  const baseUrl = `https://${host}`;
  const carBase = subdomain ? "/cars/" : "/showroom/";

  if (!isCrawler(ua)) {
    return new Response(null, { status: 302, headers: { Location: `${baseUrl}${pathname}` } });
  }

  const html = (h, status = 200, cache = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400") =>
    new Response(h, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": cache } });

  // 1. Car detail
  const carMatch = pathname.match(/^\/(?:cars|showroom)\/([^/]+)$/);
  if (carMatch) {
    const car = await getListingData(decodeURIComponent(carMatch[1]));
    if (!car) return new Response("Not found", { status: 404 });
    // A new-car model card is one of many near-identical cards for the model
    // (one per advisor): it canonicalises to /new-cars/:brand/:model, the page
    // that lists them all, and takes no used-car hub breadcrumb.
    if (car.is_model_card) {
      const dealer = await getSellerData(car);
      return html(buildCarHtml(car, dealer, carCanonical(car), baseUrl, carBase, null, null, `${SITE_URL}${newModelPath(car.brand, car.model)}`));
    }
    const [dealer, hubs] = await Promise.all([getSellerData(car), subdomain ? [] : getHubs()]);
    // Link the car up to its brand/model hub when that hub exists (it only
    // exists while the model has a live car, so a sold unit may get brand only).
    const cm = canonicalModel(car.brand, car.model);
    const { brand: hubBrand, model: hubModel } = findHub(
      hubs,
      hubSlugOf(cm.brand || car.brand),
      hubSlugOf(cm.matched ? cm.model : car.model),
    );
    const crumbs = hubBrand ? hubCrumbs(hubBrand, hubModel, "ms") : null;
    return html(buildCarHtml(car, dealer, carCanonical(car), baseUrl, carBase, crumbs, hubModel));
  }

  // A single Find me post: buyer-typed and short-lived, never indexed.
  if (pathname.startsWith("/find-me/")) {
    return html(htmlShell({ title: "Wanted car | Drevo", description: FIND_ME_COPY.description, canonical: `${SITE_URL}${pathname}`, image: OG_IMAGES.findMe, robots: "noindex, follow", body: "  <main><h1>Wanted car</h1></main>" }));
  }

  // Drevo Stories: the buyer's consent page is private; a dealer's stories are public on its own site only.
  if (pathname === "/your-story") {
    return html(htmlShell({ title: "Your car's story", description: "A private page for one buyer.", canonical: `${SITE_URL}/your-story`, robots: "noindex, nofollow", body: "  <main></main>" }), 200, "no-store");
  }
  const storyMatch = pathname.match(/^\/stories(?:\/([a-z0-9-]{3,120}))?$/);
  if (storyMatch) {
    if (!subdomain) return new Response("Not found", { status: 404 });
    const dealer = await getDealerBySubdomain(subdomain);
    if (!dealer) return new Response("Not found", { status: 404 });
    if (storyMatch[1]) {
      const [s] = await sbRpc("get_dealer_story", { p_subdomain: subdomain, p_slug: storyMatch[1] });
      if (!s || !s.slug) return new Response("Not found", { status: 404 });
      return html(buildStoryHtml(s, dealer, `https://${subdomain}.${ROOT_DOMAIN}`));
    }
    const list = await sbRpc("get_dealer_stories", { p_subdomain: subdomain });
    return html(buildStoriesHtml(Array.isArray(list) ? list : [], dealer, `https://${subdomain}.${ROOT_DOMAIN}`));
  }

  // 2. Article pages
  const articleMatch = pathname.match(/^\/articles\/([^/]+)$/);
  if (articleMatch) {
    // No such article in the SPA either (its router falls through to Not Found).
    if (!ARTICLES[articleMatch[1]]) return new Response("Not found", { status: 404 });
    return html(buildArticleHtml(articleMatch[1], `${SITE_URL}/articles/${articleMatch[1]}`));
  }

  // 3. Static content pages
  if (STATIC_PAGES[pathname]) {
    return html(await STATIC_PAGES[pathname]());
  }

  // 3b. ShiftOS feature pages. Unknown slugs redirect in the SPA, so 404 here.
  const featureMatch = pathname.match(/^\/features\/([^/]+)$/);
  if (featureMatch) {
    if (!FEATURE_PAGES[featureMatch[1]]) return new Response("Not found", { status: 404 });
    return html(buildFeatureHtml(featureMatch[1]));
  }
  // Only /guides, /guides/faq and /guides/buying exist; anything else under
  // /guides would be a duplicate of /guides, so crawlers get a 404.
  // /guides/how-it-works was the footer's URL for /guides (same page): send
  // crawlers to the one canonical address instead of a 404.
  if (pathname === "/guides/how-it-works") return new Response(null, { status: 301, headers: { Location: `${SITE_URL}/guides` } });
  if (pathname.startsWith("/guides/")) return new Response("Not found", { status: 404 });

  // 4. Listing index pages (root home/marketplace/showroom/cars, or tenant home/cars)
  const rootListing = !subdomain && (pathname === "/" || pathname === "/marketplace" || pathname === "/showroom" || pathname === "/cars");
  const tenantListing = subdomain && (pathname === "/" || pathname === "/cars");
  if (rootListing || tenantListing) {
    const dealer = subdomain ? await getDealerBySubdomain(subdomain) : null;
    // A storefront with no dealer behind it is not a page. Without this it
    // fell back to the whole marketplace's cars.
    if (subdomain && !dealer) return new Response("Not found", { status: 404 });
    const cars = await getRecentListings(dealer?.id, 48);
    if (subdomain) {
      const name = dealer?.site_name || dealer?.dealership || subdomain;
      const D = listingSeoCopy(LISTING_SEO_DEFAULT_LANG).dealer;
      const DE = listingSeoCopy("en").dealer;
      return html(buildListingHtml({
        title: D.title(name),
        description: D.desc(name),
        h1: D.h1(name),
        intro: D.intro(name),
        en: { h1: DE.h1(name), desc: DE.desc(name) },
        cars, canonical: `${baseUrl}${pathname === "/" ? "" : pathname}`, baseUrl, carBase,
        // STOREFRONT-1: the dealer home says who the dealer is (same builder as HomePage.jsx).
        extraLd: pathname === "/" ? [dealerSchema(dealer, `https://${subdomain}.${ROOT_DOMAIN}`)].filter(Boolean) : [],
        // The dealer's own preview card (their banner, logo, name), not the marketplace's.
        image: dealerShareImage(dealer, SITE_URL) || undefined,
      }));
    }
    const m = listingSeoCopy(LISTING_SEO_DEFAULT_LANG).pages[pathname];
    const mEn = listingSeoCopy("en").pages[pathname];
    // /cars on root canonicalises to /showroom (same page); others self-canonical.
    const canonical = pathname === "/cars" ? `${SITE_URL}/showroom` : `${SITE_URL}${pathname === "/" ? "" : pathname}`;
    // Root homepage carries the Organization + WebSite/SearchAction brand schema;
    // the other index pages (marketplace/showroom/cars) stay ItemList-only.
    const extraLd = pathname === "/" ? BRAND_LD : [];
    const hubs = await getHubs();
    // Home only: an honest, rounded-down seller count (counts only, any failure = no line).
    let extraBody = "";
    if (pathname === "/") {
      const pc = await proofCounts();
      extraBody = `${aboutDrevoHtml()}${pc ? `\n    <p><a href="${SITE_URL}/for-salesmen">${esc(proofSentence(pc, "ms"))}</a> · <span lang="en">${esc(proofSentence(pc, "en"))}</span></p>` : ""}`;
    }
    return html(buildListingHtml({ title: m.title, description: m.desc, h1: m.h1, intro: m.desc, en: mEn, cars, canonical, baseUrl, carBase, extraLd, hubs, extraBody }));
  }

  // 4b. Brand/model hubs — marketplace only (tenant sites have no hubs).
  const hubMatch = pathname.match(/^\/used-cars(?:\/([^/]+))?(?:\/([^/]+))?$/);
  if (hubMatch) {
    if (subdomain) return new Response("Not found", { status: 404 });
    const hubs = await getHubs();
    const [, bSlug, mSlug] = hubMatch;
    const { brand, model } = findHubOrGuide(hubs, bSlug && decodeURIComponent(bSlug), mSlug && decodeURIComponent(mSlug));
    // Unknown brand/model, or one with no live car and no written guide: a real 404,
    // never an empty page (soft 404) and never the generic fallback.
    if ((bSlug && !brand) || (mSlug && !model)) return new Response("Not found", { status: 404 });
    const cars = brand && (!model || model.count) ? await getHubCars(brand, model) : [];
    return html(buildHubHtml(hubs, brand, model, cars));
  }

  // CMP-PAIRS: one popular comparison per address. Marketplace only; an unknown pair, or one with no priced
  // variant on a side, is a 404 and never an empty page.
  const pairMatch = pathname.match(/^\/compare\/([^/]+)$/);
  if (pairMatch) {
    const pair = subdomain ? null : comparePair(decodeURIComponent(pairMatch[1]));
    if (!pair) return new Response("Not found", { status: 404 });
    const brands = [...new Set([pair.a[0], pair.b[0]])].map(encodeURIComponent).join(",");
    const all = await sbFetch(`new_car_models?brand=in.(${brands})&is_active=eq.true&select=id,brand,model,variant,price_peninsular,price_sabah_sarawak,effective_from,is_active,specs`);
    if (!comparePairData(pair, all)) return new Response("Not found", { status: 404 });
    return html(buildComparePairHtml(pair, all), 200, "public, max-age=300, s-maxage=900, stale-while-revalidate=3600");
  }

  // 4b2. New-car model pages (NEWCAR-1) -- marketplace only. A model with no
  // active price row is not a page (404, never an empty soft-404).
  // BRAND-HUB: /new-cars/:brand (404 for a brand with no priced model). Same words as BrandHubPage.
  const brandHubMatch = pathname.match(/^\/new-cars\/([^/]+)$/);
  if (brandHubMatch) {
    if (subdomain) return new Response("Not found", { status: 404 });
    const bhBrand = brandFromSlug(decodeURIComponent(brandHubMatch[1]));
    if (!bhBrand) return new Response("Not found", { status: 404 });
    const bhRows = await sbFetch(`new_car_models?brand=eq.${encodeURIComponent(bhBrand)}&is_active=eq.true&select=id,brand,model,variant,body_type,fuel_type,price_peninsular,is_active,specs`);
    const bhMedia = await sbFetch(`new_car_model_media?brand=eq.${encodeURIComponent(bhBrand)}&select=model,images`);
    const bhMods = brandHubModels(bhBrand, bhRows, Object.fromEntries(bhMedia.map((x) => [x.model, x.images || []])));
    if (!bhMods.length) return new Response("Not found", { status: 404 });
    return html(buildBrandHubHtml(bhBrand, bhMods));
  }

  // NEWCAR-SEO: a model in config/newCarSeo.js has a Malay and an English address of its own.
  const seoMatch = pathname.match(/^(\/en)?\/new-cars\/([^/]+)\/([^/]+)$/);
  const seoCfg = seoMatch && !subdomain ? seoConfig(decodeURIComponent(seoMatch[2]), decodeURIComponent(seoMatch[3])) : null;
  if (seoCfg) {
    const all = await sbFetch(`new_car_models?brand=eq.${encodeURIComponent(seoCfg.brand)}&is_active=eq.true&select=model,variant,price_peninsular,price_sabah_sarawak,effective_from,is_active,specs`);
    const rows = seoRows(seoCfg, all);
    if (rows.length) {
      const models = dbModels(seoCfg);
      const [lists, media] = await Promise.all([
        Promise.all(models.map((m) => sbRpc("get_new_model_advisors", { p_brand: seoCfg.brand, p_model: m }))),
        sbFetch(`new_car_model_media?brand=eq.${encodeURIComponent(seoCfg.brand)}&model=eq.${encodeURIComponent(seoCfg.model)}&select=images`),
      ]);
      const advisors = mergeAdvisors(lists.map((l, i) => [models[i], l]));
      const related = seoCfg.related.filter((m) => all.some((r) => r.model === m));
      return html(buildSeoModelHtml(seoCfg, seoMatch[1] ? "en" : "ms", rows, advisors, media[0]?.images?.[0] || null, related), 200, "public, max-age=300, s-maxage=900, stale-while-revalidate=3600");
    }
    return new Response("Not found", { status: 404 });
  }

  const ncMatch = pathname.match(/^\/new-cars\/([^/]+)\/([^/]+)$/);
  if (ncMatch) {
    if (subdomain) return new Response("Not found", { status: 404 });
    const ncBrand = brandFromSlug(decodeURIComponent(ncMatch[1]));
    if (!ncBrand) return new Response("Not found", { status: 404 });
    const all = await sbFetch(`new_car_models?brand=eq.${encodeURIComponent(ncBrand)}&is_active=eq.true&select=model,variant,price_peninsular,price_sabah_sarawak,price_labuan,price_langkawi,effective_from,is_active,sort_order&order=sort_order,price_peninsular`);
    const ncRows = modelRows(all, decodeURIComponent(ncMatch[2]));
    if (!ncRows.length) return new Response("Not found", { status: 404 });
    const advisors = await sbRpc("get_new_model_advisors", { p_brand: ncBrand, p_model: ncRows[0].model });
    return html(buildNewModelHtml(ncBrand, ncRows, advisors.filter((a) => a && a.slug)));
  }

  // OFFERS-1: Drevo Deals. A brand or model with no offer is a 404 for a bot (the buyer's page says "no offers yet").
  const dealsMatch = pathname.match(/^\/deals(?:\/([^/]+))?(?:\/([^/]+))?$/);
  if (dealsMatch) {
    if (subdomain) return new Response("Not found", { status: 404 });
    const dealRows = await sbRpc("get_deals", {});
    const hit = resolveDealsPath(dealsMatch[1], dealsMatch[2], dealRows);
    if (!hit) return new Response("Not found", { status: 404 });
    if (hit.model) hit.offers = offersOf(dealRows, hit.brand, hit.model);
    // Offers end on a date: a short cache, so an ended offer does not sit on a bot's copy for long.
    return html(buildDealsHtml(hit), 200, "public, max-age=300, s-maxage=900, stale-while-revalidate=3600");
  }

  // 4b3. LOAN-SEO brand loan calculators -- marketplace only, 404 for a brand with no prices.
  const blMatch = pathname.match(/^\/kalkulator-loan\/([^/]+)$/);
  if (blMatch) {
    if (subdomain) return new Response("Not found", { status: 404 });
    const blBrand = loanBrandFromSlug(decodeURIComponent(blMatch[1]));
    if (!blBrand) return new Response("Not found", { status: 404 });
    const blRows = await sbFetch(`new_car_models?brand=eq.${encodeURIComponent(blBrand)}&is_active=eq.true&select=id,brand,model,variant,body_type,price_peninsular,is_active,specs`);
    const blModels = loanModels(blBrand, blRows);
    if (!blModels.length) return new Response("Not found", { status: 404 });
    return html(buildBrandLoanHtml(blBrand, blModels));
  }

  // 4b4. SEO-HUBS advisor hubs -- marketplace only. A hub with no active advisor is a 404, never an empty page.
  const advMatch = pathname.match(/^\/sales-advisors(?:\/([^/]+))?(?:\/([^/]+))?(?:\/([^/]+))?$/);
  if (advMatch) {
    if (subdomain) return new Response("Not found", { status: 404 });
    const dir = await getAdvisorDir();
    const dec = (x) => (x ? decodeURIComponent(x).toLowerCase() : undefined);
    const hub = resolveAdvisorHub(dir, dec(advMatch[1]), dec(advMatch[2]), dec(advMatch[3]));
    if (!hub) return new Response("Not found", { status: 404 });
    return html(buildAdvisorHubHtml(dir, hub, pathname.toLowerCase()));
  }

  // 4c. Salesman mini page (/s/:slug) — the agent's public storefront. Uses the
  // salesman's own cover banner as the OG image so shared links preview their
  // page instead of the generic site banner.
  const salesmanMatch = pathname.match(/^\/s\/([^/]+)$/);
  if (salesmanMatch) {
    const rawSlug = decodeURIComponent(salesmanMatch[1]);
    const s = await getSalesmanData(rawSlug);
    if (!s) {
      // A renamed page (2026-12-10): the old link is a permanent move to the new name, so Google and
      // WhatsApp follow it too. resolve_seller_slug is case-blind and reads the old-names list.
      const [cur] = await sbRpc("resolve_seller_slug", { p_slug: rawSlug });
      if (typeof cur === "string" && cur && cur !== rawSlug) {
        // The rewrite to this function adds ?path=<original path>; drop it so the address stays clean.
        const keep = new URLSearchParams(url.search);
        keep.delete("path");
        const q = keep.toString() ? `?${keep.toString()}` : "";
        return new Response(null, { status: 301, headers: { Location: `${SITE_URL}/s/${encodeURIComponent(cur)}${q}` } });
      }
    }
    // Unknown / deleted agent slug → a real 404, NOT the generic fallback page.
    // Returning 200 for a non-existent /s/<slug> makes Google flag it "Soft 404".
    // Same hard-404 contract as the car-detail branch above.
    if (!s) return new Response("Not found", { status: 404 });
    // The directory read is its own call: it failing (or the migration not applied) leaves the page as it was.
    const [{ cars, soldCount }, adv] = await Promise.all([
      getSalesmanCars(s.id),
      getAdvisorDir().then((d) => d.advisors.find((a) => a.slug === s.slug) || null).catch(() => null),
    ]);
    // NICKNAME-1: the seller's social media name, every plan. Its own call: a missing function or a slow
    // answer leaves the page exactly as it was.
    const [nick] = await sbRpc("get_agent_nickname", { p_slug: s.slug });
    if (typeof nick === "string") s.nickname = nick;
    // Canonical is ALWAYS the root domain + the stored slug, matching the SPA.
    // The agent page is a marketplace address (sitemap lists it on root only);
    // self-canonicalising on www. or a dealer subdomain split it into copies.
    return html(buildSalesmanHtml(s, cars, `${SITE_URL}/s/${encodeURIComponent(s.slug)}`, SITE_URL, soldCount, adv));
  }

  // 4c. LOANCHECK-1 v2: the buyer's loan check link. The WhatsApp preview names the
  // check only: no seller, car or buyer is looked up from the token here, so a
  // crawler fetch never touches the row (and never marks the link "opened").
  if (pathname.startsWith("/semak-loan/")) {
    return html(htmlShell({
      lang: "ms",
      title: "Semakan kelayakan pinjaman kereta | Drevo",
      description: "Semakan ringkas sebelum permohonan pinjaman kereta anda dihantar kepada bank. Car loan eligibility check.",
      canonical: `${baseUrl}${pathname}`,
      robots: "noindex, nofollow",
      body: "  <main><h1>Semakan kelayakan pinjaman kereta</h1><p>Car loan eligibility check.</p></main>",
    }));
  }

  // 4d. QUOTE-1: an advisor's monthly payment quote link. Same rule as the loan check link: the
  // preview names the page only, and nothing is looked up from the token, so a WhatsApp preview
  // fetch never counts as the buyer opening it.
  if (pathname.startsWith("/q/")) {
    return html(htmlShell({
      lang: "ms",
      title: "Anggaran bayaran bulanan kereta | Drevo",
      description: "Kiraan bayaran bulanan, deposit dan tempoh pinjaman untuk kereta ni. Monthly payment estimate.",
      canonical: `${baseUrl}${pathname}`,
      robots: "noindex, nofollow",
      body: "  <main><h1>Anggaran bayaran bulanan kereta</h1><p>Monthly payment estimate.</p></main>",
    }));
  }

  // 5. App screens that exist in the SPA but are not content (sign-in, setup,
  // private token links). A real page, so 200, but never indexed.
  if (APP_ONLY.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return html(htmlShell({
      title: "Drevo",
      description: "Browse used cars for sale in Malaysia on drevo.my.",
      canonical: `${baseUrl}${pathname}`,
      robots: "noindex, follow",
      body: `  <main><h1>Drevo</h1><p><a href="${SITE_URL}/showroom">Browse all used cars</a></p></main>`,
    }));
  }

  // 6. /<dealer-subdomain> on the marketplace: the SPA sends people to that
  // dealer's storefront (DealerSlugRedirect.jsx), so crawlers get the same
  // move as a permanent redirect.
  const slugMatch = !subdomain && pathname.match(/^\/([a-z0-9-]{1,63})$/);
  if (slugMatch) {
    const [d] = await sbFetch(`public_dealer_profiles?subdomain=eq.${slugMatch[1]}&select=subdomain&limit=1`);
    if (d?.subdomain) return new Response(null, { status: 301, headers: { Location: `https://${d.subdomain}.${ROOT_DOMAIN}` } });
  }

  // 7. Anything else is not a page. It used to get a generic "Quality used
  // cars" page with a 200 and index,follow, which Google files as a soft 404.
  return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
