import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import { ShieldCheck, Zap, MessageSquare } from "lucide-react";
import { supabase, publicClient } from "../supabaseClient";
import MarketplaceHeader from "../components/MarketplaceHeader";
import MarketplaceFooter from "../components/MarketplaceFooter";
import { OfferIcon, giftLabel } from "../components/offers/offerIcons";
import { LOGOS } from "../config/brandLogos";
import { rm, fmtDate, brandFromSlug, liveNewCarBrands, modelDisplayName, payWarning, newModelPath } from "../utils/newCars";
import { replyTimeLabel } from "../utils/agentTrust";
import { sellerWaUrl } from "../utils/sellerWhatsApp";
import { cdnImg } from "../utils/img";

// /offers/:brand -- OFFERS-1 (IDEA-64, owner 2026-12-13). The landing page for "same price,
// pick the SA with the best offer" ads. Pick a model, then compare what each sales advisor adds
// on top of the brand's price: an extra rebate (a number, so it can be sorted fairly) and gifts
// picked from a fixed list (offerIcons.jsx GIFTS), plus a line in their own words. Every offer is
// the SELLER'S claim, typed by them with an end date; the page says so and never calls one "best".
// No phone numbers (CDP-3): WhatsApp goes through /api/wa.
const OFFER_BRANDS = ["Proton", "Perodua"];
const SORTS = [
  { key: "rebate", label: "Biggest rebate" },
  { key: "gifts", label: "Most gifts" },
];

export default function OffersPage() {
  const { brand: bSlug } = useParams();
  const brand = OFFER_BRANDS.includes(brandFromSlug(bSlug)) ? brandFromSlug(bSlug) : "Proton";
  const [params, setParams] = useSearchParams();
  const [models, setModels] = useState(null);
  const [offers, setOffers] = useState(null);
  const [sort, setSort] = useState("rebate");

  useEffect(() => {
    let alive = true;
    setModels(null); setOffers(null);
    publicClient.from("public_car_listings").select("brand,model,selling_price,images")
      .eq("is_model_card", true).eq("brand", brand).in("status", ["available", "reserved"]).limit(300)
      .then(({ data }) => { if (alive) setModels(liveNewCarBrands(data).find((b) => b.brand === brand)?.models || []); });
    supabase.rpc("get_brand_offers", { p_brand: brand })
      .then(({ data, error }) => { if (alive) setOffers(error ? [] : data || []); });
    return () => { alive = false; };
  }, [brand]);

  const countBy = useMemo(() => {
    const m = new Map();
    for (const o of offers || []) m.set(o.model, (m.get(o.model) || 0) + 1);
    return m;
  }, [offers]);
  // Models with offers first (most offers first), then the rest by price.
  const tiles = useMemo(() => (models || []).slice().sort((a, b) => (countBy.get(b.model) || 0) - (countBy.get(a.model) || 0)), [models, countBy]);
  const model = params.get("model") && tiles.some((t) => t.model === params.get("model")) ? params.get("model") : tiles[0]?.model;
  const picked = tiles.find((t) => t.model === model);

  const list = useMemo(() => {
    const rows = (offers || []).filter((o) => o.model === model);
    const g = (o) => (o.gifts || []).length + (o.other ? 1 : 0);
    return rows.slice().sort((a, b) => (sort === "rebate"
      ? (Number(b.rebate) || 0) - (Number(a.rebate) || 0) || g(b) - g(a)
      : g(b) - g(a) || (Number(b.rebate) || 0) - (Number(a.rebate) || 0)));
  }, [offers, model, sort]);

  const pick = (m) => setParams({ model: m }, { replace: true });
  const name = model ? modelDisplayName(brand, model) : brand;

  return (
    <>
      <Helmet>
        <title>{`${brand} offers from sales advisors | Drevo`}</title>
        <meta name="description" content={`Same ${brand} price everywhere. Compare what each sales advisor adds: rebates, tint, dashcam, free service.`} />
      </Helmet>
      <MarketplaceHeader />
      <main className="ofr">
        <div className="ofr-wrap">
          <section className="ofr-hero">
            <p className="ofr-ey">New car offers</p>
            <h1 className="ofr-h1">Same price. <span>Different SA.</span></h1>
            <p className="ofr-lead">{brand} sets the price, so it is the same at every advisor. What they add on top is not. Pick your model and compare.</p>
            <div className="ofr-brands" role="group" aria-label="Brand">
              {OFFER_BRANDS.map((b) => (
                <Link key={b} to={`/offers/${b.toLowerCase()}`} aria-current={b === brand ? "page" : undefined} className="ofr-brand">
                  {LOGOS[b] ? <img src={LOGOS[b]} alt="" /> : null}<span>{b}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="ofr-step">
            <h2 className="ofr-h2"><i>1</i> Pick your model</h2>
            <div className="ofr-tiles">
              {models === null ? [0, 1, 2, 3].map((i) => <div key={i} className="ofr-tile ofr-sk" />) : tiles.map((t) => {
                const n = countBy.get(t.model) || 0;
                return (
                  <button key={t.model} type="button" className="ofr-tile" aria-pressed={t.model === model} onClick={() => pick(t.model)}>
                    <span className="ofr-tile-img">{t.photo && <img src={cdnImg(t.photo, 360, 70)} alt="" loading="lazy" />}</span>
                    <b>{modelDisplayName(brand, t.model)}</b>
                    <small>{t.from ? `from ${rm(t.from)}` : "Ask for price"}</small>
                    <em className={n ? "on" : ""}>{n ? `${n} offer${n === 1 ? "" : "s"}` : "No offers yet"}</em>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="ofr-step">
            <div className="ofr-bar">
              <h2 className="ofr-h2"><i>2</i> Compare offers <small>{name}</small></h2>
              {list.length > 1 && (
                <div className="ofr-sort" role="group" aria-label="Sort">
                  {SORTS.map((s) => <button key={s.key} type="button" aria-pressed={sort === s.key} onClick={() => setSort(s.key)}>{s.label}</button>)}
                </div>
              )}
            </div>
            {picked?.from && <p className="ofr-same">Every advisor sells it {picked.from ? `from ${rm(picked.from)}` : ""} on the road without insurance. The offers below come on top.</p>}
            {offers === null ? (
              <div className="ofr-grid">{[0, 1, 2].map((i) => <div key={i} className="ofr-card ofr-sk" style={{ height: 300 }} />)}</div>
            ) : list.length === 0 ? (
              <div className="ofr-card ofr-empty">
                <p>No advisor has posted an offer for the {name} yet.</p>
                <Link to={newModelPath(brand, model || "")}>See the advisors who sell it</Link>
              </div>
            ) : (
              <div className="ofr-grid">
                {list.map((o) => <OfferCard key={`${o.slug}-${o.model}`} o={o} brand={brand} />)}
              </div>
            )}
            <p className="ofr-fine">Each offer is typed by the advisor and ends on the date shown. Drevo does not check it: confirm it with them, in writing, before you pay anything.</p>
            <Link to="/find-me" className="ofr-ask"><MessageSquare size={16} /> Ask several advisors at once <small>· they reply to you</small></Link>
            <div className="ofr-safe"><ShieldCheck size={18} /><p>{payWarning(brand)}</p></div>
          </section>
        </div>
      </main>
      <MarketplaceFooter />
      <style>{CSS}</style>
    </>
  );
}

function OfferCard({ o, brand }) {
  const reply = replyTimeLabel({ median_minutes: o.reply_median_minutes, samples: o.reply_samples });
  const where = [o.city, o.state].filter(Boolean).join(", ");
  const rebate = Number(o.rebate) > 0 ? Number(o.rebate) : null;
  const items = [...(o.gifts || []).map((k) => ({ k, t: giftLabel(k) })), ...(o.other ? [{ k: "other", t: o.other }] : [])];
  const wa = o.has_whatsapp ? sellerWaUrl({
    slug: o.slug, car: o.card_id || undefined,
    text: `Hi ${(o.full_name || "").split(" ")[0]}, I saw your offer on Drevo for the ${brand} ${o.model}. Is it still on?`,
  }) : null;
  return (
    <article className="ofr-card ofr-o">
      <Link to={o.card_slug ? `/showroom/${o.card_slug}` : `/s/${o.slug}`} className="ofr-who">
        {o.avatar_url ? <img src={o.avatar_url} alt="" className="ofr-av" /> : <span className="ofr-av ofr-av-i">{(o.full_name || "A")[0].toUpperCase()}</span>}
        <span className="ofr-who-t">
          <b>{o.full_name}{o.is_verified && <ShieldCheck size={14} className="ofr-tick" aria-label="Verified" />}</b>
          <small>{where || "Location not set"}</small>
          {reply && <span className="ofr-fact"><Zap size={11} /> {reply}</span>}
        </span>
      </Link>
      <div className="ofr-reb">
        {rebate ? <><strong>{rm(rebate)}</strong><span>extra rebate</span></> : <span className="ofr-reb-none">No extra rebate</span>}
      </div>
      {items.length > 0 && (
        <ul className="ofr-gifts">
          {items.map((it) => (
            <li key={it.k + it.t}><span className="ofr-ic"><OfferIcon name={it.k} /></span><span>{it.t}</span></li>
          ))}
        </ul>
      )}
      <div className="ofr-foot">
        <small>Ends {fmtDate(o.until)}</small>
        {wa && <a className="ofr-wa" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp {(o.full_name || "").split(" ")[0]}</a>}
      </div>
    </article>
  );
}

const CSS = `
  .ofr { background: #F7F6F2; min-height: 100vh; font-family: var(--xd-font-body, 'Outfit', system-ui); color: #111827; }
  .ofr-wrap { max-width: 1180px; margin: 0 auto; padding: 18px 16px 48px; }
  .ofr-ey { margin: 0 0 6px; font-size: 12px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #de1c3e; }
  .ofr-h1 { margin: 0; font-size: 34px; line-height: 1.05; font-weight: 800; letter-spacing: -.02em; }
  .ofr-h1 span { color: #9ca3af; }
  .ofr-lead { margin: 10px 0 16px; font-size: 15px; line-height: 1.5; color: #4b5563; max-width: 560px; }
  .ofr-brands { display: flex; gap: 8px; }
  .ofr-brand { height: 44px; padding: 0 16px 0 10px; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.08); display: inline-flex; align-items: center; gap: 8px; text-decoration: none; color: #111827; font-weight: 700; font-size: 14px; }
  .ofr-brand img { width: 28px; height: 28px; object-fit: contain; }
  .ofr-brand[aria-current="page"] { background: #0f1115; color: #fff; box-shadow: none; }
  .ofr-brand[aria-current="page"] img { filter: brightness(0) invert(1); }
  .ofr-step { margin-top: 28px; }
  .ofr-h2 { margin: 0 0 12px; font-size: 17px; font-weight: 800; display: flex; align-items: center; gap: 9px; }
  .ofr-h2 i { font-style: normal; width: 24px; height: 24px; border-radius: 50%; background: #0f1115; color: #fff; font-size: 12px; display: inline-flex; align-items: center; justify-content: center; }
  .ofr-h2 small { font-size: 14px; font-weight: 600; color: #6b7280; }
  .ofr-tiles { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; margin: 0 -16px; padding: 2px 16px 8px; scrollbar-width: none; }
  .ofr-tiles::-webkit-scrollbar { display: none; }
  .ofr-tile { scroll-snap-align: start; flex: 0 0 148px; border: 0; background: #fff; border-radius: 16px; padding: 10px 10px 12px; box-shadow: 0 1px 3px rgba(15,23,42,.08); text-align: left; font: inherit; color: inherit; cursor: pointer; display: flex; flex-direction: column; gap: 2px; }
  .ofr-tile[aria-pressed="true"] { box-shadow: 0 0 0 2px #0f1115; }
  .ofr-tile-img { height: 76px; display: flex; align-items: center; justify-content: center; margin-bottom: 4px; }
  .ofr-tile-img img { max-width: 100%; max-height: 100%; object-fit: contain; }
  .ofr-tile b { font-size: 14px; font-weight: 800; }
  .ofr-tile small { font-size: 12px; color: #6b7280; }
  .ofr-tile em { margin-top: 6px; font-style: normal; font-size: 12px; font-weight: 700; color: #9ca3af; }
  .ofr-tile em.on { color: #de1c3e; }
  .ofr-sk { background: #ecebe6 !important; box-shadow: none !important; height: 150px; animation: ofrp 1.2s ease-in-out infinite alternate; }
  @keyframes ofrp { to { opacity: .55; } }
  .ofr-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; }
  .ofr-bar .ofr-h2 { margin-bottom: 0; }
  .ofr-sort { display: inline-flex; gap: 4px; padding: 4px; border-radius: 12px; background: #EDEBE5; }
  .ofr-sort button { height: 32px; padding: 0 12px; border: 0; border-radius: 9px; background: transparent; font: inherit; font-size: 13px; font-weight: 700; color: #4b5563; cursor: pointer; }
  .ofr-sort button[aria-pressed="true"] { background: #fff; color: #111827; box-shadow: 0 1px 3px rgba(15,23,42,.1); }
  .ofr-same { margin: 10px 0 12px; font-size: 13px; color: #6b7280; }
  .ofr-grid { display: grid; grid-template-columns: 1fr; gap: 12px; }
  .ofr-card { background: #fff; border-radius: 18px; box-shadow: 0 1px 3px rgba(15,23,42,.08); }
  .ofr-o { padding: 14px; display: flex; flex-direction: column; gap: 12px; }
  .ofr-who { display: flex; align-items: center; gap: 11px; text-decoration: none; color: inherit; min-width: 0; }
  .ofr-av { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
  .ofr-av-i { display: inline-flex; align-items: center; justify-content: center; background: #334155; color: #fff; font-weight: 800; }
  .ofr-who-t { min-width: 0; display: flex; flex-direction: column; }
  .ofr-who-t b { font-size: 15px; font-weight: 700; display: flex; align-items: center; gap: 5px; }
  .ofr-who-t small { font-size: 12.5px; color: #6b7280; }
  .ofr-tick { color: #de1c3e; }
  .ofr-fact { align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; margin-top: 4px; font-size: 11.5px; font-weight: 700; background: #F4F3EF; padding: 2px 7px; border-radius: 6px; }
  .ofr-reb { display: flex; align-items: baseline; gap: 8px; padding: 12px 14px; border-radius: 14px; background: #F7F6F2; }
  .ofr-reb strong { font-size: 26px; line-height: 1; font-weight: 800; color: #de1c3e; font-variant-numeric: tabular-nums; letter-spacing: -.01em; }
  .ofr-reb span { font-size: 13px; font-weight: 700; color: #4b5563; }
  .ofr-reb .ofr-reb-none { color: #9ca3af; font-weight: 600; }
  .ofr-gifts { list-style: none; margin: 0; padding: 0 2px; display: flex; flex-direction: column; gap: 9px; }
  .ofr-gifts li { display: flex; align-items: center; gap: 11px; font-size: 14px; font-weight: 600; line-height: 1.3; }
  .ofr-ic { width: 34px; height: 34px; flex-shrink: 0; border-radius: 10px; background: #F4F3EF; color: #1f2430; display: inline-flex; align-items: center; justify-content: center; }
  .ofr-foot { margin-top: auto; padding-top: 12px; border-top: 1px solid rgba(17,24,39,.06); display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .ofr-foot small { font-size: 12px; color: #6b7280; font-weight: 600; }
  .ofr-wa { height: 42px; padding: 0 16px; border-radius: 12px; background: #0f1115; color: #fff; text-decoration: none; display: inline-flex; align-items: center; font-size: 13.5px; font-weight: 700; }
  .ofr-empty { padding: 20px; font-size: 14px; color: #4b5563; }
  .ofr-empty p { margin: 0 0 8px; }
  .ofr-empty a { color: #111827; font-weight: 700; }
  .ofr-fine { margin: 14px 0 0; font-size: 12px; line-height: 1.5; color: #6b7280; }
  .ofr-ask { margin-top: 14px; display: flex; align-items: center; gap: 9px; padding: 14px 16px; border-radius: 14px; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.08); text-decoration: none; color: #111827; font-weight: 700; font-size: 14px; }
  .ofr-ask small { font-weight: 600; color: #6b7280; }
  .ofr-safe { margin-top: 12px; display: flex; gap: 10px; padding: 14px 16px; border-radius: 14px; background: #EFEDE7; }
  .ofr-safe p { margin: 0; font-size: 13px; line-height: 1.5; color: #374151; }
  @media (min-width: 900px) {
    .ofr-wrap { padding: 28px 32px 64px; }
    .ofr-h1 { font-size: 52px; }
    .ofr-tiles { margin: 0; padding: 2px 2px 8px; flex-wrap: wrap; overflow: visible; }
    .ofr-tile { flex-basis: 168px; }
    .ofr-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .ofr-fine, .ofr-ask, .ofr-safe { max-width: 50%; }
  }
`;
