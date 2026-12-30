/*
 * CarDetailPage.jsx — the public page for one car (routes /showroom/:slug on the marketplace and
 * /cars/:slug on a dealer site). Buyers see it, so it reads only public data: the view
 * public_car_listings, seller_public_stats, profiles (public fields), dealer_products; writes
 * analytics_events. DB functions: get_salesman_by_id, get_dealer_profile_by_id, compute_market_avg,
 * get_agent_reply_time, open_enquiry_ref.
 * Contact buttons go through the server so the seller's number never reaches the browser:
 * /api/wa, /api/call-number, /api/enquiry, /api/booking (leads land in the leads table).
 * Map: docs/HANDOVER.md, tables: docs/DATABASE_MAP.md.
 */
import React, { useState, useEffect, useRef } from "react";
import { useModalHistory } from '../hooks/useModalHistory';
import { Helmet } from "react-helmet";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  Gauge,
  Zap,
  Settings,
  Droplets,
  Palette,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  ArrowLeftRight,
  ZoomIn,
  ZoomOut,
  CreditCard,
  X,
  Check,
  Calculator,
  MessageSquare,
  Shield,
  Eye,
  BadgeCheck,
  ShieldCheck,
  FileText,
  Wrench,
  Star,
  Package,
  PlayCircle,
  Phone,
  ExternalLink,
  Camera,
  Share2,
  Link as LinkIcon,
  TrendingDown,
  
  TrendingUp,
  Minus,
  MapPin,
  Clock,
  Building2,
  Images,
} from "lucide-react";
import HeartButton from "../components/HeartButton";
import PhotoGallerySheet from "../components/car/PhotoGallerySheet";
import TyresCard from "../components/car/TyresCard";
import { shotIdOf } from "../utils/photoTags";
import ReportListingButton from "../components/ReportListingButton";
import { useCompare } from "../hooks/useCompare";
import { getCategoryCfg } from "../utils/serviceCategories";
import { getChassisCode } from "../utils/chassisCodes";
import { maskVin } from "../utils/maskVin";
import DamageMap from "../components/DamageMap";
import NewCarListingInfo, { useNewCarInfo, useNewCarVariant, pickNewCarVariant, VariantChips, ColourChips, OfferPriceLine } from "../components/newcar/NewCarListingInfo";
import { useOfferForCard } from "../hooks/useLiveOffers";
import { useModelColours } from "../hooks/useModelColours";
import { colourPhoto, withColourPhoto } from "../utils/modelColours";
import { newModelPath } from "../utils/newCars";
import { SITE_URL } from "../config/site";
import CarWalkthroughVideo, { hasWalkthroughVideo } from "../components/carVideo/CarWalkthroughVideo";
import { supabase, publicClient } from "../supabaseClient";
import FinancingCalculator from "../components/FinancingCalculator";
import AffordabilityCheck from "../components/AffordabilityCheck";
import { isTitleRepeat } from "../utils/cardTitle";
import SimilarCars from "../components/car/SimilarCars";
import { recordCarProgress, scrollProgress } from "../utils/viewProgress";
import BookingCalendar, { prefetchBookingSlots } from "../components/BookingCalendar";
import { fetchCarRow, getCarPreview } from "../utils/carPrefetch";
import ErrorScreen from "../components/ErrorScreen";
import Turnstile from "../components/Turnstile";
import useAuthCaptcha from "../hooks/useAuthCaptcha";
import LegalModal from "../components/LegalModal";
import { useCTAContext, buildWaUrl } from "../hooks/useCTAContext";
import { captureRef, getRef } from "../utils/refTracking";
import { loadBuyerDetails } from "../utils/consent";
import useTenant, { isSubdomain, getStorefrontUrl } from "../hooks/useTenant";
import { geranStatusLabel } from "../utils/trustDocs";
import { trackEvent, getSlugFromURL } from "../utils/analytics";
import { apiUrl } from "../utils/apiUrl";
import { newWaRef, enquiryCarLink, waEnquiryMessage, leadPathFor, WA_REF_RE } from "../utils/enquiryLink";
import { ROUTE_PROFILE_COLUMNS, isSellerRole } from "../hooks/useRoleRedirect";
import { sellerWaUrl, hasWhatsApp, hasPhone } from "../utils/sellerWhatsApp";
import { useMarketplaceTracking } from "../hooks/useMarketplaceTracking";
import { calcMonthly, defaultEir } from "../utils/financing";
import { hiddenPriceText, hiddenPriceShort, hiddenPriceCard } from "../utils/hiddenPrice";
import { estimateRoadTax } from "../utils/roadTax";
import SellerFeedback from "../components/feedback/SellerFeedback";
import BuyerChat, { openContactSheet } from "../components/chat/BuyerChat";
import MarketplaceFooter from "../components/MarketplaceFooter";
import MarketplaceHeader from "../components/MarketplaceHeader";
import { cdnImg, cdnSrcSet, isSeeThroughPhoto } from "../utils/img";
import { markedPhotoUrl, markedSrcSet } from "../utils/photoMark";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import i18n from "../i18n/config";
import { valLabel } from "../utils/valLabel";
import { carSeoCopy } from "../config/carSeoCopy";
import { DEPOSIT_POLICY_COPY, replyTimeLabel } from "../utils/agentTrust";
import PhoneInput from "../components/ui/PhoneInput";
import { toLocalDigits, isValidMyPhone, MY_PHONE_ERROR } from "../lib/phone";
import Select from '../components/popups/Select';

/* ─── helpers ─── */
const fmt = (n) => Number(n).toLocaleString("en-MY");
const fmtPrice = (n) => `RM ${fmt(n)}`;
// A car whose seller hid the price arrives with no price (hiddenPrice.js).
const priceOrHidden = (n) => (Number(n) > 0 ? fmtPrice(n) : hiddenPriceShort(i18n.language));

// PRICE-HIDE: where the price would be, a button that opens the page's one Contact
// sheet (WhatsApp / chat / call, BuyerChat). Red, the same fill as Book a Viewing (owner, 2026-12-02).
function ContactForPriceButton({ listingId, style }) {
  return (
    <button type="button" className="xd-crimson-fill" onClick={() => openContactSheet(listingId)}
      style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', gap:8, padding:'13px 22px', borderRadius:10, border:0,
        background:'#dc2626', color:'#fff', fontFamily:'var(--xd-font-body)', fontSize:15, fontWeight:700, letterSpacing:'0.02em',
        cursor:'pointer', lineHeight:1.1, ...style }}>
      <MessageSquare size={17} />
      {hiddenPriceText(i18n.language)}
    </button>
  );
}

/* Range-calculator fuel estimate — shared by the mobile and desktop Running
   Costs blocks so the formula can't drift between the two layouts again.
   RON95 subsidy pricing doesn't realistically apply above ~2,500cc; larger
   performance/luxury engines are estimated on RON97 at market price. */
const FUEL_PRICE_RON95 = 2.05;
const FUEL_PRICE_RON97 = 3.15;
const estimateFuelCost = (cc, dealerConsumption, distanceKm) => {
  const isPerformance = cc > 2500;
  const pricePerLiter = isPerformance ? FUEL_PRICE_RON97 : FUEL_PRICE_RON95;
  const fuelLabel = isPerformance ? "RON97" : "RON95";
  const consumption = dealerConsumption || (
    cc <= 1600 ? 14 :
    cc <= 2000 ? 10 :
    cc <= 2500 ? 7 :
    cc <= 4000 ? 5 : 3.5
  );
  const totalCost = Math.round((distanceKm / consumption) * pricePerLiter);
  return { pricePerLiter, fuelLabel, consumption, totalCost };
};

/* Market-price position indicator — a meter (not a pill): the marker dot
   encodes where this car's asking price sits on the cheap→expensive spectrum
   relative to the market average for similar cars. */
/* A confident "Below market" printed off three comparables is a guess wearing a
   badge, so under MARKET_SAMPLE_FLOOR the verdict and the slider are withheld and
   only the raw average is shown, labelled as thin.

   The wording changed too. compute_market_avg averages OTHER DREVO LISTINGS —
   asking prices, not sale prices, from a catalogue of 69 cars — so "market
   average" claimed knowledge of the Malaysian market that the query does not
   have. It now says what it actually compares against, and the method note
   spells out the rest. */
const MARKET_SAMPLE_FLOOR = 5;
// Booking send: say "slow" after this, give up (honestly) after that.
const SLOW_SEND_MS = 5000;
const SEND_TIMEOUT_MS = 30000;

const MarketPriceTag = ({ car, isMarket, th }) => {
  const { t } = useTranslation();
  // Locked per car at first paint. The page loads with a rough view-provided
  // sample_count, then a background compute_market_avg call overwrites it
  // with a precise one after the page has already painted (CarDetailPage
  // load(), ~1268). If that precise count crossed MARKET_SAMPLE_FLOOR, this
  // block used to flip between two structurally different layouts (a plain
  // two-line paragraph vs. the header+track+details meter), shifting every
  // block below it — a real layout shift Speed Insights' CLS metric picks
  // up on every car-detail view with a market average. Freezing which shape
  // renders keeps the DOM stable across that later update; only the numbers
  // and text inside it change.
  const thinRef = useRef({ id: null, thin: null });
  if (!car?.market_avg_price || !(car.selling_price > 0) || car.condition === 'new') return null;
  const avg = Number(car.market_avg_price);
  const price = Number(car.selling_price);
  const n = Number(car.market_sample_count) || 0;
  if (thinRef.current.id !== car.id) {
    thinRef.current = { id: car.id, thin: n < MARKET_SAMPLE_FLOOR };
  }
  const thin = thinRef.current.thin;
  const ratio = price / avg;
  const band = ratio <= 0.93 ? "below" : ratio >= 1.07 ? "above" : "fair";
  const cfg = {
    below: { color: isMarket ? "#15803d" : "#4ade80", Icon: TrendingDown, label: i18n.t('cdp.pricedBelow') },
    fair:  { color: isMarket ? "#1d4ed8" : "#93c5fd", Icon: Minus,        label: i18n.t('cdp.pricedInLine') },
    above: { color: isMarket ? "#b45309" : "#fbbf24", Icon: TrendingUp,   label: i18n.t('cdp.pricedAbove') },
  }[band];
  const diff = Math.round(Math.abs(price - avg));
  // map ratio across a 0.85–1.15 window onto the track
  const pos = Math.max(4, Math.min(96, ((ratio - 0.85) / 0.3) * 100));
  const ringBg = isMarket ? "#ffffff" : "#0d1117";

  const method = car.market_precise
    ? [
        i18n.t('cdp.methodHead', { count: n }),
        car.market_mileage_match === false
          ? i18n.t('cdp.withinTwoYears')
          : i18n.t('cdp.withinOneYear'),
        i18n.t('cdp.askingNotSale'),
      ].join(' ')
    : i18n.t('cdp.methodFallback');

  if (thin) {
    return (
      <div style={{ marginBottom: 16 }}>
        <details>
          <summary style={{ fontSize: 12, color: th.textSec, cursor: "pointer", listStyle: "none", lineHeight: 1.6 }}>
            {t('cdp.similarDrevoListingsAverage')} <strong style={{ color: th.text }}>RM {avg.toLocaleString("en-MY")}</strong> · {i18n.t('cdp.priceDetail')}
          </summary>
          <p style={{ fontSize: 11, color: th.textMuted, margin: "6px 0 0", lineHeight: 1.6 }}>
            {i18n.t('cdp.thinData', { count: n, method })}
          </p>
        </details>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, color: cfg.color, letterSpacing: "0.01em", minWidth: 0, lineHeight: 1.35 }}>
          <cfg.Icon size={15} strokeWidth={2.5} style={{ flexShrink: 0 }} />
          {cfg.label}
        </span>
        <span style={{ fontSize: 12, color: th.textMuted, flexShrink: 0, whiteSpace: "nowrap" }}>
          {band === "fair" ? i18n.t('cdp.aboutTheSame') : i18n.t(band === "below" ? 'cdp.rmUnder' : 'cdp.rmOver', { amount: diff.toLocaleString("en-MY") })}
        </span>
      </div>
      <div style={{ position: "relative", height: 4, borderRadius: 4, background: "linear-gradient(to right, rgba(34,197,94,0.55) 0%, rgba(59,130,246,0.55) 50%, rgba(245,158,11,0.55) 100%)" }}>
        <div style={{ position: "absolute", top: "50%", left: `${pos}%`, transform: "translate(-50%,-50%)", width: 13, height: 13, borderRadius: "50%", background: cfg.color, border: `2px solid ${ringBg}`, boxShadow: "0 1px 3px rgba(0,0,0,0.25)" }} />
      </div>
      <details style={{ marginTop: 8 }}>
        <summary style={{ fontSize: 11, color: th.textMuted, cursor: "pointer", listStyle: "none" }}>
          {t('cdp.average')} <strong style={{ color: th.textMuted }}>RM {avg.toLocaleString("en-MY")}</strong>
          {i18n.t('cdp.acrossListings', { count: n })}
        </summary>
        <p style={{ fontSize: 11, color: th.textMuted, margin: "6px 0 0", lineHeight: 1.6 }}>{method}</p>
      </details>
    </div>
  );
};
const fmtFinancing = (car) => {
  // A brand-new car is always sold on a loan (owner, 2026-10-08); a stale
  // 'cash' on a new-car card must never reach the buyer as "Cash Only".
  if (car.condition === "new") return i18n.t('cdp.loanAvailable');
  const pt = car.payment_type || car.financing_type;
  if (pt === "cash") return i18n.t('cdp.cashOnly');
  if (pt === "loan") return i18n.t('cdp.loanAvailable');
  return car.loan_eligible === false ? i18n.t('cdp.cashOnly') : i18n.t('cdp.loanAvailable');
};

/* Quick-stat tiles for a NEW car come partly from the brand's per-variant spec
   sheet (new_car_models.specs, read by useNewCarInfo): the listing row has no
   engine, seats or economy for a new car. Used cars are unchanged. */
const engineTile = (car, newInfo) => {
  const cc = car.engine_cc || (car.condition === "new" ? newInfo?.specs?.engine_cc : null);
  return cc ? fmt(cc) + " cc" : "—";
};
const newCarTiles = (car, newInfo) => {
  const s = car.condition === "new" ? newInfo?.specs : null;
  if (!s) return [];
  return [
    s.seats ? { label: i18n.t('cdp.tileSeats'), value: String(s.seats) } : null,
    !car.fuel_consumption && s.fuel_kml ? { label: i18n.t('cdp.tileFuelEconomy'), value: `${s.fuel_kml} km/L` } : null,
    s.range_km ? { label: i18n.t('cdp.tileRange'), value: `${s.range_km} km` }
      : s.ev_range_km ? { label: i18n.t('cdp.tileEvRange'), value: `${s.ev_range_km} km` } : null,
    s.airbags ? { label: i18n.t('cdp.tileAirbags'), value: String(s.airbags) } : null,
  ].filter(Boolean);
};
// The tile grid is two columns; for a new car, drop the last (least important)
// extra tile rather than leave a half-empty row.
const evenForNew = (car) => (t, i, all) => !(car.condition === "new" && all.length % 2 && i === all.length - 1);

/* The six-fact strip under the title (both layouts). Wraps on desktop, a
   3-column grid on a phone. */
const FactStrip = ({ items, th }) => {
  if (!items.length) return null;
  return (
    <div className="cdp-d-strip" style={{ borderColor: th.border }}>
      {items.map((s) => (
        <div key={s.label} style={{ minWidth: 0 }}>
          <p style={{ fontSize: 16, fontWeight: 600, color: th.text, margin: 0, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>{s.value}</p>
          <p style={{ fontSize: 12.5, color: th.textMuted, margin: "3px 0 0" }}>{s.label}</p>
        </div>
      ))}
    </div>
  );
};

/* The one "Car details" list (both layouts). Two columns on a wide screen,
   one on a phone (.cdp-d-details). */
const CarDetailsList = ({ rows, th }) => {
  const { t } = useTranslation();
  if (!rows.length) return null;
  return (
    <div style={{ marginBottom: 40 }}>
      <h2 className="cdp-d-h2" style={{ color: th.text }}>{t('cdp.carDetails')}</h2>
      <div className="cdp-d-details">
        {rows.map(([k, v]) => (
          <div key={k} className="cdp-d-drow" style={{ borderColor: th.borderSec }}>
            <span style={{ color: th.textMuted }}>{k}</span>
            <span style={{ color: th.text, fontWeight: 500 }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* Prominent warranty banner — promotes the dealer's warranty months from a thin
   line to a highlighted strip directly under the price. Real data only. */
const WarrantyBanner = ({ car, isMarket, style }) => {
  if (!(car.warranty_months > 0)) return null;
  // #16a34a on the green tint was 2.9:1. #166534 / #15803d clear AA on it.
  const head = isMarket ? '#166534' : '#4ade80';
  const sub = isMarket ? '#15803d' : 'rgba(74,222,128,0.75)';
  // "Drive with peace of mind" told the buyer nothing. The only warranty facts on
  // record are the month count and whether a certificate was uploaded, so say that
  // and point at the question worth asking instead of inventing reassurance.
  const hasCert = (car.document_types || []).includes('warranty');
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, padding: '11px 14px', background: isMarket ? '#f0faf3' : 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.28)', borderRadius: 10, ...style }}>
      <ShieldCheck size={18} style={{ color: head, flexShrink: 0 }} />
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: head }}>{i18n.t('cdp.warrantyMonths', { count: car.warranty_months })}</p>
        <p style={{ margin: '1px 0 0', fontSize: 11, color: sub }}>
          {hasCert
            ? i18n.t('cdp.warrantyCert')
            : i18n.t('cdp.warrantyAsk')}
        </p>
      </div>
    </div>
  );
};

/* Recon trust signals — turns is_recon + import + grades into clear chips
   ("Japan Spec", "Unregistered", "Auction Grade 4.5"). */
const ReconTrust = ({ car, isMarket }) => {
  if (!car.is_recon) return null;
  const chipBg = isMarket ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.05)';
  const chipBorder = isMarket ? 'rgba(15,23,42,0.09)' : 'rgba(255,255,255,0.08)';
  const chipText = isMarket ? '#0F172A' : '#e2e8f0';
  const origin = car.import_country ? i18n.t('cdp.importSpec', { country: car.import_country }) : i18n.t('cdp.reconUnit');
  const chips = [
    { label: origin },
    car.local_reg_date ? null : { label: i18n.t('cdp.unregistered') },
    car.auction_grade ? { label: i18n.t('cdp.gradeExterior', { grade: car.auction_grade }) } : null,
    car.interior_grade ? { label: i18n.t('cdp.gradeInterior', { grade: car.interior_grade }) } : null,
  ].filter(Boolean);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
      {chips.map((c, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 12px', borderRadius: 8, fontSize: 12, fontWeight: 500, lineHeight: 1.25, color: chipText, background: chipBg, border: `1px solid ${chipBorder}`, minWidth: 0 }}>
          <BadgeCheck size={13} strokeWidth={2.5} style={{ color: '#dc2626', flexShrink: 0 }} /> {c.label}
        </span>
      ))}
    </div>
  );
};


// Enter / Space on a div that acts as a button or checkbox, so a keyboard
// user can reach what a tap can (role + tabIndex alone do not fire onClick).
function keyActivate(fn) {
  return (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }
  };
}

function daysAgo(dateStr) {
  if (!dateStr) return null;
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
}

// Sellers paste WhatsApp-style **bold** into "About this car"; shown raw, the
// asterisks were printed on the page. Same stripping as api/og.js sellerText.
const stripMd = (t) => String(t || "").replace(/\*\*|__/g, "").trim();

function parseTags(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  return raw
    .split(/,|\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/* Every accent on this page was picked against the dark subdomain theme. On the
   white Drevo card the same values collapse — #4ade80 on white is 1.7:1, #f87171
   is 2.9:1 — which is why the "theme leak" bugs keep reappearing one hardcode at a
   time. Same hue, darker on light, resolved at the point of use. */
const LIGHT_ACCENT = {
  '#38bdf8': '#0369a1',
  '#60a5fa': '#1d4ed8',
  '#4ade80': '#15803d',
  '#34d399': '#047857',
  '#f87171': '#dc2626',
  '#fbbf24': '#b45309',
  '#a78bfa': '#6d28d9',
  '#fb923c': '#c2410c',
  '#f59e0b': '#b45309',
  '#94a3b8': '#475569',
};
const accent = (c, isMarket) => (isMarket && LIGHT_ACCENT[c]) || c;

const CDP_DOC_TYPES = {
  registration_card: { get label() { return i18n.t('cdp.docGeran'); }, color: "#0ea5e9" },
  puspakom: { get label() { return i18n.t('cdp.docPuspakom'); }, color: "#22c55e" },
  service_history: { get label() { return i18n.t('cdp.docService'); }, color: "#60a5fa" },
  insurance: { get label() { return i18n.t('cdp.docInsurance'); }, color: "#a78bfa" },
  ownership: { get label() { return i18n.t('cdp.docOwnership'); }, color: "#fbbf24" },
  warranty: { get label() { return i18n.t('cdp.docWarranty'); }, color: "#34d399" },
  import_ap: { get label() { return i18n.t('cdp.docImportAp'); }, color: "#fb923c" },
  loan_clearance: { get label() { return i18n.t('cdp.docLoanClear'); }, color: "#94a3b8" },
  other: { get label() { return i18n.t('cdp.docOther'); }, color: "#6b7280" },
};

const fmtCdpDate = (d) => { try { return new Date(d).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; } };

// Buying-intent qualifier on the viewing form — lets the dealer triage serious
// buyers vs window-shoppers. Value stored on appointments.booking_type.
const BUYING_INTENT = [
  { v: 'ready', get l() { return i18n.t('cdp.intentReady'); } },
  { v: 'two_weeks', get l() { return i18n.t('cdp.intentTwoWeeks'); } },
  { v: 'one_month', get l() { return i18n.t('cdp.intentOneMonth'); } },
  { v: 'browsing', get l() { return i18n.t('cdp.intentBrowsing'); } },
];

// Shown in the Puspakom row when the dealer logged B5/B7 inspection dates
// (a verified trust signal) even if no certificate file was uploaded.
function PuspakomDates({ b5, b7, color }) {
  const { t } = useTranslation();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {b5 && <div style={{ fontSize: 12, color }}>PUSPAKOM B5 (chassis &amp; body) inspected {fmtCdpDate(b5)}</div>}
      {b7 && <div style={{ fontSize: 12, color }}>PUSPAKOM B7 (roadworthiness) certified {fmtCdpDate(b7)}</div>}
      {/* "Inspection verified by the dealer" was circular — the dealer verifying
          their own car is not verification. This branch only renders when NO
          certificate was uploaded, so the dates are a dealer's word, not a document. */}
      <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>
        {t('cdp.datesEnteredByTheDealer')}
      </p>
    </div>
  );
}

/* Dealer identity (TRUST-2/3) — the business facts a buyer can check for
   themselves: who they are legally, where they trade from, when they are open.
   Stanford's web-credibility work puts "show the real organisation behind the
   site" first, and the page had none of it — just a name and a shield.

   Two rules here:
   - Only render what the dealer actually filled in. A row of "—" placeholders
     is worse than no block, and inventing a "trading since" would be a claim,
     not a fact.
   - Self-reported and platform-checked facts are labelled differently. Years
     trading is the dealer's own number; the verified line is Drevo's check.
   Rendered once and used at both breakpoints, deliberately: the two hardcoded
   copies of the sidebar are why the theme leaks in TRUST-8 exist. */
/* TRUST-10 — the asking price is not the amount a buyer parts with, and the page
   never said so. These are the official Malaysian transfer fees, taken from the
   same schedule the handover checklist runs on (src/utils/postSaleSteps.js), not
   estimates: JPJ pindah milik RM100, Puspakom B5 RM30, B7 RM60 when financed.
   Whether road tax and insurance land on the buyer depends on the dealer
   (profiles.handles_roadtax_insurance). A dealer may add a handling fee on top,
   which is why the total is framed as a floor, not a quote. */
const TRANSFER_FEES = [
  { get label() { return i18n.t('cdp.feeJpj'); }, amount: 100, always: true },
  { get label() { return i18n.t('cdp.feeB5'); }, amount: 30, always: true },
  { get label() { return i18n.t('cdp.feeB7'); }, amount: 60, always: false, get note() { return i18n.t('cdp.feeB7Note'); } },
];

function PriceIncludes({ car, seller, th }) {
  const { t } = useTranslation();
  if (!(car.selling_price > 0)) return null;
  const fixed = TRANSFER_FEES.filter((f) => f.always).reduce((t, f) => t + f.amount, 0);
  const includedCount = Array.isArray(car.included_services) ? car.included_services.length : 0;
  // profiles.handles_roadtax_insurance is NOT NULL DEFAULT true and every row in
  // the database still carries that untouched default, so `true` cannot be told
  // apart from "never answered". Only `false` can be a deliberate choice (the
  // default is true, so someone had to flip it). Printing "Handled by the dealer"
  // off the default would have been the page inventing a promise for the seller.
  const rtiStated = seller?.handles_roadtax_insurance === false;
  // The one genuinely variable charge: it differs by seller and by location, and
  // it is the seller's own money, not a government rate.
  const fee = seller?.processing_fee;
  const feeStated = fee !== null && fee !== undefined && fee !== '';

  return (
    <details style={{ marginBottom: 10 }}>
      <summary style={{ fontSize: 11.5, color: th.textSec, cursor: 'pointer', listStyle: 'none', borderBottom: `1px dotted ${th.textMuted}`, display: 'inline-block', paddingBottom: 2 }}>
        {`At least RM ${fmt(fixed)} more in official fees · what the price covers`}
      </summary>
      <div style={{ marginTop: 10, background: th.card2, border: `1px solid ${th.border}`, borderRadius: 10, padding: '12px 13px' }}>
        <p style={{ margin: 0, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.14em', color: th.textMuted, fontWeight: 700 }}>
          {t('cdp.onTopOfTheAsking')}
        </p>
        {TRANSFER_FEES.map((f) => (
          <div key={f.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 7, fontSize: 12, color: th.textSec }}>
            <span style={{ minWidth: 0 }}>
              {f.label}
              {f.note && <span style={{ color: th.textMuted }}> · {f.note}</span>}
            </span>
            <span style={{ flexShrink: 0, color: th.text }}>RM {fmt(f.amount)}</span>
          </div>
        ))}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 7, fontSize: 12, color: th.textSec }}>
          <span>{t('cdp.sellerHandlingRunnerFee')}</span>
          <span style={{ flexShrink: 0, color: feeStated ? th.text : th.textMuted }}>
            {feeStated ? (Number(fee) > 0 ? `RM ${fmt(fee)}` : i18n.t('cdp.noneCharged')) : i18n.t('cdp.notStated')}
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 7, fontSize: 12, color: th.textSec }}>
          <span>{t('cdp.roadTaxAndInsurance')}</span>
          <span style={{ flexShrink: 0, color: th.textMuted }}>
            {rtiStated ? i18n.t('cdp.buyerArranges') : i18n.t('cdp.confirmSeller')}
          </span>
        </div>
        <p style={{ margin: '10px 0 0', fontSize: 11, color: th.textMuted, lineHeight: 1.6 }}>
          {t('cdp.theThreeFeesAboveAre')}
        </p>
        {includedCount > 0 && (
          <p style={{ margin: '7px 0 0', fontSize: 11, color: th.textSec, lineHeight: 1.6 }}>
            {`Already included in the asking price: ${includedCount} service${includedCount === 1 ? '' : 's'} listed under What’s Included.`}
          </p>
        )}
      </div>
    </details>
  );
}

/* The deposit ask was an 11px muted caption — the highest-anxiety moment on the
   page rendered at its lowest emphasis, with no answer to the only question that
   matters: do I get this back? Policy is per-dealer (profiles.deposit_policy).
   When the dealer has not set one we say exactly that instead of guessing a
   policy on their behalf. */
// DEPOSIT_POLICY_COPY lives in utils/agentTrust.js, shared with the agent page.

function DepositTerms({ amount, seller, th, isMarket }) {
  if (!(amount > 0)) return null;
  const policy = seller?.deposit_policy || null;
  const copy = policy ? DEPOSIT_POLICY_COPY[policy] : null;
  const unstated = !copy;
  const tone = unstated
    ? { fg: isMarket ? '#b45309' : '#fbbf24', bg: 'rgba(245,158,11,0.08)', bd: 'rgba(245,158,11,0.25)' }
    : policy === 'non_refundable'
      ? { fg: isMarket ? '#b45309' : '#fbbf24', bg: 'rgba(245,158,11,0.08)', bd: 'rgba(245,158,11,0.25)' }
      : { fg: isMarket ? '#15803d' : '#4ade80', bg: 'rgba(34,197,94,0.07)', bd: 'rgba(34,197,94,0.22)' };

  return (
    <div style={{ background: tone.bg, border: `1px solid ${tone.bd}`, borderRadius: 10, padding: '11px 13px', marginBottom: 10 }}>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: th.text }}>
        RM {fmt(amount)} deposit to reserve
      </p>
      <p style={{ margin: '3px 0 0', fontSize: 11.5, color: tone.fg, lineHeight: 1.55 }}>
        {copy || 'This seller has not stated whether the deposit is refundable — ask, and get the answer in writing, before you pay.'}
      </p>
      {seller?.deposit_terms && (
        <p style={{ margin: '5px 0 0', fontSize: 11, color: th.textSec, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
          {seller.deposit_terms}
        </p>
      )}
    </div>
  );
}

/* Seller rating: the FIRST row of the seller card's facts (owner, 2026-12-14: "add ratings, if no
   ratings do not show"). Not drawn at all with 0 reviews. Below the floor the count is shown WITHOUT an
   average: "5.0 from 1 review" is a single opinion formatted as a statistic. Taps down to the reviews. */
function SellerRating({ summary, floor, anchorId, th }) {
  if (!summary || !(summary.count > 0)) return null;
  const { count, avg } = summary;
  const label = i18n.t('cdp.reviews', { count });
  const showAvg = count >= floor && Number.isFinite(avg);
  return (
    <a href={`#${anchorId}`} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: 5, color: th.text, textDecoration: 'none' }}>
      {showAvg && (
        <>
          <Star size={13} fill="#f59e0b" style={{ color: '#f59e0b', flexShrink: 0 }} strokeWidth={2} aria-hidden="true" />
          <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{avg.toFixed(1)}</span>
          <span aria-hidden="true" style={{ color: th.textMuted, fontWeight: 400 }}>·</span>
        </>
      )}
      <span style={{ fontWeight: showAvg ? 400 : 600, color: showAvg ? th.textSec : th.text, borderBottom: `1px dotted ${th.textMuted}` }}>{label}</span>
    </a>
  );
}

// One predicate for "is there anything real to show about this dealer", shared by
// the block below and the sidebar badge that links down to it — so the link can
// never point at a section that decided not to render.
function hasDealerIdentity(dealer) {
  if (!dealer) return false;
  return !!(dealer.is_verified || dealer.ssm_number || dealer.location || dealer.city ||
    dealer.business_hours || hasPhone(dealer) || dealer.stat_years > 0);
}

// Facts under the seller's name on the car page (owner, 2026-12-14: "put more details in the seller card,
// for example the location"). Every row is a fact we hold: location and hours are what the seller typed,
// the counts are measured. Cars sold shows even at 0; a row with no data behind it is not drawn. Used by
// BOTH the mobile card and the desktop sidebar, so the two cannot drift.
function SellerFacts({ rows, th, review, reviewFloor, reviewAnchor }) {
  const rated = review && review.count > 0
    ? [{ key: 'rating', label: i18n.t('cdp.factRating'), value: <SellerRating summary={review} floor={reviewFloor} anchorId={reviewAnchor} th={th} /> }]
    : [];
  const list = [...rated, ...(rows || [])].filter((r) => r && r.value !== null && r.value !== undefined && r.value !== '');
  if (!list.length) return null;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 14, rowGap: 7, marginTop: 14, fontSize: 12.5 }}>
      {list.map((r) => (
        <React.Fragment key={r.key}>
          <span style={{ color: th.textMuted }}>{r.label}</span>
          <span style={{ color: th.text, fontWeight: 600, textAlign: 'right', overflowWrap: 'anywhere' }}>{r.value}</span>
        </React.Fragment>
      ))}
    </div>
  );
}

// The line under the seller's name. The mobile card and the desktop sidebar
// carried two identical copies of this, and in BOTH the agent branch was the
// bare string 'Independent Agent' with no verified case -- so a verified agent's
// car page could never show a badge no matter what the data said, which is the
// half of "verified doesn't appear on CarDetailPage" that lives in the UI. (The
// other half was in the DB: get_salesman_by_id derived is_verified from a
// plaintext ic_number that the secure hashed IC path leaves null.) One
// component now, so the two layouts cannot drift apart again.
function SellerTypeLine({ isAgent, sellerType, salesmanProfile, dealer, th, isMarket, anchorId }) {
  const { t } = useTranslation();
  const tick = <ShieldCheck size={12} strokeWidth={2.5} style={{ color: isMarket ? '#2563eb' : '#60a5fa' }} />;

  if (isAgent) {
    // isAgent (seller_role === 'salesman') only ever fires for a standalone
    // seller — a linked salesman's cars carry their parent dealer's identity
    // instead. sellerType splits that standalone seller into the two real
    // cases the badge used to collapse: a private owner selling their own
    // car, and a broker selling on behalf of others.
    const label = sellerType === 'private' ? i18n.t('cdp.privateSeller') : i18n.t('cdp.independentAgent');
    return salesmanProfile?.is_verified
      ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>{tick} {i18n.t(sellerType === 'private' ? 'cdp.verifiedSeller' : 'cdp.verifiedAgent')}</span>
      : <>{label}</>;
  }
  if (!dealer) return <>{t('cdp.seller')}</>;
  // The badge used to be a dead end — a shield with no referent. When there
  // are real details below it, it links to them.
  if (!hasDealerIdentity(dealer)) return <>{t('cdp.dealer')}</>;
  return (
    <a href={`#${anchorId}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'inherit', textDecoration: 'none', borderBottom: `1px dotted ${th.textMuted}` }}>
      {dealer.is_verified && tick}
      {i18n.t(dealer.is_verified ? 'cdp.verifiedDealer' : 'cdp.dealer')} · {i18n.t('cdp.detailsWord')}
    </a>
  );
}

function DealerIdentity({ dealer, dealerName, th, isMarket, anchorId, onCall }) {
  const { t } = useTranslation();
  if (!hasDealerIdentity(dealer)) return null;

  const addressLine = [dealer.location, [dealer.postcode, dealer.city].filter(Boolean).join(' '), dealer.state]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(', ');

  const rows = [
    dealer.ssm_number && {
      icon: Building2,
      label: i18n.t('cdp.ssmLabel'),
      value: dealer.ssm_number,
    },
    addressLine && {
      icon: MapPin,
      label: i18n.t('cdp.tradingAddress'),
      value: addressLine,
      href: `https://www.google.com/maps/search/${encodeURIComponent(addressLine + ', Malaysia')}`,
      hrefLabel: i18n.t('cdp.directions'),
    },
    dealer.business_hours && {
      icon: Clock,
      label: i18n.t('cdp.businessHours'),
      value: dealer.business_hours,
    },
    hasPhone(dealer) && onCall && {
      icon: Phone,
      label: i18n.t('cdp.phone'),
      // The number is not in the page at all (CDP-3): "Call" fetches it on tap
      // through /api/call-number, the same path as the main Call button.
      value: i18n.t('cdp.tapCall'),
      onClick: onCall,
      hrefLabel: i18n.t('cdp.callWord'),
    },
    dealer.stat_years > 0 && {
      icon: Star,
      label: i18n.t('cdp.yearsTrading'),
      value: i18n.t('cdp.yearsCount', { count: dealer.stat_years }),
      note: i18n.t('cdp.selfReported'),
    },
  ].filter(Boolean);

  const accent = isMarket ? '#2563eb' : '#60a5fa';

  return (
    <div id={anchorId} style={{ marginTop: 40 }}>
      <p style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.2em', color: th.textMuted, fontWeight: 700, marginBottom: 14 }}>
        {t('cdp.aboutThisDealer')}
      </p>
      <div style={{ background: th.card, border: `1px solid ${th.border}`, borderRadius: 14, padding: '20px 22px' }}>
        <p style={{ fontSize: 15, color: th.text, fontWeight: 600, margin: 0 }}>{dealerName}</p>

        {dealer.is_verified && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, marginTop: 10 }}>
            <ShieldCheck size={14} strokeWidth={2.5} style={{ color: accent, flexShrink: 0, marginTop: 1 }} />
            <p style={{ fontSize: 12, color: th.textSec, margin: 0, lineHeight: 1.6 }}>
              Verified by Drevo — SSM certificate and the owner&apos;s IC were checked
              {dealer.verified_at ? ` on ${fmtCdpDate(dealer.verified_at)}` : ''}.
            </p>
          </div>
        )}

        {rows.length > 0 && (
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            {rows.map(({ icon: Icon, label, value, note, href, hrefLabel, onClick }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <Icon size={14} style={{ color: th.textMuted, flexShrink: 0, marginTop: 2 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.12em', color: th.textMuted, fontWeight: 700, margin: '0 0 3px' }}>
                    {label}{note ? <span style={{ fontWeight: 400, letterSpacing: '0.04em', textTransform: 'none' }}> · {note}</span> : null}
                  </p>
                  <p style={{ fontSize: 13, color: th.text, margin: 0, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{value}</p>
                </div>
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer"
                    style={{ flexShrink: 0, fontSize: 11, color: accent, textDecoration: 'none', fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {hrefLabel}
                  </a>
                )}
                {onClick && (
                  <button type="button" onClick={onClick}
                    style={{ flexShrink: 0, fontSize: 11, color: accent, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap', fontFamily: 'inherit' }}>
                    {hrefLabel}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const inputStyle = (focused, th) => ({
  width: "100%",
  background: th?.inputBg ?? "rgba(255,255,255,0.03)",
  border: `1px solid ${focused ? "rgba(220,38,38,0.5)" : (th?.inputBorder ?? "rgba(255,255,255,0.08)")}`,
  borderRadius: "10px",
  padding: "10px 14px",
  color: th?.text ?? "white",
  fontSize: "13px",
  fontFamily: "var(--xd-font-body)",
  outline: "none",
  marginBottom: "8px",
  boxSizing: "border-box",
  transition: "border-color 0.2s",
});

/* Booking form validation — ONE set of rules, so the inline message a buyer
   reads and the reason the submit is blocked can never disagree.
   Before this the form gated on a `bookReady` boolean that greyed the button
   out and said nothing about WHY, and the phone field ships prefilled with
   "+60" — which satisfies the browser's `required` check, so a buyer who
   typed no number submitted, api/booking.js answered 400 "Invalid phone
   number", and the client threw that reason away and showed a flat
   i18n.t('cdp.bookFailed')
   The phone rule is src/lib/phone.js, shared with api/booking.js. */
const validateBooking = (form, consent) => {
  const errors = {};
  if (!form.name?.trim()) errors.name = i18n.t('cdp.errName');

  // The box shows a fixed "+60"; the rule is src/lib/phone.js, same as api/booking.js.
  if (!toLocalDigits(form.phone)) {
    errors.phone = i18n.t('cdp.errPhone');
  } else if (!isValidMyPhone(form.phone)) {
    errors.phone = MY_PHONE_ERROR;
  }

  if (!form.date || !form.time) errors.slot = i18n.t('cdp.errSlot');
  if (!form.timeline) errors.timeline = i18n.t('cdp.errIntent');
  if (!consent.appear || !consent.whatsapp) {
    errors.consent = i18n.t('cdp.errConsent');
  }
  return errors;
};

/* Which field an error should send the buyer to, in the order they appear. */
const BOOK_ERROR_ANCHORS = [
  ["name",     "cdp-bk-name"],
  ["phone",    "cdp-bk-phone"],
  ["slot",     "cdp-bk-slot"],
  ["timeline", "cdp-bk-timeline"],
  ["consent",  "cdp-bk-consent"],
];

const FieldError = ({ id, msg, th }) =>
  msg ? (
    <p id={id} role="alert" style={{
      margin: "-4px 0 8px", fontSize: 11.5, lineHeight: 1.4,
      color: th?.errText ?? "#f87171", fontFamily: "var(--xd-font-body)",
    }}>{msg}</p>
  ) : null;

/* Hero photo sizing. A single fixed width made a 390px phone download a
   1280-1600px image; the srcset lets the browser pick. The primary cell is
   ~62% of the viewport on desktop and full-bleed below 900px. */
// The agent a WhatsApp enquiry goes to on a Salesman Lite/Premium listing.
// No number here (CDP-3): the slug is enough, /api/wa resolves it on tap.
function repTargetFor(profile) {
  if (!hasWhatsApp(profile) || !profile.slug) return null;
  return {
    slug: profile.slug,
    name: (profile.full_name || '').trim().split(' ')[0] || 'Agent',
  };
}

const HERO_WIDTHS = [480, 640, 828, 1080, 1280, 1600];
const HERO_SIZES  = '(max-width: 900px) 100vw, 62vw';

/* Card fields for the "more from this seller" / "you might also like" rails.
   body_type and dealer_id feed the similar-cars matching and scoring. */
// dealer_is_verified is here because CarCard renders the VERIFIED chip off it.
// Leave it out and the badge silently disappears on this one surface -- the
// field is simply undefined, nothing errors, and "Cars like this" is where a
// buyer is comparing sellers hardest.
const SIM_FIELDS =
  "id, slug, year, brand, model, variant, body_type, dealer_id, selling_price, original_price, mileage, transmission, state, fuel_type, status, created_at, images, is_recon, auction_grade, interior_grade, import_country, document_types, dealer_is_verified, colour, condition, listing_title, market_avg_price, is_model_card";

/* ─── skeleton ─── */
// The loading screen. When the buyer came from a card, `preview` holds that
// card's title, price and first photo (carPrefetch.js), so the car itself is on
// screen at once and only the details still shimmer. Same photo URL and sizes as
// the real hero, so the image is not downloaded twice.
function Skeleton({ preview = null }) {
  const pvImg = preview?.image ? cdnImg(preview.image, 1280, 72) : null;
  const pvSet = preview?.image ? cdnSrcSet(preview.image, HERO_WIDTHS, 72) : undefined;
  const isMarket = !isSubdomain();
  const pageBg    = isMarket ? '#F7F6F2' : '#060c14';
  const card      = isMarket ? '#ffffff' : '#0a1220';
  const shimmerGr = isMarket
    ? 'linear-gradient(90deg,#e7eaef 25%,#f1f3f6 50%,#e7eaef 75%)'
    : 'linear-gradient(90deg,#0a1220 25%,#111e30 50%,#0a1220 75%)';
  const border    = isMarket ? 'rgba(15,23,42,0.07)' : 'rgba(255,255,255,0.06)';
  const mosaicGap = isMarket ? '#e2e6ec' : '#000';

  return (
    <div style={{ background: pageBg, minHeight: '100vh', position: 'relative' }}>
      <style>{`
        @keyframes sk-shimmer { 0%{background-position:-600px 0} 100%{background-position:600px 0} }
        .sk-b { background:${shimmerGr}; background-size:600px 100%; animation:sk-shimmer 1.5s infinite; border-radius:4px; }
        @media (max-width:900px) { .sk-desktop { display:none !important; } }
        @media (min-width:901px) { .sk-mobile  { display:none !important; } }
      `}</style>

      {/* Header — same on all breakpoints. Overlays the mosaic rather than
          sitting above it, so the skeleton and the loaded page put the photo
          in the same place and nothing jumps 60px on load. */}
      <div style={{ position:'absolute', top:0, left:0, right:0, height:60, zIndex:100, display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 20px', boxSizing:'border-box', pointerEvents:'none' }}>
        <div className="sk-b" style={{ width:22, height:22, borderRadius:6 }} />
        <div style={{ display:'flex', gap:10 }}>
          <div className="sk-b" style={{ width:22, height:22, borderRadius:6 }} />
          <div className="sk-b" style={{ width:22, height:22, borderRadius:6 }} />
        </div>
      </div>

      {/* ── DESKTOP (>900px) — matches .cdp-d-page: full-width photo first,
          then the title + price row beside the seller card. */}
      <div className="sk-desktop" style={{ maxWidth:1280, margin:'0 auto', padding:'24px 32px 40px' }}>
        {pvImg
          ? <img src={pvImg} srcSet={pvSet} sizes="(max-width: 900px) 100vw, 60vw" alt="" fetchPriority="high" style={{ display:'block', width:'100%', height:'clamp(380px, 40vw, 560px)', objectFit:'cover', borderRadius:0, background:mosaicGap }} />
          : <div className="sk-b" style={{ height:'clamp(380px, 40vw, 560px)', borderRadius:0, background:mosaicGap }} />}
        <div style={{ display:'flex', gap:48, alignItems:'flex-start', paddingTop:32 }}>
          <div style={{ flex:1.55, minWidth:0 }}>
            <div style={{ display:'flex', justifyContent:'space-between', gap:24, marginBottom:20 }}>
              {preview?.title
                ? <p style={{ fontSize:30, margin:0, color: isMarket ? '#111827' : '#fff', fontFamily:"'Bebas Neue',sans-serif", letterSpacing:'0.015em' }}>{preview.title}</p>
                : <div className="sk-b" style={{ height:32, width:'46%' }} />}
              {preview?.price
                ? <p style={{ fontSize:38, margin:0, color: isMarket ? '#111827' : '#fff', fontFamily:"'Bebas Neue',sans-serif", fontVariantNumeric:'tabular-nums' }}>{fmtPrice(preview.price)}</p>
                : <div className="sk-b" style={{ height:38, width:'24%' }} />}
            </div>
            <div className="sk-b" style={{ height:1, marginBottom:20 }} />
            <div style={{ display:'flex', gap:40, marginBottom:20 }}>
              {[...Array(6)].map((_,i) => <div key={i} className="sk-b" style={{ height:36, width:70 }} />)}
            </div>
            <div className="sk-b" style={{ height:1, marginBottom:28 }} />
            <div className="sk-b" style={{ height:13, marginBottom:8 }} />
            <div className="sk-b" style={{ height:13, width:'88%', marginBottom:8 }} />
            <div className="sk-b" style={{ height:13, width:'74%' }} />
          </div>
          <div style={{ width:360, flexShrink:0, background:card, border:`1px solid ${border}`, borderRadius:16, padding:'28px 24px', boxSizing:'border-box' }}>
            <div style={{ display:'flex', gap:10, alignItems:'center', marginBottom:20 }}>
              <div className="sk-b" style={{ width:44, height:44, borderRadius:'50%', flexShrink:0 }} />
              <div style={{ flex:1 }}>
                <div className="sk-b" style={{ height:12, width:'55%', marginBottom:6 }} />
                <div className="sk-b" style={{ height:10, width:'35%' }} />
              </div>
            </div>
            <div className="sk-b" style={{ height:1, marginBottom:16 }} />
            <div className="sk-b" style={{ height:48, borderRadius:10, marginBottom:8 }} />
            <div className="sk-b" style={{ height:44, borderRadius:10 }} />
          </div>
        </div>
      </div>

      {/* ── MOBILE (≤900px) ── */}
      {/* M1 — full-width image */}
      {pvImg
        ? <img className="sk-mobile" src={pvImg} srcSet={pvSet} sizes={HERO_SIZES} alt="" fetchPriority="high" style={{ display:'block', width:'100%', height:'clamp(260px,75vw,480px)', objectFit:'cover', background:'#080f18' }} />
        : <div className="sk-mobile sk-b" style={{ height:'clamp(260px,75vw,480px)', borderRadius:0 }} />}

      {/* M2 — identity block */}
      <div className="sk-mobile" style={{ padding:'20px 20px 0' }}>
        <div className="sk-b" style={{ height:10, width:'18%', marginBottom:10 }} />
        {preview?.heading
          ? <p style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:'clamp(1.7rem,7.5vw,2.4rem)', lineHeight:1.05, letterSpacing:'0.01em', margin:'0 0 8px', color: isMarket ? '#111827' : '#fff' }}>{preview.heading}</p>
          : <div className="sk-b" style={{ height:44, width:'72%', marginBottom:8 }} />}
        <div className="sk-b" style={{ height:13, width:'42%', marginBottom:16 }} />
        {preview?.price
          ? <p style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:'2.6rem', lineHeight:1, margin:'0 0 4px', color: isMarket ? '#111827' : '#fff' }}>{fmtPrice(preview.price)}</p>
          : <div className="sk-b" style={{ height:38, width:'55%', marginBottom:4 }} />}
        <div className="sk-b" style={{ height:1, margin:'16px 0 20px' }} />
      </div>

      {/* M3 — 2-col stats grid */}
      <div className="sk-mobile" style={{ padding:'0 20px', marginBottom:24 }}>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:2, border:`1px solid ${border}`, borderRadius:12, overflow:'hidden' }}>
          {[...Array(8)].map((_,i) => (
            <div key={i} className="sk-b" style={{ height:52, borderRadius:0 }} />
          ))}
        </div>
      </div>

      {/* M4 — CTA card */}
      <div className="sk-mobile" style={{ padding:'0 20px', marginBottom:24 }}>
        <div style={{ background:card, border:`1px solid ${border}`, borderRadius:14, padding:'20px' }}>
          <div className="sk-b" style={{ height:48, borderRadius:10, marginBottom:8 }} />
          <div style={{ display:'flex', gap:8 }}>
            <div className="sk-b" style={{ flex:1, height:44, borderRadius:10 }} />
            <div className="sk-b" style={{ flex:1, height:44, borderRadius:10 }} />
          </div>
          <div className="sk-b" style={{ height:1, margin:'14px 0' }} />
          <div style={{ display:'flex', gap:10, alignItems:'center' }}>
            <div className="sk-b" style={{ width:32, height:32, borderRadius:'50%', flexShrink:0 }} />
            <div style={{ flex:1 }}>
              <div className="sk-b" style={{ height:12, width:'55%', marginBottom:6 }} />
              <div className="sk-b" style={{ height:10, width:'38%' }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── structured data ─── */
function useCarSchema(listing, dealer) {
  useEffect(() => {
    if (!listing) return;
    const name = [listing.year, listing.brand, listing.model, listing.variant]
      .filter(Boolean)
      .join(" ");
    const schema = {
      "@context": "https://schema.org",
      "@type": "Car",
      name,
      description: listing.specs || listing.description || undefined,
      brand: { "@type": "Brand", name: listing.brand },
      model: listing.model,
      vehicleModelDate: String(listing.year ?? ""),
      vehicleConfiguration: listing.variant ?? undefined,
      bodyType: listing.body_type ?? undefined,
      vehicleTransmission: listing.transmission ?? undefined,
      fuelType: listing.fuel_type ?? undefined,
      color: listing.colour ?? undefined,
      mileageFromOdometer: listing.mileage
        ? {
            "@type": "QuantitativeValue",
            value: listing.mileage,
            unitCode: "KMT",
          }
        : undefined,
      image: listing.images ?? undefined,
      url: `${SITE_URL}/showroom/${listing.slug}`, // SEO-1: same address as the canonical
      offers: {
        "@type": "Offer",
        price: Number(listing.selling_price) > 0 && !listing.hide_price ? listing.selling_price : undefined,
        priceCurrency: "MYR",
        availability:
          listing.status === "available"
            ? "https://schema.org/InStock"
            : "https://schema.org/SoldOut",
        itemCondition: listing.is_recon
          ? "https://schema.org/RefurbishedCondition"
          : "https://schema.org/UsedCondition",
        seller: dealer
          ? { "@type": "Organization", name: dealer.site_name || dealer.dealership }
          : undefined,
      },
    };
    const el = document.createElement("script");
    el.type = "application/ld+json";
    el.id = "car-schema";
    el.textContent = JSON.stringify(JSON.parse(JSON.stringify(schema)));
    document.head.appendChild(el);
    return () => {
      document.getElementById("car-schema")?.remove();
    };
  }, [listing?.id, dealer?.id]);
}

/* Compact horizontal strip of small vertical cards (image + name + price).
   Used for "More From This Seller". On a phone 2 cards and a slice of the
   third show, so it reads as scrollable (owner, 2026-11-03); on desktop the
   round arrows beside the heading scroll it, and only when it overflows. */
function SellerStrip({ cars, title, th, small = false }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const rowRef = useRef(null);
  const [edge, setEdge] = useState({ can: false, start: true, end: false });
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const measure = () => setEdge({
      can: el.scrollWidth > el.clientWidth + 2,
      start: el.scrollLeft <= 2,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
    });
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => { el.removeEventListener("scroll", measure); window.removeEventListener("resize", measure); };
  }, [cars?.length]);
  if (!cars || cars.length === 0) return null;
  const go = (c) => {
    if (!(c.slug || c.id)) return;
    navigate((isSubdomain() ? "/cars/" : "/showroom/") + (c.slug || c.id));
  };
  const scrollBy = (dir) => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };
  const arrow = (dir, disabled) => (
    <button type="button" onClick={() => scrollBy(dir)} disabled={disabled}
      aria-label={dir < 0 ? i18n.t('cdp.scrollBack') : i18n.t('cdp.scrollMore')}
      className="cdp-ss-arrow"
      style={{ width: 40, height: 40, borderRadius: "50%", border: `1px solid ${th.inputBorder}`, background: th.card, color: th.text, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.35 : 1, padding: 0 }}>
      {dir < 0 ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
    </button>
  );
  return (
    <div>
      <style>{`
        .cdp-ss-card { width: 200px; }
        @media (max-width: 900px) { .cdp-ss-card { width: calc((100% - 24px) / 2.3); } .cdp-ss-arrows { display: none !important; } }
        @media (hover:hover) and (pointer:fine) { .cdp-ss-arrow:not(:disabled):hover { border-color: ${th.text}; } }
      `}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, margin: small ? "0 0 10px" : "0 0 16px" }}>
        {small ? (
          <h3 style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: th.textSec, margin: 0 }}>{title}</h3>
        ) : (
          <h2 style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: "2.2rem", letterSpacing: "0.06em", color: th.text, margin: 0 }}>
            {title}
          </h2>
        )}
        {edge.can && (
          <div className="cdp-ss-arrows" style={{ display: "flex", gap: 8, flexShrink: 0 }}>
            {arrow(-1, edge.start)}
            {arrow(1, edge.end)}
          </div>
        )}
      </div>
      <div ref={rowRef} style={{ display: "flex", gap: 12, overflowX: "auto", scrollbarWidth: "none", WebkitOverflowScrolling: "touch", paddingBottom: 4, scrollSnapType: "x mandatory" }}>
        {cars.map((c) => {
          const img   = cdnImg(Array.isArray(c.images) ? c.images[0] : null, 400, 70);
          const name  = [c.year, c.brand, c.model, c.variant].filter(Boolean).join(" ");
          const price = c.selling_price ? (c.is_model_card ? i18n.t('cdp.fromRm') + " " : "RM ") + Number(c.selling_price).toLocaleString("en-MY") : hiddenPriceCard(i18n.language);
          return (
            <button key={c.id} className="cdp-ss-card" onClick={() => go(c)} style={{ flexShrink: 0, scrollSnapAlign: "start", textAlign: "left", background: th.card, border: `1px solid ${th.border}`, borderRadius: 12, overflow: "hidden", cursor: "pointer", padding: 0, fontFamily: "var(--xd-font-body)" }}>
              <div style={{ position: "relative", aspectRatio: "4 / 3", background: th.card2 }}>
                {img && <img src={img} alt={name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                {(c.is_model_card || c.condition === "new") ? (
                  <span style={{ position: "absolute", top: 6, left: 6, fontSize: 9, fontWeight: 700, letterSpacing: "0.04em", padding: "2px 7px", borderRadius: 6, background: "rgba(15,23,42,0.88)", color: "#fff" }}>{i18n.t('cdp.badgeNew')}</span>
                ) : c.is_recon && (
                  <span style={{ position: "absolute", top: 6, left: 6, fontSize: 9, fontWeight: 700, letterSpacing: "0.04em", padding: "2px 7px", borderRadius: 6, background: "rgba(109,40,217,0.92)", color: "#fff" }}>{t('cdp.recon')}</span>
                )}
              </div>
              <div style={{ padding: "8px 9px 10px" }}>
                <p style={{ margin: "0 0 4px", fontSize: 12, fontWeight: 600, lineHeight: 1.3, color: th.text, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", minHeight: 31 }}>{name}</p>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: th.text, letterSpacing: "-0.01em" }}>{price}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─── main ─── */
// The monthly estimate IS the way into the calculator (MARKET-CLEAN, 2026-11-16):
// a tinted "Calculate" box sat beside "Can I afford this?", two buttons for one
// question. Now: the number (tap = calculator) + the one affordability button.
function MonthlyLink({ amount, th, onOpen }) {
  const { t } = useTranslation();
  return (
    <button type="button" onClick={onOpen} aria-label={t('cdp.openFinancingCalculator')}
      style={{ background:'none', border:0, padding:0, cursor:'pointer', fontSize:13, color: th.textSec, fontFamily:'var(--xd-font-body)', display:'inline-flex', alignItems:'center', gap:4 }}>
      <Calculator size={13} />
      <span>~<span style={{ color: th.text, fontWeight:600, textDecoration:'underline', textDecorationStyle:'dotted', textUnderlineOffset:3 }}>RM {fmt(amount)}</span>/mo</span>
    </button>
  );
}

export default function CarDetailPage() {
  const { t } = useTranslation();
  const isMarket = !isSubdomain();
  // On a dealer's own site only THAT dealer's cars may open. The route took any
  // slug, so a competitor's car (or any seller's) showed inside the dealership's
  // branded, dark storefront as if it were theirs.
  const { tenant: pageTenant, loading: pageTenantLoading } = useTenant();
  useMarketplaceTracking(isMarket);

  /* ── Light-theme colour tokens (drevo.my only) ── */
  const th = isMarket ? {
    pageBg:    '#F7F6F2',
    card:      '#ffffff',
    card2:     '#EEF1F5',
    text:      '#0F172A',
    textSec:   '#475569',
    // #64748b was 4.44:1 on the page ground — under AA for the small text it
    // carries. #5b6676 is 5.43:1 there and stays a step lighter than textSec.
    textMuted: '#5b6676',
    border:    'rgba(15,23,42,0.08)',
    borderSec: 'rgba(15,23,42,0.05)',
    inputBg:   '#ffffff',
    inputBorder:'rgba(15,23,42,0.12)',
    errText:   '#b91c1c',
    shimmer:   'linear-gradient(90deg,#e7eaef 25%,#f1f3f6 50%,#e7eaef 75%)',
  } : {
    pageBg:    '#060c14',
    card:      '#0a1220',
    card2:     '#09111f',
    text:      '#e2e8f0',
    textSec:   '#94a3b8',
    textMuted: '#64748b',
    border:    'rgba(255,255,255,0.07)',
    borderSec: 'rgba(255,255,255,0.04)',
    inputBg:   'rgba(255,255,255,0.05)',
    inputBorder:'rgba(255,255,255,0.12)',
    errText:   '#f87171',
    shimmer:   'linear-gradient(90deg,#0a1220 25%,#111e30 50%,#0a1220 75%)',
  };

  const { slug } = useParams();
  const navigate = useNavigate();
  const [reviewSummary, setReviewSummary] = useState(null);
  const handleReviewSummary = React.useCallback((next) => {
    setReviewSummary((prev) =>
      prev && prev.count === next.count && prev.avg === next.avg ? prev : next,
    );
  }, []);

  // Smart back: React Router stamps history.state.idx = 0 on a fresh landing
  // (shared link / new tab, no in-app history) and increments it as the user
  // navigates within the app. So idx > 0 means there's a real previous page to
  // return to; idx 0 (or missing) means they arrived cold -> send them to the
  // marketplace front page instead of leaving the site.
  const handleBack = () => {
    const idx = window.history.state?.idx;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate('/');
  };

  const [car, setCar] = useState(null);
  // A new car's listing row carries almost no specs; the brand's per-variant
  // sheet (new_car_models.specs) does. Same cached read as the new-car panel.
  const newCarInfo = useNewCarInfo(car?.condition === 'new' ? car.id : null);
  // One card covers every variant (20261017c): the price block, the tiles and
  // the enquiry follow the variant the buyer picks under the price (VariantChips).
  const { variants: newCarVariants, current: newCarVariant, choose: chooseNewCarVariant } = useNewCarVariant(car?.condition === 'new' ? car?.id : null, newCarInfo);
  const newCarShown = newCarVariant ? { ...newCarInfo, ...newCarVariant } : newCarInfo;
  // HERO-SLIDES: the home slide links to the version its figure belongs to (?variant=<model id>).
  // An unknown id falls back to the first version, as with no id.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('variant');
    if (wanted && car?.id && car.condition === 'new') pickNewCarVariant(car.id, wanted);
  }, [car?.id, car?.condition]);
  // COLOUR-PHOTO (owner, 2026-12-08): the colours of the picked variant as dots under the variant chips;
  // a tapped colour with its own photo (console > New car prices) goes first in the gallery.
  const newCarColours = (Array.isArray(newCarShown?.specs?.colours) ? newCarShown.specs.colours : []).filter((x) => typeof x === 'string' && x.trim());
  const [colourPick, setColourPick] = useState(null);
  const pickedColour = newCarColours.includes(colourPick) ? colourPick : null;
  const colourRows = useModelColours(newCarColours.length ? car?.brand : null, car?.model);
  const colourImg = colourPhoto(colourRows, pickedColour);
  // null = the seller hid the price (hiddenPrice.js): every price spot shows the label.
  const shownPrice = car?.hide_price ? null : (newCarVariant?.price ?? car?.selling_price);
  const priceHidden = !(Number(shownPrice) > 0);
  // OFFER-PRICE: the seller's live offer for this model card (get_deals, matched by card id), shown under the price.
  const cardOffer = useOfferForCard(car?.is_model_card && car?.condition === 'new' && !priceHidden ? car.id : null);
  const [dealer, setDealer] = useState(null);
  const ctaCtx = useCTAContext();
  const { addToCompare, removeFromCompare, isInCompare } = useCompare();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  // A lookup that failed or timed out is NOT "this car is gone" (2026-10-28):
  // the DB stalled, a live car read "no longer available", and the seller
  // thought their listing was deleted. Only a clean empty answer is notFound.
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [simBuckets, setSimBuckets] = useState(null);
  // The mobile and desktop sections are display:none in the other layout, and
  // a display:none node never intersects — so both are registered and whichever
  // is actually visible triggers the fetch.
  const simRefMobile = useRef(null);
  const simRefDesktop = useRef(null);
  const simFetched = useRef(false);
  const [sellerCars, setSellerCars] = useState([]);
  // One block, two rows (owner, 2026-11-16): the seller's used & recon cars,
  // then their new cars under a small "New cars" label in the SAME card, not
  // a second section. A new car also carries a NEW tag. Query is by
  // dealer_id = the seller on this page.
  const isNewCar = (c) => !!c.is_model_card || c.condition === "new";
  const sellerUsedCars = sellerCars.filter((c) => !isNewCar(c)).slice(0, 12);
  const sellerNewCars  = sellerCars.filter(isNewCar).slice(0, 12);
  const sellerRows = (sellerUsedCars.length > 0 || sellerNewCars.length > 0) && (
    <>
      {sellerUsedCars.length > 0 && <SellerStrip cars={sellerUsedCars} title={t('cdp.moreFromThisSeller')} th={th} />}
      {sellerNewCars.length > 0 && (
        sellerUsedCars.length > 0
          ? <div style={{ marginTop: 20 }}><SellerStrip cars={sellerNewCars} title={t('cdp.newCars')} small th={th} /></div>
          : <SellerStrip cars={sellerNewCars} title={t('cdp.moreFromThisSeller')} th={th} />
      )}
    </>
  );
  const [salesmanProfile, setSalesmanProfile] = useState(null);
  // Measured seller facts for the seller card: cars sold (seller_public_stats) and reply time. Each is
  // independent; a failed read leaves it null and that row is simply not drawn, never a guess or a false 0.
  const [sellerStats, setSellerStats] = useState({ sold: null, reply: null });
  const statsSellerId = car?.dealer_id;
  useEffect(() => {
    setSellerStats({ sold: null, reply: null });
    if (!statsSellerId) return undefined;
    let alive = true;
    Promise.all([
      publicClient.from('seller_public_stats').select('sold_count').eq('seller_id', statsSellerId).maybeSingle(),
      supabase.rpc('get_agent_reply_time', { p_salesman_id: statsSellerId }).maybeSingle(),
    ]).then(([sold, reply]) => {
      if (!alive) return;
      setSellerStats({
        sold: sold.error ? null : (Number(sold.data?.sold_count) || 0),
        reply: reply.error ? null : reply.data,
      });
    }).catch(() => { /* show nothing rather than guess */ });
    return () => { alive = false; };
  }, [statsSellerId]);

  /* gallery */
  const [activeIdx, setActiveIdx] = useState(0);
  // A tapped colour's photo is put first: show it.
  useEffect(() => { if (colourImg) setActiveIdx(0); }, [colourImg]);
  const [slideDir, setSlideDir] = useState("next");
  const [slideKey, setSlideKey] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    setImgLoaded(false);
  }, [slideKey]);

  /* sticky/gradual header — 0 (top, transparent) to 1 (hero scrolled past, solid) */
  const [headerProgress, setHeaderProgress] = useState(0);
  const heroRef = useRef(null);
  const heroMobileRef = useRef(null);

  /* current user — used to suppress booking button on own listings */
  const [currentUserId, setCurrentUserId] = useState(null);
  // The signed-in buyer's saved name/phone (from their account — set in
  // AccountPage "Your Details"). Used to pre-fill the enquiry and booking forms
  // so the "we pre-fill these so you don't retype" promise holds across devices,
  // not just from this device's remembered details.
  const [buyerProfile, setBuyerProfile] = useState(null);
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const uid = data?.session?.user?.id || null;
      setCurrentUserId(uid);
      if (!uid) return;
      const { data: prof } = await supabase
        .from("profiles").select("full_name, phone").eq("id", uid).maybeSingle();
      if (active && prof) setBuyerProfile({ id: uid, ...prof });
    });
    return () => { active = false; };
  }, []);

  // WA-LINK-1: a seller tapping "Found on Drevo: ...?e=<ref>" in a buyer's WhatsApp lands here.
  // Signed in as the seller of that lead -> open it in their CRM, marked contacted. Anyone else
  // (the buyer, a stranger, signed out) stays on the car: the function returns nothing for them.
  const waRefParam = (() => {
    const v = new URLSearchParams(window.location.search).get("e");
    return v && WA_REF_RE.test(v) ? v : null;
  })();
  const waRefDone = useRef(false);
  useEffect(() => {
    if (!waRefParam || !currentUserId || waRefDone.current) return;
    waRefDone.current = true;
    (async () => {
      const { data: prof } = await supabase.from("profiles").select(ROUTE_PROFILE_COLUMNS).eq("id", currentUserId).maybeSingle();
      if (!prof || !isSellerRole(prof.role) || prof.role === "buyer") return;
      const { data, error } = await supabase.rpc("open_enquiry_ref", { p_ref: waRefParam });
      if (error) { console.error("[open_enquiry_ref]", error.message); return; }
      const row = Array.isArray(data) ? data[0] : data;
      const path = row?.lead_id ? leadPathFor(prof, row.lead_id) : null;
      if (!path) return;
      toast.success(row.moved ? t("cdp.waLinkMarked") : t("cdp.waLinkOpened"));
      navigate(path, { replace: true });
    })();
  }, [waRefParam, currentUserId]); // eslint-disable-line react-hooks/exhaustive-deps

  /* booking */
  const [form, setForm] = useState({
    name: "",
    phone: "",
    date: "",
    time: "",
    timeline: "",
    notes: "",
    state: "",
  });
  const [focusedField, setFocused] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  // A booking can take several seconds on a slow line. After SLOW_SEND_MS the
  // button says so instead of looking frozen.
  const [sendSlow, setSendSlow] = useState(false);
  const [booked, setBooked] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showReservedPopup, setShowReservedPopup] = useState(false);
  useModalHistory(showReservedPopup, () => setShowReservedPopup(false));
  // Both start UNTICKED: a pre-ticked box is not consent (PDPA), and the
  // commitment box only means something if the buyer ticks it themselves.
  const [bookingConsent, setBookingConsent] = useState({ appear: false, whatsapp: false });
  // Per-field booking errors, keyed the same as validateBooking's output.
  const [bookErrors, setBookErrors] = useState({});
  // Clears one field's error as soon as the buyer edits it, so the message
  // disappears when it stops being true instead of sitting there until resubmit.
  const clearBookError = (key) =>
    setBookErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  const [legalDoc, setLegalDoc] = useState(null);
  const bookingRef = useRef(null);

  /* WhatsApp enquiry: NO form (owner, 2026-12-09). The tap opens WhatsApp with the message
     written; the lead is recorded in the background with whatever the device already knows
     (a name saved from an earlier booking, else none). The seller fills the rest in from the
     chat. The Turnstile proof-of-human runs invisibly on the page, so the token is ready. */
  const { getToken: getHumanToken } = useAuthCaptcha(); // one shared widget per page (BuyerChat uses it too)
  const [enquiryToken, setEnquiryToken] = useState(null);
  // Call button is async now (number is fetched on tap, never shipped with the
  // page) — guard against double-taps while the request is in flight.
  const [callLoading, setCallLoading] = useState(false);

  /* view count */
  const [viewCount, setViewCount] = useState(0);

  /* calculator */
  const [calcOpen, setCalcOpen] = useState(false);
  useModalHistory(calcOpen, () => setCalcOpen(false));

  /* share */
  const [shareCopied, setShareCopied] = useState(false);
  const handleShare = async () => {
    const url = window.location.href;
    const title = carTitle;
    const infoLines = [
      car?.selling_price ? `RM ${Number(car.selling_price).toLocaleString('en-MY')}` : null,
      car?.mileage       ? `${Number(car.mileage).toLocaleString('en-MY')} km`        : null,
      [car?.city, car?.state].filter(Boolean).join(', ') || null,
      car?.body_type     || null,
      car?.transmission  || null,
    ].filter(Boolean);
    const text = `${title}\n${infoLines.join(' · ')}`;

    /* attribute share to the listing's dealer/agent */
    trackEvent(supabase, 'share', {
      car_id:       car?.id,
      dealer_id:    car?.dealer_id,
      salesman_slug: car?.salesman_slug || null,
      metadata: { brand: car?.brand, model: car?.model, year: car?.year, price: car?.selling_price },
    });

    if (navigator.share) {
      /* try with thumbnail */
      const thumb = car?.images?.[0];
      if (thumb && !thumb.startsWith('/') && typeof navigator.canShare === 'function') {
        try {
          const resp = await fetch(thumb);
          const blob = await resp.blob();
          const file = new File([blob], 'car.jpg', { type: blob.type });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ title, text: infoLines.join(' · '), url, files: [file] });
            return;
          }
        } catch {} // CORS or unsupported — fall through
      }
      try { await navigator.share({ title, text, url }); return; } catch {}
    }

    /* clipboard fallback */
    try {
      await navigator.clipboard.writeText(`${title}\n${infoLines.join(' · ')}\n${url}`);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {} // clipboard blocked (page unfocused / no permission) — nothing to recover
  };

  /* document accordion */
  const [openDocKey, setOpenDocKey] = useState(null);
  const toggleDoc = (key) => setOpenDocKey(prev => prev === key ? null : key);

  /* fuel range calculator */
  const [fuelDist, setFuelDist] = useState(250);

  /* detail tabs — default to "What You Get" the instant a car with included
     perks loads, since that's the highest-value info on the page and was
     previously buried below the specs tabs (the original complaint: buyers
     had to scroll well past the fold to find it). */
  // Fetch the seller's open viewing slots with the page, not when the booking
  // sheet opens: they used to arrive while the buyer was typing and push the
  // form down under their thumb.
  useEffect(() => {
    if (car?.id && car.status === "available") prefetchBookingSlots(car.id, getRef() || null);
  }, [car?.id, car?.status]);

  const [detailTab, setDetailTab] = useState("specs");
  const detailTabDefaultedRef = useRef(false);
  useEffect(() => {
    if (detailTabDefaultedRef.current) return;
    if (Array.isArray(car?.included_services) && car.included_services.length > 0) {
      setDetailTab("included");
      detailTabDefaultedRef.current = true;
    }
  }, [car?.id]);

  /* lightbox */
  const [lbOpen, setLbOpen] = useState(false);
  // Desktop: the all-photos page (null = closed, else the photo to start at).
  const [gridAt, setGridAt] = useState(null);
  const [lbZoom, setLbZoom] = useState(1);
  const [lbPan, setLbPan] = useState({ x: 0, y: 0 });
  const lbDrag = useRef({ active: false, ox: 0, oy: 0 });
  const lbTouch = useRef({ startX: 0, startY: 0 });
  const galleryTouch = useRef({ startX: 0, startY: 0 });
  // Set when a touch turns out to be a swipe, so the trailing click (which fires
  // on touchend) doesn't also open the lightbox — tap opens, swipe changes slide.
  const gallerySwiped = useRef(false);

  useModalHistory(lbOpen, () => closeLb());
  function closeLb() {
    setLbOpen(false);
    setLbZoom(1);
    setLbPan({ x: 0, y: 0 });
  }

  useEffect(() => {
    if (!lbOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") closeLb();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lbOpen]);

  function lbWheel(e) {
    e.preventDefault();
    setLbZoom((z) => Math.min(5, Math.max(0.5, z - e.deltaY * 0.0012)));
  }
  function lbMouseDown(e) {
    e.preventDefault();
    lbDrag.current = {
      active: true,
      ox: e.clientX - lbPan.x,
      oy: e.clientY - lbPan.y,
    };
  }
  function lbMouseMove(e) {
    if (!lbDrag.current.active) return;
    setLbPan({
      x: e.clientX - lbDrag.current.ox,
      y: e.clientY - lbDrag.current.oy,
    });
  }
  function lbMouseUp() {
    lbDrag.current.active = false;
  }

  function lbTouchStart(e) {
    lbTouch.current = {
      startX: e.touches[0].clientX,
      startY: e.touches[0].clientY,
    };
  }
  function lbTouchEnd(e) {
    const dx = e.changedTouches[0].clientX - lbTouch.current.startX;
    const dy = Math.abs(e.changedTouches[0].clientY - lbTouch.current.startY);
    if (Math.abs(dx) < 40 || dy > Math.abs(dx)) return;
    const dir = dx < 0 ? "next" : "prev";
    setSlideDir(dir);
    setSlideKey((k) => k + 1);
    setLbZoom(1);
    setLbPan({ x: 0, y: 0 });
    setActiveIdx((prev) => {
      const len = car?.images?.length || 1;
      return dir === "next" ? (prev + 1) % len : (prev - 1 + len) % len;
    });
  }

  useEffect(() => {
    captureRef();
  }, []);

  /* ── fetch ── */
  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      setNotFound(false);
      setLoadError(false);
      // The car paints before the seller lookups land (see below), so a
      // previous car's seller must never sit beside this one.
      setDealer(null);
      setSalesmanProfile(null);
      setSellerCars([]);
      // Usually already in flight: the card the buyer tapped started it on
      // pointer-down (src/utils/carPrefetch.js). Same fields, same slug-then-id
      // lookup as before, through publicClient with a time cap.
      let { data: carData, error } = await fetchCarRow(slug);
      // One quiet retry: a stall usually clears in a few seconds, and failures
      // are not cached, so this goes back to the database.
      if (error && alive) {
        await new Promise((r) => setTimeout(r, 1500));
        if (!alive) return;
        ({ data: carData, error } = await fetchCarRow(slug));
      }
      if (!alive) return;
      if (error) {
        setLoadError(true);
        setLoading(false);
        return;
      }
      if (!carData) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      // The public view publishes document_types (which kinds of paperwork are
      // on file) and NOT car_documents (the URLs). Those URLs point into the
      // public car-images bucket and the files are the geran, the loan
      // clearance letter and the like — the registered owner's name, IC,
      // address and loan balance. The buyer-facing point of the Car History
      // rows is "this car has a geran on file", so shape the types back into
      // the {type} records those rows already read, with no url on them.
      carData.car_documents = (carData.document_types || []).map((type) => ({ type }));

      // Fire analytics immediately — no need to block page load on it
      const refSlug = getRef();
      // Through trackEvent: this insert carried no session_id, so the old
      // policy had rejected every one of these, and it skipped consent.
      if (refSlug && carData.dealer_id) {
        trackEvent(supabase, "page_view", {
          salesman_slug: refSlug,
          dealer_id: carData.dealer_id,
          metadata: { page: window.location.pathname },
        });
      }

      const simFields = SIM_FIELDS;

      // Paint the car NOW. It used to wait for the four seller lookups below,
      // which is a second full round trip to the database (Sydney) before the
      // buyer saw anything. They only feed the seller row, "more from this
      // seller" and the services strip, and fill in a moment later. Included
      // services stay hidden until they are checked against the active
      // catalogue, so a withdrawn service never flashes up.
      const servicesNeedCheck = !!carData.dealer_id && (carData.included_services || []).length > 0;
      setCar({ ...carData, included_services: servicesNeedCheck ? [] : (carData.included_services || []) });
      setLoading(false);

      const [visibleServices, dealerData, salesmanData, sellerCarsData] =
        await Promise.all([
          // Filter included_services against active dealer_products
          (async () => {
            let services = carData.included_services || [];
            if (carData.dealer_id && services.length > 0) {
              const { data: activeProducts } = await supabase
                .from("dealer_products")
                .select("id, is_active")
                .eq("dealer_id", carData.dealer_id);
              if (activeProducts && activeProducts.length > 0) {
                const activeIds = new Set(
                  activeProducts
                    .filter((p) => p.is_active !== false)
                    .map((p) => p.id),
                );
                services = services.filter((s) => !s.id || activeIds.has(s.id));
              }
            }
            return services;
          })(),

          // Dealer profile — via SECURITY DEFINER RPC so anonymous marketplace
          // visitors get it (the public_dealer_profiles view is RLS-blocked for anon)
          carData.dealer_id
            ? supabase
                .rpc("get_dealer_profile_by_id", { p_dealer_id: carData.dealer_id })
                .maybeSingle()
                .then((r) => r.data)
            : Promise.resolve(null),

          // Salesman/agent profile — via SECURITY DEFINER RPC (get_salesman_by_id)
          // so anonymous visitors get it; the direct profiles query was RLS-blocked
          // for anon, which made standalone agents (Salesman Lite, dealer_id = own id)
          // silently render as a nameless "dealer" with no mini-page link. Keyed by
          // dealer_id (the agent's own profile id — see getDealerIdFromProfile), not
          // salesman_slug, which isn't reliably stamped on every listing row.
          // seller_role (from public_car_listings) is the authoritative signal for
          // whether this dealer_id belongs to a salesman.
          carData.seller_role === "salesman" && carData.dealer_id
            ? supabase
                .rpc("get_salesman_by_id", { p_id: carData.dealer_id })
                .maybeSingle()
                .then((r) => r.data)
            : Promise.resolve(null),

          // More from this seller — the dealer's other live listings (any brand),
          // newest first. Only fetched when the listing has a dealer_id.
          carData.dealer_id
            ? supabase
                .from("public_car_listings")
                .select(simFields)
                .eq("dealer_id", carData.dealer_id)
                .in("status", ["available", "reserved"])
                .neq("id", carData.id)
                .order("created_at", { ascending: false })
                .limit(40)
                .then((r) => r.data || [])
            : Promise.resolve([]),
        ]);

      if (!alive) return;
      setCar((prev) => (prev && prev.id === carData.id ? { ...prev, included_services: visibleServices } : prev));
      setDealer(dealerData);
      setSalesmanProfile(salesmanData);
      setSellerCars(sellerCarsData);

      // Fire the mileage-aware market avg in the background.
      // The view already provides a rough bucket avg; this overwrites it
      // with a precise result (year ±1, mileage ±35 000 km, condition-matched).
      // A new car sells at the brand's own price list; comparing it with other
      // listings (the RPC falls back to used ones under 3 matches) says nothing true.
      if (carData?.id && carData.condition !== 'new') {
        supabase
          .rpc('compute_market_avg', { p_car_id: carData.id })
          .then(({ data }) => {
            const r = data?.[0];
            if (alive && r?.avg_price) {
              setCar((prev) => prev && prev.id === carData.id ? {
                ...prev,
                market_avg_price: r.avg_price,
                market_sample_count: r.sample_count,
                // Whether the comparison set was mileage-matched, or had to fall
                // back to year +-2 with no mileage filter. The verdict looked
                // identical either way until now.
                market_mileage_match: r.mileage_match,
                // The page loads with a rough year-bucket average from the view and
                // only then overwrites it with the precise comparison. The method
                // note describes the precise one, so it must not appear until it lands.
                market_precise: true,
              } : prev);
            }
          });
      }
    }
    load();
    return () => { alive = false; };
  }, [slug, retryKey]);

  useCarSchema(car, dealer);

  useEffect(() => {
    if (!car) return;
    trackEvent(supabase, "car_view", {
      car_id: car.id,
      car_name: `${car.brand} ${car.model} ${car.year}`,
      dealer_id: car.dealer_id,
      salesman_slug: getSlugFromURL() || car.salesman_slug || salesmanProfile?.slug || null,
      page_path: window.location.pathname,
      metadata: { price: car.selling_price, colour: car.colour },
    });
  }, [car?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!car?.id) return;
    supabase
      .from("analytics_events")
      .select("id", { count: "exact", head: true })
      .eq("car_id", car.id)
      .eq("event_type", "car_view")
      .then(({ count }) => {
        if (count != null) setViewCount(count);
      });
  }, [car?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Preload the neighbouring slides. This MUST warm the same URL the <img>
  // actually requests — it used to preload the raw storage original (2-5 MB),
  // which warmed nothing the gallery uses and stole bandwidth from the hero
  // photo still being fetched.
  const preloadedSet = useRef(new Set());
  useEffect(() => {
    const imgs = car?.images;
    if (!imgs?.length) return;
    [(activeIdx + 1) % imgs.length, (activeIdx + 2) % imgs.length].forEach((i) => {
      if (preloadedSet.current.has(i)) return;
      preloadedSet.current.add(i);
      const img = new Image();
      // cdnImg/cdnSrcSet are module imports; `disp` only exists on the loaded
      // render path, so it must not be reached from here.
      // PHOTO-MARK: the branded copy when the car gets one, same URLs as the <img>.
      const ss = markedSrcSet(car, imgs[i], HERO_WIDTHS, { base: '' }) || cdnSrcSet(imgs[i], HERO_WIDTHS, 72);
      if (ss) { img.sizes = HERO_SIZES; img.srcset = ss; }
      img.src = markedPhotoUrl(car, imgs[i], 1280, { base: '' }) || cdnImg(imgs[i], 1280, 72);
    });
  }, [activeIdx, car]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Whichever hero is actually laid out (mobile M1 vs. the desktop mosaic)
    // drives the fade — the other sits at 0 height, hidden by the ≤900px /
    // 901px+ CSS toggle. Watching the wrong one (the old bug here) meant the
    // observer tracked a hidden, offscreen desktop element on mobile, so the
    // header read "scrolled" from the very first paint.
    const HEADER_H = 60;
    let raf = null;
    const compute = () => {
      const mobileH = heroMobileRef.current?.offsetHeight || 0;
      const el = mobileH > 0 ? heroMobileRef.current : heroRef.current;
      if (!el) return 0;
      const fadeDistance = Math.max((el.offsetHeight || 1) - HEADER_H, 1);
      return Math.min(Math.max(window.scrollY / fadeDistance, 0), 1);
    };
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = null; setHeaderProgress(compute()); });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [car]);

  /* ── Reading progress (REVISIT-1): how far down this car the buyer got, for
     the red line on its card and the marketplace's i18n.t('cdp.continueLooking') row.
     The end of the car is the top of i18n.t('cdp.mightAlsoLike') (whichever copy
     the layout shows). Device only, see src/utils/viewProgress.js. ── */
  useEffect(() => {
    if (!car?.id) return;
    const id = car.id;
    recordCarProgress(id);
    let best = 0;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const end = [simRefMobile.current, simRefDesktop.current].find((el) => el && el.offsetParent !== null);
      const endTop = end
        ? end.getBoundingClientRect().top + window.scrollY
        : document.documentElement.scrollHeight;
      const p = scrollProgress(window.scrollY, window.innerHeight, endTop);
      // Write only on real gains: a scroll event fires many times a second.
      if (p >= best + 0.02 || (p === 1 && best < 1)) {
        best = p;
        recordCarProgress(id, p);
      }
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    window.addEventListener("scroll", onScroll, { passive: true });
    // A car short enough to read without scrolling counts once it has settled.
    const settle = setTimeout(onScroll, 1500);
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(settle);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [car?.id]);

  /* ── "You might also like" buckets — fetched only once the section nears the
     viewport (same lazy pattern as the marketplace body-type carousels). Four
     small parallel queries fill every tab in one go, so switching tabs costs
     nothing, and none of it competes with the hero photo at page load. ── */
  useEffect(() => {
    const els = [simRefMobile.current, simRefDesktop.current].filter(Boolean);
    if (!els.length || !car?.id || simFetched.current) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || simFetched.current) return;
      simFetched.current = true;

      // On a dealer's own site these rails may only show THAT dealer's cars (a
      // foreign car bounces the buyer off the storefront). The page already
      // redirects any car that is not the tenant's, so car.dealer_id is the tenant.
      const base = () => {
        let q = supabase
          .from("public_car_listings")
          .select(SIM_FIELDS)
          .in("status", ["available", "reserved"])
          .eq("is_model_card", false)
          .neq("id", car.id)
          .order("created_at", { ascending: false })
          .limit(12);
        if (!isMarket && car.dealer_id) q = q.eq("dealer_id", car.dealer_id);
        return q;
      };

      const price = Number(car.selling_price) || 0;
      const queries = {
        model: car.brand && car.model ? base().eq("brand", car.brand).eq("model", car.model) : null,
        brand: car.brand ? base().eq("brand", car.brand) : null,
        // Any brand — this is what lets other makes into the list.
        body:  car.body_type ? base().eq("body_type", car.body_type) : null,
        price: price > 0 ? base().gte("selling_price", Math.round(price * 0.85)).lte("selling_price", Math.round(price * 1.15)) : null,
      };

      const keys = Object.keys(queries).filter((k) => queries[k]);
      Promise.all(keys.map((k) => queries[k].then(({ data }) => data || []).catch(() => [])))
        .then((results) => {
          const out = {};
          keys.forEach((k, i) => { out[k] = results[i]; });
          setSimBuckets(out);
        });
    }, { rootMargin: "400px" });
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [car?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function go(idx, dir) {
    setSlideDir(dir);
    setSlideKey((k) => k + 1);
    setActiveIdx(idx);
    setLbZoom(1);
    setLbPan({ x: 0, y: 0 });
  }

  function galleryTouchStart(e) {
    galleryTouch.current = {
      startX: e.touches[0].clientX,
      startY: e.touches[0].clientY,
    };
  }
  function galleryTouchEnd(e) {
    const dx = e.changedTouches[0].clientX - galleryTouch.current.startX;
    const dy = Math.abs(
      e.changedTouches[0].clientY - galleryTouch.current.startY,
    );
    if (Math.abs(dx) < 40 || dy > Math.abs(dx)) return;
    gallerySwiped.current = true;
    const dir = dx < 0 ? "next" : "prev";
    const len = car?.images?.length || 1;
    go(
      dir === "next" ? (activeIdx + 1) % len : (activeIdx - 1 + len) % len,
      dir,
    );
  }

  function handleWhatsApp(target) {
    handleEnquirySubmit(target && typeof target === "object" && target.slug ? target : null);
  }

  function handleBookingClick() {
    if (car?.status === 'reserved') {
      setShowReservedPopup(true);
      return;
    }
    trackEvent(supabase, 'booking_click', { car_id: car.id, car_name: `${car.brand} ${car.model} ${car.year}`, dealer_id: car.dealer_id, metadata: { source: 'car_detail' } });
    // Pre-fill name/phone from device-remembered details, then the signed-in
    // buyer's saved account details — same promise as the enquiry form. Fills
    // only empty gaps ("+60" counts as empty phone); never clobbers typed input.
    const saved = loadBuyerDetails() || {};
    setForm((f) => ({
      ...f,
      name: f.name || saved.name || buyerProfile?.full_name || "",
      phone: (f.phone && f.phone !== "+60" ? f.phone : (saved.phone || buyerProfile?.phone || "+60")),
    }));
    setBooked(false);
    setBookingConsent({ appear: false, whatsapp: false });
    setBookErrors({});
    setShowBookingModal(true);
  }

  // The call number is deliberately NOT part of the page payload — it is fetched
  // on tap from /api/call-number, which resolves the seller responsible for THIS
  // listing (the assigned rep, else the dealer) and prefers profiles.phone over
  // the WhatsApp number. Keeping it off the page means there is nothing for a
  // scraper to lift out of the HTML, and the endpoint is rate-limited per IP.
  async function handleCall() {
    if (callLoading) return;
    setCallLoading(true);
    trackEvent(supabase, "call_click", {
      car_id: car.id,
      car_name: `${car.brand} ${car.model} ${car.year}`,
      dealer_id: car.dealer_id,
      salesman_slug: getSlugFromURL() || car.salesman_slug || salesmanProfile?.slug || null,
      metadata: { source: "car_detail" },
    });
    try {
      const res = await fetch(apiUrl("/api/call-number"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ carId: car.id }),
      });
      const data = await res.json().catch(() => ({}));
      const phone = String(data.phone || "").replace(/\D/g, "");
      if (!res.ok || !phone) {
        toast.error(
          res.status === 429
            ? i18n.t('cdp.tooManyAttempts')
            : i18n.t('cdp.noPhoneYet'),
        );
        return;
      }
      window.location.href = `tel:+${phone}`;
    } catch (err) {
      console.error("[handleCall]", err);
      toast.error(t('cdp.couldnTReachTheSeller'));
    } finally {
      setCallLoading(false);
    }
  }

  function handleEnquirySubmit(picked) {
    // The page paints before the seller lookup lands, so an early tap on an
    // agent's car has no target; route it to the agent now.
    const target = picked || repTargetFor(salesmanProfile);
    // What this device already knows (saved by an earlier booking, with consent). Never asked here.
    const saved = loadBuyerDetails() || {};
    const enqName = (saved.name || buyerProfile?.full_name || "").trim();
    const enqPhone = isValidMyPhone(saved.phone || buyerProfile?.phone || "") ? (saved.phone || buyerProfile?.phone) : "";
    // Open WhatsApp immediately — must happen synchronously in the click handler
    // before any await, otherwise popup blockers will intercept window.open.
    // WA-LINK-1: the message ends with "Found on Drevo: <car link>?e=<ref>", so the seller sees
    // where the buyer came from, and tapping it (signed in) opens this lead and marks it contacted.
    const waRef = newWaRef();
    const message = waEnquiryMessage({
      to: target?.name,
      name: enqName,
      car,
      variant: newCarVariant?.variant || car.variant,
      price: shownPrice,
      hidePrice: priceHidden,
      link: enquiryCarLink(car, waRef),
      lang: i18n.language,
    });
    // A targeted enquiry ("Chat with <agent>") must reach THAT agent, not the
    // dealer's main line that buildWaUrl would otherwise prefer. Neither number
    // is in the page (CDP-3): /api/wa resolves it for this car on tap, the
    // same way the lead is attributed.
    const ctxUrl = buildWaUrl(ctaCtx, null, message);
    // A ?ref= link (a broker's page, an agent's share) with no agent profile loaded: the slug still
    // goes to /api/wa, which sends the buyer to that seller's number (a broker on the dealer's car
    // via _page_broker) and falls back to the dealer's when the slug is not a seller for this car.
    // Before, only the car went, so a broker's link opened the dealer's WhatsApp.
    const refForWa = getRef();
    const waUrl = target?.slug
      ? sellerWaUrl({ car: car.id, slug: target.slug, text: message })
      : refForWa && hasContact ? sellerWaUrl({ car: car.id, slug: refForWa, text: message })
      : ctxUrl !== "#" ? ctxUrl
      : hasContact ? sellerWaUrl({ car: car.id, text: message })
      : "#";
    // buildWaUrl returns '#' when no phone is resolvable — opening that just
    // reloads the current page in a new tab, so guard against it.
    if (waUrl && waUrl !== "#") {
      window.open(waUrl, "_blank", "noopener,noreferrer");
    } else {
      toast.error(t('cdp.thisDealerHasnTAdded'));
    }

    // Fire analytics + backend record non-blocking after WhatsApp is already open
    trackEvent(supabase, "whatsapp_click", {
      car_id: car.id,
      car_name: `${car.brand} ${car.model} ${car.year}`,
      dealer_id: car.dealer_id,
      salesman_slug: target?.slug || getSlugFromURL() || car.salesman_slug || salesmanProfile?.slug || null,
      metadata: { source: "storefront", price: car.selling_price },
    });
    // /api/enquiry records the enquiry + creates the pipeline lead DB-side (via
    // the enquiry_to_lead trigger on whatsapp_enquiries) behind the Turnstile
    // gate. Do NOT also call create_lead_from_whatsapp directly here — that
    // produced a duplicate lead per enquiry.
    fetch(apiUrl("/api/enquiry"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        carId: car.id,
        name: enqName,
        phone: enqPhone,
        state: saved.state || null,
        // The targeted agent wins over the ?ref= that brought the buyer here —
        // they tapped that rep's own button. The slug is stored on the enquiry
        // row and resolved DB-side by enquiry_to_lead -> resolve_lead_salesman.
        refSlug: target?.slug || getRef() || car.salesman_slug || null,
        token: enquiryToken,
        waRef,
      }),
    }).catch((err) => console.error("[handleEnquirySubmit] fetch error:", err));
    setEnquiryToken(null);
  }

  async function handleBook(e) {
    e.preventDefault();
    if (submitting) return;

    // Say what is missing instead of letting the request go and reporting a
    // flat failure. The submit button stays enabled precisely so this runs —
    // a greyed-out button that never explains itself is the same dead end.
    const errors = validateBooking(form, bookingConsent);
    if (Object.keys(errors).length) {
      setBookErrors(errors);
      const first = BOOK_ERROR_ANCHORS.find(([key]) => errors[key]);
      if (first) {
        const el = document.getElementById(first[1]);
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
        if (typeof el?.focus === "function") el.focus({ preventScroll: true });
      }
      return;
    }
    setBookErrors({});
    setSubmitting(true);
    setSendSlow(false);
    // Before the timers: normally ready at once, solved when the page loaded.
    const humanToken = await getHumanToken();
    const [h, m] = form.time.split(":");
    const dt = new Date(`${form.date}T${h.padStart(2, "0")}:${m}:00`);
    // Never a fake "booked" before the server says so: a buyer told they are
    // booked when the request failed waits for a seller who never heard of
    // them. Instead: say it is slow, and give up honestly after a limit.
    const ctrl = new AbortController();
    const slowTimer = setTimeout(() => setSendSlow(true), SLOW_SEND_MS);
    const abortTimer = setTimeout(() => ctrl.abort(), SEND_TIMEOUT_MS);
    try {
      const res = await fetch(apiUrl("/api/booking"), {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          carId: car.id,
          dealerId: car.dealer_id,
          name: form.name,
          phone: form.phone,
          state: form.state || null,
          appointmentDate: dt.toISOString(),
          bookingType: form.timeline || null,
          notes: form.notes || null,
          // Same fallback chain the enquiry path uses. Without car.salesman_slug
          // a booking on an agent's listing with no ?ref= lost that attribution
          // hop and leaned on assigned_to alone.
          refSlug: getRef() || car.salesman_slug || null,
          token: humanToken,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setSubmitting(false);
        if (res.status === 429) {
          toast.error(t('cdp.tooManyBookingsPleaseWait'));
          return;
        }
        // A 400 always names the field it rejected — show it ON that field
        // rather than collapsing every reason into "Booking failed".
        const reason = String(data.error || "");
        if (res.status === 400 && reason === "Invalid phone number") {
          setBookErrors({ phone: MY_PHONE_ERROR });
          document.getElementById("cdp-bk-phone")?.focus();
          return;
        }
        if (res.status === 400 && reason === "Invalid appointment date") {
          setBookErrors({ slot: i18n.t('cdp.slotPassed') });
          document.getElementById("cdp-bk-slot")?.scrollIntoView({ block: "center", behavior: "smooth" });
          return;
        }
        if (res.status === 400 && reason === "Missing required fields") {
          setBookErrors(validateBooking(form, bookingConsent));
          toast.error(t('cdp.someDetailsAreMissingCheck'));
          return;
        }
        if (res.status === 403) {
          toast.error(t('cdp.bookingCheckFailed'), { duration: 9000 });
          return;
        }
        if (res.status === 404) {
          toast.error(t('cdp.thisListingIsNoLonger'));
          return;
        }
        console.error("[handleBook]", reason);
        toast.error(t('cdp.couldnTSendYourBooking'));
        return;
      }
    } catch (err) {
      setSubmitting(false);
      if (err?.name === "AbortError") {
        // It may still have arrived: a retry could book twice.
        toast.error(t('cdp.thisIsTakingTooLong'), { duration: 9000 });
        return;
      }
      console.error("[handleBook] fetch error:", err);
      toast.error(t('cdp.couldnTReachTheSeller2'));
      return;
    } finally {
      clearTimeout(slowTimer);
      clearTimeout(abortTimer);
      setSendSlow(false);
    }
    setSubmitting(false);
    setBooked(true);
    setBookingConsent({ appear: false, whatsapp: false });
  }

  /* ── early returns ── */
  const foreignCar = !isMarket && !!car && !!pageTenant?.id && car.dealer_id !== pageTenant.id;
  useEffect(() => {
    // The car belongs to someone else: send the buyer to the main marketplace page for it.
    if (foreignCar) window.location.replace(`${SITE_URL}/showroom/${car.slug || car.id}`);
  }, [foreignCar]); // eslint-disable-line react-hooks/exhaustive-deps
  if (loading || foreignCar || (!isMarket && pageTenantLoading)) return <Skeleton preview={foreignCar ? null : getCarPreview(slug)} />;
  if (loadError || notFound) {
    const browseTo = isSubdomain() ? "/cars" : "/showroom";
    if (loadError)
      return (
        <ErrorScreen
          variant="load"
          eyebrow={i18n.t('cdp.slowConn')}
          title={t('cdp.holdUpWeReStuck')}
          body={i18n.t('cdp.slowBody')}
          actions={[
            { label: i18n.t('cdp.tryAgain'), onClick: () => setRetryKey((k) => k + 1) },
            { label: i18n.t('cdp.browseAll'), to: browseTo },
          ]}
        />
      );
    // The view no longer returns the car, so its name comes from the card the
    // buyer tapped (carPrefetch preview), when there was one.
    const gone = getCarPreview(slug);
    const like = gone?.brand && gone?.model
      ? { label: `See other ${gone.brand} ${gone.model}`, to: `${browseTo}?${new URLSearchParams({ brand: gone.brand, model: gone.model })}` }
      : null;
    return (
      <ErrorScreen
        variant="gone"
        eyebrow={i18n.t('cdp.listingEnded')}
        title={t('cdp.someoneBeatYouToIt')}
        body={i18n.t('cdp.endedBody')}
        actions={[like, { label: i18n.t('cdp.browseAll'), to: browseTo }].filter(Boolean)}
      />
    );
  }

  const ownImages = withColourPhoto(car.images, colourImg);
  const images = ownImages.length ? ownImages : ["/placeholder-car.jpg"];
  // Resized WebP for the on-page gallery (full-res is kept for the lightbox zoom).
  // PHOTO-MARK (owner, 2026-12-09): buyers see the dealer's logo top left + a
  // faint Drevo mark (src/utils/photoMark.js). Same origin, so staging and dealer
  // sites draw their own. A photo that cannot be branded falls back to the resizer.
  const disp = (u, w = 1280) => markedPhotoUrl(car, u, w, { base: '' }) || cdnImg(u, w, 72);
  const heroSet = (u) => markedSrcSet(car, u, HERO_WIDTHS, { base: '' }) || cdnSrcSet(u, HERO_WIDTHS, 72);
  const heroPreload = images[0] && images[0] !== "/placeholder-car.jpg"
    ? { href: disp(images[0], 1280), srcSet: heroSet(images[0]) }
    : null;
  const onImgErr = (orig) => (e) => {
    if (orig && !e.currentTarget.dataset.fb && e.currentTarget.src !== orig) {
      e.currentTarget.dataset.fb = '1';
      e.currentTarget.src = orig;
    } else {
      e.currentTarget.src = '/placeholder-car.jpg';
    }
  };
  // Whether the seller has ANY number. The number itself never reaches the
  // page (CDP-3); Call and WhatsApp fetch it on tap.
  const hasContact = hasWhatsApp(dealer) || hasPhone(dealer) ||
    hasWhatsApp(salesmanProfile) || hasPhone(salesmanProfile);
  const isOwnListing = !!currentUserId && (
    currentUserId === car.dealer_id || currentUserId === car.assigned_to
  );
  const isRecon = car.is_recon;
  // Condition report. An empty damage map on its own means nothing — it is only
  // "no visible damage" once the dealer has declared the walkaround
  // (car_listings.condition_declared_at), otherwise it is "never inspected" and
  // we show nothing rather than imply a clean car.
  const damageMarks = Array.isArray(car.damage_map) ? car.damage_map : [];
  const conditionDeclaredAt = car.condition_declared_at || null;
  const showConditionMap = damageMarks.length > 0 || !!conditionDeclaredAt;
  const conditionSummary = damageMarks.length > 0
    ? i18n.t('cdp.damageMarked', { count: damageMarks.length })
    : i18n.t('cdp.noDamage');
  const conditionDeclaredOn = conditionDeclaredAt
    ? new Date(conditionDeclaredAt).toLocaleDateString('en-MY', { day:'numeric', month:'short', year:'numeric' })
    : null;
  const isReserved = car.status === 'reserved';
  const isHot =
    car.original_price &&
    car.original_price > 0 &&
    car.selling_price > 0 &&
    car.selling_price <= car.original_price * 0.97;
  const saving = isHot ? car.original_price - car.selling_price : 0;
  const hasDocuments =
    (Array.isArray(car.car_documents) && car.car_documents.length > 0) ||
    !!(car.puspakom_b5_date || car.puspakom_b7_date);
  // Only claim "Verified" when a superadmin actually reviewed the paperwork;
  // otherwise the badge honestly reads "Docs on File" (a file merely exists).
  const docsVerified = !!car.docs_verified;
  const carTitle = `${car.year} ${car.brand} ${car.model}${car.variant ? " " + car.variant : ""}`;
  // The seller's headline renders UNDER the masthead, never as it. A 120-char
  // string in 4.4rem Bebas breaks the page, and every SEO surface (title tag,
  // og:title, JSON-LD, breadcrumb, alt text) has to stay the structured name so
  // Google keeps matching "<model> <chassis code>" queries to this listing.
  const sellerHeadline = isTitleRepeat(car.listing_title, car) ? '' : (car.listing_title || '').trim();
  // Display nameplate: model, then trim, then engine size (derived from cc so it
  // reads "6.5L" not the raw "6.5" baked into the variant), then year — e.g.
  // "812 Superfast 6.5L 2021". The variant often carries a leading displacement
  // ("6.5 Superfast"); strip it when we already show the litre token to avoid
  // "6.5 Superfast 6.5L".
  const engineL = car.engine_cc ? (car.engine_cc / 1000).toFixed(1) : null;
  // Uploaded model/variant strings very often already bake in the displacement
  // ("HARRIER 2.0L", "2.5L Z", "300 2.0L(T)", "6.5 Superfast"), so appending the
  // derived litre rendered the engine size twice. Only append it when neither the
  // model nor the variant already states a displacement (any "d.d" token).
  const mentionsDisplacement = /\d\.\d/.test(`${car.model || ""} ${car.variant || ""}`);
  const showEngineL = engineL && !mentionsDisplacement;
  const nameplate = [car.model, car.variant, showEngineL ? `${engineL}L` : "", car.year]
    .filter(Boolean).join(" ")
    // Non-breaking hyphen so multi-part trims ("TYPE-R", "CX-5") don't split
    // across lines mid-word in the big display nameplate.
    .replace(/-/g, "‑");
  // Logged-out buyers cannot read `profiles`, so `dealer` is null for them and an
  // agent's car said "Be the first to review Dealer". Fall back to the agent's
  // public profile (get_salesman_by_id), then to a neutral word, never "Dealer".
  const dealerName =
    dealer?.site_name || dealer?.dealership || dealer?.full_name
    || salesmanProfile?.full_name || "this seller";
  // Seller mini-page link: dealer subdomain/slug, or the standalone agent's /s/slug.
  // Standalone agents (Salesman Lite) have no dealer profile, so without this their
  // listing showed no "Visit page" link at all.
  const sellerPageUrl = dealer?.subdomain
    ? getStorefrontUrl(dealer.subdomain)
    : dealer?.slug
      ? `https://drevo.my/s/${dealer.slug}`
      : salesmanProfile?.slug
        ? `https://drevo.my/s/${salesmanProfile.slug}`
        : null;
  const sellerPageLabel = salesmanProfile && !dealer ? i18n.t('cdp.visitAgent') : i18n.t('cdp.visitDealer');
  // The sidebar had two green buttons opening the SAME enquiry modal — a generic
  // "WhatsApp" and a "Chat with <rep>" — differing only in which rep the resulting
  // lead was attributed to. One button now does both jobs: it carries the rep's
  // routing target and is named after them, so the buyer knows who answers.
  // Whoever is actually selling this car. A standalone agent (Salesman Lite /
  // Premium, dealer_id NULL) owns their listings outright, but
  // get_dealer_profile_by_id is restricted to dealer/owner/superadmin roles, so
  // `dealer` is null on 9 of the live listings. Anything reading seller terms off
  // `dealer` alone was reading nothing and falling back to defaults.
  const seller = dealer || salesmanProfile || null;
  const sellerTown = [seller?.city, seller?.state].filter(Boolean).join(', ') || [car?.city, car?.state].filter(Boolean).join(', ');
  const sellerFactRows = [
    { key: 'loc', label: 'Location', value: sellerTown },
    { key: 'hrs', label: 'Hours', value: seller?.business_hours },
    { key: 'for', label: 'Cars for sale', value: sellerCars.length > 0 && sellerCars.length < 40 ? sellerCars.length + 1 : null },
    { key: 'sold', label: 'Cars sold', value: sellerStats.sold },
    { key: 'rep', label: 'Replies', value: replyTimeLabel(sellerStats.reply)?.replace('Usually replies ', '') || null },
  ];

  // Review tally, lifted out of SellerFeedback so it can sit beside the seller's
  // name. Below REVIEW_FLOOR the average is withheld: an average of one review is
  // a single stranger's opinion wearing the clothes of a statistic.
  const REVIEW_FLOOR = 3;
  const repFirstName = (salesmanProfile?.full_name || '').trim().split(' ')[0] || null;
  const repEnquiryTarget = repTargetFor(salesmanProfile);
  const enquiryClick = repEnquiryTarget ? () => handleWhatsApp(repEnquiryTarget) : handleWhatsApp;
  const enquiryLabel = repFirstName ? `WhatsApp ${repFirstName}` : 'WhatsApp';
  const listedDays = daysAgo(car.created_at);
  const CONDITION_LABEL = { recon: i18n.t('cdp.condRecon'), used: i18n.t('cdp.condUsed'), new: i18n.t('cdp.condNew') };
  // CAR DETAILS — every fact the seller filled in CarForm, in ONE list that
  // the desktop AND mobile layouts both render (owner, 2026-11-03: body type
  // and others were spread over a tile grid, a "Specs" tab and a "Performance"
  // box, or not shown at all). A row only shows when it has a value; a new
  // car adds the brand's per-variant spec sheet.
  const nc = car.condition === "new" ? newCarShown?.specs : null;
  const dateMY = (d) => (d ? new Date(d).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" }) : null);
  const chassisLabel = { clean: i18n.t('cdp.chassisClean'), repaired: i18n.t('cdp.chassisRepaired'), written_off: i18n.t('cdp.chassisWrittenOff') };
  const detailRows = [
    [i18n.t('cdp.rowBrand'), car.brand],
    [i18n.t('cdp.rowModel'), car.model],
    [i18n.t('cdp.rowVariant'), car.variant],
    [i18n.t('cdp.rowYear'), car.year],
    [i18n.t('cdp.rowCondition'), CONDITION_LABEL[car.condition] || (car.is_recon ? "Recon" : null)],
    [i18n.t('cdp.rowBodyType'), valLabel('body', car.body_type)],
    [i18n.t('cdp.rowMileage'), car.mileage ? `${fmt(car.mileage)} km` : null],
    [i18n.t('cdp.rowEngine'), engineTile(car, newCarShown) !== "—" ? engineTile(car, newCarShown) : null],
    [i18n.t('cdp.rowCylinders'), car.cylinders ? `${car.cylinders}-cyl` : null],
    [i18n.t('cdp.rowPower'), car.horsepower ? `${Number(car.horsepower).toLocaleString()} hp` : null],
    [i18n.t('cdp.rowGearbox'), valLabel('trans', car.transmission)],
    [i18n.t('cdp.rowFuel'), valLabel('fuel', car.fuel_type)],
    [i18n.t('cdp.rowFuelEconomy'), car.fuel_consumption ? `${car.fuel_consumption} km/L` : nc?.fuel_kml ? `${nc.fuel_kml} km/L` : null],
    [i18n.t('cdp.rowRange'), nc?.range_km ? `${nc.range_km} km` : nc?.ev_range_km ? `${nc.ev_range_km} km (EV)` : null],
    [i18n.t('cdp.rowColour'), valLabel('colour', car.colour)],
    [i18n.t('cdp.rowDoors'), car.doors],
    [i18n.t('cdp.rowSeats'), car.seats || nc?.seats],
    [i18n.t('cdp.rowAirbags'), nc?.airbags],
    ["0-100 km/h", car.acceleration ? `${car.acceleration}s` : null],
    [i18n.t('cdp.rowTopSpeed'), car.top_speed ? `${car.top_speed} km/h` : null],
    [i18n.t('cdp.rowBootSpace'), car.boot_size ? `${car.boot_size} L` : null],
    ["CO2", car.co2_emissions ? `${car.co2_emissions} g/km` : null],
    [i18n.t('cdp.rowSafetyRating'), car.safety_rating ? `${car.safety_rating} stars` : null],
    [i18n.t('cdp.rowInsuranceGroup'), car.insurance_group ? String(car.insurance_group) : null],
    [i18n.t('cdp.rowRegistered'), dateMY(car.registration_date)],
    [i18n.t('cdp.rowLocalRegistration'), isRecon ? dateMY(car.local_reg_date) : null],
    [i18n.t('cdp.rowPreviousOwners'), car.previous_owners != null && car.previous_owners !== "" ? String(car.previous_owners) : null],
    [i18n.t('cdp.rowChassisNo'), maskVin(car.vin_number)],
    [i18n.t('cdp.rowChassisStatus'), car.condition !== "new" ? chassisLabel[car.chassis_status] : null],
    [i18n.t('cdp.rowImportedFrom'), isRecon ? car.import_country : null],
    [i18n.t('cdp.rowAuctionHouse'), isRecon ? car.auction_house : null],
    [i18n.t('cdp.rowAuctionGrade'), isRecon ? car.auction_grade : null],
    [i18n.t('cdp.rowInteriorGrade'), isRecon ? car.interior_grade : null],
    [i18n.t('cdp.rowRoadTaxUntil'), dateMY(car.road_tax_expiry)],
    [i18n.t('cdp.rowWarranty'), car.warranty_months > 0 ? `${car.warranty_months} months` : null],
    [i18n.t('cdp.rowFinancing'), fmtFinancing(car)],
    [i18n.t('cdp.rowDepositToReserve'), car.deposit_amount > 0 ? `RM ${fmt(car.deposit_amount)}` : null],
    [i18n.t('cdp.rowLocation'), [car.city, car.state].filter(Boolean).join(", ") || null],
  ].filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== "—");
  // The six facts a buyer checks first, big, on one strip (both layouts).
  const factStrip = [
    { label: i18n.t('cdp.rowYear'), value: car.year ? String(car.year) : null },
    { label: i18n.t('cdp.rowMileage'), value: car.mileage ? `${fmt(car.mileage)} km` : car.condition === "new" ? i18n.t('cdp.condNew') : null },
    { label: i18n.t('cdp.rowEngine'), value: engineTile(car, newCarShown) !== "—" ? engineTile(car, newCarShown) : null },
    { label: i18n.t('cdp.rowGearbox'), value: valLabel('trans', car.transmission) || null },
    { label: i18n.t('cdp.rowBodyType'), value: valLabel('body', car.body_type) || null },
    { label: i18n.t('cdp.rowFuel'), value: valLabel('fuel', car.fuel_type) || null },
  ].filter((s) => s.value);
  // The commitment gate (real slot + both consent boxes) is enforced by
  // validateBooking on submit, NOT by disabling the button — a disabled button
  // cannot tell the buyer which box it is waiting on.
  const bkStyle = (key, focusKey, extra) => ({
    ...inputStyle(focusedField === focusKey, th),
    ...(extra || {}),
    ...(bookErrors[key] ? { borderColor: th.errText } : {}),
  });
  const imgCount = images.length;
  const prevIdx = (activeIdx - 1 + imgCount) % imgCount;
  const nextIdx = (activeIdx + 1) % imgCount;
  const siteName = dealer?.site_name || dealer?.dealership || "Drevo";
  // Head tags follow the language the buyer picked (shared with the crawler render, src/config/carSeoCopy.js).
  const seo = carSeoCopy(i18n.resolvedLanguage || i18n.language);
  // Chassis/generation code (e.g. "G82") so buyers searching "m4 g82" match us.
  const chassis = car ? getChassisCode(car.brand, car.model, car.year, car.variant) : null;
  const chassisSuffix = chassis ? ` (${chassis})` : "";
  // Header solidifies gradually with headerProgress (0 = top of page, 1 = hero
  // fully scrolled behind the fixed header) — see the scroll effect above.
  // Icon colour / title text still snap at a threshold rather than crossfade
  // (a half-white half-grey icon reads as broken, not gradual).
  const showTitle = headerProgress > 0.55;

  return (
    <>
      <Helmet>
        {/* Browser auto-translate rewrites the page text behind React's back; the next update then
            throws "insertBefore ... not a child of this node" and the error screen shows (2026-12-14,
            seller 4swad on this page). Opted out here only; other pages keep one-tap translate. */}
        <html translate="no" />
        <meta name="google" content="notranslate" />
        <title>
          {car
            ? seo.spaTitle({ name: `${car.year} ${car.brand} ${car.model}${chassisSuffix}`, site: siteName })
            : seo.listingTitle(siteName)}
        </title>
        <meta
          name="robots"
          content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
        />
        {(() => {
          const desc = car
            ? seo.spaDescription({
                name: `${car.year} ${car.brand} ${car.model}${car.variant ? ` ${car.variant}` : ""}${chassisSuffix}`,
                state: car.state,
                price: priceHidden ? seo.enquireText : `RM ${Number(car.selling_price).toLocaleString("en-MY")}`,
                mileage: car.mileage ? Number(car.mileage).toLocaleString("en-MY") : "",
                transmission: car.transmission,
                fuel: car.fuel_type,
              })
            : "";
          const origin = typeof window !== 'undefined' ? window.location.origin : 'https://drevo.my';
          const img = markedPhotoUrl(car, car?.images?.[0], 1200, { jpg: true }) || car?.images?.[0] || `${origin}/og-marketplace.jpg`;
          // SEO-1 (owner, 2026-12-09): every car's real address is the marketplace,
          // storefront dealers included; must match carCanonical in api/og.js.
          const url = car ? `${SITE_URL}/showroom/${car.slug}` : origin;
          // react-helmet can't traverse a Fragment child (dev invariant crash,
          // tags dropped) — return a flat keyed array instead.
          return [
            <meta key="d" name="description" content={desc} />,
            <meta key="ot" property="og:type" content="website" />,
            <meta key="ol" property="og:locale" content={seo.ogLocale} />,
            <meta key="ola" property="og:locale:alternate" content={carSeoCopy(seo.htmlLang === "ms" ? "en" : "ms").ogLocale} />,
            <meta key="os" property="og:site_name" content="Drevo" />,
            <meta key="oti" property="og:title" content={car ? `${car.year} ${car.brand} ${car.model} | ${siteName}` : siteName} />,
            <meta key="od" property="og:description" content={desc} />,
            <meta key="oi" property="og:image" content={img} />,
            <meta key="ou" property="og:url" content={url} />,
            <meta key="tc" name="twitter:card" content="summary_large_image" />,
            <meta key="tt" name="twitter:title" content={car ? `${car.year} ${car.brand} ${car.model} | ${siteName}` : siteName} />,
            <meta key="td" name="twitter:description" content={desc} />,
            <meta key="ti" name="twitter:image" content={img} />,
            // A new-car model card is one of many near-identical cards for the
            // model (one per advisor): its canonical is the model page, which
            // lists them all, so that page ranks and the cards don't compete.
            car ? <link key="c" rel="canonical" href={car.is_model_card ? `${SITE_URL}${newModelPath(car.brand, car.model)}` : url} /> : null,
            // Start the hero photo fetch from the document head instead of
            // waiting for React to mount and render the <img>.
            heroPreload
              ? <link key="pl" rel="preload" as="image" href={heroPreload.href} imageSrcSet={heroPreload.srcSet} imageSizes={HERO_SIZES} fetchPriority="high" />
              : null,
          ].filter(Boolean);
        })()}
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": seo.home, "item": typeof window !== 'undefined' ? window.location.origin : 'https://drevo.my' },
            { "@type": "ListItem", "position": 2, "name": seo.showroom, "item": `${typeof window !== 'undefined' ? window.location.origin : 'https://drevo.my'}/showroom` },
            { "@type": "ListItem", "position": 3, "name": carTitle, "item": `${typeof window !== 'undefined' ? window.location.origin : 'https://drevo.my'}/showroom/${car.slug}` }
          ]
        })}</script>
      </Helmet>

      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #060c14; overflow-x: hidden; }

        @keyframes cdp-from-right { from { transform: translateX(48px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        @keyframes cdp-from-left  { from { transform: translateX(-48px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        .cdp-slide-next { animation: cdp-from-right 0.42s cubic-bezier(0.25,0.46,0.45,0.94) forwards; }
        .cdp-slide-prev { animation: cdp-from-left  0.42s cubic-bezier(0.25,0.46,0.45,0.94) forwards; }

        @keyframes cdp-shimmer-sweep { 0% { background-position: -400px 0; } 100% { background-position: 400px 0; } }
        .cdp-img-shimmer {
          position: absolute; inset: 0;
          background: linear-gradient(90deg, #0a1220 25%, #111e30 50%, #0a1220 75%);
          background-size: 400px 100%;
          animation: cdp-shimmer-sweep 1.4s ease-in-out infinite;
          pointer-events: none;
        }

        @keyframes shimmer { 0% { background-position: -600px 0; } 100% { background-position: 600px 0; } }
        .sk { background: linear-gradient(90deg, #111111 25%, #1a1a1a 50%, #111111 75%); background-size: 600px 100%; animation: shimmer 1.5s infinite; border-radius: 4px; }

        @keyframes cdp-fadeUp    { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes cdp-fadeIn    { from { opacity: 0; } to { opacity: 1; } }
        @keyframes cdp-slideRight { from { width: 0; } to { width: var(--w); } }
        @keyframes cdp-scanLine  { 0% { top: 0; opacity: .6; } 100% { top: 100%; opacity: 0; } }
        @keyframes cdp-pulse     { 0%,100% { opacity: 1; } 50% { opacity: .5; } }
        @keyframes cdp-shimmerIn { from { opacity: 0; transform: scaleX(0); } to { opacity: 1; transform: scaleX(1); } }

        .cdp-root { background: #060c14; min-height: 100vh; font-family: var(--xd-font-body); color: #e2e8f0; }

        /* ── header ── */
        /* Transparent over the hero at the top of the page, solidifying
           gradually as the user scrolls the hero behind it — driven by the
           --cdp-progress custom property set inline on <header> each frame
           (see the scroll effect above). position: fixed (not sticky) so it
           floats over the hero instead of pushing it down. */
        .cdp-header {
          position: fixed; top: 0; left: 0; right: 0; z-index: 100;
          display: flex; align-items: center; justify-content: space-between;
          padding: 0 28px; height: 60px;
          /* --cdp-progress (0-1) is set inline per-frame from scroll position
             (see the effect above) — background/blur/border ride it directly
             instead of snapping between two fixed states. */
          background: rgba(6,12,20, calc(0.93 * var(--cdp-progress, 0)));
          backdrop-filter: blur(calc(24px * var(--cdp-progress, 0)));
          -webkit-backdrop-filter: blur(calc(24px * var(--cdp-progress, 0)));
          border-bottom: 1px solid rgba(255,255,255, calc(0.06 * var(--cdp-progress, 0)));
        }
        /* Soft scrim behind the bare icons — a white car under a transparent
           header washes them out otherwise. Fades out as the solid
           background fades in. */
        .cdp-header::before {
          content: ''; position: absolute; top: 0; left: 0; right: 0; height: 120px;
          background: linear-gradient(to bottom, rgba(0,0,0,0.45), transparent);
          pointer-events: none; opacity: calc(1 - var(--cdp-progress, 0));
        }
        .cdp-header > * { position: relative; z-index: 1; }

        /* Icon-only, borderless controls. Padding (not icon size) carries the
           ~36px tap target. */
        .cdp-hdr-icon {
          background: none; border: none; padding: 7px; margin: 0;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; line-height: 1; color: #fff;
          transition: color 0.18s, filter 0.18s;
          filter: drop-shadow(0 1px 4px rgba(0,0,0,0.55));
        }
        /* Active states carry their own accent in every scroll state / theme,
           so they're excluded from the neutral colour rules rather than
           fighting them with inline styles. */
        .cdp-hdr-icon.cdp-hdr-on { color: #dc2626; }
        .cdp-hdr-icon.cdp-hdr-ok { color: #16a34a; }
        .cdp-header-scrolled .cdp-hdr-icon { filter: none; }
        .cdp-header-scrolled .cdp-hdr-icon:not(.cdp-hdr-on):not(.cdp-hdr-ok) { color: rgba(255,255,255,0.72); }
        @media (hover:hover) and (pointer:fine) { .cdp-header-scrolled .cdp-hdr-icon:not(.cdp-hdr-on):not(.cdp-hdr-ok):hover { color: #e2e8f0; } }
        .cdp-back-btn { margin-left: -7px; }
        .cdp-header-title {
          font-size: 13px; font-weight: 500; color: white;
          opacity: var(--cdp-progress, 0); pointer-events: none;
          max-width: 52%; text-align: center; min-width: 0;
          display: flex; flex-direction: column; line-height: 1.25;
        }
        .cdp-ht-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
        .cdp-ht-price { font-size: 12px; color: rgba(255,255,255,0.7); font-variant-numeric: tabular-nums; white-space: nowrap; }


        /* ── mobile nav arrows (shared with mosaic-mobile) ── */
        .cdp-arrow {
          position: absolute; top: 50%; transform: translateY(-50%);
          background: rgba(6,12,20,0.6); border: 1px solid rgba(255,255,255,0.1); color: white;
          width: 38px; height: 38px; border-radius: 50%;
          cursor: pointer; display: flex; align-items: center; justify-content: center;
          transition: background-color 200ms var(--xd-ease-out), border-color 200ms var(--xd-ease-out), color 200ms var(--xd-ease-out), box-shadow 200ms var(--xd-ease-out), transform 200ms var(--xd-ease-out), opacity 200ms var(--xd-ease-out); z-index: 4;
        }
        @media (hover:hover) and (pointer:fine) { .cdp-arrow:hover { background: rgba(220,38,38,0.3); border-color: rgba(220,38,38,0.5); } }
        .cdp-arrow-l { left: 14px; }
        .cdp-arrow-r { right: 14px; }
        .cdp-dots { position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%); max-width: 54px; overflow: hidden; z-index: 4; padding: 4px 0; }
        .cdp-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; background: rgba(255,255,255,0.35); padding: 0; border: none; cursor: pointer; transition: transform 0.35s ease, opacity 0.35s ease, background 0.2s; }
        .cdp-dot.active { background: white; }
        .cdp-main-img { width: 100%; height: 100%; object-fit: cover; display: block; cursor: zoom-in; will-change: transform; }

        /* ── body layout ── */
        /* Desktop page: full-width gallery, then details + seller card. */
        .cdp-d-page { max-width: 1280px; margin: 0 auto; padding: 24px 32px 100px; }
        .cdp-body-wrap {
          padding-top: 32px;
          display: flex; gap: 48px; align-items: flex-start;
        }
        .cdp-d-after { margin-top: 24px; }
        .cdp-gallery {
          position: relative; display: grid; gap: 4px; overflow: hidden;
          height: clamp(380px, 40vw, 560px); background: #000;
          grid-template-columns: 2fr 1fr 1fr; grid-template-rows: 1fr 1fr;
        }
        .cdp-gallery-n1 { grid-template-columns: 1fr; grid-template-rows: 1fr; }
        .cdp-gallery-n2 { grid-template-columns: 2fr 1fr; grid-template-rows: 1fr; }
        .cdp-gallery-n3 { grid-template-columns: 2fr 1fr; }
        .cdp-gallery-n4 .cdp-g-cell:nth-child(4) { grid-column: span 2; }
        .cdp-g-main { grid-row: 1 / -1; }
        .cdp-g-cell { position: relative; overflow: hidden; padding: 0; border: 0; margin: 0; background: transparent; cursor: zoom-in; min-width: 0; min-height: 0; }
        .cdp-g-cell img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 300ms var(--xd-ease-out), filter 300ms var(--xd-ease-out); }
        @media (hover:hover) and (pointer:fine) { .cdp-g-cell:hover img { transform: scale(1.03); filter: brightness(1.06); } }
        .cdp-g-actions { position: absolute; left: 20px; bottom: 20px; display: flex; gap: 8px; z-index: 2; }
        .cdp-g-pill, .cdp-g-count {
          display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 16px;
          border-radius: 999px; border: 0; cursor: pointer; font: 600 13.5px var(--xd-font-body);
          background: rgba(255,255,255,0.94); color: #0F172A; box-shadow: 0 2px 10px rgba(0,0,0,0.18);
        }
        .cdp-g-pill-on { color: #dc2626; }
        .cdp-g-count { position: absolute; right: 20px; bottom: 20px; z-index: 2; background: rgba(6,8,15,0.72); color: #fff; }
        @media (hover:hover) and (pointer:fine) { .cdp-g-pill:hover { background: #fff; } .cdp-g-count:hover { background: rgba(6,8,15,0.88); } }
        .cdp-d-titlerow { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; }
        .cdp-d-title { font-family: 'Bebas Neue', sans-serif; font-size: clamp(2rem, 2.8vw, 2.6rem); line-height: 1.02; letter-spacing: 0.015em; margin: 0; font-weight: 400; }
        .cdp-d-price { flex-shrink: 0; text-align: right; max-width: 360px; }
        .cdp-d-strip { display: flex; flex-wrap: wrap; gap: 16px 40px; padding: 20px 0; margin: 20px 0 24px; border-top: 1px solid; border-bottom: 1px solid; }
        .cdp-d-h2 { font-family: 'Bebas Neue', sans-serif; font-size: 1.6rem; letter-spacing: 0.02em; font-weight: 400; margin: 0 0 12px; }
        .cdp-d-details { display: grid; grid-template-columns: 1fr 1fr; column-gap: 40px; }
        .cdp-d-drow { display: flex; justify-content: space-between; gap: 16px; padding: 11px 0; border-bottom: 1px solid; font-size: 14px; }
        .cdp-d-drow > span:last-child { text-align: right; overflow-wrap: anywhere; }
        @media (max-width: 1100px) { .cdp-d-details { grid-template-columns: 1fr; } }
        @media (max-width: 900px) { .cdp-d-strip { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px 12px; margin: 16px 0 20px; } .cdp-d-h2 { font-size: 1.45rem; } }
        .cdp-body-left { flex: 1.55; min-width: 0; }
        .cdp-sidebar {
          width: 360px; flex-shrink: 0;
          position: sticky; top: 76px;
          max-height: calc(100vh - 92px); overflow-y: auto; scrollbar-width: none;
          background: linear-gradient(160deg, #09111f 0%, #0a1220 100%);
          border: 1px solid rgba(255,255,255,0.07);
          border-radius: 16px; padding: 28px 24px;
        }
        .cdp-sidebar::-webkit-scrollbar { display: none; }

        /* ── stats grid ── */
        .cdp-stats-grid {
          display: grid; grid-template-columns: repeat(4,1fr);
          gap: 2px; border: 1px solid rgba(255,255,255,0.06);
          border-radius: 12px; overflow: hidden; margin-bottom: 40px;
        }
        .cdp-stat-cell { padding: 16px 14px; background: #0a1220; border-right: 1px solid rgba(255,255,255,0.04); transition: background 0.2s; }
        @media (hover:hover) and (pointer:fine) { .cdp-stat-cell:hover { background: rgba(220,38,38,0.05); } }
        .cdp-stat-cell:last-child { border-right: none; }

        /* ── rows ── */
        .cdp-row {
          padding: 12px 8px; border-bottom: 1px solid rgba(255,255,255,0.04);
          display: flex; justify-content: space-between; align-items: center; gap: 12px;
          border-radius: 6px; transition: background .2s;
        }
        @media (hover:hover) and (pointer:fine) { .cdp-row:hover { background: rgba(220,38,38,0.04); } }

        /* ── similar ── */
        .cdp-similar-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 20px; }
        .cdp-similar-scroll { display: none; }

        /* ── mobile bar ── */
        .cdp-mobile-bar { display: none; }

        /* ── CTA button hover ── */
        @media (hover:hover) and (pointer:fine) { .cdp-wa-btn:hover { transform: scale(1.015); box-shadow: 0 6px 24px rgba(34,197,94,0.3) !important; } }

        /* ── header actions ── */
        /* Save / Compare / Share, the same three on every breakpoint. Compare
           shows on phones too since its button left the mobile title row. */
        .cdp-header-actions { display: flex; align-items: center; gap: 2px; margin-right: -7px; }
        @media (max-width: 900px) {
          .cdp-header { padding: 0 16px; }
        }

        /* ── lightbox ── */
        .cdp-lb-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,0.96); display: flex; align-items: center; justify-content: center; user-select: none; }
        .cdp-lb-img { max-width: 90vw; max-height: 88vh; object-fit: contain; display: block; transition: transform 0.08s linear; pointer-events: none; }
        .cdp-lb-close { position: absolute; top: 16px; right: 16px; background: rgba(255,255,255,0.08); border: none; color: white; width: 38px; height: 38px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: background 0.2s; z-index: 2; }
        @media (hover:hover) and (pointer:fine) { .cdp-lb-close:hover { background: rgba(255,255,255,0.18); } }
        .cdp-lb-zoom-bar { position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; background: rgba(0,0,0,0.6); border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 8px 16px; }
        .cdp-lb-zoom-btn { background: none; border: none; color: rgba(255,255,255,0.8); cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 2px; transition: color 0.15s; }
        @media (hover:hover) and (pointer:fine) { .cdp-lb-zoom-btn:hover { color: white; } }
        .cdp-lb-zoom-label { font-size: 12px; color: rgba(255,255,255,0.6); font-family: var(--xd-font-body); min-width: 40px; text-align: center; }
        .cdp-lb-counter { position: absolute; top: 16px; left: 50%; transform: translateX(-50%); font-size: 12px; color: rgba(255,255,255,0.5); font-family: var(--xd-font-body); }
        .cdp-lb-arrow { position: absolute; top: 50%; transform: translateY(-50%); background: rgba(255,255,255,0.08); border: none; color: white; width: 44px; height: 44px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: background 0.2s; z-index: 2; }
        @media (hover:hover) and (pointer:fine) { .cdp-lb-arrow:hover { background: rgba(255,255,255,0.18); } }
        .cdp-lb-arrow-l { left: 20px; }
        .cdp-lb-arrow-r { right: 20px; }

        /* ── show/hide helpers ── */
        @media (min-width: 901px) { .cdp-mobile-only { display: none !important; } }
        @media (max-width: 900px)  { .cdp-desktop-only { display: none !important; } }

        /* ── mobile bar (≤900px) ── */
        @media (max-width: 900px) {
          .cdp-root { padding-bottom: 0; }
          .cdp-footer-slot { padding-bottom: calc(74px + env(safe-area-inset-bottom, 0px)); }
          .cdp-mobile-bar {
            display: flex; position: fixed; bottom: 0; left: 0; right: 0; z-index: 90;
            background: rgba(6,12,20,0.98); backdrop-filter: blur(28px); -webkit-backdrop-filter: blur(28px);
            border-top: 1px solid rgba(255,255,255,0.07); padding: 12px 16px; gap: 8px;
            /* viewport-fit=cover is on, so without this the buttons sit under
               the iPhone home bar (34px) in the installed app. */
            padding-bottom: calc(12px + env(safe-area-inset-bottom, 0px));
          }
          .cdp-mobile-bar-contact { flex: 0 0 auto; width: 116px; }
          .cdp-mobile-bar-book { flex: 1; border-radius: 10px; font-size: 13px; font-weight: 700; font-family: var(--xd-font-body); cursor: pointer; background: #dc2626; color: white; padding: 12px 0; border: none; border-top: 2px solid #b91c1c; box-shadow: 0 2px 12px rgba(220,38,38,0.3); }
        }
        @media (max-width: 480px) { .cdp-arrow { display: none; } }
      `}</style>

      {/* ── Drevo light-theme overrides ── */}
      {isMarket && <style>{`
        body { background: #F7F6F2 !important; }
        .cdp-root { background: #F7F6F2 !important; color: #0F172A !important; }
        .cdp-header {
          background: rgba(246,247,249, calc(0.85 * var(--cdp-progress, 0))) !important;
          backdrop-filter: blur(calc(20px * var(--cdp-progress, 0))) !important;
          -webkit-backdrop-filter: blur(calc(20px * var(--cdp-progress, 0))) !important;
          border-bottom-color: rgba(15,23,42, calc(0.07 * var(--cdp-progress, 0))) !important;
        }
        /* Icons stay white while they sit on the photo, in this theme too —
           they only take the light palette once the header is opaque. */
        .cdp-header-scrolled .cdp-hdr-icon:not(.cdp-hdr-on):not(.cdp-hdr-ok) { color: #64748b !important; }
        @media (hover:hover) and (pointer:fine) { .cdp-header-scrolled .cdp-hdr-icon:not(.cdp-hdr-on):not(.cdp-hdr-ok):hover { color: #0F172A !important; } }
        .cdp-header-title { color: #0F172A !important; }
        .cdp-ht-price { color: #475569 !important; }
        .cdp-img-shimmer { background: linear-gradient(90deg,#e7eaef 25%,#f1f3f6 50%,#e7eaef 75%) !important; background-size: 400px 100% !important; }
        .sk { background: linear-gradient(90deg,#e7eaef 25%,#f1f3f6 50%,#e7eaef 75%) !important; background-size: 600px 100% !important; }
        .cdp-gallery { background: #e2e6ec !important; }
        .cdp-arrow { background: rgba(246,247,249,0.92) !important; border-color: rgba(15,23,42,0.12) !important; color: #334155 !important; }
        @media (hover:hover) and (pointer:fine) { .cdp-arrow:hover { background: rgba(220,38,38,0.1) !important; border-color: rgba(220,38,38,0.3) !important; color: #dc2626 !important; } }
        .cdp-stats-grid { border-color: rgba(15,23,42,0.07) !important; background: rgba(15,23,42,0.06) !important; }
        .cdp-stat-cell { background: #ffffff !important; border-right-color: rgba(15,23,42,0.06) !important; }
        @media (hover:hover) and (pointer:fine) { .cdp-stat-cell:hover { background: rgba(220,38,38,0.035) !important; } }
        .cdp-row { border-bottom-color: rgba(15,23,42,0.06) !important; }
        @media (hover:hover) and (pointer:fine) { .cdp-row:hover { background: rgba(220,38,38,0.03) !important; } }
        /* The floating header's dark scrim assumed a photo under it; on the
           desktop layout the photo is boxed lower down, so it greyed the title
           and left white icons on a light page. The site header replaces it. */
        @media (min-width: 901px) { .cdp-header-xd { display: none !important; } }
        .cdp-sidebar { background: #ffffff !important; border-color: rgba(15,23,42,0.08) !important; box-shadow: 0 1px 3px rgba(15,23,42,0.06), 0 8px 32px rgba(15,23,42,0.06) !important; }
        .cdp-mobile-bar { background: rgba(246,247,249,0.9) !important; border-top-color: rgba(15,23,42,0.07) !important; }
      `}</style>}

      {/* role="main" rather than a real <main>: this div carries the page's
          layout CSS, so swapping the tag would mean re-homing cdp-root's rules.
          Same landmark to a screen reader, and it gives the header's skip link
          a target on the highest-traffic buyer page. */}
      <div className="cdp-root" id="main-content" role="main" tabIndex={-1}>
        {/* Desktop on drevo.my gets the real site header (logo, showroom,
            search). It used to have only a floating back arrow, so a buyer
            landing from Google had one way out: back to Google. Phones keep the
            photo-first floating header. display:contents keeps .mh-root sticky
            against the page, not against this wrapper. */}
        {isMarket && (
          <div className="cdp-desktop-only" style={{ display: 'contents' }}>
            <MarketplaceHeader />
          </div>
        )}
        {/* ── header ── */}
        <header className={`cdp-header${isMarket ? " cdp-header-xd" : ""}${showTitle ? " cdp-header-scrolled" : ""}`} style={{ '--cdp-progress': headerProgress }}>
          <button className="cdp-hdr-icon cdp-back-btn" onClick={handleBack} aria-label={t('cdp.back')}>
            <ArrowLeft size={22} />
          </button>
          {/* Name + price once scrolled, so the price stays on screen. */}
          <span className="cdp-header-title">
            <span className="cdp-ht-name">{carTitle}</span>
            <span className="cdp-ht-price">{priceOrHidden(shownPrice)}</span>
          </span>
          <div className="cdp-header-actions">
            <HeartButton
              listingId={car?.id}
              size={21}
              style={{ padding: 7, filter: showTitle ? 'none' : 'drop-shadow(0 1px 4px rgba(0,0,0,0.55))' }}
              idleColor={showTitle ? (isMarket ? '#64748b' : 'rgba(255,255,255,0.72)') : '#fff'}
            />
            <button
              className={`cdp-hdr-icon cdp-hdr-compare${car?.id && isInCompare(car.id) ? ' cdp-hdr-on' : ''}`}
              onClick={() => { if (!car?.id) return; isInCompare(car.id) ? removeFromCompare(car.id) : addToCompare(car.id); }}
              aria-label={car?.id && isInCompare(car.id) ? i18n.t('cdp.removeCompare') : i18n.t('cdp.addCompare')}>
              <ArrowLeftRight size={20} />
            </button>
            <button
              className={`cdp-hdr-icon${shareCopied ? ' cdp-hdr-ok' : ''}`}
              onClick={handleShare}
              aria-label={shareCopied ? i18n.t('cdp.linkCopied') : i18n.t('cdp.share')}>
              {shareCopied ? <Check size={21} /> : <Share2 size={20} />}
            </button>
          </div>
        </header>

        {/* ══════════════════════════════════════════
            MOBILE LAYOUT (≤900px) — M1 through M8
            ══════════════════════════════════════════ */}

        {/* M1 — Swipeable image. `cover` so the photo fills the frame edge to
            edge — `contain` left dark letterbox bars beside any photo whose
            aspect ratio didn't match the frame. The full uncropped photo is
            one tap away in the lightbox. */}
        <div ref={heroMobileRef} className="cdp-mobile-only" style={{ position:'relative', height:'clamp(260px,75vw,480px)', overflow:'hidden', background: isSeeThroughPhoto(images[activeIdx]) ? '#fff' : '#080f18', cursor:'zoom-in' }}
          onTouchStart={galleryTouchStart} onTouchEnd={galleryTouchEnd}
          onClick={() => { if (gallerySwiped.current) { gallerySwiped.current = false; return; } setGridAt(activeIdx); }}>
          {!imgLoaded && <div className="cdp-img-shimmer" />}
          <img key={slideKey} className={`cdp-main-img cdp-slide-${slideDir}`}
            src={disp(images[activeIdx], 1280)}
            srcSet={heroSet(images[activeIdx])}
            sizes={HERO_SIZES}
            alt={carTitle} fetchPriority="high" decoding="async"
            style={{ width:'100%', height:'100%', objectFit: isSeeThroughPhoto(images[activeIdx]) ? 'contain' : 'cover' }}
            onLoad={() => setImgLoaded(true)}
            onError={e => {
              if (images[activeIdx] && !e.currentTarget.dataset.fb && e.currentTarget.src !== images[activeIdx]) {
                e.currentTarget.dataset.fb = '1'; e.currentTarget.src = images[activeIdx];
              } else { e.target.src='/placeholder-car.jpg'; }
              setImgLoaded(true);
            }}
          />
          {/* No dark fade under a see-through photo: it would turn its white backdrop grey. */}
          {!isSeeThroughPhoto(images[activeIdx]) && (
            <div style={{ position:'absolute', bottom:0, left:0, right:0, height:'45%', background:'linear-gradient(to top, rgba(6,8,15,0.8), transparent)', pointerEvents:'none', zIndex:3 }} />
          )}
          {/* Tapping the photo (or this) opens every photo on one page. Swipe
              still steps through them here. */}
          <button type="button" onClick={(e) => { e.stopPropagation(); setGridAt(activeIdx); }}
            style={{ position:'absolute', bottom:14, right:14, zIndex:5, display:'inline-flex', alignItems:'center', gap:6, height:34, padding:'0 13px', borderRadius:999, border:0, background:'rgba(6,8,15,0.72)', color:'#fff', fontSize:12.5, fontWeight:600, fontFamily:"var(--xd-font-body)", fontVariantNumeric:'tabular-nums', cursor:'pointer' }}>
            <Images size={14} /> {activeIdx + 1}/{imgCount} {shotIdOf(images[activeIdx]) ? t(`cdp.shot.${shotIdOf(images[activeIdx])}`) : "Photos"}
          </button>
        </div>

        {/* M2 — Identity block: title, price, where, then the six facts.
            The seller comes later ("For sale by"): buyers come for the car. */}
        <div className="cdp-mobile-only" style={{ padding:'16px 20px 0' }}>
          <h1 style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:'clamp(1.7rem,7.5vw,2.4rem)', lineHeight:1.05, letterSpacing:'0.01em', color: th.text, margin:0 }}>
            {car.brand} {nameplate}
          </h1>
          {sellerHeadline && (
            <p style={{ fontSize:14, lineHeight:1.4, color: th.textSec, margin:'6px 0 0' }}>{sellerHeadline}</p>
          )}
          {priceHidden ? (
            <ContactForPriceButton listingId={car.id} style={{ marginTop: 12 }} />
          ) : (
          <p style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:'2.4rem', color: th.text, lineHeight:1, margin:'10px 0 0', fontVariantNumeric:'tabular-nums' }}>
            {priceOrHidden(shownPrice)}
          </p>
          )}
          {isHot && (
            <div style={{ display:'flex', alignItems:'center', gap:8, marginTop:6 }}>
              <span style={{ fontSize:13, color: th.textMuted, textDecoration:'line-through' }}>{fmtPrice(car.original_price)}</span>
              <span style={{ background:'rgba(220,38,38,0.1)', border:'1px solid rgba(220,38,38,0.2)', color: isMarket ? '#b91c1c' : '#f87171', fontSize:'11px', padding:'2px 7px', borderRadius:'4px', fontWeight:600, letterSpacing:'0.04em' }}>SAVE {fmtPrice(saving)}</span>
            </div>
          )}
          <div style={{ display:'flex', alignItems:'center', gap:10, marginTop:8, flexWrap:'wrap' }}>
            {calcMonthly(shownPrice, car) ? <MonthlyLink amount={calcMonthly(shownPrice, car)} th={th} onOpen={() => setCalcOpen(true)} /> : null}
            {!isOwnListing && !priceHidden && (
              <AffordabilityCheck
                carPrice={shownPrice}
                car={car}
                carName={`${car.brand} ${nameplate}`}
                isLight={isMarket}
                onTalkToSeller={enquiryClick}
                talkToSellerLabel={enquiryLabel}
              />
            )}
          </div>
          <OfferPriceLine offer={cardOffer} variantId={newCarVariant?.model_id} price={shownPrice} th={th} />
          <VariantChips variants={newCarVariants} current={newCarVariant} onPick={chooseNewCarVariant} th={th} />
          <ColourChips colours={newCarColours} picked={pickedColour} onPick={setColourPick} colourRows={colourRows} th={th} />
          <div style={{ marginTop:8 }}><MarketPriceTag car={car} isMarket={isMarket} th={th} /></div>
          {[car.city, car.state].filter(Boolean).length > 0 && (
            <p style={{ fontSize:13, color: th.textSec, margin:'10px 0 0', display:'flex', alignItems:'center', gap:5 }}>
              <MapPin size={13} /> {[car.city, car.state].filter(Boolean).join(", ")}
              {listedDays !== null && <span style={{ color: th.textMuted }}>· Listed {listedDays === 0 ? "today" : `${listedDays}d ago`}</span>}
            </p>
          )}
          <FactStrip items={factStrip} th={th} />
          {/* Status badges — the plain "Recon" chip is dropped here; the icon'd
              Recon chip in ReconTrust below is the single source for that. */}
          {(isReserved || isHot || hasDocuments) && (
            <div style={{ display:'flex', flexWrap:'wrap', gap:6, minWidth:0, margin:'0 0 4px' }}>
              {isReserved && <span style={{ background:'rgba(220,38,38,0.08)', border:'1px solid rgba(220,38,38,0.22)', color:'#dc2626', fontSize:'10px', padding:'4px 10px', borderRadius:'5px', letterSpacing:'0.12em', textTransform:'uppercase', fontWeight:700 }}>{t('cdp.reserved')}</span>}
              {isHot   && <span style={{ background:'rgba(220,38,38,0.1)', border:'1px solid rgba(220,38,38,0.28)', color:'#dc2626', fontSize:'10px', padding:'4px 10px', borderRadius:'5px', letterSpacing:'0.12em', textTransform:'uppercase', fontWeight:700 }}>{t('cdp.hotDeal')}</span>}
              {hasDocuments && (docsVerified
                ? <span style={{ display:'inline-flex', alignItems:'center', gap:5, background:'rgba(22,163,74,0.08)', border:'1px solid rgba(22,163,74,0.25)', color: isMarket ? '#16a34a' : '#4ade80', fontSize:'10px', padding:'4px 10px', borderRadius:'5px', letterSpacing:'0.12em', textTransform:'uppercase', fontWeight:700 }}><BadgeCheck size={11} /> {t('cdp.verifiedDocs')}</span>
                : <span style={{ display:'inline-flex', alignItems:'center', gap:5, background:'rgba(148,163,184,0.1)', border:'1px solid rgba(148,163,184,0.25)', color: isMarket ? '#475569' : '#94a3b8', fontSize:'10px', padding:'4px 10px', borderRadius:'5px', letterSpacing:'0.12em', textTransform:'uppercase', fontWeight:700 }}><FileText size={11} /> {t('cdp.docsOnFile')}</span>
              )}
            </div>
          )}
          {/* Trust + feature badges — moved BELOW the stats grid, tidied into an
              even 2-column grid */}
          <div style={{ marginTop:16 }}>
            <WarrantyBanner car={car} isMarket={isMarket} />
            <ReconTrust car={car} isMarket={isMarket} />
          </div>
          <div style={{ height:1, margin:'20px 0', background: th.border }} />
        </div>

        {/* M5 — Description + tabs + sections */}
        <div className="cdp-mobile-only" style={{ padding:'0 20px', marginBottom:32 }}>
          <h2 className="cdp-d-h2" style={{ color: th.text }}>{t('cdp.aboutThisCar')}</h2>
          <p style={{ fontSize:14, color: th.textSec, lineHeight:1.85, marginBottom:28, whiteSpace:'pre-wrap' }}>
            {stripMd(car.specs) || `${car.year} ${car.brand} ${car.model}, ${fmt(car.mileage)} km, ${valLabel('trans', car.transmission)}, ${valLabel('fuel', car.fuel_type)}, ${valLabel('colour', car.colour)}.`}
          </p>
          {/* FOR SALE BY — the seller, right under "About this car" (owner, 2026-12-14: "below the About this car
              section"). It sat after the specs + tabs, and on a NEW car the variants and buying steps
              (NewCarListingInfo) pushed it far down. Book / Contact are not repeated: the bottom bar is
              always on screen. */}
          <div style={{ marginBottom:32 }}>
            <h2 className="cdp-d-h2" style={{ color: th.text }}>{t('cdp.forSaleBy')}</h2>
            <div style={{ background: th.card, border:`1px solid ${th.border}`, borderRadius:14, padding:'20px' }}>
              {/* Dealer row */}
              {(() => {
                const isAgent = car.seller_role === 'salesman' || !!salesmanProfile;
                const displayName = isAgent ? (salesmanProfile?.full_name || i18n.t('cdp.agentWord')) : (dealer ? dealerName : i18n.t('cdp.sellerWord'));
                const avatarSrc = isAgent ? salesmanProfile?.avatar_url : (dealer?.avatar_url || dealer?.site_logo_url);
                return (
                  <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                    {avatarSrc
                      ? <img src={avatarSrc} alt={displayName} style={{ width:32, height:32, borderRadius:'50%', objectFit:'cover', flexShrink:0 }} />
                      : <div style={{ width:32, height:32, borderRadius:'50%', background: isAgent ? '#1d4ed8' : '#111e2e', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, color:'#fff', border:'1px solid rgba(255,255,255,0.08)' }}>
                          {displayName[0]?.toUpperCase()}
                        </div>
                    }
                    <div style={{ flex:1, minWidth:0 }}>
                      <p style={{ fontSize:13, color: th.text, fontWeight:600, marginBottom:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{displayName}</p>
                      {isAgent && salesmanProfile?.job_title && <p style={{ fontSize:12, color: th.textSec, margin:'0 0 1px' }}>{salesmanProfile.job_title}</p>}
                      <p style={{ fontSize:11, color: th.textSec }}>
                        <SellerTypeLine isAgent={isAgent} sellerType={car.seller_type} salesmanProfile={salesmanProfile} dealer={dealer} th={th} isMarket={isMarket} anchorId="dealer-identity-m" />
                      </p>
                    </div>
                    <div style={{ textAlign:'right' }}>
                      {listedDays !== null && <p style={{ fontSize:11, color: th.textMuted }}>{i18n.t('cdp.daysAgo', { count: listedDays })}</p>}
                      {viewCount > 0 && <p style={{ fontSize:11, color: th.textMuted, display:'flex', alignItems:'center', gap:3 }}><Eye size={10} /> {viewCount}</p>}
                    </div>
                  </div>
                );
              })()}
              <SellerFacts rows={sellerFactRows} th={th} review={reviewSummary} reviewFloor={REVIEW_FLOOR} reviewAnchor="reviews-m" />
              <div style={{ height:1, background: th.border, margin:'14px 0' }} />
              <div>
                <PriceIncludes car={car} seller={seller} th={th} />
                <DepositTerms amount={car.deposit_amount} seller={seller} th={th} isMarket={isMarket} />
              </div>
              {/* Tertiary actions — quiet text links, not more buttons */}
              <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:18, marginTop:14, flexWrap:'wrap' }}>
                {sellerPageUrl && !isSubdomain() && (
                  <a href={sellerPageUrl} target="_blank" rel="noopener noreferrer"
                    style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:12, fontWeight:600, color: th.textSec, textDecoration:'none', fontFamily:"var(--xd-font-body)", borderBottom:`1px solid ${th.border}`, paddingBottom:2 }}>
                    <ExternalLink size={13} /> {sellerPageLabel}
                  </a>
                )}
              </div>
            </div>
          </div>
          <CarDetailsList rows={detailRows} th={th} />
          {/* SHOOT-1: tyres sit with the car's specs, right under Car details. */}
          <TyresCard tyres={car.tyres} th={th} />
          {/* Tabs — Specs moved into "Car details" above */}
          {(() => {
            const tabs = [
              ...(Array.isArray(car.included_services) && car.included_services.length > 0 ? [{ key:'included', label: i18n.t('cdp.tabWhatYouGet') }] : []),
              ...(parseTags(car.features).length > 0 ? [{ key:'features', label: i18n.t('cdp.tabFeatures') }] : []),
              ...(parseTags(car.options).length  > 0 ? [{ key:'options',  label: i18n.t('cdp.tabOptions')  }] : []),
            ];
            const curTab = tabs.some((tb) => tb.key === detailTab) ? detailTab : tabs[0]?.key;
            if (!tabs.length && !showConditionMap) return null;
            return (
              <>
                <div style={{ display:'flex', gap:0, marginBottom:24, borderBottom:`1px solid ${th.border}` }}>
                  {tabs.map(tb => (
                    <button key={tb.key} onClick={() => setDetailTab(tb.key)}
                      style={{ background: curTab===tb.key ? 'rgba(220,38,38,0.04)' : 'none', border:'none', borderBottom:`2px solid ${curTab===tb.key ? '#dc2626' : 'transparent'}`, color: curTab===tb.key ? th.text : th.textMuted, padding:'10px 24px 12px', marginBottom:-1, fontSize:'13px', fontWeight: curTab===tb.key ? 600 : 400, cursor:'pointer', fontFamily:"var(--xd-font-body)", transition:'background-color 200ms var(--xd-ease-out), border-color 200ms var(--xd-ease-out), color 200ms var(--xd-ease-out), box-shadow 200ms var(--xd-ease-out), transform 200ms var(--xd-ease-out), opacity 200ms var(--xd-ease-out)', letterSpacing:'0.05em' }}>
                      {tb.label}
                    </button>
                  ))}
                </div>
                {curTab === 'included' && (
                  <div>
                    <p style={{ fontSize:12, color: th.textSec, marginBottom:14, lineHeight:1.6 }}>
                      {t('cdp.includedFreeWithThisCar')}
                    </p>
                    <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                      {car.included_services.map((svc, i) => {
                        const cfg = getCategoryCfg(svc.category);
                        const CatIcon = cfg.icon;
                        return (
                          <div key={i} style={{ display:'flex', alignItems:'center', gap:6, background:`${cfg.color}10`, border:`1px solid ${cfg.color}28`, borderRadius:8, padding:'6px 13px' }}>
                            <CatIcon size={13} style={{ color:cfg.color, flexShrink:0 }} />
                            <span style={{ fontSize:12, color:cfg.color, fontWeight:600 }}>{svc.name}</span>
                          </div>
                        );
                      })}
                    </div>
                    {/* The RM figure that used to sit here was
                        included_services_cost — the DEALER'S COST for these
                        add-ons (fetchPnl subtracts it from front gross), shown
                        to buyers as "total value". It is the wrong number for a
                        buyer (cost, not retail) and it published the dealer's
                        margin, so the services are listed without a price. */}
                  </div>
                )}
                {showConditionMap && (
                  <div style={{ marginTop:24, paddingTop:20, borderTop:`1px solid ${th.border}` }}>
                    <p style={{ fontSize:10, textTransform:'uppercase', letterSpacing:'0.16em', color: th.textMuted, fontWeight:700, marginBottom:14 }}>{t('cdp.conditionReport')}</p>
                    <div style={{ background: th.card, border:`1px solid ${th.border}`, borderRadius:12, padding:'16px 20px' }}>
                      <DamageMap value={damageMarks} readOnly theme={isMarket ? "light" : "dark"} />
                      <p style={{ fontSize:12, color: th.textSec, marginTop:14, lineHeight:1.6 }}>{conditionSummary}</p>
                      {conditionDeclaredOn && (
                        <p style={{ fontSize:11, color: th.textMuted, marginTop:4 }}>{i18n.t('cdp.declaredOn', { date: conditionDeclaredOn })}</p>
                      )}
                    </div>
                  </div>
                )}
                {curTab === 'features' && (
                  <div style={{ display:'flex', flexWrap:'wrap', gap:7 }}>
                    {parseTags(car.features).map((tag, i) => (
                      <span key={i} style={{ padding:'5px 12px', border:`1px solid ${th.border}`, borderRadius:'6px', fontSize:'12px', color: th.textSec, background: th.card2 }}>{tag}</span>
                    ))}
                  </div>
                )}
                {curTab === 'options' && (
                  <div style={{ display:'flex', flexWrap:'wrap', gap:7 }}>
                    {parseTags(car.options).map((tag, i) => (
                      <span key={i} style={{ padding:'5px 12px', border:`1px solid ${th.border}`, borderRadius:'6px', fontSize:'12px', color: th.textSec, background: th.card2 }}>{tag}</span>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
          {car.condition === 'new' && <NewCarListingInfo listingId={car.id} sellerName={salesmanProfile?.full_name} th={th} />}
          {/* Video */}
          {hasWalkthroughVideo(car.video_url) && (
            <div style={{ marginTop:32, paddingTop:28, borderTop:`1px solid ${th.border}` }}>
              <p style={{ fontSize:10, textTransform:'uppercase', letterSpacing:'0.18em', color: th.textMuted, fontWeight:700, marginBottom:14, display:'flex', alignItems:'center', gap:7 }}>
                <PlayCircle size={13} style={{ color:'#dc2626' }} /> {t('cdp.watchWalkthrough')}
              </p>
              <CarWalkthroughVideo url={car.video_url} border="1px solid rgba(255,255,255,0.07)" title={`${car.year} ${car.brand} ${car.model} walkthrough`} />
            </div>
          )}

          {/* Car History — only when there's at least one real signal to show */}
          {(car.car_documents?.length > 0 || car.geran_status || car.puspakom_b5_date || car.puspakom_b7_date || car.previous_owners != null || car.warranty_months > 0 || (Array.isArray(car.dealer_perks) && car.dealer_perks.length > 0)) && (
          <div style={{ marginTop:32, paddingTop:28, borderTop:`1px solid ${th.border}` }}>
            <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:16 }}>
              <Shield size={13} style={{ color:'#dc2626' }} />
              <p style={{ fontSize:10, textTransform:'uppercase', letterSpacing:'0.18em', color: th.textMuted, fontWeight:700 }}>{t('cdp.carHistory')}</p>
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
              {[
                { key:'registration_card', icon:<CreditCard size={13} />, label: i18n.t('cdp.docGeran'), okColor:'#38bdf8', okBorder:'rgba(56,189,248,0.3)' },
                { key:'puspakom',      icon:<ShieldCheck size={13} />, label: i18n.t('cdp.docPuspakom'), okColor:'#4ade80', okBorder:'rgba(34,197,94,0.3)'   },
                { key:'service_history',icon:<FileText size={13} />,   label: i18n.t('cdp.docService'),      okColor:'#60a5fa', okBorder:'rgba(96,165,250,0.3)'  },
                { key:'loan_clearance', icon:<BadgeCheck size={13} />, label: i18n.t('cdp.docLoanClearShort'),       okColor:'#34d399', okBorder:'rgba(52,211,153,0.3)'  },
                { key:'ownership',      icon:<Eye size={13} />,        label: i18n.t('cdp.docOwnershipDocs'),       okColor:'#fbbf24', okBorder:'rgba(251,191,36,0.3)'  },
              ].map(({ key, icon, label, okColor: baseColor, okBorder: baseBorder }) => {
                const doc = car.car_documents?.find(d => d.type === key);
                const isPusp = key === 'puspakom';
                const b5 = isPusp ? car.puspakom_b5_date : null;
                const b7 = isPusp ? car.puspakom_b7_date : null;
                const byDate = isPusp && (b5 || b7);
                // No geran attached, but the seller declared why (bank holds it /
                // unregistered recon). The row still renders — the buyer learns it
                // here rather than at the deposit stage.
                const geranNote = key === 'registration_card' && !doc ? geranStatusLabel(car.geran_status) : null;
                const okColor  = accent(geranNote ? '#f59e0b' : baseColor, isMarket);
                const okBorder = geranNote ? 'rgba(245,158,11,0.3)' : baseBorder;
                const available = !!doc || byDate || !!geranNote;
                if (!available) return null;
                const rk = `m-${key}`;
                const isOpen = openDocKey === rk;
                return (
                  <div key={key} style={{ background: th.card, border:`1px solid ${isOpen && available ? okBorder : th.border}`, borderRadius:9, overflow:'hidden', transition:'border-color 0.2s' }}>
                    <div onClick={() => available && toggleDoc(rk)} {...(available ? { role: 'button', tabIndex: 0, 'aria-expanded': isOpen, onKeyDown: keyActivate(() => toggleDoc(rk)) } : {})}
                      style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', cursor: available ? 'pointer' : 'default' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <span style={{ color: available ? okColor : th.textMuted }}>{icon}</span>
                        <p style={{ fontSize:12, color: th.text, fontWeight:500, margin:0 }}>{label}</p>
                      </div>
                      <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                        <span style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:10, fontWeight:600, color:available ? okColor : th.textSec, whiteSpace:'nowrap' }}><span aria-hidden="true" style={{ width:6, height:6, borderRadius:'50%', background:'currentColor', flexShrink:0 }} />
                          {doc ? i18n.t('cdp.docAvailable') : byDate ? i18n.t('cdp.datesGiven') : geranNote ? i18n.t('cdp.docNotAvailable') : i18n.t('cdp.notProvided')}
                        </span>
                        {available && <ChevronDown size={12} style={{ color: okColor, transform: isOpen ? 'rotate(180deg)' : 'none', transition:'transform 0.2s', flexShrink:0 }} />}
                      </div>
                    </div>
                    {isOpen && available && (
                      <div style={{ borderTop:`1px solid ${okBorder}40`, padding:'12px 14px', background:`${okColor}08` }}>
                        {doc ? (
                          <p style={{ fontSize:12, color:okColor, margin:0, lineHeight:1.55 }}>{t('cdp.onFileWithTheSeller')}</p>
                        ) : geranNote ? (
                          <p style={{ fontSize:12, color:okColor, margin:0 }}>{geranNote}</p>
                        ) : (
                          <PuspakomDates b5={b5} b7={b7} color={okColor} />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {/* Any other document types not in the 4 main rows */}
              {car.car_documents?.filter(d => !['registration_card','puspakom','service_history','loan_clearance','ownership'].includes(d.type)).map((doc, i) => {
                const cfg = CDP_DOC_TYPES[doc.type] || CDP_DOC_TYPES.other;
                const rk = `m-extra-${i}`;
                const isOpen = openDocKey === rk;
                return (
                  <div key={rk} style={{ background: th.card, border:`1px solid ${isOpen ? cfg.color+'40' : th.border}`, borderRadius:9, overflow:'hidden', transition:'border-color 0.2s' }}>
                    <div onClick={() => toggleDoc(rk)} role="button" tabIndex={0} aria-expanded={isOpen} onKeyDown={keyActivate(() => toggleDoc(rk))} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', cursor:'pointer' }}>
                      <p style={{ fontSize:12, color: th.text, fontWeight:500, margin:0 }}>{cfg.label}</p>
                      <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                        <span style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:10, fontWeight:600, color:cfg.color, whiteSpace:'nowrap' }}><span aria-hidden="true" style={{ width:6, height:6, borderRadius:'50%', background:'currentColor', flexShrink:0 }} />{t('cdp.available')}</span>
                        <ChevronDown size={12} style={{ color: th.textSec, transform: isOpen ? 'rotate(180deg)' : 'none', transition:'transform 0.2s', flexShrink:0 }} />
                      </div>
                    </div>
                    {isOpen && (
                      <div style={{ borderTop:`1px solid ${cfg.color}30`, padding:'12px 14px', background:`${cfg.color}08` }}>
                        <p style={{ fontSize:12, color:cfg.color, margin:0, lineHeight:1.55 }}>{t('cdp.onFileWithTheSeller')}</p>
                      </div>
                    )}
                  </div>
                );
              })}
              {car.previous_owners != null && (
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', background: th.card, border:`1px solid ${th.border}`, borderRadius:9 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <Star size={13} style={{ color:'#fbbf24' }} />
                  <p style={{ fontSize:12, color: th.text, fontWeight:500, margin:0 }}>{t('cdp.previousOwners')}</p>
                </div>
                <span style={{ fontSize:12, color: th.text, fontWeight:600 }}>
                  {`${car.previous_owners} owner${car.previous_owners!==1?'s':''}`}
                </span>
              </div>
              )}
              {car.warranty_months > 0 && (
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', background: th.card, border:`1px solid ${th.border}`, borderRadius:9 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <Shield size={13} style={{ color: accent('#34d399', isMarket) }} />
                  <p style={{ fontSize:12, color: th.text, fontWeight:500, margin:0 }}>{t('cdp.warranty')}</p>
                </div>
                <span style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:10, fontWeight:600, color:accent('#34d399', isMarket), whiteSpace:'nowrap' }}><span aria-hidden="true" style={{ width:6, height:6, borderRadius:'50%', background:'currentColor', flexShrink:0 }} />
                  {`${car.warranty_months} months`}
                </span>
              </div>
              )}
              {Array.isArray(car.dealer_perks) && car.dealer_perks.length > 0 && (() => {
                const PC = [
                  { key:'part_exchange',    label: i18n.t('cdp.chipPartExchange'),      color:'#60a5fa' },
                  { key:'whatsapp_chat',    label: i18n.t('cdp.chipWhatsAppChat'),      color:'#4ade80' },
                  { key:'video_walkthrough',label: i18n.t('cdp.chipVideo'),  color: isMarket ? '#dc2626' : '#f87171' },
                  { key:'warranty_incl',    label: i18n.t('cdp.chipWarranty'),  color:'#34d399' },
                  { key:'verified_docs',    label: i18n.t('cdp.chipVerifiedDocs'),      color:'#4ade80' },
                  { key:'book_viewing',     label: i18n.t('cdp.chipBook'),     color:'#60a5fa' },
                ].filter(p => car.dealer_perks.includes(p.key));
                if (!PC.length) return null;
                return (
                  <>
                    <div style={{ height:1, background:'rgba(255,255,255,0.04)', margin:'2px 0' }} />
                    {PC.map(({ key, label, color }) => (
                      <div key={key} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', background: th.card, border:`1px solid ${th.border}`, borderRadius:9 }}>
                        <p style={{ fontSize:12, color: th.text, fontWeight:500, margin:0 }}>{label}</p>
                        <span style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:10, fontWeight:600, color:accent(color, isMarket), whiteSpace:'nowrap' }}><span aria-hidden="true" style={{ width:6, height:6, borderRadius:'50%', background:'currentColor', flexShrink:0 }} />{t('cdp.available')}</span>
                      </div>
                    ))}
                  </>
                );
              })()}
            </div>
          </div>
          )}

          {/* Running Costs */}
          {(() => {
            const cc = car.engine_cc || 0;
            const roadTax = estimateRoadTax(cc, car.body_type);
            const insGrp = car.insurance_group ? Number(car.insurance_group) : null;
            const { pricePerLiter, fuelLabel, consumption, totalCost: totalFuelCost } = estimateFuelCost(cc, car.fuel_consumption, fuelDist);
            return (
              <div style={{ marginTop:32, paddingTop:28, borderTop:`1px solid ${th.border}` }}>
                <p style={{ fontSize:10, textTransform:'uppercase', letterSpacing:'0.18em', color: th.textMuted, fontWeight:700, marginBottom:16 }}>{t('cdp.runningCosts')}</p>
                {roadTax && (
                  <div style={{ marginBottom:10, padding:'12px 14px', background: th.card, border:`1px solid ${th.border}`, borderRadius:10 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:3 }}>
                      <span style={{ fontSize:12, color: th.textSec }}>Road Tax (est.)</span>
                      <span style={{ fontSize:14, color: th.text, fontWeight:600 }}>RM {fmt(roadTax)}/yr</span>
                    </div>
                    {cc > 0 && <p style={{ fontSize:10, color: th.textMuted, margin:0 }}>{i18n.t('cdp.jpjRate', { cc: fmt(cc) })}</p>}
                  </div>
                )}
                {car.co2_emissions && (
                  <div style={{ marginBottom:10 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                      <span style={{ fontSize:12, color: th.textSec }}>{t('cdp.coEmissions')}</span>
                      <span style={{ fontSize:13, color: th.text, fontWeight:600 }}>{car.co2_emissions} g/km</span>
                    </div>
                    <div style={{ display:'flex', gap:2, height:8, borderRadius:5, overflow:'hidden' }}>
                      {[{limit:100,color:'#22c55e'},{limit:130,color:'#86efac'},{limit:150,color:'#fde047'},{limit:170,color:'#fb923c'},{limit:200,color:'#ef4444'},{limit:999,color:'#991b1b'}].map((band,i)=>{
                        const isActive = car.co2_emissions > [0,100,130,150,170,200][i] && car.co2_emissions <= band.limit;
                        return <div key={i} style={{ flex:1, background: isActive ? band.color : `${band.color}25`, borderRadius: i===0?'5px 0 0 5px':i===5?'0 5px 5px 0':0 }} />;
                      })}
                    </div>
                    <div style={{ display:'flex', justifyContent:'space-between', fontSize:10, color: th.textMuted, marginTop:4 }}>
                      <span>0</span><span>100</span><span>130</span><span>150</span><span>170</span><span>200+</span>
                    </div>
                  </div>
                )}
                {insGrp && (
                  <div style={{ marginBottom:10 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 14px', background: th.card, border:`1px solid ${th.border}`, borderRadius:10, marginBottom:6 }}>
                      <span style={{ fontSize:12, color: th.textSec }}>{t('cdp.insuranceGroup')}</span>
                      <span style={{ fontSize:14, color: th.text, fontWeight:600 }}>{insGrp} / 26</span>
                    </div>
                    <div style={{ background: th.card2, borderRadius:5, height:7, overflow:'hidden', marginBottom:4 }}>
                      <div style={{ width:`${Math.min(100,(insGrp/26)*100)}%`, height:'100%', background:`hsl(${Math.round(120-(insGrp/26)*120)},75%,50%)`, borderRadius:5 }} />
                    </div>
                    <p style={{ fontSize:10, color: th.textMuted }}>{insGrp<=8?i18n.t('cdp.insLow'):insGrp<=16?i18n.t('cdp.insMid'):i18n.t('cdp.insHigh')}</p>
                  </div>
                )}
                <div style={{ background: th.card, border:`1px solid ${th.border}`, borderRadius:10, padding:'14px 16px' }}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
                    <span style={{ fontSize:12, color: th.textSec }}>{t('cdp.rangeCalculator')}</span>
                    <span style={{ fontSize:10, color: th.textMuted }}>{fuelLabel} @ RM{pricePerLiter}/L</span>
                  </div>
                  <div style={{ display:'flex', alignItems:'baseline', gap:8, marginBottom:12 }}>
                    <span style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:'1.8rem', color: th.text, lineHeight:1 }}>RM {totalFuelCost}</span>
                    <span style={{ fontSize:12, color: th.textSec }}>for {fuelDist} km</span>
                  </div>
                  <input type="range" min={10} max={1000} step={10} value={fuelDist}
                    onChange={e => setFuelDist(Number(e.target.value))}
                    style={{ width:'100%', accentColor:'#dc2626', cursor:'pointer' }}
                  />
                  <p style={{ fontSize:10, color: th.textMuted, marginTop:6 }}>
                    {car.fuel_consumption ? `${car.fuel_consumption} km/L (manufacturer figure)` : `~${consumption} km/L estimated`}
                  </p>
                </div>
              </div>
            );
          })()}

          {/* Location */}
          {(car.city || car.state) && (
            <div style={{ marginTop:32, paddingTop:28, borderTop:`1px solid ${th.border}` }}>
              <p style={{ fontSize:10, textTransform:'uppercase', letterSpacing:'0.18em', color: th.textMuted, fontWeight:700, marginBottom:14 }}>{t('cdp.location')}</p>
              <div style={{ background: th.card, border:`1px solid ${th.border}`, borderRadius:10, padding:'16px', display:'flex', alignItems:'center', justifyContent:'space-between', gap:12 }}>
                <div>
                  <p style={{ fontSize:14, color: th.text, fontWeight:600, margin:'0 0 3px' }}>{[car.city, car.state].filter(Boolean).join(', ')}</p>
                  <p style={{ fontSize:11, color: th.textSec, margin:0 }}>{t('cdp.malaysia')}</p>
                </div>
                <a href={`https://www.google.com/maps/search/${encodeURIComponent([car.city, car.state, 'Malaysia'].filter(Boolean).join(', '))}`}
                  target="_blank" rel="noopener noreferrer"
                  style={{ display:'inline-flex', alignItems:'center', gap:5, background: th.card2, border:`1px solid ${th.border}`, borderRadius:7, padding:'7px 12px', fontSize:11, color: th.textSec, textDecoration:'none', flexShrink:0 }}>
                  <Eye size={12} /> {t('cdp.viewMap')}
                </a>
              </div>
            </div>
          )}

          {/* Reviews + Q&A, one section (mobile) */}
          <SellerFeedback dealerId={car.dealer_id} listingId={car.id} sellerName={dealerName} th={th} anchorId="reviews-m" onSummary={handleReviewSummary} />

          <DealerIdentity dealer={dealer} dealerName={dealerName} th={th} isMarket={isMarket} anchorId="dealer-identity-m" onCall={handleCall} />

          {/* Report lives down here, not beside the price — rare action. */}
          <div style={{ marginTop:24 }}>
            <ReportListingButton listingId={car?.id} th={th} variant="link" />
          </div>

        </div>


        {/* More from this seller (mobile) — above the "More {brand}" section */}
        {sellerRows && (
          <div className="cdp-mobile-only" style={{ background: th.pageBg, padding:'28px 20px 0' }}>
            {sellerRows}
          </div>
        )}

        {/* M8 — Similar cars */}
        <div ref={simRefMobile} className="cdp-mobile-only">
          {simBuckets && (
            <SimilarCars
              car={car}
              buckets={simBuckets}
              ctaContext={ctaCtx}
              variant="mobile"
              th={th}
              wrapStyle={{ background: th.pageBg, padding: '28px 20px', marginBottom: 80 }}
            />
          )}
        </div>

        {/* ── SECTION 2: Body (desktop only) ──
            Owner, 2026-11-03: buyers come for the CAR, so the photos run the
            full width first (1 big + up to 4 small), then the details, and
            the seller card sits beside the details only. It used to sit
            beside the photo with the price, which put the seller before the
            car. The sticky card stops at the end of the details: the seller
            strips and similar cars below are full width. */}
        <div className="cdp-d-page cdp-desktop-only">
          <div ref={heroRef} className={`cdp-gallery cdp-gallery-n${Math.min(imgCount, 5)}`}>
            {images.slice(0, 5).map((src, i) => (
              <button
                key={i}
                type="button"
                className={`cdp-g-cell${i === 0 ? " cdp-g-main" : ""}`}
                onClick={() => setGridAt(i)}
                aria-label={i === 0 ? `Open photos of ${carTitle}` : `Open photo ${i + 1}`}
              >
                <img
                  src={disp(src, i === 0 ? 1280 : 640)}
                  srcSet={i === 0 ? heroSet(src) : undefined}
                  sizes={i === 0 ? "(max-width: 900px) 100vw, 60vw" : undefined}
                  alt={i === 0 ? carTitle : `${carTitle} photo ${i + 1}`}
                  style={isSeeThroughPhoto(src) ? { background: '#fff', objectFit: 'contain' } : undefined}
                  fetchPriority={i === 0 ? "high" : "auto"}
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  onError={onImgErr(src)}
                />
              </button>
            ))}
            {/* Save / compare / share sit on the photo: the site header has
                none of them on the desktop marketplace. Dealer subdomains keep them in
                their floating header. */}
            {isMarket && (() => {
              const inCmp = car?.id && isInCompare(car.id);
              return (
                <div className="cdp-g-actions">
                  <span className="cdp-g-pill">
                    <HeartButton listingId={car?.id} size={17} idleColor="#0F172A" style={{ padding: 0 }} /> {t('cdp.save')}
                  </span>
                  <button
                    type="button"
                    className={`cdp-g-pill${inCmp ? " cdp-g-pill-on" : ""}`}
                    onClick={() => { if (!car?.id) return; inCmp ? removeFromCompare(car.id) : addToCompare(car.id); }}
                    aria-label={inCmp ? i18n.t('cdp.removeCompare') : i18n.t('cdp.addCompare')}
                  >
                    <ArrowLeftRight size={16} /> {inCmp ? i18n.t('cdp.comparing') : i18n.t('cdp.compare')}
                  </button>
                  <button type="button" className="cdp-g-pill" onClick={handleShare} aria-label={shareCopied ? i18n.t('cdp.linkCopied') : i18n.t('cdp.share')}>
                    {shareCopied ? <Check size={16} /> : <Share2 size={16} />} {shareCopied ? i18n.t('cdp.copied') : i18n.t('cdp.share')}
                  </button>
                </div>
              );
            })()}
            {imgCount > 1 && (
              <button type="button" className="cdp-g-count" onClick={() => setGridAt(0)}>
                <Images size={15} /> {imgCount} photos
              </button>
            )}
          </div>

        <div className="cdp-body-wrap">
          {/* ── LEFT COLUMN: the car ── */}
          <div className="cdp-body-left">
            {/* Title + price on one row, the price on the right. */}
            <div className="cdp-d-titlerow">
              <div style={{ minWidth: 0, flex: 1 }}>
                <h1 className="cdp-d-title" style={{ color: th.text }}>
                  {car.brand} {nameplate}
                </h1>
                {sellerHeadline && (
                  <p style={{ fontSize: 14, lineHeight: 1.45, color: th.textSec, margin: "6px 0 0" }}>{sellerHeadline}</p>
                )}
                <p style={{ fontSize: 13.5, color: th.textSec, margin: "6px 0 0", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  {[car.city, car.state].filter(Boolean).length > 0 && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <MapPin size={13} /> {[car.city, car.state].filter(Boolean).join(", ")}
                    </span>
                  )}
                  {listedDays !== null && <span style={{ color: th.textMuted }}>· Listed {listedDays === 0 ? "today" : `${listedDays}d ago`}</span>}
                </p>
              </div>
              <div className="cdp-d-price">
                {priceHidden ? (
                  <ContactForPriceButton listingId={car.id} />
                ) : (
                <p style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: "clamp(2.2rem,3vw,2.8rem)", color: th.text, lineHeight: 1, margin: 0, fontVariantNumeric: "tabular-nums" }}>{priceOrHidden(shownPrice)}</p>
                )}
                {isHot && (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                    <span style={{ fontSize: 13, color: th.textMuted, textDecoration: "line-through" }}>{fmtPrice(car.original_price)}</span>
                    <span style={{ background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.2)", color: isMarket ? "#b91c1c" : "#f87171", fontSize: 11, padding: "2px 7px", borderRadius: 4, fontWeight: 600, letterSpacing: "0.04em" }}>SAVE {fmtPrice(saving)}</span>
                  </div>
                )}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 10, marginTop: 8, flexWrap: "wrap" }}>
                  {calcMonthly(shownPrice, car) ? <MonthlyLink amount={calcMonthly(shownPrice, car)} th={th} onOpen={() => setCalcOpen(true)} /> : null}
                  {!isOwnListing && !priceHidden && (
                    <AffordabilityCheck
                      carPrice={shownPrice}
                      car={car}
                      carName={carTitle}
                      isLight={isMarket}
                      onTalkToSeller={enquiryClick}
                      talkToSellerLabel={enquiryLabel}
                    />
                  )}
                </div>
                <div style={{ marginTop: 8, display: "flex", justifyContent: "flex-end" }}>
                  <MarketPriceTag car={car} isMarket={isMarket} th={th} />
                </div>
                <OfferPriceLine offer={cardOffer} variantId={newCarVariant?.model_id} price={shownPrice} th={th} align="right" />
              </div>
            </div>
            <VariantChips variants={newCarVariants} current={newCarVariant} onPick={chooseNewCarVariant} th={th} />
          <ColourChips colours={newCarColours} picked={pickedColour} onPick={setColourPick} colourRows={colourRows} th={th} />

            {/* The six facts a buyer checks first, big, on one strip. The full
                list is "Car details" below. */}
            <FactStrip items={factStrip} th={th} />
            {/* Plain "Recon" chip dropped — the icon'd Recon chip in ReconTrust
                below is the single source, so it isn't shown twice in one view.
                Warranty rides in this same row now, next to Docs on File —
                it used to be a full-width strip buried in the sidebar, which
                is exactly the kind of length that pushed the sidebar past a
                glance. */}
            {(isReserved || isHot || hasDocuments || car.warranty_months > 0) && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 24,
                }}
              >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                }}
              >
                {isReserved && (
                  <span
                    style={{
                      background: "rgba(220,38,38,0.08)",
                      border: "1px solid rgba(220,38,38,0.22)",
                      color: "#dc2626",
                      fontSize: "10px",
                      padding: "4px 10px",
                      borderRadius: "5px",
                      letterSpacing: "0.12em",
                      textTransform: "uppercase",
                      fontWeight: 700,
                    }}
                  >
                    {t('cdp.reserved')}
                  </span>
                )}
                {isHot && (
                  <span
                    style={{
                      background: "rgba(220,38,38,0.1)",
                      border: "1px solid rgba(220,38,38,0.28)",
                      color: "#dc2626",
                      fontSize: "10px",
                      padding: "4px 10px",
                      borderRadius: "5px",
                      letterSpacing: "0.12em",
                      textTransform: "uppercase",
                      fontWeight: 700,
                    }}
                  >
                    {t('cdp.hotDeal')}
                  </span>
                )}
                {hasDocuments && (docsVerified ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      background: "rgba(22,163,74,0.08)",
                      border: "1px solid rgba(22,163,74,0.25)",
                      color: isMarket ? "#16a34a" : "#4ade80",
                      fontSize: "10px",
                      padding: "4px 10px",
                      borderRadius: "5px",
                      letterSpacing: "0.12em",
                      textTransform: "uppercase",
                      fontWeight: 700,
                    }}
                  >
                    <BadgeCheck size={11} /> {t('cdp.verifiedDocs')}
                  </span>
                ) : (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      background: "rgba(148,163,184,0.1)",
                      border: "1px solid rgba(148,163,184,0.25)",
                      color: isMarket ? "#475569" : "#94a3b8",
                      fontSize: "10px",
                      padding: "4px 10px",
                      borderRadius: "5px",
                      letterSpacing: "0.12em",
                      textTransform: "uppercase",
                      fontWeight: 700,
                    }}
                  >
                    <FileText size={11} /> {t('cdp.docsOnFile')}
                  </span>
                ))}
              </div>
              <WarrantyBanner car={car} isMarket={isMarket} style={{ marginBottom: 0, flex: "0 1 auto" }} />
              </div>
            )}
            {/* Recon trust signals. The feature chips that sat here are gone
                on desktop: the Features tab below lists every one. */}
            <div style={{ marginBottom: 32 }}>
              <ReconTrust car={car} isMarket={isMarket} />
            </div>

            {/* Description */}
            <h2 className="cdp-d-h2" style={{ color: th.text }}>{t('cdp.aboutThisCar')}</h2>
            <p
              style={{
                fontSize: 14,
                color: th.textMuted,
                lineHeight: 2,
                marginBottom: 40,
                whiteSpace: "pre-wrap",
              }}
            >
              {stripMd(car.specs) ||
                `${car.year} ${car.brand} ${car.model}, ${fmt(car.mileage)} km, ${valLabel('trans', car.transmission)}, ${valLabel('fuel', car.fuel_type)}, ${valLabel('colour', car.colour)}.`}
            </p>

            <CarDetailsList rows={detailRows} th={th} />
            <TyresCard tyres={car.tyres} th={th} />

            {/* Tabbed specs / features / options */}
            {(() => {
              const tabs = [
                ...(Array.isArray(car.included_services) && car.included_services.length > 0
                  ? [{ key: "included", label: i18n.t('cdp.tabWhatYouGet') }]
                  : []),
                ...(parseTags(car.features).length > 0
                  ? [{ key: "features", label: i18n.t('cdp.tabFeatures') }]
                  : []),
                ...(parseTags(car.options).length > 0
                  ? [{ key: "options", label: i18n.t('cdp.tabOptions') }]
                  : []),
              ];
              // Specs moved into "Car details" above; mobile still uses the
              // shared detailTab state, so fall back to the first tab here.
              const curTab = tabs.some((tb) => tb.key === detailTab) ? detailTab : tabs[0]?.key;
              if (!tabs.length && !showConditionMap) return null;
              return (
                <>
                  <div
                    style={{
                      display: "flex",
                      gap: 0,
                      marginBottom: 24,
                      borderBottom: "1px solid rgba(255,255,255,0.06)",
                    }}
                  >
                    {tabs.map((tb) => (
                      <button
                        key={tb.key}
                        onClick={() => setDetailTab(tb.key)}
                        style={{
                          background:
                            curTab === tb.key
                              ? "rgba(220,38,38,0.04)"
                              : "none",
                          border: "none",
                          borderBottom: `2px solid ${curTab === tb.key ? "#dc2626" : "transparent"}`,
                          color: curTab === tb.key ? "#dc2626" : th.textSec,
                          padding: "10px 24px 12px",
                          marginBottom: -1,
                          fontSize: "13px",
                          fontWeight: curTab === tb.key ? 600 : 400,
                          cursor: "pointer",
                          fontFamily: "var(--xd-font-body)",
                          transition: "all .2s",
                          letterSpacing: "0.05em",
                        }}
                      >
                        {tb.label}
                      </button>
                    ))}
                  </div>

                  {curTab === "included" && (
                    <div>
                      <p style={{ fontSize: 12, color: th.textSec, marginBottom: 14, lineHeight: 1.6 }}>
                        {t('cdp.includedFreeWithThisCar')}
                      </p>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {car.included_services.map((svc, i) => {
                          const cfg = getCategoryCfg(svc.category);
                          const CatIcon = cfg.icon;
                          return (
                            <div
                              key={i}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 6,
                                background: `${cfg.color}10`,
                                border: `1px solid ${cfg.color}28`,
                                borderRadius: 8,
                                padding: "6px 13px",
                              }}
                            >
                              <CatIcon size={13} style={{ color: cfg.color, flexShrink: 0 }} />
                              <span style={{ fontSize: 12, color: cfg.color, fontWeight: 600 }}>{svc.name}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {showConditionMap && (
                      <div
                        style={{
                          marginTop: 24,
                          paddingTop: 20,
                          borderTop: `1px solid ${th.border}`,
                        }}
                      >
                        <p
                          style={{
                            fontSize: 10,
                            textTransform: "uppercase",
                            letterSpacing: "0.16em",
                            color: th.textMuted,
                            fontWeight: 700,
                            marginBottom: 14,
                          }}
                        >
                          {t('cdp.conditionReport')}
                        </p>
                        <div
                          style={{
                            background: th.card,
                            border: `1px solid ${th.border}`,
                            borderRadius: 12,
                            padding: "16px 20px",
                          }}
                        >
                          <DamageMap value={damageMarks} readOnly theme={isMarket ? "light" : "dark"} />
                          <p
                            style={{
                              fontSize: 12,
                              color: th.textSec,
                              marginTop: 14,
                              lineHeight: 1.6,
                            }}
                          >
                            {conditionSummary}
                          </p>
                          {conditionDeclaredOn && (
                            <p
                              style={{
                                fontSize: 11,
                                color: th.textMuted,
                                marginTop: 4,
                              }}
                            >
                              Declared by the dealer on {conditionDeclaredOn}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  {curTab === "features" && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                      {parseTags(car.features).map((tag, i) => (
                        <span
                          key={i}
                          style={{
                            padding: "5px 12px",
                            border: "1px solid rgba(255,255,255,0.08)",
                            borderRadius: "6px",
                            fontSize: "12px",
                            color: th.textMuted,
                            background: "rgba(255,255,255,0.02)",
                          }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {curTab === "options" && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                      {parseTags(car.options).map((tag, i) => (
                        <span
                          key={i}
                          style={{
                            padding: "5px 12px",
                            border: "1px solid rgba(255,255,255,0.08)",
                            borderRadius: "6px",
                            fontSize: "12px",
                            color: th.textMuted,
                            background: "rgba(255,255,255,0.02)",
                          }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}

            {car.condition === 'new' && <NewCarListingInfo listingId={car.id} sellerName={salesmanProfile?.full_name} th={th} />}
            {/* VIDEO WALKTHROUGH */}
            {hasWalkthroughVideo(car.video_url) && (
              <div style={{ marginTop: 40, paddingTop: 32, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                <p style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.18em', color: th.textMuted, fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
                  <PlayCircle size={13} style={{ color: '#dc2626' }} /> {t('cdp.watchWalkthrough')}
                </p>
                <CarWalkthroughVideo url={car.video_url} border={`1px solid ${th.border}`} title={`${car.year} ${car.brand} ${car.model} walkthrough`} />
              </div>
            )}

            {/* ── CAR HISTORY — only when there's at least one real signal to show ── */}
            {(car.car_documents?.length > 0 || car.geran_status || car.puspakom_b5_date || car.puspakom_b7_date || car.previous_owners != null || car.warranty_months > 0 || (Array.isArray(car.dealer_perks) && car.dealer_perks.length > 0)) && (
            <div style={{ marginTop: 40, paddingTop: 32, borderTop: `1px solid ${th.borderSec}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
                <Shield size={13} style={{ color: '#dc2626' }} />
                <p style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.18em', color: th.textMuted, fontWeight: 700 }}>{t('cdp.carHistory')}</p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { key: 'registration_card', icon: <CreditCard size={15} />, label: i18n.t('cdp.docGeran'), sub: i18n.t('cdp.docSubJpj'), okColor: '#38bdf8', okBorder: 'rgba(56,189,248,0.3)' },
                  { key: 'puspakom', icon: <ShieldCheck size={15} />, label: i18n.t('cdp.docPuspakom'), sub: i18n.t('cdp.docSubPuspakom'), okColor: '#4ade80', okBorder: 'rgba(34,197,94,0.3)' },
                  { key: 'service_history', icon: <FileText size={15} />, label: i18n.t('cdp.docService'), sub: i18n.t('cdp.docSubService'), okColor: '#60a5fa', okBorder: 'rgba(96,165,250,0.3)' },
                  { key: 'loan_clearance', icon: <BadgeCheck size={15} />, label: i18n.t('cdp.docLoanClearShort'), sub: i18n.t('cdp.docSubLoan'), okColor: '#34d399', okBorder: 'rgba(52,211,153,0.3)' },
                  { key: 'ownership', icon: <Eye size={15} />, label: i18n.t('cdp.docOwnershipDocs'), sub: i18n.t('cdp.docSubOwnership'), okColor: '#fbbf24', okBorder: 'rgba(251,191,36,0.3)' },
                ].map(({ key, icon, label, sub, okColor: baseColor, okBorder: baseBorder }) => {
                  const doc = car.car_documents?.find(d => d.type === key);
                  const isPusp = key === 'puspakom';
                  const b5 = isPusp ? car.puspakom_b5_date : null;
                  const b7 = isPusp ? car.puspakom_b7_date : null;
                  const byDate = isPusp && (b5 || b7);
                  // See the mobile row above — a declared reason keeps the row alive.
                  const geranNote = key === 'registration_card' && !doc ? geranStatusLabel(car.geran_status) : null;
                  const okColor  = accent(geranNote ? '#f59e0b' : baseColor, isMarket);
                  const okBorder = geranNote ? 'rgba(245,158,11,0.3)' : baseBorder;
                  const available = !!doc || byDate || !!geranNote;
                  if (!available) return null;
                  const rk = `d-${key}`;
                  const isOpen = openDocKey === rk;
                  return (
                    <div key={key} style={{ background: th.card, border: `1px solid ${isOpen && available ? okBorder : 'rgba(255,255,255,0.05)'}`, borderRadius: 10, overflow: 'hidden', transition: 'border-color 0.2s' }}>
                      <div onClick={() => available && toggleDoc(rk)} {...(available ? { role: 'button', tabIndex: 0, 'aria-expanded': isOpen, onKeyDown: keyActivate(() => toggleDoc(rk)) } : {})} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', cursor: available ? 'pointer' : 'default' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ color: available ? okColor : th.textMuted }}>{icon}</span>
                          <div>
                            <p style={{ fontSize: 13, color: th.textSec, fontWeight: 500, margin: 0 }}>{label}</p>
                            <p style={{ fontSize: 11, color: th.textMuted, margin: '2px 0 0' }}>{sub}</p>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:11, fontWeight:600, color:available ? okColor : th.textSec, whiteSpace:'nowrap' }}><span aria-hidden="true" style={{ width:6, height:6, borderRadius:'50%', background:'currentColor', flexShrink:0 }} />
                            {doc ? i18n.t('cdp.docAvailable') : byDate ? i18n.t('cdp.datesGiven') : geranNote ? i18n.t('cdp.docNotAvailable') : i18n.t('cdp.notProvided')}
                          </span>
                          {available && <ChevronDown size={15} style={{ color: okColor, transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s', flexShrink: 0 }} />}
                        </div>
                      </div>
                      {isOpen && available && (
                        <div style={{ borderTop: `1px solid ${okBorder}40`, padding: '14px 16px', background: `${okColor}08` }}>
                          {doc ? (
                            <p style={{ fontSize:12, color:okColor, margin:0, lineHeight:1.55 }}>{t('cdp.onFileWithTheSeller')}</p>
                          ) : geranNote ? (
                            <p style={{ fontSize: 12, color: okColor, margin: 0 }}>{geranNote}</p>
                          ) : (
                            <PuspakomDates b5={b5} b7={b7} color={okColor} />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {car.car_documents?.filter(d => !['registration_card','puspakom','service_history','loan_clearance','ownership'].includes(d.type)).map((doc, i) => {
                  const cfg = CDP_DOC_TYPES[doc.type] || CDP_DOC_TYPES.other;
                  const rk = `d-extra-${i}`;
                  const isOpen = openDocKey === rk;
                  return (
                    <div key={rk} style={{ background: th.card, border: `1px solid ${isOpen ? `${cfg.color}50` : 'rgba(255,255,255,0.05)'}`, borderRadius: 10, overflow: 'hidden', transition: 'border-color 0.2s' }}>
                      <div onClick={() => toggleDoc(rk)} role="button" tabIndex={0} aria-expanded={isOpen} onKeyDown={keyActivate(() => toggleDoc(rk))} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', cursor: 'pointer' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <BadgeCheck size={15} style={{ color: cfg.color }} />
                          <p style={{ fontSize: 13, color: th.textSec, fontWeight: 500, margin: 0 }}>{cfg.label}</p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:11, fontWeight:600, color:cfg.color, whiteSpace:'nowrap' }}><span aria-hidden="true" style={{ width:6, height:6, borderRadius:'50%', background:'currentColor', flexShrink:0 }} />{t('cdp.available')}</span>
                          <ChevronDown size={15} style={{ color: cfg.color, transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
                        </div>
                      </div>
                      {isOpen && (
                        <div style={{ borderTop: `1px solid ${cfg.color}30`, padding: '12px 16px', background: `${cfg.color}08` }}>
                          <p style={{ fontSize:12, color:cfg.color, margin:0, lineHeight:1.55 }}>{t('cdp.onFileWithTheSeller')}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
                {car.previous_owners != null && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: th.card, border: `1px solid ${th.borderSec}`, borderRadius: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Star size={15} style={{ color: '#fbbf24' }} />
                    <div>
                      <p style={{ fontSize: 13, color: th.textSec, fontWeight: 500, margin: 0 }}>{t('cdp.previousOwners')}</p>
                      {(car.registration_date || car.local_reg_date) && <p style={{ fontSize: 11, color: th.textMuted, margin: '2px 0 0' }}>{i18n.t('cdp.registeredOn', { date: new Date(car.registration_date || car.local_reg_date).toLocaleDateString('en-MY', { month: 'short', year: 'numeric' }) })}</p>}
                    </div>
                  </div>
                  <span style={{ fontSize: 13, color: th.text, fontWeight: 600 }}>
                    {`${car.previous_owners} owner${car.previous_owners !== 1 ? 's' : ''}`}
                  </span>
                </div>
                )}
                {car.warranty_months > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: th.card, border: `1px solid ${th.borderSec}`, borderRadius: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Shield size={15} style={{ color: accent('#34d399', isMarket) }} />
                    <div>
                      <p style={{ fontSize: 13, color: th.textSec, fontWeight: 500, margin: 0 }}>{t('cdp.warranty')}</p>
                      <p style={{ fontSize: 11, color: th.textMuted, margin: '2px 0 0' }}>{t('cdp.includedWithPurchase')}</p>
                    </div>
                  </div>
                  <span style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:11, fontWeight:600, color:accent('#34d399', isMarket), whiteSpace:'nowrap' }}><span aria-hidden="true" style={{ width:6, height:6, borderRadius:'50%', background:'currentColor', flexShrink:0 }} />
                    {`${car.warranty_months} months`}
                  </span>
                </div>
                )}
                {Array.isArray(car.dealer_perks) && car.dealer_perks.length > 0 && (() => {
                  const PERK_CFG = [
                    { key: 'part_exchange',    label: i18n.t('cdp.chipPartExchange'),      color: '#60a5fa' },
                    { key: 'whatsapp_chat',    label: i18n.t('cdp.chipWhatsAppChat'),      color: '#4ade80' },
                    { key: 'video_walkthrough',label: i18n.t('cdp.chipVideo'),  color: isMarket ? '#dc2626' : '#f87171' },
                    { key: 'warranty_incl',    label: i18n.t('cdp.chipWarranty'),  color: '#34d399' },
                    { key: 'verified_docs',    label: i18n.t('cdp.chipVerifiedDocs'),      color: '#4ade80' },
                    { key: 'book_viewing',     label: i18n.t('cdp.chipBook'),     color: '#60a5fa' },
                  ].filter(p => car.dealer_perks.includes(p.key));
                  if (!PERK_CFG.length) return null;
                  return (
                    <>
                      <div style={{ height: 1, background: th.inputBg, margin: '2px 0' }} />
                      {PERK_CFG.map(({ key, label, color }) => (
                        <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: th.card, border: `1px solid ${th.borderSec}`, borderRadius: 10 }}>
                          <p style={{ fontSize: 13, color: th.textSec, fontWeight: 500, margin: 0 }}>{label}</p>
                          <span style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:11, fontWeight:600, color:accent(color, isMarket), whiteSpace:'nowrap' }}><span aria-hidden="true" style={{ width:6, height:6, borderRadius:'50%', background:'currentColor', flexShrink:0 }} />{t('cdp.available')}</span>
                        </div>
                      ))}
                    </>
                  );
                })()}
              </div>
            </div>
            )}

            {/* ── RUNNING COSTS ── */}
            {(() => {
              const cc = car.engine_cc || 0;
              const roadTax = estimateRoadTax(cc, car.body_type);
              const co2 = car.co2_emissions;
              const insGrp = car.insurance_group ? Number(car.insurance_group) : null;
              // fuel_consumption is km/L (CarForm's "Fuel Economy" field) — the old
              // L/100km math here disagreed with the mobile layout's estimate for
              // the same car and inverted dealer-entered values.
              const { pricePerLiter: petrolPrice, fuelLabel, consumption, totalCost: totalFuelCost } = estimateFuelCost(cc, car.fuel_consumption, fuelDist);
              return (
                <div style={{ marginTop: 40, paddingTop: 32, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                  <p style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.18em', color: th.textMuted, fontWeight: 700, marginBottom: 24 }}>{t('cdp.runningCosts')}</p>
                  {roadTax && (
                    <div style={{ marginBottom: 24, padding: '16px 18px', background: th.card, border: `1px solid ${th.borderSec}`, borderRadius: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span style={{ fontSize: 13, color: th.textSec }}>Road Tax (estimated)</span>
                        <span style={{ fontSize: 15, color: th.text, fontWeight: 600 }}>RM {fmt(roadTax)} / year</span>
                      </div>
                      <p style={{ fontSize: 11, color: th.textMuted, margin: 0 }}>{i18n.t('cdp.jpjRate', { cc: fmt(cc) })}</p>
                    </div>
                  )}
                  {co2 && (
                    <div style={{ marginBottom: 24 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <span style={{ fontSize: 13, color: th.textSec }}>{t('cdp.coEmissions')}</span>
                        <span style={{ fontSize: 15, color: th.text, fontWeight: 600 }}>{co2} g/km</span>
                      </div>
                      <div style={{ display: 'flex', gap: 2, height: 10, borderRadius: 6, overflow: 'hidden' }}>
                        {[
                          { limit: 100, color: '#22c55e' },
                          { limit: 130, color: '#86efac' },
                          { limit: 150, color: '#fde047' },
                          { limit: 170, color: '#fb923c' },
                          { limit: 200, color: '#ef4444' },
                          { limit: 999, color: '#991b1b' },
                        ].map((band, i) => {
                          const prevLimit = [0,100,130,150,170,200][i];
                          const isActive = co2 > prevLimit && co2 <= band.limit;
                          return <div key={i} style={{ flex: 1, background: isActive ? band.color : `${band.color}25`, borderRadius: i === 0 ? '6px 0 0 6px' : i === 5 ? '0 6px 6px 0' : 0 }} />;
                        })}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: th.textMuted, marginTop: 5 }}>
                        <span>0</span><span>100</span><span>130</span><span>150</span><span>170</span><span>200+</span>
                      </div>
                    </div>
                  )}
                  {insGrp && (
                    <div style={{ marginBottom: 24 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <span style={{ fontSize: 13, color: th.textSec }}>{t('cdp.insuranceGroup')}</span>
                        <span style={{ fontSize: 15, color: th.text, fontWeight: 600 }}>{insGrp} / 26</span>
                      </div>
                      <div style={{ background: th.inputBg, borderRadius: 6, height: 8, overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(100, (insGrp / 26) * 100)}%`, height: '100%', background: `hsl(${Math.round(120 - (insGrp / 26) * 120)}, 75%, 50%)`, borderRadius: 6 }} />
                      </div>
                      <p style={{ fontSize: 11, color: th.textMuted, marginTop: 5 }}>
                        {insGrp <= 8 ? i18n.t('cdp.insLow') : insGrp <= 16 ? i18n.t('cdp.insMid') : i18n.t('cdp.insHigh')}
                      </p>
                    </div>
                  )}
                  <div style={{ background: th.card, border: `1px solid ${th.borderSec}`, borderRadius: 12, padding: '18px 20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontSize: 13, color: th.textSec }}>{t('cdp.rangeCalculator')}</span>
                      <span style={{ fontSize: 10, color: th.textMuted }}>{fuelLabel} @ RM {petrolPrice}/L</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 14 }}>
                      <span style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: '2rem', color: th.text, lineHeight: 1 }}>RM {totalFuelCost}</span>
                      <span style={{ fontSize: 12, color: th.textMuted }}>for {fuelDist} km</span>
                    </div>
                    <input type="range" min={10} max={1000} step={10} value={fuelDist}
                      onChange={e => setFuelDist(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#dc2626', cursor: 'pointer' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: th.textMuted, marginTop: 4 }}>
                      <span>10 km</span><span>500 km</span><span>1,000 km</span>
                    </div>
                    <p style={{ fontSize: 11, color: th.textMuted, marginTop: 10 }}>
                      {car.fuel_consumption ? `${car.fuel_consumption} km/L (manufacturer figure)` : `~${consumption} km/L estimated from engine size`}
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* ── LOCATION ── */}
            {(car.city || car.state) && (
              <div style={{ marginTop: 40, paddingTop: 32, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                <p style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.18em', color: th.textMuted, fontWeight: 700, marginBottom: 16 }}>{t('cdp.location')}</p>
                <div style={{ background: th.card, border: `1px solid ${th.borderSec}`, borderRadius: 12, padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                  <div>
                    <p style={{ fontSize: 16, color: th.text, fontWeight: 600, margin: '0 0 4px' }}>{[car.city, car.state].filter(Boolean).join(', ')}</p>
                    <p style={{ fontSize: 12, color: th.textMuted, margin: 0 }}>Malaysia · {dealerName}</p>
                  </div>
                  <a href={`https://www.google.com/maps/search/${encodeURIComponent([car.city, car.state, 'Malaysia'].filter(Boolean).join(', '))}`}
                    target="_blank" rel="noopener noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: th.inputBg, border: `1px solid ${th.inputBorder}`, borderRadius: 8, padding: '8px 14px', fontSize: 12, color: th.textSec, textDecoration: 'none', flexShrink: 0, letterSpacing: '0.03em' }}>
                    <Eye size={13} /> {t('cdp.viewOnMap')}
                  </a>
                </div>
                <p style={{ fontSize: 11, color: th.textMuted, marginTop: 8 }}>{t('cdp.approximateAreaOnlyConfirmAddress')}</p>
              </div>
            )}

            {/* ── ABOUT THIS DEALER (desktop) ── */}
            <DealerIdentity dealer={dealer} dealerName={dealerName} th={th} isMarket={isMarket} anchorId="dealer-identity-d" onCall={handleCall} />

            {/* ── REVIEWS + Q&A, one section (desktop) ── */}
            <SellerFeedback dealerId={car.dealer_id} listingId={car.id} sellerName={dealerName} th={th} anchorId="reviews-d" onSummary={handleReviewSummary} />

            {/* Report lives down here, not beside the price — rare action. */}
            <div style={{ marginTop: 24 }}>
              <ReportListingButton listingId={car?.id} th={th} variant="link" />
            </div>

            {/* BOOKING ANCHOR */}
            <div ref={bookingRef} id="booking-form" style={{ marginTop: 56 }} />

          </div>{/* end left column */}

          {/* ── RIGHT: the seller card. Sticky, but only beside the details
              (its grid ends before the full-width strips below). The price
              moved to the title row: said once, next to the car. ── */}
          <div className="cdp-sidebar" style={{ width: 360, flexShrink: 0, position: 'sticky', top: isMarket ? 'calc(var(--mh-h, 0px) + 16px)' : 76, maxHeight: isMarket ? 'calc(100vh - var(--mh-h, 0px) - 32px)' : 'calc(100vh - 92px)', overflowY: 'auto', scrollbarWidth: 'none', background: isMarket ? '#ffffff' : 'linear-gradient(160deg, #09111f 0%, #0a1220 100%)', border: `1px solid ${isMarket ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.07)'}`, borderRadius: 16, padding: '28px 24px' }}>
            {/* SELLER — first, as the card's heading */}
            {(() => {
              const isAgent = car.seller_role === 'salesman' || !!salesmanProfile;
              const displayName = isAgent ? (salesmanProfile?.full_name || i18n.t('cdp.agentWord')) : (dealer ? dealerName : i18n.t('cdp.sellerWord'));
              const avatarSrc = isAgent ? salesmanProfile?.avatar_url : (dealer?.avatar_url || dealer?.site_logo_url);
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {avatarSrc
                    ? <img src={avatarSrc} alt={displayName} style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                    : <div style={{ width: 36, height: 36, borderRadius: '50%', background: isAgent ? '#1d4ed8' : '#111e2e', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: '#fff', border: `1px solid ${th.border}` }}>
                        {displayName[0]?.toUpperCase()}
                      </div>
                  }
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 13.5, color: th.text, fontWeight: 600, margin: '0 0 1px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</p>
                    {isAgent && salesmanProfile?.job_title && <p style={{ fontSize: 12, color: th.textSec, margin: '0 0 1px' }}>{salesmanProfile.job_title}</p>}
                    <p style={{ fontSize: 12, color: th.textSec, margin: 0 }}>
                      <SellerTypeLine isAgent={isAgent} sellerType={car.seller_type} salesmanProfile={salesmanProfile} dealer={dealer} th={th} isMarket={isMarket} anchorId="dealer-identity-d" />
                    </p>
                  </div>
                  {sellerPageUrl && !isSubdomain() && (
                    <a
                      href={sellerPageUrl}
                      target="_blank" rel="noopener noreferrer"
                      aria-label={`${displayName} showroom`}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: th.text, fontWeight: 600, textDecoration: 'none', flexShrink: 0, padding: '7px 10px', borderRadius: 8, border: `1px solid ${th.inputBorder}` }}
                    >
                      {t('cdp.showroom')} <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              );
            })()}
            <SellerFacts rows={sellerFactRows} th={th} review={reviewSummary} reviewFloor={REVIEW_FLOOR} reviewAnchor="reviews-d" />
            <div style={{ height: 1, background: th.border, margin: '18px 0' }} />
            {/* CTA BUTTONS — one red primary; Contact is the outlined second. */}
            {!isOwnListing && (
            <button
              className="xd-crimson-fill"
              onClick={handleBookingClick}
              style={{ width: '100%', background: '#dc2626', color: 'white', border: 'none', borderRadius: 10, padding: 14, fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: "var(--xd-font-body)", letterSpacing: '0.02em', boxShadow: '0 1px 2px rgba(15,23,42,0.08)', transition: 'background .15s' }}
              onPointerEnter={e => { if (e.pointerType !== 'mouse') return; e.currentTarget.style.background = '#b91c1c'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#dc2626'; }}>
              {t('cdp.bookAViewing')}
            </button>
            )}
            {/* RAPTOR-6 — same single Contact button as the mobile bar. Both
                must stay in step or the two layouts drift. */}
            <div style={{ marginTop: 10 }}>
              <BuyerChat listingId={car.id} isLight={isMarket} variant="outline"
                carName={[car.year, car.brand, car.model].filter(Boolean).join(' ')}
                sellerName={repFirstName ? `Chat with ${repFirstName}` : null}
                onWhatsApp={enquiryClick} whatsappLabel={enquiryLabel}
                onCall={handleCall} callLoading={callLoading} showCall={hasContact} />
            </div>

            <div style={{ marginTop: 16 }}>
              <PriceIncludes car={car} seller={seller} th={th} />
              <DepositTerms amount={car.deposit_amount} seller={seller} th={th} isMarket={isMarket} />
            </div>
          </div>{/* end sidebar */}
        </div>{/* end body wrap */}

        {/* Full width below the details: the sticky seller card has
            stopped by here. */}
        <div className="cdp-d-after">
          {/* MORE FROM THIS SELLER — above the "More {brand}" section */}
          {sellerRows && (
            <div style={{ marginTop: 64, background: th.card2, border: `1px solid ${th.borderSec}`, borderRadius: 16, padding: '32px 28px' }}>
              {sellerRows}
            </div>
          )}

          {/* SIMILAR CARS */}
          <div ref={simRefDesktop}>
            {simBuckets && (
              <SimilarCars
                car={car}
                buckets={simBuckets}
                ctaContext={ctaCtx}
                th={th}
                wrapStyle={{ marginTop: 64, padding: '8px 0' }}
              />
            )}
          </div>
        </div>
        </div>{/* end cdp-d-page */}

        {/* ── calculator modal ── */}
        {calcOpen && (
          <div onClick={e => { if (e.target === e.currentTarget) setCalcOpen(false); }}
            style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, fontFamily: "var(--xd-font-body)" }}>
            <div style={{ width: '100%', maxWidth: 860, background: th.card, border: `1px solid ${th.border}`, borderRadius: 20, overflow: 'hidden' }}>
              <div style={{ padding: '18px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <p style={{ color: th.text, fontWeight: 700, fontSize: 14, margin: '0 0 2px', letterSpacing: '0.02em' }}>Financing &amp; Cost Calculator</p>
                  <p style={{ color: th.textMuted, fontSize: 12, margin: 0 }}>{carTitle}</p>
                </div>
                <button onClick={() => setCalcOpen(false)}
                  style={{ background: th.inputBg, border: `1px solid ${th.border}`, borderRadius: '50%', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: th.textMuted, transition: 'background-color 200ms var(--xd-ease-out), border-color 200ms var(--xd-ease-out), color 200ms var(--xd-ease-out), box-shadow 200ms var(--xd-ease-out), transform 200ms var(--xd-ease-out), opacity 200ms var(--xd-ease-out)' }}>
                  <X size={16} />
                </button>
              </div>
              <div style={{ maxHeight: '80vh', overflowY: 'auto', padding: '20px 24px' }}>
                <FinancingCalculator
                  initialPrice={shownPrice}
                  initialRate={defaultEir(car)}
                  engineCc={car.engine_cc}
                  bodyType={car.body_type}
                  carName={carTitle}
                  carYear={car.year ? String(car.year) : ''}
                  carColor={car.colour || ''}
                  carImage={car.images?.length ? car.images[0] : null}
                  light={isMarket}
                  dealer={dealer}
                  salesman={salesmanProfile}
                  sellerPageUrl={sellerPageUrl}
                  resolveFromSession={false}
                />
              </div>
            </div>
          </div>
        )}

        {/* ── all photos (desktop) — the lightbox opens on top of it ── */}
        {gridAt !== null && (
          <PhotoGallerySheet
            images={images}
            title={carTitle}
            price={priceOrHidden(shownPrice)}
            startIdx={gridAt}
            photoSrc={disp}
            onImgError={onImgErr}
            onOpenPhoto={(i) => { if (i !== activeIdx) go(i, i > activeIdx ? "next" : "prev"); setLbOpen(true); }}
            onClose={() => setGridAt(null)}
            lightboxOpen={lbOpen}
            save={<HeartButton listingId={car?.id} size={17} idleColor={isMarket ? "#0F172A" : "#fff"} style={{ padding: 0 }} />}
            onShare={handleShare}
            tyres={car?.tyres}
            shareCopied={shareCopied}
            onBook={isOwnListing ? null : () => { setGridAt(null); handleBookingClick(); }}
            light={isMarket}
          />
        )}

        {/* ── lightbox ── */}
        {lbOpen && (
          <div className="cdp-lb-overlay"
            onClick={e => { if (e.target === e.currentTarget) closeLb(); }}
            onMouseMove={lbMouseMove} onMouseUp={lbMouseUp} onMouseLeave={lbMouseUp}>
            <button className="cdp-lb-close" onClick={closeLb} aria-label={t('cdp.close')}><X size={18} /></button>
            {imgCount > 1 && <span className="cdp-lb-counter">{activeIdx + 1} / {imgCount}{shotIdOf(images[activeIdx]) ? ` · ${t(`cdp.shot.${shotIdOf(images[activeIdx])}`)}` : ""}</span>}
            {imgCount > 1 && (
              <>
                <button className="cdp-lb-arrow cdp-lb-arrow-l" onClick={() => go(prevIdx, 'prev')} aria-label={t('cdp.previous')}><ChevronLeft size={22} /></button>
                <button className="cdp-lb-arrow cdp-lb-arrow-r" onClick={() => go(nextIdx, 'next')} aria-label={t('cdp.next')}><ChevronRight size={22} /></button>
              </>
            )}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', cursor: lbZoom > 1 ? (lbDrag.current.active ? 'grabbing' : 'grab') : 'default', overflow: 'hidden' }}
              onMouseDown={lbMouseDown} onWheel={lbWheel} onTouchStart={lbTouchStart} onTouchEnd={lbTouchEnd}>
              {/* Was the raw storage file (up to 3.9MB per swipe). Resized WebP
                  like every other photo; key resets the fallback flag per photo. */}
              <img key={activeIdx} className="cdp-lb-img" src={disp(images[activeIdx], 1600)} alt={carTitle} draggable={false}
                style={{ ...(isSeeThroughPhoto(images[activeIdx]) ? { background: '#fff' } : null), transform: `translate(${lbPan.x}px,${lbPan.y}px) scale(${lbZoom})`, transformOrigin: 'center center', transition: lbDrag.current.active ? 'none' : 'transform 0.08s ease' }}
                onError={e => {
                  const el = e.currentTarget;
                  if (!el.dataset.fb && images[activeIdx]) { el.dataset.fb = '1'; el.src = images[activeIdx]; }
                  else if (el.dataset.fb !== 'done') { el.dataset.fb = 'done'; el.src = '/placeholder-car.jpg'; }
                }}
              />
            </div>
            <div className="cdp-lb-zoom-bar">
              <button className="cdp-lb-zoom-btn" onClick={() => { setLbZoom(z => Math.max(0.5, z - 0.25)); setLbPan({ x: 0, y: 0 }); }} aria-label={t('cdp.zoomOut')}><ZoomOut size={16} /></button>
              <span className="cdp-lb-zoom-label">{Math.round(lbZoom * 100)}%</span>
              <button className="cdp-lb-zoom-btn" onClick={() => setLbZoom(z => Math.min(5, z + 0.25))} aria-label={t('cdp.zoomIn')}><ZoomIn size={16} /></button>
              <div style={{ width: 1, height: 14, background: 'rgba(255,255,255,0.15)', margin: '0 2px' }} />
              <button className="cdp-lb-zoom-btn" onClick={() => { setLbZoom(1); setLbPan({ x: 0, y: 0 }); }}
                style={{ fontSize: 11, fontFamily: "var(--xd-font-body)", color: 'rgba(255,255,255,0.5)', letterSpacing: '0.05em' }}>{t('cdp.reset')}</button>
            </div>
          </div>
        )}

      </div>

      {/* The car page is the one a buyer lands on from Google and it had no
          footer at all — no way back into the marketplace, no internal links
          out of the highest-value page on the site. MarketplaceFooter renders
          null on a dealer subdomain, so storefront car pages are unchanged.
          cdp-root's own 74px bottom padding does not cover anything after it,
          so the footer needs its own clearance for the fixed mobile bar. */}
      <div className="cdp-footer-slot">
        <MarketplaceFooter />
      </div>

      {/* ── mobile sticky bar ── */}
      <div className="cdp-mobile-bar">
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:2, padding:'0 4px', flexShrink:0 }}>
          <HeartButton listingId={car?.id} size={20} style={isMarket ? { color: 'rgba(0,0,0,0.5)' } : undefined} />
          <span style={{ fontSize:9, color: isMarket ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.35)', fontFamily:"var(--xd-font-body)" }}>{t('cdp.save')}</span>
        </div>
        {/* Compare moved up beside the calculator in the title strip so it isn't
            missed; kept out of this bar to avoid duplicating it. */}
        {/* RAPTOR-6 — same one Contact sheet as the CTA card above (WhatsApp /
            in-app chat / call), not a bare WhatsApp deep link. */}
        <div className="cdp-mobile-bar-contact">
          <BuyerChat listingId={car.id} isLight={isMarket}
            carName={[car.year, car.brand, car.model].filter(Boolean).join(' ')}
            sellerName={repFirstName ? `Chat with ${repFirstName}` : null}
            onWhatsApp={enquiryClick} whatsappLabel={enquiryLabel}
            onCall={handleCall} callLoading={callLoading} showCall={hasContact} />
        </div>
        {!isOwnListing && (
        <button className="cdp-mobile-bar-book xd-crimson-fill" onClick={handleBookingClick}>{t('cdp.bookAViewing')}</button>
        )}
      </div>

      {/* ── reserved popup ── */}
      {showReservedPopup && (
        <div
          style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.78)', backdropFilter:'blur(10px)', WebkitBackdropFilter:'blur(10px)', zIndex:200, display:'flex', alignItems:'flex-end', justifyContent:'center' }}
          onClick={e => { if (e.target === e.currentTarget) setShowReservedPopup(false); }}
        >
          <div style={{ background: th.card, width:'100%', maxWidth:480, borderRadius:'20px 20px 0 0', padding:'28px 28px 40px', boxShadow:'0 -12px 60px rgba(0,0,0,0.5)' }}>
            <div style={{ height:3, background:'linear-gradient(to right,#fbbf24,#f59e0b)', borderRadius:'20px 20px 0 0', margin:'-28px -28px 24px' }} />
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:16 }}>
              <div>
                <p style={{ fontSize:10, letterSpacing:'0.18em', textTransform:'uppercase', color:'#fbbf24', fontWeight:700, margin:'0 0 4px', fontFamily:"var(--xd-font-body)" }}>{t('cdp.statusUpdate')}</p>
                <h2 style={{ fontSize:'1.8rem', fontFamily:"'Bebas Neue',sans-serif", letterSpacing:'0.06em', color: th.text, margin:0, lineHeight:1 }}>{t('cdp.carReserved')}</h2>
              </div>
              <button onClick={() => setShowReservedPopup(false)} style={{ background:'none', border:'none', cursor:'pointer', color: th.textMuted, padding:4 }}>
                <X size={20} />
              </button>
            </div>
            <p style={{ fontSize:14, color: th.textSec, lineHeight:1.6, margin:'0 0 24px', fontFamily:"var(--xd-font-body)" }}>
              {t('cdp.thisCarIsCurrentlyReserved')}
            </p>
            <button
              onClick={() => { setShowReservedPopup(false); handleWhatsApp(); }}
              style={{ width:'100%', background:'#16a34a', color:'#fff', border:'none', borderRadius:10, padding:'14px', fontWeight:700, fontSize:14, cursor:'pointer', fontFamily:"var(--xd-font-body)", letterSpacing:'0.02em' }}
            >
              {t('cdp.whatsappSeller')}
            </button>
          </div>
        </div>
      )}

      {/* Proof-of-human for the WhatsApp enquiry: invisible unless Cloudflare wants a challenge. */}
      {car && <Turnstile onToken={setEnquiryToken} action="enquiry" className="cdp-enq-turnstile" />}

      {/* ── booking modal ── */}
      {showBookingModal && (
        <>
          <style>{`
            .cdp-bk-overlay { display:flex; align-items:flex-end; justify-content:center; padding:0; }
            .cdp-bk-card { border-radius:20px 20px 0 0; }
            .cdp-bk-top-bar { border-radius:20px 20px 0 0; }
            @media (min-width:640px) {
              .cdp-bk-overlay { align-items:center; padding:24px; }
              .cdp-bk-card { border-radius:20px !important; }
              .cdp-bk-top-bar { border-radius:20px 20px 0 0 !important; }
            }
          `}</style>
          <div
            className="cdp-bk-overlay"
            style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.78)', backdropFilter:'blur(10px)', WebkitBackdropFilter:'blur(10px)', zIndex:200, display:'flex' }}
            onClick={e => { if (e.target === e.currentTarget) { setShowBookingModal(false); } }}
          >
            <div
              className="cdp-bk-card"
              style={{ background: th.card, width:'100%', maxWidth:500, maxHeight:'92vh', overflowY:'auto', position:'relative', boxShadow:'0 -12px 60px rgba(0,0,0,0.5)' }}
            >
              {/* red accent bar */}
              <div className="cdp-bk-top-bar" style={{ height:3, background:'linear-gradient(to right,#dc2626,#b91c1c)', flexShrink:0 }} />

              {/* header */}
              <div style={{ padding:'24px 28px 0', display:'flex', alignItems:'flex-start', justifyContent:'space-between' }}>
                <div>
                  <p style={{ fontSize:10, letterSpacing:'0.18em', textTransform:'uppercase', color:'#dc2626', fontWeight:700, margin:0, fontFamily:"var(--xd-font-body)" }}>{t('cdp.scheduleAVisit')}</p>
                  <h2 style={{ fontSize:'2.1rem', fontFamily:"'Bebas Neue',sans-serif", letterSpacing:'0.06em', color:th.text, margin:'4px 0 3px', lineHeight:1 }}>{t('cdp.bookAViewing')}</h2>
                  <p style={{ fontSize:12, color:th.textMuted, margin:0, fontFamily:"var(--xd-font-body)" }}>{car?.year} {car?.brand} {car?.model}</p>
                </div>
                <button
                  onClick={() => setShowBookingModal(false)}
                  style={{ background:'none', border:'none', cursor:'pointer', padding:'4px', color:th.textMuted, display:'flex', alignItems:'center', marginTop:2, flexShrink:0 }}
                >
                  <X size={20} />
                </button>
              </div>

              {booked ? (
                <div style={{ padding:'44px 28px 36px', textAlign:'center' }}>
                  <div style={{ width:60, height:60, borderRadius:'50%', background:'rgba(34,197,94,0.08)', border:'1px solid rgba(34,197,94,0.2)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 20px' }}>
                    <Check size={26} color="#4ade80" strokeWidth={2.5} />
                  </div>
                  <h3 style={{ fontSize:18, fontWeight:700, color:th.text, margin:'0 0 8px', fontFamily:"var(--xd-font-body)" }}>{t('cdp.viewingRequested')}</h3>
                  <p style={{ fontSize:13, color:th.textMuted, margin:'0 0 4px', fontFamily:"var(--xd-font-body)" }}>{t('cdp.yourSlotIsHeldPending')}</p>
                  <p style={{ fontSize:13, color:th.textMuted, margin:'0 0 32px', fontFamily:"var(--xd-font-body)" }}>{t('cdp.theyLlConfirmOnWhatsapp')}</p>
                  <button
                    onClick={() => setShowBookingModal(false)}
                    style={{ background:'#dc2626', color:'white', border:'none', borderRadius:10, padding:'12px 36px', fontWeight:700, fontSize:14, cursor:'pointer', fontFamily:"var(--xd-font-body)", letterSpacing:'0.02em' }}
                  >
                    {t('cdp.done')}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleBook} noValidate style={{ padding:'20px 28px 32px' }}>
                  {/* noValidate: the browser's own bubble cannot catch the "+60"
                      prefix sitting in an untouched phone field, and it fires
                      before handleBook, so two validators would disagree. */}
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:0 }}>
                    <div style={{ minWidth:0 }}>
                      <input id="cdp-bk-name" type="text" placeholder={t('cdp.yourName')} aria-label={t('cdp.yourName')} required
                        aria-invalid={!!bookErrors.name}
                        aria-describedby={bookErrors.name ? 'cdp-bk-name-err' : undefined}
                        value={form.name}
                        onChange={e => { setForm(f => ({...f, name: e.target.value})); clearBookError('name'); }}
                        onFocus={() => setFocused('bk_name')} onBlur={() => setFocused(null)}
                        style={bkStyle('name', 'bk_name')} />
                      <FieldError id="cdp-bk-name-err" msg={bookErrors.name} th={th} />
                    </div>
                    <div style={{ minWidth:0 }}>
                      <PhoneInput id="cdp-bk-phone" aria-label={t('cdp.phoneNumber')} required
                        aria-describedby={bookErrors.phone ? 'cdp-bk-phone-err' : undefined}
                        value={form.phone}
                        onChange={v => { setForm(f => ({...f, phone: v})); clearBookError('phone'); }}
                        onFocus={() => setFocused('bk_phone')} onBlur={() => setFocused(null)}
                        style={bkStyle('phone', 'bk_phone')}
                        prefixStyle={{ padding: '0 4px 0 0' }}
                        inputStyle={{ padding: 0 }} />
                      <FieldError id="cdp-bk-phone-err" msg={bookErrors.phone} th={th} />
                    </div>
                  </div>
                  <div id="cdp-bk-slot" style={{ margin:'4px 0 8px' }}>
                    <BookingCalendar
                      carId={car.id}
                      refSlug={getRef() || null}
                      th={th}
                      isMarket={isMarket}
                      value={{ date: form.date, time: form.time }}
                      onChange={({ date, time }) => { setForm(f => ({ ...f, date, time })); clearBookError('slot'); }}
                    />
                    <FieldError id="cdp-bk-slot-err" msg={bookErrors.slot} th={th} />
                  </div>
                  <Select id="cdp-bk-timeline" aria-label={t('cdp.whenAreYouLookingTo')} required
                    aria-invalid={!!bookErrors.timeline}
                    aria-describedby={bookErrors.timeline ? 'cdp-bk-timeline-err' : undefined}
                    value={form.timeline}
                    onChange={e => { setForm(f => ({...f, timeline: e.target.value})); clearBookError('timeline'); }}
                    onFocus={() => setFocused('bk_timeline')} onBlur={() => setFocused(null)}
                    style={bkStyle('timeline', 'bk_timeline', { cursor:'pointer', width:'100%' })}>
                    <option value="" style={{ background: th.card }}>{t('cdp.whenAreYouLookingTo')}</option>
                    {BUYING_INTENT.map(o => (
                      <option key={o.v} value={o.v} style={{ background: th.card }}>{o.l}</option>
                    ))}
                  </Select>
                  <FieldError id="cdp-bk-timeline-err" msg={bookErrors.timeline} th={th} />
                  <Select aria-label={t('cdp.yourState')} value={form.state}
                    onChange={e => setForm(f => ({...f, state: e.target.value}))}
                    onFocus={() => setFocused('bk_state')} onBlur={() => setFocused(null)}
                    style={{ ...inputStyle(focusedField === 'bk_state', th), cursor:'pointer', width:'100%' }}>
                    <option value="" style={{ background: th.card }}>Your state (optional)</option>
                    {['Johor','Kedah','Kelantan','Kuala Lumpur','Labuan','Melaka','Negeri Sembilan','Pahang','Penang','Perak','Perlis','Putrajaya','Sabah','Sarawak','Selangor','Terengganu'].map(s => (
                      <option key={s} value={s} style={{ background: th.card }}>{s}</option>
                    ))}
                  </Select>
                  <textarea placeholder={i18n.t('cdp.notesOptional')} aria-label={i18n.t('cdp.notesOptional')} rows={2} value={form.notes}
                    onChange={e => setForm(f => ({...f, notes: e.target.value}))}
                    onFocus={() => setFocused('bk_notes')} onBlur={() => setFocused(null)}
                    style={{ ...inputStyle(focusedField === 'bk_notes', th), resize:'none', width:'100%' }} />

                  {/* consent */}
                  <div id="cdp-bk-consent" style={{ borderTop:`1px solid ${th.border}`, paddingTop:16, marginTop:4, marginBottom:16 }}>
                    <label
                      onClick={() => { setBookingConsent(c => ({...c, appear: !c.appear})); clearBookError('consent'); }}
                      role="checkbox" aria-checked={bookingConsent.appear} tabIndex={0}
                      onKeyDown={keyActivate(() => { setBookingConsent(c => ({...c, appear: !c.appear})); clearBookError('consent'); })}
                      style={{ display:'flex', alignItems:'flex-start', gap:10, cursor:'pointer', marginBottom:12, userSelect:'none' }}
                    >
                      <div style={{ width:18, height:18, borderRadius:4, border: bookingConsent.appear ? '2px solid #dc2626' : `2px solid ${bookErrors.consent ? th.errText : th.inputBorder}`, background: bookingConsent.appear ? '#dc2626' : 'transparent', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', marginTop:1, transition:'background-color 150ms var(--xd-ease-out), border-color 150ms var(--xd-ease-out), color 150ms var(--xd-ease-out), box-shadow 150ms var(--xd-ease-out), transform 150ms var(--xd-ease-out), opacity 150ms var(--xd-ease-out)' }}>
                        {bookingConsent.appear && <Check size={11} color="white" strokeWidth={3} />}
                      </div>
                      <span style={{ fontSize:12, color:th.textSec, fontFamily:"var(--xd-font-body)", lineHeight:1.5 }}>
                        {t('cdp.thisIsARealCommitment')}
                      </span>
                    </label>
                    <label
                      onClick={() => { setBookingConsent(c => ({...c, whatsapp: !c.whatsapp})); clearBookError('consent'); }}
                      role="checkbox" aria-checked={bookingConsent.whatsapp} tabIndex={0}
                      onKeyDown={keyActivate(() => { setBookingConsent(c => ({...c, whatsapp: !c.whatsapp})); clearBookError('consent'); })}
                      style={{ display:'flex', alignItems:'flex-start', gap:10, cursor:'pointer', userSelect:'none' }}
                    >
                      <div style={{ width:18, height:18, borderRadius:4, border: bookingConsent.whatsapp ? '2px solid #dc2626' : `2px solid ${bookErrors.consent ? th.errText : th.inputBorder}`, background: bookingConsent.whatsapp ? '#dc2626' : 'transparent', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', marginTop:1, transition:'background-color 150ms var(--xd-ease-out), border-color 150ms var(--xd-ease-out), color 150ms var(--xd-ease-out), box-shadow 150ms var(--xd-ease-out), transform 150ms var(--xd-ease-out), opacity 150ms var(--xd-ease-out)' }}>
                        {bookingConsent.whatsapp && <Check size={11} color="white" strokeWidth={3} />}
                      </div>
                      <span style={{ fontSize:12, color:th.textSec, fontFamily:"var(--xd-font-body)", lineHeight:1.5 }}>
                        {t('cdp.iAgreeToReceiveA')}
                      </span>
                    </label>
                    <div style={{ marginTop: bookErrors.consent ? 10 : 0 }}>
                      <FieldError id="cdp-bk-consent-err" msg={bookErrors.consent} th={th} />
                    </div>
                  </div>

                  <p style={{ fontSize:11, color:th.textMuted, lineHeight:1.5, marginBottom:10 }}>
                    {t('cdp.byContinuingYouAgreeTo')} <button type="button" onClick={() => setLegalDoc('privacy')} style={{ background: 'none', border: 'none', padding: 0, color: '#dc2626', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>{t('cdp.privacyPolicy')}</button> {t('cdp.andToBeingContactedAbout2')}
                  </p>

                  {/* Enabled unless a request is already in flight: tapping it is
                      how the buyer finds out what is still missing. */}
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      width:'100%',
                      background:'#dc2626',
                      color:'white',
                      border:'none',
                      borderTop:'2px solid #b91c1c',
                      borderRadius:10,
                      padding:'14px',
                      fontWeight:700,
                      fontSize:14,
                      cursor: submitting ? 'not-allowed' : 'pointer',
                      opacity: submitting ? 0.6 : 1,
                      fontFamily:"var(--xd-font-body)",
                      letterSpacing:'0.02em',
                      transition:'background-color 200ms var(--xd-ease-out), border-color 200ms var(--xd-ease-out), color 200ms var(--xd-ease-out), box-shadow 200ms var(--xd-ease-out), transform 200ms var(--xd-ease-out), opacity 200ms var(--xd-ease-out)',
                      boxShadow:'0 4px 20px rgba(220,38,38,0.25)',
                    }}
                  >
                    {submitting ? i18n.t('cdp.sendingReq') : (!form.date || !form.time) ? i18n.t('cdp.pickDateTime') : i18n.t('cdp.requestViewing')}
                  </button>
                  {sendSlow && (
                    <p role="status" style={{ fontSize:12, color:th.textMuted, textAlign:'center', margin:'10px 0 0', lineHeight:1.5 }}>
                      {t('cdp.stillSendingTheConnectionIs')}
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>
        </>
      )}

      <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />
    </>
  );
}
                 
