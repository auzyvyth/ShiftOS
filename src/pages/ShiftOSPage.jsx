// The Drevo DMS page, /dms (the old /shiftos link redirects there, App.jsx + vercel.json).
// Reads PLAN_CONFIG (prices, car limits, seats) and the shiftos.* strings in i18n/locales.
// Writes one page view, still counted under "/shiftos" so the console's numbers carry on.
// The crawler copy of this page is STATIC_PAGES["/dms"] in api/og.js.
import React, { useEffect, useRef, useState, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet";
import { useTranslation } from "react-i18next";
import {
  Share2, Wallet, Users, Bot, Globe, MessageCircle, ArrowRight, Check, ClipboardCheck, Landmark, BellRing, LineChart, ShieldCheck, Receipt, UserCheck, Calculator, Briefcase, ChevronRight, Car, Building2, ChevronDown, TrendingUp,
} from "lucide-react";
import { PLAN_CONFIG, OPS_WHATSAPP } from "../utils/planConfig";
import { supabase } from "../supabaseClient";
import { trackPageView } from "../utils/analytics";
import HeroShowcase from "../components/shiftos/HeroShowcase";
import { PAIN_PREVIEWS } from "../components/shiftos/PainPreviews";
import { FEATURE_SCREENS } from "../components/shiftos/FeatureScreens";
import { OG_IMAGES } from "../config/ogImages";
import InfoHint from "../components/ui/InfoHint";

// ─── SEO / AEO (GEO) ─────────────────────────────────────────────────────────
// Keyword-dense meta, schema markup and an FAQ block so Drevo DMS surfaces for the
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
  name: "Drevo DMS",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: "https://drevo.my/dms",
  description:
    "Drevo DMS is a used car dealer software Malaysia (used car DMS) — sistem urus stok kereta terpakai for inventory management, leads CRM, sales records, salesman commission tracking and profit analytics. Built for Malaysian used car dealers and salesmen.",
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
    "HP loan tracking, F&I add-ons & revenue analytics",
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
// Deep red glass, from the owner's reference: a red-to-near-black gradient with a
// few specks, glassy pill navigation, and a white active tab that flows into a
// white content panel. The product previews stay white, as the app looks today.
const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap');

  .sos *{box-sizing:border-box;margin:0;padding:0;}
  .sos{
    font-family:var(--xd-font-body);
    background:#0d0103;
    min-height:100vh;
    color:#fff;
    overflow-x:clip;
    -webkit-font-smoothing:antialiased;
    -moz-osx-font-smoothing:grayscale;
  }
  .sos-wrap{max-width:1160px;margin:0 auto;padding:0 24px;}
  .sos-band{padding:104px 0;}

  /* ── Backdrops ── */
  .sos-hero-bg{
    margin-top:-78px;padding-top:78px;
    background:radial-gradient(110% 62% at 50% 0%,#c2142b 0%,#93101f 30%,#560712 52%,#24030a 76%,#0d0103 100%);
  }
  .sos-deep{background:radial-gradient(75% 42% at 50% 45%,rgba(138,12,30,0.42),transparent 100%);}
  .sos-stars{position:relative;isolation:isolate;}
  .sos-stars::after{
    content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;
    background-image:
      radial-gradient(1.4px 1.4px at 8% 22%,rgba(255,255,255,0.75),transparent),
      radial-gradient(1px 1px at 23% 9%,rgba(255,255,255,0.55),transparent),
      radial-gradient(1.2px 1.2px at 37% 34%,rgba(255,255,255,0.4),transparent),
      radial-gradient(1px 1px at 58% 14%,rgba(255,255,255,0.6),transparent),
      radial-gradient(1.6px 1.6px at 71% 41%,rgba(255,255,255,0.45),transparent),
      radial-gradient(1px 1px at 86% 18%,rgba(255,255,255,0.65),transparent),
      radial-gradient(1.2px 1.2px at 94% 62%,rgba(255,255,255,0.35),transparent),
      radial-gradient(1px 1px at 15% 71%,rgba(255,255,255,0.3),transparent);
    background-size:560px 430px;
    -webkit-mask-image:linear-gradient(#000,#000 35%,transparent 85%);mask-image:linear-gradient(#000,#000 35%,transparent 85%);
  }
  .sos-glass{
    background:linear-gradient(180deg,rgba(255,255,255,0.11),rgba(255,255,255,0.04));
    border:1px solid rgba(255,255,255,0.15);border-radius:24px;
    box-shadow:inset 0 1px 0 rgba(255,255,255,0.13),0 24px 60px -36px rgba(0,0,0,0.8);
  }
  .sos-orb{
    width:46px;height:46px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;color:#fff;
    background:linear-gradient(160deg,rgba(255,255,255,0.3),rgba(255,255,255,0.06));
    border:1px solid rgba(255,255,255,0.3);box-shadow:inset 0 1px 0 rgba(255,255,255,0.35),0 8px 20px -10px rgba(0,0,0,0.6);
  }

  /* ── Scroll progress bar ── */
  .sos-progress{position:fixed;top:0;left:0;right:0;height:3px;z-index:200;pointer-events:none;}
  .sos-progress > div{height:100%;width:100%;background:#ff4d5e;transform-origin:0 50%;transform:scaleX(0);}

  /* ── Floating glass nav ── */
  .sos-nav{position:sticky;top:10px;z-index:100;margin-top:10px;height:68px;padding:0 12px;transition:transform .28s ease;}
  .sos.nav-hidden .sos-nav{transform:translateY(calc(-100% - 20px));}
  .sos.nav-hidden .sos-nav:focus-within{transform:none;}
  .sos-nav-bar{
    max-width:1112px;margin:0 auto;height:60px;display:flex;align-items:center;justify-content:space-between;gap:10px;
    padding:0 9px 0 22px;border-radius:999px;background:rgba(48,3,11,0.74);border:1px solid rgba(255,255,255,0.18);
    backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);
    box-shadow:inset 0 1px 0 rgba(255,255,255,0.12),0 16px 36px -20px rgba(0,0,0,0.85);
  }
  .sos-link{background:none;border:none;color:rgba(255,255,255,0.8);font-family:inherit;font-size:14px;font-weight:500;cursor:pointer;text-decoration:none;border-radius:999px;}
  .sos-nav-links .sos-link{padding:9px 15px;}
  .sos-link:hover{color:#fff;}
  .sos-nav-links .sos-link:hover{background:rgba(255,255,255,0.12);}

  /* ── Typography ── */
  .sos-h{font-family:'Bebas Neue',sans-serif;font-weight:400;letter-spacing:.015em;line-height:1;text-wrap:balance;}
  .sos-h2{font-size:56px;margin-bottom:14px;}
  .sos-accent{background:linear-gradient(180deg,#ffd0d4,#ff5f6e);-webkit-background-clip:text;background-clip:text;color:transparent;}
  .sos-kicker{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#ff919a;margin-bottom:14px;}
  .sos-sub{font-size:16px;color:rgba(255,255,255,0.76);max-width:560px;margin:0 auto;line-height:1.65;}
  .sos-head{text-align:center;margin-bottom:64px;}

  /* ── Buttons: white is the main action, like the active tab ── */
  .sos-btn{
    display:inline-flex;align-items:center;justify-content:center;gap:9px;border-radius:999px;
    padding:14px 28px;font-family:inherit;font-weight:700;font-size:15px;line-height:1.2;
    cursor:pointer;text-decoration:none;white-space:nowrap;border:1px solid transparent;
    transition:transform .15s;
  }
  .sos-btn:hover{transform:translateY(-2px);}
  .sos-btn:focus-visible{outline:2px solid #ff919a;outline-offset:3px;}
  .sos-btn-main{background:#fff;color:#8c0a1a;box-shadow:0 12px 30px -12px rgba(255,90,105,0.75);}
  .sos-btn-line{background:rgba(255,255,255,0.1);color:#fff;border-color:rgba(255,255,255,0.3);}
  .sos-card .sos-btn-main{background:linear-gradient(180deg,#c2142b,#7d0917);color:#fff;}
  .sos-card .sos-btn-line{background:#fff;color:#0b0d12;border-color:#d9dce1;}

  /* ── Jump pills under the hero ── */
  .sos-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:34px;}
  .sos-chip{display:inline-flex;align-items:center;gap:7px;padding:9px 15px;border-radius:999px;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.18);color:#fff;font-size:13px;font-weight:600;text-decoration:none;white-space:nowrap;}
  .sos-chip:hover{background:#fff;color:#8c0a1a;}

  /* ── Glass tray under the dashboard ── */
  .sos-hero-stage{margin-top:56px;padding:18px 10px 6px;border-radius:40px;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.15);box-shadow:inset 0 1px 0 rgba(255,255,255,0.14),0 70px 120px -60px rgba(255,45,70,0.65);}
  .hs-root{color:#111827;}

  /* ── Hero showcase (coded dashboard frames) ── */
  .hs-in{opacity:0;transform:translateY(18px);animation:sos-rise .8s cubic-bezier(.2,.7,.2,1) forwards;}
  .hs-line{stroke-dasharray:520;stroke-dashoffset:520;animation:sos-draw 1.8s cubic-bezier(.5,0,.2,1) .9s forwards;}
  @keyframes sos-rise{to{opacity:1;transform:none;}}
  @keyframes sos-draw{to{stroke-dashoffset:0;}}

  /* ── Rows: words beside a screen, alternating sides ── */
  .sos-ps{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:64px;align-items:center;}
  .sos-ps.rev .sos-ps-copy{order:2;}
  .sos-rows{display:flex;flex-direction:column;gap:104px;}
  .sos-row-title{font-size:26px;font-weight:700;margin-bottom:14px;line-height:1.25;letter-spacing:-.01em;}
  .sos-row-desc{font-size:15px;color:rgba(255,255,255,0.76);line-height:1.7;margin-bottom:20px;}
  .sos-ps-quote{font-size:14px;color:rgba(255,255,255,0.72);line-height:1.65;padding-left:16px;border-left:3px solid #ff5f6e;}
  .sos-ps-stage{padding:28px;border-radius:32px;min-width:0;}
  .pp-frame{background:#fff;color:#111827;border-radius:20px;overflow:hidden;box-shadow:0 34px 70px -34px rgba(255,45,70,0.55),0 14px 34px -14px rgba(0,0,0,0.5);}
  .sos-list{list-style:none;}
  .sos-list li{display:flex;gap:10px;align-items:flex-start;font-size:14.5px;line-height:1.55;margin-bottom:11px;}
  .sos-list svg{color:#c2142b;flex-shrink:0;margin-top:3px;}

  /* ── Feature app: glass side menu, white tab flowing into a white panel ── */
  .sos-app{
    display:grid;grid-template-columns:258px minmax(0,1fr);border-radius:38px;padding:14px 14px 14px 0;
    background:linear-gradient(180deg,#bd142a 0%,#870d1c 14%,#4c0610 45%,#24030a 100%);
    border:1px solid rgba(255,255,255,0.2);box-shadow:inset 0 1px 0 rgba(255,255,255,0.2),0 70px 120px -70px rgba(255,45,70,0.7);
  }
  .sos-rail{position:sticky;top:86px;padding:8px 0 30px 14px;display:flex;flex-direction:column;gap:8px;transition:top .28s ease;}
  .sos.nav-hidden .sos-rail{top:14px;}
  .sos-rail-brand{display:flex;align-items:center;gap:11px;padding:0 0 18px 2px;font-weight:700;font-size:14px;}
  .sos-tab{
    position:relative;display:flex;align-items:center;gap:11px;width:calc(100% - 16px);height:44px;padding:0 16px;
    border:none;border-radius:999px;background:rgba(255,255,255,0.09);color:#fff;cursor:pointer;
    font-family:inherit;font-size:13.5px;font-weight:600;text-align:left;white-space:nowrap;
  }
  .sos-tab:hover{background:rgba(255,255,255,0.17);}
  .sos-tab:focus-visible{outline:2px solid #ff919a;outline-offset:2px;}
  .sos-tab svg{flex-shrink:0;}
  .sos-tab.on{width:100%;background:#fff;color:#8c0a1a;border-radius:999px 0 0 999px;}
  .sos-tab.on::before,.sos-tab.on::after{content:'';position:absolute;right:0;width:20px;height:20px;pointer-events:none;}
  .sos-tab.on::before{top:-20px;background:radial-gradient(circle at 0 0,transparent 19.5px,#fff 20px);}
  .sos-tab.on::after{bottom:-20px;background:radial-gradient(circle at 0 100%,transparent 19.5px,#fff 20px);}
  .sos-panel{background:#fff;color:#0b0d12;border-radius:26px;min-width:0;padding:0 44px;}
  .sos-feature{scroll-margin-top:96px;padding:56px 0;border-top:1px solid #f0eaeb;}
  .sos-feature:first-child{border-top:none;}
  .sos-fhead{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:36px;margin-bottom:30px;align-items:end;}
  .sos-panel .sos-row-desc{color:#4b5563;margin-bottom:0;}
  .sos-panel .sos-list li{color:#1f2937;}
  .sos-fstage{background:linear-gradient(180deg,#fbf1f2,#f4e9eb);border-radius:24px;padding:28px;}
  .sos-fstage > div{max-width:640px;margin:0 auto;}
  .sos-fstage.wide{padding:18px;}
  .sos-fstage.wide > div{max-width:none;}
  .sos-panel .pp-frame{box-shadow:0 1px 3px rgba(60,5,12,0.08),0 24px 50px -30px rgba(90,6,18,0.45);}
  /* Phones: drop the secondary columns and let the rest take the room. */
  @media(max-width:420px){
    .pp-sm-hide{display:none!important;}
    .pp-stock{grid-template-columns:minmax(0,1fr) auto auto!important;}
  }

  /* ── Cards ── */
  .sos-card{background:#fff;color:#0b0d12;border-radius:24px;box-shadow:0 30px 60px -36px rgba(0,0,0,0.9);}

  /* ── Scroll reveal ── */
  .sos-reveal{opacity:0;transform:translateY(22px);transition:opacity .65s ease,transform .65s ease;}
  .sos-reveal.in{opacity:1;transform:none;}

  /* ── Path chooser ── */
  .sos-path-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;max-width:760px;margin:0 auto 44px;}
  .sos-path{
    position:relative;text-align:left;cursor:pointer;border-radius:24px;padding:26px 26px 24px;
    background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);font-family:inherit;color:#fff;width:100%;
    transition:background .25s,transform .2s;
  }
  .sos-path:hover{transform:translateY(-3px);}
  .sos-path:focus-visible{outline:2px solid #ff919a;outline-offset:3px;}
  .sos-path.on{background:#fff;color:#0b0d12;border-color:#fff;}
  .sos-path.on .sos-orb{background:linear-gradient(180deg,#c2142b,#7d0917);border-color:transparent;}
  .sos-path .tick{position:absolute;top:16px;right:16px;width:22px;height:22px;border-radius:50%;border:1.5px solid rgba(255,255,255,0.4);display:flex;align-items:center;justify-content:center;color:transparent;}
  .sos-path.on .tick{background:#c2142b;border-color:#c2142b;color:#fff;}

  /* ── Pricing (carousel on phones) ── */
  .sos-price-track{display:grid;gap:18px;}
  @media(max-width:860px){
    .sos-price-track{display:flex;gap:16px;overflow-x:scroll;scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding:4px 24px 20px;margin:0 -24px;}
    .sos-price-track::-webkit-scrollbar{display:none;}
    .sos-price-card-wrap{flex:0 0 82vw;max-width:340px;scroll-snap-align:center;}
    .sos-price-dots{display:flex!important;}
  }
  .sos-price-dots{display:none;justify-content:center;gap:7px;margin-top:18px;}
  .sos-dot{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,0.3);border:none;cursor:pointer;padding:0;}
  .sos-dot.on{background:#fff;transform:scale(1.3);}
  .sos-pc{padding:32px;display:flex;flex-direction:column;height:100%;}

  .sos-stats-grid{display:grid;grid-template-columns:repeat(4,1fr);padding:30px 8px;}
  .sos-roles{display:grid;grid-template-columns:repeat(5,1fr);gap:14px;}

  @media(prefers-reduced-motion:reduce){
    .sos-nav,.sos-rail{transition:none;}
    .sos-reveal{opacity:1;transform:none;}
    .hs-in{animation:none;opacity:1;transform:none;}
    .hs-line{animation:none;stroke-dashoffset:0;}
  }

  @media(max-width:860px){
    .sos-nav-links{display:none!important;}
    .sos-nav-bar{padding:0 7px 0 16px;}
    /* Compact nav button on phones so the longer BM label ("Mula Percuma") stays on one line. */
    .sos-nav .sos-btn{padding:9px 13px;font-size:12px;gap:6px;}
    .sos-band{padding:68px 0;}
    .sos-head{margin-bottom:40px;}
    .sos-h2{font-size:42px;}
    .sos-hero-h1{font-size:46px!important;}
    .sos-hero-sub{font-size:16px!important;}
    .sos-ps{grid-template-columns:minmax(0,1fr);gap:24px;}
    .sos-ps.rev .sos-ps-copy{order:0;}
    .sos-rows{gap:68px;}
    .sos-row-title{font-size:22px;}
    .sos-ps-stage{padding:12px;border-radius:24px;}
    .sos-chips{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;margin-left:-24px;margin-right:-24px;padding:0 24px 4px;scrollbar-width:none;}
    .sos-hero-stage{margin-left:-12px;margin-right:-12px;border-radius:26px;padding:12px 6px 4px;}
    .sos-stats-grid{grid-template-columns:1fr 1fr;row-gap:28px;}
    .sos-roles{grid-template-columns:1fr 1fr;}
    .sos-path-grid{grid-template-columns:1fr;}
    .sos-cta-btns{flex-direction:column;align-items:stretch!important;}
    .sos-footer-inner{flex-direction:column!important;gap:28px!important;}

    /* The side menu folds into a row of round icons; the open one shows its name. */
    .sos-app{display:block;padding:0;border:none;background:none;box-shadow:none;margin:0 -12px;}
    .sos-side{display:contents;}
    .sos-rail{
      top:80px;z-index:50;flex-direction:row;gap:6px;padding:7px;margin-bottom:10px;overflow-x:auto;scrollbar-width:none;
      border-radius:999px;background:linear-gradient(90deg,#a81026,#5a0712);border:1px solid rgba(255,255,255,0.22);
      box-shadow:0 14px 30px -16px rgba(0,0,0,0.85);
    }
    .sos.nav-hidden .sos-rail{top:8px;}
    .sos-rail::-webkit-scrollbar{display:none;}
    .sos-rail-brand{display:none;}
    .sos-tab,.sos-tab.on{width:auto;flex:0 0 auto;height:40px;min-width:40px;padding:0;justify-content:center;border-radius:999px;gap:8px;}
    .sos-tab.on{padding:0 15px;}
    .sos-tab.on::before,.sos-tab.on::after{display:none;}
    .sos-tab span{display:none;}
    .sos-tab.on span{display:inline;}
    .sos-panel{padding:0 16px;border-radius:24px;}
    .sos-feature{padding:40px 0;scroll-margin-top:146px;}
    .sos-fhead{grid-template-columns:minmax(0,1fr);gap:18px;margin-bottom:22px;}
    .sos-fstage,.sos-fstage.wide{padding:10px;border-radius:20px;}
  }
`;

// ─── Data ────────────────────────────────────────────────────────────────────
// Copy lives in i18n (shiftos.*) so the page is fully EN/BM. These arrays hold
// only the icon + the translation-key id for each item.
const PAIN_SOLUTIONS = [
  { Icon: Wallet,         key: "p1" },
  { Icon: ClipboardCheck, key: "p2" },
  { Icon: Users,          key: "p3" },
  { Icon: Landmark,       key: "p4" },
  { Icon: Globe,          key: "p5" },
  { Icon: BellRing,       key: "p6" },
];

const FEATURES = [
  { Icon: Car, key: "inventory" },
  { Icon: LineChart, key: "crm" },
  { Icon: Users, key: "team" },
  { Icon: Landmark, key: "fi" },
  { Icon: ClipboardCheck, key: "postsale" },
  { Icon: Receipt, key: "documents" },
  { Icon: Wallet, key: "ownerpnl" },
  { Icon: TrendingUp, key: "market" },
  { Icon: Globe, key: "storefront" },
  { Icon: Share2, key: "social" },
  { Icon: ShieldCheck, key: "security" },
  { Icon: Bot, key: "ai" },
];

const TEAM_ROLES = [
  { Icon: UserCheck,   key: "salesman" },
  { Icon: Briefcase,   key: "fi" },
  { Icon: Calculator,  key: "accountant" },
  { Icon: LineChart,   key: "manager" },
  { Icon: ShieldCheck, key: "admin" },
];

const PLAN_META = {
  salesman_lite: { to: "/salesman-onboarding/lite",    variant: "outline" },
  salesman_full: { to: "/salesman-onboarding/premium", variant: "primary" },
  dealer_starter:{ to: "/dealer-onboarding/starter",   variant: "outline" },
  dealer_growth: { to: "/dealer-onboarding/growth",    variant: "primary" },
  dealer_pro:    { to: "/dealer-onboarding/pro",       variant: "outline" },
};

const SALESMAN_PLANS = ["salesman_lite", "salesman_full"];
const DEALER_PLANS   = ["dealer_starter", "dealer_growth", "dealer_pro"];
const WA = "https://wa.me/601111521742?text=Hi%2C%20I%27m%20interested%20in%20Drevo%20for%20my%20dealership";

// ─── Scroll progress bar, and the header that hides while scrolling down ─────
function ScrollProgress() {
  const barRef = useRef(null);
  useEffect(() => {
    let raf = 0;
    let lastY = window.scrollY;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = barRef.current;
        if (!el) return;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
        el.style.transform = `scaleX(${p})`;
        // Down hides the header, any scroll up brings it back, and it always shows at the top.
        const y = window.scrollY;
        if (y < 100 || y < lastY - 6) el.closest(".sos")?.classList.remove("nav-hidden");
        else if (y > lastY + 6) el.closest(".sos")?.classList.add("nav-hidden");
        if (Math.abs(y - lastY) > 6 || y < 100) lastY = y;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);
  return <div className="sos-progress" aria-hidden="true"><div ref={barRef} /></div>;
}

// ─── Scroll reveal ────────────────────────────────────────────────────────────
function Reveal({ children, delay = 0, style }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add("in"); io.disconnect(); }
    }, { threshold: 0.1 });
    if (delay) { const t = setTimeout(() => io.observe(el), delay); return () => { clearTimeout(t); io.disconnect(); }; }
    io.observe(el);
    return () => io.disconnect();
  }, [delay]);
  return <div ref={ref} className="sos-reveal" style={style}>{children}</div>;
}

// ─── Logo ─────────────────────────────────────────────────────────────────────
function Logo({ size = 34 }) {
  return (
    <Link to="/dms" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 8 }}>
      <div>
        {/* The Drevo wordmark (one image). Height tracks the
            size prop so the nav (34) and the footer (28) stay proportional. */}
        <img src="/drevo-logo-white.png" alt="Drevo" width="688" height="120"
             style={{ height: Math.round(size * 0.62), width: "auto", display: "block" }} />
      </div>
      <span style={{ color: "#fff", fontSize: 13, fontWeight: 800, letterSpacing: ".08em" }}>DMS</span>
    </Link>
  );
}

// RM per car a month on a full plan, to the nearest 50 sen (3, 2, 1.50).
const perCar = (cfg) => {
  const v = Math.round((cfg.price / cfg.listingCap) * 2) / 2;
  return Number.isInteger(v) ? String(v) : v.toFixed(2);
};

// ─── Pricing card ─────────────────────────────────────────────────────────────
function PriceCard({ planKey }) {
  const { t } = useTranslation();
  const cfg  = PLAN_CONFIG[planKey];
  const meta = PLAN_META[planKey];
  const feats = t(`shiftos.pricing.plans.${planKey}.features`, { returnObjects: true });
  const featList = Array.isArray(feats) ? feats : [];
  const cta = t(`shiftos.pricing.plans.${planKey}.cta`);
  const primary = meta.variant === "primary";
  const planWa = `https://wa.me/${OPS_WHATSAPP}?text=${encodeURIComponent(`Hi, I'm interested in the ${cfg.label} plan on Drevo`)}`;

  return (
    <div className="sos-card sos-pc">
      <p style={{ fontSize: 12, color: "#6b7280", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 6 }}>{cfg.label}</p>
      <div style={{ marginBottom: 6 }}>
        <span className="sos-h" style={{ fontSize: 60, color: "#0b0d12" }}>
          {cfg.price === 0 ? "RM0" : `RM${cfg.price}`}
        </span>
        <span style={{ fontSize: 16, color: "#6b7280", marginLeft: 2 }}>{t("shiftos.pricing.perMonth")}</span>
      </div>
      <p style={{ fontSize: 12, color: "#6b7280", marginBottom: 24, lineHeight: 1.5 }}>
        {cfg.listingCap ?? t("shiftos.pricing.unlimited")} {t("shiftos.pricing.listings")} · {cfg.seatCap ? `${cfg.seatCap} ${cfg.seatCap === 1 ? t("shiftos.pricing.seat") : t("shiftos.pricing.seats")}` : t("shiftos.pricing.unlimitedTeam")}
        {cfg.isDealer && cfg.listingCap ? (
          <InfoHint light text={t("shiftos.pricing.perCar", { price: cfg.price.toLocaleString("en-MY"), cars: cfg.listingCap, per: perCar(cfg) })} />
        ) : null}
      </p>
      {cfg.isDealer && (
        <p style={{ fontSize: 13, fontWeight: 700, color: "#0b0d12", border: "1px solid #c2142b", borderRadius: 12, padding: "9px 12px", marginBottom: 18 }}>{t("shiftos.pricing.web")}</p>
      )}
      <ul className="sos-list" style={{ flex: 1, marginBottom: 20 }}>
        {featList.map((f) => (
          <li key={f} style={{ fontSize: 13.5 }}><Check size={15} strokeWidth={3} />{f}</li>
        ))}
      </ul>
      <a href={planWa} target="_blank" rel="noopener noreferrer" className={primary ? "sos-btn sos-btn-main" : "sos-btn sos-btn-line"}>{cta}</a>
    </div>
  );
}

// ─── Pricing carousel with dot indicators ────────────────────────────────────
function PricingSection({ track }) {
  const plans = track === "dealer" ? DEALER_PLANS : SALESMAN_PLANS;
  const trackRef = useRef(null);
  const [active, setActive] = useState(0);

  const onScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const cards = el.children;
    if (!cards.length) return;
    const cx = el.scrollLeft + el.offsetWidth / 2;
    let best = 0, bestDist = Infinity;
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const dist = Math.abs(c.offsetLeft + c.offsetWidth / 2 - cx);
      if (dist < bestDist) { bestDist = dist; best = i; }
    }
    setActive(best);
  }, []);

  const scrollTo = useCallback((i) => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.children[i];
    if (!card) return;
    el.scrollTo({ left: card.offsetLeft - el.offsetWidth / 2 + card.offsetWidth / 2, behavior: "smooth" });
  }, []);

  return (
    <>
      <div className="sos-price-track" ref={trackRef} onScroll={onScroll} style={track === "dealer" ? { gridTemplateColumns: "repeat(3, 1fr)" } : undefined}>
        {plans.map((k) => (
          <div key={k} className="sos-price-card-wrap">
            <PriceCard planKey={k} />
          </div>
        ))}
      </div>
      <div className="sos-price-dots">
        {plans.map((_, i) => (
          <button key={i} className={`sos-dot${active === i ? " on" : ""}`} onClick={() => scrollTo(i)} aria-label={`Plan ${i + 1}`} />
        ))}
      </div>
    </>
  );
}

// ─── Path chooser — the CTA the page walks toward ────────────────────────────
function PathChooser({ track, setTrack }) {
  const { t } = useTranslation();
  const paths = [
    { id: "dealer",   Icon: Building2, title: t("shiftos.pricing.pathDealer.title"),   desc: t("shiftos.pricing.pathDealer.desc") },
    { id: "salesman", Icon: UserCheck, title: t("shiftos.pricing.pathSalesman.title"), desc: t("shiftos.pricing.pathSalesman.desc") },
  ];
  return (
    <div className="sos-path-grid" role="radiogroup" aria-label={t("shiftos.pricing.choosePath")}>
      {paths.map(({ id, Icon, title, desc }) => {
        const on = track === id;
        return (
          <button key={id} role="radio" aria-checked={on} className={`sos-path${on ? " on" : ""}`} onClick={() => setTrack(id)}>
            <span className="tick"><Check size={13} /></span>
            <div className="sos-orb" style={{ marginBottom: 16 }}>
              <Icon size={20} />
            </div>
            <p style={{ fontSize: 17, fontWeight: 700, marginBottom: 7 }}>{title}</p>
            <p style={{ fontSize: 13, color: on ? "#4b5563" : "rgba(255,255,255,0.72)", lineHeight: 1.6 }}>{desc}</p>
          </button>
        );
      })}
    </div>
  );
}

// ─── Feature app — the side menu follows the section being read ──────────────
function FeatureApp() {
  const { t } = useTranslation();
  const [active, setActive] = useState(FEATURES[0].key);
  const railRef = useRef(null);

  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id.slice(5)); });
    }, { rootMargin: "-40% 0px -58% 0px" });
    FEATURES.forEach(({ key }) => { const el = document.getElementById(`feat-${key}`); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);

  // On phones the menu is a sideways row: keep the open item in view.
  useEffect(() => {
    const rail = railRef.current;
    const tab = rail?.querySelector(".sos-tab.on");
    if (!tab || rail.scrollWidth <= rail.clientWidth) return;
    rail.scrollTo({ left: tab.offsetLeft - rail.clientWidth / 2 + tab.offsetWidth / 2, behavior: "smooth" });
  }, [active]);

  const go = (key) => document.getElementById(`feat-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="sos-app">
      <div className="sos-side">
        <nav className="sos-rail" ref={railRef} aria-label={t("shiftos.nav.features")}>
          <div className="sos-rail-brand"><span className="sos-orb"><Car size={20} /></span>Drevo DMS</div>
          {FEATURES.map(({ Icon, key }) => (
            <button key={key} type="button" className={`sos-tab${active === key ? " on" : ""}`}
              aria-current={active === key ? "true" : undefined} aria-label={t(`shiftos.features.items.${key}.title`)}
              onClick={() => go(key)}>
              <Icon size={17} /> <span>{t(`shiftos.features.items.${key}.title`)}</span>
            </button>
          ))}
        </nav>
      </div>
      <div className="sos-panel">
        {FEATURES.map(({ key }) => {
          const Screen = FEATURE_SCREENS[key];
          const bullets = t(`shiftos.features.items.${key}.bullets`, { returnObjects: true });
          return (
            <div key={key} id={`feat-${key}`} className="sos-feature">
              <Reveal>
                <div className="sos-fhead">
                  <div>
                    <h3 className="sos-h" style={{ fontSize: 38, marginBottom: 12 }}>{t(`shiftos.features.items.${key}.title`)}</h3>
                    <p className="sos-row-desc">{t(`shiftos.features.items.${key}.desc`)}</p>
                  </div>
                  <ul className="sos-list">
                    {(Array.isArray(bullets) ? bullets : []).map((b) => (
                      <li key={b}><Check size={16} strokeWidth={3} />{b}</li>
                    ))}
                  </ul>
                </div>
                <div className={`sos-fstage${key === "storefront" ? " wide" : ""}`}><div><Screen /></div></div>
              </Reveal>
            </div>
          );
        })}
      </div>
    </div>
  );
}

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
  const toggleLang = () => i18n.changeLanguage(isEn ? "ms" : "en");
  const featRef    = useRef(null);
  const pricingRef = useRef(null);
  // Allow deep-linking the salesman track from the marketplace "For Salesmen"
  // entry point (/shiftos?for=salesman) so salesmen land on their own tab
  // instead of the dealer default.
  const [track, setTrack] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    return p.get("for") === "salesman" || window.location.hash === "#salesmen"
      ? "salesman"
      : "dealer";
  });
  const location = useLocation();

  useEffect(() => {
    const s = document.createElement("style");
    s.textContent = STYLES;
    document.head.appendChild(s);
    const before = document.body.style.background;
    document.body.style.background = "#0d0103";
    return () => { document.head.removeChild(s); document.body.style.background = before; };
  }, []);

  useEffect(() => trackPageView(supabase, "/shiftos", "landing_page_view"), []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("for") === "salesman" || location.hash === "#salesmen") {
      setTrack("salesman");
      setTimeout(() => pricingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    } else if (location.hash === "#pricing") {
      setTimeout(() => pricingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    } else if (location.hash === "#features") {
      setTimeout(() => featRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    } else if (location.hash) {
      // Any other in-page anchor (e.g. #feat-inventory from the footer's
      // product links) — scroll to the matching element by id.
      const el = document.getElementById(location.hash.slice(1));
      if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    }
  }, [location.hash, location.search]);

  const scrollTo = useCallback((ref) => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <div className="sos">
      <Helmet>
        <html lang={isEn ? "en" : "ms"} />
        <title>{t("shiftos.faq.title_tag")}</title>
        <meta name="description" content={SEO_DESC} />
        <meta name="keywords" content={SEO_KEYWORDS} />
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
        <link rel="canonical" href="https://drevo.my/dms" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={t("shiftos.faq.og_title")} />
        <meta property="og:locale" content={isEn ? "en_MY" : "ms_MY"} />
        <meta property="og:description" content={SEO_DESC} />
        <meta property="og:url" content="https://drevo.my/dms" />
        <meta property="og:site_name" content="Drevo DMS" />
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
      <ScrollProgress />

      {/* ── Nav ── */}
      <nav className="sos-nav">
        <div className="sos-nav-bar">
          <Logo />
          <div className="sos-nav-links" style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <button className="sos-link" onClick={() => scrollTo(featRef)}>{t("shiftos.nav.features")}</button>
            <button className="sos-link" onClick={() => scrollTo(pricingRef)}>{t("shiftos.nav.pricing")}</button>
            <Link to="/" className="sos-link">{t("shiftos.nav.marketplace")}</Link>
            <Link to="/login" className="sos-link">{t("shiftos.nav.login")}</Link>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ display: "flex", background: "rgba(255,255,255,0.1)", borderRadius: 50, padding: 3 }}>
              {[["EN", isEn, "Switch to English"], ["BM", !isEn, "Tukar ke Bahasa Malaysia"]].map(([code, on, label]) => (
                <button key={code} onClick={() => { if (!on) toggleLang(); }} aria-label={label} aria-pressed={on} style={{ padding: "4px 10px", borderRadius: 50, fontSize: 10, fontWeight: 700, border: "none", cursor: "pointer", letterSpacing: ".06em", fontFamily: "inherit", background: on ? "#fff" : "transparent", color: on ? "#8c0a1a" : "rgba(255,255,255,0.7)" }}>{code}</button>
              ))}
            </div>
            <button onClick={() => scrollTo(pricingRef)} className="sos-btn sos-btn-main" style={{ fontSize: 13, padding: "11px 18px" }}>
              {t("shiftos.nav.startFree")} <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <div className="sos-hero-bg sos-stars">
      <header className="sos-wrap" style={{ paddingTop: 70, paddingBottom: 56, textAlign: "center" }}>
        <p className="sos-kicker">{t("shiftos.hero.eyebrow")}</p>
        <h1 className="sos-h sos-hero-h1" style={{ fontSize: 84, margin: "0 auto 22px", maxWidth: 980 }}>
          {t("shiftos.hero.title1")}<br />{t("shiftos.hero.title2lead")} <span className="sos-accent">{t("shiftos.hero.title2accent")}</span>
        </h1>
        <p className="sos-hero-sub" style={{ fontSize: 18, color: "rgba(255,255,255,0.82)", maxWidth: 620, margin: "0 auto 34px", lineHeight: 1.65 }}>
          {t("shiftos.hero.subtitle")}
        </p>
        <div className="sos-cta-btns" style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginBottom: 18 }}>
          <button onClick={() => scrollTo(pricingRef)} className="sos-btn sos-btn-main">
            {t("shiftos.hero.startFree")} <ArrowRight size={16} />
          </button>
          <a href={WA} target="_blank" rel="noopener noreferrer" className="sos-btn sos-btn-line">
            <MessageCircle size={16} /> {t("shiftos.hero.talkToUs")}
          </a>
        </div>
        <p style={{ fontSize: 12.5, color: "rgba(255,255,255,0.62)" }}>{t("shiftos.hero.trust")}</p>
        <div className="sos-chips">
          {FEATURES.map(({ Icon, key }) => (
            <Link key={key} to={`#feat-${key}`} className="sos-chip">
              <Icon size={14} /> {t(`shiftos.features.items.${key}.title`)}
            </Link>
          ))}
        </div>
        {/* What is inside: the dashboard with the screens that answer the pains below */}
        <div className="sos-hero-stage"><HeroShowcase /></div>
      </header>
      </div>

      {/* ── Stats band ── */}
      <section className="sos-wrap">
        <div className="sos-glass sos-stats-grid">
          {[
            { num: "1",     label: t("shiftos.stats.s1") },
            { num: "8",     label: t("shiftos.stats.s2") },
            { num: `RM${PLAN_CONFIG.dealer_starter.price}`, label: t("shiftos.stats.s3") },
            { num: "< 30m", label: t("shiftos.stats.s4") },
          ].map(({ num, label }) => (
            <div key={label} style={{ textAlign: "center", padding: "0 12px" }}>
              <p className="sos-h" style={{ fontSize: 52, marginBottom: 8 }}>{num}</p>
              <p style={{ fontSize: 12, color: "rgba(255,255,255,0.66)", letterSpacing: ".05em", lineHeight: 1.45, textTransform: "uppercase" }}>{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Pain → Solution ── */}
      <section className="sos-band sos-deep sos-stars">
        <div className="sos-wrap">
          <Reveal>
            <div className="sos-head">
              <p className="sos-kicker">{t("shiftos.pain.eyebrow")}</p>
              <h2 className="sos-h sos-h2">{t("shiftos.pain.title")}</h2>
              <p className="sos-sub">{t("shiftos.pain.subtitle")}</p>
            </div>
          </Reveal>
          <div className="sos-rows">
            {PAIN_SOLUTIONS.map(({ Icon, key }, i) => {
              const Preview = PAIN_PREVIEWS[key];
              return (
                <Reveal key={key}>
                  <div className={`sos-ps${i % 2 ? " rev" : ""}`}>
                    <div className="sos-ps-copy">
                      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                        <div className="sos-orb"><Icon size={19} /></div>
                        <span className="sos-kicker" style={{ marginBottom: 0 }}>{t(`shiftos.pain.items.${key}.tag`)}</span>
                      </div>
                      <h3 className="sos-row-title">{t(`shiftos.pain.items.${key}.title`)}</h3>
                      <p className="sos-row-desc">{t(`shiftos.pain.items.${key}.desc`)}</p>
                      <p className="sos-ps-quote">“{t(`shiftos.pain.items.${key}.quote`)}”</p>
                    </div>
                    <div className="sos-ps-stage sos-glass"><Preview /></div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Features: one section and screen each, beside the side menu ── */}
      <section id="features" ref={featRef} className="sos-band sos-stars">
        <div className="sos-wrap">
          <Reveal>
            <div className="sos-head">
              <p className="sos-kicker">{t("shiftos.features.eyebrow")}</p>
              <h2 className="sos-h sos-h2">{t("shiftos.features.title")}</h2>
              <p className="sos-sub">{t("shiftos.features.subtitle")}</p>
            </div>
          </Reveal>
          <FeatureApp />
        </div>
      </section>

      {/* ── Team roles ── */}
      <section className="sos-band sos-deep">
        <div className="sos-wrap">
          <Reveal>
            <div className="sos-head">
              <p className="sos-kicker">{t("shiftos.journey.step3")}</p>
              <h2 className="sos-h sos-h2">{t("shiftos.team.title")}</h2>
              <p className="sos-sub">{t("shiftos.team.subtitle")}</p>
            </div>
          </Reveal>
          <Reveal>
            <div className="sos-roles">
              {TEAM_ROLES.map(({ Icon, key }) => (
                <div key={key} className="sos-glass" style={{ padding: "24px 18px", textAlign: "center" }}>
                  <div className="sos-orb" style={{ margin: "0 auto 14px" }}><Icon size={19} /></div>
                  <p style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>{t(`shiftos.team.roles.${key}.role`)}</p>
                  <p style={{ fontSize: 12.5, color: "rgba(255,255,255,0.72)", lineHeight: 1.55 }}>{t(`shiftos.team.roles.${key}.desc`)}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="pricing" ref={pricingRef} className="sos-band sos-deep sos-stars">
        <div className="sos-wrap">
          <Reveal>
            <div className="sos-head" style={{ marginBottom: 36 }}>
              <p className="sos-kicker">{t("shiftos.pricing.eyebrow")}</p>
              <h2 className="sos-h sos-h2">{t("shiftos.pricing.title")}</h2>
              <p className="sos-sub" style={{ maxWidth: 480 }}>{t("shiftos.pricing.subtitle")}</p>
              <p style={{ fontSize: 13, fontWeight: 700, color: "#fff", marginTop: 22 }}>{t("shiftos.pricing.choosePath")}</p>
            </div>
          </Reveal>
          <Reveal delay={60}>
            <PathChooser track={track} setTrack={setTrack} />
          </Reveal>
          {track === "dealer" && (
            <div className="sos-glass" style={{ maxWidth: 760, margin: "0 auto 26px", padding: "16px 20px", textAlign: "center", fontSize: 15, fontWeight: 700 }}>
              {t("shiftos.pricing.deposit")} <InfoHint text={t("shiftos.pricing.depositHint")} />
            </div>
          )}
          <div style={{ maxWidth: track === "salesman" ? 680 : "100%", margin: "0 auto" }}>
            <PricingSection track={track} />
          </div>
          <p style={{ textAlign: "center", color: "rgba(255,255,255,0.72)", fontSize: 13, marginTop: 32 }}>
            {t("shiftos.pricing.needMore")}{" "}
            <a href={WA} target="_blank" rel="noopener noreferrer" style={{ color: "#ff919a", textDecoration: "none", fontWeight: 600 }}>
              {t("shiftos.pricing.talkToTeam")} <ChevronRight size={13} style={{ verticalAlign: "middle", display: "inline-block" }} />
            </a>
          </p>
        </div>
      </section>

      {/* ── FAQ (SEO / AEO) ── */}
      <section className="sos-band">
        <div className="sos-wrap">
        <style>{`.sos details > summary::-webkit-details-marker{display:none;} .sos details[open] .sos-faq-chev{transform:rotate(180deg);}`}</style>
        <Reveal>
          <div className="sos-head" style={{ marginBottom: 36 }}>
            <p className="sos-kicker">FAQ</p>
            <h2 className="sos-h sos-h2">{t("shiftos.faq.title")}</h2>
            <p className="sos-sub">
              {t("shiftos.faq.sub")}
            </p>
          </div>
        </Reveal>
        <Reveal delay={60}>
          <div style={{ maxWidth: 760, margin: "0 auto", display: "flex", flexDirection: "column", gap: 12 }}>
            {FAQS.map((f, i) => (
              <details key={i} className="sos-glass" style={{ borderRadius: 20, padding: "0 20px" }}>
                <summary style={{ cursor: "pointer", listStyle: "none", padding: "18px 0", fontSize: 15, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
                  <span>{f.q}</span>
                  <ChevronDown className="sos-faq-chev" size={16} style={{ flexShrink: 0, color: "rgba(255,255,255,0.7)", transition: "transform .2s" }} />
                </summary>
                <p style={{ fontSize: 14, color: "rgba(255,255,255,0.76)", lineHeight: 1.7, padding: "0 0 20px", margin: 0 }}>{f.a}</p>
              </details>
            ))}
          </div>
        </Reveal>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="sos-wrap" style={{ textAlign: "center", paddingBottom: 72 }}>
        <div className="sos-glass sos-stars" style={{ padding: "72px 24px", borderRadius: 40, background: "linear-gradient(180deg,#b31227 0%,#6c0915 55%,#2a0309 100%)", overflow: "hidden" }}>
          <h2 className="sos-h sos-h2">{t("shiftos.finalCta.title")}</h2>
          <p style={{ fontSize: 16, color: "rgba(255,255,255,0.82)", maxWidth: 520, margin: "0 auto 36px", lineHeight: 1.65 }}>
            {t("shiftos.finalCta.subtitle")}
          </p>
          <div className="sos-cta-btns" style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
            <button onClick={() => scrollTo(pricingRef)} className="sos-btn sos-btn-main">
              {t("shiftos.finalCta.startFree")} <ArrowRight size={16} />
            </button>
            <a href={WA} target="_blank" rel="noopener noreferrer" className="sos-btn sos-btn-line">
              <MessageCircle size={16} /> {t("shiftos.finalCta.whatsappUs")}
            </a>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer style={{ borderTop: "1px solid rgba(255,255,255,0.12)", padding: "48px 24px" }}>
        <div className="sos-wrap sos-footer-inner" style={{ padding: 0, display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 24, marginBottom: 32 }}>
          <div>
            <Logo size={28} />
            <p style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", marginTop: 12, maxWidth: 280, lineHeight: 1.6 }}>
              {t("shiftos.footer.tagline")}
            </p>
          </div>
          <div style={{ display: "flex", gap: 32, flexWrap: "wrap" }}>
            <button onClick={() => scrollTo(featRef)} style={{ fontSize: 13, color: "rgba(255,255,255,0.72)", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", padding: 0 }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#fff")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.72)")}>{t("shiftos.footer.features")}</button>
            <button onClick={() => scrollTo(pricingRef)} style={{ fontSize: 13, color: "rgba(255,255,255,0.72)", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", padding: 0 }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#fff")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.72)")}>{t("shiftos.footer.pricing")}</button>
            <Link to="/login" style={{ fontSize: 13, color: "rgba(255,255,255,0.72)", textDecoration: "none" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#fff")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.72)")}>{t("shiftos.footer.login")}</Link>
            <Link to="/" style={{ fontSize: 13, color: "rgba(255,255,255,0.72)", textDecoration: "none" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#fff")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.72)")}>drevo.my</Link>
          </div>
        </div>
        <div className="sos-wrap" style={{ padding: 0, borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 22, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <p style={{ fontSize: 12, color: "rgba(255,255,255,0.45)" }}>© {new Date().getFullYear()} {t("shiftos.footer.copyright")}</p>
          <p style={{ fontSize: 12, color: "rgba(255,255,255,0.45)" }}>{t("shiftos.footer.poweredBy")} <span style={{ color: "#ff919a" }}>Drevo</span></p>
        </div>
      </footer>

    </div>
  );
}
