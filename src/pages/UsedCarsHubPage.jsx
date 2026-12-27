import React, { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import { supabase } from "../supabaseClient";
import MarketplaceHeader from "../components/MarketplaceHeader";
import MarketplaceFooter from "../components/MarketplaceFooter";
import ShowroomCard, { ShowroomCardSkeleton } from "../components/ShowroomCard";
import { useCTAContext } from "../hooks/useCTAContext";
import { isSubdomain } from "../hooks/useTenant";
import { useMarketplaceTracking } from "../hooks/useMarketplaceTracking";
import { CAR_FIELDS } from "../config/marketplaceConfig";
import NotFoundPage from "./NotFoundPage";
import { SITE_URL } from "../config/site";
import { useTranslation } from "react-i18next";
import { carSeoLang } from "../config/carSeoCopy";
import {
  HUB_BASE, HUB_GUIDES, HUB_LIVE, HUB_ROW_COLS, buildHubs, hubCopy, hubCrumbs,
  hubCarFilter, faqLd, breadcrumbLd, findHubOrGuide, findMePath, modelGuideLinks, MODEL_GUIDES,
} from "../utils/modelHubs";

// Brand/model landing pages: /used-cars, /used-cars/:brand, /used-cars/:brand/:model.
// These exist so a car can be found by the model a buyer types into Google
// ("used Toyota Alphard"): /showroom filters are query strings that canonicalise
// to /showroom and can never be indexed on their own. All grouping and copy
// comes from src/utils/modelHubs.js, which api/og.js also renders for crawlers —
// so the page Google indexes and the page a buyer lands on say the same thing.
const SITE = SITE_URL;
const num = (n) => Math.round(n).toLocaleString("en-MY");
const rm = (n) => `RM ${num(n)}`;

export default function UsedCarsHubPage() {
  const { t, i18n } = useTranslation();
  const lang = carSeoLang(i18n.language) === "ms" ? "ms" : "en";
  const { brand: bSlug, model: mSlug } = useParams();
  const ctaCtx = useCTAContext();
  useMarketplaceTracking(!isSubdomain()); // MKT-OVERVIEW: used-car hubs were never counted
  const [hubs, setHubs] = useState(null);
  const [cars, setCars] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    supabase
      .from("public_car_listings")
      .select(HUB_ROW_COLS)
      .in("status", [...HUB_LIVE, "sold"])
      .eq("is_model_card", false)
      .limit(5000)
      .then(({ data, error: e }) => {
        if (!alive) return;
        if (e) setError(e.message);
        else setHubs(buildHubs(data || []));
      });
    return () => { alive = false; };
  }, []);

  const { brand, model } = hubs ? findHubOrGuide(hubs, bSlug, mSlug) : { brand: null, model: null };
  const missing = hubs && ((bSlug && !brand) || (mSlug && !model));

  useEffect(() => {
    if (!brand) { setCars(null); return; }
    if (model && !model.count) { setCars([]); return; }
    let alive = true;
    setCars(null);
    supabase
      .from("public_car_listings")
      .select(CAR_FIELDS)
      .in("status", HUB_LIVE)
      .eq("is_model_card", false)
      .or(hubCarFilter(brand, model))
      .order("created_at", { ascending: false })
      .limit(60)
      .then(({ data, error: e }) => {
        if (!alive) return;
        if (e) setError(e.message);
        else setCars(data || []);
      });
    return () => { alive = false; };
  }, [brand?.slug, model?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isSubdomain()) return <Navigate to="/cars" replace />;
  if (missing) return <NotFoundPage />;

  const copy = hubs ? hubCopy(brand, model, lang) : null;
  const crumbs = hubCrumbs(brand, model, lang);
  const canonical = `${SITE}${model ? model.path : brand ? brand.path : HUB_BASE}`;
  const siblings = brand ? brand.models.filter((m) => m.slug !== model?.slug) : [];
  const guide = model ? MODEL_GUIDES[model.path] : null;

  return (
    <>
      {copy && (
        <Helmet>
          <title>{copy.title}</title>
          <meta name="description" content={copy.description} />
          <link rel="canonical" href={canonical} />
          <meta property="og:type" content="website" />
          <meta property="og:title" content={copy.title} />
          <meta property="og:description" content={copy.description} />
          <meta property="og:url" content={canonical} />
          <html lang={lang} />
          <meta property="og:locale" content={lang === "ms" ? "ms_MY" : "en_MY"} />
          <script type="application/ld+json">{JSON.stringify(breadcrumbLd(crumbs, SITE))}</script>
          {copy.faqs.length > 0 && <script type="application/ld+json">{JSON.stringify(faqLd(copy.faqs))}</script>}
        </Helmet>
      )}
      <style>{CSS}</style>
      <MarketplaceHeader />
      <main className="uch">
        <div className="uch-wrap">
          <nav className="uch-crumbs" aria-label={t("uh.crumb")}>
            {crumbs.map((c, i) => (
              <React.Fragment key={c.path}>
                {i > 0 && <span aria-hidden="true">›</span>}
                {i === crumbs.length - 1
                  ? <span aria-current="page">{c.name}</span>
                  : <Link to={c.path}>{c.name}</Link>}
              </React.Fragment>
            ))}
          </nav>

          {error && <p className="uch-intro">{t("uh.loadFail")}</p>}

          {copy && (
            <header className="uch-head">
              <h1 className="uch-h1">{copy.h1}</h1>
              <p className="uch-intro">{copy.intro}</p>
            </header>
          )}

          {/* Index: every brand with its models */}
          {hubs && !brand && (
            <div className="uch-index">
              {hubs.map((b) => (
                <section key={b.slug} className="uch-brand">
                  <h2 className="uch-h2"><Link to={b.path}>{b.brand}</Link> <span className="uch-count">{b.count}</span></h2>
                  <div className="uch-chips">
                    {b.models.map((m) => (
                      <Link key={m.slug} to={m.path} className="uch-chip">{m.model} <span>{m.count}</span></Link>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {/* Brand page: its models as chips, above the cars */}
          {brand && !model && brand.models.length > 1 && (
            <div className="uch-chips uch-chips-top">
              {brand.models.map((m) => (
                <Link key={m.slug} to={m.path} className="uch-chip">{m.model} <span>{m.count}</span></Link>
              ))}
            </div>
          )}

          {brand && (cars === null || cars.length > 0) && (
            <div className="uch-grid sc-grid">
              {cars === null
                ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="uch-cell"><ShowroomCardSkeleton /></div>)
                : cars.map((car) => <div key={car.id} className="uch-cell"><ShowroomCard car={car} ctaContext={ctaCtx} /></div>)}
            </div>
          )}

          {/* Price by model year: the hub's range mixes years, so a 2021 and a
              2025 read as one number. Asking prices from the live rows only. */}
          {model && model.byYear.length > 1 && (
            <section className="uch-more">
              <h2 className="uch-h2">{t("uh.byYear", { name: `${brand.brand} ${model.model}` })}</h2>
              <table className="uch-years">
                <thead>
                  <tr><th>{t("uh.year")}</th><th>{t("uh.price")}</th><th>{t("uh.mileage")}</th><th>{t("uh.cars")}</th></tr>
                </thead>
                <tbody>
                  {model.byYear.map((y) => (
                    <tr key={y.year}>
                      <td>{y.year}</td>
                      <td>{y.minPrice == null ? t("uh.contact") : y.minPrice === y.maxPrice ? rm(y.minPrice) : `${rm(y.minPrice)} – ${rm(y.maxPrice)}`}</td>
                      <td>{y.minKm == null ? "–" : y.minKm === y.maxKm ? `${num(y.minKm)} km` : `${num(y.minKm)} – ${num(y.maxKm)} km`}</td>
                      <td>{y.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="uch-note">{t("uh.note")}</p>
            </section>
          )}

          {model && HUB_GUIDES[model.path] && (
            <p className="uch-note" style={{ fontSize: 14 }}>
              {t("uh.guide")}: <Link to={HUB_GUIDES[model.path].path}>{HUB_GUIDES[model.path].title}</Link>
            </p>
          )}

          {guide && (
            <section className="uch-more">
              <h2 className="uch-h2">{t("uh.guideHead", { name: `${brand.brand} ${model.model}` })}</h2>
              <ul className="uch-points">
                {guide[lang].map((point) => <li key={point}>{point}</li>)}
              </ul>
              <ul className="uch-reads">
                {modelGuideLinks(guide).map((g) => <li key={g.path}><Link to={g.path}>{g.title}</Link></li>)}
              </ul>
            </section>
          )}

          {model && (
            <section className="uch-find">
              <p>{t("uh.findText", { name: `${brand.brand} ${model.model}` })}</p>
              <Link to={findMePath(brand.brand, model.model)}>{t("uh.findBtn")}</Link>
            </section>
          )}

          {hubs && !brand && (
            <section className="uch-more">
              <h2 className="uch-h2">{t("uh.modelGuides")}</h2>
              <div className="uch-chips">
                {Object.entries(MODEL_GUIDES).map(([path, g]) => (
                  <Link key={path} to={path} className="uch-chip">{g.brand} {g.model}</Link>
                ))}
              </div>
            </section>
          )}

          {model && siblings.length > 0 && (
            <section className="uch-more">
              <h2 className="uch-h2">{t("uh.others", { brand: brand.brand })}</h2>
              <div className="uch-chips">
                {siblings.map((m) => (
                  <Link key={m.slug} to={m.path} className="uch-chip">{m.model} <span>{m.count}</span></Link>
                ))}
              </div>
            </section>
          )}

          {copy && copy.faqs.length > 0 && (
            <section className="uch-faq">
              <h2 className="uch-h2">{t("uh.faq")}</h2>
              {copy.faqs.map((f) => (
                <div key={f.q} className="uch-faq-item">
                  <h3>{f.q}</h3>
                  <p>{f.a}</p>
                </div>
              ))}
            </section>
          )}

          <p className="uch-foot">
            <Link to="/showroom">{t("uh.browse")}</Link>
            {brand && <> · <Link to={HUB_BASE}>{t("uh.allBrands")}</Link></>}
          </p>
        </div>
      </main>
      <MarketplaceFooter />
    </>
  );
}

// Tokens and scales from DESIGN.md: light marketplace surface, 1360 container,
// one gutter, flex-wrap card grid, ink-on-neutral chips (no pills, no red chips).
const CSS = `
  .uch { background: #F7F6F2; min-height: 100vh; font-family: 'Outfit', sans-serif; color: #111827; }
  .uch-wrap { max-width: 1360px; margin: 0 auto; padding: 24px clamp(20px, 4vw, 48px) 72px; }
  .uch-crumbs { display: flex; flex-wrap: wrap; gap: 6px; font-size: 13px; color: #6b7280; margin-bottom: 16px; }
  .uch-crumbs a { color: #4b5563; text-decoration: none; }
  .uch-crumbs a:hover { color: #111827; text-decoration: underline; }
  .uch-crumbs [aria-current] { color: #111827; font-weight: 600; }
  .uch-head { margin-bottom: 24px; max-width: 760px; }
  .uch-h1 { font-family: 'Bebas Neue', sans-serif; font-size: clamp(1.8rem, 5vw, 2.6rem); letter-spacing: 0.02em; line-height: 1; color: #0f1115; margin: 0 0 12px; }
  .uch-intro { font-size: 15px; line-height: 1.6; color: #4b5563; margin: 0; }
  .uch-h2 { font-family: 'Bebas Neue', sans-serif; font-size: clamp(22px, 3vw, 32px); letter-spacing: 0.02em; color: #0f1115; margin: 0 0 12px; }
  .uch-h2 a { color: inherit; text-decoration: none; }
  .uch-h2 a:hover { color: #dc2626; }
  .uch-count { font-family: 'Outfit', sans-serif; font-size: 13px; font-weight: 600; color: #6b7280; }
  .uch-index { display: grid; gap: 28px; }
  .uch-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .uch-chips-top { margin-bottom: 24px; }
  .uch-chip { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 8px 12px; border-radius: 8px;
    background: #ffffff; border: 1px solid rgba(0,0,0,0.12); color: #111827; font-size: 13px; font-weight: 600; text-decoration: none;
    transition: border-color .15s ease, background .15s ease; }
  .uch-chip span { color: #6b7280; font-weight: 500; }
  .uch-chip:hover { border-color: #0f1115; }
  .uch-cell { min-width: 0; display: flex; }
  .uch-cell > * { flex: 1; }
  .uch-more, .uch-faq { margin-top: 48px; }
  .uch-faq { max-width: 760px; }
  .uch-faq-item { padding: 16px 0; border-top: 1px solid rgba(0,0,0,0.06); }
  .uch-faq-item h3 { font-size: 15px; font-weight: 600; margin: 0 0 6px; color: #111827; }
  .uch-faq-item p { font-size: 14px; line-height: 1.6; margin: 0; color: #4b5563; }
  .uch-years { width: 100%; max-width: 760px; border-collapse: collapse; font-size: 14px; font-variant-numeric: tabular-nums; }
  .uch-years th { text-align: left; font-size: 12px; font-weight: 600; color: #6b7280; padding: 8px 8px 8px 0; border-bottom: 1px solid rgba(0,0,0,0.12); }
  .uch-years td { padding: 10px 8px 10px 0; border-bottom: 1px solid rgba(0,0,0,0.06); color: #111827; }
  .uch-years td:last-child, .uch-years th:last-child { text-align: right; padding-right: 0; }
  .uch-note { font-size: 12px; color: #6b7280; margin: 10px 0 0; }
  .uch-points, .uch-reads { max-width: 760px; margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.6; color: #4b5563; }
  .uch-points li { margin-bottom: 8px; }
  .uch-reads { margin-top: 16px; }
  .uch-reads a { display: inline-block; padding: 8px 0; color: #111827; font-weight: 600; }
  .uch-find { margin-top: 48px; max-width: 760px; padding: 24px 0; border-top: 1px solid rgba(0,0,0,0.12); border-bottom: 1px solid rgba(0,0,0,0.12); }
  .uch-find p { margin: 0 0 16px; font-size: 15px; line-height: 1.6; color: #111827; }
  .uch-find a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 20px; border-radius: 8px; background: #0f1115; color: #ffffff; font-size: 14px; font-weight: 600; text-decoration: none; }
  .uch-foot { margin-top: 40px; font-size: 14px; color: #6b7280; }
  .uch-foot a { color: #111827; font-weight: 600; }
`;
