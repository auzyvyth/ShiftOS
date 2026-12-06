// api/sitemap.js — Vercel Edge Function, dynamic sitemap per tenant
import { ORDER as FEATURE_ORDER } from "../src/config/featurePagesCopy.js";
import { ARTICLE_PAGES } from "../src/config/articlePages.generated.js";
import { HUB_BASE, HUB_LIVE, HUB_ROW_COLS, buildHubs } from "../src/utils/modelHubs.js";
import { newModelPath } from "../src/utils/newCars.js";
import { loanPath } from "../src/utils/brandLoan.js";
import { hubPath } from "../src/utils/brandHub.js";
export const config = { runtime: "edge" };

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

// Any of our domains (OWN_DOMAINS), so <sub>.drevo.my and <sub>.xdrive.my both work.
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
        .map(({ slug, lastmod }) => {
          const mod = lastmod
            ? new Date(lastmod).toISOString().split("T")[0]
            : today;
          return `
  <url>
    <loc>${xmlEscape(baseUrl + "/s/" + slug)}</loc>
    <lastmod>${mod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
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
  // like sentimas.xdrive.my had no discovery path and stayed unindexed. The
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
        { path: "/for-salesmen", changefreq: "weekly",  priority: "0.8" },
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
  }

  let cars = [];

  try {
    // public_car_listings has no updated_at; alias created_at so lastmod works.
    const select = "slug,brand,model,year,updated_at:created_at,images";

    if (subdomain) {
      // Tenant subdomain — only their listings. Resolved via the existing
      // anon-executable RPC; the direct profiles read this replaced returned
      // nothing under the anon key, so every tenant sitemap was empty.
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/rpc/get_dealer_id_by_subdomain?p_subdomain=${encodeURIComponent(subdomain)}`,
        { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } },
      );
      const dealerId = await res.json().catch(() => null);
      if (dealerId && typeof dealerId === "string") {
        cars = await fetchJson(
          `${SUPABASE_URL}/rest/v1/public_car_listings?dealer_id=eq.${encodeURIComponent(dealerId)}&status=eq.available&select=${select}&limit=1000`,
        );
      }
    } else {
      // Root domain — only listings whose dealer has NO subdomain of their own.
      // Dealers with a subdomain canonicalize to their own site (see
      // CarDetailPage.jsx), so including them here would create duplicate
      // canonical URLs.
      //
      // This runs on the ANON key, and anon has no SELECT policy on profiles —
      // a direct `profiles?subdomain=not.is.null` read silently returned zero
      // rows, so the exclusion never actually applied. Both profile lookups go
      // through SECURITY DEFINER RPCs that expose only these columns.
      let subdomainDealerIds = [];
      try {
        const subDealers = await fetchJson(
          `${SUPABASE_URL}/rest/v1/rpc/get_subdomain_dealer_ids`,
        );
        subdomainDealerIds = subDealers.map((d) => d.id).filter(Boolean);
      } catch (_) {}
      const excludeFilter =
        subdomainDealerIds.length > 0
          ? `&dealer_id=not.in.(${subdomainDealerIds.join(",")})`
          : "";
      cars = await fetchJson(
        // Model cards are left out: near-identical pages, one per advisor; the
        // /new-cars/:brand/:model page is the one that should rank.
        `${SUPABASE_URL}/rest/v1/public_car_listings?status=eq.available&is_model_card=eq.false&select=${select}${excludeFilter}&order=created_at.desc&limit=5000`,
      );
    }
  } catch (_) {}

  // Salesman mini-pages — root domain only.
  let agents = [];
  if (!subdomain) {
    try {
      agents = await fetchJson(
        `${SUPABASE_URL}/rest/v1/rpc/get_public_agent_slugs`,
      );
    } catch (_) {}
  }
  agents = agents.filter((a) => a.slug);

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
