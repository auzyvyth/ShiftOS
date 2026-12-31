import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import { Car, Zap, ShieldCheck, MessageSquare, ChevronRight, Gift } from "lucide-react";
import { MY_STATES } from "../utils/locations";
import { supabase, publicClient } from "../supabaseClient";
import MarketplaceHeader from "../components/MarketplaceHeader";
import MarketplaceFooter from "../components/MarketplaceFooter";
import ContactGate from "../components/ContactGate";
import AdvisorSheet from "../components/offers/AdvisorSheet";
import CompareToggle from "../components/CompareToggle";
import useModelCards from "../hooks/useModelCards";
import NotFoundPage from "./NotFoundPage";
import { isSubdomain } from "../hooks/useTenant";
import { sellerWaUrl } from "../utils/sellerWhatsApp";
import { listingMessage, sellerCarLink, sellerPageLink } from "../utils/drevoLink";
import i18n, { loadLocale } from "../i18n/config";
import { useTranslation } from "react-i18next";
import { carSeoLang } from "../config/carSeoCopy";
import { replyTimeLabel } from "../utils/agentTrust";
import { trackEvent } from "../utils/analytics";
import { sanitizeState } from "../config/marketplaceConfig";
import { SITE_URL } from "../config/site";
import { cdnImg } from "../utils/img";
import { useModelColours } from "../hooks/useModelColours";
import { colourDot, colourPhoto, withColourPhoto } from "../utils/modelColours";
import { monthlyPayment, defaultEir, DEFAULT_LOAN_RATIO, DEFAULT_TENURE_YEARS } from "../utils/financing";
import { variantExtras } from "../utils/liveMaths";
import { useLiveOffers } from "../hooks/useLiveOffers";
import { offerPrice, offerWords, rebateFor } from "../utils/offerPrice";
import { urgencyWords, urgencyLine } from "../utils/offerUrgency";
import OfferUrgency from "../components/offers/OfferUrgency";
import OfferNote from "../components/offers/OfferNote";
import { malaysiaDate } from "../utils/myDay";
import { calcRoadTaxEst, calcInsuranceAnnual, estAnnualFuel } from "../utils/ownership";
import {
  PRICE_ZONES, rm, fmtDate, brandFromSlug, modelRows, newModelCopy, newModelPath, payWarning, zoneForState, modelDisplayName,
  readBuyerState, saveBuyerState, liveNewCarBrands, colourSwatch, modelFacts, modelLead,
} from "../utils/newCars";
import Select from '../components/popups/Select';
import SeoSections from "../components/newcar/SeoSections";
import { MODEL_PAGE_CSS } from "../components/newcar/modelPageStyle";
import { seoConfig, seoRows, seoContent, seoJsonLd, seoAlternates, seoPath, mergeAdvisors, advisorCard, dbModels } from "../utils/newCarSeo";

// /new-cars/:brand/:model -- NEWCAR-1, "the salesman is the product". Redesigned 2026-11-22
// (NEWCAR-PAGE, owner: "robotic and empty"): the car first (photos, colours, facts, price +
// monthly), then the variant the buyer wants and what it adds, what it costs a year, then the
// advisors. Every figure comes from new_car_models (price + specs) or the app's one formula for it
// (financing.js, ownership.js); nothing is typed for this page.
//
// The variant + colour the buyer picks ride into the advisor's lead (NEWCAR-PICK): WhatsApp goes
// through ContactGate (name, then the lead via /api/wa + /api/whatsapp-lead with the pick), and the
// message names the variant and colour. The advisor's lead card shows both (SalesmanPremium).
//
// A zone with no price says "Ask an advisor" -- never the Peninsular number. No phone numbers ship
// (CDP-3): WhatsApp goes through /api/wa. Each advisor links to THEIR CARD for this model
// (NEWCAR-STATS); a card visit is what the seller's dashboard counts as a view.
const SITE = SITE_URL;
const SHOWN = 5;

export default function NewCarModelPage() {
  const { t: tSite, i18n: i18nHook } = useTranslation();
  const { brand: bSlug, model: mSlug } = useParams();
  const brand = brandFromSlug(bSlug);
  // NEWCAR-SEO (config/newCarSeo.js): a model with an entry there has its own Malay and English
  // addresses, so the address decides the language and the BM/EN button moves between them.
  const seo = seoConfig(bSlug, mSlug);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const enUrl = pathname.startsWith("/en/");
  const siteLang = carSeoLang(i18nHook.language) === "ms" ? "ms" : "en";
  const lang = seo ? (enUrl ? "en" : "ms") : siteLang;
  const t = seo ? i18nHook.getFixedT(lang) : tSite;
  useEffect(() => { if (seo) loadLocale(lang); }, [seo, lang]);
  const langSeen = useRef(siteLang);
  useEffect(() => {
    if (siteLang === langSeen.current) return;
    langSeen.current = siteLang;
    if (seo) navigate(seoPath(seo, siteLang), { replace: true });
  }, [siteLang]); // eslint-disable-line react-hooks/exhaustive-deps
  const [rows, setRows] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [others, setOthers] = useState([]);
  const [advisors, setAdvisors] = useState(null);
  const [advError, setAdvError] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [offersOnly, setOffersOnly] = useState(false); // OFFERS-1: "With an offer" switch
  const [photoIdx, setPhotoIdx] = useState(0);
  const [pickedId, setPickedId] = useState(null);
  const [colour, setColour] = useState(null);
  const [gate, setGate] = useState(null); // the advisor whose WhatsApp was tapped
  const [askOpen, setAskOpen] = useState(false); // NEWCAR-CMP: "Tanya harga" -> every advisor with their rebate
  // The buyer's state ORDERS the advisors and picks the starting zone; it never hides anyone.
  const [params, setParams] = useSearchParams();
  const buyerState = sanitizeState(params.get("state") || "") || readBuyerState(MY_STATES);
  const [zone, setZone] = useState(() => zoneForState(buyerState));
  const pickState = (s) => {
    saveBuyerState(s);
    setZone(zoneForState(s));
    setParams(s ? { state: s } : {}, { replace: true });
  };

  useEffect(() => {
    if (!brand) return;
    let alive = true;
    supabase
      .from("new_car_models")
      .select("id, brand, model, variant, body_type, price_peninsular, price_sabah_sarawak, price_labuan, price_langkawi, effective_from, source_url, is_active, sort_order, specs")
      .eq("brand", brand)
      .eq("is_active", true)
      .order("sort_order").order("price_peninsular")
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setLoadError(true);
        else setRows(seo ? seoRows(seo, data) : modelRows(data, mSlug));
      });
    return () => { alive = false; };
  }, [brand, mSlug]);

  const model = rows?.[0]?.model || null;
  const modelCards = useModelCards(brand); // NEWCAR-CMP: the compare button
  const sourceModels = seo ? dbModels(seo) : [model];

  useEffect(() => {
    if (!brand || !model) return;
    let alive = true;
    Promise.all(sourceModels.map((m) => supabase.rpc("get_new_model_advisors", { p_brand: brand, p_model: m }))).then((res) => {
      if (!alive) return;
      if (res.some((r) => r.error)) { setAdvError(true); setAdvisors([]); }
      else setAdvisors(seo ? mergeAdvisors(res.map((r, i) => [sourceModels[i], r.data])) : res[0].data || []);
    });
    // The platform's photos for the model (console > New car prices), and the brand's other models.
    publicClient.from("new_car_model_media").select("images").eq("brand", brand).eq("model", model).maybeSingle()
      .then(({ data }) => { if (alive) setPhotos(Array.isArray(data?.images) ? data.images.filter(Boolean) : []); });
    publicClient.from("public_car_listings").select("brand,model,selling_price,images")
      .eq("is_model_card", true).eq("brand", brand).in("status", ["available", "reserved"]).limit(200)
      .then(({ data }) => {
        if (!alive) return;
        const b = liveNewCarBrands(data).find((x) => x.brand === brand);
        setOthers((b?.models || []).filter((m) => !sourceModels.includes(m.model)));
      });
    return () => { alive = false; };
  }, [brand, model]);

  const zoneCol = PRICE_ZONES.find((z) => z.key === zone)?.col || "price_peninsular";
  // The variants as the shared helpers want them: the price in the buyer's zone.
  const variants = useMemo(() => (rows || []).map((r) => ({
    model_id: r.id, variant: r.variant, price: r[zoneCol] != null ? Number(r[zoneCol]) : null, specs: r.specs || {}, bodyType: r.body_type || null,
  })), [rows, zoneCol]);
  const priced = variants.filter((v) => v.price != null).sort((a, b) => a.price - b.price);
  const picked = variants.find((v) => v.model_id === pickedId) || priced[0] || variants[0] || null;
  const paints = Array.isArray(picked?.specs?.colours) ? picked.specs.colours : [];
  const paint = paints.includes(colour) ? colour : paints[0] || null;
  // COLOUR-PHOTO (owner, 2026-12-08): a colour the buyer TAPPED that has its own photo (console > New car
  // prices) goes first in the gallery. The first colour is only pre-selected for the words, so an untouched
  // page keeps the model's cover photo (no swap after load).
  const colourRows = useModelColours(paints.length ? brand : null, model);
  const colourImg = colour && paint === colour ? colourPhoto(colourRows, paint) : null;
  const gallery = withColourPhoto(photos, colourImg);
  const stripRef = useRef(null);
  useEffect(() => {
    if (!colourImg) return;
    stripRef.current?.scrollTo({ left: 0 });
    setPhotoIdx(0);
  }, [colourImg]);

  // Advisors in the buyer's state first, then the chosen zone; the RPC already ranks verified +
  // fastest measured reply at the top within each group.
  const sorted = useMemo(() => {
    const list = advisors || [];
    const rank = (a) => (buyerState && a.state === buyerState ? 0 : a.price_zone === zone ? 1 : 2);
    return list.map((a, i) => [a, i]).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).map(([a]) => a);
  }, [advisors, zone, buyerState]);
  const nearCount = buyerState ? sorted.filter((a) => a.state === buyerState).length : 0;
  // OFFERS-1 (IDEA-64): each advisor's own offer for THIS model (typed by them, with an end date).
  // Never ranked "best": offers are the advisor's own claim. Advisors with one go first inside each Near group.
  // OFFER-PRICE (owner 2026-12-21): get_new_model_advisors carries no offer fields, so this block never showed.
  // The offer now comes from get_deals (hooks/useLiveOffers.js), matched by the advisor's card for this model.
  const liveOffers = useLiveOffers(!!advisors?.length);
  // The advisor's card for the variant picked (a search-ready page can cover two database models).
  const cardOf = (a) => (seo ? advisorCard(a, picked?.dbModel) : a?.card_id) || null;
  const offerOf = (a) => (cardOf(a) ? liveOffers.get(String(cardOf(a))) || null : null);
  const offerCount = sorted.filter((a) => offerOf(a)).length;
  const shown = useMemo(() => {
    const near = (a) => (buyerState && a.state === buyerState ? 0 : a.price_zone === zone ? 1 : 2);
    const withFirst = sorted.map((a, i) => [a, i])
      .sort((x, y) => near(x[0]) - near(y[0]) || (offerOf(x[0]) ? 0 : 1) - (offerOf(y[0]) ? 0 : 1) || x[1] - y[1])
      .map(([a]) => a);
    return offersOnly ? withFirst.filter((a) => offerOf(a)) : (offerCount ? withFirst : sorted);
  }, [sorted, offersOnly, offerCount, buyerState, zone, liveOffers, picked?.dbModel]); // eslint-disable-line react-hooks/exhaustive-deps
  const stateChips = useMemo(() => {
    const seen = [...new Set((advisors || []).map((a) => a.state).filter(Boolean))];
    return [...new Set([buyerState, ...seen].filter(Boolean))].slice(0, 4);
  }, [advisors, buyerState]);

  useEffect(() => {
    if (!brand || !model) return;
    trackEvent(supabase, "page_view", { metadata: { source: "new_model_page", model: `${modelDisplayName(brand, model)}` } });
  }, [brand, model]);

  if (isSubdomain()) return <Navigate to="/cars" replace />;
  if (!brand || (rows && rows.length === 0)) return <NotFoundPage />;
  // Only search-ready models have an English address.
  if (!seo && enUrl) return <Navigate to={newModelPath(brand, mSlug)} replace />;

  const content = seo && model ? seoContent(seo, rows, lang) : null;
  const copy = content || (model ? newModelCopy(brand, model, rows, lang) : null);
  const canonical = model ? `${SITE}${seo ? seoPath(seo, lang) : newModelPath(brand, model)}` : null;
  // A search-ready page says when its figures were checked instead.
  const latest = seo ? "" : rows?.reduce((d, r) => (r.effective_from > d ? r.effective_from : d), "") || "";
  const related = seo ? seo.related.filter((m) => others.some((o) => o.model === m)) : [];
  const zoneLabel = PRICE_ZONES.find((z) => z.key === zone)?.label || "Peninsular";

  // The monthly: 10% down, 7 years, the new Proton/Perodua rate where it applies (the Live
  // presenter and the page budget finder use the same rates), else the standard one.
  const rate = defaultEir({ condition: "new", brand }); // RATE-ONE
  const monthlyOf = (p) => (p ? Math.round(monthlyPayment(p * DEFAULT_LOAN_RATIO, rate, DEFAULT_TENURE_YEARS * 12)) : null);
  const price = picked?.price ?? null;
  // OFFER-PRICE: beside the list price, the highest rebate an advisor in THIS price zone gives on the picked
  // variant, and the price after it. Only same-zone advisors: their rebate is off this zone's list price.
  // OFFER-FROM (owner 2026-12-21): the box names the advisor whose offer it is ("Daripada <name>", linking to their page),
  // so a buyer does not read it as every advisor's price.
  const zoneDeal = sorted.filter((a) => a.price_zone === zone)
    .map((a) => { const d = offerPrice(offerOf(a), picked?.model_id, price); return d ? { ...d, a } : null; }).filter(Boolean)
    .sort((x, y) => y.rebate - x.rebate)[0] || null;
  const zoneWords = offerWords(zoneDeal, lang);
  const monthly = monthlyOf(price);
  const extras = picked ? variantExtras(variants, picked, 5) : { items: [] };
  const below = extras.over ? priced.find((v) => v.variant === extras.over) : null;
  const diff = below && price ? price - below.price : null;
  const facts = modelFacts(picked?.specs, lang);
  const lead = modelLead(picked?.specs, priced[0]?.price, lang);

  // A year of running it, from the app's one formula for each (estimates, labelled so).
  const cc = Number(picked?.specs?.engine_cc) || null;
  const roadTax = cc ? calcRoadTaxEst(cc, picked?.bodyType) : null;
  const insurance = cc && price ? calcInsuranceAnnual(price, cc, buyerState) : null;
  const fuel = cc ? estAnnualFuel({ engine_cc: cc, fuel_type: picked?.specs?.fuel || "petrol" }) : null;
  const pickName = [brand, model, picked?.variant].filter(Boolean).join(" ");

  const waFor = (a) => (a.has_whatsapp
    ? sellerWaUrl({
      slug: a.slug,
      car: cardOf(a) || undefined,
      // WA-LINK-2: the one listing template (src/utils/drevoLink.js): this advisor's card for the model.
      text: listingMessage({
        to: (a.full_name || "").split(" ")[0],
        car: { id: cardOf(a) || undefined, brand, model, condition: "new", is_model_card: true },
        variant: picked?.variant, colour: paint, price, lang: seo ? lang : i18n.language,
        link: cardOf(a) ? sellerCarLink({ id: cardOf(a) }, a.slug) : sellerPageLink(a.slug),
      }),
    })
    : null);
  const tapWa = (a) => {
    trackEvent(supabase, "whatsapp_click", {
      car_id: cardOf(a) || undefined, salesman_slug: a.slug,
      metadata: { source: "new_model_page", model: `${modelDisplayName(brand, model)}`, variant: picked?.variant || null, colour: paint },
    });
  };
  const list = showAll ? shown : shown.slice(0, SHOWN);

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
          <meta property="og:locale" content={lang === "ms" ? "ms_MY" : "en_MY"} />
          <html lang={lang} />
          {content && seoAlternates(seo, SITE).map((a) => <link key={a.lang} rel="alternate" hrefLang={a.lang} href={a.href} />)}
          {content && seoJsonLd(seo, content, rows, SITE, photos[0]).map((o) => (
            <script key={o["@type"]} type="application/ld+json">{JSON.stringify(o).replace(/</g, "\\u003c")}</script>
          ))}
        </Helmet>
      )}
      <style>{MODEL_PAGE_CSS}</style>
      <MarketplaceHeader />
      <main className="ncm">
        {loadError ? (
          <p className="ncm-wrap ncm-msg">{t("nc.loadFail")}</p>
        ) : !copy ? (
          <p className="ncm-wrap ncm-msg">{t("nc.loading")}</p>
        ) : (
          <div className="ncm-wrap">
            <nav className="ncm-crumb" aria-label={t("nc.crumb")}>
              <Link to="/">{t("nc.newCars")}</Link> <span>›</span> <span>{brand}</span> <span>›</span> <b>{model}</b>
            </nav>
            <div className="ncm-grid">
              {/* Photos */}
              <section className="ncm-gal-wrap">
                <div className="ncm-gal">
                  {gallery.length ? (
                    <div className="ncm-strip" ref={stripRef} onScroll={(e) => {
                      const el = e.currentTarget;
                      setPhotoIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
                    }}>
                      {gallery.map((src, i) => (
                        <img key={src} src={cdnImg(src, 960, 75)} alt={`${modelDisplayName(brand, model)}${!i && colourImg ? ` in ${paint}` : i ? ` photo ${i + 1}` : ""}`}
                          loading={i ? "lazy" : "eager"} decoding="async" />
                      ))}
                    </div>
                  ) : (
                    <div className="ncm-nophoto"><Car size={56} strokeWidth={1.3} /></div>
                  )}
                  <span className="ncm-tag">{t("nc.official")}</span>
                  {gallery.length > 1 && <span className="ncm-cnt">{photoIdx + 1} / {gallery.length}</span>}
                </div>
                {paints.length > 0 && (
                  <div className="ncm-paints" role="group" aria-label={t("nc.colour")}>
                    {paints.map((p) => (
                      <button key={p} type="button" aria-pressed={p === paint} title={p} aria-label={p}
                        onClick={() => setColour(p)} style={{ background: colourDot(colourRows, p, colourSwatch(p)) }} />
                    ))}
                    <span>{paint}</span>
                  </div>
                )}
              </section>

              {/* Right column on desktop: name + price, then the advisors (display: contents on a phone). */}
              <div className="ncm-side">
              <section className="ncm-head">
                <p className="ncm-ey">{t("nc.newCar")} · {brand}</p>
                <h1 className="ncm-h1">{content ? content.h1 : `${brand} ${model}`}</h1>
                {lead && <p className="ncm-lead">{lead}</p>}
                <div className="ncm-price">
                  <div className="ncm-big">
                    <span className="xd-crimson-text">{price ? rm(price) : t("nc.askAdvisor")}</span>
                    {picked?.variant && <small>{picked.variant}</small>}
                  </div>
                  {monthly && (
                    <p className="ncm-mo">{t("nc.or")} <b>RM {monthly.toLocaleString("en-MY")}{t("nc.perMo")}</b> · {t("nc.terms", { down: Math.round((1 - DEFAULT_LOAN_RATIO) * 100), yrs: DEFAULT_TENURE_YEARS, rate })}</p>
                  )}
                  {zoneWords && (
                    <div className="ncm-deal">
                      <b>{zoneWords.rebate}</b>
                      {zoneWords.net && <span>{zoneWords.net}</span>}
                      {zoneDeal?.a?.slug && <span className="ncm-deal-from">{t("nc.offerFrom")} <Link to={`/s/${encodeURIComponent(zoneDeal.a.slug)}`}>{zoneDeal.a.full_name}</Link></span>}
                      <small>{t("nc.offerOthers")}</small>
                    </div>
                  )}
                  {sorted.length > 0 && (
                    <button type="button" className="ncm-ask-price xd-crimson-fill" onClick={() => setAskOpen(true)}>{t("nc.askPrice")}</button>
                  )}
                  <CompareToggle ids={modelCards?.get(picked?.dbModel || model)} name={modelDisplayName(brand, model)}
                    className="ncm-cmp" label={{ on: t("nc.inCompare"), off: t("nc.addCompare") }} />
                  <div className="ncm-zone">
                    {t("nc.pricesFor")}{" "}
                    <label className="ncm-zone-pick">
                      {zoneLabel}
                      <Select value={zone} onChange={(e) => setZone(e.target.value)} aria-label={t("nc.region")}>
                        {PRICE_ZONES.map((z) => <option key={z.key} value={z.key}>{z.label}</option>)}
                      </Select>
                    </label>
                    {" "}· {t("nc.samePrice")}{offerCount > 0 ? t("nc.offersDiffer") : ""}
                  </div>
                </div>
                {facts.length > 0 && (
                  <div className="ncm-facts">
                    {facts.map((f) => <div key={f.label}><b>{f.value}</b><span>{f.label}</span></div>)}
                  </div>
                )}
              </section>

              {/* Advisors */}
              <section className="ncm-advs" id="advisors">
                <h2 className="ncm-h2">{t("nc.advisorsH")} {sorted.length > 0 && <small>{buyerState && nearCount ? t("nc.nIn", { n: nearCount, state: buyerState }) : sorted.length}</small>}</h2>
                {sorted.length > 0 && (
                  <div className="ncm-states" role="group" aria-label={t("nc.near")}>
                    {stateChips.map((s) => (
                      <button key={s} type="button" aria-pressed={s === buyerState} onClick={() => pickState(s)}>{s}</button>
                    ))}
                    <label className={`ncm-states-more${buyerState && !stateChips.includes(buyerState) ? " on" : ""}`}>
                      {buyerState ? t("nc.otherState") : t("nc.pickState")}
                      <Select value={buyerState} onChange={(e) => pickState(e.target.value)} aria-label={t("nc.yourState")}>
                        <option value="">{t("nc.anyState")}</option>
                        {MY_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </Select>
                    </label>
                  </div>
                )}
                {offerCount > 0 && (
                  <div className="ncm-offsw" role="group" aria-label={t("nc.offers")}>
                    <button type="button" aria-pressed={!offersOnly} onClick={() => setOffersOnly(false)}>{t("nc.all")} <b>{sorted.length}</b></button>
                    <button type="button" aria-pressed={offersOnly} onClick={() => setOffersOnly(true)}><Gift size={14} /> {t("nc.withOffer")} <b>{offerCount}</b></button>
                  </div>
                )}
                {buyerState && sorted.length > 0 && nearCount === 0 && <p className="ncm-note">{t("nc.noneIn", { state: buyerState })}</p>}
                {advisors === null ? (
                  <p className="ncm-note">{t("nc.loadingAdv")}</p>
                ) : sorted.length === 0 ? (
                  <div className="ncm-card ncm-empty">
                    <p>{advError ? t("nc.advFail") : t("nc.noAdvisor", { name: modelDisplayName(brand, model) })}</p>
                    {!advError && <p>{t("nc.sellBrand", { brand })} <Link to="/for-salesmen">{t("nc.putPage")}</Link>.</p>}
                  </div>
                ) : (
                  <>
                    <div className="ncm-alist">
                      {list.map((a) => {
                        const reply = replyTimeLabel({ median_minutes: a.reply_median_minutes, samples: a.reply_samples }, lang);
                        const where = [...new Set([a.city, a.state].map((x) => (x || "").trim()).filter(Boolean))].join(", ");
                        const to = `/s/${a.slug}`;
                        const wa = waFor(a);
                        const openCard = () => {
                          if (cardOf(a)) trackEvent(supabase, "card_click", { car_id: cardOf(a), salesman_slug: a.slug, metadata: { source: "new_model_page" } });
                        };
                        return (
                          <div key={a.slug} className="ncm-card ncm-a">
                            <div className="ncm-a-row">
                            <Link to={to} onClick={openCard} className="ncm-a-top">
                              {a.avatar_url
                                ? <img src={a.avatar_url} alt="" className="ncm-av" loading="lazy" />
                                : <span className="ncm-av ncm-av-i" aria-hidden="true">{(a.full_name || "A")[0].toUpperCase()}</span>}
                              <span className="ncm-a-who">
                                <span className="ncm-name">{a.full_name}{a.is_verified && <ShieldCheck size={14} className="ncm-tick" aria-label={t("nc.verified")} />}</span>
                                <span className="ncm-sub">{where || t("nc.noLoc")}</span>
                                {reply && <span className="ncm-fact"><Zap size={11} /> {reply}</span>}
                              </span>
                            </Link>
                            {wa && (
                              <button type="button" className="ncm-wa"
                                aria-label={t("nc.waAbout", { name: a.full_name, car: pickName })}
                                onClick={() => { tapWa(a); setGate(a); }}>
                                <WaMark /> <span>WhatsApp</span>
                              </button>
                            )}
                            </div>
                            {offerCount > 0 && (offerOf(a) ? (() => {
                              // This advisor's offer on the picked variant: the rebate, the price after it (only
                              // when the advisor prices in the zone shown), and their gifts or own line.
                              const off = offerOf(a);
                              const w = offerWords(offerPrice(off, picked?.model_id, a.price_zone === zone ? price : null), lang);
                              const top = !w && rebateFor(off) > 0 ? offerWords({ rebate: rebateFor(off), net: null }, lang) : null;
                              const gifts = (off.gifts || []).length;
                              const extra = [gifts ? t("nc.nGifts", { count: gifts }) : "", off.other || ""].filter(Boolean).join(" · ");
                              // OFFER-UNITS: the advisor's units left and a close end date, red text (utils/offerUrgency.js).
                              const urgent = urgencyLine(urgencyWords(off, malaysiaDate(), lang));
                              return (
                                <div className="ncm-off">
                                  <Gift size={16} className="ncm-off-i" aria-hidden="true" />
                                  <span className="ncm-off-t">
                                    {urgent && <OfferUrgency offer={off} today={malaysiaDate()} lang={lang} style={{ marginBottom: 4 }} />}
                                    <b>{(w || top)?.rebate || extra}</b>
                                    {w?.net && <span className="ncm-off-n">{w.net}</span>}
                                    {top && picked?.variant && <span className="ncm-off-n">{t("nc.otherVariants", { variant: picked.variant })}</span>}
                                    <small>{(w || top) && extra ? `${extra} · ` : ""}{t("nc.until")} {fmtDate(off.until, lang)}</small>
                                    <OfferNote until={off.until} lang={lang} />
                                  </span>
                                </div>
                              );
                            })() : (
                              <p className="ncm-off-none">{t("nc.noOffer")}</p>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                    {shown.length > SHOWN && !showAll && (
                      <button type="button" className="ncm-more" onClick={() => setShowAll(true)}>{t("nc.seeAll", { n: shown.length })} <ChevronRight size={14} /></button>
                    )}
                    {offerCount > 0 && <p className="ncm-note">{t("nc.offerNote")}</p>}
                  </>
                )}
                <Link to={`/find-me?condition=new&brand=${encodeURIComponent(brand || "")}${model ? `&model=${encodeURIComponent(model)}` : ""}`} className="ncm-ask"><MessageSquare size={16} /> {t("nc.askMany")} <small>· {t("nc.theyReply")}</small></Link>
                <div className="ncm-safe"><ShieldCheck size={18} /><p>{payWarning(brand, lang)}</p></div>
              </section>

              </div>

              {/* Variants */}
              <section className="ncm-var">
                <h2 className="ncm-h2">{t("nc.pickVariant")}</h2>
                <div className="ncm-vchips" role="group" aria-label={t("nc.variant")}>
                  {variants.map((v) => (
                    <button key={v.model_id} type="button" aria-pressed={v.model_id === picked?.model_id}
                      onClick={() => setPickedId(v.model_id)}>
                      {v.variant}<small>{v.price != null ? rm(v.price) : t("nc.ask")}</small>
                    </button>
                  ))}
                </div>
                {extras.items.length > 0 && (
                  <div className="ncm-adds">
                    <p>
                      {extras.over ? t("nc.addsOver", { v: picked.variant, over: extras.over }) : t("nc.comesWith", { v: picked.variant })}
                      {diff > 0 && monthly && below ? ` · +${rm(diff)} (${t("nc.about")} RM ${(monthly - monthlyOf(below.price)).toLocaleString("en-MY")}${t("nc.perMo")})` : ""}
                    </p>
                    <ul>
                      {extras.seats && <li>{extras.seats} {t("nc.seats")}</li>}
                      {extras.items.map((x) => <li key={x}>{x}</li>)}
                    </ul>
                  </div>
                )}
                <p className="ncm-note">
                  {t(seo?.basis === "retail" ? "nc.basisRetail" : "nc.basis", { brand })}{latest ? t("nc.latest", { date: fmtDate(latest, lang) }) : ""}. {t("nc.basis2")}
                </p>
              </section>

              {/* A year of running it */}
              {(roadTax || insurance || fuel) && (
                <section className="ncm-cost">
                  <h2 className="ncm-h2">{t("nc.yearCost")} <small>{t("nc.estimate")}</small></h2>
                  <div className="ncm-card ncm-costs">
                    {roadTax != null && <div><span>{t("nc.roadTax")}</span><b>{rm(roadTax)}</b></div>}
                    {insurance != null && <div><span>{t("nc.insurance")}<small>{t("nc.insNote")}</small></span><b>{t("nc.about")} {rm(Math.round(insurance / 10) * 10)}</b></div>}
                    {fuel && <div><span>{t("nc.petrol")}<small>{t("nc.petrolNote")}</small></span><b>{t("nc.about")} {rm(Math.round(fuel.rm / 10) * 10)}</b></div>}
                  </div>
                  <p className="ncm-note">{t("nc.costNote")}</p>
                </section>
              )}

              {content && <SeoSections content={content} brand={brand} related={related} />}

              {/* The brand's other models */}
              {others.length > 0 && (
                <section className="ncm-other">
                  <h2 className="ncm-h2">{t("nc.otherNew", { brand })}</h2>
                  <div className="ncm-orow">
                    {others.map((m) => (
                      <Link key={m.model} to={newModelPath(brand, m.model)} className="ncm-oc">
                        <span className="ncm-oimg" style={m.photo ? { backgroundImage: `url("${cdnImg(m.photo, 300, 65)}")` } : undefined}>{!m.photo && <Car size={26} strokeWidth={1.4} />}</span>
                        <span className="ncm-on">{m.model}</span>
                        <span className="ncm-op xd-crimson-text">{m.from ? rm(m.from) : t("nc.seePrices")}</span>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </div>
            <p className="ncm-foot"><Link to="/showroom">{t("nc.browseUsed")}</Link></p>
          </div>
        )}
        {sorted.length > 0 && (
          <div className="ncm-sticky">
            <a href="#advisors"><WaMark /> {offerCount > 0 ? t("nc.stickyOffers", { n: offerCount, advisors: sorted.length }) : t("nc.stickyAsk", { n: sorted.length })}</a>
          </div>
        )}
      </main>
      <MarketplaceFooter />
      {askOpen && (
        <AdvisorSheet brand={brand} model={picked?.dbModel || model} variant={picked?.variant} variantId={picked?.model_id}
          price={price} colour={paint} source="new_model_page" onClose={() => setAskOpen(false)} />
      )}
      <ContactGate
        open={!!gate}
        onClose={() => setGate(null)}
        waUrl={gate ? waFor(gate) : null}
        carId={cardOf(gate)}
        carName={`${pickName}${paint ? ` in ${paint}` : ""}`}
        pick={picked ? { variantId: picked.model_id, colour: paint } : null}
      />
    </>
  );
}

// The WhatsApp mark: green on a neutral key, so the price stays the page's one colour.
function WaMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" />
      <path fill="#fff" d="M16.5 14.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.2-1.2-.2-.2-.4-.3z" />
    </svg>
  );
}
