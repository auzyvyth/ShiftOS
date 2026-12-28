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
import {
  ArrowRight, Check, MessageCircle, Wallet, ChevronDown, Share2, ShieldCheck,
  X as XIcon, Languages, Calculator, Repeat, Clock,
} from "lucide-react";
import MarketplaceHeader from "../components/MarketplaceHeader";
import MarketplaceFooter from "../components/MarketplaceFooter";
import PlanTour from "../components/salesmanLanding/PlanTour";
import PageVideo from "../components/salesmanLanding/PageVideo";
import PricingCards from "../components/pricing/PricingCards";
import { salesmanPricingCards, PRICING_FEATURES_LABEL } from "../utils/plans";
import LiveDemo from "../components/salesmanLanding/LiveDemo";
import { HeroReel, FeatureReels } from "../components/salesmanLanding/Reels";
import { ANGLE_MOCKS } from "../components/salesmanLanding/AngleMocks";
import { Scenarios, FeedbackShots, SCENARIOS_CSS } from "../components/salesmanLanding/Scenarios";
import { PLAN_CONFIG, OPS_WHATSAPP } from "../utils/planConfig";
import { isGoogleBlockedBrowser } from "../utils/installPrompt";
import { trackEvent } from "../utils/analytics";
import { OG_IMAGES } from "../config/ogImages";
import SectionBoundary from "../components/SectionBoundary";
import {
  CANON, SEO_KEYWORDS, SOFTWARE_LD, FAQ_LD, FAQ_LD_EN, webpageLd, EXAMPLE_PAGE,
  DEFAULT_LANG, LANG_KEY, LANDING_COPY, landingCopy,
} from "../config/salesmanLandingCopy";

const ApexSections = lazy(() => import("../components/salesmanLanding/apex/ApexSections"));

// Short on purpose (owner, 2026-10-23): one line per idea with a real picture
// beside it (the live presenter, a loan poster drawn by the real renderer, the
// page, real screenshots). The long copy lives on for the crawler (api/og.js).
// Audience (owner, 2026-10-06): agents who work out instalments on TikTok /
// Facebook lives. The hero sells Premium as one app in three parts (owner,
// 2026-10-28); Lite is the free way in, one link under the button. Every claim on this page must match
// what the product does — see the fact list at the top of salesmanLandingCopy.js.
// Malay first (owner, 2026-10-13): every visible string comes from
// landingCopy(lang); this page's language is its own per-device switch.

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
const staggerParent = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

const PREMIUM_SIGNUP = "/salesman-onboarding/premium";
const LITE_SIGNUP = "/salesman-onboarding/lite";

// Index-matched to copy.short.pains.
const PAIN_ICONS = [Clock, Calculator, Repeat];
// Pain-first blocks (2026-12-10): where each one signs up, index-matched to copy.short.angles.items.
const ANGLE_SIGNUP = { page: LITE_SIGNUP, followup: PREMIUM_SIGNUP, live: LITE_SIGNUP };
const FINAL_TRUST_ICONS = [Wallet, ShieldCheck, Share2];
// FAQ: the first few show, the rest open behind one button (all stay in the
// FAQPage JSON-LD for search). Audit 2026-12-11: 22 open rows was a wall.
const FAQ_SHOWN = 8;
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
        const p = Math.min((now - t0) / 1400, 1);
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
  const onWa = (where) => () => trackEvent(supabase, "landing_whatsapp_click", { metadata: { source: "for_salesmen", where } });
  // Called as a function, not rendered as <Cta/>: a component declared in here
  // would be a new type every render.
  const cta = (to, className, label, where, iconSize = 18) => (inApp
    ? <a href={waHref} target="_blank" rel="noopener noreferrer" className={className} onClick={onWa(where)}>
        <MessageCircle size={iconSize} /> {t.inApp.cta}
      </a>
    : <Link to={to} className={className}>{label} <ArrowRight size={iconSize} /></Link>);
  const s = t.short;
  const pc = s.planCards;
  const switchLang = () => { i18n.changeLanguage(t.switchTo); };
  const reveal = reduceMotion
    ? {}
    : { initial: "hidden", whileInView: "show", viewport: { once: true, amount: 0.2 } };

  useEffect(() => trackPageView(supabase, "/for-salesmen", "landing_page_view"), []);

  const [faqAll, setFaqAll] = useState(false);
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

      <style>{CSS + SCENARIOS_CSS}</style>
      {/* This is a salesman-recruitment page, not the buyer marketplace — the
          global announcement bar carries buyer-facing copy ("Buy your next
          car, safely...") that's out of place here. */}
      <MarketplaceHeader hideAnnouncement />

      <main className="sll" lang={t.htmlLang}>
        {/* ── Hero (owner, 2026-12-11): the seller's own mess first (WhatsApp,
            Excel, a calculator), then the fix, with the tools flying into one
            app beside it (Reels.jsx). On a phone the animation sits right under
            the headline so it plays on the first screen. ── */}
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
              <p className="sll-lead">{s.offer.lead}</p>
              <div className="sll-hero-cta">
                <div className="sll-hero-btns">
                  {cta(PREMIUM_SIGNUP, "sll-btn sll-btn-red sll-btn-lg", s.offer.cta, "hero")}
                  <a href="#try" className="sll-hero-try">{s.offer.tryLink}</a>
                </div>
                <p className="sll-hero-bill">{inApp ? t.inApp.note : s.offer.note}</p>
                {!inApp && <Link to={LITE_SIGNUP} className="sll-hero-lite">{s.offer.liteLink}</Link>}
              </div>
              <ul className="sll-badges">
                {s.offer.badges.map((x) => (
                  <li key={x}><span className="sll-badge-ic"><Check size={13} /></span>{x}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ── Proof band (owner, 2026-12-14): the real counts, in a red band under the hero.
            Numbers roll up when the band scrolls into view, or at once if it is already there
            on landing. Hidden until the counts load and while there are under 5 sellers. ── */}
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
              {proof.paying >= 2 && (
                <div className="sll-proof-item">
                  <ProofCount end={proof.paying} reduce={reduceMotion} />
                  <span className="sll-proof-lbl">{s.offer.proofPaying}</span>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ── Try it: the real Live presentation, real cars (LiveDemo.jsx) ── */}
        <section className="sll-section sll-try" id="try">
          <div className="sll-wrap sll-try-inner">
            <div>
              <p className="sll-kicker">{s.offer.tryKicker}</p>
              <h2 className="sll-h2 sll-try-h">{s.offer.tryTitle}</h2>
            </div>
            <div className="sll-hero-mock">
              <LiveDemo copy={t.demo} lang={lang} />
            </div>
          </div>
        </section>

        {/* ── Marketplace band ── */}
        <div className="sll-band-line">
          <div className="sll-wrap">
            {t.band.before}<strong>{t.band.strong}</strong>{t.band.after}
          </div>
        </div>

        {/* ── Pain: three short lines, then the fix ── */}
        <section className="sll-section sll-section-alt">
          <div className="sll-wrap">
            <h2 className="sll-h2">{s.painKicker}</h2>
            <motion.div className="sll-pains" variants={staggerParent} {...reveal}>
              {s.pains.map((line, i) => {
                const Icon = PAIN_ICONS[i] || XIcon;
                return (
                  // Key by position, never by the words: a language switch gave new keys, the new cards
                  // mounted "hidden" after the one-shot reveal had fired, and the section went blank.
                  <motion.div key={i} className="sll-pain" variants={fadeUp}>
                    <div className="sll-pain-ic"><Icon size={18} /></div>
                    <div>
                      <p>{line}</p>
                      <p className="sll-pain-fix"><Check size={15} /> {s.painFixes[i]}</p>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          </div>
        </section>

        {/* ── Pain-first blocks (owner, 2026-12-10): the seller's own chore as the
            headline, the feature as the way out. One per main feature. ── */}
        <section className="sll-section sll-angles">
          <div className="sll-wrap">
            {s.angles.items.map((a, i) => {
              const Mock = ANGLE_MOCKS[a.key];
              return (
                <motion.div key={a.key} className={`sll-feat sll-angle${i % 2 ? " sll-feat-flip" : ""}`} variants={fadeUp} {...reveal}>
                  <div className="sll-feat-copy">
                    <h2 className="sll-h2 sll-feat-h">{a.title}</h2>
                    {a.body.map((para) => <p key={para} className="sll-feat-line">{para}</p>)}
                    <p className="sll-angle-tag">{a.tag}</p>
                    {cta(ANGLE_SIGNUP[a.key], "sll-btn sll-btn-red", a.cta, `angle_${a.key}`, 17)}
                  </div>
                  <div className="sll-feat-pic"><Mock copy={s.angles.mock} /></div>
                </motion.div>
              );
            })}
            <p className="sll-angles-close">{s.angles.close}</p>
          </div>
        </section>

        {/* ── Scenarios (owner, 2026-12-16): one SA chat bubble per pillar (loan
            check, brand deals, Live), labelled as written by Drevo, then the real
            feedback screenshots (hidden until there is one). ── */}
        <Scenarios copy={s.scenarios} variants={fadeUp} parentVariants={staggerParent} reveal={reveal} />
        <FeedbackShots copy={s.feedback} lang={lang} />

        {/* ── The three features sellers use most, shown working (Reels.jsx) ── */}
        <section className="sll-section sll-section-alt sll-reels">
          <div className="sll-wrap">
            <p className="sll-kicker">{s.reels.kicker}</p>
            <h2 className="sll-h2">{s.reels.title}</h2>
            <FeatureReels copy={s.reels} />
          </div>
        </section>

        {/* ── What you get with each plan: one real screenshot per tab ── */}
        <PlanTour copy={t.tour} lang={lang} {...(inApp ? { ctaHref: waHref, ctaLabel: t.inApp.cta, onCtaClick: onWa("tour") } : {})} />

        {/* ── A real Premium page, scrolling top to footer (under the tour's circuit line) ── */}
        <PageVideo copy={t.pageVideo} examplePath={EXAMPLE_PAGE.path} exampleLabel={EXAMPLE_PAGE.label} />

        {/* ── How it works (inverted) ── */}
        <section className="sll-section sll-how" id="how">
          <div className="sll-wrap">
            <p className="sll-kicker">{t.how.kicker}</p>
            <h2 className="sll-h2">{t.how.title}</h2>
            <motion.div className="sll-steps" variants={staggerParent} {...reveal}>
              {t.how.steps.map((st) => (
                <motion.div key={st.n} className="sll-step" variants={fadeUp}>
                  <span className="sll-step-n">{st.n}</span>
                  <h3 className="sll-step-t">{st.title}</h3>
                  <p className="sll-step-b">{st.body}</p>
                </motion.div>
              ))}
            </motion.div>
            <div className="sll-how-cta">
              {cta(LITE_SIGNUP, "sll-btn sll-btn-red", t.liveCta, "live", 17)}
            </div>
          </div>
        </section>

        {/* ── Drevo Apex: its own dark sections, in the Apex dashboard's theme ── */}
        <div ref={apexRef}>
          <SectionBoundary name="apex" silent>
            <Suspense fallback={<div style={{ minHeight: 600, background: "#0c0807" }} />}>
              <ApexSections copy={s.apex} lang={lang} onCta={onWa("apex")} />
            </Suspense>
          </SectionBoundary>
        </div>

        {/* ── Plans: Premium first, then Lite, then Apex, then how paying works ── */}
        <section className="sll-section sll-section-alt" id="pricing" ref={pricingRef}>
          <div className="sll-wrap">
            <p className="sll-kicker">{s.plansKicker}</p>
            <h2 className="sll-h2">{s.plansTitle}</h2>
            <div className="sll-pc">
              <PricingCards cards={salesmanPricingCards(lang, { withPro: true }).map((c) => (inApp ? { ...c, selfTo: undefined } : c))} featuresLabel={PRICING_FEATURES_LABEL[lang] || PRICING_FEATURES_LABEL.en} />
            </div>

            <div className="sll-pay">
              <p className="sll-pay-k">{pc.payKicker}</p>
              <ol className="sll-pay-steps">
                {pc.paySteps.map((st, i) => (
                  <li key={st.when} className="sll-pay-step">
                    <span className="sll-pay-n">{i + 1}</span>
                    <span className="sll-pay-when">{st.when}</span>
                    <strong>{st.title}</strong>
                    <span className="sll-pay-line">{st.line}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <motion.section className="sll-section sll-faq-sec" variants={fadeUp} {...reveal}>
          <div className="sll-wrap sll-wrap-narrow">
            <p className="sll-kicker">{t.faq.kicker}</p>
            <h2 className="sll-h2" style={{ marginBottom: 8 }}>{t.faq.title}</h2>
            <p className="sll-updated">{t.faq.reviewed} {t.faq.reviewedLabel}.</p>
            <div className="sll-faqs">
              {(faqAll ? t.faq.items : t.faq.items.slice(0, FAQ_SHOWN)).map((f) => <Faq key={f.q} {...f} />)}
            </div>
            {t.faq.items.length > FAQ_SHOWN && (
              <button type="button" className="sll-faq-more" onClick={() => setFaqAll((v) => !v)} aria-expanded={faqAll}>
                {faqAll ? t.faq.less : t.faq.more.replace("{n}", t.faq.items.length - FAQ_SHOWN)}
                <ChevronDown size={16} style={{ transform: faqAll ? "rotate(180deg)" : "none" }} />
              </button>
            )}
          </div>
        </motion.section>

        {/* ── Final CTA ── */}
        <motion.section className="sll-final" ref={finalRef} variants={fadeUp} {...reveal}>
          <div className="sll-wrap">
            <h2 className="sll-final-h">
              {t.final.titleLines[0]}<br />{t.final.titleLines[1]}
            </h2>
            <p className="sll-final-p">{t.final.body}</p>
            <div className="sll-cta-row sll-cta-center">
              {cta(LITE_SIGNUP, "sll-btn sll-btn-red sll-btn-lg", t.liveCta, "final")}
            </div>
            {!inApp && <p className="sll-final-alt"><Link to={PREMIUM_SIGNUP}>{t.final.liteLink}</Link></p>}
            <p className="sll-microtrust sll-center">
              {t.final.trust.map((x, i) => {
                const Icon = FINAL_TRUST_ICONS[i] || Check;
                return <span key={x} className="sll-microtrust-item"><Icon size={14} /> {x}</span>;
              })}
            </p>
          </div>
        </motion.section>
      </main>

      {/* Phone only: one red button once the hero's has scrolled away, gone
          again at the pricing and the final call (they have their own). */}
      <div className={`sll-sticky${sticky ? " is-on" : ""}`} aria-hidden={!sticky}>
        {cta(PREMIUM_SIGNUP, "sll-btn sll-btn-red sll-sticky-btn", s.offer.sticky, "sticky", 17)}
      </div>

      <MarketplaceFooter />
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
     line, the button and the facts. Phone: stacked, reel under the headline.
     Desktop: words left, reel right. */
  .sll-hero { padding: 20px 0 56px; border-bottom: 1px solid #eceaea; background: radial-gradient(90% 70% at 75% 30%, #fff, #f6f6f5 70%); overflow: hidden; }
  .sll-hero-inner { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-areas: "h1" "reel" "body"; text-align: left; }
  .sll-h1 { grid-area: h1; font-size: clamp(34px, 5.4vw, 60px); font-weight: 900; line-height: 1.02; letter-spacing: -0.03em; margin: 0; text-wrap: balance; }
  .sll-h1 .sll-red { display: block; margin-top: 6px; }
  .sll-sub { display: block; color: #dc2626; font-size: 13px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; margin: 0 0 16px; line-height: 1.3; }
  .sll-hero-reel { grid-area: reel; min-width: 0; margin: 18px 0 6px; }
  .sll-hero-body { grid-area: body; min-width: 0; }
  .sll-lead { font-size: clamp(16px, 1.6vw, 19px); line-height: 1.55; color: #374151; max-width: 540px; margin: 0 0 24px; }
  .sll-hero-cta { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
  .sll-hero-btns { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 22px; }
  .sll-hero-try { font-size: 15px; font-weight: 700; color: #0a0a0a; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: #d1d5db; }
  .sll-hero-try:hover { text-decoration-color: #0a0a0a; }
  .sll-hero-bill { font-size: 13.5px; color: #4b5563; margin: 4px 0 0; max-width: 460px; line-height: 1.5; }
  .sll-hero-lite { font-size: 14px; font-weight: 600; color: #374151; text-decoration: underline; text-underline-offset: 3px; text-decoration-color: #d1d5db; }
  .sll-hero-lite:hover { color: #0a0a0a; text-decoration-color: #0a0a0a; }
  .sll-proof { background: #dc2626; color: #fff; }
  .sll-proof-in { display: flex; justify-content: center; gap: 12px 56px; padding-top: 22px; padding-bottom: 22px; }
  .sll-proof-item { display: flex; flex-direction: column; align-items: center; text-align: center; min-width: 0; flex: 1 1 0; max-width: 320px; }
  .sll-proof-n { font-size: clamp(40px, 11vw, 64px); font-weight: 900; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .sll-proof-lbl { margin-top: 6px; font-size: 14px; font-weight: 700; color: #fff; line-height: 1.25; }
  @media (min-width: 900px) { .sll-proof-in { padding-top: 30px; padding-bottom: 30px; } .sll-proof-lbl { font-size: 16px; } }
  .sll-badges { list-style: none; padding: 0; margin: 22px 0 0; display: flex; flex-wrap: wrap; gap: 8px 18px; }
  .sll-badges li { display: inline-flex; align-items: center; gap: 7px; font-size: 13.5px; font-weight: 700; color: #1f2733; }
  .sll-badge-ic { width: 20px; height: 20px; border-radius: 50%; background: #0a0a0a; color: #fff; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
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
  .sll-btn-dark { background: #0a0a0a; color: #fff; }
  .sll-btn-dark:hover { background: #222; }
  .sll-btn-block { display: flex; justify-content: center; width: 100%; margin-top: 4px; }
  .sll-microtrust { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; font-size: 13px; font-weight: 600; color: #6b7280; margin: 24px 0 0; }
  .sll-microtrust-item { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
  .sll-microtrust svg { color: #dc2626; flex-shrink: 0; }
  .sll-center { justify-content: center; }

  .sll-band-line { background: #0a0a0a; color: #fff; padding: 15px 0; font-size: 14px; font-weight: 500; text-align: center; }
  .sll-band-line strong { color: #fff; font-weight: 800; }

  /* Hero picture: the real Live presentation (LiveDemo.jsx) */
  .sll-hero-mock { min-width: 0; }

  /* Sections */
  .sll-section { padding: 74px 0; }
  .sll-section + .sll-section:not(.sll-section-alt):not(.sll-how) { border-top: 1px solid #eceaea; }
  .sll-section-alt { background: #fafafa; border-top: 1px solid #eceaea; border-bottom: 1px solid #eceaea; }
  .sll-kicker { font-size: 12px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #dc2626; margin: 0 0 12px; }
  .sll-kicker-light { color: #f87171; }
  /* One H2 size and one section padding for the whole page (audit 2026-12-11). */
  .sll-h2 { font-size: clamp(28px, 3.6vw, 38px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.08; margin: 0 0 36px; }
  .sll-h2-light { color: #fff; }


  /* Pain: three cards, each with its own way out */
  .sll-pains { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
  .sll-pain { display: flex; align-items: flex-start; gap: 14px; background: #fff; border-radius: 16px; padding: 20px;
    box-shadow: 0 1px 2px rgba(16,24,40,0.05), 0 14px 30px -20px rgba(16,24,40,0.25); }
  .sll-pain p { font-size: 16px; line-height: 1.45; color: #1f2733; margin: 0; }
  .sll-pain-ic { width: 38px; height: 38px; border-radius: 10px; background: #f3f4f6; color: #dc2626; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .sll .sll-pain-fix { display: flex; gap: 7px; align-items: flex-start; margin-top: 12px; padding-top: 12px; border-top: 1px solid #f0f0f0; font-size: 15px; font-weight: 700; color: #0a0a0a; }
  .sll-pain-fix svg { color: #15803d; flex-shrink: 0; margin-top: 3px; }

  /* What you get: copy | real picture, alternating */
  .sll-feat { display: grid; grid-template-columns: 1fr 380px; gap: 56px; align-items: center; padding: 28px 0 44px; }
  .sll-feat + .sll-feat { border-top: 1px solid #eceaea; padding-top: 56px; }
  .sll-feat-flip { grid-template-columns: 380px 1fr; }
  .sll-feat-flip .sll-feat-copy { order: 2; }
  .sll-feat-flip .sll-feat-pic { order: 1; }
  .sll-feat-copy { min-width: 0; }
  .sll-feat-pic { justify-self: center; width: 100%; }
  .sll-feat-h { margin-bottom: 14px; }
  .sll-feat-line { font-size: 18px; line-height: 1.5; color: #4b5563; margin: 0 0 20px; max-width: 520px; }


  /* Pain-first blocks: the picture is a labelled sample drawn in markup */
  /* Each block is a card in the Premium pricing card's recipe (PricingCards .pc-feat):
     a smudge of red fading from the top edge, a faint red border, a soft coloured
     shadow and a hairline highlight on the top edge. */
  .sll-angles { background: #fff; }
  .sll-angles .sll-feat.sll-angle { position: relative; padding: 40px 44px; margin: 0 0 28px; border: 1px solid rgba(220,38,38,0.28); border-radius: 24px;
    background: radial-gradient(ellipse 60% 230px at 50% 0, rgba(220,38,38,0.09), rgba(220,38,38,0) 70%), #fff;
    box-shadow: 0 1px 2px rgba(16,24,40,0.04), 0 24px 48px -24px rgba(220,38,38,0.28); }
  .sll-angles .sll-feat.sll-angle::before { content: ""; position: absolute; top: -1px; left: 22%; right: 22%; height: 1px; background: linear-gradient(90deg, transparent, rgba(220,38,38,0.7), transparent); }
  .sll-angles .sll-feat.sll-angle + .sll-feat { border-top: 1px solid rgba(220,38,38,0.28); padding-top: 40px; }
  .sll-angles .sll-mock { background: #fff; border-color: #eceaea; box-shadow: 0 1px 2px rgba(16,24,40,0.04), 0 12px 28px -16px rgba(16,24,40,0.18); }
  .sll-angle .sll-feat-line { margin-bottom: 12px; }
  .sll-angle-tag { font-size: 13px; font-weight: 700; color: #6b7280; margin: 4px 0 18px; }
  .sll-angles-close { text-align: center; font-size: clamp(17px, 2.2vw, 22px); font-weight: 700; line-height: 1.35; color: #0a0a0a; max-width: 560px; margin: 24px auto 0; }
  .sll-mock { margin: 0; width: 100%; max-width: 360px; border: 1px solid #e5e7eb; border-radius: 22px; padding: 14px; background: #fff; box-shadow: 0 24px 60px rgba(10,10,10,0.10); }
  .sll-mock-sample { font-size: 11.5px; color: #9ca3af; text-align: center; margin: 12px 0 0; }
  .sll-mock-bar { display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 12px; color: #6b7280; background: #f3f4f6; padding: 6px 12px; border-radius: 20px; margin-bottom: 12px; }
  .sll-mock-bar strong { color: #0a0a0a; }
  .sll-mock-cars { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
  .sll-mock-car { background: #fafafa; border-radius: 12px; padding: 8px; font-size: 12px; font-weight: 700; }
  .sll-mock-thumb { height: 54px; border-radius: 8px; background: linear-gradient(135deg,#e5e7eb,#d1d5db); margin-bottom: 6px; }
  .sll-mock-review { background: #fafafa; border-radius: 12px; padding: 10px 12px; margin-bottom: 10px; }
  .sll-mock-review p { font-size: 13px; line-height: 1.4; color: #1f2733; margin: 4px 0 0; }
  .sll-mock-stars { display: inline-flex; gap: 2px; color: #f5a623; }
  .sll-mock-sold { display: flex; justify-content: space-between; align-items: center; font-size: 13px; font-weight: 700; padding: 8px 12px; border-radius: 12px; background: #f5f6f8; }
  .sll-mock-sold b { font-size: 12px; color: #0a0a0a; background: #fff; border-radius: 999px; padding: 3px 10px; }
  .sll-mock-head { font-size: 14px; font-weight: 800; padding: 2px 4px 10px; }
  .sll-mock-today ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .sll-mock-row { display: flex; align-items: center; gap: 10px; background: #f5f6f8; border-radius: 12px; padding: 10px; }
  .sll-mock-av { width: 32px; height: 32px; border-radius: 50%; background: #0a0a0a; color: #fff; font-weight: 800; font-size: 13px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .sll-mock-who { display: flex; flex-direction: column; min-width: 0; flex: 1; }
  .sll-mock-who b { font-size: 13.5px; }
  .sll-mock-who small { font-size: 11.5px; color: #6b7280; }
  .sll-mock-why { font-size: 11.5px; font-weight: 700; color: #4b5563; text-align: right; max-width: 42%; line-height: 1.25; }
  .sll-mock-why.is-hot { color: #dc2626; }
  .sll-mock-comment { display: flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 600; color: #1f2733; background: #f5f6f8; border-radius: 14px 14px 14px 4px; padding: 9px 12px; margin-bottom: 12px; width: fit-content; max-width: 100%; }
  .sll-mock-calc { border: 1px solid #eceaea; border-radius: 16px; padding: 14px; }
  .sll-mock-calc-top { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; font-weight: 700; }
  .sll-mock-calc-top b { font-size: 16px; font-weight: 800; }
  .sll-mock-calc-sub { font-size: 12px; color: #6b7280; margin: 4px 0 12px; }
  .sll-mock-tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .sll-mock-tile { background: #f5f6f8; border-radius: 12px; padding: 10px 6px; text-align: center; }
  .sll-mock-tile b { display: block; font-size: 14px; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .sll-mock-tile small { font-size: 11px; color: #6b7280; }
  .sll-mock-tile:first-child b { color: #dc2626; }
  .sll-mock-note { font-size: 11px; color: #9ca3af; margin: 10px 0 0; }

  /* Last-updated stamp (FAQ) */
  .sll-updated { font-size: 12.5px; color: #9ca3af; margin: 0 0 28px; }


  /* How it works: light, between the dark-free tour and the grey pricing */
  .sll-how { background: #fff; }
  .sll-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
  .sll-step { border-top: 2px solid #dc2626; padding-top: 20px; }
  .sll-step-n { font-size: 15px; font-weight: 800; color: #dc2626; letter-spacing: 0.04em; }
  .sll-step-t { font-size: 20px; font-weight: 700; margin: 12px 0 8px; color: #0a0a0a; }
  .sll-step-b { font-size: 15px; line-height: 1.6; color: #4b5563; margin: 0; }
  .sll-how-cta { margin-top: 40px; }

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



  /* Plans: Premium is the dark card (the hero's phone frames), Lite white */
  /* Lite is the plain card on purpose (owner, 2026-11-03): the eye goes to Premium. */
  .sll-tick { color: #dc2626; flex-shrink: 0; margin-top: 2px; }

  /* How paying works: three steps under the cards */
  .sll-pc { margin-top: 8px; }
  .sll-pay { margin-top: 26px; background: #fff; border: 1px solid #e5e7eb; border-radius: 22px; padding: 24px 26px; }
  .sll-pay-k { font-size: 12px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #dc2626; margin: 0 0 16px; }
  .sll-pay-steps { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; }
  .sll-pay-step { position: relative; padding-left: 44px; }
  .sll-pay-n { position: absolute; left: 0; top: 0; width: 32px; height: 32px; border-radius: 50%; background: #0a0a0a; color: #fff; font-size: 14px; font-weight: 800; display: flex; align-items: center; justify-content: center; }
  .sll-pay-when { display: block; font-size: 12px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em; }
  .sll-pay-step strong { display: block; font-size: 18px; font-weight: 800; margin: 2px 0 4px; }
  .sll-pay-line { display: block; font-size: 14px; line-height: 1.45; color: #4b5563; }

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
  .sll-final-p { font-size: 16px; color: rgba(255,255,255,0.6); margin: 0 0 30px; }
  .sll-final-alt { margin: 16px 0 0; font-size: 14px; }
  .sll-final-alt a { color: rgba(255,255,255,0.75); text-decoration: underline; text-underline-offset: 3px; }
  .sll-final-alt a:hover { color: #fff; }
  .sll-final .sll-microtrust { color: rgba(255,255,255,0.5); justify-content: center; }

  @media (max-width: 860px) {
    .sll-mock { padding: 12px; }
    .sll-mock-calc { padding: 12px 10px; }
    .sll-mock-tiles { gap: 6px; }
    .sll-mock-tile { padding: 9px 2px; }
    .sll-mock-tile b { font-size: 13px; }
    .sll-angles .sll-feat.sll-angle { padding: 24px 20px; margin-bottom: 20px; border-radius: 20px; background: radial-gradient(ellipse 80% 180px at 50% 0, rgba(220,38,38,0.09), rgba(220,38,38,0) 70%), #fff; }
    .sll-pay-steps { grid-template-columns: 1fr; gap: 16px; }
    .sll-section, .sll-final { padding: 56px 0; }
    .sll-steps, .sll-pains, .sll-feat, .sll-feat-flip, .sll-try-inner { grid-template-columns: 1fr; }
    .sll-lead { margin-bottom: 18px; }
    .sll-try-inner { gap: 28px; }
    .sll-feat { gap: 28px; padding: 8px 0 36px; }
    .sll-feat + .sll-feat { padding-top: 36px; }
    .sll-feat-flip .sll-feat-copy, .sll-feat-flip .sll-feat-pic { order: 0; }
    .sll-feat-line { font-size: 16px; }
    .sll-hero { padding: 12px 0 44px; }
    .sll-langbar { margin-bottom: 14px; }
    .sll-hero-mock { max-width: 400px; width: 100%; margin: 0 auto; }
    /* Three items in one wrapped inline row read as clanky on narrow screens
       (a checkmark stranding itself on the next line from its own text) —
       one clean item per line instead. */
    .sll-microtrust { flex-direction: column; align-items: flex-start; gap: 10px; }
    .sll-final .sll-microtrust { align-items: center; }
  }
`;
