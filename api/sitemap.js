// api/sitemap.js — Vercel Edge Function, dynamic sitemap per tenant
import { ORDER as FEATURE_ORDER } from "../src/config/featurePagesCopy.js";
import { ARTICLE_PAGES } from "../src/config/articlePages.generated.js";
import { HUB_BASE, HUB_LIVE, HUB_ROW_COLS, buildHubs, MODEL_GUIDES } from "../src/utils/modelHubs.js";
import { newModelPath } from "../src/utils/newCars.js";
import { SEO_MODELS } from "../src/config/newCarSeo.js";
import { comparePairPath } from "../src/config/comparePairs.js";
import { comparePairsWithPrices } from "../src/utils/comparePairs.js";
import { loanPath } from "../src/utils/brandLoan.js";
import { hubPath } from "../src/utils/brandHub.js";
import { dealsSitemapPaths } from "../src/config/dealsCopy.js";
export const config = { runtime: "edge" };

import { REVIEWED_ISO as SALESMEN_REVIEWED } from "../src/config/salesmanLandingCopy.js";
import { OWNER_TEST_SLUGS } from "../src/utils/newsFunnel.js";
import { buildDirectory, hubPaths as advisorHubPaths, hubLastmod as advisorHubLastmod, profilePriority } from "../src/utils/advisorHubs.js";
import { ROOT_DOMAIN, storefrontSubdomain } from "../src/config/site.js";
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
// Read the public_car_listings VIEW (granted to anon) with the anon key — the
// same source the marketplace uses. The base car_listings table is NOT granted
// to anon, and SUPABASE_SERVICE_KEY was unset/invalid in the deploy env, so the
// old service-key query silently returned zero cars and every listing URL was
// missing from the sitemap.
const SUPABASE_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_SERVICE_KEY;

// Any of our domains (OWN_DOMAINS), so <sub>.drevo.my storefronts work.
function getSubdomain(host) {
  return storefrontSubdomain((host || "").split(":")[0]);
}

function xmlEscape(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSitemap(baseUrl, staticRoutes, cars, isSubdomain, agents = []) {
  const today = new Date().toISOString().split("T")[0];
  const carBase = isSubdomain ? "/cars/" : "/showroom/";

  const staticUrls = staticRoutes
    .map(
      ({ path, changefreq, priority, lastmod }) => `
  <url>
    <loc>${xmlEscape(baseUrl + path)}</loc>
    <lastmod>${lastmod || today}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`,
    )
    .join("");

  const carUrls = cars
    .map(({ slug, brand, model, year, updated_at, images }) => {
      const lastmod = updated_at
        ? new Date(updated_at).toISOString().split("T")[0]
        : today;
      const title = xmlEscape([year, brand, model].filter(Boolean).join(" "));
      // Expose up to 15 photos per car (was only the first) so Google Images can
      // discover the whole gallery. Google now only reads image:loc, but title is
      // kept as a harmless hint.
      const imageTag = (Array.isArray(images) ? images : [])
        .filter(Boolean)
        .slice(0, 15)
        .map(
          (img) => `
    <image:image>
      <image:loc>${xmlEscape(img)}</image:loc>
      <image:title>${title}</image:title>
    </image:image>`,
        )
        .join("");
      return `
  <url>
    <loc>${xmlEscape(baseUrl + carBase + slug)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>${imageTag}
  </url>`;
    })
    .join("");

  // Salesman mini-pages (/s/:slug). Root domain only — an agent page is a
  // marketplace-wide address, not a tenant's. These are the pages Salesman Lite
  // is sold on, so they need to be discoverable rather than link-only.
  const agentUrls = isSubdomain
    ? ""
    : agents
        .map(({ slug, lastmod, priority }) => {
          const mod = lastmod
            ? new Date(lastmod).toISOString().split("T")[0]
            : today;
          return `
  <url>
    <loc>${xmlEscape(baseUrl + "/s/" + slug)}</loc>
    <lastmod>${mod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${priority || "0.7"}</priority>
  </url>`;
        })
        .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${staticUrls}${carUrls}${agentUrls}
</urlset>`;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

function buildSitemapIndex(locs, lastmod) {
  const entries = locs
    .map(
      (loc) => `
  <sitemap>
    <loc>${xmlEscape(loc)}</loc>
    <lastmod>${lastmod}</lastmod>
  </sitemap>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}
</sitemapindex>`;
}

export default async function handler(req) {
  const url = new URL(req.url);
  const isMain = url.searchParams.get("main") === "1";
  const host = req.headers.get("host") ?? ROOT_DOMAIN;
  const subdomain = getSubdomain(host);
  // Always the CANONICAL domain, whichever of our domains was asked: while
  // drevo.my and xdrive.my both serve, a sitemap on one listing the other's
  // URLs is what keeps Google from indexing the same page twice.
  const baseUrl = subdomain ? `https://${subdomain}.${ROOT_DOMAIN}` : `https://${ROOT_DOMAIN}`;

  // Root host → serve a sitemap INDEX that points Google at the root content
  // sitemap (/sitemap-main.xml) PLUS every tenant subdomain's own sitemap. The
  // root sitemap/site never linked to the subdomains, so a dealer storefront
  // like sentimas.drevo.my had no discovery path and stayed unindexed. The
  // actual root URL list lives at /sitemap-main.xml (?main=1) below.
  if (!subdomain && !isMain) {
    // Anon has no SELECT on profiles, so reading it directly returned zero rows
    // and this index only ever listed /sitemap-main.xml — no storefront was
    // discoverable, which is the very thing the comment above describes fixing.
    // Goes through the SECURITY DEFINER helper instead.
    let subs = [];
    try {
      subs = await fetchJson(
        `${SUPABASE_URL}/rest/v1/rpc/get_subdomain_dealer_ids`,
      );
    } catch (_) {}
    const today = new Date().toISOString().split("T")[0];
    const locs = [
      `https://${ROOT_DOMAIN}/sitemap-main.xml`,
      ...subs
        .map((s) => (s.subdomain || "").trim())
        .filter(Boolean)
        .map((sd) => `https://${sd}.${ROOT_DOMAIN}/sitemap.xml`),
    ];
    return new Response(buildSitemapIndex(locs, today), {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    });
  }

  const staticRoutes = subdomain
    ? [
        { path: "/",            changefreq: "daily",   priority: "1.0" },
        { path: "/cars",        changefreq: "daily",   priority: "0.9" },
        // No /calculator: it canonicalises to drevo.my/calculator (one
        // calculator, not one per storefront), so listing it here only fed
        // Search Console another "alternate page" row.
      ]
    : [
        { path: "/",             changefreq: "daily",   priority: "1.0" },
        { path: "/showroom",     changefreq: "daily",   priority: "0.9" },
        { path: "/shiftos",      changefreq: "weekly",  priority: "0.9" },
        { path: "/for-salesmen", changefreq: "weekly",  priority: "0.8", lastmod: SALESMEN_REVIEWED },
        { path: "/sensus-ai",    changefreq: "monthly", priority: "0.6" },
        { path: "/compare",      changefreq: "weekly",  priority: "0.6" },
        { path: "/guides",       changefreq: "weekly",  priority: "0.6" },
        { path: "/guides/faq",   changefreq: "monthly", priority: "0.5" },
        { path: "/guides/buying", changefreq: "monthly", priority: "0.5" },
        { path: "/plans",        changefreq: "weekly",  priority: "0.7" },
        ...FEATURE_ORDER.map((slug) => ({ path: `/features/${slug}`, changefreq: "monthly", priority: "0.6" })),
        { path: "/articles",     changefreq: "weekly",  priority: "0.7" },
        // Every article component, with the date it was last edited (not
        // today's date, which tells Google nothing).
        ...Object.values(ARTICLE_PAGES).map((a) => ({ path: `/articles/${a.slug}`, changefreq: "monthly", priority: "0.7", lastmod: a.dateModified })),
        { path: "/calculator",  changefreq: "monthly", priority: "0.6" },
        // Indexable pages api/og.js renders that were never listed (checked 2026-12-15).
        { path: "/find-me",      changefreq: "weekly",  priority: "0.5" },
        { path: "/terms",        changefreq: "yearly",  priority: "0.3" },
        { path: "/privacy",      changefreq: "yearly",  priority: "0.3" },
      ];

  // Brand/model hubs (root only). buildHubs drops any brand/model with no live
  // car, so the sitemap never lists a page that would 404.
  if (!subdomain) {
    try {
      const hubRows = await fetchJson(
        `${SUPABASE_URL}/rest/v1/public_car_listings?status=in.(${[...HUB_LIVE, "sold"].join(",")})&is_model_card=eq.false&select=${HUB_ROW_COLS}&limit=5000`,
      );
      const hubs = buildHubs(Array.isArray(hubRows) ? hubRows : []);
      if (hubs.length) staticRoutes.push({ path: HUB_BASE, changefreq: "daily", priority: "0.8" });
      for (const b of hubs) {
        staticRoutes.push({ path: b.path, changefreq: "daily", priority: "0.8" });
        for (const m of b.models) staticRoutes.push({ path: m.path, changefreq: "daily", priority: "0.8" });
      }
    } catch (_) {}
    // Guided models have a page with or without a car listed.
    for (const path of Object.keys(MODEL_GUIDES)) {
      if (!staticRoutes.some((r) => r.path === path)) staticRoutes.push({ path, changefreq: "weekly", priority: "0.7" });
    }
    // New-car model pages (NEWCAR-1): one per active brand + model.
    try {
      const ncRows = await fetchJson(`${SUPABASE_URL}/rest/v1/new_car_models?is_active=eq.true&select=brand,model`);
      const seen = new Set();
      for (const r of Array.isArray(ncRows) ? ncRows : []) {
        const path = newModelPath(r.brand, r.model);
        if (seen.has(path)) continue;
        seen.add(path);
        staticRoutes.push({ path, changefreq: "weekly", priority: "0.7" });
      }
      // CMP-PAIRS: only a pair whose two models both have an active variant (the page 404s otherwise).
      for (const p of comparePairsWithPrices(Array.isArray(ncRows) ? ncRows : [])) {
        staticRoutes.push({ path: comparePairPath(p.slug), changefreq: "weekly", priority: "0.7" });
      }
      // NEWCAR-SEO: the English address of each search-ready model page.
      for (const cfg of Object.values(SEO_MODELS)) {
        const path = newModelPath(cfg.brand, cfg.model);
        if (seen.has(path)) staticRoutes.push({ path: `/en${path}`, changefreq: "weekly", priority: "0.7", lastmod: cfg.checked });
      }
      // LOAN-SEO: one loan calculator per brand that has a priced row.
      const loanSeen = new Set();
      for (const r of Array.isArray(ncRows) ? ncRows : []) {
        if (!r.brand || loanSeen.has(r.brand)) continue;
        loanSeen.add(r.brand);
        staticRoutes.push({ path: loanPath(r.brand), changefreq: "weekly", priority: "0.8" });
        // BRAND-HUB: /new-cars/:brand, the page that should rank for "<brand> price Malaysia".
        staticRoutes.push({ path: hubPath(r.brand), changefreq: "daily", priority: "0.9" });
      }
    } catch (_) {}
    // OFFERS-1: Drevo Deals, only pages that have an offer behind them (get_deals is public and has no phone numbers).
    try {
      const dealRows = await fetchJson(`${SUPABASE_URL}/rest/v1/rpc/get_deals`);
      for (const path of dealsSitemapPaths(Array.isArray(dealRows) ? dealRows : [])) staticRoutes.push({ path, changefreq: "daily", priority: path === "/deals" ? "0.8" : "0.7" });
    } catch (_) {}
  }

  let cars = [];

  try {
    // public_car_listings has no updated_at; alias created_at so lastmod works.
    const select = "slug,brand,model,year,updated_at:created_at,images";

    // SEO-1 (owner, 2026-12-09): every car's canonical is drevo.my/showroom/<slug>,
    // storefront dealers included (api/og.js carCanonical, CarDetailPage). So
    // the root sitemap lists ALL live cars, and a storefront's sitemap lists
    // none: its /cars/<slug> pages point at the marketplace, and a sitemap
    // must only list canonical addresses.
    if (!subdomain) {
      cars = await fetchJson(
        // Model cards are left out: near-identical pages, one per advisor; the
        // /new-cars/:brand/:model page is the one that should rank.
        `${SUPABASE_URL}/rest/v1/public_car_listings?status=eq.available&is_model_card=eq.false&select=${select}&order=created_at.desc&limit=5000`,
      );
    }
  } catch (_) {}

  // Salesman mini-pages — root domain only.
  // SEO-HUBS: get_advisor_directory (migration 20261222f) gives each page its tier (Premium 0.8,
  // Lite 0.6), a lastmod that includes profile edits, and the /sales-advisors hubs (only places
  // with an active advisor). Until that migration runs it returns nothing, and the old
  // get_public_agent_slugs list is used exactly as before (no hubs).
  let agents = [];
  if (!subdomain) {
    let dirRows = [];
    try {
      dirRows = await fetchJson(`${SUPABASE_URL}/rest/v1/rpc/get_advisor_directory`);
    } catch (_) {}
    const dir = buildDirectory(dirRows, { exclude: OWNER_TEST_SLUGS });
    if (dir.advisors.length) {
      agents = dir.advisors.map((a) => ({ slug: a.slug, lastmod: a.lastmod, priority: profilePriority(a) }));
      for (const path of advisorHubPaths(dir)) staticRoutes.push({ path, changefreq: "daily", priority: path.split("/").length > 4 ? "0.6" : "0.7", lastmod: advisorHubLastmod(dir, path) });
    } else {
      try {
        agents = await fetchJson(
          `${SUPABASE_URL}/rest/v1/rpc/get_public_agent_slugs`,
        );
      } catch (_) {}
    }
  }
  // Owner test accounts and empty slugs never go in the sitemap (same list as newsFunnel.js).
  agents = agents.filter((a) => a.slug && !OWNER_TEST_SLUGS.includes(String(a.slug).toLowerCase()));

  // Filter out any rows with no slug
  cars = cars.filter((c) => c.slug);

  // Drevo Stories on a dealer's own site: /stories and each published story (only ones the buyer agreed to;
  // get_dealer_stories already drops withdrawn, undone and private ones). A failure leaves them out.
  if (subdomain) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_dealer_stories`, {
        method: "POST",
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ p_subdomain: subdomain }),
      });
      const stories = res.ok ? await res.json().catch(() => []) : [];
      if (Array.isArray(stories) && stories.length) {
        staticRoutes.push({ path: "/stories", changefreq: "weekly", priority: "0.6" });
        for (const st of stories) if (st?.slug) staticRoutes.push({ path: `/stories/${st.slug}`, changefreq: "monthly", priority: "0.6" });
      }
    } catch { /* leave stories out */ }
  }

  return new Response(buildSitemap(baseUrl, staticRoutes, cars, !!subdomain, agents), {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
