import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, Navigate, useParams } from "react-router-dom";
import { useMarketplaceTracking } from "../../hooks/useMarketplaceTracking";
import { trackEvent } from "../../utils/analytics";
import { Helmet } from "react-helmet";
import {
  ChevronRight, ChevronDown, ChevronLeft, ArrowRight, Tag, BadgePercent, Zap, MapPin, Trophy,
  CalendarDays, SlidersHorizontal, Clock, Info, Check, ShieldCheck, X, ArrowUpDown,
} from "lucide-react";
import MarketplaceHeader from "../../components/MarketplaceHeader";
import MarketplaceFooter from "../../components/MarketplaceFooter";
import { OfferIcon, GIFTS, giftLabel, giftShort } from "../../components/offers/offerIcons";
import { LOGOS } from "../../config/brandLogos";
import { FittedCar, BRAND_CARD_CSS } from "../../components/marketplace/BrandFeature";
import { FEATURE_PHOTOS, FEATURE_THEMES, DEFAULT_THEME } from "../../utils/brandFeature";
import { SUPABASE_URL } from "../../supabaseClient";
import { MY_STATES } from "../../utils/locations";
import { rm, fmtDate, brandFromSlug, slugPart, modelDisplayName, payWarning, newModelPath, readBuyerState, saveBuyerState } from "../../utils/newCars";
import { replyTimeLabel } from "../../utils/agentTrust";
import { sellerWaUrl } from "../../utils/sellerWhatsApp";
import { cdnImg, isSeeThroughPhoto } from "../../utils/img";
import { useModalHistory } from "../../hooks/useModalHistory";
import { malaysiaDate } from "../../utils/myDay";
import { urgencyWords } from "../../utils/offerUrgency";
import { netAfter } from "../../utils/offerPrice";
import OfferUrgency from "../../components/offers/OfferUrgency";
import OfferNote from "../../components/offers/OfferNote";
import { hasEnded } from "../../utils/offerNote";
import { useDeals, dealBrands, dealModels, dealBrandCards, dealTopModels, rebateVersion } from "./useDeals";
import { allDealModels, filterModels, PRICE_BANDS, BAND_LABEL } from "./dealFilters";
import useAdvisorModels from '../../hooks/useAdvisorModels';
// FESTIVE: the CNY / Hari Raya look, on only while ticked in the console (config/seasons.js).
import { useSeason } from '../../hooks/useSeason';
import FestiveDeals from '../../components/season/FestiveDeals';
import { Hanging } from '../../components/season/motifs';
import SectionBoundary from '../../components/SectionBoundary';
import Select from '../../components/popups/Select';
import ContactGate from '../../components/ContactGate';
import CompareToggle from '../../components/CompareToggle';
import useModelCards from '../../hooks/useModelCards';

// /deals, /deals/:brand, /deals/:brand/:model -- OFFERS-1 (IDEA-64, owner 2026-12-13), laid out
// 1:1 on the owner's three reference screens with three changes he agreed: our wordmark (the
// shared MarketplaceHeader), our own cut-out car photos on drawn backgrounds (never AI or brand
// press photos), and no claim we cannot back ("best deal", "real offers", "Top Deal", distances
// in km: we hold a town, not a location). An offer = ONE Premium seller x ONE model: the
// dealership's rebate as the advisor fills it in (a number, so sorting by it is fair), gifts from the fixed list (offerIcons.jsx), one
// line in their words, an end date. "8 offers" on a model = 8 sellers with a live offer on it.
// No phone numbers (CDP-3): WhatsApp goes through /api/wa.
// Short reply-time words for the offer card, from the one measured label (agentTrust.js).
const SHORT_REPLY = {
  "Usually replies within 5 minutes": "Replies in ~5 min", "Usually replies within 15 minutes": "Replies in ~15 min",
  "Usually replies within an hour": "Replies in ~1 hour", "Usually replies within a few hours": "Replies in a few hours",
  "Usually replies within a day": "Replies in ~1 day",
};
const shortDate = (d) => (d ? new Date(d).toLocaleDateString("en-MY", { day: "numeric", month: "short", timeZone: "Asia/Kuala_Lumpur" }) : "-");
// OFFER-NOTE: the just-ended year-end offers stay on show (utils/offerNote.js). `latestUntil` picks the list's wording:
// if even the latest offer has ended, the line says so.
const latestUntil = (list) => (list || []).reduce((m, d) => (String(d.until || "") > m ? String(d.until) : m), "");
const ended = (until) => hasEnded(until, malaysiaDate());
const giftCount = (d) => (d.gifts || []).length + (d.other ? 1 : 0);
// "As low as RM x with the full rebate" = the model's cheapest Peninsular official price minus the dealership's
// rebate the advisor lists. Only for an advisor on the Peninsular price list: Sabah, Sarawak, Labuan and Langkawi have
// their own prices and we only hold Peninsular here, so they show no figure rather than a wrong one.
const otherZone = (d) => /sabah|sarawak|labuan/i.test(d.state || "") || /langkawi/i.test(d.city || "");
// REBATE-PER-VARIANT: a same-for-all rebate above 30% of the cheapest price gives no "as low as" figure (netAfter in
// utils/offerPrice.js), so one big rebate meant for a single variant never shows as the cheapest variant's price.
const afterRebate = (from, d) => (otherZone(d) ? null : netAfter(from, d.rebate));
// VARIANT-REBATES (owner 2026-12-16): an offer whose rebate differs by variant comes with `variants` from get_deals
// (migration 20261216a): [{ id, variant, price (official Peninsular), rebate (null = none) }], cheapest first, and its
// `rebate` is the highest amount, read as "up to". A same-for-all offer has no `variants` and reads exactly as before.
const isVr = (d) => Array.isArray(d.variants);
const vrRows = (d) => (isVr(d) ? d.variants.filter((v) => v && v.variant) : []);
// The variant the buyer pays least for after its own rebate (only variants that have one). Ties go to the cheaper car.
const lowestNet = (d) => {
  if (otherZone(d)) return null;
  let best = null;
  for (const v of vrRows(d)) {
    const p = Number(v.price) || 0;
    const r = Number(v.rebate) || 0;
    if (!(p > 0 && r > 0 && r < p)) continue;
    if (!best || p - r < best.net || (p - r === best.net && p < best.from)) best = { from: p, net: p - r, variant: v.variant };
  }
  return best;
};
// The "after rebate" figure for any offer: { from, net, variant? } or null.
const afterInfo = (from, d) => {
  if (isVr(d)) return lowestNet(d);
  const a = afterRebate(from, d);
  return a ? { from, net: a } : null;
};
// Console cut-outs are redrawn onto ONE 1200x900 frame (FRAME-1, "-fit" files): the car stands on the
// floor line at 82% down, spans 7-93% across, and its roof is never above 20% down (measured on every
// Proton cut-out, 2026-12-13). `.dl-cut` shows only the 5-95% x 18-86% window of that frame: the whole
// car, without the empty band above it, never stretched. Any other photo keeps object-fit: contain.
const isFramed = (url) => /-fit\d*\.(webp|png)$/i.test(String(url || "").split(/[?#]/)[0]);
const dealsPath = (brand, model) => `/deals${brand ? `/${slugPart(brand)}` : ""}${model ? `/${slugPart(model)}` : ""}`;

export default function DealsPage() {
  const { brand: bSlug, model: mSlug } = useParams();
  const s = useDeals();
  const brands = useMemo(() => dealBrands(s?.deals), [s]);
  const brand = bSlug ? brandFromSlug(bSlug) : null;
  const models = useMemo(() => (brand ? dealModels(s, brand) : []), [s, brand]);
  const model = mSlug ? models.find((m) => slugPart(m.model) === mSlug)?.model || null : null;
  const view = mSlug ? "model" : bSlug ? "brand" : "home";

  useEffect(() => { window.scrollTo(0, 0); }, [view, bSlug, mSlug]);
  // MKT-OVERVIEW: one page view per /deals, /deals/<brand>, /deals/<brand>/<model> (Console > Marketplace > Overview).
  useMarketplaceTracking();
  const season = useSeason();

  if (bSlug && !brand) return <Navigate to="/deals" replace />;

  const title = view === "model" && model ? `${modelDisplayName(brand, model)} offers from sales advisors`
    : view === "brand" && brand ? `${brand} offers from sales advisors` : "Drevo Deals: compare new car offers";

  return (
    <>
      <Helmet>
        <title>{`${title} | Drevo`}</title>
        <meta name="description" content="Same car, same price. Compare what each sales advisor offers: dealer rebate, tint, dashcam, free service." />
      </Helmet>
      <MarketplaceHeader />
      <main className={`dl keep-alpha${season ? ` fs-deals fs--${season}` : ""}`}>
        {!s ? <Skeleton /> : s.error ? <LoadError /> : view === "home" ? (
          season ? <SectionBoundary name="festive-deals"><FestiveDeals season={season} s={s} /></SectionBoundary> : <HomeView s={s} brands={brands} />
        ) : view === "brand" ? (
          models.length ? <BrandView s={s} brand={brand} models={models} /> : <NoBrandOffers brand={brand} />
        ) : model ? (
          <ModelView s={s} brand={brand} model={model} />
        ) : (
          <NoOffers brand={brand} modelSlug={mSlug} />
        )}
      </main>
      <MarketplaceFooter />
      <style>{BRAND_CARD_CSS + CSS}</style>
    </>
  );
}

/* ---------------------------------------------------------------- Home (screen 1) */
// One card per brand with offers, then the models, then one banner. Every figure shown (rebate, gifts, counts,
// end date, "from" price) is read from the live offers and the official price list (useDeals).
const plural = (n, w) => `${w}${n === 1 ? "" : "s"}`;

function HomeView({ s, brands }) {
  const cards = useMemo(() => dealBrandCards(s), [s]);
  const all = useMemo(() => allDealModels(s), [s]);
  const [pick, setPick] = useState({ brand: null, band: "all", sort: "rebate" });
  const models = filterModels(all, pick);
  const top = useMemo(() => dealTopModels(s)[0], [s]);
  const offers = s.deals || [];
  const advisors = new Set(offers.map((d) => d.slug)).size;
  const endDates = new Set(offers.map((d) => d.until));
  const ends = endDates.size === 1 ? [...endDates][0] : null;

  if (!brands.length) return <EmptyAll />;
  return (
    <>
      <section className="bf2 dl-bf">
        <div className="bf2-in">
          <div className="dl-hero">
            <div>
              <span className="dl-eyebrow">Drevo Deals</span>
              <h1 className="bf2-h">Same car. Same price. <em>Different deals.</em></h1>
              <p className="bf2-sub">Pick a brand, then compare the dealer rebate and gifts each sales advisor offers.</p>
            </div>
            {/* Counted from the live offers, never typed. */}
            <dl className="dl-facts">
              <div><dt>Live {plural(offers.length, "offer")}</dt><dd>{offers.length}</dd></div>
              <div><dt>Sales {plural(advisors, "advisor")}</dt><dd>{advisors}</dd></div>
              {ends && <div><dt>Offers {ended(ends) ? "ended" : "end"}</dt><dd>{shortDate(ends)}</dd></div>}
            </dl>
          </div>
          <OfferNote until={latestUntil(offers)} many style={{ margin: "10px 0 16px" }} />
          <div className="dl-brands">
            {cards.map((c) => <DealBrandCard key={c.brand} c={c} />)}
          </div>
        </div>
      </section>

      <section className="dl-home dl-sec">
        <div className="dl-sec-h">
          <h2>Offers by model</h2>
          <button type="button" className="dl-chip" onClick={() => setPick((v) => ({ ...v, sort: v.sort === "rebate" ? "price" : "rebate" }))}>
            {pick.sort === "rebate" ? "Biggest rebate" : "Lowest price"} <ArrowUpDown size={13} aria-hidden="true" />
          </button>
        </div>
        <div className="dl-chips" role="group" aria-label="Brand">
          {[null, ...brands].map((b) => (
            <button key={b || "all"} type="button" className="dl-chip" aria-pressed={pick.brand === b} onClick={() => setPick((v) => ({ ...v, brand: b }))}>{b || "All brands"}</button>
          ))}
        </div>
        <div className="dl-chips" role="group" aria-label="Price">
          {PRICE_BANDS.map((p) => (
            <button key={p.key} type="button" className="dl-chip" aria-pressed={pick.band === p.key} onClick={() => setPick((v) => ({ ...v, band: p.key }))}>{BAND_LABEL.en[p.key]}</button>
          ))}
        </div>
        {!models.length && <p className="dl-none">No offers in this price range yet.</p>}
        <div className="dl-models">
          {models.map((m) => (
            <Link key={`${m.brand}|${m.model}`} to={dealsPath(m.brand, m.model)} className="dl-om">
              <span className="dl-om-img">{m.photo && <img className={isFramed(m.photo) ? "dl-cut" : undefined} src={cdnImg(m.photo, 480, 75)} alt="" loading="lazy" />}</span>
              <b>{modelDisplayName(m.brand, m.model)}</b>
              <span className="dl-om-reb">
                {m.rebate ? <><small>Rebate up to</small><strong>{rm(m.rebate)}</strong>{m.version && <em className="dl-ver">on {m.version.label}</em>}</> : <><small>No cash rebate</small><strong className="gift">Free gifts</strong></>}
              </span>
              {m.gifts.length > 0 && (
                <span className="dl-om-g">
                  {m.gifts.map((g) => <span key={g} title={giftLabel(g)}><OfferIcon name={g} size={18} /><span className="sr">{giftLabel(g)}</span></span>)}
                </span>
              )}
              <span className="dl-om-f">
                <small>{m.count} {plural(m.count, "offer")}{m.from ? ` · from ${rm(m.from)}` : ""}</small>
                <ChevronRight size={16} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {top && (
        <section className="dl-home dl-sec">
          <Link to={dealsPath(top.brand, top.model)} className="dl-promo">
            <span className="dl-promo-t">
              {top.count > 1 || !top.rebate
                ? <b>Compare offers on the <em>{modelDisplayName(top.brand, top.model)}</em></b>
                : <b>Up to <em>{rm(top.rebate)}</em> rebate on the {modelDisplayName(top.brand, top.model)}</b>}
              {top.count === 1 && top.version && <span className="dl-promo-ver">For the {top.version.label}.{top.version.others ? ` Other versions up to ${rm(top.version.others)}.` : ""}</span>}
              <span>{top.count > 1 ? `${top.count} sales advisors have an offer on it. Pick yours, then WhatsApp them.` : "See what comes with it, then WhatsApp the sales advisor."}</span>
              <span className="dl-promo-btn">See {top.model} {plural(top.count, "deal")} <ArrowRight size={16} /></span>
            </span>
            {top.photo && <img className={`dl-promo-car${isFramed(top.photo) ? " dl-cut" : ""}`} src={cdnImg(top.photo, 900, 80)} alt="" />}
          </Link>
          <OfferNote until={latestUntil(offers)} many />
        </section>
      )}

      <section className="dl-home dl-sec">
        <div className="dl-sec-h"><h2>How it works</h2></div>
        <ol className="dl-steps">
          <li><i aria-hidden="true">1</i><b>Pick a model</b><span>Open a brand, then a model, to see each sales advisor's offer on it.</span></li>
          <li><i aria-hidden="true">2</i><b>Compare</b><span>Look at the rebate, the gifts and the date the offer ends.</span></li>
          <li><i aria-hidden="true">3</i><b>WhatsApp the advisor</b><span>Confirm the offer in writing before you pay anything.</span></li>
        </ol>
      </section>
    </>
  );
}

// Each brand's colour, as r,g,b, for the soft light behind its car on the white card.
const ACCENT = { Proton: "29,78,216", Perodua: "13,128,116", Honda: "204,31,40", Hyundai: "30,64,130", Toyota: "190,30,45", BYD: "30,64,175", Jaecoo: "51,65,85" };

// A brand on the Deals home: its biggest rebate and the model it is on, that car, and the gifts on offer.
function DealBrandCard({ c }) {
  const name = (model) => modelDisplayName(c.brand, model).replace(`${c.brand} `, "");
  return (
    <Link to={dealsPath(c.brand)} className="dl-bc" style={{ "--bc-a": ACCENT[c.brand] || "71,85,105" }}>
      <span className="dl-bc-head">
        {c.theme.wordmark && LOGOS[c.brand]
          ? <img className="dl-bc-word" src={LOGOS[c.brand]} alt={c.brand} />
          : <span className="bf2-emb">{LOGOS[c.brand] && <img src={LOGOS[c.brand]} alt="" />}</span>}
        <span>
          {!(c.theme.wordmark && LOGOS[c.brand]) && <b className="dl-bc-name">{c.brand}</b>}
          <small>{c.offers} {plural(c.offers, "offer")} · {c.models} {plural(c.models, "model")}</small>
        </span>
      </span>
      <span className="dl-bc-reb">
        {c.best ? (
          <><small>Rebate up to</small><strong>{rm(c.best.rebate)}</strong><span>on the {name(c.best.model)}{c.best.version ? ` ${c.best.version.label}` : ""}</span>
          {c.best.version?.others && <small>Other versions up to {rm(c.best.version.others)}</small>}</>
        ) : (
          <><small>No cash rebate</small><strong>Free gifts</strong></>
        )}
      </span>
      <span className="dl-bc-car">
        {c.photo && <FittedCar key={c.photo} className="dl-bc-img" src={c.photo} alt={`${c.brand} ${c.photoModel || ""}`.trim()} style={c.flip ? { transform: "scaleX(-1)" } : undefined} />}
      </span>
      {c.gifts.length > 0 && (
        <span className="dl-bc-gifts">
          {/* The list is every gift across the brand's offers, so it must not read as what one buyer gets. */}
          <small>Gifts from these, depending on the deal</small>
          {c.gifts.map((g) => <span key={g}><OfferIcon name={g} size={17} />{giftShort(g)}</span>)}
        </span>
      )}
      <span className="dl-bc-foot">
        <small>{[c.from ? `Cars from ${rm(c.from)}` : null, c.ends ? `Offers ${ended(c.ends) ? "ended" : "end"} ${shortDate(c.ends)}` : null].filter(Boolean).join(" · ")}</small>
        <span className="dl-bc-cta">See {c.brand} deals <ArrowRight size={17} aria-hidden="true" /></span>
      </span>
    </Link>
  );
}

/* ---------------------------------------------------------------- Brand (screen 2) */
const MODEL_SORTS = [
  { key: "offers", label: "Most offers" },
  { key: "price", label: "Lowest price" },
  { key: "name", label: "A to Z" },
];

function BrandView({ s, brand, models }) {
  const [sort, setSort] = useState("offers");
  const [state, setState] = useState(() => readBuyerState(MY_STATES));
  const cards = useModelCards(brand); // NEWCAR-CMP: the compare button on each model
  const deals = (s.deals || []).filter((d) => d.brand === brand);
  const topRebate = deals.reduce((n, d) => Math.max(n, Number(d.rebate) || 0), 0);
  const hero = models.slice().sort((a, b) => b.count - a.count)[0];
  const topModel = models.find((m) => m.rebate === topRebate && m.version);
  const list = models.slice().sort((a, b) => (sort === "price" ? (a.from ?? Infinity) - (b.from ?? Infinity)
    : sort === "name" ? a.model.localeCompare(b.model) : b.count - a.count));
  const pickState = (v) => { setState(v); saveBuyerState(v); };

  return (
    <>
      <Banner brand={brand} title={brand} sub="Explore the models and compare offers." photo={brandPhoto(brand) || hero?.photo} flip={!!FEATURE_PHOTOS[brand]?.flip} back="/deals"
        cars={models.slice().sort((a, b) => b.count - a.count).filter((m) => isFramed(m.photo)).map((m) => ({
          photo: m.photo, to: dealsPath(brand, m.model), from: m.from, label: `${modelDisplayName(brand, m.model).replace(`${brand} `, "")} · ${m.count} offer${m.count === 1 ? "" : "s"}`,
        }))} />
      <div className="dl-cover"><div className="dl-wrap">
        <div className="dl-stats">
          <div><BadgePercent size={26} strokeWidth={1.5} /><span><b>{deals.length}</b><small>Active offers</small></span></div>
          <div><Zap size={24} strokeWidth={1.5} /><span><b>{topRebate ? rm(topRebate) : "Gifts"}</b>{topModel
            ? <small className="dl-stat-ver">Top rebate, one {topModel.model} version</small>
            : <small>{topRebate ? "Top rebate" : "No cash rebate"}</small>}</span></div>
          <label className="dl-stat-pick">
            <MapPin size={24} strokeWidth={1.5} />
            <span><b>{state || "Any state"} <ChevronDown size={14} /></b><small>Your location</small></span>
            <Select aria-label="Your state" value={state} onChange={(e) => pickState(e.target.value)}>
              <option value="">Any state</option>
              {MY_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
            </Select>
          </label>
        </div>

        <OfferNote until={latestUntil(deals)} many style={{ margin: "14px 0 0" }} />

        <div className="dl-sec-h dl-sec-h2">
          <h2>{brand} models</h2>
          <label className="dl-sortsel">
            {MODEL_SORTS.find((x) => x.key === sort).label} <ChevronDown size={16} />
            <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
              {MODEL_SORTS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
            </Select>
          </label>
        </div>
        <div className="dl-grid">
          {list.map((m, i) => (
            <div key={m.model} className="dl-mc-wrap">
            <Link to={dealsPath(brand, m.model)} className={`dl-mc${i === 0 && sort === "offers" ? " on" : ""}`}>
              <span className="dl-mc-badge">{m.count} offer{m.count === 1 ? "" : "s"}</span>
              <span className="dl-mc-img">{m.photo && <img className={isFramed(m.photo) ? "dl-cut" : undefined} src={cdnImg(m.photo, 480, 75)} alt="" loading="lazy" />}</span>
              <b>{modelDisplayName(brand, m.model).replace(`${brand} `, "")}</b>
              <span className="dl-mc-reb">{m.rebate ? <>Rebate up to <strong>{rm(m.rebate)}</strong>{m.version && <em className="dl-ver">on {m.version.label}</em>}</> : "Free gifts"}</span>
              <span className="dl-mc-f">
                <small>{m.from ? <>from <b>{rm(m.from)}</b></> : "Ask for price"}</small>
                <i><ChevronRight size={18} /></i>
              </span>
            </Link>
            <CompareToggle ids={cards?.get(m.model)} name={modelDisplayName(brand, m.model)} />
            </div>
          ))}
          <div className={`dl-ask${list.length % 4 === 0 ? " row" : ""}`} style={{ "--ask2": 2 - (list.length % 2), "--ask3": 3 - (list.length % 3), "--ask4": 4 - (list.length % 4) }}>
            <Tag size={34} strokeWidth={1.4} />
            <b>Can't find what you want?</b>
            <span>Tell us the car you want and sales advisors reply to you.</span>
            <Link to={`/find-me?condition=new&brand=${encodeURIComponent(brand)}`} className="dl-ask-btn"><SparkGlyph /> Ask advisors <ArrowRight size={16} /></Link>
          </div>
        </div>
        <div className="dl-trust">
          <ShieldCheck size={30} strokeWidth={1.5} />
          <p>Compare offers from {brand} sales advisors. <b>Each offer is written by the advisor.</b> No obligation to buy.</p>
        </div>
      </div></div>
    </>
  );
}

/* ---------------------------------------------------------------- Model (screen 3) */
const SORTS = [
  { key: "rebate", label: "Highest rebate", Icon: Trophy },
  { key: "near", label: "Nearest", Icon: MapPin },
  { key: "ending", label: "Ending soon", Icon: CalendarDays },
];

function ModelView({ s, brand, model }) {
  const [sort, setSort] = useState("rebate");
  const [need, setNeed] = useState([]); // gifts the buyer insists on
  const [filterOpen, setFilterOpen] = useState(false);
  // The buyer picks who to compare (owner, 2026-12-15): cards first, a "Compare" tick on each card,
  // and the table opens only on their tap, with only the offers they picked (2..MAX_COMPARE).
  const [picked, setPicked] = useState([]);
  const [cmpOpen, setCmpOpen] = useState(false);
  const togglePick = (slug) => setPicked((p) => (p.includes(slug) ? p.filter((x) => x !== slug)
    : p.length >= MAX_COMPARE ? p : [...p, slug]));
  const from = s.from.get(`${brand}|${model}`) || null;
  const buyerState = readBuyerState(MY_STATES);
  const all = (s.deals || []).filter((d) => d.brand === brand && d.model === model);
  // The catalogue's first photo can be a plain photo (S70 RS has no cut-out there); the banner only shows a
  // cut-out, so fall back to the brand card's picked cut-out when it is this same model.
  const catPhoto = s.photos.get(`${brand}|${model}`);
  const usePick = !isSeeThroughPhoto(catPhoto) && FEATURE_PHOTOS[brand]?.model === model;
  const photo = usePick ? brandPhoto(brand) : catPhoto;
  const list = useMemo(() => {
    const rows = all.filter((d) => need.every((g) => (d.gifts || []).includes(g)));
    const reb = (d) => Number(d.rebate) || 0;
    const near = (d) => (buyerState && d.state === buyerState ? 0 : 1);
    return rows.slice().sort((a, b) => (sort === "near" ? near(a) - near(b) || reb(b) - reb(a)
      : sort === "ending" ? String(a.until).localeCompare(String(b.until)) || reb(b) - reb(a)
      : reb(b) - reb(a) || giftCount(b) - giftCount(a)));
  }, [all, need, sort, buyerState]);
  const topRebate = sort === "rebate" && list.length > 1 && (Number(list[0]?.rebate) || 0) > (Number(list[1]?.rebate) || 0);

  return (
    <>
      <Banner brand={brand} title={modelDisplayName(brand, model)} sub={`${all.length} active offer${all.length === 1 ? "" : "s"}`} photo={photo} flip={usePick && !!FEATURE_PHOTOS[brand]?.flip} back={dealsPath(brand)} big />
      <div className="dl-cover"><div className="dl-wrap">
        <div className={`dl-mbody${all.length === 1 ? " one" : ""}`}><div className="dl-mbody-main">
        {all.length > 1 && <div className="dl-chips" role="group" aria-label="Sort">
          {SORTS.map(({ key, label, Icon }) => (
            <button key={key} type="button" aria-pressed={sort === key} onClick={() => setSort(key)}>
              <Icon size={18} strokeWidth={1.7} /> {label} <ChevronDown size={15} />
            </button>
          ))}
          <button type="button" className={`dl-chip-f${need.length ? " on" : ""}`} aria-label="Filter by gift" onClick={() => setFilterOpen(true)}>
            <SlidersHorizontal size={19} strokeWidth={1.7} />{need.length > 0 && <i>{need.length}</i>}
          </button>
        </div>}
        {sort === "near" && !buyerState && <p className="dl-note">Pick your state on the {brand} page to sort by nearest.</p>}
        {list.length === 0 ? (
          <div className="dl-card dl-none">
            <p>No offer has all of: {need.map((g) => giftLabel(g)).join(", ")}.</p>
            <button type="button" onClick={() => setNeed([])}>Clear the filter</button>
          </div>
        ) : (
          <>
            {all.length > 1 && <p className="dl-note">Tap Compare on 2 to {MAX_COMPARE} offers to see them side by side.</p>}
            <div className="dl-offers">
              {list.map((d, i) => (
                <OfferCard key={d.slug} d={d} brand={brand} model={model} from={from} first={i === 0} top={i === 0 && topRebate}
                  openRows={all.length === 1} canPick={all.length > 1} picked={picked.includes(d.slug)} pickFull={picked.length >= MAX_COMPARE} onPick={() => togglePick(d.slug)} />
              ))}
            </div>
          </>
        )}
        </div><aside className="dl-mbody-side">
        <div className="dl-remind">
          <Info size={26} strokeWidth={1.6} className="dl-remind-i" />
          <div>
            <b>Important reminders</b>
            <p><Check size={15} strokeWidth={2.2} /> Offers are written by the advisors themselves. Confirm the offer in writing before you pay anything.</p>
            <p><Check size={15} strokeWidth={2.2} /> {payWarning(brand)}</p>
          </div>
        </div>
        <Link to={newModelPath(brand, model)} className="dl-seeall">See every advisor who sells the {model} <ChevronRight size={16} /></Link>
        </aside></div>
        {picked.length > 0 && <div className="dl-cbar-space" aria-hidden="true" />}
      </div></div>
      {picked.length > 0 && !cmpOpen && createPortal(
        <div className="dl-cbar" role="region" aria-label="Compare">
          <span className="dl-cbar-t">{picked.length < 2 ? "Pick 1 more to compare" : `${picked.length} offers picked`}</span>
          <button type="button" className="dl-cbar-x" onClick={() => setPicked([])}>Clear</button>
          <button type="button" className="dl-cbar-go" disabled={picked.length < 2} onClick={() => setCmpOpen(true)}>Compare <ArrowRight size={16} /></button>
        </div>, document.body)}
      {cmpOpen && (
        <CompareSheet list={all.filter((d) => picked.includes(d.slug)).sort((a, b) => (Number(b.rebate) || 0) - (Number(a.rebate) || 0))}
          brand={brand} model={model} from={from}
          onRemove={(slug) => { const next = picked.filter((x) => x !== slug); setPicked(next); if (next.length < 2) setCmpOpen(false); }}
          onClose={() => setCmpOpen(false)} />
      )}
      {filterOpen && <FilterSheet need={need} setNeed={setNeed} onClose={() => setFilterOpen(false)} />}
    </>
  );
}

function daysLeft(until) {
  const end = new Date(`${until}T00:00:00+08:00`).getTime();
  const now = new Date(`${malaysiaDate()}T00:00:00+08:00`).getTime();
  return Math.round((end - now) / 86400000);
}
function leftLabel(until) {
  const n = daysLeft(until);
  if (!Number.isFinite(n) || n < 0) return "";
  if (n === 0) return "Ends today";
  return n === 1 ? "1 day left" : `${n} days left`;
}

// MKT-OVERVIEW: what a buyer did with one offer, for Console > Marketplace > Overview.
// "open" = opened the offer's details (card_click), "wa" = tapped WhatsApp (whatsapp_click).
// The seller and their model card go with it, so the seller's row counts it too.
function trackOffer(kind, d, brand, model) {
  trackEvent(null, kind === "wa" ? "whatsapp_click" : "card_click", {
    salesman_slug: d.slug || null,
    car_id: d.card_id || null,
    metadata: { source: "deals", brand, model },
  });
}

// What the buyer reads about one advisor's offer. Shared by the card and the details pop-up.
function useOfferFacts(d, brand, model) {
  const reply = replyTimeLabel({ median_minutes: d.reply_median_minutes, samples: d.reply_samples });
  const rebate = Number(d.rebate) > 0 ? Number(d.rebate) : null;
  const first1 = (d.full_name || "").split(" ")[0];
  const wa = d.has_whatsapp ? sellerWaUrl({
    slug: d.slug, car: d.card_id || undefined,
    text: `Hi ${first1}, I saw your offer on Drevo for the ${brand} ${model}${rebate ? ` (up to ${rm(rebate)} rebate)` : ""}. Is it still on?`,
  }) : null;
  return { reply, rebate, first1, wa, where: [d.city, d.state].filter(Boolean).join(", ") };
}

function WhoBlock({ d, where, reply }) {
  return (
    <>
      {d.avatar_url ? <img src={d.avatar_url} alt="" className="dl-av" /> : <span className="dl-av dl-av-i">{(d.full_name || "A")[0].toUpperCase()}</span>}
      <span className="dl-who-t">
        <b>{d.full_name}{d.is_verified && <span className="dl-tick" aria-label="Verified"><Check size={10} strokeWidth={3.4} /></span>}</b>
        <small className="dl-where"><MapPin size={14} strokeWidth={1.7} /> <span>{where || "Location not set"}</span></small>
        {reply && <small className="dl-rep"><Zap size={14} strokeWidth={1.8} /> {SHORT_REPLY[reply] || reply}</small>}
      </span>
    </>
  );
}

const CARD_GIFTS = 3; // icons shown on the card; the rest are "+N more" and live in the details

function OfferCard({ d, brand, model, from, first, top, openRows, canPick, picked, pickFull, onPick }) {
  const [open, setOpen] = useState(false);
  const { reply, rebate, first1, wa, where } = useOfferFacts(d, brand, model);
  const [vrOpen, setVrOpen] = useState(() => !!openRows && typeof window !== "undefined" && window.matchMedia("(min-width: 900px)").matches);
  const after = afterInfo(from, d);
  const version = rebateVersion([d], rebate);
  const gifts = d.gifts || [];
  const more = gifts.length - CARD_GIFTS;
  const left = leftLabel(d.until);
  const units = urgencyWords(d, malaysiaDate(), "en")?.label || ""; // OFFER-UNITS / OFFER-TAGS
  const openIt = (e) => {
    if (e.target.closest && e.target.closest("a, .dl-pick, .dl-vr")) return; // WhatsApp, Compare and the variant list keep their own tap
    setOpen(true);
    trackOffer("open", d, brand, model);
  };
  return (
    <>
      <article
        className={`dl-card dl-o${top ? " top" : ""}${picked ? " picked" : ""}`}
        role="button" tabIndex={0} aria-label={`Offer details, ${d.full_name}`}
        onClick={openIt}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); setOpen(true); trackOffer("open", d, brand, model); } }}
      >
        {top && <span className="dl-ribbon"><Trophy size={15} strokeWidth={2} /> Highest rebate</span>}
        <div className="dl-who"><WhoBlock d={d} where={where} reply={reply} />
          {canPick ? (
            <button type="button" className="dl-pick" aria-pressed={!!picked} disabled={!picked && pickFull}
              title={!picked && pickFull ? `Up to ${MAX_COMPARE} offers` : undefined}
              onClick={(e) => { e.stopPropagation(); onPick(); }}>
              {picked ? <Check size={15} strokeWidth={2.6} /> : <span className="dl-pick-box" aria-hidden="true" />} Compare
            </button>
          ) : <ChevronRight size={20} className="dl-chev" aria-hidden="true" />}
        </div>
        <div className="dl-reb">
          {rebate ? <><span className="dl-reb-up">Up to</span><span className="dl-reb-rm">RM</span><strong>{Math.round(rebate).toLocaleString("en-MY")}</strong><span className="dl-reb-l">dealer<br />rebate</span></>
            : <span className="dl-reb-none">No rebate</span>}
        </div>
        {version && <p className="dl-ver">on {version.label}{version.others ? `. Other versions up to ${rm(version.others)}` : ""}</p>}
        {after && (
          <p className="dl-after">From {rm(after.from)} <ArrowRight size={13} /> as low as <b>{rm(after.net)}</b> {after.from - after.net < rebate ? `with that version's ${rm(after.from - after.net)} rebate` : "with the full rebate"}{after.variant ? ` (${after.variant})` : ""}</p>
        )}
        {vrRows(d).length > 0 && (
          <div className="dl-vr">
            <button type="button" className="dl-vr-btn" aria-expanded={vrOpen} onClick={(e) => { e.stopPropagation(); setVrOpen((o) => !o); }}>
              Rebate by variant ({vrRows(d).length}) <ChevronDown size={16} className={vrOpen ? "up" : undefined} aria-hidden="true" />
            </button>
            {vrOpen && <VariantTable d={d} />}
          </div>
        )}
        {(gifts.length > 0 || d.other) && (
          <div className="dl-gr">
            {gifts.slice(0, CARD_GIFTS).map((k) => <span key={k} className="dl-gi" title={giftLabel(k)}><OfferIcon name={k} size={22} /></span>)}
            {more > 0 && <span className="dl-more">+{more} more</span>}
            {d.other && <span className="dl-more" title={d.other} style={{ display: "inline-flex", alignItems: "center", gap: 4, minWidth: 0 }}><OfferIcon name="other" size={16} />{d.other.length > 34 ? `${d.other.slice(0, 33)}…` : d.other}</span>}
          </div>
        )}
        {/* OFFER-TAGS: the advisor's label ("Limited stock: 3 left", "Rare find"), red text (the end date is already in the meta row below). */}
        {units && <OfferUrgency offer={d} today={malaysiaDate()} lang="en" showEnding={false} style={{ margin: "2px 0" }} />}
        <OfferNote until={d.until} style={{ margin: "2px 0" }} />
        <div className="dl-meta"><span><Clock size={15} strokeWidth={1.8} /> Offer {ended(d.until) ? "ended" : "ends"} {fmtDate(d.until)}</span>{left && <b>{left}</b>}</div>
        {wa && (
          <a className={`dl-wa${first ? " solid" : ""}`} href={wa} target="_blank" rel="noopener noreferrer" onClick={() => trackOffer("wa", d, brand, model)}>
            <WaGlyph /> <span>WhatsApp {first1}</span> <ArrowRight size={16} />
          </a>
        )}
      </article>
      {open && <OfferDetails d={d} brand={brand} model={model} onClose={() => setOpen(false)} />}
    </>
  );
}

// The per-variant rebates of one offer, cheapest variant first. Sabah, Sarawak, Labuan and Langkawi advisors have their own
// price list, so for them only the rebate shows (no Peninsular price or after-rebate figure).
function VariantTable({ d }) {
  const own = otherZone(d);
  return (
    <table className="dl-vr-t">
      <thead>
        <tr><th scope="col">Variant</th><th scope="col">Rebate, up to</th>{!own && <th scope="col">With full rebate</th>}</tr>
      </thead>
      <tbody>
        {vrRows(d).map((v) => {
          const p = Number(v.price) || 0;
          const r = Number(v.rebate) || 0;
          return (
            <tr key={v.id || v.variant}>
              <th scope="row">{v.variant}{!own && p > 0 && <small>{rm(p)}</small>}</th>
              <td className={r > 0 ? "reb" : "no"}>{r > 0 ? rm(r) : "None"}</td>
              {!own && <td>{p > 0 ? rm(r > 0 && r < p ? p - r : p) : "-"}</td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// One column per advisor, one row per thing the buyer weighs (owner, 2026-12-15: "compare advisors").
// Every cell is a fact from the offer row; a gift no advisor gives has no row. Tapping a name opens the
// same details pop-up as the card. On a phone the label column stays put and the advisors scroll.
const MAX_COMPARE = 4;

function CompareSheet({ list, brand, model, from, onRemove, onClose }) {
  useModalHistory(true, onClose);
  useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);
  return createPortal(
    <div className="dl-sheet-bg dl-cmp-bg" onClick={onClose} role="presentation">
      <div className="dl-sheet dl-cmp-sheet" role="dialog" aria-modal="true" aria-label="Compare offers" onClick={(e) => e.stopPropagation()}>
        <span className="dl-grab" aria-hidden="true" />
        <div className="dl-cmp-h">
          <b>Compare {list.length} offers</b>
          <small>{modelDisplayName(brand, model)}</small>
          <button type="button" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </div>
        <CompareTable list={list} brand={brand} model={model} from={from} onRemove={onRemove} />
      </div>
    </div>,
    document.body,
  );
}

function CompareTable({ list, brand, model, from, onRemove }) {
  const [open, setOpen] = useState(null);
  const top = list.length > 1 && (Number(list[0]?.rebate) || 0) > (Number(list[1]?.rebate) || 0);
  const gifts = GIFTS.filter((g) => list.some((d) => (d.gifts || []).includes(g.key)));
  const anyOther = list.some((d) => d.other);
  const anyAfter = list.some((d) => afterInfo(from, d));
  const anyVr = list.some((d) => isVr(d));
  const best = top ? list[0].slug : null;
  return (
    <>
      <div className="dl-cmp" role="region" aria-label="Compare offers" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col" className="dl-cmp-l"><span className="sr">Advisor</span></th>
              {list.map((d) => {
                const where = [d.city, d.state].filter(Boolean).join(", ");
                return (
                  <th key={d.slug} scope="col" className={d.slug === best ? "best" : undefined}>
                    <button type="button" className="dl-cmp-rm" aria-label={`Remove ${d.full_name}`} onClick={() => onRemove(d.slug)}><X size={14} /></button>
                    <button type="button" className="dl-cmp-who" onClick={() => setOpen(d)} aria-label={`Offer details, ${d.full_name}`}>
                      {d.avatar_url ? <img src={d.avatar_url} alt="" className="dl-av" /> : <span className="dl-av dl-av-i">{(d.full_name || "A")[0].toUpperCase()}</span>}
                      <b>{d.full_name}{d.is_verified && <span className="dl-tick" aria-label="Verified"><Check size={9} strokeWidth={3.4} /></span>}</b>
                      <small>{where || "Location not set"}</small>
                      {d.slug === best && <span className="dl-cmp-best"><Trophy size={12} strokeWidth={2.2} /> Highest rebate</span>}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <tr className="dl-cmp-reb">
              <th scope="row" className="dl-cmp-l">Rebate</th>
              {list.map((d) => <td key={d.slug}>{Number(d.rebate) > 0 ? <><small className="dl-cmp-up">up to</small><b>{rm(Number(d.rebate))}</b>{rebateVersion([d], Number(d.rebate)) && <small>on {rebateVersion([d], Number(d.rebate)).label}</small>}</> : <span className="dl-cmp-no">None</span>}</td>)}
            </tr>
            {anyAfter && (
              <tr>
                <th scope="row" className="dl-cmp-l">With full rebate<small>from {rm(from)}</small></th>
                {list.map((d) => {
                  const a = afterInfo(from, d);
                  return <td key={d.slug}>{a ? <><b>as low as {rm(a.net)}</b>{a.variant && <small>{a.variant}, from {rm(a.from)}</small>}</> : <span className="dl-cmp-no">{otherZone(d) ? "Ask (own price list)" : "-"}</span>}</td>;
                })}
              </tr>
            )}
            {gifts.map((g) => (
              <tr key={g.key}>
                <th scope="row" className="dl-cmp-l"><OfferIcon name={g.key} size={16} /> {g.short}</th>
                {list.map((d) => <td key={d.slug}>{(d.gifts || []).includes(g.key)
                  ? <Check size={18} strokeWidth={2.6} className="dl-cmp-yes" aria-label="Yes" />
                  : <span className="dl-cmp-no" aria-label="No">-</span>}</td>)}
              </tr>
            ))}
            {anyOther && (
              <tr>
                <th scope="row" className="dl-cmp-l">Also</th>
                {list.map((d) => <td key={d.slug} className="dl-cmp-txt">{d.other || <span className="dl-cmp-no">-</span>}</td>)}
              </tr>
            )}
            <tr>
              <th scope="row" className="dl-cmp-l">Replies</th>
              {list.map((d) => {
                const r = replyTimeLabel({ median_minutes: d.reply_median_minutes, samples: d.reply_samples });
                return <td key={d.slug}>{r ? (SHORT_REPLY[r] || r).replace(/^Replies in /, "") : <span className="dl-cmp-no">Not enough chats yet</span>}</td>;
              })}
            </tr>
            <tr>
              <th scope="row" className="dl-cmp-l">Offer {ended(latestUntil(list)) ? "ended" : "ends"}</th>
              {list.map((d) => <td key={d.slug}>{fmtDate(d.until)}{leftLabel(d.until) && <small>{leftLabel(d.until)}</small>}</td>)}
            </tr>
            <tr className="dl-cmp-act">
              <th scope="row" className="dl-cmp-l"><span className="sr">Contact</span></th>
              {list.map((d, i) => <td key={d.slug}><CompareWa d={d} brand={brand} model={model} solid={i === 0} /></td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <OfferNote until={latestUntil(list)} many />
      {anyAfter && <p className="dl-note">With full rebate = the cheapest variant's official Peninsular price, on the road without insurance, minus the full rebate the advisor lists. Not every buyer gets all of it (some parts depend on a trade-in or other terms).{anyVr ? " Where the rebate differs by variant, it's the variant that comes out cheapest after its own rebate, named under the figure." : ""} Confirm the final price with the advisor.</p>}
      {open && <OfferDetails d={open} brand={brand} model={model} onClose={() => setOpen(null)} />}
    </>
  );
}

function CompareWa({ d, brand, model, solid }) {
  const { first1, wa } = useOfferFacts(d, brand, model);
  if (!wa) return <span className="dl-cmp-no">-</span>;
  return <a className={`dl-wa dl-cmp-wa${solid ? " solid" : ""}`} href={wa} target="_blank" rel="noopener noreferrer" onClick={() => trackOffer("wa", d, brand, model)}><WaGlyph /> <span>{first1}</span></a>;
}

// NEWCAR-CMP (owner 2026-12-31): also the pop-up on the model page and /compare (components/offers/AdvisorSheet).
// WhatsApp goes through ContactGate (name, then the lead on the advisor's card) when the offer has a card.
export function OfferDetails({ d, brand, model, pick, onClose }) {
  const [gate, setGate] = useState(false);
  useModalHistory(true, onClose);
  // Put back what was there: the advisor list under this pop-up keeps the page still too.
  useEffect(() => { const before = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = before; }; }, []);
  const { reply, rebate, first1, wa, where } = useOfferFacts(d, brand, model);
  const gifts = d.gifts || [];
  const left = leftLabel(d.until);
  const units = urgencyWords(d, malaysiaDate(), "en")?.label || ""; // OFFER-UNITS / OFFER-TAGS
  return (
    <>
    {createPortal(
    <div className="dl-sheet-bg dl-det-bg" onClick={onClose} role="presentation">
      <div className="dl-sheet dl-det" role="dialog" aria-modal="true" aria-label={`Offer from ${d.full_name}`} onClick={(e) => e.stopPropagation()}>
        <span className="dl-grab" aria-hidden="true" />
        <div className="dl-det-h">
          <div className="dl-who"><WhoBlock d={d} where={where} reply={reply} /></div>
          <button type="button" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </div>
        {rebate && <div className="dl-det-reb"><span className="dl-det-up">Up to</span><strong>{rm(rebate)}</strong><span>dealer rebate</span></div>}
        {rebateVersion([d], rebate) && <p className="dl-ver">on {rebateVersion([d], rebate).label}</p>}
        {vrRows(d).length > 0 && (<><h3 className="dl-det-t">Rebate by variant ({vrRows(d).length})</h3><div className="dl-vr"><VariantTable d={d} /></div></>)}
        {gifts.length > 0 && (
          <>
            <h3 className="dl-det-t">Gifts included ({gifts.length})</h3>
            <ul className="dl-det-g">
              {gifts.map((k) => <li key={k}><span className="dl-gi"><OfferIcon name={k} size={22} /></span><span>{giftLabel(k)}</span></li>)}
            </ul>
          </>
        )}
        {d.other && (<><h3 className="dl-det-t">Also from the advisor</h3><p className="dl-det-o"><OfferIcon name="other" size={16} /> {d.other}</p></>)}
        {units && <OfferUrgency offer={d} today={malaysiaDate()} lang="en" showEnding={false} style={{ margin: "6px 0 10px" }} />}
        <div className="dl-det-row"><span>Offer {ended(d.until) ? "ended" : "ends"}</span><b>{fmtDate(d.until)}{left ? ` · ${left}` : ""}</b></div>
        <OfferNote until={d.until} style={{ margin: "0 0 8px" }} />
        <p className="dl-det-n">Offers are written by the advisor, not by Drevo. Confirm the offer in writing before you pay anything.</p>
        {wa && (d.card_id ? (
          <button type="button" className="dl-wa solid dl-wa-btn" onClick={() => { trackOffer("wa", d, brand, model); setGate(true); }}>
            <WaGlyph /> <span>WhatsApp {first1}</span> <ArrowRight size={16} />
          </button>
        ) : (
          <a className="dl-wa solid" href={wa} target="_blank" rel="noopener noreferrer" onClick={() => trackOffer("wa", d, brand, model)}>
            <WaGlyph /> <span>WhatsApp {first1}</span> <ArrowRight size={16} />
          </a>
        ))}
        <Link to={d.card_slug ? `/showroom/${d.card_slug}` : `/s/${d.slug}`} className="dl-det-link" onClick={onClose}>View the car</Link>
      </div>
      <style>{CSS}</style>
    </div>,
    document.body,
    )}
    <ContactGate open={gate} onClose={() => setGate(false)} waUrl={wa} carId={d.card_id || null} carName={`${brand} ${model}`} pick={pick} />
    </>
  );
}

function FilterSheet({ need, setNeed, onClose }) {
  useModalHistory(true, onClose);
  useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);
  const toggle = (k) => setNeed((n) => (n.includes(k) ? n.filter((x) => x !== k) : [...n, k]));
  return createPortal(
    <div className="dl-sheet-bg" onClick={onClose} role="presentation">
      <div className="dl-sheet" role="dialog" aria-modal="true" aria-label="Filter by gift" onClick={(e) => e.stopPropagation()}>
        <div className="dl-sheet-h"><b>Must include</b><button type="button" aria-label="Close" onClick={onClose}><X size={20} /></button></div>
        <div className="dl-sheet-g">
          {GIFTS.map((g) => (
            <button key={g.key} type="button" aria-pressed={need.includes(g.key)} onClick={() => toggle(g.key)}>
              <OfferIcon name={g.key} size={24} /> {g.en}
            </button>
          ))}
        </div>
        <div className="dl-sheet-f">
          <button type="button" onClick={() => setNeed([])}>Clear</button>
          <button type="button" className="go" onClick={onClose}>Show offers</button>
        </div>
      </div>
      <style>{CSS}</style>
    </div>,
    document.body,
  );
}

/* ---------------------------------------------------------------- shared pieces */
// Banner (owner, 2026-12-13): the owner's city photo, pre-blurred (public/deals/banner-kl-v1.jpg; a new
// picture = a new filename), the brand emblem + name on the left, the car cut-out on the right.
const brandPhoto = (brand) => {
  const pick = FEATURE_PHOTOS[brand];
  return pick ? pick.url || `${SUPABASE_URL}/storage/v1/object/public/car-images/${pick.path}` : null;
};
function Banner({ brand, title, sub, photo, flip, back, big, cars }) {
  const word = (FEATURE_THEMES[brand] || DEFAULT_THEME).wordmark && LOGOS[brand];
  const season = useSeason();
  return (
    <section className={`dl-ban${big ? " big" : ""}`}>
      {season && <Hanging season={season} style={{ right: 10, top: 0 }} w={34} />}
      <div className="dl-wrap dl-ban-in">
        <Link to={back} className="dl-back" aria-label="Back"><ChevronLeft size={22} /></Link>
        <div className={`dl-ban-t${word ? " word" : title !== brand ? " kick" : ""}`}>
          {word ? <img className="bf2-word dl-ban-mark" src={LOGOS[brand]} alt={brand} />
            : <span className="bf2-emb dl-ban-mark">{LOGOS[brand] && <img src={LOGOS[brand]} alt="" />}</span>}
          {title !== brand && !word && <small className="dl-ban-kick">{brand.toUpperCase()}</small>}
          <h1 className="dl-ban-h">{title}</h1>
          <p className="dl-ban-sub">{sub}</p>
        </div>
        {cars?.length > 1 ? <BannerCars cars={cars} /> : photo && isSeeThroughPhoto(photo) && (
          <img className={`dl-ban-car${isFramed(photo) ? " dl-cut" : ""}`} src={cdnImg(photo, 900, 80)} alt="" style={flip ? { transform: "scaleX(-1)" } : undefined} />
        )}
      </div>
    </section>
  );
}

// Brand banner: the brand's models ride one belt. Every tick each car moves one slot left at the same
// speed (no car waits, then darts), the front one slides out and the next takes the front. Phone and
// tablet show the front car only; desktop (900px+) also shows the next two, smaller, queued behind it.
// slot = where a car sits relative to the front (0); -1 = leaving, 1 and 2 = next up. The car that wraps
// from -1 to the back of the queue jumps without sliding (.dl-wrap-jump), fading in where it lands.
// Only framed cut-outs (isFramed), so every car stands on the same floor at the same size.
// Waits while the tab is hidden; under reduced motion the cars crossfade instead of sliding.
const ROT_MS = 2600;
function BannerCars({ cars }) {
  const [i, setI] = useState(0);
  const n = cars.length;
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) setI((v) => (v + 1) % n); }, ROT_MS);
    return () => clearInterval(t);
  }, [n]);
  const cur = cars[i] || cars[0];
  return (
    <div className="dl-ban-car dl-cut dl-rot">
      {cars.map((c, k) => {
        const slot = ((k - i + 1) % n + n) % n - 1;
        return <img key={c.photo} data-slot={Math.min(slot, 3)} className={`dl-cut${slot === n - 2 && n > 2 ? " dl-wrap-jump" : ""}`} src={cdnImg(c.photo, 900, 80)} alt="" aria-hidden={slot !== 0} />;
      })}
      <Link key={i} to={cur.to} className="dl-rot-tag">{cur.label} <ChevronRight size={14} /></Link>
      {cur.from ? <span key={`p${i}`} className="dl-rot-price">from <b>{rm(cur.from)}</b></span> : null}
    </div>
  );
}

function NoOffers({ brand, modelSlug }) {
  return (
    <div className="dl-wrap dl-empty">
      <h1>No offers on this model yet</h1>
      <p>None of the {brand} sales advisors has posted an offer on it. You can still message the advisors who sell it.</p>
      <Link to={newModelPath(brand, modelSlug)}>See the advisors <ChevronRight size={16} /></Link>
      <Link to={dealsPath(brand)}>Other {brand} deals <ChevronRight size={16} /></Link>
    </div>
  );
}

// A brand nobody has posted an offer for yet: say so, never a banner over an empty grid.
function NoBrandOffers({ brand }) {
  return (
    <div className="dl-wrap dl-empty">
      <h1>No offers for {brand} yet</h1>
      <p>None of the {brand} sales advisors has posted an offer yet. You can still browse the cars and message an advisor directly.</p>
      <Link to={`/new-cars/${slugPart(brand)}`}>See new {brand} cars <ChevronRight size={16} /></Link>
      <Link to="/deals">Offers on other brands <ChevronRight size={16} /></Link>
    </div>
  );
}

// The read failed (not the same as "no offers"): say that, and let the buyer try again.
function LoadError() {
  return (
    <div className="dl-wrap dl-empty">
      <h1>We could not load the offers</h1>
      <p>This is on our side. Check your connection and try again.</p>
      <a href="/deals" onClick={(e) => { e.preventDefault(); window.location.reload(); }}>Try again <ChevronRight size={16} /></a>
    </div>
  );
}

// No offers at all: show the models anyway, each one opening the advisors who sell it.
function EmptyAll() {
  const models = useAdvisorModels();
  return (
    <div className="dl-wrap dl-empty">
      <h1>No offers yet</h1>
      <p>Pick a model and ask a sales advisor.</p>
      <div className="dl-models">
        {(models || []).map((m) => (
          <Link key={`${m.brand}|${m.model}`} to={newModelPath(m.brand, m.model)} className="dl-om">
            <span className="dl-om-img">{m.photo && <img className={isFramed(m.photo) ? "dl-cut" : undefined} src={cdnImg(m.photo, 480, 75)} alt="" loading="lazy" />}</span>
            <b>{modelDisplayName(m.brand, m.model)}</b>
            <span className="dl-om-f"><small>{m.from ? `From ${rm(m.from)} · ` : ""}Ask an advisor</small><ChevronRight size={16} aria-hidden="true" /></span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Skeleton() {
  return <div className="dl-wrap"><div className="dl-sk" style={{ height: 260 }} /><div className="dl-sk" style={{ height: 120, marginTop: 14 }} /><div className="dl-sk" style={{ height: 180, marginTop: 14 }} /></div>;
}

// A drawn dusk skyline (no photo) behind the promo card.
function SparkGlyph() {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.8l1.7 4.6 4.6 1.7-4.6 1.7L12 16.4l-1.7-4.6-4.6-1.7 4.6-1.7L12 3.8Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M18.2 15.6l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6Z" fill="currentColor" /></svg>;
}
function WaGlyph() {
  return <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="1.7" d="M12 3.2a8.8 8.8 0 0 0-7.6 13.2L3.3 20.7l4.4-1.1A8.8 8.8 0 1 0 12 3.2Z" /><path fill="currentColor" d="M8.9 7.6c.2 0 .4 0 .6.4l.8 1.8c.1.2.1.4 0 .6l-.5.7c-.1.2-.1.3 0 .5.5.9 1.3 1.7 2.3 2.2.2.1.3.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.7.8c.3.1.4.3.3.6-.1.9-.9 1.7-1.9 1.7-2.6-.1-5.8-3-6-5.8 0-1.2.7-2.1 1-2.3.1-.2.3-.3.5-.3Z" /></svg>;
}

const CSS = `
  /* One spacing scale (DESIGN.md Spacing): page edge, gap between cards, padding inside a card, gap between sections. */
  .dl { --dl-gut: clamp(16px, 4vw, 48px); --dl-gap: 12px; --dl-pad: 16px; --dl-sp: 24px; background: #fff; min-height: 100vh; font-family: var(--xd-font-body, 'Outfit', system-ui); color: #0f1115; padding-bottom: var(--dl-sp); overflow-x: clip; }
  @media (min-width: 900px) { .dl { --dl-gap: 16px; --dl-pad: 20px; --dl-sp: 32px; } }
  .dl-wrap { max-width: 1360px; margin: 0 auto; padding-left: var(--dl-gut); padding-right: var(--dl-gut); position: relative; }
  .dl-sk { background: #eef0f3; border-radius: 18px; animation: dlp 1.2s ease-in-out infinite alternate; }
  @keyframes dlp { to { opacity: .55; } }

  /* Home: brand cards */
  .dl-home { max-width: 1360px; margin-left: auto; margin-right: auto; padding-left: var(--dl-gut); padding-right: var(--dl-gut); }
  .dl-bf { border-top: 0; position: relative; isolation: isolate; padding: var(--dl-sp) 0 var(--dl-gap); background: radial-gradient(900px 460px at 4% 0%, rgba(214,196,160,.2), transparent 70%), linear-gradient(180deg, #fff, #f5f6f9); }
  .dl-bf::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 440px; z-index: -1; background: url(/deals/banner-kl-v1.jpg) center 35% / cover no-repeat; opacity: .2; -webkit-mask-image: linear-gradient(180deg, #000 25%, transparent); mask-image: linear-gradient(180deg, #000 25%, transparent); }
  .dl-bf .bf2-in { max-width: 1360px; padding: 0 var(--dl-gut); }
  .dl-bf .bf2-h { margin-top: 8px; }
  .dl-bf + .dl-sec { margin-top: calc(var(--dl-sp) - var(--dl-gap)); }
  .dl-bf .bf2-h em { display: block; font-style: normal; color: #dc2626; }
  .dl-bf .bf2-h { font-size: clamp(min(32px, 8vw), 4.4vw, 54px); letter-spacing: -.03em; }
  .dl-hero { display: flex; flex-direction: column; gap: var(--dl-gap); }
  .dl-eyebrow { display: inline-flex; align-items: center; gap: 10px; font-size: 12px; font-weight: 700; letter-spacing: .18em; text-transform: uppercase; color: #dc2626; }
  .dl-facts { margin: 0; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; border-radius: 16px; background: #fff; box-shadow: 0 14px 34px rgba(15,23,42,.07), inset 0 0 0 1px rgba(15,23,42,.06); }
  .dl-facts > div { display: flex; flex-direction: column-reverse; gap: 2px; padding: 12px 16px; min-width: 0; }
  .dl-facts > div + div { border-left: 1px solid rgba(15,23,42,.08); }
  .dl-facts dt { font-size: 12px; color: #6b7280; }
  .dl-facts dd { margin: 0; font-size: 23px; line-height: 1.15; font-weight: 800; letter-spacing: -.02em; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .dl-brands { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--dl-gap); margin-top: var(--dl-pad); }
  .dl-bc { --oi-a: rgb(var(--bc-a)); position: relative; isolation: isolate; overflow: hidden; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: auto 1fr auto auto; grid-template-areas: "head head" "reb car" "gifts gifts" "foot foot"; column-gap: 8px; row-gap: 12px; padding: var(--dl-pad); border-radius: 22px; background: #fff; color: #0f1115; text-decoration: none; box-shadow: 0 1px 2px rgba(15,23,42,.05), 0 20px 46px rgba(15,23,42,.08), inset 0 0 0 1px rgba(15,23,42,.06); transition: transform .2s ease, box-shadow .2s ease; }
  .dl-bc::before { content: ""; position: absolute; inset: 0; z-index: -1; background: radial-gradient(72% 58% at 76% 34%, rgba(var(--bc-a),.17), transparent 70%), linear-gradient(180deg, rgba(var(--bc-a),.05), transparent 45%); }
  .dl-bc-head { grid-area: head; display: flex; align-items: center; gap: 12px; }
  .dl-bc-head .bf2-emb { width: 46px; height: 46px; }
  .dl-bc-head .bf2-emb img { max-width: 33px; max-height: 28px; }
  .dl-bc-head > span:last-child { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .dl-bc-name { font-size: 22px; font-weight: 900; letter-spacing: .03em; text-transform: uppercase; line-height: 1; }
  .dl-bc-head small { font-size: 13px; color: #6b7280; }
  .dl-bc-head .bf2-emb { box-shadow: 0 6px 16px rgba(15,23,42,.1), 0 0 0 1px rgba(15,23,42,.06); }
  .dl-bc-word { height: 22px; width: auto; }
  .dl-bc-reb { grid-area: reb; align-self: center; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .dl-bc-reb small { font-size: 12.5px; font-weight: 600; color: #4b5260; }
  .dl-bc-reb > small:first-child { font-size: 11.5px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: rgb(var(--bc-a)); }
  .dl-bc-reb strong { font-size: clamp(27px, 8vw, 36px); font-weight: 900; letter-spacing: -.03em; line-height: 1.05; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .dl-bc-reb span { font-size: 13.5px; font-weight: 700; }
  .dl-bc-car { grid-area: car; position: relative; isolation: isolate; align-self: end; display: block; height: 118px; min-width: 0; }
  .dl-bc-car::after { content: ""; position: absolute; left: 2%; right: 2%; bottom: -9px; height: 24px; z-index: -1; border-radius: 50%; background: radial-gradient(closest-side, rgba(15,23,42,.26), transparent); }
  .dl-bc-car .dl-bc-img { display: block; width: 100%; height: 100%; object-fit: contain; object-position: center bottom; filter: drop-shadow(0 6px 6px rgba(15,23,42,.18)); }
  .dl-bc-gifts { grid-area: gifts; display: flex; flex-wrap: wrap; gap: 6px; }
  .dl-bc-gifts > span { display: inline-flex; align-items: center; gap: 5px; height: 29px; padding: 0 9px; border-radius: 8px; background: #fff; box-shadow: inset 0 0 0 1px rgba(15,23,42,.1); font-size: 12.5px; font-weight: 600; }
  .dl-bc-gifts > small { flex: 1 0 100%; font-size: 12.5px; font-weight: 600; color: #6b7280; }
  .dl-bc-foot { grid-area: foot; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding-top: 12px; border-top: 1px solid rgba(15,23,42,.08); }
  .dl-bc-foot small { font-size: 13px; color: #4b5260; }
  .dl-bc-cta { display: inline-flex; flex: 1 0 100%; align-items: center; justify-content: center; gap: 8px; height: 44px; padding: 0 20px; border-radius: 10px; background: #0f1115; color: #fff; font-size: 14.5px; font-weight: 700; box-shadow: 0 8px 18px rgba(15,17,21,.18); }

  /* Home: brand and price filters over the model cards. */
  .dl-chips { display: flex; gap: 8px; overflow-x: auto; margin-bottom: 10px; scrollbar-width: none; }
  .dl-chips::-webkit-scrollbar { display: none; }
  .dl-chip { flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 0 14px; border: 1px solid #d5d8de; border-radius: 10px; background: #fff; color: #0f1115; font: inherit; font-size: 13.5px; font-weight: 600; white-space: nowrap; cursor: pointer; }
  .dl-chip[aria-pressed="true"] { border-color: #0f1115; background: #0f1115; color: #fff; }
  .dl-none { margin: 4px 0 12px; font-size: 14px; color: #4b5260; }

  /* Home: model cards */
  .dl-models { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--dl-gap); }
  .dl-om { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 12px; border-radius: 18px; background: linear-gradient(180deg, #eef1f6 0%, #fff 48%); box-shadow: 0 14px 32px rgba(15,23,42,.07), inset 0 0 0 1px rgba(15,23,42,.06); text-decoration: none; color: inherit; transition: transform .2s ease, box-shadow .2s ease; }
  .dl-om-img { display: block; position: relative; isolation: isolate; aspect-ratio: 1080 / 612; }
  .dl-om-img::after { content: ""; position: absolute; left: 8%; right: 8%; bottom: 2%; height: 16%; z-index: -1; border-radius: 50%; background: radial-gradient(closest-side, rgba(15,23,42,.24), transparent); }
  .dl-om-img img { display: block; width: 100%; height: 100%; }
  .dl-om-img img:not(.dl-cut) { object-fit: contain; }
  .dl-om > b { font-size: 15px; line-height: 1.2; font-weight: 800; overflow-wrap: anywhere; }
  .dl-om-reb { display: flex; flex-direction: column; }
  .dl-om-reb small { font-size: 12px; color: #4b5260; }
  .dl-om-reb strong { font-size: 22px; line-height: 1.1; font-weight: 900; letter-spacing: -.02em; color: #dc2626; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .dl-om-reb strong.gift { color: #0f1115; }
  .dl-ver { display: block; margin: 2px 0 0; font-size: 12.5px; line-height: 1.3; font-style: normal; font-weight: 700; color: #0f1115; }
  .dl-stats small.dl-stat-ver { white-space: normal; line-height: 1.25; }
  .dl-promo-t > span.dl-promo-ver { font-weight: 700; color: #0f1115; }
  .dl-om-g { display: flex; flex-wrap: wrap; gap: 6px; color: #1f2430; }
  .dl-om .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .dl-om-f { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: auto; padding-top: 4px; }
  .dl-om-f small { font-size: 12px; color: #4b5260; }
  .dl-om-f svg { flex-shrink: 0; color: #9aa0aa; }

  /* Sections */
  .dl-sec { margin-top: var(--dl-sp); }
  .dl-sec-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
  .dl-sec-h h2 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -.02em; }
  .dl-sec-h a { display: inline-flex; align-items: center; gap: 6px; font-size: 14.5px; font-weight: 600; color: #0f1115; text-decoration: none; }
  /* Home banner: words and car each get their own space, so they can never overlap. */
  .dl-promo { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-items: center; border-radius: 22px; overflow: hidden; text-decoration: none; color: #0f1115; isolation: isolate; background: radial-gradient(60% 80% at 76% 62%, rgba(30,64,130,.14), transparent 70%), radial-gradient(50% 70% at 0% 0%, rgba(214,196,160,.22), transparent 70%), linear-gradient(180deg, #fff, #f2f4f7); box-shadow: 0 20px 46px rgba(15,23,42,.08), inset 0 0 0 1px rgba(15,23,42,.06); }
  .dl-promo-t { display: flex; flex-direction: column; gap: 8px; padding: var(--dl-pad) var(--dl-pad) 8px; min-width: 0; }
  .dl-promo-t b { font-size: 22px; line-height: 1.15; font-weight: 800; letter-spacing: -.02em; }
  .dl-promo-t b em { font-style: normal; color: #dc2626; }
  .dl-promo-t > span { font-size: 14px; line-height: 1.4; color: #4b5260; }
  .dl-promo-btn { margin-top: 6px; align-self: flex-start; display: inline-flex !important; align-items: center; gap: 8px; height: 42px; padding: 0 18px; border-radius: 10px; background: #0f1115; color: #fff !important; font-size: 14px !important; font-weight: 700; }
  .dl-promo-car { display: block; justify-self: center; width: 100%; max-width: 440px; height: auto; margin-bottom: 8px; filter: drop-shadow(0 16px 14px rgba(15,23,42,.24)); }
  .dl-promo-car:not(.dl-cut) { aspect-ratio: 1080 / 612; object-fit: contain; }
  .dl-steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--dl-gap); }
  .dl-steps li { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 14px; row-gap: 3px; align-content: start; padding: var(--dl-pad); border-radius: 18px; background: #fff; box-shadow: 0 14px 32px rgba(15,23,42,.06), inset 0 0 0 1px rgba(15,23,42,.06); }
  .dl-steps i { grid-row: 1 / span 2; font-style: normal; font-family: 'Bebas Neue', sans-serif; font-size: 40px; line-height: 1; color: #dc2626; min-width: 18px; }
  .dl-steps b { font-size: 16px; font-weight: 800; }
  .dl-steps span { font-size: 13.5px; line-height: 1.4; color: #4b5260; }

  /* Banner (screens 2 + 3) */
  .dl-cut { aspect-ratio: 1080 / 612; object-fit: cover; object-position: 50% 56.25%; }

  /* Banner. Phone: logo + heading on top, the whole car below them. 600px+: side by side. */
  /* The banner stays put under the header (it follows the header's measured height, --mh-h, as the
     header hides and returns) and the page slides up over it on a white sheet. Where the browser can
     tie an animation to scrolling, the banner also sinks back and dims as it is covered. */
  .dl-ban { position: sticky; top: var(--mh-h, 64px); z-index: 0; transition: top .28s ease; }
  .dl-cover { position: relative; z-index: 1; margin-top: -18px; padding-top: var(--dl-gap); background: #fff; border-radius: 22px 22px 0 0; box-shadow: 0 -12px 28px rgba(15,23,42,.07); }
  .dl-cover .dl-stats { margin-top: 0; }
  @supports (animation-timeline: scroll()) {
    .dl-ban-in { animation: dlBanBack linear both; animation-timeline: scroll(root); animation-range: 0 320px; transform-origin: 50% 0; }
    .dl-ban::after { animation: dlBanDim linear both; animation-timeline: scroll(root); animation-range: 0 320px; }
  }
  @keyframes dlBanBack { to { transform: scale(.93) translateY(18px); opacity: .45; } }
  @keyframes dlBanDim { to { background-color: rgba(255,255,255,.6); } }
  @media (prefers-reduced-motion: reduce) {
    .dl-ban-in, .dl-ban::after, .dl-rot-tag, .dl-rot-price { animation: none; } .dl-ban { transition: none; }
    .dl-rot img { transition: opacity .6s ease !important; }
  }
  .dl-ban { isolation: isolate; overflow: hidden; color: #0f1115; background: #eef1f5 url(/deals/banner-kl-v1.jpg) 64% 30% / cover no-repeat; }
  .dl-ban::after { content: ""; position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgba(255,255,255,.94) 0%, rgba(255,255,255,.82) 45%, rgba(255,255,255,.7) 72%, rgba(255,255,255,.95) 100%); }
  .dl-ban-in { display: flex; flex-direction: column; padding-top: 54px; padding-bottom: 24px; }
  .dl-back { position: absolute; top: 10px; left: 10px; z-index: 3; width: 34px; height: 34px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: inherit; background: #fff; box-shadow: 0 2px 8px rgba(15,23,42,.14); }
  .dl-ban-t { position: relative; z-index: 2; display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 12px; row-gap: 3px; align-items: center; }
  .dl-ban-mark { grid-column: 1; grid-row: 1 / span 2; }
  .dl-ban-t.kick .dl-ban-mark { grid-row: 1 / span 3; }
  .dl-ban-t .bf2-emb { width: 48px; height: 48px; }
  .dl-ban-t .bf2-emb img { max-width: 34px; max-height: 29px; }
  .dl-ban-t .bf2-word { height: 20px; width: auto; }
  .dl-ban-kick, .dl-ban-h, .dl-ban-sub { grid-column: 2; }
  .dl-ban-t.word .dl-ban-mark { grid-row: 1; grid-column: 1 / -1; margin-bottom: 6px; }
  .dl-ban-t.word .dl-ban-h, .dl-ban-t.word .dl-ban-sub { grid-column: 1 / -1; }
  .dl-ban-kick { font-size: 11.5px; font-weight: 800; letter-spacing: .14em; color: #dc2626; }
  .dl-ban-h { margin: 0; font-size: clamp(26px, 7.4vw, 32px); line-height: 1; font-weight: 900; letter-spacing: -.01em; overflow-wrap: anywhere; }
  .dl-ban-sub { margin: 0; font-size: 13px; line-height: 1.35; color: #4b5260; }
  .dl-ban-car { display: block; position: relative; z-index: 1; align-self: center; width: min(calc(100% + 28px), 520px); max-width: none; height: auto; margin: 6px -14px 0; filter: drop-shadow(0 14px 12px rgba(15,23,42,.24)); }
  .dl-ban-car:not(.dl-cut) { aspect-ratio: 4 / 3; object-fit: contain; }
  .dl-rot img { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; transform: translateX(105%); transform-origin: 0 94%; transition: transform .85s cubic-bezier(.45,0,.2,1), opacity .85s ease, filter .85s ease; }
  .dl-rot img[data-slot="0"] { z-index: 3; opacity: 1; transform: none; }
  .dl-rot img[data-slot="-1"] { transform: translateX(-105%); }
  .dl-rot img.dl-wrap-jump { transition: opacity .85s ease; }
  .dl-rot-tag { position: absolute; z-index: 2; top: 2%; right: 2%; display: inline-flex; align-items: center; gap: 2px; height: 26px; padding: 0 8px 0 11px; border-radius: 999px; background: rgba(255,255,255,.92); color: #0f1115; font-size: 12px; font-weight: 700; text-decoration: none; white-space: nowrap; box-shadow: 0 2px 8px rgba(0,0,0,.18); animation: dlTagIn .4s .25s ease both; }
  .dl-rot-price { position: absolute; z-index: 4; left: 0; bottom: 2%; display: inline-flex; align-items: baseline; gap: 5px; padding: 6px 11px 7px; border-radius: 10px; background: #fff; box-shadow: 0 6px 18px rgba(15,23,42,.12); color: #4b5260; font-size: 12px; font-weight: 600; white-space: nowrap; pointer-events: none; animation: dlTagIn .4s .25s ease both; }
  .dl-rot-price b { color: #0f1115; font-size: 17px; font-weight: 800; font-variant-numeric: tabular-nums; }
  @keyframes dlTagIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

  /* Brand page */
  .dl-stats { position: relative; z-index: 4; margin-top: -14px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-radius: 16px; background: #fff; box-shadow: 0 14px 34px rgba(15,23,42,.08), inset 0 0 0 1px rgba(15,23,42,.06); padding: 10px 0; }
  .dl-stats > * { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; padding: 0 6px; min-width: 0; }
  .dl-stats > * + * { border-left: 1px solid rgba(15,23,42,.1); }
  .dl-stats span { display: flex; flex-direction: column; align-items: center; min-width: 0; max-width: 100%; }
  .dl-stats b { font-size: 14px; font-weight: 700; display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; max-width: 100%; }
  .dl-stats small { font-size: 11px; color: #4b5260; white-space: nowrap; }
  .dl-stats > * > svg { flex-shrink: 0; width: 20px; height: 20px; }
  .dl-stat-pick { position: relative; cursor: pointer; }
  .dl-stat-pick [data-select] { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: 16px; }
  .dl-sec-h2 { margin-top: var(--dl-sp); }
  .dl-sortsel { position: relative; display: inline-flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.12); font-size: 14px; font-weight: 600; cursor: pointer; }
  .dl-sortsel [data-select] { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: 16px; }
  .dl-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--dl-gap); }
  .dl-mc { position: relative; display: flex; flex-direction: column; min-width: 0; border-radius: 18px; overflow: hidden; background: linear-gradient(180deg, #eef1f6, #fff 55%); box-shadow: 0 14px 32px rgba(15,23,42,.07), inset 0 0 0 1px rgba(15,23,42,.06); padding: 0 0 12px; text-decoration: none; color: inherit; }
  .dl-mc-wrap { position: relative; display: flex; min-width: 0; }
  .dl-mc-wrap > .dl-mc { flex: 1; }
  .dl-wa-btn { border: 0; width: 100%; font-family: inherit; cursor: pointer; }
  .dl-mc.on { box-shadow: 0 0 0 2px #e5232f; background: linear-gradient(180deg, #fff, #fff4f5 80%); }
  .dl-mc-badge { position: absolute; top: 12px; left: 12px; z-index: 2; height: 26px; padding: 0 9px; border-radius: 999px; background: rgba(255,255,255,.92); box-shadow: 0 1px 4px rgba(15,23,42,.08); font-size: 12.5px; font-weight: 700; display: inline-flex; align-items: center; }
  .dl-mc.on .dl-mc-badge { background: #e5232f; color: #fff; }
  .dl-mc-img { display: block; padding: 34px 2px 0; }
  .dl-mc-img img { display: block; width: 100%; height: auto; }
  .dl-mc-img img:not(.dl-cut) { aspect-ratio: 1080 / 612; object-fit: contain; }
  .dl-mc > b { padding: 4px 12px 0; font-size: clamp(18px, 5vw, 21px); line-height: 1.15; font-weight: 800; letter-spacing: -.02em; overflow-wrap: anywhere; }
  .dl-mc-reb { padding: 2px 12px 0; font-size: 12.5px; color: #4b5260; }
  .dl-mc-reb strong { color: #dc2626; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .dl-mc-f { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: auto; padding: 8px 12px 0; }
  .dl-mc-f small { display: flex; flex-direction: column; font-size: 12px; line-height: 1.25; color: #4b5260; min-width: 0; }
  .dl-mc-f small b { font-size: 14px; font-weight: 700; color: #0f1115; white-space: nowrap; }
  .dl-mc-f i { width: 32px; height: 32px; flex-shrink: 0; border-radius: 50%; background: #fff; box-shadow: 0 1px 5px rgba(15,23,42,.12); display: inline-flex; align-items: center; justify-content: center; }
  .dl-ask { grid-column: span var(--ask2, 1); min-width: 0; border-radius: 18px; background: linear-gradient(180deg, #eef1fb, #f6f7fc); padding: 12px 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 5px; }
  .dl-ask > svg { width: 28px; height: 28px; }
  .dl-ask b { font-size: 15px; line-height: 1.2; font-weight: 800; }
  .dl-ask > span { font-size: 12.5px; line-height: 1.35; color: #374151; }
  .dl-ask-btn { white-space: nowrap; margin-top: 4px; display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 14px; border-radius: 999px; background: #0f1115; color: #fff; text-decoration: none; font-size: 13px; font-weight: 700; }
  .dl-trust { margin-top: var(--dl-gap); display: flex; align-items: center; gap: 12px; padding: 12px var(--dl-pad); border-radius: 16px; background: #fff; box-shadow: inset 0 0 0 1px rgba(15,23,42,.08); }
  .dl-trust svg { color: #16a34a; flex-shrink: 0; }
  .dl-trust p { margin: 0; font-size: 13.5px; line-height: 1.4; color: #2b3038; }

  /* Model page */
  .dl-chips { display: flex; gap: 8px; overflow-x: auto; margin: var(--dl-gap) calc(-1 * var(--dl-gut)) 0; padding: 4px var(--dl-gut) 6px; scrollbar-width: none; }
  .dl-chips::-webkit-scrollbar { display: none; }
  .dl-chips button { flex-shrink: 0; height: 42px; padding: 0 13px; border-radius: 999px; border: 0; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.14); font: inherit; font-size: 14.5px; font-weight: 600; color: #0f1115; display: inline-flex; align-items: center; gap: 7px; cursor: pointer; }
  .dl-chips button[aria-pressed="true"] { color: #e5232f; box-shadow: 0 0 0 1.5px #e5232f; background: #fff7f7; }
  .dl-chip-f { width: 42px; justify-content: center; padding: 0 !important; position: relative; }
  .dl-chip-f.on { color: #e5232f; box-shadow: 0 0 0 1.5px #e5232f !important; }
  .dl-chip-f i { position: absolute; top: -3px; right: -3px; width: 18px; height: 18px; border-radius: 50%; background: #e5232f; color: #fff; font-style: normal; font-size: 11px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }
  .dl-note { margin: 8px 0 0; font-size: 12.5px; color: #6b7280; }
  .dl-offers { display: flex; flex-direction: column; gap: var(--dl-gap); margin-top: var(--dl-gap); }
  .dl-after { margin: -4px 0 0; display: flex; align-items: center; flex-wrap: wrap; gap: 4px; font-size: 13px; color: #4b5260; }
  .dl-after b { color: #0f1115; font-weight: 800; font-variant-numeric: tabular-nums; }
  .dl-pick { margin-left: auto; flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border: 0; border-radius: 10px; background: #f2f4f7; color: #2b3038; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
  .dl-pick-box { width: 15px; height: 15px; border-radius: 4px; box-shadow: inset 0 0 0 1.6px #9aa0aa; }
  .dl-pick[aria-pressed="true"] { background: #0f1115; color: #fff; }
  .dl-pick:disabled { opacity: .45; cursor: default; }
  .dl-o.picked { box-shadow: 0 0 0 2px #0f1115, 0 10px 26px rgba(15,23,42,.12); }
  .dl-cbar { position: fixed; z-index: 900; left: 0; right: 0; margin: 0 auto; bottom: calc(14px + env(safe-area-inset-bottom)); width: min(calc(100% - 24px), 520px); display: flex; align-items: center; gap: 8px; padding: 10px 10px 10px 16px; border-radius: 16px; background: #0f1115; color: #fff; box-shadow: 0 12px 32px rgba(15,23,42,.35); font-family: var(--xd-font-body, 'Outfit', system-ui); animation: dlTagIn .25s ease both; }
  .dl-cbar-space { height: 84px; }
  .dl-cbar-t { flex: 1; min-width: 0; font-size: 14px; font-weight: 600; }
  .dl-cbar-x { border: 0; background: none; color: rgba(255,255,255,.7); font: inherit; font-size: 13.5px; font-weight: 600; padding: 0 6px; height: 40px; cursor: pointer; }
  .dl-cbar-go { display: inline-flex; align-items: center; gap: 6px; height: 42px; padding: 0 16px; border: 0; border-radius: 12px; background: #e5232f; color: #fff; font: inherit; font-size: 14.5px; font-weight: 700; cursor: pointer; }
  .dl-cbar-go:disabled { background: rgba(255,255,255,.14); color: rgba(255,255,255,.55); cursor: default; }
  .dl-cmp-sheet { max-width: 880px; max-height: 92vh; overflow-y: auto; color: #0f1115; padding-left: 12px; padding-right: 12px; }
  .dl-cmp-h { display: grid; grid-template-columns: 1fr auto; align-items: center; column-gap: 10px; margin: 0 4px 10px; }
  .dl-cmp-h b { font-size: 18px; font-weight: 800; }
  .dl-cmp-h small { grid-row: 2; font-size: 13px; color: #6b7280; }
  .dl-cmp-h button { grid-row: 1 / span 2; grid-column: 2; border: 0; background: #f2f4f7; width: 36px; height: 36px; border-radius: 50%; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
  .dl-cmp-sheet .dl-cmp { margin-top: 0; box-shadow: 0 0 0 1px rgba(15,23,42,.08); width: auto; }
  .dl-cmp thead th { position: relative; }
  .dl-cmp-rm { position: absolute; top: 6px; right: 6px; width: 24px; height: 24px; border: 0; border-radius: 50%; background: #f2f4f7; color: #4b5260; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
  .dl-cmp { margin-top: 12px; overflow-x: auto; border-radius: 16px; background: #fff; box-shadow: 0 2px 14px rgba(15,23,42,.07), 0 0 0 1px rgba(15,23,42,.06); -webkit-overflow-scrolling: touch; }
  .dl-cmp:focus-visible { outline: 2px solid #e5232f; outline-offset: 2px; }
  .dl-cmp table { border-collapse: separate; border-spacing: 0; width: 100%; font-size: 13.5px; color: #1f2430; }
  .dl-cmp th, .dl-cmp td { padding: 11px 12px; text-align: center; vertical-align: middle; border-bottom: 1px solid rgba(17,24,39,.06); min-width: 148px; }
  .dl-cmp tbody tr:last-child > * { border-bottom: 0; }
  .dl-cmp .dl-cmp-l { position: sticky; left: 0; z-index: 1; min-width: 112px; max-width: 128px; text-align: left; font-weight: 600; color: #4b5260; background: #fff; box-shadow: 1px 0 0 rgba(17,24,39,.06); }
  .dl-cmp .dl-cmp-l svg { vertical-align: -3px; margin-right: 3px; color: #1f2430; }
  .dl-cmp .dl-cmp-l small, .dl-cmp td small { display: block; margin-top: 2px; font-size: 11.5px; font-weight: 500; color: #6b7280; }
  .dl-cmp thead th { vertical-align: top; padding-top: 16px; }
  .dl-cmp-best { margin-top: 4px; display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 8px; border-radius: 999px; background: #e5232f; color: #fff; font-size: 11px; font-weight: 700; white-space: nowrap; }
  .dl-cmp-who { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 100%; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; }
  .dl-cmp-who .dl-av { width: 40px; height: 40px; }
  .dl-cmp-who b { display: inline-flex; align-items: center; gap: 4px; font-size: 14px; font-weight: 700; color: #0f1115; max-width: 100%; overflow-wrap: anywhere; }
  .dl-cmp-who .dl-tick { width: 14px; height: 14px; }
  .dl-cmp-who small { font-size: 11.5px; font-weight: 500; color: #6b7280; line-height: 1.25; }
  .dl-cmp-reb td b { font-size: 20px; font-weight: 800; color: #e5232f; font-variant-numeric: tabular-nums; }
  .dl-cmp td b { font-weight: 800; color: #0f1115; font-variant-numeric: tabular-nums; }
  .dl-cmp-yes { display: block; margin: 0 auto; color: #16a34a; }
  .dl-cmp .dl-cmp-l svg { display: inline-block; }
  @media (max-width: 599px) {
    .dl-cmp th, .dl-cmp td { min-width: 124px; padding: 10px 8px; }
    .dl-cmp .dl-cmp-l { min-width: 84px; max-width: 96px; font-size: 12.5px; }
    .dl-cmp-reb td b { font-size: 18px; }
  }
  .dl-cmp-no { color: #9ca3af; font-weight: 500; }
  .dl-cmp-txt { font-size: 12.5px; line-height: 1.35; }
  .dl-cmp-act td { padding-top: 12px; padding-bottom: 14px; }
  .dl-cmp-wa { height: 40px; width: 100%; font-size: 13.5px; border-radius: 12px; }
  .dl-cmp .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .dl-card { background: #fff; border-radius: 16px; box-shadow: 0 2px 14px rgba(15,23,42,.07), 0 0 0 1px rgba(15,23,42,.06); }
  .dl-o { position: relative; display: flex; flex-direction: column; gap: 12px; padding: var(--dl-pad); cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .dl-o:focus-visible { outline: 2px solid #e5232f; outline-offset: 2px; }
  .dl-o.top { box-shadow: 0 0 0 1.5px #e5232f, 0 10px 26px rgba(229,35,47,.12); padding-top: 42px; }
  .dl-ribbon { position: absolute; top: -1px; left: -1px; height: 28px; padding: 0 12px 0 10px; border-radius: 16px 0 12px 0; background: #e5232f; color: #fff; font-size: 13.5px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px; }
  .dl-who { display: flex; gap: 10px; align-items: center; color: inherit; min-width: 0; }
  .dl-chev { margin-left: auto; color: #9aa0aa; flex-shrink: 0; }
  .dl-av { width: 46px; height: 46px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
  .dl-av-i { display: inline-flex; align-items: center; justify-content: center; background: #2f3a4a; color: #fff; font-weight: 800; font-size: 18px; }
  .dl-who-t { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .dl-who-t b { font-size: 16px; font-weight: 700; display: flex; align-items: center; gap: 5px; line-height: 1.2; min-width: 0; }
  .dl-tick { width: 16px; height: 16px; border-radius: 50%; background: #1d6ff2; color: #fff; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .dl-who-t small { display: flex; align-items: center; gap: 4px; font-size: 12.5px; color: #4b5260; line-height: 1.25; min-width: 0; }
  .dl-where span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dl-who-t small svg { flex-shrink: 0; }
  .dl-rep { color: #2b3038 !important; }
  .dl-rep svg { color: #16a34a; }
  .dl-reb { display: flex; align-items: center; gap: 4px; color: #e5232f; white-space: nowrap; }
  .dl-reb-rm { font-size: 17px; font-weight: 800; align-self: center; }
  .dl-reb strong { font-size: 38px; line-height: .95; font-weight: 800; letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
  .dl-reb-l { font-size: 13px; line-height: 1.05; font-weight: 700; color: #0f1115; margin-left: 3px; }
  .dl-reb-none { font-size: 14px; font-weight: 600; color: #9ca3af; }
  .dl-reb-up { font-size: 13px; font-weight: 700; color: #0f1115; margin-right: 4px; align-self: center; }
  .dl-vr { margin: -2px 0 0; }
  .dl-vr-btn { display: inline-flex; align-items: center; gap: 4px; min-height: 36px; padding: 0 2px; border: 0; background: none; color: #2b3038; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; }
  .dl-vr-btn svg { transition: transform .15s; }
  .dl-vr-btn svg.up { transform: rotate(180deg); }
  .dl-vr-t { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 13px; font-variant-numeric: tabular-nums; }
  .dl-vr-t th, .dl-vr-t td { padding: 8px 6px; text-align: right; border-top: 1px solid rgba(15,23,42,.08); vertical-align: top; }
  .dl-vr-t thead th { border-top: 0; padding-top: 2px; font-size: 11.5px; font-weight: 700; color: #6b7280; }
  .dl-vr-t th:first-child { text-align: left; padding-left: 0; }
  .dl-vr-t td:last-child, .dl-vr-t th:last-child { padding-right: 0; }
  .dl-vr-t tbody th { font-weight: 700; color: #0f1115; overflow-wrap: anywhere; }
  .dl-vr-t tbody th small { display: block; font-weight: 500; color: #6b7280; font-size: 11.5px; }
  .dl-vr-t td { white-space: nowrap; color: #0f1115; font-weight: 600; }
  .dl-vr-t td.reb { color: #c81e28; font-weight: 800; }
  .dl-vr-t td.no { color: #9ca3af; font-weight: 500; }
  .dl-det .dl-vr { margin-bottom: 16px; }
  .dl-det-up { font-size: 14px; font-weight: 700; color: #0f1115; align-self: center; }
  .dl-cmp-up { display: block; font-size: 11px; font-weight: 600; color: #6b7280; }
  .dl-gr { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .dl-gi { width: 38px; height: 38px; border-radius: 50%; background: #fff; box-shadow: 0 1px 6px rgba(15,23,42,.12); display: inline-flex; align-items: center; justify-content: center; color: #1f2430; flex-shrink: 0; }
  .dl-more { height: 34px; padding: 0 12px; border-radius: 999px; background: #f2f4f7; font-size: 13px; font-weight: 700; color: #2b3038; display: inline-flex; align-items: center; max-width: 100%; }
  .dl-units { margin: 0; font-size: 13px; font-weight: 700; color: #dc2626; }
  .dl-units-b { color: #dc2626 !important; }
  .dl-meta { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 13px; color: #4b5260; }
  .dl-meta span { display: inline-flex; align-items: center; gap: 5px; }
  .dl-meta b { font-weight: 700; color: #2b3038; white-space: nowrap; }
  .dl-o.top .dl-meta b { color: #e5232f; }
  .dl-wa { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 46px; padding: 0 12px; border-radius: 14px; text-decoration: none; font-size: 14.5px; font-weight: 700; color: #0f1115; box-shadow: 0 0 0 1.4px #1f2430; white-space: nowrap; min-width: 0; }
  .dl-wa span { overflow: hidden; text-overflow: ellipsis; }
  .dl-wa svg { flex-shrink: 0; }
  .dl-wa.solid { background: #e5232f; color: #fff; box-shadow: 0 6px 16px rgba(229,35,47,.35); }
  /* Details pop-up */
  .dl-det { max-height: 92vh; overflow-y: auto; position: relative; color: #0f1115; }
  .dl-grab { display: block; width: 42px; height: 5px; border-radius: 3px; background: #d5d8de; margin: -4px auto 12px; }
  .dl-det-h { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
  .dl-det-h .dl-who { flex: 1; min-width: 0; }
  .dl-det-h button { border: 0; background: #f2f4f7; width: 36px; height: 36px; border-radius: 50%; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .dl-det-reb { display: flex; align-items: baseline; gap: 8px; background: #fff0f1; border-radius: 16px; padding: 14px 16px; margin-bottom: 16px; color: #e5232f; }
  .dl-det-reb strong { font-size: 34px; font-weight: 800; letter-spacing: -.03em; line-height: 1; font-variant-numeric: tabular-nums; }
  .dl-det-reb span { font-size: 14px; font-weight: 700; color: #0f1115; }
  .dl-det-t { margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #6b7280; }
  .dl-det-g { list-style: none; margin: 0 0 16px; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .dl-det-g li { display: flex; align-items: center; gap: 10px; background: #f5f6f8; border-radius: 14px; padding: 8px 10px; font-size: 14px; font-weight: 600; line-height: 1.15; color: #0f1115; min-width: 0; }
  .dl-det-g .dl-gi { width: 34px; height: 34px; }
  .dl-det-o { margin: 0 0 16px; display: flex; gap: 8px; align-items: flex-start; background: #f5f6f8; border-radius: 14px; padding: 11px 12px; font-size: 14px; line-height: 1.35; color: #0f1115; }
  .dl-det-o svg { flex-shrink: 0; margin-top: 2px; }
  .dl-det-row { display: flex; justify-content: space-between; gap: 10px; padding: 12px 0; border-top: 1px solid rgba(15,23,42,.08); font-size: 14px; color: #4b5260; }
  .dl-det-row b { color: #0f1115; text-align: right; }
  .dl-det-n { margin: 4px 0 14px; font-size: 12.5px; line-height: 1.4; color: #6b7280; }
  .dl-det .dl-wa { width: 100%; height: 50px; }
  .dl-det-link { display: block; text-align: center; margin-top: 10px; font-size: 13.5px; font-weight: 600; color: #6b7280; text-decoration: none; }
  @media (min-width: 900px) {
    .dl-det-bg { align-items: center; }
    .dl-det { max-width: 560px; border-radius: 22px; padding: 22px; }
    .dl-grab { display: none; }
    .dl-det-g { grid-template-columns: 1fr 1fr 1fr; }
  }
  .dl-none { padding: 18px; font-size: 14px; color: #374151; margin-top: 16px; }
  .dl-none p { margin: 0 0 10px; }
  .dl-none button { border: 0; background: #0f1115; color: #fff; height: 38px; padding: 0 14px; border-radius: 10px; font: inherit; font-weight: 700; cursor: pointer; }
  .dl-remind { margin-top: var(--dl-gap); display: flex; gap: 12px; padding: var(--dl-pad); border-radius: 16px; background: #eef2fd; }
  .dl-remind-i { color: #1d4ed8; flex-shrink: 0; }
  .dl-remind b { display: block; font-size: 14.5px; font-weight: 700; margin-bottom: 4px; }
  .dl-remind p { margin: 4px 0 0; display: flex; gap: 6px; font-size: 13px; line-height: 1.4; color: #2b3038; }
  .dl-remind p svg { flex-shrink: 0; margin-top: 2px; }
  .dl-seeall { margin-top: 12px; display: inline-flex; align-items: center; gap: 4px; font-size: 13.5px; font-weight: 600; color: #0f1115; }

  /* Filter sheet */
  .dl-sheet-bg { position: fixed; inset: 0; z-index: 1000; background: rgba(15,17,21,.45); display: flex; align-items: flex-end; justify-content: center; }
  .dl-sheet { width: 100%; max-width: 520px; background: #fff; border-radius: 20px 20px 0 0; padding: 16px 18px calc(16px + env(safe-area-inset-bottom)); font-family: var(--xd-font-body, 'Outfit', system-ui); }
  .dl-sheet-h { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
  .dl-sheet-h b { font-size: 17px; }
  .dl-sheet-h button { border: 0; background: #f2f4f7; width: 36px; height: 36px; border-radius: 50%; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
  .dl-sheet-g { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .dl-sheet-g button { height: 50px; border: 0; border-radius: 12px; background: #f5f6f8; font: inherit; font-size: 14px; font-weight: 600; color: #0f1115; display: flex; align-items: center; gap: 10px; padding: 0 12px; cursor: pointer; text-align: left; }
  .dl-sheet-g button[aria-pressed="true"] { background: #fff; box-shadow: 0 0 0 2px #e5232f; }
  .dl-sheet-f { display: flex; gap: 10px; margin-top: 14px; }
  .dl-sheet-f button { flex: 1; height: 48px; border: 0; border-radius: 12px; background: #f2f4f7; font: inherit; font-weight: 700; cursor: pointer; }
  .dl-sheet-f .go { background: #e5232f; color: #fff; }

  .dl-empty { padding-top: 40px; padding-bottom: 40px; }
  .dl-empty h1 { font-size: 24px; margin: 0 0 8px; }
  .dl-empty p { color: #4b5260; margin: 0 0 14px; }
  .dl-empty .dl-models a { display: flex; flex-direction: column; align-items: stretch; margin-top: 0; }
  .dl-empty > a { display: flex; align-items: center; gap: 4px; font-weight: 700; color: #0f1115; margin-top: 8px; }

  @media (max-width: 360px) {
    .dl-reb strong { font-size: 32px; }
  }
  @media (min-width: 700px) {
    .dl-brands { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .dl-brands > :last-child:nth-child(odd) { grid-column: 1 / -1; }
    .dl-promo { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); min-height: 220px; }
    .dl-promo-t { padding: var(--dl-pad) 8px var(--dl-pad) var(--dl-pad); }
    .dl-promo-t b { font-size: 28px; }
    .dl-promo-car { margin: var(--dl-gap) 0; max-width: 400px; }
  }
  @media (min-width: 600px) {
    .dl-ban { background-position: center 62%; }
    .dl-ban::after { background: linear-gradient(90deg, rgba(255,255,255,.97) 0%, rgba(255,255,255,.84) 45%, rgba(255,255,255,.58) 80%), linear-gradient(180deg, transparent 55%, rgba(255,255,255,.75)); }
    .dl-ban-in { flex-direction: row; align-items: center; gap: 16px; padding-top: 50px; }
    .dl-ban-t { flex: 1 1 0; min-width: 0; column-gap: 10px; row-gap: 6px; }
    .dl-ban-mark { grid-row: 1; }
    .dl-ban-t.kick .dl-ban-mark { grid-row: 1; }
    .dl-ban-kick { grid-row: 1; }
    .dl-ban-h, .dl-ban-sub { grid-column: 1 / -1; }
    .dl-ban-h { margin-top: 4px; font-size: 36px; }
    .dl-ban-sub { font-size: 13.5px; }
    .dl-ban-car { flex: 0 1 50%; width: 50%; margin: 0 -8px 0 0; }
    .dl-stats { padding: 12px 2px; }
    .dl-stats { grid-template-columns: 1fr 1fr 1.15fr; }
    .dl-stats > * { flex-direction: row; text-align: left; gap: 7px; padding: 0 8px; }
    .dl-stats span { align-items: flex-start; }
    .dl-stats b { font-size: 14.5px; }
    .dl-stats small { font-size: 11.5px; }
    .dl-stats > * > svg { width: 24px; height: 24px; }
    .dl-stats > :first-child > svg { width: 26px; height: 26px; }
    .dl-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .dl-ask { grid-column: span var(--ask3, 1); }
  }
  @media (min-width: 900px) {
    .dl-hero { flex-direction: row; align-items: flex-end; justify-content: space-between; gap: 32px; }
    .dl-facts { flex: 0 0 auto; grid-auto-columns: auto; }
    .dl-facts > div { padding: 16px 26px; }
    .dl-facts dd { font-size: 30px; }
    .dl-steps { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .dl-mbody.one { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: var(--dl-gap); align-items: start; }
    .dl-mbody.one .dl-offers { grid-template-columns: minmax(0, 1fr); }
    
    .dl-bc { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); column-gap: 12px; }
    .dl-bc-name { font-size: 28px; }
    .dl-bc-car { height: auto; min-height: 124px; align-self: stretch; position: relative; }
    .dl-bc-car .dl-bc-img { position: absolute; inset: 0; }
    .dl-bc-reb strong { font-size: clamp(32px, 3.4vw, 46px); }
    .dl-bc-cta { flex: 0 0 auto; }
    .dl-models { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .dl-om { padding: 16px; }
    .dl-om > b { font-size: 17px; }
    .dl-om-reb strong { font-size: 28px; }
    .dl-ban-in { min-height: 312px; padding-top: 48px; padding-bottom: 24px; }
    .dl-ban-t { flex: 0 1 44%; }
    .dl-ban-h { font-size: 48px; }
    .dl-ban-t .bf2-emb { width: 56px; height: 56px; }
    .dl-ban-t .bf2-emb img { max-width: 40px; max-height: 34px; }
    .dl-ban-t .bf2-word { height: 22px; }
    /* Sized by the banner's HEIGHT, never its width: a width % grew taller than the 320px banner on
       every screen 1280px+ and cut the roof off (owner, 2026-12-15). Width follows from the photo's shape. */
    .dl-ban-car { position: absolute; right: 2%; bottom: 4px; height: calc(100% - 14px); width: auto; max-width: 56%; margin: 0; }
    .dl-ban-car.dl-cut { aspect-ratio: 1080 / 612; }
    .dl-ban-car:not(.dl-cut) { aspect-ratio: 4 / 3; }
    .dl-ban-car.dl-rot { left: 40%; right: auto; max-width: 42%; }
    .dl-rot-price { bottom: 12%; }
    .dl-rot img[data-slot="1"] { z-index: 2; opacity: 1; transform: translateX(78%) scale(.6); filter: saturate(.85) opacity(.92); }
    .dl-rot img[data-slot="2"] { z-index: 1; opacity: 1; transform: translateX(120%) scale(.38); filter: saturate(.7) opacity(.75); }
    .dl-rot img[data-slot="3"] { transform: translateX(150%) scale(.3); }
    .dl-rot img[data-slot="-1"] { transform: translateX(-60%) scale(1.05); }
    .dl-back { left: 20px; }
    .dl-stats > * { justify-content: center; }
    .dl-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .dl-ask { grid-column: span var(--ask4, 1); }
    /* A whole row to itself: one slim line across the page, not a tall centred block. */
    .dl-ask.row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; column-gap: var(--dl-pad); row-gap: 4px; align-items: center; text-align: left; padding: var(--dl-pad); }
    .dl-ask.row > svg { grid-area: 1 / 1 / 3 / 2; }
    .dl-ask.row > b { grid-area: 1 / 2; align-self: end; }
    .dl-ask.row > span { grid-area: 2 / 2; align-self: start; }
    .dl-ask.row > .dl-ask-btn { grid-area: 1 / 3 / 3 / 4; margin: 0; }
    .dl-mc { padding: 16px; }
    .dl-mc-reb { padding: 0; font-size: 13.5px; }
    .dl-mc-badge { top: 16px; left: 16px; height: 28px; padding: 0 10px; font-size: 13px; }
    .dl-mc-img { margin: 26px 0 4px; padding: 0; }
    .dl-mc > b { padding: 0; font-size: 21px; line-height: inherit; }
    .dl-mc-f { padding: 4px 0 0; }
    .dl-ask { padding: 16px 14px; gap: 6px; justify-content: flex-start; }
    .dl-ask-btn { margin-top: 6px; }
    .dl-ask > svg { width: 34px; height: 34px; }
    .dl-ask b { font-size: 16px; line-height: inherit; }
    .dl-ask > span { font-size: 13px; line-height: 1.4; }
    .dl-chips { margin: var(--dl-gap) 0 0; padding: 4px 2px 6px; }
    .dl-offers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .dl-cmp-bg { align-items: center; }
    .dl-cmp-sheet { border-radius: 22px; padding: 22px; width: auto; max-width: min(1000px, calc(100vw - 64px)); }
    .dl-cmp th, .dl-cmp td { min-width: 180px; }
    .dl-cmp .dl-cmp-l { min-width: 140px; max-width: 160px; }
    /* Several offers: the reminders sit side by side across the page instead of filling half of it. */
    .dl-mbody:not(.one) .dl-remind > div { display: grid; grid-template-columns: 1fr 1fr; column-gap: var(--dl-pad); align-content: start; }
    .dl-mbody:not(.one) .dl-remind b { grid-column: 1 / -1; }
  }
  /* Motion: a mouse gets a lift, the car moves forward and the arrow steps ahead; a finger gets a press. */
  .dl-om, .dl-mc, .dl-steps li, .dl-promo, .dl-o, .dl-ask { transition: transform .2s ease, box-shadow .2s ease; }
  .dl-bc-car, .dl-om-img, .dl-mc-img, .dl-promo-car, .dl-bc-cta, .dl-bc-cta svg, .dl-om-f svg, .dl-mc-f i, .dl-promo-btn, .dl-promo-btn svg, .dl-ask-btn, .dl-ask-btn svg, .dl-wa { transition: transform .25s ease, background-color .2s ease, color .2s ease; }
  .dl-bc-car { transform-origin: 50% 100%; }
  @media (hover: hover) {
    .dl-bc:hover, .dl-om:hover, .dl-mc:hover, .dl-promo:hover { transform: translateY(-3px); }
    .dl-bc:hover { box-shadow: 0 2px 4px rgba(15,23,42,.05), 0 28px 58px rgba(var(--bc-a),.2), inset 0 0 0 1px rgba(var(--bc-a),.35); }
    .dl-om:hover, .dl-promo:hover { box-shadow: 0 12px 32px rgba(15,23,42,.14), inset 0 0 0 1px rgba(220,38,38,.3); }
    .dl-mc:hover { box-shadow: 0 12px 32px rgba(15,23,42,.14), inset 0 0 0 1px rgba(220,38,38,.3); }
    .dl-mc.on:hover { box-shadow: 0 0 0 2px #e5232f, 0 12px 32px rgba(15,23,42,.14); }
    .dl-steps li:hover, .dl-ask:hover { transform: translateY(-3px); }
    .dl-steps li:hover { box-shadow: 0 12px 32px rgba(15,23,42,.14), inset 0 0 0 1px rgba(220,38,38,.3); }
    .dl-bc:hover .dl-bc-car { transform: scale(1.07) translateX(-4px); }
    .dl-om:hover .dl-om-img, .dl-mc:hover .dl-mc-img { transform: scale(1.07); }
    .dl-promo:hover .dl-promo-car { transform: scale(1.04) translateX(-10px); }
    .dl-bc:hover .dl-bc-cta, .dl-promo:hover .dl-promo-btn, .dl-ask-btn:hover { background: #dc2626; }
    .dl-bc:hover .dl-bc-cta svg, .dl-promo:hover .dl-promo-btn svg, .dl-ask-btn:hover svg { transform: translateX(4px); }
    .dl-om:hover .dl-om-f svg { transform: translateX(4px); color: #dc2626; }
    .dl-mc:hover .dl-mc-f i { background: #dc2626; color: #fff; transform: translateX(2px); }
    .dl-o:hover { transform: translateY(-3px); }
    .dl-o:not(.top):not(.picked):hover { box-shadow: 0 12px 32px rgba(15,23,42,.14), 0 0 0 1px rgba(220,38,38,.3); }
    .dl-wa:hover { transform: translateY(-1px); }
  }
  .dl-bc:active, .dl-om:active, .dl-mc:active, .dl-promo:active { transform: scale(.985); }
  @media (prefers-reduced-motion: reduce) {
    .dl-bc, .dl-om, .dl-mc, .dl-steps li, .dl-promo, .dl-o, .dl-ask, .dl-wa, .dl-bc-car, .dl-om-img, .dl-mc-img, .dl-promo-car, .dl-bc-cta svg, .dl-om-f svg, .dl-mc-f i, .dl-promo-btn svg, .dl-ask-btn svg { transition: none !important; transform: none !important; }
  }

  /* Cards are wide enough for the car to rise beside the brand name only from here. */
  @media (min-width: 1100px) {
    .dl-bc { grid-template-areas: "head car" "reb car" "gifts gifts" "foot foot"; }
    .dl-bc-car { min-height: 170px; }
  }
`;
