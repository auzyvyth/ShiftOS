// DrevoOS landing page for dealers, route /shiftos (src/App.jsx).
// Connects to: trackPageView (analytics_events insert), PLAN_CONFIG and OPS_WHATSAPP (utils/planConfig),
// copy under shiftos.* in i18n/locales, salesman deep links forward to /for-salesmen.
// Anchors #features and #pricing are linked from the marketplace header, footer and FeaturePage.
// The crawler version of this page is separate: api/og.js "/shiftos".
import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, MessageCircle } from "lucide-react";
import { PLAN_CONFIG, OPS_WHATSAPP } from "../utils/planConfig";
import { supabase } from "../supabaseClient";
import { trackPageView } from "../utils/analytics";
import { OG_IMAGES } from "../config/ogImages";

// ─── SEO / AEO (GEO) ─────────────────────────────────────────────────────────
// Keyword-dense meta, schema markup and an FAQ block so DrevoOS surfaces for the
// vocabulary Malaysian used-car dealers actually search (BM/Manglish first), and
// so AI answer engines can extract clean Q&A passages.
const SEO_KEYWORDS = [
  "app urus stok kereta", "sistem urus stok kereta terpakai", "software rekod jualan kereta",
  "app untuk dealer kereta terpakai", "cara urus stok kereta dealer", "software dealer kereta Malaysia",
  "sistem jualan kereta Malaysia", "app salesmen kereta", "rekod komisen salesmen kereta",
  "cara urus enquiry kereta", "cara urus stok kereta terpakai Malaysia", "app rekod keuntungan jual kereta",
  "sistem booking test drive kereta", "app salesman kereta Malaysia", "software dealer kereta murah",
  "used car dealer software Malaysia", "car dealer management app Malaysia", "car inventory management Malaysia",
  "used car DMS Malaysia", "car dealer CRM Malaysia", "salesman commission tracking car dealer",
].join(", ");

const SOFTWARE_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "DrevoOS",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: "https://drevo.my/shiftos",
  description:
    "DrevoOS is a used car dealer software Malaysia (used car DMS) — sistem urus stok kereta terpakai for inventory management, leads CRM, sales records, salesman commission tracking and profit analytics. Built for Malaysian used car dealers and salesmen.",
  inLanguage: ["ms-MY", "en-MY"],
  offers: Object.values(PLAN_CONFIG).map((c) => ({
    "@type": "Offer",
    name: c.label,
    price: String(c.price),
    priceCurrency: "MYR",
    category: c.isDealer ? "Dealer plan" : "Salesman plan",
  })),
  featureList: [
    "Car inventory / stock management (urus stok kereta)",
    "Leads CRM & enquiry management (urus enquiry kereta)",
    "Sales & profit records (rekod jualan & keuntungan)",
    "Salesman commission tracking (rekod komisen salesman)",
    "Test drive booking (booking test drive kereta)",
    "F&I add-ons & revenue analytics",
    "Dealer storefront on the Drevo marketplace",
  ],
  publisher: {
    "@type": "Organization",
    "@id": "https://drevo.my/#organization",
    name: "Drevo",
    url: "https://drevo.my",
    logo: "https://drevo.my/drevo-mark-512.png",
    sameAs: [
      "https://instagram.com/drevo.my",
    ],
  },
};

// ─── Styles ─────────────────────────────────────────────────────────────────
// Dealership look (owner approved the design, Dec 2026): near-black, one red,
// tall capitals, one big car, then the app's screens. No blobs, grids or pills.
const STYLES = `
  .dv{--bg:#080c14;--panel:#111827;--line:#1f2937;--ink:#f3f4f6;--soft:#9ca3af;--good:#34d399;--warn:#fbbf24;
    font-family:var(--xd-font-body);background:var(--bg);color:var(--ink);min-height:100vh;line-height:1.55;
    overflow-x:clip;-webkit-font-smoothing:antialiased;}
  .dv *{box-sizing:border-box;margin:0;padding:0;}
  .dv-wrap{max-width:1160px;margin:0 auto;padding-left:24px;padding-right:24px;}
  .dv-h{font-family:'Bebas Neue',sans-serif;font-weight:400;line-height:.95;letter-spacing:.01em;text-wrap:balance;}
  .dv h1 em{display:block;font-style:normal;color:#dc2626;}
  .dv h2.dv-h{font-size:clamp(34px,5vw,52px);}
  .dv-soft{color:var(--soft);}

  .dv-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:46px;padding:0 22px;
    border-radius:3px;border:1px solid #374151;background:transparent;color:var(--ink);font:700 15px/1 var(--xd-font-body);
    text-decoration:none;white-space:nowrap;cursor:pointer;transition:border-color .2s,transform .2s;}
  .dv-btn:hover{border-color:#6b7280;transform:translateY(-1px);}
  .dv-btn:focus-visible,.dv a:focus-visible,.dv button:focus-visible,.dv summary:focus-visible{outline:2px solid #dc2626;outline-offset:3px;}

  .dv-nav{position:sticky;top:0;z-index:50;background:rgba(8,12,20,.94);border-bottom:1px solid var(--line);}
  .dv-nav-in{height:64px;display:flex;align-items:center;justify-content:space-between;gap:12px;}
  .dv-nav-r{display:flex;align-items:center;gap:26px;}
  .dv-link{background:none;border:0;padding:10px 0;color:var(--soft);font:500 14px/1 var(--xd-font-body);text-decoration:none;cursor:pointer;white-space:nowrap;}
  .dv-link:hover{color:var(--ink);}
  .dv-lang{display:flex;gap:2px;}
  .dv-lang button{background:none;border:0;border-radius:3px;padding:8px;color:var(--soft);font:700 11px/1 var(--xd-font-body);letter-spacing:.06em;cursor:pointer;}
  .dv-lang button[aria-pressed="true"]{color:var(--ink);background:var(--panel);}

  .dv-hero{background:radial-gradient(55% 60% at 74% 55%,#1b2438 0%,var(--bg) 72%);}
  .dv-hero-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:16px;padding-top:56px;padding-bottom:56px;}
  .dv-hero h1{font-size:clamp(52px,6.6vw,92px);line-height:.92;}
  .dv-hero p.sub{font-size:18px;max-width:44ch;margin-top:18px;}
  .dv-acts{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px;}
  .dv-price-line{font-size:14px;margin-top:16px;}
  .dv-car{display:block;width:108%;max-width:none;height:auto;animation:dv-drive 1s cubic-bezier(.2,.7,.2,1) both;}
  @keyframes dv-drive{from{opacity:0;transform:translateX(48px);}to{opacity:1;transform:none;}}
  .dv-strip{border-top:1px solid var(--line);border-bottom:1px solid var(--line);}
  .dv-strip-in{display:grid;grid-template-columns:repeat(3,1fr);}
  .dv-strip-in div{padding:20px 24px;border-left:1px solid var(--line);}
  .dv-strip-in div:first-child{border-left:0;padding-left:0;}
  .dv-strip-in b{display:block;font:400 30px/1.1 'Bebas Neue',sans-serif;letter-spacing:.02em;}
  .dv-strip-in span{color:var(--soft);font-size:14px;}

  .dv-sec{padding-top:88px;scroll-margin-top:64px;}
  .dv-sec>header{margin-bottom:28px;}
  .dv-sec>header p{margin-top:10px;max-width:56ch;}

  .dv-screen{border:1px solid #2b3446;border-radius:8px;background:var(--panel);overflow:hidden;font-variant-numeric:tabular-nums;}
  .dv-screen-hd{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid var(--line);}
  .dv-screen-hd b{font:400 24px/1 'Bebas Neue',sans-serif;letter-spacing:.02em;}
  .dv-screen-hd span{font-size:12px;color:var(--soft);white-space:nowrap;}
  .dv-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 14px;padding:13px 16px;border-bottom:1px solid var(--line);}
  .dv-row:last-child{border-bottom:0;}
  .dv-row b{font-weight:700;font-size:15px;}
  .dv-row .v{text-align:right;font-weight:700;font-size:15px;white-space:nowrap;}
  .dv-row .m{font-size:13px;color:var(--soft);}
  .dv-row .s{font-size:13px;font-weight:700;text-align:right;white-space:nowrap;}
  .dv-row.total{background:#0c1220;align-items:center;}
  .dv-row.total .v{font:400 32px/1 'Bebas Neue',sans-serif;}
  .dv .ok{color:var(--good);}
  .dv .warn{color:var(--warn);}

  .dv-pain{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1fr);gap:48px;align-items:center;padding:36px 0;border-top:1px solid var(--line);}
  .dv-pain h3{font:400 clamp(28px,3.4vw,40px)/1 'Bebas Neue',sans-serif;letter-spacing:.01em;text-wrap:balance;}
  .dv-pain p{margin-top:12px;max-width:44ch;}
  .dv-pain .n{display:block;font:400 26px/1 'Bebas Neue',sans-serif;color:#dc2626;margin-bottom:10px;}

  .dv-plans{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;}
  .dv-plan{display:flex;flex-direction:column;background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:26px;}
  .dv-plan h3{font:700 13px/1.2 var(--xd-font-body);letter-spacing:.12em;text-transform:uppercase;color:var(--soft);}
  .dv-plan .amt{font:400 58px/1 'Bebas Neue',sans-serif;margin-top:12px;}
  .dv-plan .amt small{font:400 15px/1 var(--xd-font-body);color:var(--soft);margin-left:3px;}
  .dv-plan .caps{font-size:13px;color:var(--soft);margin-top:6px;}
  .dv-plan ul{list-style:none;flex:1;margin:20px 0 24px;}
  .dv-plan li{display:flex;gap:10px;font-size:14px;margin-top:10px;}
  .dv-plan li svg{flex-shrink:0;margin-top:3px;color:#dc2626;}
  .dv-after{margin-top:22px;font-size:14px;color:var(--soft);display:flex;flex-wrap:wrap;gap:8px 28px;}
  .dv-after a{color:var(--ink);font-weight:700;text-decoration-color:#dc2626;text-underline-offset:4px;}

  .dv-faq{max-width:760px;}
  .dv-faq details{border-top:1px solid var(--line);}
  .dv-faq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:14px;padding:18px 0;font-weight:700;}
  .dv-faq summary::-webkit-details-marker{display:none;}
  .dv-faq summary svg{flex-shrink:0;color:var(--soft);transition:transform .2s;}
  .dv-faq details[open] summary svg{transform:rotate(180deg);}
  .dv-faq details p{font-size:14px;color:var(--soft);padding-bottom:20px;line-height:1.7;}
  .dv-more{margin-top:16px;}

  .dv-final{margin-top:96px;border-top:1px solid var(--line);background:radial-gradient(60% 90% at 50% 100%,#1b2438 0%,var(--bg) 75%);text-align:center;padding:80px 0;}
  .dv-final p{margin:14px auto 28px;max-width:46ch;}
  .dv-foot{border-top:1px solid var(--line);padding:36px 0;font-size:13px;color:var(--soft);}
  .dv-foot-in{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:20px;}
  .dv-foot nav{display:flex;flex-wrap:wrap;gap:6px 24px;}

  .dv-reveal{opacity:0;transform:translateY(18px);transition:opacity .6s ease,transform .6s ease;}
  .dv-reveal.in{opacity:1;transform:none;}
  .dv-reveal .dv-row{opacity:0;transition:opacity .5s ease;}
  .dv-reveal.in .dv-row{opacity:1;}
  .dv-reveal.in .dv-row:nth-child(3){transition-delay:.12s;}
  .dv-reveal.in .dv-row:nth-child(4){transition-delay:.24s;}
  .dv-reveal.in .dv-row:nth-child(5){transition-delay:.36s;}
  .dv-reveal.in .dv-row:nth-child(6){transition-delay:.48s;}

  @media(max-width:860px){
    .dv-wrap{padding-left:18px;padding-right:18px;}
    .dv-hide-sm{display:none!important;}
    .dv-nav-r{gap:12px;}
    .dv-nav .dv-btn{min-height:36px;padding:0 12px;font-size:13px;}
    .dv-hero{background:radial-gradient(90% 34% at 50% 18%,#1b2438 0%,var(--bg) 78%);}
    .dv-hero-in{grid-template-columns:minmax(0,1fr);padding-top:20px;padding-bottom:32px;}
    .dv-car{order:-1;width:100%;}
    .dv-hero p.sub{font-size:16px;margin-top:12px;}
    .dv-acts{flex-direction:column;margin-top:20px;}
    .dv-price-line{text-align:center;}
    .dv-strip-in{grid-template-columns:minmax(0,1fr);}
    .dv-strip-in div{padding:14px 0;border-left:0;border-top:1px solid var(--line);}
    .dv-strip-in div:first-child{border-top:0;}
    .dv-sec{padding-top:64px;}
    .dv-pain{grid-template-columns:minmax(0,1fr);gap:20px;padding:30px 0;}
    .dv-plans{grid-template-columns:minmax(0,1fr);}
    .dv-final{margin-top:72px;padding:56px 0;}
  }

  @media(prefers-reduced-motion:reduce){
    .dv-car{animation:none;}
    .dv-reveal,.dv-reveal .dv-row{opacity:1;transform:none;transition:none;}
  }
`;

// ─── Data ────────────────────────────────────────────────────────────────────
// Copy lives in i18n (shiftos.*) so the page is fully EN/BM. The cars and
// figures below are SAMPLE rows, labelled "Contoh data" on screen. They must
// agree with each other from screen to screen (price, profit, lead count).
const DEALER_PLANS = ["dealer_starter", "dealer_growth", "dealer_pro"];
const FAQ_FIRST = [0, 1, 2, 3, 5]; // the five shown before "show all"
const waLink = (text) => `https://wa.me/${OPS_WHATSAPP}?text=${encodeURIComponent(text)}`;

const STOCK = [
  { car: "2022 Toyota Alphard 2.5",   price: "RM238,000", meta: "alphard", status: "booking",   tone: "ok" },
  { car: "2021 Honda Civic 1.5 TC",   price: "RM108,000", meta: "civic",   status: "available", tone: "" },
  { car: "2020 Mazda CX-5 2.0",       price: "RM94,800",  meta: "cx5",     status: "aged",      tone: "warn" },
  { car: "2019 Perodua Myvi 1.5 AV",  price: "RM43,500",  meta: "myvi",    status: "sold",      tone: "ok" },
];
const LEADS = [
  { name: "Azman",    car: "Honda Civic 1.5 TC",   meta: "l1", tone: "warn" },
  { name: "Mei Ling", car: "Toyota Alphard 2.5",   meta: "l2", tone: "" },
  { name: "Kumar",    car: "Honda Civic 1.5 TC",   meta: "l3", tone: "" },
];
const COSTS = [["sell", "RM238,000"], ["buy", "RM222,000"], ["recon", "RM6,800"], ["other", "RM800"]];
const HANDOVER = [["loan", "done"], ["puspakom", "done"], ["jpj", "now"], ["roadtax", "todo"]];

function Screen({ title, note, children }) {
  return (
    <div className="dv-screen">
      <div className="dv-screen-hd"><b>{title}</b><span>{note}</span></div>
      {children}
    </div>
  );
}

function Reveal({ children, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) { el.classList.add("in"); return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add("in"); io.disconnect(); }
    }, { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`dv-reveal ${className}`}>{children}</div>;
}

const Logo = ({ height = 20 }) => (
  <Link to="/shiftos" aria-label="DrevoOS" style={{ display: "flex", alignItems: "center" }}>
    <img src="/drevo-logo-white.png" alt="Drevo" width="688" height="120" style={{ height, width: "auto", display: "block" }} />
  </Link>
);

const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

// ─── Main page ────────────────────────────────────────────────────────────────
export default function ShiftOSPage() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith("en");
  // Title, description and FAQ follow the language (I18N-5); the FAQ schema is built from the same list the page shows.
  const SEO_DESC = t("shiftos.faq.desc");
  const FAQS = t("shiftos.faq.items", { returnObjects: true });
  const FAQ_LD = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  const setLang = (lng) => i18n.changeLanguage(lng);
  const [allFaq, setAllFaq] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const demoHref = waLink(t("shiftos.wa.demo"));

  useEffect(() => {
    const s = document.createElement("style");
    s.textContent = STYLES;
    document.head.appendChild(s);
    return () => { document.head.removeChild(s); };
  }, []);

  useEffect(() => trackPageView(supabase, "/shiftos", "landing_page_view"), []);

  useEffect(() => {
    // Salesman plans live on /for-salesmen; old salesman deep links go there.
    const params = new URLSearchParams(location.search);
    if (params.get("for") === "salesman" || location.hash === "#salesmen") {
      params.delete("for");
      const q = params.toString();
      navigate(`/for-salesmen${q ? `?${q}` : ""}`, { replace: true });
      return undefined;
    }
    if (!location.hash) return undefined;
    const timer = setTimeout(() => goTo(location.hash.slice(1)), 150);
    return () => clearTimeout(timer);
  }, [location.hash, location.search, navigate]);

  const demoButton = (
    <a href={demoHref} target="_blank" rel="noopener noreferrer" className="dv-btn xd-crimson-fill">
      <MessageCircle size={17} aria-hidden="true" /> {t("shiftos.cta.demo")}
    </a>
  );
  const faqShown = (i) => allFaq || FAQ_FIRST.includes(i);

  return (
    <div className="dv">
      <Helmet>
        <html lang={isEn ? "en" : "ms"} />
        <title>{t("shiftos.faq.title_tag")}</title>
        <meta name="description" content={SEO_DESC} />
        <meta name="keywords" content={SEO_KEYWORDS} />
        <meta name="theme-color" content="#080c14" />
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
        <link rel="canonical" href="https://drevo.my/shiftos" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={t("shiftos.faq.og_title")} />
        <meta property="og:locale" content={isEn ? "en_MY" : "ms_MY"} />
        <meta property="og:description" content={SEO_DESC} />
        <meta property="og:url" content="https://drevo.my/shiftos" />
        <meta property="og:site_name" content="DrevoOS by Drevo" />
        <meta property="og:image" content={OG_IMAGES.dealers} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:image" content={OG_IMAGES.dealers} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={t("shiftos.faq.og_title")} />
        <meta name="twitter:description" content={SEO_DESC} />
        <script type="application/ld+json">{JSON.stringify(SOFTWARE_LD)}</script>
        <script type="application/ld+json">{JSON.stringify(FAQ_LD)}</script>
      </Helmet>

      <nav className="dv-nav">
        <div className="dv-wrap dv-nav-in">
          <Logo />
          <div className="dv-nav-r">
            <button type="button" className="dv-link dv-hide-sm" onClick={() => goTo("features")}>{t("shiftos.nav.features")}</button>
            <button type="button" className="dv-link dv-hide-sm" onClick={() => goTo("pricing")}>{t("shiftos.nav.pricing")}</button>
            <Link to="/login" className="dv-link">{t("shiftos.nav.login")}</Link>
            <div className="dv-lang">
              <button type="button" onClick={() => setLang("en")} aria-label="Switch to English" aria-pressed={isEn}>EN</button>
              <button type="button" onClick={() => setLang("ms")} aria-label="Tukar ke Bahasa Malaysia" aria-pressed={!isEn}>BM</button>
            </div>
            <a href={demoHref} target="_blank" rel="noopener noreferrer" className="dv-btn xd-crimson-fill">
              <span><span className="dv-hide-sm">WhatsApp </span>Demo</span>
            </a>
          </div>
        </div>
      </nav>

      <header className="dv-hero">
        <div className="dv-wrap dv-hero-in">
          <div>
            <h1 className="dv-h">{t("shiftos.hero.title")} <em>{t("shiftos.hero.accent")}</em></h1>
            <p className="sub dv-soft">{t("shiftos.hero.subtitle")}</p>
            <div className="dv-acts">
              {demoButton}
              <button type="button" className="dv-btn" onClick={() => goTo("features")}>{t("shiftos.cta.see")}</button>
            </div>
            <p className="dv-price-line dv-soft">{t("shiftos.hero.from", { price: PLAN_CONFIG.dealer_starter.price })}</p>
          </div>
          <img className="dv-car" src="/home/seal-cutout.webp" alt="" width="1240" height="580" />
        </div>
      </header>

      <div className="dv-strip">
        <div className="dv-wrap dv-strip-in">
          {["stock", "lead", "profit"].map((k) => (
            <div key={k}><b>{t(`shiftos.strip.${k}.title`)}</b><span>{t(`shiftos.strip.${k}.desc`)}</span></div>
          ))}
        </div>
      </div>

      <section id="features" className="dv-sec dv-wrap">
        <header>
          <h2 className="dv-h">{t("shiftos.board.heading")}</h2>
          <p className="dv-soft">{t("shiftos.board.sub")}</p>
        </header>
        <Reveal>
          <Screen title={t("shiftos.board.title")} note={t("shiftos.sample")}>
            {STOCK.map((r) => (
              <div key={r.car} className="dv-row">
                <b>{r.car}</b><span className="v">{r.price}</span>
                <span className="m">{t(`shiftos.board.meta.${r.meta}`)}</span>
                <span className={`s ${r.tone}`}>{t(`shiftos.board.status.${r.status}`)}</span>
              </div>
            ))}
          </Screen>
        </Reveal>
      </section>

      <section className="dv-sec dv-wrap">
        <header><h2 className="dv-h">{t("shiftos.problems.heading")}</h2></header>

        <Reveal className="dv-pain">
          <div>
            <span className="n">1</span>
            <h3>{t("shiftos.problems.lead.title")}</h3>
            <p className="dv-soft">{t("shiftos.problems.lead.desc")}</p>
          </div>
          <Screen title={t("shiftos.problems.lead.screen")} note={t("shiftos.sample")}>
            {LEADS.map((r) => (
              <div key={r.name} className="dv-row">
                <b>{r.name}</b><span className="s ok">WhatsApp</span>
                <span className="m">{r.car}</span><span className={`s ${r.tone}`}>{t(`shiftos.problems.lead.meta.${r.meta}`)}</span>
              </div>
            ))}
          </Screen>
        </Reveal>

        <Reveal className="dv-pain">
          <div>
            <span className="n">2</span>
            <h3>{t("shiftos.problems.profit.title")}</h3>
            <p className="dv-soft">{t("shiftos.problems.profit.desc")}</p>
          </div>
          <Screen title="2022 Toyota Alphard 2.5" note={t("shiftos.sample")}>
            {COSTS.map(([k, v]) => (
              <div key={k} className="dv-row"><span className="m">{t(`shiftos.problems.profit.rows.${k}`)}</span><span className="v">{v}</span></div>
            ))}
            <div className="dv-row total"><b>{t("shiftos.problems.profit.total")}</b><span className="v ok">RM8,400</span></div>
          </Screen>
        </Reveal>

        <Reveal className="dv-pain">
          <div>
            <span className="n">3</span>
            <h3>{t("shiftos.problems.jpj.title")}</h3>
            <p className="dv-soft">{t("shiftos.problems.jpj.desc")}</p>
          </div>
          <Screen title="2019 Perodua Myvi 1.5 AV" note={t("shiftos.sample")}>
            {HANDOVER.map(([k, state]) => (
              <div key={k} className="dv-row">
                <b>{t(`shiftos.problems.jpj.steps.${k}`)}</b>
                <span className={`s ${state === "done" ? "ok" : state === "now" ? "warn" : "dv-soft"}`}>{t(`shiftos.problems.jpj.states.${state}`)}</span>
              </div>
            ))}
          </Screen>
        </Reveal>
      </section>

      <section id="pricing" className="dv-sec dv-wrap">
        <header>
          <h2 className="dv-h">{t("shiftos.pricing.title")}</h2>
          <p className="dv-soft">{t("shiftos.pricing.subtitle")}</p>
        </header>
        <div className="dv-plans">
          {DEALER_PLANS.map((k) => {
            const cfg = PLAN_CONFIG[k];
            const feats = t(`shiftos.pricing.plans.${k}.features`, { returnObjects: true });
            return (
              <div key={k} className="dv-plan">
                <h3>{cfg.label}</h3>
                <p className="amt">RM{cfg.price}<small>{t("shiftos.pricing.perMonth")}</small></p>
                <p className="caps">{cfg.listingCap} {t("shiftos.pricing.listings")} · {cfg.seatCap} {t("shiftos.pricing.seats")}</p>
                <ul>
                  {(Array.isArray(feats) ? feats : []).map((f) => (
                    <li key={f}><Check size={15} aria-hidden="true" />{f}</li>
                  ))}
                </ul>
                <a href={waLink(t("shiftos.wa.plan", { plan: cfg.label }))} target="_blank" rel="noopener noreferrer" className="dv-btn">{t("shiftos.cta.demo")}</a>
              </div>
            );
          })}
        </div>
        <div className="dv-after">
          <span>{t("shiftos.pricing.needMore")} <a href={demoHref} target="_blank" rel="noopener noreferrer">{t("shiftos.pricing.talkToTeam")}</a></span>
          <span>{t("shiftos.pricing.solo")} <Link to="/for-salesmen">{t("shiftos.pricing.soloLink")}</Link></span>
        </div>
      </section>

      <section className="dv-sec dv-wrap">
        <header><h2 className="dv-h">{t("shiftos.faq.title")}</h2></header>
        <div className="dv-faq">
          {FAQS.map((f, i) => (
            <details key={i} hidden={!faqShown(i)}>
              <summary><span>{f.q}</span><ChevronDown size={16} aria-hidden="true" /></summary>
              <p>{f.a}</p>
            </details>
          ))}
          {!allFaq && <button type="button" className="dv-btn dv-more" onClick={() => setAllFaq(true)}>{t("shiftos.faq.more")}</button>}
        </div>
      </section>

      <section className="dv-final">
        <div className="dv-wrap">
          <h2 className="dv-h">{t("shiftos.finalCta.title")}</h2>
          <p className="dv-soft">{t("shiftos.finalCta.subtitle")}</p>
          {demoButton}
        </div>
      </section>

      <footer className="dv-foot">
        <div className="dv-wrap dv-foot-in">
          <div>
            <Logo height={17} />
            <p style={{ marginTop: 10 }}>© {new Date().getFullYear()} {t("shiftos.footer.copyright")}</p>
          </div>
          <nav>
            <button type="button" className="dv-link" onClick={() => goTo("features")}>{t("shiftos.footer.features")}</button>
            <button type="button" className="dv-link" onClick={() => goTo("pricing")}>{t("shiftos.footer.pricing")}</button>
            <Link to="/login" className="dv-link">{t("shiftos.footer.login")}</Link>
            <Link to="/" className="dv-link">drevo.my</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
