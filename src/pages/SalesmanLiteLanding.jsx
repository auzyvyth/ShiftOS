import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n from "../i18n/config";
import { getChosenLang, normalizeLang } from "../i18n/langPrefs";
import { Helmet } from "react-helmet";
import { motion, useReducedMotion } from "framer-motion";
import { supabase } from "../supabaseClient";
import { roundSellers, roundCars } from "../utils/sellerProof";
import useSellerProof from "../hooks/useSellerProof";
import { trackPageView } from "../utils/analytics";
import { ArrowRight, MessageCircle, ChevronDown, Languages } from "lucide-react";
import MarketplaceHeader from "../components/MarketplaceHeader";
import MarketplaceFooter from "../components/MarketplaceFooter";
import PricingCards from "../components/pricing/PricingCards";
import { salesmanPricingCards, PRICING_FEATURES_LABEL } from "../utils/plans";
import LiveDemo from "../components/salesmanLanding/LiveDemo";
import { HeroReel, FeatureReels } from "../components/salesmanLanding/Reels";
import { FeedbackShots, FEEDBACK_CSS } from "../components/salesmanLanding/FeedbackShots";
import { OPS_WHATSAPP } from "../utils/planConfig";
import { isGoogleBlockedBrowser } from "../utils/installPrompt";
import { trackEvent } from "../utils/analytics";
import { OG_IMAGES } from "../config/ogImages";
import SectionBoundary from "../components/SectionBoundary";
import {
  CANON, SEO_KEYWORDS, SOFTWARE_LD, FAQ_LD, FAQ_LD_EN, webpageLd,
  DEFAULT_LANG, LANG_KEY, LANDING_COPY, landingCopy,
} from "../config/salesmanLandingCopy";

const ApexSections = lazy(() => import("../components/salesmanLanding/apex/ApexSections"));

// /for-salesmen. One story, in this order (owner, 2026-12-28: "cluttered, it
// doesn't tell a story"): 1 opening, 2 three jobs shown moving (Reels.jsx),
// 3 try the calculator (LiveDemo.jsx), 4 proof (live counts + real screenshots),
// 5 Apex (apex/), 6 prices, 7 five questions and one button. Before adding a
// section, check it says something none of these already say. Few words: the
// pictures do the talking, and the long copy lives on for the crawler
// (api/og.js). Every claim must match what the product does, see the fact list
// at the top of salesmanLandingCopy.js. Malay first (owner, 2026-10-13): every
// visible string comes from landingCopy(lang).
// Reads: seller counts (useSellerProof), live cars (LiveDemo). Writes: page view
// and WhatsApp click analytics events.

// The page follows the site-wide BM | EN choice (I18N, 2026-12-03): the header
// toggle and this page's own button are the same switch. A visitor who picked a
// language on THIS page before (the old per-page key) and never used the header
// toggle keeps it, once.
function adoptOldPageChoice() {
  try {
    if (getChosenLang()) return;
    const v = window.localStorage.getItem(LANG_KEY);
    if (v && LANDING_COPY[v]) i18n.changeLanguage(v);
  } catch { /* storage blocked: the site default (Malay) stands */ }
}

// ─── Scroll-reveal (restrained on purpose — see DESIGN.md: no ambient/looping
// decoration). One-shot fade+rise per section, staggered per grid item, so
// the page's existing light/dark section rhythm reads as a felt cadence
// instead of everything just appearing. Honors prefers-reduced-motion.
const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};
const PREMIUM_SIGNUP = "/salesman-onboarding/premium";
const LITE_SIGNUP = "/salesman-onboarding/lite";

// The five questions shown first; the rest open behind one button (all stay in
// the FAQPage JSON-LD). Positions in the copy file's list, same in BM and EN:
// monthly or one-off, after the trial, is Spark free, only a calculator, Live.
const FAQ_FIRST = [0, 5, 7, 1, 4];
function Faq({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="sll-faq">
      <button className="sll-faq-q" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>{q}</span>
        <ChevronDown size={18} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s", flexShrink: 0 }} />
      </button>
      {open && <p className="sll-faq-a">{a}</p>}
    </div>
  );
}

// SELLER-PROOF band number: rolls 0 -> end once, when it is first on screen. Reduced motion or
// no IntersectionObserver = the final number at once. Counts only; the words come from the copy file.
function ProofCount({ end, reduce, plus = false }) {
  const ref = useRef(null);
  const [val, setVal] = useState(reduce ? end : 0);
  useEffect(() => {
    if (reduce || typeof IntersectionObserver === "undefined") { setVal(end); return undefined; }
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (now) => {
        // a frame's timestamp can be earlier than t0, which counted below zero
        const p = Math.min(Math.max(now - t0, 0) / 1400, 1);
        setVal(Math.round(end * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [end, reduce]);
  return <b className="sll-proof-n" ref={ref}>{val}{plus ? '+' : ''}</b>;
}

export default function SalesmanLiteLanding() {
  const reduceMotion = useReducedMotion();
  const { i18n: i18nHook } = useTranslation();
  const lang = LANDING_COPY[normalizeLang(i18nHook.language)] ? normalizeLang(i18nHook.language) : DEFAULT_LANG;
  useEffect(adoptOldPageChoice, []);
  const t = landingCopy(lang);
  // Inside TikTok / Instagram / Facebook's own browser the signup cannot be
  // finished (Google sign-in blocked, the confirm email opens elsewhere), so
  // every signup button becomes a WhatsApp chat with the owner instead.
  // Threads is not on this list: sign-up works there (utils/inAppBrowser.js).
  const [inApp] = useState(isGoogleBlockedBrowser);
  const waHref = `https://wa.me/${OPS_WHATSAPP}?text=${encodeURIComponent(t.inApp.waText)}`;
  // A tap on Drevo's own WhatsApp, so no seller is credited even when the visit came with a ?ref=.
  // The type has to be in lib/analyticsEvent.js AND the table's CHECK (migration 20270119a).
  const onWa = (where) => () => trackEvent(supabase, "landing_whatsapp_click", { salesman_slug: null, dealer_id: null, metadata: { source: "for_salesmen", where } });
  // Called as a function, not rendered as <Cta/>: a component declared in here
  // would be a new type every render.
  const cta = (to, className, label, where, iconSize = 18) => (inApp
    ? <a href={waHref} target="_blank" rel="noopener noreferrer" className={className} onClick={onWa(where)}>
        <MessageCircle size={iconSize} /> {t.inApp.cta}
      </a>
    : <Link to={to} className={className}>{label} <ArrowRight size={iconSize} /></Link>);
  const s = t.short;
  const switchLang = () => { i18n.changeLanguage(t.switchTo); };
  const reveal = reduceMotion
    ? {}
    : { initial: "hidden", whileInView: "show", viewport: { once: true, amount: 0.2 } };

  useEffect(() => trackPageView(supabase, "/for-salesmen", "landing_page_view"), []);

  const [faqAll, setFaqAll] = useState(false);
  const faqs = [...FAQ_FIRST.map((i) => t.faq.items[i]), ...t.faq.items.filter((_, i) => !FAQ_FIRST.includes(i))].filter(Boolean);
  const proof = useSellerProof(); // SELLER-PROOF: live counts, null until loaded
  const heroRef = useRef(null);
  const pricingRef = useRef(null);
  const apexRef = useRef(null); // the Drive trial button stays off the Apex sections
  const finalRef = useRef(null);
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const seen = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target, e.isIntersecting));
      const hero = seen.get(heroRef.current);
      const end = seen.get(apexRef.current) || seen.get(pricingRef.current) || seen.get(finalRef.current);
      setSticky(hero === false && !end);
    });
    [heroRef, apexRef, pricingRef, finalRef].forEach((r) => r.current && io.observe(r.current));
    return () => io.disconnect();
  }, []);

  return (
    <>
      <Helmet>
        <html lang={t.htmlLang} />
        <title>{t.seoTitle}</title>
        <meta name="description" content={t.seoDesc} />
        <meta name="keywords" content={SEO_KEYWORDS} />
        <link rel="canonical" href={CANON} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={t.seoTitle} />
        <meta property="og:description" content={t.seoDesc} />
        <meta property="og:url" content={CANON} />
        <meta property="og:site_name" content="Drevo" />
        <meta property="og:image" content={OG_IMAGES.salesmen} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={t.seoTitle} />
        <meta name="twitter:description" content={t.seoDesc} />
        <script type="application/ld+json">{JSON.stringify(webpageLd(lang))}</script>
        <script type="application/ld+json">{JSON.stringify(SOFTWARE_LD)}</script>
        <script type="application/ld+json">{JSON.stringify(lang === "en" ? FAQ_LD_EN : FAQ_LD)}</script>
      </Helmet>

      <style>{CSS + FEEDBACK_CSS}</style>
      {/* This is a salesman-recruitment page, not the buyer marketplace — the
          global announcement bar carries buyer-facing copy ("Buy your next
          car, safely...") that's out of place here. */}
      <MarketplaceHeader hideAnnouncement />

      <main className="sll" lang={t.htmlLang}>
        {/* ── 1. Opening: the seller's own mess, then the fix (Reels.jsx). On a
            phone the animation sits right under the headline. One button. ── */}
        <section className="sll-hero" ref={heroRef}>
          <div className="sll-wrap sll-langbar">
            <button type="button" className="sll-lang" onClick={switchLang} lang={t.switchTo}>
              <Languages size={14} /> {t.switchLabel}
            </button>
          </div>
          <div className="sll-wrap sll-hero-inner">
            {/* "untuk salesman kereta" sits INSIDE the h1: it is the search term. */}
            <h1 className="sll-h1">
              <span className="sll-sub">{s.offer.sub}</span>
              {s.offer.h1a} <span className="sll-red">{s.offer.h1b}</span>
            </h1>
            <div className="sll-hero-reel"><HeroReel copy={s.reels} /></div>
            <div className="sll-hero-body">
              <div className="sll-hero-cta">
                {cta(PREMIUM_SIGNUP, "sll-btn sll-btn-red sll-btn-lg", s.offer.cta, "hero")}
                <p className="sll-hero-bill">{inApp ? t.inApp.note : s.offer.note}</p>
              </div>
            </div>
          </div>
        </section>

        {/* ── 2. The three jobs, shown working (Reels.jsx) ── */}
        <section className="sll-section sll-section-alt sll-reels">
          <div className="sll-wrap">
            <h2 className="sll-h2">{s.reels.title}</h2>
            <FeatureReels copy={s.reels} />
          </div>
        </section>

        {/* ── 3. Try it: the real Live presentation, real cars (LiveDemo.jsx) ── */}
        <section className="sll-section sll-try" id="try">
          <div className="sll-wrap sll-try-inner">
            <h2 className="sll-h2 sll-try-h">{s.offer.tryTitle}</h2>
            <div className="sll-hero-mock">
              <LiveDemo copy={t.demo} lang={lang} />
            </div>
          </div>
        </section>

        {/* ── 4. Proof: the real counts (owner, 2026-12-14), then real screenshots.
            The band stays hidden until the counts load and while there are under 5 sellers. ── */}
        {roundSellers(proof?.sellers) != null && (
          <section className="sll-proof" aria-label={`${roundSellers(proof.sellers)}+ ${s.offer.proofSellers}`}>
            <div className="sll-wrap sll-proof-in">
              <div className="sll-proof-item">
                <ProofCount end={roundSellers(proof.sellers)} plus reduce={reduceMotion} />
                <span className="sll-proof-lbl">{s.offer.proofSellers}</span>
              </div>
              {roundCars(proof.cars) != null && (
                <div className="sll-proof-item">
                  <ProofCount end={roundCars(proof.cars)} plus reduce={reduceMotion} />
                  <span className="sll-proof-lbl">{s.offer.proofCars}</span>
                </div>
              )}
            </div>
          </section>
        )}
        <FeedbackShots copy={s.feedback} lang={lang} />

        {/* ── 5. Drevo Apex: its own dark sections, in the Apex dashboard's theme ── */}
        <div ref={apexRef}>
          <SectionBoundary name="apex" silent>
            <Suspense fallback={<div style={{ minHeight: 600, background: "#0c0807" }} />}>
              <ApexSections copy={s.apex} lang={lang} onCta={onWa("apex")} />
            </Suspense>
          </SectionBoundary>
        </div>

        {/* ── 6. Prices: Premium first, then Lite, then Apex ── */}
        <section className="sll-section sll-section-alt" id="pricing" ref={pricingRef}>
          <div className="sll-wrap">
            <h2 className="sll-h2">{s.plansTitle}</h2>
            <div className="sll-pc">
              <PricingCards cards={salesmanPricingCards(lang, { withPro: true }).map((c) => (inApp ? { ...c, selfTo: undefined } : c))} featuresLabel={PRICING_FEATURES_LABEL[lang] || PRICING_FEATURES_LABEL.en} />
            </div>
          </div>
        </section>

        {/* ── 7. Five questions, one button ── */}
        <motion.section className="sll-section sll-faq-sec" variants={fadeUp} {...reveal}>
          <div className="sll-wrap sll-wrap-narrow">
            <h2 className="sll-h2" style={{ marginBottom: 22 }}>{t.faq.title}</h2>
            <div className="sll-faqs">
              {(faqAll ? faqs : faqs.slice(0, FAQ_FIRST.length)).map((f) => <Faq key={f.q} {...f} />)}
            </div>
            {faqs.length > FAQ_FIRST.length && (
              <button type="button" className="sll-faq-more" onClick={() => setFaqAll((v) => !v)} aria-expanded={faqAll}>
                {faqAll ? t.faq.less : t.faq.more.replace("{n}", faqs.length - FAQ_FIRST.length)}
                <ChevronDown size={16} style={{ transform: faqAll ? "rotate(180deg)" : "none" }} />
              </button>
            )}
          </div>
        </motion.section>

        <motion.section className="sll-final" ref={finalRef} variants={fadeUp} {...reveal}>
          <div className="sll-wrap">
            <h2 className="sll-final-h">
              {t.final.titleLines[0]}<br />{t.final.titleLines[1]}
            </h2>
            <div className="sll-cta-row sll-cta-center">
              {cta(LITE_SIGNUP, "sll-btn sll-btn-red sll-btn-lg", t.liveCta, "final")}
            </div>
          </div>
        </motion.section>
      </main>

      {/* Phone only: one red button once the hero's has scrolled away, gone
          again at the pricing and the final call (they have their own). */}
      <div className={`sll-sticky${sticky ? " is-on" : ""}`} aria-hidden={!sticky}>
        {cta(PREMIUM_SIGNUP, "sll-btn sll-btn-red sll-sticky-btn", s.offer.sticky, "sticky", 17)}
      </div>

      {/* A salesman's page: no dealer advert or dealer prices. */}
      <MarketplaceFooter sellerOnly />
    </>
  );
}

const CSS = `
  /* No @import here — index.html loads Outfit 300-900 (incl. the 900 this page
     uses for .sll-h1 / .sll-final-h) asynchronously. An
     @import inside a <style> tag is the slowest way to fetch a font: it blocks
     render until it resolves, on the one page the whole Lite campaign lands on. */
  .sll { font-family: 'Outfit', system-ui, sans-serif; background: #ffffff; color: #0a0a0a; -webkit-font-smoothing: antialiased; }
  .sll-wrap { max-width: 1080px; margin: 0 auto; padding: 0 22px; }
  .sll-wrap-narrow { max-width: 760px; }
  .sll-red { color: #dc2626; }

  /* Language switch: page-local (BM first), top of the hero */
  .sll-langbar { display: flex; justify-content: flex-end; margin-bottom: 12px; }
  .sll-lang { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 7px 14px; border-radius: 999px; border: 1px solid #e5e7eb; background: #fff; color: #374151; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; transition: border-color .15s, color .15s; }
  .sll-lang:hover { border-color: #0a0a0a; color: #0a0a0a; }
  .sll-lang svg { flex-shrink: 0; }

  /* Hero (2026-12-11): headline, the "tools fly into one app" reel, then the
     button. Phone: stacked, reel under the headline.
     Desktop: words left, reel right. */
  .sll-hero { padding: 20px 0 56px; border-bottom: 1px solid #eceaea; background: radial-gradient(90% 70% at 75% 30%, #fff, #f6f6f5 70%); overflow: hidden; }
  .sll-hero-inner { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-areas: "h1" "reel" "body"; text-align: left; }
  .sll-h1 { grid-area: h1; font-size: clamp(34px, 5.4vw, 60px); font-weight: 900; line-height: 1.02; letter-spacing: -0.03em; margin: 0; text-wrap: balance; }
  .sll-h1 .sll-red { display: block; margin-top: 6px; }
  .sll-sub { display: block; color: #dc2626; font-size: 13px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; margin: 0 0 16px; line-height: 1.3; }
  .sll-hero-reel { grid-area: reel; min-width: 0; margin: 18px 0 6px; }
  .sll-hero-body { grid-area: body; min-width: 0; }
  .sll-hero-cta { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
  .sll-hero-bill { font-size: 13.5px; color: #4b5563; margin: 4px 0 0; max-width: 460px; line-height: 1.5; }
  .sll-proof { background: #dc2626; color: #fff; }
  .sll-proof-in { display: flex; justify-content: center; gap: 12px 56px; padding-top: 22px; padding-bottom: 22px; }
  .sll-proof-item { display: flex; flex-direction: column; align-items: center; text-align: center; min-width: 0; flex: 1 1 0; max-width: 320px; }
  .sll-proof-n { font-size: clamp(40px, 11vw, 64px); font-weight: 900; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .sll-proof-lbl { margin-top: 6px; font-size: 14px; font-weight: 700; color: #fff; line-height: 1.25; }
  @media (min-width: 900px) { .sll-proof-in { padding-top: 30px; padding-bottom: 30px; } .sll-proof-lbl { font-size: 16px; } }
  @media (min-width: 900px) {
    .sll-hero { padding: 14px 0 64px; }
    .sll-hero-inner { grid-template-columns: minmax(0, 1fr) minmax(0, 520px); grid-template-rows: auto 1fr; grid-template-areas: "h1 reel" "body reel"; column-gap: 48px; align-items: start; }
    .sll-h1 { align-self: end; padding-top: 36px; }
    .sll-hero-body { padding-top: 22px; }
    .sll-hero-reel { margin: 0; align-self: center; }
  }

  /* Try it: the interactive presenter, under the hero */
  .sll-try-inner { display: grid; grid-template-columns: 1fr minmax(320px, 400px); gap: 56px; align-items: center; }
  .sll-try-h { margin-bottom: 0; }

  .sll-btn { display: inline-flex; align-items: center; gap: 8px; font-family: inherit; font-size: 15px; font-weight: 700; padding: 14px 26px; border-radius: 10px; text-decoration: none; cursor: pointer; border: none; transition: transform .15s, box-shadow .15s, background .15s; }
  .sll-btn:hover { transform: translateY(-1px); }
  .sll-btn-lg { font-size: 16px; padding: 16px 32px; }
  .sll-btn-red { background: #dc2626; color: #fff; box-shadow: 0 8px 24px rgba(220,38,38,0.28); }
  .sll-btn-red:hover { background: #c11f1f; box-shadow: 0 10px 30px rgba(220,38,38,0.38); }

  /* Hero picture: the real Live presentation (LiveDemo.jsx) */
  .sll-hero-mock { min-width: 0; }

  /* Sections */
  .sll-section { padding: 74px 0; }
  .sll-section + .sll-section:not(.sll-section-alt) { border-top: 1px solid #eceaea; }
  .sll-section-alt { background: #fafafa; border-top: 1px solid #eceaea; border-bottom: 1px solid #eceaea; }
  .sll-kicker { font-size: 12px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #dc2626; margin: 0 0 12px; }
  /* One H2 size and one section padding for the whole page (audit 2026-12-11). */
  .sll-h2 { font-size: clamp(28px, 3.6vw, 38px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.08; margin: 0 0 36px; }

  /* Phone sticky button (shown by the page once the hero is gone) */
  .sll-sticky { display: none; }
  @media (max-width: 767px) {
    .sll-sticky { display: block; position: fixed; left: 0; right: 0; bottom: 0; z-index: 60; padding: 10px 14px calc(10px + env(safe-area-inset-bottom));
      background: rgba(255,255,255,0.94); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); box-shadow: 0 -10px 30px -18px rgba(16,24,40,0.45);
      transform: translateY(110%); transition: transform .3s cubic-bezier(.2,.8,.2,1); pointer-events: none; }
    .sll-sticky.is-on { transform: none; pointer-events: auto; }
    .sll-sticky-btn { display: flex; justify-content: center; width: 100%; box-sizing: border-box; padding: 14px 20px; }
  }
  @media (prefers-reduced-motion: reduce) { .sll-sticky { transition: none; } }

  /* Plan cards */
  .sll-pc { margin-top: 8px; }

  /* FAQ */
  .sll-faq-sec { background: #fff; }
  .sll-faqs { border-top: 1px solid #e5e7eb; }
  .sll-faq { border-bottom: 1px solid #e5e7eb; }
  .sll-faq-q { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 16px; background: none; border: none; cursor: pointer; font-family: inherit; text-align: left; font-size: 16px; font-weight: 700; color: #0a0a0a; padding: 20px 2px; }
  .sll-faq-a { font-size: 14.5px; line-height: 1.7; color: #4b5563; margin: 0 2px 20px; max-width: 660px; }
  .sll-faq-more { margin-top: 18px; display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 10px 18px; border-radius: 999px; border: 1px solid #d1d5db; background: #fff; font-family: inherit; font-size: 14px; font-weight: 700; color: #0a0a0a; cursor: pointer; }
  .sll-faq-more:hover { border-color: #0a0a0a; }

  /* Final CTA */
  .sll-final { background: #0a0a0a; color: #fff; padding: 74px 0; text-align: center; }
  .sll-final-h { font-size: clamp(30px, 5vw, 52px); font-weight: 900; letter-spacing: -0.03em; line-height: 1.02; margin: 0 0 16px; color: #fff; }

  @media (max-width: 860px) {
    .sll-section, .sll-final { padding: 56px 0; }
    .sll-try-inner { grid-template-columns: 1fr; gap: 28px; }
    .sll-hero { padding: 12px 0 44px; }
    .sll-langbar { margin-bottom: 14px; }
    .sll-hero-mock { max-width: 400px; width: 100%; margin: 0 auto; }
  }
`;
