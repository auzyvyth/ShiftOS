import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n/config';
import { valLabel } from '../utils/valLabel';
import { useMarketplaceTracking } from '../hooks/useMarketplaceTracking';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { X, Share2, Check, Flame, Trophy, Plus, ArrowLeftRight, ChevronDown } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { useCompare, COMPARE_MODE_KEY, MAX } from '../hooks/useCompare';
import HeartButton from '../components/HeartButton';
import MarketplaceHeader from '../components/MarketplaceHeader';
import Header from '../components/Header';
import { isSubdomain } from '../hooks/useTenant';
import MarketplaceFooter from '../components/MarketplaceFooter';
import { calcMonthly } from '../utils/financing';
import { calcRoadTaxEst, calcInsuranceAnnual, estAnnualFuel, estRunningCost } from '../utils/ownership';
import { comparePool, getVerdict, strengthKeys, verdictReasons, askOf, kmOf, gradeNum, isSold } from '../utils/compareRank';
import { isCatalogueCard } from '../utils/stock';
import { storefront as SF } from '../theme/tokens';
import { hiddenPriceShort } from '../utils/hiddenPrice';
import useNewCarCompare from '../hooks/useNewCarCompare';
import { useLiveOffers } from '../hooks/useLiveOffers';
import AdvisorSheet from '../components/offers/AdvisorSheet';
import OfferNote from '../components/offers/OfferNote';
import { specFacts, rebateRange, newCarFacts, warrantyMonths } from '../utils/newCarCompare';
import { zoneForState, readBuyerState, newModelPath, modelDisplayName } from '../utils/newCars';
import { MY_STATES } from '../utils/locations';

const SELECT_COLS = [
  'id','slug','year','brand','model','variant',
  'selling_price','original_price','mileage','transmission',
  'fuel_type','body_type','engine_cc','colour','condition',
  'state','city','is_recon','auction_grade','interior_grade',
  'import_country','chassis_status','document_types','warranty_months',
  'loan_eligible','previous_owners','created_at','images','status',
  'market_avg_price','fuel_consumption','is_model_card',
].join(', ');

const fmtRM = n => n != null ? `RM ${Number(n).toLocaleString('en-MY')}` : '—';
// A hidden price arrives null (hiddenPrice.js).
const fmtAsk = n => Number(n) > 0 ? fmtRM(n) : hiddenPriceShort(i18n.language);
const ageDays = iso => iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null;
const hotDealPct = car => (isSold(car) || !askOf(car) || !car.original_price || car.original_price <= car.selling_price) ? null
  : Math.round((car.original_price - car.selling_price) / car.original_price * 100);

// What the listing actually carries about the car's past. The grade is typed by
// the seller, so it says to ask for the sheet. A geran or insurance cert says
// nothing about condition and is not counted.
function conditionProof(car) {
  const docs = Array.isArray(car.document_types) ? car.document_types : [];
  return [
    car.auction_grade && 'grade',
    docs.includes('puspakom') && 'puspakom',
    docs.includes('service_history') && 'service',
  ].filter(Boolean);
}

const COMP_FIELDS = 13;
function completeness(car) {
  return [
    !!car.mileage, !!car.engine_cc, !!car.transmission, !!car.fuel_type,
    !!car.colour, !!car.body_type, !!car.condition, car.previous_owners != null,
    (car.warranty_months || 0) > 0, !!car.state, !!car.variant,
    Array.isArray(car.images) && car.images.length >= 3,
    Array.isArray(car.document_types) && car.document_types.length > 0,
  ].filter(Boolean).length;
}

// Only highlight when 2+ cars have a real value for the field
function smartHL(vals, dir, n) {
  const nums = vals.map(v => (v != null && !isNaN(Number(v))) ? Number(v) : null);
  const valid = nums.filter(x => x != null);
  if (valid.length < 2) return Array(n).fill(null);
  const target = dir === 'low' ? Math.min(...valid) : Math.max(...valid);
  return nums.map(v => v === target ? 'win' : null);
}

// ── Primitives ──────────────────────────────────────────────────────────────
// No tinted fills anywhere on this page (owner, 2026-12-29). White ground and
// hairlines carry the structure; the winner is bold ink with a tick.

function Sec({ label, note, right }) {
  return (
    <div className="cp-sec">
      <div style={{ minWidth: 0 }}>
        <h2 className="cp-h2">{label}</h2>
        {note && <span style={{ fontSize: 11, color: 'var(--cp-muted)' }}>{note}</span>}
      </div>
      {right}
    </div>
  );
}

// One column per car at every width. The label spans the row once and the
// values sit under it, so no width is spent on a label column.
function Row({ label, values, highlight, renderCell }) {
  return (
    <div className="cp-row cp-grid">
      <div className="cp-lbl">{label}</div>
      {values.map((val, i) => {
        const empty = val == null || val === '—' || val === '' || val === 'None' || val === i18n.t('cmp.none');
        const win = highlight?.[i] === 'win' && !empty;
        return (
          <div key={i} className={`cp-val${win ? ' win' : ''}${empty ? ' empty' : ''}`}>
            {renderCell ? renderCell(val, i, win) : <span>{val ?? '—'}</span>}
            {win && <Check className="cp-tick" size={14} strokeWidth={3} color="var(--cp-win)" style={{ flexShrink: 0 }} />}
          </div>
        );
      })}
    </div>
  );
}

// ── Main ────────────────────────────────────────────────────────────────────

const PARAM_KEYS = ['a', 'b', 'c', 'd'];
// One malformed id makes the whole query fail, so only well-formed ones are asked for.
const CAR_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default function ComparePage() {
  useMarketplaceTracking();
  const { t } = useTranslation();
  // On a dealer subdomain, keep the dealer's identity (dark theme + dealer header)
  // and route "back"/detail links to the dealer's own pages, not the marketplace.
  const sub = isSubdomain();
  const HeaderC = sub ? Header : MarketplaceHeader;
  const carsHref = sub ? '/cars' : '/showroom';
  const detailBase = sub ? '/cars/' : '/showroom/';
  // Subdomain = dark storefront theme (from tokens); marketplace = light. Driven
  // by CSS vars (cpVars) set on the page wrapper so the table/cards/rows theme
  // from one place instead of hardcoded hexes.
  const pageBg = sub ? SF.pageBg : '#fff';
  const cpVars = sub ? {
    '--cp-surface': SF.surface, '--cp-border': SF.border, '--cp-line': SF.line,
    '--cp-text': SF.text, '--cp-muted': SF.textMuted, '--cp-imgbg': '#0e0e14',
    '--cp-win': SF.win, '--cp-page': SF.pageBg, '--cp-bar': '#4b5563',
  } : {
    '--cp-surface': '#fff', '--cp-border': 'rgba(15,17,21,0.18)', '--cp-line': '#e6e7ea',
    '--cp-text': '#0f1115', '--cp-muted': '#6b7280', '--cp-imgbg': '#f1f1f2',
    '--cp-win': '#15803d', '--cp-page': '#fff', '--cp-bar': '#c4c8cf',
  };
  // A market signal is a coloured dot and the words, never a tinted pill. The
  // strings open with their own symbol, which the dot replaces here.
  const word = key => t(key).replace(/^[^\p{L}\p{N}]+/u, '');
  const marketCfg = {
    below: { dot: '#16a34a', label: word('cmp.market.below') },
    fair:  { dot: '#2563eb', label: word('cmp.market.fair')  },
    above: { dot: '#d97706', label: word('cmp.market.above') },
  };
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  // Enter guided compare mode: jump to the showroom; CompareBar will bounce the
  // visitor back here automatically once they've picked the max number of cars.
  const goAddCars = () => {
    sessionStorage.setItem(COMPARE_MODE_KEY, '1');
    navigate(carsHref);
  };
  const { setCompare, removeFromCompare } = useCompare();
  const [listed, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [diffOnly, setDiffOnly] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  // NEWCAR-CMP (owner 2026-12-31): a model card in the tray is compared as the MODEL: the buyer picks the
  // variant here, and price, specs and warranty come from new_car_models, not from the card's listing row.
  const [variantPick, setVariantPick] = useState({});
  const [varOpen, setVarOpen] = useState(null);
  const [sheet, setSheet] = useState(null); // the car whose advisor list is open
  const [buyerState] = useState(() => readBuyerState(MY_STATES));
  const modelOf = useNewCarCompare(listed, zoneForState(buyerState));
  const offers = useLiveOffers(listed.some(isCatalogueCard));
  const offerOf = a => (a.card_id ? offers.get(String(a.card_id)) || null : null);
  const cars = listed.map(car => {
    const m = modelOf(car);
    if (!m) return car;
    const picked = m.variants.find(v => v.id === variantPick[car.id]) || m.variants[0];
    const facts = specFacts(picked.specs);
    return {
      ...car,
      variant: picked.name,
      selling_price: picked.price,
      original_price: null,
      engine_cc: facts.cc || car.engine_cc,
      body_type: picked.bodyType || car.body_type,
      fuel_consumption: facts.kml,
      warranty_months: warrantyMonths(picked.specs.warranty) || car.warranty_months,
      state: buyerState || car.state,
      images: m.photos.length ? m.photos : car.images,
      nc: { picked, facts, variants: m.variants, advisors: m.advisors },
    };
  });

  // Hysteresis: collapse the strip only once scrolled well past where it sticks
  // (~82px), and re-expand only near the top. A single threshold at the sticky
  // boundary made collapsing shift the layout back across it → expand → collapse
  // in an infinite flicker.
  //
  // The dead zone alone does NOT break that loop, and this page shipped
  // flickering because of it. Collapsing the strip removes ~200-500px of
  // height from the flow, and Chrome's SCROLL ANCHORING then rewinds
  // window.scrollY by that much to keep the content under the cursor still.
  // That drop is far larger than the 110px dead zone, so it lands back below
  // the re-expand threshold, the strip reopens, anchoring pushes scrollY
  // forward again, and it oscillates on the spot for as long as you leave it
  // there. Measured in Chromium: 32 state flips from a single scroll to y=240.
  // The cure is `overflowAnchor: 'none'` on the page wrapper below (32 flips
  // -> 1), because the trigger has to stop reacting to a scroll position that
  // the collapse itself is moving. Do not remove it thinking it is cosmetic;
  // widening the dead zone here cannot substitute for it.
  useEffect(() => {
    let ticking = false;
    const evaluate = () => {
      ticking = false;
      const y = window.scrollY;
      setScrolled(prev => (prev ? y > 110 : y > 220));
    };
    const onScroll = () => {
      if (!ticking) { ticking = true; window.requestAnimationFrame(evaluate); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    evaluate();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const ids = [...new Set(PARAM_KEYS.map(k => (searchParams.get(k) || '').trim().toLowerCase()).filter(v => CAR_ID.test(v)))];

  useEffect(() => {
    if (!ids.length) { setCars([]); setLoading(false); return; }
    supabase.from('public_car_listings').select(SELECT_COLS).in('id', ids)
      .then(({ data }) => {
        setCars(ids.map(id => (data || []).find(c => c.id === id)).filter(Boolean));
        setLoading(false);
      });
  }, [ids.join(',')]);

  // The compare tray (CompareBar, showroom ticks) is what "add a car" adds to, so
  // hand it the cars on screen: a shared link never filled it. With a full set,
  // guided mode would bounce the visitor straight back here, so switch it off.
  const carryToTray = () => {
    if (cars.length >= MAX) sessionStorage.removeItem(COMPARE_MODE_KEY);
    setCompare(cars.map(c => c.id));
  };

  const removeCar = id => {
    removeFromCompare(id);
    const rem = listed.filter(c => c.id !== id); // the rows as fetched, not the variant view
    const p = new URLSearchParams();
    rem.forEach((c, i) => p.set(PARAM_KEYS[i], c.id));
    setSearchParams(p);
    setCars(rem);
  };

  const handleShare = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const n = cars.length;
  const hasRecon = cars.some(c => c.is_recon);
  // All columns are new models: no score and no "Nilai Terbaik" (it would rest on price alone), just the facts.
  const allNew = n > 0 && cars.every(c => c.nc);
  const verdict = allNew ? null : getVerdict(cars);
  const facts = allNew ? newCarFacts(cars.map(c => ({ price: c.selling_price, facts: c.nc.facts }))) : [];
  const newName = c => modelDisplayName(c.brand, c.model);
  const openHref = c => (c.nc && !sub ? newModelPath(c.brand, c.model) : c.slug ? `${detailBase}${c.slug}` : null);
  const browseHref = allNew && !sub ? '/deals' : carsHref;
  const pool = comparePool(cars);
  const reasons = verdict ? verdictReasons(verdict, t) : '';
  const carName = c => [c.year, c.brand, c.model].filter(Boolean).join(' ');
  const notRanked = verdict ? cars.filter(c => !verdict.ranked.includes(c)) : [];

  // Deterministic tab title (react-helmet can be flaky on client-side nav).
  useEffect(() => {
    if (loading) return;
    document.title = n === 0
      ? t('cmp.metaTitleEmpty')
      : t('cmp.metaTitleCars', { cars: cars.map(c => [c.year, c.brand, c.model].filter(Boolean).join(' ')).join(t('cmp.vs')) });
  }, [loading, n, cars, t]);

  const loanHL = (() => {
    const elig = cars.map(c => c.loan_eligible !== false);
    if (elig.every(Boolean)) return Array(n).fill(null);
    return elig.map(e => e ? 'win' : null);
  })();

  // ── Loading / empty ─────────────────────────────────────────────────────────

  if (loading) {
    return (
      <>
        <HeaderC />
        <div style={{ minHeight: '100vh', background: pageBg, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: 72 }}>
          <div style={{ width: 28, height: 28, border: '2px solid var(--cp-border,#e5e7eb)', borderTopColor: '#dc2626', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      </>
    );
  }

  if (!n) {
    return (
      <>
        <Helmet>
          <title>{t('cmp.toolTitle')}</title>
          <meta name="description" content={t('cmp.toolDesc')} />
          <link rel="canonical" href="https://drevo.my/compare" />
        </Helmet>
        <HeaderC />
        <div style={{ minHeight: '100vh', background: pageBg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, fontFamily: 'var(--xd-font-body)', padding: '72px 20px 48px', textAlign: 'center', ...cpVars }}>
          <ArrowLeftRight size={32} color="#dc2626" />
          <div>
            <p style={{ fontSize: 11, color: '#dc2626', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.14em', margin: '0 0 6px' }}>{t('cmp.eyebrow')}</p>
            <h1 style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 'clamp(30px,6vw,46px)', letterSpacing: 2, lineHeight: 1, color: sub ? SF.text : '#111827', margin: '0 0 12px' }}>
              {t('cmp.h1Empty')}
            </h1>
            <p style={{ fontSize: 15, color: 'var(--cp-muted,#6b7280)', maxWidth: 440, margin: '0 auto', lineHeight: 1.6 }}>
              {t('cmp.introEmpty')}
            </p>
          </div>
          <button
            onClick={goAddCars}
            className="xd-crimson-fill"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, border: 'none', borderRadius: 10, padding: '13px 26px', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--xd-font-body)' }}
          >
            <Plus size={16} /> {t('cmp.addCars')}
          </button>
        </div>
        {!sub && <MarketplaceFooter />}
      </>
    );
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  // Phone value size shrinks as columns are added, so a price stays on one line.
  const phoneFs = n <= 2 ? 16 : n === 3 ? 14 : 12;
  const heading = { fontFamily: "'Bebas Neue',sans-serif", fontWeight: 400, letterSpacing: 1, lineHeight: 1 };
  const iconOnPhoto = { background: 'rgba(15,17,21,0.78)', border: 'none', borderRadius: 6, color: '#fff', cursor: 'pointer', padding: '5px 6px', display: 'flex' };
  const shortName = car => [car.year, car.model].filter(Boolean).join(' ');

  return (
    <>
      <Helmet>
        <title>{t('cmp.metaTitleCars', { cars: cars.map(c => [c.year, c.brand, c.model].filter(Boolean).join(' ')).join(t('cmp.vs')) })}</title>
        <meta name="description" content={t('cmp.metaDescCars', { cars: cars.map(c => [c.brand, c.model].filter(Boolean).join(' ')).join(t('cmp.vs')) })} />
        {!sub && <link rel="canonical" href="https://drevo.my/compare" />}
      </Helmet>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap');
        *, *::before, *::after { box-sizing: border-box; }
        .cp-wrap { max-width: ${n === 1 ? 560 : 1100}px; margin: 0 auto; padding-left: 16px; padding-right: 16px; --cp-cols: repeat(${n}, minmax(0,1fr)); --cp-gap: 20px; }
        .cp-grid { display: grid; grid-template-columns: var(--cp-cols); column-gap: var(--cp-gap); }
        .cp-row { padding: 18px 0; border-bottom: 1px solid var(--cp-line); align-items: center; }
        .cp-lbl { grid-column: 1 / -1; margin-bottom: 8px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; color: var(--cp-muted); text-align: center; min-width: 0; line-height: 1.3; overflow-wrap: anywhere; }
        .cp-val { display: flex; align-items: center; justify-content: center; text-align: center; gap: 5px; min-width: 0; font-size: 17px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
        .cp-val > span { min-width: 0; }
        .cp-val.win { font-weight: 800; color: var(--cp-win); }
        .cp-val.empty { color: var(--cp-muted); font-weight: 400; }
        .cp-sec { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; padding: 36px 0 12px; border-bottom: 1px solid var(--cp-text); }
        .cp-h2 { font-family: 'Bebas Neue', sans-serif; font-size: 28px; font-weight: 400; letter-spacing: 1px; line-height: 1; margin: 0; color: var(--cp-text); }
        .cp-h2::after { content: ''; display: block; width: 24px; height: 2px; background: #dc2626; margin-top: 6px; }
        .cp-card { display: flex; flex-direction: column; align-items: center; text-align: center; min-width: 0; }
        .cp-card p { margin: 0; max-width: 100%; overflow-wrap: anywhere; }
        .cp-photo { position: relative; align-self: stretch; aspect-ratio: 4 / 3; max-height: 300px; border-radius: 16px; overflow: hidden; background: var(--cp-imgbg); margin-bottom: 14px; }
        .cp-card .cp-brand { font-size: 11px; color: var(--cp-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.14em; }
        .cp-card .cp-name { font-family: 'Bebas Neue', sans-serif; font-size: ${n > 2 ? 24 : 32}px; font-weight: 400; letter-spacing: 1px; line-height: 1.05; margin: 4px 0 8px; }
        .cp-card .cp-price { font-size: ${n > 3 ? 18 : n > 2 ? 22 : 26}px; font-weight: 800; line-height: 1.2; font-variant-numeric: tabular-nums; }
        .cp-card .cp-small { font-size: 12px; color: var(--cp-muted); line-height: 1.4; margin-top: 4px; }
        .cp-var { align-self: stretch; margin-bottom: 8px; display: flex; flex-direction: column; align-items: center; }
        .cp-var > button { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; min-height: 36px; padding: 2px 10px; border-radius: 8px; border: 1px solid var(--cp-border); background: transparent; color: var(--cp-text); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
        .cp-var > div { align-self: stretch; margin-top: 4px; border: 1px solid var(--cp-border); border-radius: 8px; overflow: hidden; }
        .cp-var > div button { display: block; width: 100%; min-height: 36px; padding: 4px; border: 0; border-bottom: 1px solid var(--cp-line); background: var(--cp-surface); color: var(--cp-text); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
        .cp-var > div button[aria-pressed="true"] { background: var(--cp-text); color: var(--cp-surface); }
        .cp-adv { flex: 1; min-width: 0; min-height: 44px; padding: 8px 4px; border-radius: 10px; border: 1px solid var(--cp-border); background: transparent; color: inherit; font: inherit; cursor: pointer; }
        .cp-adv span, .cp-adv small { display: block; }
        .cp-adv small { margin-top: 4px; font-size: 12px; font-weight: 600; color: var(--cp-muted); }
        .cp-foot { margin-top: auto; padding-top: 14px; align-self: stretch; display: flex; justify-content: center; }
        .cp-foot .cp-view { width: 100%; max-width: 220px; }
        .cp-add { width: 40px; height: 40px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 50%; border: 1px solid var(--cp-border); color: var(--cp-text); }
        .cp-more > summary { list-style: none; cursor: pointer; }
        .cp-more > summary::-webkit-details-marker { display: none; }
        .cp-more > summary:focus-visible { outline: 2px solid #dc2626; outline-offset: 2px; }
        .cp-view { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; border-radius: 10px; font-size: 14px; font-weight: 700; text-decoration: none; border: 1px solid var(--cp-border); color: var(--cp-text); }
        @media (max-width: 640px) {
          .cp-wrap { --cp-gap: 12px; }
          ${n < MAX ? '.cp-all { display: none; }' : ''}
          .cp-row { padding: 15px 0; }
          .cp-val { font-size: ${phoneFs}px; }
          .cp-thumb, .cp-mini-year, .cp-mini-trophy { display: none !important; }
          .cp-mini-name span:last-child { white-space: normal !important; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
          .cp-photo { border-radius: 12px; margin-bottom: 10px; }
          .cp-card .cp-name { font-size: ${n > 3 ? 16 : n > 2 ? 19 : 24}px; }
          .cp-card .cp-price { font-size: ${n > 3 ? 12 : n > 2 ? 15 : 21}px; }
          ${n > 2 ? '.cp-tick { display: none; } .cp-card .cp-price { white-space: nowrap; }' : ''}
          ${n > 3 ? '.cp-best span { display: none; } .cp-card .cp-brand { letter-spacing: 0; font-size: 10px; } .cp-chips { display: none; } .cp-card .cp-small { font-size: 10px; } .cp-mkt { font-size: 11px !important; gap: 4px !important; } .cp-mini-x { display: none !important; } .cp-mini-price { font-size: 11px !important; letter-spacing: -0.2px; }' : ''}
        }
      `}</style>

      <HeaderC />

      {/* overflowAnchor:'none' is what stops the strip flickering between its
          expanded and collapsed forms, and it is not cosmetic -- see the
          `scrolled` effect above for the mechanism. Scoped to this wrapper
          rather than <html> so the rest of the app keeps scroll anchoring.
          Top padding only on a subdomain: its header floats over the page, the
          marketplace header already takes its own space. */}
      <div style={{ minHeight: '100vh', background: pageBg, color: 'var(--cp-text)', fontFamily: 'var(--xd-font-body)', paddingTop: sub ? 72 : 0, paddingBottom: 64, overflowAnchor: 'none', ...cpVars }}>

        {/* ── Page title ── */}
        <div className="cp-wrap" style={{ paddingTop: 20, paddingBottom: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <h1 style={{ ...heading, fontSize: 'clamp(30px,6vw,44px)', color: 'var(--cp-text)', margin: 0 }}>{t('cmp.h1')}</h1>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <Link className="cp-all" to={browseHref} onClick={carryToTray} style={{ fontSize: 13, color: 'var(--cp-muted)', textDecoration: 'underline', textUnderlineOffset: 3 }}>{t('cmp.allCars')}</Link>
            {n < MAX && (
              <Link to={browseHref} onClick={carryToTray} className="cp-add" aria-label={t('cmp.addCar')} title={t('cmp.addCar')}>
                <Plus size={18} />
              </Link>
            )}
            <button
              onClick={handleShare}
              style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 40, padding: '0 14px', borderRadius: 10, fontSize: 13, fontWeight: 600, fontFamily: 'inherit', background: 'transparent', border: '1px solid var(--cp-border)', color: 'var(--cp-text)', cursor: 'pointer' }}
            >
              {copied ? <Check size={13} /> : <Share2 size={13} />}
              {copied ? t('cmp.copied') : t('cmp.share')}
            </button>
          </div>
        </div>

        {/* ── Sticky car strip ── */}
        {/* Both headers slide away on scroll-down, so the strip has to rise into
            the space each one leaves or it hangs there with the page scrolling
            past above it.
            - subdomain: Header is a floating pill, tracked by local `scrolled`.
            - marketplace: MarketplaceHeader publishes its live height as
              --mh-h (its measured height, 0 while hidden). This used to be a
              hardcoded 64, which was 6px short of the real 70px desktop bar and
              did not move at all when the header hid.
            The two headers animate on DIFFERENT curves, so the strip has to
            borrow whichever one is above it — a single shared curve leaves the
            strip leading or trailing the chrome it is supposed to sit under. */}
        <div style={{
          position: 'sticky', top: sub ? (scrolled ? 0 : 80) : 'var(--mh-h, 64px)', zIndex: 40,
          background: 'var(--cp-page)', borderBottom: '1px solid var(--cp-line)',
          transition: sub
            ? 'top 0.38s cubic-bezier(0.16, 1, 0.3, 1)'  // matches Header
            : 'top 0.28s ease',                          // matches MarketplaceHeader
        }}>

          {/* ── Expanded strip (at top): one column per car, lined up with the values below ── */}
          <div style={{
            maxHeight: scrolled ? 0 : 600,
            opacity: scrolled ? 0 : 1,
            overflow: 'hidden',
            transition: 'max-height 0.35s ease, opacity 0.2s ease',
            pointerEvents: scrolled ? 'none' : 'auto',
          }}>
            <div className="cp-wrap cp-grid" style={{ paddingTop: 10, paddingBottom: 18 }}>
              {cars.map(car => {
                const img = car.images?.[0];
                const pct = hotDealPct(car);
                const sold = isSold(car);
                const monthly = sold ? null : calcMonthly(car.selling_price, car);
                const isVerdict = verdict?.car.id === car.id;
                const chips = strengthKeys(car, cars).filter(k => !allNew || k === 'cheapest' || k === 'lowestTax').map(k => t(`cmp.str.${k}`));
                return (
                  <div key={car.id} className="cp-card">
                    <div className="cp-photo">
                      {img
                        ? <img src={img} alt={car.model} style={{ width: '100%', height: '100%', objectFit: car.nc ? 'contain' : 'cover', padding: car.nc ? '10px 4px' : 0 }} loading="lazy" />
                        : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>🚗</div>
                      }
                      {pct && (
                        <div style={{ position: 'absolute', top: 6, left: 6, display: 'flex', alignItems: 'center', gap: 3, background: 'rgba(15,17,21,0.78)', borderRadius: 4, padding: '3px 6px' }}>
                          <Flame size={10} color="white" />
                          <span style={{ color: 'white', fontSize: 10, fontWeight: 700 }}>-{pct}%</span>
                        </div>
                      )}
                      {isVerdict && (
                        <div className="xd-crimson-fill cp-best" title={t('cmp.bestValue')} style={{ position: 'absolute', bottom: 6, left: 6, display: 'flex', alignItems: 'center', gap: 4, borderRadius: 4, padding: '4px 7px' }}>
                          <Trophy size={10} color="white" />
                          <span style={{ color: 'white', fontSize: 11, fontWeight: 600, lineHeight: 1 }}>{t('cmp.bestValue')}</span>
                        </div>
                      )}
                      {(sold || isCatalogueCard(car)) && (
                        <div style={{ position: 'absolute', bottom: isVerdict ? 32 : 6, left: 6, background: 'rgba(15,17,21,0.85)', borderRadius: 4, padding: '3px 6px' }}>
                          <span style={{ display: 'block', color: 'white', fontSize: 10, fontWeight: 700 }}>{sold ? t('cmp.sold') : t('cmp.newModel')}</span>
                        </div>
                      )}
                      <div style={{ position: 'absolute', top: 6, right: 6, display: 'flex', gap: 4 }}>
                        <HeartButton listingId={car.id} size={12} idleColor="rgba(255,255,255,0.92)" style={{ background: 'rgba(15,17,21,0.78)', borderRadius: 6, padding: '5px 6px' }} />
                        <button onClick={() => removeCar(car.id)} style={iconOnPhoto} aria-label="×">
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                    <p className="cp-brand">{car.brand}</p>
                    <p className="cp-name">{shortName(car)}</p>
                    {car.nc && (
                      <div className="cp-var">
                        <button type="button" aria-expanded={varOpen === car.id} aria-label={t('cmp.nc.variant')} onClick={() => setVarOpen(varOpen === car.id ? null : car.id)}>
                          <span>{car.variant}</span><ChevronDown size={14} />
                        </button>
                        {varOpen === car.id && (
                          <div>
                            {car.nc.variants.map(v => (
                              <button key={v.id} type="button" aria-pressed={v.id === car.nc.picked.id} onClick={() => { setVariantPick(p => ({ ...p, [car.id]: v.id })); setVarOpen(null); }}>{v.name}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {pct && <p className="cp-small" style={{ textDecoration: 'line-through' }}>{fmtRM(car.original_price)}</p>}
                    <p className={`cp-price${sub ? '' : ' xd-crimson-text'}`}>{fmtAsk(car.selling_price)}</p>
                    {monthly && <p className="cp-small">{t('cmp.perMonthApprox', { n: monthly.toLocaleString() })}</p>}
                    {chips.length > 0 && <p className="cp-small cp-chips">{chips.join(' · ')}</p>}
                    {openHref(car) && (
                      <div className="cp-foot">
                        <Link to={openHref(car)} aria-label={`${t('cmp.view')} ${carName(car)}`} className={`cp-view${isVerdict ? ' xd-crimson-fill' : ''}`}>
                          {t('cmp.view')}
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── Collapsed mini bar (on scroll) ── */}
          <div style={{
            maxHeight: scrolled ? 80 : 0,
            opacity: scrolled ? 1 : 0,
            overflow: 'hidden',
            transition: 'max-height 0.35s ease, opacity 0.2s ease 0.1s',
            pointerEvents: scrolled ? 'auto' : 'none',
          }}>
            <div className="cp-wrap cp-grid" style={{ paddingTop: 8, paddingBottom: 8 }}>
              {cars.map(car => {
                const img = car.images?.[0];
                const isVerdict = verdict?.car.id === car.id;
                return (
                  <div key={car.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minWidth: 0 }}>
                    <div className="cp-thumb" style={{ width: 48, height: 36, borderRadius: 6, overflow: 'hidden', flexShrink: 0, background: 'var(--cp-imgbg)' }}>
                      {img
                        ? <img src={img} alt={car.model} style={{ width: '100%', height: '100%', objectFit: car.nc ? 'contain' : 'cover', padding: car.nc ? '10px 4px' : 0 }} loading="lazy" />
                        : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>🚗</div>
                      }
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <p className="cp-mini-name" style={{ margin: 0, fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.25, display: 'flex', alignItems: 'center', gap: 4 }}>
                        {isVerdict && <Trophy className="cp-mini-trophy" size={11} color="#dc2626" style={{ flexShrink: 0 }} />}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}><span className="cp-mini-year">{car.year} </span>{car.model}</span>
                      </p>
                      <p className="cp-mini-price" style={{ margin: 0, fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{isSold(car) ? t('cmp.sold') : fmtAsk(car.selling_price)}</p>
                    </div>
                    <button className="cp-mini-x" onClick={() => removeCar(car.id)} aria-label="×" style={{ background: 'none', border: 'none', color: 'var(--cp-muted)', cursor: 'pointer', padding: 2, display: 'flex', flexShrink: 0 }}>
                      <X size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* ── Comparison rows ── */}
        <div className="cp-wrap">
          {/* ── Verdict: the answer, before the detail ── */}
          {verdict && (
            <div style={{ padding: '30px 0 26px', borderBottom: '1px solid var(--cp-line)', textAlign: 'center' }}>
              <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 11, color: 'var(--cp-muted)', textTransform: 'uppercase', letterSpacing: '0.14em', fontWeight: 700, margin: '0 0 8px' }}>
                <Trophy size={13} color="#dc2626" />{t('cmp.verdict')}
              </p>
              <p style={{ fontSize: 'clamp(17px,2.4vw,22px)', lineHeight: 1.5, margin: '0 auto', maxWidth: 720, overflowWrap: 'anywhere', textWrap: 'balance' }}>
                <strong>{carName(verdict.car)}</strong>
                {reasons ? t('cmp.verdictRest', { reasons }) : t('cmp.verdictPlain')}
              </p>
              {notRanked.length > 0 && (
                <p style={{ fontSize: 12, color: 'var(--cp-muted,#6b7280)', margin: '6px 0 0', overflowWrap: 'anywhere' }}>
                  {t('cmp.notRanked', { cars: notRanked.map(carName).join(', ') })}
                </p>
              )}
            </div>
          )}
          {allNew && n >= 2 && (
            <div style={{ padding: '30px 0 26px', borderBottom: '1px solid var(--cp-line)', textAlign: 'center' }}>
              <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 11, color: 'var(--cp-muted)', textTransform: 'uppercase', letterSpacing: '0.14em', fontWeight: 700, margin: '0 0 8px' }}>
                <Trophy size={13} color="#dc2626" />{t('cmp.verdict')}
              </p>
              <p style={{ fontSize: 'clamp(16px,2.4vw,22px)', lineHeight: 1.5, margin: '0 auto', maxWidth: 720, overflowWrap: 'anywhere', textWrap: 'balance' }}>
                {facts.length ? facts.map(f => t(`cmp.nc.fact.${f.key}`, { car: newName(cars[f.index]) })).join(' ') : t('cmp.nc.fact.none')}
              </p>
            </div>
          )}
          {!verdict && !allNew && n >= 2 && (
            <p style={{ fontSize: 13, color: 'var(--cp-muted)', margin: '14px 0 0' }}>{t('cmp.noVerdict')}</p>
          )}
          <div className="cp-rows">
            {(() => {
              // ── Config-driven comparison table ──────────────────────────────
              // get:   comparable scalar (for highlight + diff detection)
              // fmt:   display string (defaults to the scalar)
              // dir:   'low'|'high' → highlight the winner
              // hlGet: numeric source for highlight when it differs from get
              // hl:    precomputed highlight array (overrides dir)
              // cell:  custom renderCell(val,i,win)
              // show:  row-level gate independent of the diff toggle
              // key:   rank in "Key facts" (what buyers need first). No rank, or
              //        0, puts the row under "More details", which stays in the
              //        page (closed <details>), so it is still findable.
              const ROWS = [
                { sec: t('cmp.sec.pricing'), label: t('cmp.row.asking'), key: 1, get: c => c.selling_price, fmt: v => fmtAsk(v), dir: 'low', hlGet: askOf },
                { sec: t('cmp.sec.pricing'), label: t('cmp.row.monthly'), key: 2, get: c => isSold(c) ? null : calcMonthly(c.selling_price, c), fmt: m => m ? `RM ${m.toLocaleString()}` : '—' },
                {
                  sec: t('cmp.sec.pricing'), label: t('cmp.row.market'), key: 3,
                  show: () => cars.some(c => c.market_avg_price),
                  get: c => (!c.market_avg_price || !c.selling_price || c.condition === 'new') ? null
                    : c.selling_price <= c.market_avg_price * 0.93 ? 'below'
                    : c.selling_price >= c.market_avg_price * 1.07 ? 'above' : 'fair',
                  fmt: v => v || '—',
                  cell: val => {
                    if (!val || val === '—') return <span style={{ color: 'var(--cp-muted)' }}>—</span>;
                    const cfg = marketCfg[val];
                    return <span className="cp-mkt" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}><span style={{ width: 6, height: 6, borderRadius: '50%', flexShrink: 0, background: cfg.dot }} />{cfg.label}</span>;
                  },
                },

                { sec: t('cmp.sec.cost'), secNote: t('cmp.sec.costNote'), label: t('cmp.row.roadTax'), get: c => calcRoadTaxEst(c.engine_cc, c.body_type), fmt: v => v ? fmtRM(v) : '—', dir: 'low' },
                { sec: t('cmp.sec.cost'), label: t('cmp.row.insurance'), get: c => calcInsuranceAnnual(c.selling_price, c.engine_cc, c.state), fmt: v => v ? `~${fmtRM(v)}` : '—', dir: 'low' },
                { sec: t('cmp.sec.cost'), label: t('cmp.row.fuelYr'), get: c => estAnnualFuel(c)?.rm ?? null, fmt: (v, c) => { const f = estAnnualFuel(c); return f ? `${f.estimated ? '~' : ''}${fmtRM(f.rm)}` : '—'; }, dir: 'low' },
                {
                  sec: t('cmp.sec.cost'), label: t('cmp.row.running'), key: 12, get: c => estRunningCost(c), fmt: v => v ? `~${fmtRM(v)}` : '—', dir: 'low',
                },

                { sec: t('cmp.sec.basics'), label: t('cmp.row.year'), key: 4, get: c => c.year, fmt: v => v || '—', dir: 'high' },
                { sec: t('cmp.sec.basics'), label: t('cmp.row.mileage'), key: 5, get: c => c.mileage, fmt: v => v ? `${Number(v).toLocaleString()} km` : '—', dir: 'low', hlGet: kmOf },
                {
                  sec: t('cmp.sec.trust'), label: t('cmp.row.proof'), key: 5.5,
                  show: () => cars.some(c => c.condition !== 'new'),
                  get: c => c.condition === 'new' ? null : conditionProof(c),
                  fmt: v => !v ? '—' : v.length ? v.map(k => t(`cmp.proof.${k}`)).join(', ') : t('cmp.proof.ask'),
                  cell: v => !v?.length
                    ? <span style={{ color: 'var(--cp-muted)', fontWeight: 500 }}>{v ? t('cmp.proof.ask') : '—'}</span>
                    : <span>{v.map(k => <span key={k} style={{ display: 'block' }}>{t(`cmp.proof.${k}`)}</span>)}</span>,
                },
                { sec: t('cmp.sec.basics'), label: t('cmp.row.condition'), get: c => c.condition, fmt: v => v ? (v === 'recon' ? t('lst.chip.recon') : v === 'used' ? t('lst.chip.used') : v === 'new' ? t('mkt.new') : v) : '—' },
                { sec: t('cmp.sec.basics'), label: t('cmp.row.owners'), key: cars.some(c => c.previous_owners != null) ? 9 : 0, get: c => c.previous_owners, fmt: v => v != null ? String(v) : '—', dir: 'low' },
                { sec: t('cmp.sec.basics'), label: t('cmp.row.location'), get: c => [c.city, c.state].filter(Boolean).join(', '), fmt: v => v || '—' },

                { sec: t('cmp.sec.specs'), label: t('cmp.row.cc'), get: c => c.engine_cc, fmt: v => v ? `${Number(v).toLocaleString()} cc` : '—' },
                { sec: t('cmp.sec.specs'), label: t('cmp.row.transmission'), get: c => c.transmission, fmt: v => v ? valLabel('trans', v) : '—' },
                { sec: t('cmp.sec.specs'), label: t('cmp.row.fuelType'), get: c => c.fuel_type, fmt: v => v ? valLabel('fuel', v) : '—' },
                { sec: t('cmp.sec.specs'), label: t('cmp.row.colour'), get: c => c.colour, fmt: v => v ? valLabel('colour', v) : '—' },
                { sec: t('cmp.sec.specs'), label: t('cmp.row.body'), get: c => c.body_type, fmt: v => v ? valLabel('body', v) : '—' },

                { sec: t('cmp.sec.recon'), show: () => hasRecon, label: t('cmp.row.recon'), get: c => c.is_recon ? t('cmp.yes') : t('cmp.no') },
                { sec: t('cmp.sec.recon'), show: () => hasRecon, label: t('cmp.row.country'), get: c => c.import_country, fmt: v => v || '—' },
                { sec: t('cmp.sec.recon'), show: () => hasRecon, label: t('cmp.row.extGrade'), key: cars.some(c => c.auction_grade) ? 7 : 0, get: c => c.auction_grade, fmt: v => v || '—', dir: 'high', hlGet: c => gradeNum(c.auction_grade) },
                { sec: t('cmp.sec.recon'), show: () => hasRecon, label: t('cmp.row.intGrade'), key: cars.some(c => c.interior_grade) ? 8 : 0, get: c => c.interior_grade, fmt: v => v || '—', dir: 'high', hlGet: c => gradeNum(c.interior_grade) },
                {
                  sec: t('cmp.sec.recon'), show: () => hasRecon, label: t('cmp.row.chassis'), key: cars.some(c => c.chassis_status) ? 6 : 0, get: c => c.chassis_status, fmt: v => v ? t(`cmp.chassis.${v}`, { defaultValue: v }) : '—',
                  cell: val => (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 6, height: 6, borderRadius: '50%', flexShrink: 0, background: val === 'clean' ? '#22c55e' : val === 'repaired' ? '#eab308' : val === 'written_off' ? '#dc2626' : '#d1d5db' }} />
                      {val ? t(`cmp.chassis.${val}`, { defaultValue: val }) : '—'}
                    </span>
                  ),
                },

                {
                  sec: t('cmp.sec.trust'), label: t('cmp.row.valueScore'), show: () => !!verdict, get: c => verdict?.scores.get(c.id) ?? null, dir: 'high',
                  cell: (val, i, win) => val == null ? <span style={{ color: 'var(--cp-muted)' }}>—</span> : (
                    <div style={{ flex: 1, minWidth: 0, maxWidth: 160 }}>
                      <span>{val}</span>
                      <div style={{ height: 3, background: 'var(--cp-line)', borderRadius: 2, marginTop: 4 }}>
                        <div style={{ height: '100%', width: `${val}%`, background: win ? 'var(--cp-text)' : 'var(--cp-bar)', borderRadius: 2, transition: 'width 0.4s' }} />
                      </div>
                    </div>
                  ),
                },
                { sec: t('cmp.sec.trust'), label: t('cmp.row.documents'), get: c => Array.isArray(c.document_types) ? c.document_types.length : 0, fmt: cnt => cnt > 0 ? t('cmp.docs', { count: cnt }) : t('cmp.none'), dir: 'high' },
                { sec: t('cmp.sec.trust'), label: t('cmp.row.warranty'), key: 10, get: c => c.warranty_months || 0, fmt: v => v > 0 ? t('cmp.months', { v }) : t('cmp.none'), dir: 'high' },
                { sec: t('cmp.sec.trust'), label: t('cmp.row.loanEligible'), key: cars.some(c => c.loan_eligible === false) ? 11 : 0, get: c => c.loan_eligible === false ? t('cmp.no') : t('cmp.yes'), hl: loanHL },
                { sec: t('cmp.sec.trust'), label: t('cmp.row.daysListed'), get: c => ageDays(c.created_at), fmt: v => v != null ? t('cmp.days', { n: v }) : '—', dir: 'low' },
                {
                  sec: t('cmp.sec.trust'), label: t('cmp.row.listingScore'), get: c => completeness(c), dir: 'high',
                  cell: (val, i, win) => {
                    const pct = completeness(cars[i]) / COMP_FIELDS * 100;
                    return (
                      <div style={{ flex: 1, minWidth: 0, maxWidth: 160 }}>
                        <span>{Math.round(pct)}%</span>
                        <div style={{ height: 3, background: 'var(--cp-line)', borderRadius: 2, marginTop: 4 }}>
                          <div style={{ height: '100%', width: `${pct}%`, background: win ? 'var(--cp-text)' : 'var(--cp-bar)', borderRadius: 2, transition: 'width 0.4s' }} />
                        </div>
                      </div>
                    );
                  },
                },
              ];

              // NEWCAR-CMP: all columns are new models -> rows a new-car buyer weighs. No mileage, owners or
              // listing score, and a feature the spec list does not name reads "—", never "no".
              const has = v => (v ? t('cmp.nc.has') : '—');
              const mm = v => (v ? `${Number(v).toLocaleString('en-MY')} mm` : '—');
              const fact = k => c => c.nc.facts[k];
              const cost = t('cmp.sec.cost'), specs = t('cmp.sec.specs'), safety = t('cmp.nc.safety'), comfort = t('cmp.nc.comfort');
              const NEW_ROWS = [
                { sec: t('cmp.sec.pricing'), label: t('cmp.nc.listPrice'), key: 1, get: c => c.selling_price, fmt: v => fmtAsk(v), dir: 'low', hlGet: askOf },
                { sec: t('cmp.sec.pricing'), label: t('cmp.row.monthly'), key: 2, get: c => calcMonthly(c.selling_price, c), fmt: m => m ? `RM ${m.toLocaleString()}` : '—' },
                {
                  sec: t('cmp.sec.pricing'), label: t('cmp.nc.rebate'), key: 3, dir: 'high',
                  get: c => rebateRange(c.nc.advisors, offerOf, c.nc.picked.id),
                  hlGet: c => rebateRange(c.nc.advisors, offerOf, c.nc.picked.id)?.max,
                  fmt: r => !r ? t('cmp.nc.noRebate') : r.min === r.max ? fmtRM(r.max) : t('cmp.nc.range', { min: fmtRM(r.min), max: fmtRM(r.max) }),
                  cell: (r, i) => {
                    const car = cars[i];
                    const words = !r ? t('cmp.nc.noRebate') : r.min === r.max ? fmtRM(r.max) : t('cmp.nc.range', { min: fmtRM(r.min), max: fmtRM(r.max) });
                    if (!car.nc.advisors.length) return <span>{words}</span>;
                    return (
                      <button type="button" className="cp-adv" onClick={() => setSheet(car)}>
                        <span>{words}</span>
                        <small>{t('cmp.nc.seeAdvisors', { n: car.nc.advisors.length })}</small>
                      </button>
                    );
                  },
                },
                { sec: t('cmp.sec.trust'), label: t('cmp.row.warranty'), key: 4, get: fact('warranty'), fmt: w => !w ? '—' : w.km === 'unlimited' ? t('cmp.nc.warrantyFree', { y: w.years }) : w.km ? t('cmp.nc.warrantyKm', { y: w.years, km: w.km }) : t('cmp.nc.warrantyYears', { y: w.years }) },
                { sec: safety, label: t('cmp.nc.airbags'), key: 5, get: fact('airbags'), fmt: v => v || '—', dir: 'high' },
                { sec: safety, label: t('cmp.nc.aeb'), key: 6, get: fact('aeb'), fmt: has },
                { sec: specs, label: t('cmp.nc.boot'), key: 7, get: fact('boot'), fmt: v => v ? `${v} L` : '—', dir: 'high' },
                { sec: specs, label: t('cmp.nc.power'), key: 8, get: fact('ps'), fmt: v => v ? `${v} PS` : '—', dir: 'high' },
                { sec: specs, label: t('cmp.nc.kml'), key: 9, get: fact('kml'), fmt: v => v ? `${v} km/L` : '—', dir: 'high' },

                { sec: cost, secNote: t('cmp.sec.costNote'), label: t('cmp.row.roadTax'), get: c => calcRoadTaxEst(c.engine_cc, c.body_type), fmt: v => v ? fmtRM(v) : '—', dir: 'low' },
                { sec: cost, label: t('cmp.row.insurance'), get: c => calcInsuranceAnnual(c.selling_price, c.engine_cc, c.state), fmt: v => v ? `~${fmtRM(v)}` : '—', dir: 'low' },
                // Only from a published km/L: a guess from engine size would set one car's guess against another's figure.
                { sec: cost, label: t('cmp.row.fuelYr'), get: c => c.nc.facts.kml ? estAnnualFuel(c)?.rm ?? null : null, fmt: v => v ? `~${fmtRM(v)}` : '—', dir: 'low' },

                { sec: specs, label: t('cmp.row.cc'), get: fact('cc'), fmt: v => v ? `${Number(v).toLocaleString()} cc` : '—' },
                { sec: specs, label: t('cmp.nc.torque'), get: fact('nm'), fmt: v => v ? `${v} Nm` : '—', dir: 'high' },
                { sec: specs, label: t('cmp.row.body'), get: c => c.body_type, fmt: v => v ? valLabel('body', v) : '—' },
                { sec: specs, label: t('cmp.nc.length'), get: fact('length'), fmt: mm },
                { sec: specs, label: t('cmp.nc.width'), get: fact('width'), fmt: mm },
                { sec: specs, label: t('cmp.nc.height'), get: fact('height'), fmt: mm },
                { sec: specs, label: t('cmp.nc.wheelbase'), get: fact('wheelbase'), fmt: mm },
                { sec: specs, label: t('cmp.nc.tank'), get: fact('tank'), fmt: v => v ? `${v} L` : '—' },

                { sec: safety, label: t('cmp.nc.blind'), get: fact('blind'), fmt: has },
                { sec: safety, label: t('cmp.nc.lane'), get: fact('lane'), fmt: has },
                { sec: safety, label: t('cmp.nc.camera'), get: fact('camera'), fmt: v => v === '360' ? '360°' : has(v) },
                { sec: safety, label: t('cmp.nc.sensors'), get: fact('sensors'), fmt: v => v ? t(`cmp.nc.sensor.${v}`) : '—' },
                { sec: safety, label: 'ASEAN NCAP', get: fact('ncap'), fmt: v => v ? String(v).replace(/^ASEAN NCAP /i, '').replace(/stars?/i, t('cmp.nc.stars')) : '—' },

                { sec: comfort, label: t('cmp.nc.screen'), get: fact('screen'), fmt: v => !v ? '—' : [v.inch ? t('cmp.nc.inch', { n: v.inch }) : t('cmp.nc.has'), v.carplay ? 'CarPlay' : ''].filter(Boolean).join(', ') },
                { sec: comfort, label: t('cmp.nc.keyless'), get: fact('keyless'), fmt: has },
              ];

              const dispOf = (d, c) => d.fmt ? d.fmt(d.get(c), c) : (d.get(c) == null ? '—' : String(d.get(c)));
              const top = [];
              const more = [];
              let moreCount = 0;
              let lastSec = null;
              const rows = allNew ? NEW_ROWS : ROWS;
              for (const d of rows) {
                if (d.show && !d.show()) continue;
                const disp = cars.map(c => dispOf(d, c));
                // Diff-only: drop rows where every car shows the same display value
                if (diffOnly && new Set(disp).size <= 1) continue;
                // Sold cars and model cards are shown, never highlighted as the winner,
                // and a tie across every car has no winner to mark.
                const highlight = new Set(disp).size <= 1 ? null
                  : d.hl ? d.hl.map((h, i) => pool.includes(cars[i]) ? h : null)
                  : (d.dir ? smartHL(cars.map(c => pool.includes(c) ? (d.hlGet || d.get)(c) : null), d.dir, n) : null);
                const values = d.cell ? cars.map(d.get) : disp;
                const row = <Row key={`${d.sec}-${d.label}`} label={d.label} values={values} highlight={highlight} renderCell={d.cell} />;
                if (d.key) { top.push({ rank: d.key, row }); continue; }
                if (d.sec !== lastSec) { more.push(<Sec key={`sec-${d.sec}`} label={d.sec} note={d.secNote} />); lastSec = d.sec; }
                more.push(row);
                moreCount += 1;
              }
              const diffToggle = n >= 2 && (
                <button
                  onClick={() => setDiffOnly(v => !v)}
                  aria-pressed={diffOnly}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40, padding: 0, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600, color: diffOnly ? 'var(--cp-text)' : 'var(--cp-muted)' }}
                >
                  {t('cmp.diffOnly')}
                  <span style={{ width: 32, height: 18, borderRadius: 9, padding: 2, display: 'flex', justifyContent: diffOnly ? 'flex-end' : 'flex-start', background: diffOnly ? 'var(--cp-text)' : 'var(--cp-bar)' }}>
                    <span style={{ width: 14, height: 14, borderRadius: '50%', background: 'var(--cp-page)' }} />
                  </span>
                </button>
              );
              // OFFER-NOTE: a rebate on screen says it may have expired, right under the rebate row.
              const ends = allNew ? cars.flatMap(c => c.nc.advisors.map(a => offerOf(a)).filter(Boolean).map(o => o.until || '')) : [];
              if (ends.length && top.some(x => x.rank === 3)) {
                top.push({ rank: 3.5, row: <div key="offer-note" style={{ display: 'flex', justifyContent: 'center', padding: '0 0 10px' }}><OfferNote until={ends.filter(Boolean).sort()[0]} lang={i18n.language} many /></div> });
              }
              return (
                <>
                  <Sec label={t('cmp.sec.key')} right={diffToggle} />
                  {top.sort((x, y) => x.rank - y.rank).map(x => x.row)}
                  {!top.length && !moreCount && (
                    <div style={{ padding: '24px 0', textAlign: 'center', fontSize: 13, color: 'var(--cp-muted)' }}>{t('cmp.noDiff')}</div>
                  )}
                  {moreCount > 0 && (
                    <details className="cp-more" open={moreOpen} onToggle={e => setMoreOpen(e.currentTarget.open)}>
                      <summary style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 46, marginTop: 20, borderRadius: 10, border: '1px solid var(--cp-border)', fontSize: 14, fontWeight: 600 }}>
                        {moreOpen ? t('cmp.lessDetails') : t('cmp.moreDetails', { n: moreCount })}
                        <ChevronDown size={15} style={{ transform: moreOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                      </summary>
                      {more}
                    </details>
                  )}
                </>
              );
            })()}
          </div>

          {/* ── Open each car, one button under its own column ── */}
            <div className="cp-grid" style={{ marginTop: 20 }}>
              {cars.map(car => openHref(car) ? (
                <Link
                  key={car.id}
                  to={openHref(car)}
                  aria-label={`${t('cmp.view')} ${carName(car)}`}
                  className={`cp-view${car.id === verdict?.car.id ? ' xd-crimson-fill' : ''}`}
                >
                  {t('cmp.view')} →
                </Link>
              ) : <div key={car.id} />)}
            </div>

        </div>
      </div>

      {sheet && sheet.nc && (
        <AdvisorSheet brand={sheet.brand} model={sheet.model} variant={sheet.nc.picked.name} variantId={sheet.nc.picked.id}
          price={sheet.selling_price} source="compare" onClose={() => setSheet(null)} />
      )}

      {!sub && <MarketplaceFooter />}
    </>
  );
}
