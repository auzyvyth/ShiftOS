import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { publicClient } from "../supabaseClient";
import MarketplaceHeader from "../components/MarketplaceHeader";
import MarketplaceFooter from "../components/MarketplaceFooter";
import NotFoundPage from "./NotFoundPage";
import { isSubdomain } from "../hooks/useTenant";
import { useMarketplaceTracking } from "../hooks/useMarketplaceTracking";
import { SITE_URL } from "../config/site";
import { carSeoLang } from "../config/carSeoCopy";
import { OWNER_TEST_SLUGS } from "../utils/newsFunnel";
import {
  buildDirectory, resolveHub, hubCopy, hubFaqs, hubCrumbs, hubJsonLd, hubPath, brandName,
  filterOptions, applyFilter, HUB_UI,
} from "../utils/advisorHubs";

// SEO-HUBS (owner, 2026-12-20): /sales-advisors, /sales-advisors/:brand, /:brand/:state, /:brand/:state/:city.
// Data: get_advisor_directory() (migration 20261222f). Every word, the order (Premium first) and the
// JSON-LD come from src/utils/advisorHubs.js, shared with api/og.js, which is what Google reads
// (vercel.json sends crawlers there). This page is what people see; keep the two in step by
// changing advisorHubs.js, never by adding words here.
// Design (owner rules): white fills, colour on borders only, no tints, no pills or badges.
// Premium cards: red border + photo + areas. Lite cards: grey border + first letter.
export default function AdvisorHubPage() {
  useMarketplaceTracking();
  const { i18n } = useTranslation();
  const lang = carSeoLang(i18n.language) === "ms" ? "ms" : "en";
  const U = HUB_UI[lang];
  const { brand: b, state: s, city: c } = useParams();
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [area, setArea] = useState("");

  useEffect(() => {
    let alive = true;
    publicClient.rpc("get_advisor_directory").then(({ data, error }) => {
      if (!alive) return;
      if (error) { setFailed(true); setRows([]); return; }
      setRows(data || []);
    });
    return () => { alive = false; };
  }, []);
  useEffect(() => { setArea(""); }, [b, s, c]);

  const dir = useMemo(() => (rows ? buildDirectory(rows, { exclude: OWNER_TEST_SLUGS }) : null), [rows]);
  const lower = (x) => (x ? x.toLowerCase() : undefined);
  const hub = useMemo(() => (dir ? resolveHub(dir, lower(b), lower(s), lower(c)) : null), [dir, b, s, c]);
  const shown = useMemo(() => applyFilter(hub, area), [hub, area]);
  const options = useMemo(() => filterOptions(hub), [hub]);
  const copy = useMemo(() => (hub ? hubCopy(hub, lang) : null), [hub, lang]);
  const faqs = useMemo(() => (hub ? hubFaqs(hub, lang) : []), [hub, lang]);

  if (isSubdomain()) return <NotFoundPage />;
  if (rows && !failed && !hub) return <NotFoundPage />;

  const path = hub ? hubPath(hub.brand?.slug, hub.state?.slug, hub.town?.slug) : null;
  // "Browse" links one level down (the index lists brands).
  const more = !hub ? [] : hub.level === 0
    ? dir.brands.map((x) => ({ to: hubPath(x.slug), name: brandName(x.brand, lang), n: x.count }))
    : hub.level === 1
      ? hub.brand.states.map((x) => ({ to: hubPath(hub.brand.slug, x.slug), name: x.name, n: x.count }))
      : hub.state.towns.filter((x) => x.slug !== hub.town?.slug).map((x) => ({ to: hubPath(hub.brand.slug, hub.state.slug, x.slug), name: x.name, n: x.count }));

  return (
    <>
      {copy && (
        <Helmet>
          <title>{copy.title}</title>
          <meta name="description" content={copy.description} />
          <link rel="canonical" href={`${SITE_URL}${path}`} />
          <html lang={lang} />
          {hubJsonLd(hub, hub.advisors, faqs, SITE_URL, lang).map((o, i) => (
            <script key={i} type="application/ld+json">{JSON.stringify(o)}</script>
          ))}
        </Helmet>
      )}
      <style>{CSS}</style>
      <MarketplaceHeader />
      <main className="ah">
        <div className="ah-wrap">
          {hub && (
            <nav className="ah-crumb" aria-label="Breadcrumb">
              {hubCrumbs(hub, lang).map((x, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <ChevronRight size={12} aria-hidden="true" />}
                  {x.path ? <Link to={x.path}>{x.name}</Link> : <b>{x.name}</b>}
                </React.Fragment>
              ))}
            </nav>
          )}
          <h1 className="ah-h1">{copy ? copy.h1 : lang === "en" ? "Sales Advisors" : "Penasihat Jualan"}</h1>
          {copy && <p className="ah-lead">{copy.intro}</p>}
          {!rows && <p className="ah-msg">{U.loading}</p>}
          {failed && <p className="ah-msg">{U.failed}</p>}

          {hub && options.length > 1 && (
            <div className="ah-filter" role="group" aria-label={U.filter}>
              <button type="button" className={`ah-opt${area === "" ? " on" : ""}`} aria-pressed={area === ""} onClick={() => setArea("")}>
                {U.all} <span>{hub.advisors.length}</span>
              </button>
              {options.map((o) => (
                <button key={o.key} type="button" className={`ah-opt${area === o.key ? " on" : ""}`} aria-pressed={area === o.key} onClick={() => setArea(o.key)}>
                  {o.name} <span>{o.count}</span>
                </button>
              ))}
            </div>
          )}

          {hub && (
            <ul className="ah-grid">
              {shown.map((a) => <AdvisorCard key={a.slug} a={a} U={U} />)}
              {!shown.length && <li className="ah-msg">{U.none}</li>}
            </ul>
          )}

          {more.length > 0 && (
            <section className="ah-sec">
              <h2 className="ah-h2">{hub.level === 0 ? U.byBrand : U.byArea}</h2>
              <ul className="ah-links">
                {more.map((x) => <li key={x.to}><Link to={x.to}>{x.name}</Link> <span>{x.n}</span></li>)}
              </ul>
            </section>
          )}

          {faqs.length > 0 && (
            <section className="ah-sec">
              <h2 className="ah-h2">{U.faq}</h2>
              {faqs.map((f) => (
                <details key={f.q} className="ah-faq" open><summary>{f.q}</summary><p>{f.a}</p></details>
              ))}
            </section>
          )}

          {hub && <p className="ah-sell"><Link to="/for-salesmen">{U.forSellers}</Link></p>}
        </div>
      </main>
      <MarketplaceFooter />
    </>
  );
}

function AdvisorCard({ a, U }) {
  const where = [a.home?.name, a.state?.name].filter(Boolean).join(", ");
  return (
    <li className={`ah-card${a.premium ? " prem" : ""}`}>
      <Link to={`/s/${encodeURIComponent(a.slug)}`} className="ah-card-a">
        <span className="ah-pic" aria-hidden="true">
          {a.avatar ? <img src={a.avatar} alt="" loading="lazy" width="56" height="56" /> : <span>{a.name.charAt(0).toUpperCase()}</span>}
        </span>
        <span className="ah-txt">
          <span className="ah-name">{a.name}</span>
          {(a.jobTitle || a.dealership) && <span className="ah-meta">{[a.jobTitle, a.dealership].filter(Boolean).join(" · ")}</span>}
          {where && <span className="ah-meta">{where}</span>}
          {a.premium && a.areas.length > 0 && <span className="ah-meta">{U.covers(a.areas.map((t) => t.name).join(", "))}</span>}
          <span className="ah-cars">{a.stock == null ? U.models : U.cars(a.stock)} <span>· {U.open}</span></span>
        </span>
      </Link>
    </li>
  );
}

const CSS = `
  .ah { background: #fff; min-height: 100vh; font-family: var(--xd-font-body, 'Outfit', system-ui); color: #111827; }
  .ah-wrap { max-width: 1100px; margin: 0 auto; padding: 14px 16px 48px; }
  .ah-crumb { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font-size: 12.5px; font-weight: 600; color: #6b7280; margin: 0 0 10px; }
  .ah-crumb a { color: #6b7280; text-decoration: none; } .ah-crumb b { color: #111827; }
  .ah-h1 { margin: 2px 0 0; font-size: clamp(24px, 4vw, 34px); font-weight: 800; letter-spacing: -.01em; line-height: 1.15; }
  .ah-lead { margin: 6px 0 16px; font-size: 14.5px; line-height: 1.55; color: #374151; max-width: 720px; }
  .ah-msg { color: #6b7280; padding: 18px 0; list-style: none; }
  .ah-filter { display: flex; gap: 8px; overflow-x: auto; padding: 2px 0 12px; margin-bottom: 4px; scrollbar-width: none; }
  .ah-filter::-webkit-scrollbar { display: none; }
  .ah-opt { flex: none; background: #fff; border: 1px solid #d1d5db; border-radius: 8px; padding: 8px 12px; font: inherit; font-size: 13.5px; font-weight: 700; color: #111827; cursor: pointer; }
  .ah-opt span { color: #6b7280; font-weight: 600; margin-left: 4px; font-variant-numeric: tabular-nums; }
  .ah-opt.on { border-color: #dc2626; color: #dc2626; } .ah-opt.on span { color: #dc2626; }
  .ah-grid { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
  @media (min-width: 640px) { .ah-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (min-width: 960px) { .ah-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  .ah-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; min-width: 0; }
  .ah-card.prem { border-color: #dc2626; }
  .ah-card-a { display: flex; gap: 12px; padding: 14px; text-decoration: none; color: inherit; }
  .ah-pic { flex: none; width: 56px; height: 56px; border-radius: 10px; border: 1px solid #e5e7eb; background: #fff; overflow: hidden; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800; color: #6b7280; }
  .ah-pic img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .ah-txt { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .ah-name { font-size: 15.5px; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ah-meta { font-size: 12.5px; color: #4b5563; line-height: 1.4; }
  .ah-cars { margin-top: 4px; font-size: 13px; font-weight: 800; color: #111827; font-variant-numeric: tabular-nums; }
  .ah-cars span { font-weight: 700; color: #dc2626; }
  .ah-sec { max-width: 820px; }
  .ah-h2 { margin: 28px 0 10px; font-size: 18px; font-weight: 800; }
  .ah-links { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .ah-links li { background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 12px; font-size: 13.5px; }
  .ah-links a { font-weight: 700; color: #111827; text-decoration: none; } .ah-links span { color: #6b7280; margin-left: 2px; }
  .ah-faq { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 12px 14px; margin-bottom: 8px; }
  .ah-faq summary { cursor: pointer; font-weight: 700; font-size: 14.5px; }
  .ah-faq p { margin: 8px 0 0; font-size: 14px; line-height: 1.55; color: #374151; }
  .ah-sell { margin: 24px 0 0; font-size: 13.5px; } .ah-sell a { color: #dc2626; font-weight: 700; text-decoration: none; }
`;
