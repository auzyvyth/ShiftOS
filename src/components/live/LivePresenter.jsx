/*
 * LivePresenter.jsx — the live presentation screen of a seller's mini page (/s/:slug, rendered by
 * SalesmanProfilePage; also the demo on the for-salesmen page). Marks the seller live with
 * set_live_listing (table seller_live_state, history in live_sessions), creates quotes (create_quote),
 * checks the loan poster quota (loan_poster_quota), writes leads and analytics_events.
 * Loan and salary maths: src/utils/financing.js and the live helpers it imports.
 * Map: docs/HANDOVER.md, tables: docs/DATABASE_MAP.md.
 */
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Contact, Eye, EyeOff, Expand, Info, LayoutTemplate, List, Lock, Maximize2, QrCode, Search, Pencil, Receipt, Shrink, SlidersHorizontal, UserPlus, X, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '../../supabaseClient';
import {
  monthlyPayment, loanTotals, DEFAULT_EIR, DEFAULT_LOAN_RATIO, MAX_TENURE_YEARS, HIGH_VALUE_THRESHOLD,
} from '../../utils/financing';
import {
  salaryGuide, eirForTenure, fmtRate, liveReport, SALARY_SHARE, maxMonthlyFromPay, budgetMatches, budgetAll,
  liveFocus, focusNextStep,
  netPrice, rebateNeedsAsk, rebateKey, carLabel, isLocalNew, LOCAL_NEW_EIR, savedRebates, clampRateInput, RATE_MAX, tenuresFor, maxTenureYears, rateWarning, eirCap, MAX_CAR_AGE_AT_END,
  tightCapFromPay, shortVariantNames, variantExtras, dsrOf, DSR_TIGHT, revealPick, viewerHandle, HANDLE_MAX,
  brandName, orderedBrands, brandGroups, walkOrder, moveBrandIds, moveCarIds,
} from '../../utils/liveMaths';
import {
  LIVE_COPY, initialLiveLang, saveLiveLang, initialLiveCta, saveLiveCta, ctaLine, CTA_MAX, initialLiveOffer, saveLiveOffer, OFFER_MAX, initialLiveInsFigures, saveLiveInsFigures, initialLiveCarRates, saveLiveCarRates, initialLiveBio, saveLiveBio, initialLiveDark, saveLiveDark, initialClassicTheme, saveClassicTheme, initialLiveRebates, saveLiveRebates, initialLiveRate, saveLiveRate, flatNoticeDue, markFlatNoticeSeen, LIVE_RATE_LOCAL_KEY, COMPARE_COPY, STUDIO_COPY,
} from './liveCopy';
import { NCD_TIERS, motorPremium, insuranceRegion, ncdLabel } from '../../utils/motorInsurance';
import { ACCENT_PRESETS, DEFAULT_ACCENT, STUDIO_ACCENT, accentTheme, initialLiveAccent, saveLiveAccent } from '../../utils/liveAccent';
import { useNewCarInfo, useNewCarInfos, useNewCarVariant, pickNewCarVariant, preloadNewCarInfos } from '../newcar/NewCarListingInfo';
import { useModelColours } from '../../hooks/useModelColours';
import { coloursFor, withPhotoOnly, colourExtra, colourKey, swatchFor, loadColourExtras, saveColourExtras } from '../../utils/modelColours';
import { useModalHistory } from '../../hooks/useModalHistory';
import { setLiveOpen } from '../../lib/onlinePresence';
import { cdnImg, imgFallback, isSeeThroughPhoto } from '../../utils/img';
import { seeThroughBox } from '../../utils/seeThrough';
import { carSizeK } from '../../utils/carSize';
import { SITE_URL } from '../../config/site';
import { runInviteShare } from '../referral/InviteStrip';
import LiveStudio from './LiveStudio';
import ClassicDesk, { CD_CSS, CD_H, cdWidth } from './ClassicDesk';
import LiveCompare from './LiveCompare';
import { buildSheet } from '../../utils/variantCompare';
import LiveDepositFor, { DepositForButton } from './LiveDepositFor';
import LiveLookIntro from './LiveLookIntro';
// LIVE-QR (owner 2026-12-22): a QR to the seller's own page, on when a Live starts.
import LiveQr from './LiveQr';
import { GiftRow, GiftPicker, GIFT_CSS, initialLiveGifts, saveLiveGifts, toggleGift, giftsFor, giftsToAll } from './liveGifts';
import SectionBoundary from '../SectionBoundary';
import { LIVE_QR_DEFAULT_ON, liveQrUrl, liveQrHasOffer } from './liveQr';
import { useProfile, getDealerIdFromProfile } from '../../hooks/useProfile';
import { leadPathFor } from '../../utils/enquiryLink';
import { isPremiumSalesman } from '../../utils/salesmanPlan';
// LITE-TASTE (owner 2026-12-21): Live Quote is introduced to Lite only after a Live of more than 10 minutes.
import { usePlanAllowances } from '../../hooks/usePlanAllowances';
import { opensFullLive } from '../../utils/liteFullLive';
import { LiteQuoteSheet, LiteQuoteHint, LITE_QUOTE_HINT_MS, liteQuoteHintSeen, markLiteQuoteHintSeen } from './LiteLiveQuote';
import { liveLeadRow, upsertSaved, sameViewer, quoteArgsFor } from '../../utils/liveLeads';
import { saveLastLive } from '../../utils/lastLive';
import { quoteFigures, quoteMessage, saveQuoteToken } from '../../utils/quoteMaths';
import ColorField from '../popups/ColorField';

// Live presentation — the seller's full-screen view of their own cars, built
// to be shown on a TikTok / FB live (camera on the screen, or screen-share).
//
// TikTok can strike a live for a phone number, link, QR code or "WhatsApp me"
// on screen. So the seller's name + number (the contact box) is HIDDEN by
// default and only shows when the seller taps the contact button, for this
// live only; tapping the box hides it again. Never a URL or app logo. The one
// QR is the Live QR to the seller's own page (LIVE-QR, owner 2026-12-22,
// LiveQr.jsx): the owner chose it knowing the risk, ON when a Live starts
// ("Keep it on"); the top-bar QR button hides it for that Live.
// When it IS on it is loud (owner, 2026-10-17): an accent banner, "Contact
// me" + the number big, like the posters advisors hold up. Loud, still opt-in.
// Viewers also reach the seller through the profile bio link, which lands on
// the mini page — and the car on this screen is pinned there ("Live now",
// set_live_listing). The #number is the shared language: a viewer comments
// "#3", the seller says "tap my profile, car #3".
//
// The Cars screen (redesign, owner 2026-10-22): one big number, the picked
// monthly, at the top beside the photo, out of TikTok's comment area (it
// covers the bottom-left of the stream). Under it the deposit chips, then the
// working (price - rebate - deposit = loan at rate) and the rest. One formula
// (financing.js). The default (10% down, 7 years) is the same estimate the
// mini page card shows, so the two never disagree.
//
// Controls and answers are kept apart (owner, 2026-10-22). What a VIEWER asks
// about is a tap on stage: deposit chips (the first chip takes a typed amount,
// in place), tenure tiles, variant, NCD. What the SELLER sets once is in
// Adjust: rate, rebates (one list for every car), insurance, offer. The
// working is read-only. It used to turn into input boxes when tapped
// (2026-10-17), so nobody could tell a setting from a result.
//
// One accent colour (the seller's pick) on exactly what is selected and the
// big monthly; everything else is ink on white. The tinted rows and the
// gradient (2026-10-13) read as six colours fighting on one screen.
//
// A new-car MODEL card (is_model_card, 20261017c) covers every variant: a
// variant row under the title switches price and spec, the same store the car
// page uses (useNewCarVariant), so a viewer who opens #N sees the same variant.
//
// Deposit chips switch the whole sheet; tapping a tenure row picks it (shown
// big, with a take-home-pay guide that always prints the 35% rule). The rate
// can be typed FLAT, the way brochures quote it, and is converted to EIR per
// tenure (liveMaths.eirForTenure).
//
// Cars above HIGH_VALUE_THRESHOLD get the table like any other, labelled as a
// rough guide (banks decide case by case). Since 2026-10-25 the cards and
// calcMonthly estimate them too.
//
// The breakdown beside the photo is the WORKING: the trust a viewer got from
// watching the seller punch it into a calculator.
//
// Budget tab: the reverse question ("gaji RM3,500, boleh ambil kereta apa?").
// The viewer's monthly budget, or their take-home pay run through the same
// 35% rule backwards, lists which of the seller's cars fit (liveMaths
// budgetMatches). Tapping one opens it with that deposit and tenure picked.
//
// Leaving after a minute or more shows the live report: counts from the
// seller's own analytics rows in the live window. Counts only, never a buyer's
// name — the report may still be on stream.
//
// `embedded` = the same screen as a live demo inside a page (the /for-salesmen
// hero). It renders in place instead of full screen, and does nothing a live
// does: no portal or scroll lock, no keyboard, no wake lock, no exit or report,
// no contact box, never calls set_live_listing (a seller browsing the page would
// pin a car on their own mini page), and never saves language or colour.
//
// New-car advisors (NEWCAR-1): their cards are ordinary listings (condition
// 'new'), priced from the brand's official list by the DB. `officialNew` says
// the seller is an advisor, so a new car's note names the price as official.
// A new car of another brand (OTHER-BRAND, is_model_card false) was priced by
// the seller, so it never gets that note.

// Brand order for the Jump list (LIVE-BRANDS), kept on this device only.
// Brands the seller hid (LIVE-FOCUS), on this device only.
const HIDE_BRANDS_KEY = 'xd_live_hide_brands';
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-MY');
// Ringgit with the unit set small (.lp-rm) so the digits carry the weight.
// Photos go through the resizer (img.js): the raw uploads are 2-5 MB, and a
// tap to the next photo kept the old one on screen until the new file landed,
// so three quick taps showed nothing new until the last arrived. 960px is
// sharp on the zoomed desktop stage; the phone box is smaller.
const PHOTO_W = 960;
const photoUrl = (u) => cdnImg(u, PHOTO_W, 75);
// The preloaded Image objects are KEPT (not just fired and forgotten): a
// live image is what lets the browser reuse the download for the <img> with
// the same URL, whatever cache headers the resizer sends. Capped so a long
// live does not hold every photo of every car.
const preloaded = new Map();
const PRELOAD_MAX = 60;
const preload = (u) => {
  if (!u || preloaded.has(u) || typeof Image === 'undefined') return;
  const im = new Image();
  im.decoding = 'async';
  im.src = photoUrl(u);
  preloaded.set(u, im);
  if (preloaded.size > PRELOAD_MAX) preloaded.delete(preloaded.keys().next().value);
};


// LIVE-FIT (owner, 2026-12-06: "every car image is very small"): a see-through photo carries its own
// empty margin, so drawn whole the car filled about half the box. Cut-outs are cropped to the car's
// outline and fitted to the box with a margin on every side (CSS .lp-fit), so the car is one size
// whatever the file's empty space is. A photo with a background keeps the plain contain fit.
// CAR-SIZE (2026-12-08): same AREA, not same width, so a long low car (S70 RS) is not drawn small.
const carVars = (box) => {
  const ar = (box.w * box.ar) / box.h;
  return { '--car-ar': ar.toFixed(4), '--car-k': carSizeK(ar).toFixed(4) };
};
function PhotoFit({ src, alt, onError }) {
  const [box, setBox] = useState(null);
  useEffect(() => {
    let off = false;
    setBox(null);
    if (isSeeThroughPhoto(src)) seeThroughBox(src).then((b) => { if (!off) setBox(b || null); }, () => {});
    return () => { off = true; };
  }, [src]);
  const url = photoUrl(src);
  if (!box) return <img key={src} src={url} alt={alt} decoding="async" onError={onError} />;
  return (
    <span className="lp-fit" style={carVars(box)}>
      <img key={src} src={url} alt={alt} decoding="async" onError={onError}
        style={{ width: `${(100 / box.w).toFixed(3)}%`, height: `${(100 / box.h).toFixed(3)}%`, left: `${(-box.x / box.w * 100).toFixed(3)}%`, top: `${(-box.y / box.h * 100).toFixed(3)}%` }} />
    </span>
  );
}

const Money = ({ n }) => <><span className="lp-rm">RM</span>{fmt(n)}</>;

// Motion is for the camera (LIVE-MOTION, owner 2026-10-25): sellers film a
// monitor and TikTok compresses it, so only slow, large moves survive. Off
// when the phone asks for reduced motion.
const reducedMotion = () => typeof window !== 'undefined'
  && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ROLL_MS = 650;
// The big monthly ROLLS to a new value when a deposit / tenure / rate tap
// changes it: viewers watch a number move. A new car (snapKey) jumps straight
// there, so the roll never reads as one car's price turning into another's.
// Its own component: the presenter re-fits on every render, and a roll is ~40.
const RollingNumber = ({ value, snapKey }) => {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const snap = useRef(snapKey);
  useEffect(() => {
    if (snap.current !== snapKey || reducedMotion() || from.current === value) {
      snap.current = snapKey;
      from.current = value;
      setShown(value);
      return undefined;
    }
    const start = from.current;
    const t0 = performance.now();
    let raf;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ROLL_MS);
      const v = start + (value - start) * (1 - (1 - k) ** 3); // ease out
      from.current = v;
      setShown(k === 1 ? value : v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, snapKey]);
  return fmt(Math.round(shown));
};
const TENURES = [5, 7, MAX_TENURE_YEARS];
const DEFAULT_DOWN = Math.round((1 - DEFAULT_LOAN_RATIO) * 100); // 10
const DOWN_ROWS = [DEFAULT_DOWN, 20, 30];
// Budget deposit chips after the typed one: none, RM 10k, RM 20k.
const BUDGET_DOWNS = [0, 10000, 20000];
const DEFAULT_TENURE = 7;
const HEARTBEAT_MS = 4 * 60 * 1000; // live_until window is 10 min server-side
const REPORT_MIN_MS = 60 * 1000;     // a quick peek at the presenter is not a live

// The key a typed insurance figure is saved under: the listing, plus the
// variant on a model card (each variant's premium differs with its price).
const insKey = (c, variantId) => (variantId ? `${c?.id}:${variantId}` : c?.id);

// Title only: the Cars screen prints the variant beside it in grey (and the
// desktop variant switch names it). Everywhere else uses carLabel, with the variant.
const carName = (c) => [c.year, c.brand, c.model].filter(Boolean).join(' ');

// 0182479790 / 60182479790 -> 018-2479790, the way it is said out loud.
const fmtPhone = (raw) => {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('60')) d = `0${d.slice(2)}`;
  if (d.length < 9) return '';
  return `${d.slice(0, 3)}-${d.slice(3)}`;
};

// `basic` = a Lite seller's presenter (LIVE-BASIC, owner 2026-11-01: "make lite
// calculator basic"). The only Premium-only part of Lite their two real users
// touched was Live, and it was all free, so a lapsed trial lost nothing. Basic
// keeps one car: price, deposit chips, the monthly and its tenures, the working
// (price, insurance + NCD, rebate, deposit, loan, rate) and the bank notes.
// Rebate and insurance came back to basic on 2026-11-10 (owner: the free
// presenter must do what a paid spreadsheet calculator does); both are typed on
// their own line, Adjust > Rebates stays Premium. Budget, Viewer, Docs, totals,
// salary guide, offer, variant extras, the car list, colour and comment line
// are Premium. The upsell is in Settings and the
// report, never on the stage (viewers see the stage).
// LITE-FULL-LIVE (2026-12-22): one Live a month on Lite also gets Budget + Viewer (`liteFull`, `budgetOk` below).
export default function LivePresenter({ listings, slug, sellerId, sellerName, sellerPhone, onClose, embedded = false, officialNew = false, initialLang, basic = false, canInvite = false, onReorder, panelPath = null, fullLiveChosen = false, pageOffers = false, sellerPhoto = null }) {
  // "Online now" in the console counts this tab as live (src/lib/onlinePresence.js).
  // Not for the embedded demo on the marketing page, which is not a real live.
  useEffect(() => {
    if (embedded) return undefined;
    setLiveOpen(true);
    return () => setLiveOpen(false);
  }, [embedded]);
  const [mode, setMode] = useState('cars'); // 'cars' | 'budget' | 'docs'
  const [docsKind, setDocsKind] = useState('employee'); // 'employee' | 'self'
  const [idx, setIdx] = useState(0);
  // Which way the last car change went: the new car slides in from that side.
  const [dir, setDir] = useState(0);
  // Jump to a car (LIVE-JUMP, owner 2026-10-25): ten Proton cards meant five
  // taps on Next to reach one. Desktop: a list in the margin beside the stage,
  // outside what a phone filming the monitor records. Phone: a sheet from the
  // bottom nav. Plus a typed number + Enter, since viewers comment "#7".
  const [pickOpen, setPickOpen] = useState(false);
  const [pickQ, setPickQ] = useState('');
  const [typedNo, setTypedNo] = useState('');
  const pickListRef = useRef(null);
  const [openBrands, setOpenBrands] = useState(() => new Set());
  // LIVE-ORDER: "Arrange" mode in the Jump list, where the seller moves brands and
  // cars up/down. The order IS the "#N" numbers, saved on the account (onReorder).
  const [arrange, setArrange] = useState(false);
  // LIVE-FOCUS (owner, 2026-11-23): the brands the seller HID, so a customer being
  // shown Proton never sees the other models. Hidden brands leave Next/Back, the
  // Jump list and Budget. Stored as hidden, so a brand added later shows.
  const [hiddenBrands, setHiddenBrands] = useState(() => {
    try { const v = JSON.parse(localStorage.getItem(HIDE_BRANDS_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
  });
  const [imgIdx, setImgIdx] = useState(0);
  // Full view of the car photo. It fills the STAGE, not the browser window, so
  // it is never wider than the calculator (owner, 2026-10-22): on a phone that
  // is the portrait stage, on desktop the zoomed 750px stage the camera films.
  const [photoFull, setPhotoFull] = useState(false);
  const [rateInfo, setRateInfo] = useState(false);
  const photoTouchX = useRef(null);
  const [adjustOpen, setAdjustOpen] = useState(false);
  // ONE close button, top right, always (owner, 2026-10-22). It closes what is
  // open first (full photo, then Adjust); only with nothing open does it offer
  // to end the live, and that asks first. A seller aiming for Adjust's own
  // close hit the live's X a row above it and ended the stream.
  const [confirmEnd, setConfirmEnd] = useState(false);
  // A rebate over REBATE_ASK_SHARE of the price asks "keep it?" once it is typed
  // (never refused: a dealership may run a real crazy deal). Changing it puts
  // back what the box held when the seller started typing.
  const [rebateAsk, setRebateAsk] = useState(null);
  const rebatePrev = useRef({});
  const requestExit = () => {
    if (photoFull) setPhotoFull(false);
    else if (pickOpen) setPickOpen(false);
    else if (adjustOpen) setAdjustOpen(false);
    else if (budgetSetOpen) setBudgetSetOpen(false);
    else setConfirmEnd(true);
  };
  // Adjust closes on a tap anywhere outside it, or Escape (owner, 2026-10-21).
  // 'click', not 'pointerdown': the tapped control acts first, then the panel
  // closes, so the layout never shifts under a finger mid-tap. Anything that
  // OPENS the panel (the sliders button, the Rebate line) carries
  // data-adjust-open, or the click that opened it would close it again.
  const adjustRef = useRef(null);
  useEffect(() => {
    if (!adjustOpen) return undefined;
    // composedPath is fixed at dispatch, so a control that re-renders out of
    // the DOM during its own click still counts as inside.
    const onClick = (e) => {
      const path = e.composedPath();
      const opener = path.some((n) => n?.dataset?.adjustOpen !== undefined);
      // The look intro's bubble is not "outside" Adjust: tapping it must not close the pop-up it points into.
      const tour = path.some((n) => n?.dataset?.tourLayer !== undefined);
      if (!path.includes(adjustRef.current) && !opener && !tour) setAdjustOpen(false);
    };
    // Esc closes Adjust and stops there: React re-renders between listeners,
    // so the presenter's own Esc (on window) would otherwise see Adjust shut
    // and offer to end the live.
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setAdjustOpen(false); } };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [adjustOpen]);
  const [showContact, setShowContact] = useState(false); // off every time: see header
  // The Live QR (LIVE-QR): on when a Live starts (LIVE_QR_DEFAULT_ON in liveQr.js), the top-bar button hides it.
  // Not on the embedded demo: its page is not a real seller's.
  const [showQr, setShowQr] = useState(LIVE_QR_DEFAULT_ON);
  const qrOk = !embedded && !!liveQrUrl(slug);
  // Two rates, each set once and remembered per device (liveCopy.js
  // initialLiveRate): new Proton/Perodua (isLocalNew, 4.8% EIR to start) and
  // every other car. Each car is worked on its own group's rate.
  const [rates, setRates] = useState(() => {
    const std = { eir: String(DEFAULT_EIR), basis: 'eir' };
    const local = { eir: String(LOCAL_NEW_EIR), basis: 'eir' };
    if (embedded) return { std, local };
    return { std: initialLiveRate(DEFAULT_EIR, RATE_MAX), local: initialLiveRate(LOCAL_NEW_EIR, RATE_MAX, LIVE_RATE_LOCAL_KEY) };
  });
  const setRate = (group, patch) => setRates((r) => ({ ...r, [group]: { ...r[group], ...patch } }));
  useEffect(() => {
    if (embedded) return;
    saveLiveRate(rates.std.eir, rates.std.basis);
    saveLiveRate(rates.local.eir, rates.local.basis, LIVE_RATE_LOCAL_KEY);
  }, [rates, embedded]);
  // The rate rows Adjust shows: only the groups this live actually has.
  const rateGroups = [
    listings.some(isLocalNew) && 'local',
    (!listings.length || listings.some((c) => !isLocalNew(c))) && 'std',
  ].filter(Boolean);
  // A car's own rate (typed on its Rate line, kept on this device until
  // changed) wins over its group's; the basis it was typed in goes with it.
  const [carRates, setCarRates] = useState(() => (embedded ? {} : initialLiveCarRates()));
  const [rateEdit, setRateEdit] = useState(false);
  // A typed rate that looks flat (under 4% "EIR") asks ONCE, when the seller
  // finishes typing (leaves the box / Enter), never per keystroke, and once
  // per value. `{ group } | { carId }` says which rate it is, plus `rate`.
  const [rateAsk, setRateAsk] = useState(null);
  const rateAsked = useRef(new Set());
  const askIfFlat = (target, rateValue, rateBasis) => {
    if (embedded || rateWarning(rateValue, rateBasis, DEFAULT_TENURE) !== 'looksFlat') return;
    const key = `${target.group || target.carId}:${Number(rateValue)}`;
    if (rateAsked.current.has(key)) return;
    rateAsked.current.add(key);
    setRateAsk({ ...target, rate: Number(rateValue) });
  };
  const answerRateAsk = (isFlat) => {
    const a = rateAsk;
    setRateAsk(null);
    if (!a || !isFlat) return;
    if (a.carId) setCarRates((m) => ({ ...m, [a.carId]: { ...m[a.carId], b: 'flat' } }));
    else setRate(a.group, { basis: 'flat' });
  };
  // FLAT-ONCE: told once per device that interest is flat now; the rate typed here goes to every model.
  const [flatNotice, setFlatNotice] = useState(() => !embedded && flatNoticeDue());
  const [flatDraft, setFlatDraft] = useState(() => (rates.std.basis === 'flat' ? rates.std.eir : ''));
  const closeFlatNotice = (apply) => {
    if (apply) {
      const n = Math.round(Number(flatDraft) * 100) / 100;
      if (!(n > 0 && n <= RATE_MAX)) return;
      setRates({ std: { eir: String(n), basis: 'flat' }, local: { eir: String(n), basis: 'flat' } });
      setCarRates({});
    }
    markFlatNoticeSeen();
    setFlatNotice(false);
  };
  const rateOf = (c) => {
    const own = carRates[c?.id];
    if (own && Number(own.r) > 0) return { rate: Number(own.r), basis: own.b === 'flat' ? 'flat' : 'eir', own: true };
    const r = rates[isLocalNew(c) ? 'local' : 'std'];
    return { rate: Math.max(0, Number(r.eir) || 0), basis: r.basis, own: false };
  };
  const [customDown, setCustomDown] = useState('');
  // LIVE-DEPOSIT-FOR: the Monthly budget pop-up on the car. The figure stays while the seller moves between cars.
  const [depForAmt, setDepForAmt] = useState('');
  // Rebate per car, never saved to the listing (promos change monthly). Every
  // car's rebate is remembered on this device until the month ends, Malaysia
  // time (owner, 2026-10-22; it was model cards only), so the seller types
  // this month's numbers once in Adjust > Rebates, not every live.
  const [rebates, setRebates] = useState(() => (embedded ? {} : initialLiveRebates(savedRebates)));
  const listingIds = listings.map((c) => c.id).join(',');
  useEffect(() => {
    // No cars yet = nothing to compare against; saving now would wipe the list.
    if (embedded || !listingIds) return;
    const ids = new Set(listingIds.split(','));
    // A key is "<listing>" or "<listing>:<variant>": keep it while its car is in the list.
    const keep = Object.fromEntries(Object.entries(rebates).filter(([k, v]) => ids.has(k.split(':')[0]) && Number(v) > 0));
    saveLiveRebates(keep);
  }, [rebates, listingIds, embedded]);
  const [pick, setPick] = useState({ row: DEFAULT_DOWN, years: DEFAULT_TENURE });
  // The first deposit chip is typed into, in place.
  const [depEdit, setDepEdit] = useState(false);
  const [adjustTab, setAdjustTab] = useState('fin'); // 'fin' | 'rebates' | 'look'
  // The Rebate line on the sheet is typed into in place (owner, 2026-10-22: a
  // seller found opening Adjust for one car's rebate slower than the old way).
  // Adjust > Rebates stays for setting every car before a live.
  const [rebateEdit, setRebateEdit] = useState(false);
  // Adjust > Rebates: which car's boxes are showing (null = the car on screen).
  const [rebCar, setRebCar] = useState(null);
  const [giftOpen, setGiftOpen] = useState(null); // Offers tab: the variant whose free gifts are open
  const [offHelp, setOffHelp] = useState(false);
  useEffect(() => { if (!adjustOpen) setRebCar(null); }, [adjustOpen]);
  // Insurance in the loan (motorInsurance.js): on/off remembered per device;
  // the NCD is the viewer's, picked on the pills under the working; a typed
  // figure (the seller's insurer quote, or an EV) wins for that car. Typed on
  // the Insurance line in place, like the rebate, and remembered on this
  // device until changed (owner, 2026-10-24). A model card keeps one figure
  // per VARIANT (insKey): the premium follows the variant's price.
  const [ncd, setNcd] = useState(0);
  const [insTyped, setInsTyped] = useState(() => (embedded ? {} : initialLiveInsFigures()));
  const [insEdit, setInsEdit] = useState(false);
  useEffect(() => {
    // Same guard as rebates: no cars yet = nothing to compare against.
    if (embedded || !listingIds) return;
    const ids = new Set(listingIds.split(','));
    const keep = Object.fromEntries(Object.entries(insTyped)
      .filter(([k, v]) => ids.has(k.split(':')[0]) && Number(v) > 0));
    saveLiveInsFigures(keep);
  }, [insTyped, listingIds, embedded]);
  useEffect(() => {
    if (embedded || !listingIds) return;
    const ids = new Set(listingIds.split(','));
    saveLiveCarRates(Object.fromEntries(Object.entries(carRates).filter(([k, v]) => ids.has(k) && Number(v?.r) > 0)));
  }, [carRates, listingIds, embedded]);
  // Budget mode: what the viewer said in the chat.
  const [budgetKind, setBudgetKind] = useState('monthly'); // 'monthly' | 'pay'
  const [budgetAmount, setBudgetAmount] = useState('');
  // What the viewer already pays a month (take-home mode only): it comes off
  // the same 35%, and every car gets a DSR verdict (owner, 2026-10-24).
  const [budgetCommit, setBudgetCommit] = useState('');
  // Budget settings (deposit, years, rates) are a pop-up behind the Change
  // button on the summary line, on every screen size (owner, 2026-10-24: the
  // panel that stayed open on desktop pushed the cars below the fold).
  const [budgetSetOpen, setBudgetSetOpen] = useState(false);
  // Budget deposit: a preset (RM, 0 = none) or 'c', the typed first chip.
  const [budgetDep, setBudgetDep] = useState(0);
  const [budgetCustom, setBudgetCustom] = useState('');
  const [budgetDepEdit, setBudgetDepEdit] = useState(false);
  const [budgetYears, setBudgetYears] = useState(DEFAULT_TENURE);
  // Variant picked on a model card's Budget row, by #N. Only a variant that
  // fits can be picked; one that stops fitting falls back to the row's own.
  const [budgetPick, setBudgetPick] = useState({});
  // Every car is on one screen, never a scroll (owner, 2026-10-24): a column
  // that holds more cars than fit shows them a page at a time, one tap per page.
  // Pages belong to one budget: `key` is the inputs they were turned under, and
  // a new number or setting starts every column on its first page again.
  const [budgetPage, setBudgetPage] = useState({ key: '', fit: 0, side: 0 });
  // Take-home mode has two views of the SAME rows (REVEAL-1, owner 2026-10-30):
  // List (the columns) or Viewer, one viewer's name and one answer, for the
  // "gaji korang berapa?" segment. Names are typed by the seller from the
  // comments, held in memory only, never saved and never in the live report.
  const [budgetView, setBudgetView] = useState('list'); // 'list' | 'reveal'
  const [viewer, setViewer] = useState('');
  const [viewerQueue, setViewerQueue] = useState([]);
  const [viewerDraft, setViewerDraft] = useState('');
  // LIVE-LEADS (owner, 2026-12-20): a viewer saved as a lead, with the car and the
  // figures they asked about. `savedLeads` lives for this Live only and feeds the
  // after-Live list in the report; the leads themselves are in the seller's Leads.
  // Only the seller on their own page (a signed-in profile that IS this seller), and
  // Premium only (owner, 2026-12-20: "do not put this inside salesman Lite, only
  // Premium"): isPremiumSalesman is the same test create_quote makes, so a seller who
  // can save a viewer can also send them a quote. Never on Lite's basic presenter.
  const { profile: me } = useProfile();
  const canSaveLead = !basic && !embedded && !!sellerId && me?.id === sellerId && isPremiumSalesman(me);
  const [savedLeads, setSavedLeads] = useState([]);
  // LITE-TASTE (owner, 2026-12-22: "make the button visible, always"): the Lite seller on their own page
  // has a Receipt button in the bottom nav on the Cars screen that sends a quote for the car on screen
  // (LiteLiveQuote.jsx). It counts against the month's free quotes (my_plan_allowances, create_quote).
  // A one-time hint points at it after LITE_QUOTE_HINT_MS (5 min) of Live. Premium uses Save lead instead.
  const liteMine = basic && !embedded && !!sellerId && me?.id === sellerId && !isPremiumSalesman(me);
  const { allowance: liteAllowance, reload: reloadLiteAllowance } = usePlanAllowances(liteMine);
  const canLiteQuote = liteMine && liteAllowance?.quote_limit != null;
  // LITE-FULL-LIVE (owner, 2026-12-22; v2 after testing: "always ask first ... under 5 minutes keep it usable"):
  // one Live a month on Lite opens the Budget tab (with its Viewer view) for that whole Live, ONLY when the seller
  // said yes on their page before the Live (SalesmanProfilePage.jsx asks; prop `fullLiveChosen`). On yes, the
  // first heartbeat that lands marks this Live full in the DB (claim_full_live, migration 20261227d, in `push`
  // below) and Budget opens, with a toast and a line in Adjust saying so. A refresh or rejoin within 10 minutes is
  // the same Live: the DB then says full_live_now and it reopens full without asking. Once on, it stays on until the
  // presenter closes. A full Live that ends under 5 minutes does not use up the month's one (the DB counts it).
  // Docs, totals, salary guide, car list, colours and Save lead stay Premium.
  const [liteFull, setLiteFull] = useState(false);
  const fullWanted = useRef(false);   // the seller said yes; claim at the next heartbeat until it lands
  // Claim right away: try every 3 seconds (the Live row appears with the first heartbeat, about 0.6 s in) until it
  // lands, is refused, or 2 minutes pass; the heartbeat in `push` keeps trying after that.
  useEffect(() => {
    if (fullWanted.current === 'done' || !liteMine || !fullLiveChosen) return undefined;
    fullWanted.current = true;
    let tries = 0;
    const id = setInterval(async () => {
      tries += 1;
      if (fullWanted.current !== true || tries > 40) { clearInterval(id); return; }
      const { data: r, error } = await supabase.rpc('claim_full_live');
      if (!error && r === 'ok') { clearInterval(id); fullOn(); }
      else if (!error && (r === 'used_up' || r === 'not_lite')) { clearInterval(id); fullWanted.current = false; }
    }, 3000);
    return () => clearInterval(id);
  }, [liteMine, fullLiveChosen]); // eslint-disable-line react-hooks/exhaustive-deps
  const fullOn = () => {
    if (fullWanted.current === 'done') return;
    fullWanted.current = 'done';
    setLiteFull(true);
    toast.success(t.fullLiveOn, { duration: 5000 });
  };
  useEffect(() => { if (liteMine && opensFullLive(liteAllowance)) fullOn(); }, [liteMine, liteAllowance]); // eslint-disable-line react-hooks/exhaustive-deps
  const budgetOk = !basic || liteFull; // Budget + Viewer: Premium, or Lite's full Live
  const [liteQuote, setLiteQuote] = useState(null); // null | entry from leadFromCar()
  const [liteHint, setLiteHint] = useState(false);
  const [leadAsk, setLeadAsk] = useState(null); // null | { handle, entry }
  const [leadSaving, setLeadSaving] = useState(false);
  const pickBudgetVariant = (n, variantId) => setBudgetPick((p) => ({ ...p, [n]: variantId }));
  const [report, setReport] = useState(null); // null = presenting; {loading} | result
  // Back while presenting asks first (a stray swipe must not end a live),
  // then ends it the same way the X does: the report shows, and Back again
  // closes. finish is declared below; the callback only runs on a gesture.
  useModalHistory(!embedded && !report, () => finish(), { isDirty: () => true });
  useModalHistory(!embedded && !!report, onClose);
  // Back closes the photo first, then (asking) the live.
  useModalHistory(!embedded && photoFull, () => setPhotoFull(false));
  useModalHistory(!embedded && confirmEnd, () => setConfirmEnd(false));
  useModalHistory(!embedded && !!leadAsk, () => setLeadAsk(null));
  const rememberRebate = (key) => { rebatePrev.current[key] = rebates[key] ?? ''; };
  const checkRebate = (key, listPrice) => {
    const n = Number(rebates[key]) || 0;
    if (rebateNeedsAsk(listPrice, n) && rebatePrev.current[key] !== rebates[key]) {
      setRebateAsk({ key, price: Number(listPrice) || 0, value: n });
    }
  };
  const undoRebate = () => {
    setRebateAsk((a) => {
      if (a) {
        const back = rebatePrev.current[a.key] ?? '';
        setRebates((r) => { const n = { ...r }; if (back === '') delete n[a.key]; else n[a.key] = back; return n; });
      }
      return null;
    });
  };
  useModalHistory(!embedded && !!rebateAsk, undoRebate);
  // Back = leave the rate as typed (the inline warning still shows).
  useModalHistory(!embedded && !!rateAsk, () => setRateAsk(null));
  useModalHistory(!embedded && flatNotice, () => closeFlatNotice(false));
  useModalHistory(!embedded && pickOpen, () => setPickOpen(false));
  // Back closes the Settings pop-up, never the live.
  useModalHistory(!embedded && adjustOpen, () => setAdjustOpen(false));
  useModalHistory(!embedded && budgetSetOpen, () => setBudgetSetOpen(false));
  // Presenter language, separate from the app's (liveCopy.js).
  const { i18n } = useTranslation();
  // `initialLang` lets a host page (the /for-salesmen demo) start it in its own language.
  const [lang, setLang] = useState(() => (initialLang === 'ms' || initialLang === 'en' ? initialLang : initialLiveLang(i18n.language)));
  // Accent colour: the seller's pick, kept readable for white text (liveAccent.js).
  const [accentPick, setAccentPick] = useState(initialLiveAccent);
  const pickAccent = (hex) => { setAccentPick(hex); if (!embedded) saveLiveAccent(hex); };
  // The seller's own comment line, remembered per device (liveCopy.js ctaLine).
  const [ctaCustom, setCtaCustom] = useState(() => (embedded ? '' : initialLiveCta()));
  const changeCta = (v) => { const next = v.slice(0, CTA_MAX); setCtaCustom(next); if (!embedded) saveLiveCta(next); };
  // "Link in bio" under the comment line, on unless switched off (liveCopy.js).
  const [bioOn, setBioOn] = useState(() => (embedded ? true : initialLiveBio()));
  const changeBio = (on) => { setBioOn(on); if (!embedded) saveLiveBio(on); };
  // Dark stage style (LIVE-DARK): a skin over the same screens, Premium only, off until picked.
  const [darkPick, setDarkPick] = useState(() => (embedded ? false : initialLiveDark()));
  const dark = darkPick && !basic;
  const theme = accentTheme((!basic && accentPick) || (dark ? STUDIO_ACCENT : DEFAULT_ACCENT));
  const changeDark = (on) => { setDarkPick(on); if (!embedded) saveLiveDark(on); };
  // LIVE-CLASSIC-2: the Classic stage in dark (default) or light, per device (Adjust > Look).
  // An embedded demo sits on a white marketing page: light.
  const [classicTheme, setClassicTheme] = useState(() => (embedded ? 'light' : initialClassicTheme()));
  const changeClassicTheme = (v) => { setClassicTheme(v); if (!embedded) saveClassicTheme(v); };
  // One-tap look switch on the stage itself (owner, 2026-12-04): Classic's top bar and the
  // Drevo Live viewer card carry it on desktop; the phone has no room, so there it is the
  // first row of Adjust. Premium only (Lite has no Look), never on the marketing demo.
  const canLook = !basic && !embedded;
  // The seller's standing offer (free extras), remembered per device (liveCopy.js).
  const [offer, setOffer] = useState(() => (embedded ? '' : initialLiveOffer()));
  const changeOffer = (v) => { const next = v.slice(0, OFFER_MAX); setOffer(next); if (!embedded) saveLiveOffer(next); };
  // LIVE-GIFTS: free gifts ticked per car, shown under the car (liveGifts.jsx). Drive only.
  const [giftMap, setGiftMap] = useState(() => (embedded ? {} : initialLiveGifts()));
  useEffect(() => { if (!embedded) saveLiveGifts(giftMap); }, [giftMap, embedded]);
  const flipGift = (id, key) => setGiftMap((m) => toggleGift(m, id, key));
  const giftsEveryVariant = (carId, list) => setGiftMap((m) => giftsToAll(m, carId, list));
  const t = LIVE_COPY[lang];
  const toggleLang = () => setLang((l) => { const next = l === 'ms' ? 'en' : 'ms'; if (!embedded) saveLiveLang(next); return next; });
  const startedAt = useRef(new Date());
  // LITE-TASTE: the hint shows once per device, LITE_QUOTE_HINT_MS after the Live opened.
  useEffect(() => {
    if (!canLiteQuote || liteQuoteHintSeen()) return undefined;
    const wait = Math.max(0, LITE_QUOTE_HINT_MS - (Date.now() - startedAt.current.getTime()));
    const id = setTimeout(() => setLiteHint(true), wait);
    return () => clearTimeout(id);
  }, [canLiteQuote]);
  const touchX = useRef(null);
  const fitRef = useRef(null);

  // Computer (mouse, 1024px+): the Classic board (ClassicDesk.jsx) is CD_H high, as wide as the
  // window's shape allows, and zoomed to fill it. null = phone/tablet, the stage sizes itself.
  const [deskZoom, setDeskZoom] = useState(null);
  // Full screen (desktop): hides the browser's tabs and address bar so the
  // stage the camera films gets that height too. The zoom follows on resize.
  const canFull = !embedded && typeof document !== 'undefined' && !!document.fullscreenEnabled;
  const [isFull, setIsFull] = useState(false);
  useEffect(() => {
    if (!canFull) return undefined;
    const on = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, [canFull]);
  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const [deskW, setDeskW] = useState(0);
  useEffect(() => {
    if (embedded || typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
    const update = () => {
      if (!mq.matches) { setDeskZoom(null); return; }
      const w = cdWidth(window.innerWidth, window.innerHeight);
      setDeskW(w);
      setDeskZoom(Math.min(window.innerWidth / w, window.innerHeight / CD_H));
    };
    update();
    window.addEventListener('resize', update);
    mq.addEventListener?.('change', update);
    return () => { window.removeEventListener('resize', update); mq.removeEventListener?.('change', update); };
  }, [embedded]);

  // Fit the Cars screen to the stage: a seller cannot scroll mid-pitch, and a
  // phone filming a monitor cannot see below the fold. Shrinks to 80% at most
  // on a phone, 65% on desktop (any smaller and the camera cannot read it),
  // then lets the page scroll.
  // Budget fits the same way: its cars page, they never scroll (2026-10-24).
  // Style is set directly so the measurement never costs a re-render.
  const fit = useRef(() => {});
  fit.current = () => {
    // Desktop goes to 65%: the stage is magnified to the screen and its figures
    // are drawn large, so 65% still reads on camera; the owner wants it never
    // to scroll (2026-10-24).
    const MIN = deskZoom ? 0.65 : 0.8;
    const el = fitRef.current;
    const body = el?.parentElement;
    if (!el || !body) return;
    el.style.zoom = '1';
    if (mode === 'docs') return;
    const pad = parseFloat(getComputedStyle(body).paddingTop) * 2 || 0;
    const avail = body.clientHeight - pad;
    const need = el.offsetHeight;
    if (need > avail && avail > 0) {
      // Shrinking widens the columns, which makes aspect-ratio boxes (the
      // photo) taller, so one measurement undershoots: step down until
      // nothing spills, never under the floor.
      let z = Math.max(MIN, avail / need);
      el.style.zoom = String(z);
      while (z > MIN && body.scrollHeight > body.clientHeight) {
        z = Math.max(MIN, z - 0.01);
        el.style.zoom = String(z);
      }
      // Wider columns also unwrap long names, so the first guess can land
      // smaller than needed: grow back while nothing spills.
      while (z < 1 && body.scrollHeight <= body.clientHeight) {
        z = Math.min(1, z + 0.01);
        el.style.zoom = String(z);
      }
      if (body.scrollHeight > body.clientHeight && z > MIN) {
        z = Math.max(MIN, z - 0.01);
        el.style.zoom = String(z);
      }
    }
  };
  useLayoutEffect(() => { fit.current(); });
  useEffect(() => {
    const body = fitRef.current?.parentElement;
    if (!body || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => fit.current());
    ro.observe(body);
    document.fonts?.ready?.then(() => fit.current());
    return () => ro.disconnect();
  }, [report]);

  // Every model card's variants loaded once, up front: a flip never waits on the database.
  const modelCardIds = listings.filter((c) => c.is_model_card).map((c) => c.id).join(',');
  useEffect(() => { preloadNewCarInfos(modelCardIds ? modelCardIds.split(',') : []); }, [modelCardIds]);
  const car = listings[idx] || null;
  // Variants of a model card. The info is checked against the car on screen so
  // the render right after a swipe never prices this car off the last one.
  const rawInfo = useNewCarInfo(car?.is_model_card ? car.id : null);
  const carInfo = rawInfo && car && rawInfo.brand === car.brand && rawInfo.model === car.model ? rawInfo : null;
  const { variants, current: variant, choose: chooseVariant } = useNewCarVariant(car?.id, carInfo);
  // Every model card's variants, for the Budget tab (budgetCars, below).
  // Also read while Adjust > Rebates is open: it lists one box per variant.
  const needInfos = mode === 'budget' || (adjustOpen && adjustTab === 'rebates');
  const cardInfos = useNewCarInfos(needInfos ? listings.filter((c) => c.is_model_card).map((c) => c.id) : []);
  // COLOUR-1 (owner, 2026-12-05): a model card's colour palette. Our table (new_car_colours) is the
  // default; the seller can type their own extra per colour (Adjust > Colours), kept on the device like a
  // rebate. The pick is for THIS live only. The colour's extra is added to the car's price, so the loan,
  // monthly and insurance estimate all follow it. No rows for a model = no palette.
  const [colourPick, setColourPick] = useState({});
  const [colourExtras, setColourExtras] = useState(() => (embedded ? {} : loadColourExtras()));
  useEffect(() => { if (!embedded) saveColourExtras(colourExtras); }, [colourExtras, embedded]);
  const colourRows = useModelColours(!basic && car?.is_model_card ? car.brand : null, car?.model);
  // A colour with no photo is left out when the model has photos for others (owner, 2026-12-08): picking
  // it showed the model's cover photo, which is another colour (e.MAS 5 Moonstone White showed Marble Cream).
  const palette = !basic && car?.is_model_card && variant ? withPhotoOnly(coloursFor(colourRows, variant.variant)) : [];
  const pickedColour = palette.find((r) => r.colour === colourPick[car?.id]) || null;
  const colourPlus = pickedColour ? colourExtra(pickedColour, colourExtras) : 0;
  const shown = car && variant
    ? { ...car, _variantId: variant.model_id, selling_price: (Number(variant.price) || 0) + colourPlus, variant: variant.variant, transmission: variant.transmission || car.transmission,
        _colour: pickedColour?.colour || null, _colourPlus: colourPlus }
    : car;
  // One rebate box per car, and per VARIANT on a model card (rebateKey).
  const rk = rebateKey(shown);
  const carGifts = !basic && car ? giftsFor(giftMap, rk) : [];

  // IDEA-62: what the live was really about, for the report. Time each car is
  // on the Cars screen, and the variant / colour chips tapped while it is up.
  // Never sent anywhere. Only the top car is kept, on this device, for the
  // concierge's last-Live card (utils/lastLive.js).
  const screenMs = useRef(new Map());
  const chipPicks = useRef(new Map());
  const onScreen = useRef({ id: null, since: 0 });
  const flushScreen = useCallback(() => {
    const cur = onScreen.current;
    if (cur.id) screenMs.current.set(cur.id, (screenMs.current.get(cur.id) || 0) + (Date.now() - cur.since));
    onScreen.current = { id: cur.id, since: Date.now() };
  }, []);
  const screenCarId = !embedded && !report && mode === 'cars' && !document.hidden ? (car?.id || null) : null;
  // Kept as the live goes, not only at the end: a closed tab never shows a report.
  const listingsRef = useRef(listings);
  listingsRef.current = listings;
  const keepLastLive = useCallback(() => {
    if (embedded || basic) return;
    saveLastLive(sellerId, liveFocus({ screenMs: screenMs.current, picks: chipPicks.current, events: [], listings: listingsRef.current }), startedAt.current);
  }, [embedded, basic, sellerId]);
  useEffect(() => {
    flushScreen();
    keepLastLive();
    onScreen.current = { id: screenCarId, since: Date.now() };
  }, [screenCarId, flushScreen, keepLastLive]);
  useEffect(() => {
    if (embedded) return undefined;
    // A hidden tab is not on stream: stop the clock while it is away.
    const onVis = () => { flushScreen(); keepLastLive(); if (document.hidden) onScreen.current = { id: null, since: Date.now() }; else if (screenCarId) onScreen.current = { id: screenCarId, since: Date.now() }; };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [embedded, screenCarId, flushScreen, keepLastLive]);
  const countPick = (id, key) => {
    const row = chipPicks.current.get(id) || { variants: 0, colours: 0 };
    chipPicks.current.set(id, { ...row, [key]: row[key] + 1 });
  };
  const lastVariant = useRef({ car: null, v: null });
  useEffect(() => {
    const prev = lastVariant.current;
    const v = variant?.model_id || null;
    if (car?.id && prev.car === car.id && prev.v && v && prev.v !== v) countPick(car.id, 'variants');
    lastVariant.current = { car: car?.id || null, v };
  }, [car?.id, variant?.model_id]);
  const pickedColourName = colourPick[car?.id] || null;
  const lastColour = useRef({ car: null, c: null });
  useEffect(() => {
    const prev = lastColour.current;
    if (car?.id && prev.car === car.id && pickedColourName && prev.c !== pickedColourName) countPick(car.id, 'colours');
    lastColour.current = { car: car?.id || null, c: pickedColourName };
  }, [car?.id, pickedColourName]);
  const phoneText = fmtPhone(sellerPhone);
  const contact = !embedded && (sellerName || phoneText)
    ? { name: (sellerName || '').trim(), phone: phoneText, photo: sellerPhoto || null } : null;
  // One row of chips on a phone: the words every variant shares are dropped.
  const variantChips = shortVariantNames(variants.map((v) => v.variant));
  // What this variant adds over the next cheaper one, for the seller to read
  // out ("AV dapat 360 camera"). A strip on the photo: no extra height.
  const extras = !basic && variants.length > 1 && variant ? variantExtras(variants, variant) : null;
  const extrasOver = extras?.over ? variantChips[variants.findIndex((v) => v.variant === extras.over)] || extras.over : null;
  // LIVE-CLASSIC-2: the title names the variant by its short chip name on a model card ("Ativa AV").
  const titleVar = variants.length > 1 ? variantChips[variants.findIndex((v) => v.model_id === variant?.model_id)] || null : shown?.variant || null;
  // The (i) beside the spec line shows what this variant adds; the (i) by the salary line shows the small print.
  const [showExtras, setShowExtras] = useState(false);
  const [noteInfo, setNoteInfo] = useState(false);
  // The Classic look's variant comparison, open over the stage for this car (another car closes it).
  const [cmpCar, setCmpCar] = useState(null);
  useEffect(() => { setCmpCar(null); }, [car?.id]);
  // COLOUR-PHOTO (owner, 2026-12-08): a picked colour with its own photo (console > New car prices)
  // goes first, so both stage looks (Classic + Drevo Live) show the car in that colour. No photo for
  // that colour = the model's photos as before. Premium only: the palette is empty on the basic presenter.
  const colourImg = pickedColour?.image_url || null;
  const carImages = Array.isArray(car?.images) ? car.images.filter(Boolean) : [];
  const images = colourImg ? [colourImg, ...carImages.filter((u) => u !== colourImg)] : carImages;
  const nImages = images.length;
  useEffect(() => { if (colourImg) setImgIdx(0); }, [colourImg]);
  // Every colour photo of the car on screen, ahead of the taps.
  const colourPhotos = palette.map((r) => r.image_url).filter(Boolean).join(' ');
  useEffect(() => { if (colourPhotos) colourPhotos.split(' ').forEach(preload); }, [colourPhotos]);
  const stepPhoto = useCallback((d) => {
    if (nImages > 1) setImgIdx((i) => (i + d + nImages) % nImages);
  }, [nImages]);
  // Fetch this car's photos ahead of the taps, plus the first photo of the
  // cars either side, so swiping shows a photo that is already downloaded.
  useEffect(() => {
    if (!listings.length) return;
    const pics = (c) => (Array.isArray(c?.images) ? c.images.filter(Boolean) : []);
    pics(listings[idx]).slice(0, 12).forEach(preload);
    preload(pics(listings[(idx + 1) % listings.length])[0]);
    preload(pics(listings[(idx - 1 + listings.length) % listings.length])[0]);
  }, [idx, listings]);
  // And, once the first car is up, every car's FIRST photo: the car list and
  // the Budget screen jump past the neighbours, and the photo sat blank while
  // it downloaded (seen in the 2026-10-25 recording). Not in the embedded demo.
  useEffect(() => {
    if (embedded || listings.length < 3) return undefined;
    const tm = setTimeout(() => {
      listings.forEach((c) => preload(Array.isArray(c?.images) ? c.images.find(Boolean) : null));
    }, 1500);
    return () => clearTimeout(tm);
  }, [listings, embedded]);
  // price = asking, net = what the loan is worked from (asking - rebate).
  const { price, rebate, net } = netPrice(shown, rebates);
  // This car's rate group, its rate and how it was quoted.
  const rateGroup = isLocalNew(shown) ? 'local' : 'std';
  const { rate, basis, own: ownRate } = rateOf(shown);
  // Typing on the Rate line: digits and one dot, capped like Adjust; empty
  // drops this car back onto its group's rate.
  const typeCarRate = (v) => {
    const clean = clampRateInput(v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 5));
    setCarRates((m) => {
      const next = { ...m };
      if (clean === '') delete next[car.id];
      else next[car.id] = { r: clean, b: m[car.id]?.b || rates[rateGroup].basis };
      return next;
    });
  };
  // Insurance for a car: typed figure first, else the tariff estimate off the
  // price before rebate (the car's value) and its engine cc (a model card's
  // cc is on the picked variant). null = no cc (EV / not filled): tap to type.
  const insFor = (c, value, cc, variantId, listed) => {
    const typed = insTyped[insKey(c, variantId)];
    // A typed figure is the premium BEFORE NCD (owner, 2026-10-31: the NCD row
    // must never disappear). The seller cannot know a viewer's NCD before the
    // live, so the viewer's pick takes it off the typed figure too.
    if (typed !== undefined && typed !== '') return Math.round(Math.max(0, Number(typed) || 0) * (1 - (Number(ncd) || 0) / 100));
    // A premium published on the dealer's price list for this variant (new_car_models.specs.insurance_est,
    // before NCD) beats our tariff estimate; the seller's typed figure still beats both.
    const fixed = Number(listed);
    if (fixed > 0) return Math.round(fixed * (1 - (Number(ncd) || 0) / 100));
    const est = motorPremium({ sumInsured: value, cc, ncd, region: insuranceRegion(c?.state) });
    return est ? est.total : null;
  };
  const insK = insKey(car, variant?.model_id);
  const insIsTyped = (insTyped[insK] ?? '') !== '';
  const ins = insFor(car, price, variant?.specs?.engine_cc ?? car?.engine_cc, variant?.model_id, variant?.specs?.insurance_est);
  const insAmt = ins || 0;

  // Brands present (list order) and the ones shown (never none).
  const brands = orderedBrands(listings, []);
  const shownBrands = brands.filter((b) => !hiddenBrands.includes(b));
  const focusOn = shownBrands.length > 0 && shownBrands.length < brands.length;
  const visBrands = focusOn ? shownBrands : brands;
  const walk = walkOrder(listings, focusOn ? hiddenBrands : []);
  const walkKey = walk.join(',');
  const go = useCallback((d) => {
    setIdx((i) => {
      const order = walkKey ? walkKey.split(',').map(Number) : [];
      const at = order.indexOf(i);
      return at < 0 ? 0 : order[(at + d + order.length) % order.length];
    });
    setDir(d);
    setImgIdx(0);
    setPhotoFull(false);
    setDepEdit(false);
    setRebateEdit(false);
    setInsEdit(false);
    setRateEdit(false);
  }, [walkKey]);

  // Arranging renumbers the cars: keep the same CAR on screen, at its new #N.
  const curIdRef = useRef(null);
  useEffect(() => { curIdRef.current = listings[idx]?.id ?? null; }, [idx]); // eslint-disable-line react-hooks/exhaustive-deps
  const orderKey = listings.map((c) => c.id).join(',');
  useEffect(() => {
    const at = listings.findIndex((c) => c.id === curIdRef.current);
    if (at >= 0) setIdx(at);
  }, [orderKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Hiding the brand on screen moves to the first car still on show.
  useEffect(() => {
    if (!walk.length || walk.includes(idx)) return;
    setIdx(walk[0]);
    setImgIdx(0);
  }, [walkKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Straight to car i, sliding in from the side it sits on.
  const goTo = useCallback((i) => {
    setMode('cars');
    setPickOpen(false);
    setPickQ('');
    if (i === idx || i < 0 || i >= listings.length) return;
    setDir(i > idx ? 1 : -1);
    setIdx(i);
    setImgIdx(0);
    setPhotoFull(false);
    setDepEdit(false);
    setRebateEdit(false);
    setInsEdit(false);
    setRateEdit(false);
  }, [idx, listings.length]);

  // Exit: a live of a minute or more ends on its report; a peek just closes.
  const finish = useCallback(async () => {
    const endedAt = new Date();
    if (endedAt - startedAt.current < REPORT_MIN_MS || !slug) { onClose(); return; }
    flushScreen();
    onScreen.current = { id: null, since: Date.now() };
    setReport({ loading: true });
    const since = startedAt.current.toISOString();
    const [ev, ld, pq] = await Promise.all([
      supabase.from('analytics_events')
        .select('event_type,session_id,car_id,metadata')
        .eq('salesman_slug', slug)
        .gte('created_at', since)
        .in('event_type', ['minipage_view', 'minipage_card_click', 'whatsapp_click'])
        .limit(5000),
      sellerId
        ? supabase.from('leads').select('id', { count: 'exact', head: true })
          .eq('salesman_id', sellerId).gte('created_at', since)
        : Promise.resolve({ error: true }),
      // Loan posters made this month (loan_poster_quota counts every plan).
      supabase.rpc('loan_poster_quota'),
    ]).catch(() => [{ error: true }, { error: true }, { error: true }]);
    const events = ev.error ? [] : ev.data;
    const focus = liveFocus({ screenMs: screenMs.current, picks: chipPicks.current, events, listings });
    keepLastLive();
    setReport({
      ...liveReport({
        events,
        newLeads: ld.error ? undefined : ld.count,
        listings, startedAt: startedAt.current, endedAt,
      }),
      eventsFailed: !!ev.error,
      liveMs: endedAt - startedAt.current, // LITE-TASTE: the Live Quote intro needs LITE_QUOTE_INTRO_MS (5 min)
      focus,
      focusStep: focus ? focusNextStep({ postersThisMonth: pq && !pq.error && pq.data ? Number(pq.data.used) : null, canPoster: !!panelPath }) : null,
    });
  }, [slug, sellerId, listings, onClose, flushScreen, keepLastLive, panelPath]);

  // Overlay rules 1+2: portalled, body scroll locked while open.
  useEffect(() => {
    if (embedded) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [embedded]);

  // Keyboard for a laptop running LIVE Studio: arrows swipe, Esc closes.
  useEffect(() => {
    if (embedded) return undefined;
    const onKey = (e) => {
      if (e.target?.tagName === 'INPUT') return;
      if (report) { if (e.key === 'Escape') onClose(); return; }
      if (cmpCar) { if (e.key === 'Escape') setCmpCar(null); return; }
      if (photoFull) {
        if (e.key === 'Escape') setPhotoFull(false);
        else if (e.key === 'ArrowRight') stepPhoto(1);
        else if (e.key === 'ArrowLeft') stepPhoto(-1);
        return;
      }
      if (flatNotice) { if (e.key === 'Escape') closeFlatNotice(false); return; }
      if (rateAsk) { if (e.key === 'Escape') setRateAsk(null); return; }
      if (rebateAsk) { if (e.key === 'Escape') undoRebate(); return; }
      if (confirmEnd) { if (e.key === 'Escape') setConfirmEnd(false); return; }
      // Type a number, then Enter: the car viewers asked for by its #N.
      if (!basic && !adjustOpen && !budgetSetOpen && /^[0-9]$/.test(e.key)) { setTypedNo((v) => (v + e.key).replace(/^0+/, '').slice(-3)); return; }
      if (typedNo && e.key === 'Enter') { e.preventDefault(); goTo(Number(typedNo) - 1); setTypedNo(''); return; }
      if (typedNo && (e.key === 'Escape' || e.key === 'Backspace')) { setTypedNo(e.key === 'Escape' ? '' : typedNo.slice(0, -1)); return; }
      if (e.key === 'Escape' && pickOpen) { setPickOpen(false); return; }
      if (e.key === 'Escape') { if (adjustOpen) setAdjustOpen(false); else if (budgetSetOpen) setBudgetSetOpen(false); else setConfirmEnd(true); }
      else if (mode !== 'cars') return;
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, goTo, typedNo, pickOpen, onClose, report, mode, embedded, photoFull, stepPhoto, confirmEnd, rebateAsk, rateAsk, flatNotice, adjustOpen, budgetSetOpen, basic, cmpCar]);
  // A typed number nobody confirmed clears itself.
  useEffect(() => {
    if (!typedNo) return undefined;
    const tm = setTimeout(() => setTypedNo(''), 3000);
    return () => clearTimeout(tm);
  }, [typedNo]);
  // Keep the car on screen in view in the list.
  useEffect(() => {
    pickListRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [idx, pickOpen]);

  // A live runs 30-60 minutes; a phone that dims and locks mid-pitch kills it.
  useEffect(() => {
    if (embedded) return undefined;
    let lock = null;
    const acquire = async () => {
      try { lock = await navigator.wakeLock?.request('screen'); } catch { /* unsupported / denied */ }
    };
    acquire();
    const onVis = () => { if (document.visibilityState === 'visible') acquire(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      try { lock?.release(); } catch { /* ignore */ }
    };
  }, [embedded]);

  // Tell the mini page which car is on screen. Debounced so flicking through
  // five cars is one write; heartbeat keeps the 10-minute window open; closing
  // clears it. Errors are ignored on purpose: the presenter must keep working
  // even if the sync is down (or before migration 20261003a is applied).
  // The report screen means the live is over: stop pinning the car right away.
  const carId = report || embedded ? null : (car?.id || null);
  useEffect(() => {
    if (report && !embedded) supabase.rpc('set_live_listing', { p_listing_id: null }).then(() => {}, () => {});
  }, [report, embedded]);
  const liveWarned = useRef(false);
  const liveToken = useRef(null); // for the End sent on pagehide (LIVE-LOG)
  useEffect(() => {
    if (!carId) return undefined;
    // A refused heartbeat used to be swallowed: if the seller's login had
    // expired mid-live, the call ran as a guest, was refused (18 times on
    // 2026-11-01) and the page never showed "Live now", with no sign of it.
    // Refresh the login and retry once; if it still fails, say so ONCE per live
    // (a toast, briefly on camera, worded for the seller only).
    const send = () => supabase.rpc('set_live_listing', { p_listing_id: carId });
    const push = async () => {
      try {
        let { error } = await send();
        if (error) {
          await supabase.auth.refreshSession().catch(() => {});
          ({ error } = await send());
        }
        if (error && !liveWarned.current) {
          liveWarned.current = true;
          toast.error(t.liveSyncFailed, { duration: 6000 });
        }
        if (!error) {
          liveWarned.current = false;
          const { data } = await supabase.auth.getSession();
          liveToken.current = data?.session?.access_token || null;
          // LITE-FULL-LIVE v2: the Live row exists now, so mark it full (the seller said yes before the Live).
          if (fullWanted.current === true) {
            const { data: r, error: e2 } = await supabase.rpc('claim_full_live');
            if (!e2 && r === 'ok') fullOn();
            else if (!e2 && (r === 'used_up' || r === 'not_lite')) fullWanted.current = false;
            // 'no_live' or an error: try again at the next heartbeat
          }
        }
      } catch { /* network blip: the next heartbeat retries */ }
    };
    const first = setTimeout(push, 600);
    const hb = setInterval(push, HEARTBEAT_MS);
    // Back from the browser's page cache (the End on pagehide below went out):
    // beat now, so the live reopens instead of waiting up to 4 minutes.
    const onShow = (e) => { if (e.persisted) push(); };
    window.addEventListener('pageshow', onShow);
    return () => { clearTimeout(first); clearInterval(hb); window.removeEventListener('pageshow', onShow); };
  }, [carId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => {
    if (!embedded) supabase.rpc('set_live_listing', { p_listing_id: null }).then(() => {}, () => {});
  }, [embedded]);
  // LIVE-LOG: closing the tab or the browser never runs the cleanup above (a
  // normal request dies with the page), so the live stayed open in the history
  // until it timed out. On pagehide send End as a keepalive request, which the
  // browser finishes after the page is gone. Needs the token synchronously, so
  // the heartbeat keeps a copy. Not on visibilitychange: a seller switching to
  // the TikTok app on the same phone is still live.
  useEffect(() => {
    if (embedded) return undefined;
    const onHide = () => {
      const token = liveToken.current;
      if (!token) return;
      try {
        fetch(`${SUPABASE_URL}/rest/v1/rpc/set_live_listing`, {
          method: 'POST',
          keepalive: true,
          headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_listing_id: null }),
        }).catch(() => {});
      } catch { /* unsupported: the 10-minute timeout closes it */ }
    };
    window.addEventListener('pagehide', onHide);
    return () => window.removeEventListener('pagehide', onHide);
  }, [embedded]);

  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  };

  if (!car) return null;

  // Typed deposit, 0 included: "no deposit" is the most-asked question on a live.
  // A deposit at or above the price stays on screen as typed and the loan
  // reads zero; it used to drop the row and quietly fall back to 10%, so the
  // box and the working showed two different deposits.
  // Chips: the typed amount first, then None, then the percentages.
  const custom = customDown === '' ? null : Math.max(0, Number(customDown) || 0);
  const rows = [
    ...(custom !== null ? [{ key: 'c', down: custom, custom: true }] : []),
    { key: 0, down: 0 },
    ...DOWN_ROWS.map((pct) => ({ key: pct, down: net * pct / 100 })),
  ];
  const financeable = net > 0;
  const highValue = price > HIGH_VALUE_THRESHOLD;
  const rateFor = (y) => eirForTenure(rate, basis, y);
  const monthlyFor = (down, y) => monthlyPayment(net + insAmt - down, rateFor(y), y * 12);
  const picked = rows.find((r) => r.key === pick.row) || rows.find((r) => r.key === DEFAULT_DOWN);
  // Typing in the first chip picks it as soon as there is a number. Leaving it
  // empty, or typing 0, means no deposit: that is the None chip.
  const typeDeposit = (v) => {
    const d = String(v).replace(/\D/g, '').slice(0, 7);
    setCustomDown(d);
    if (d !== '') setPick((p) => ({ ...p, row: 'c' }));
  };
  const closeDeposit = () => {
    setDepEdit(false);
    if (!(Number(customDown) > 0)) {
      setCustomDown('');
      setPick((p) => (p.row === 'c' ? { ...p, row: 0 } : p));
    }
  };
  const loanAmt = Math.max(0, net + insAmt - picked.down);
  const noLoan = financeable && loanAmt <= 0;
  // Only the tenures a bank gives on a car this age (liveMaths.tenuresFor);
  // [] = too old for a car loan. Longest first, like the poster.
  const tenures = tenuresFor(TENURES, shown);
  const tenuresDesc = [...tenures].reverse();
  const tenureCapped = tenures.length > 0 && maxTenureYears(shown) < MAX_TENURE_YEARS;
  const pickYears = tenures.includes(pick.years) ? pick.years
    : tenures.includes(DEFAULT_TENURE) ? DEFAULT_TENURE : tenures[tenures.length - 1];
  const canLoan = financeable && !noLoan && tenures.length > 0;
  const answer = canLoan ? monthlyFor(picked.down, pickYears) : 0;
  // LIVE-DEPOSIT-FOR, Premium only: the Budget tab's third calculation ("Find deposit"), for the car on
  // screen. The button on the car opens it; tapping a line comes back to the car with that loan on it.
  const depKind = !basic && budgetKind === 'dep';
  const depLoan = financeable && tenures.length > 0;
  const openDepFor = !basic && !report && mode === 'cars' && depLoan ? () => { setBudgetKind('dep'); setMode('budget'); } : null;
  const applyDepFor = (years, deposit) => {
    const d = Math.round(deposit);
    setDepEdit(false);
    setCustomDown(d > 0 ? String(d) : '');
    setPick({ row: d > 0 ? 'c' : 0, years });
    setMode('cars');
  };
  // Variant comparison (LiveCompare): every variant of the model on screen side by side, each priced
  // exactly as this screen prices the picked one (rebate, colour extra, insurance, deposit, years).
  // Only models with a brochure equipment list have one (utils/variantCompare.js).
  const sheet = !basic && car?.is_model_card ? buildSheet(car, variants) : null;
  const canCompare = !!sheet;
  const quoteVariant = (v) => {
    const col = pickedColour ? withPhotoOnly(coloursFor(colourRows, v.variant)).find((r) => r.colour === pickedColour.colour) : null;
    const asked = (Number(v.price) || 0) + (col ? colourExtra(col, colourExtras) : 0);
    const one = netPrice({ ...car, _variantId: v.id, selling_price: asked }, rebates);
    const prem = insFor(car, one.price, v.specs?.engine_cc ?? car?.engine_cc, v.id, v.specs?.insurance_est) || 0;
    const down = picked.custom ? picked.down : one.net * picked.key / 100;
    const loan = one.net + prem - down;
    const monthly = one.net > 0 && loan > 0 && tenures.length ? monthlyPayment(loan, rateFor(pickYears), pickYears * 12) : null;
    return { price: one.price, rebate: one.rebate, net: one.net, monthly };
  };
  const cmpText = COMPARE_COPY[lang] || COMPARE_COPY.en;
  const compareProps = canCompare ? {
    lang, light: classicTheme === 'light', title: [car.brand, car.model].filter(Boolean).join(' '), sheet, quoteFor: quoteVariant,
    onTheme: () => changeClassicTheme(classicTheme === 'light' ? 'dark' : 'light'),
    years: pickYears, depositText: picked.down > 0 ? cmpText.deposit(picked.custom ? `RM ${fmt(picked.down)}` : `${picked.key}%`) : cmpText.noDeposit,
  } : null;
  const salary = salaryGuide(answer);
  const totals = canLoan ? loanTotals(loanAmt, rateFor(pickYears), pickYears * 12) : null;
  const rateWarn = canLoan ? rateWarning(rate, basis, pickYears) : null;

  // Budget mode. "pay" runs the 35% rule backwards; the line under the input
  // always prints that rule, the same way the tenure pick does.
  const amount = Math.max(0, Number(budgetAmount) || 0);
  const budgetOn = amount > 0;
  const payMode = budgetKind === 'pay' && budgetOn;
  const commit = payMode ? Math.max(0, Number(budgetCommit) || 0) : 0;
  // Pay mode: 35% of pay minus commitments, which can be 0 (no comfortable room
  // left; the cars still get a tight / heavy verdict).
  const maxMonthly = budgetKind === 'pay' ? maxMonthlyFromPay(amount, commit) : (amount || null);
  const digits = (v, n) => String(v).replace(/\D/g, '').slice(0, n);
  const bDown = budgetDep === 'c' ? Math.max(0, Number(budgetCustom) || 0) : budgetDep;
  const typeBudgetDeposit = (v) => {
    const d = String(v).replace(/\D/g, '').slice(0, 7);
    setBudgetCustom(d);
    if (d !== '') setBudgetDep('c');
  };
  const closeBudgetDeposit = () => {
    setBudgetDepEdit(false);
    if (!(Number(budgetCustom) > 0)) {
      setBudgetCustom('');
      setBudgetDep((k) => (k === 'c' ? 0 : k));
    }
  };
  // A model card is priced once per variant, each named, so "fits" says WHICH
  // X50 the budget buys, not the cheapest one under the model's name. Its cc
  // rides along from the variant's specs so insurance is added here too.
  const saveHidden = (next) => {
    setHiddenBrands(next);
    try { localStorage.setItem(HIDE_BRANDS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };
  // Hide or show one brand; the last brand showing cannot be hidden.
  const toggleBrandShown = (b) => {
    const hide = !hiddenBrands.includes(b);
    if (hide && visBrands.filter((x) => x !== b).length === 0) return;
    saveHidden(hide ? [...hiddenBrands.filter((x) => brands.includes(x)), b] : hiddenBrands.filter((x) => x !== b));
  };
  const showAllBrands = () => saveHidden([]);
  const focusLabel = shownBrands.length === 1 ? t.brandOnly(shownBrands[0]) : t.brandsOf(shownBrands.length, brands.length);
  // From "All brands", a tap isolates that brand (one tap to "Proton only");
  // after that, each tap hides or shows one brand.
  const pickBudgetBrand = (b) => (focusOn ? toggleBrandShown(b) : saveHidden(brands.filter((x) => x !== b)));
  const budgetCars = listings.flatMap((c, i) => {
    if (focusOn && !shownBrands.includes(brandName(c))) return [];
    const vs = c.is_model_card ? (cardInfos[c.id]?.variants || []).filter((v) => v.price != null) : [];
    if (!vs.length) return [{ ...c, _n: i + 1 }];
    return vs.map((v) => ({
      ...c, _n: i + 1, _variantId: v.model_id, selling_price: v.price, variant: v.variant,
      engine_cc: v.specs?.engine_cc ?? c.engine_cc, _insEst: v.specs?.insurance_est,
    }));
  });
  const budgetOpts = {
    maxMonthly, deposit: bDown, years: budgetYears, rate, basis, rebates, rateOf,
    extraFor: (c) => insFor(c, Number(c.selling_price) || 0, c.engine_cc, c._variantId, c._insEst) || 0,
    // The same tenure rows the Cars screen offers this car, so the row and the
    // car it opens show the same monthly.
    yearsFor: (c) => { const ok = tenuresFor(TENURES, c); return ok.filter((y) => y <= budgetYears).pop() ?? ok[0] ?? 0; },
    // "Fits at 9 years": the longer tenures this car can still take.
    tenureOptions: TENURES,
    maxYearsFor: (c) => Math.max(0, ...tenuresFor(TENURES, c)),
    // Pay mode: "just above" / tight ends at a 60% DSR, not 25% over budget.
    nearCap: payMode ? tightCapFromPay(amount, commit) : undefined,
  };
  // Every car once with a verdict (liveMaths budgetAll), split into the three
  // groups the screen shows side by side: fits (dearest first), tight / just
  // above, and over (a short list). budgetMatches only lends a model card's
  // variants (`options`), so its row can still switch variant.
  const matches = budgetMatches(budgetCars, budgetOpts);
  const optionsByN = new Map([...matches.fits, ...matches.above].filter((m) => m.options).map((m) => [m.n, m.options]));
  const allRows = budgetOn ? budgetAll(budgetCars, budgetOpts) : [];
  const groups = { fit: [], near: [], over: [] };
  allRows.forEach((m) => { groups[m.status].push(optionsByN.has(m.n) ? { ...m, options: optionsByN.get(m.n) } : m); });
  // The right column pages tight and over-budget rows as one list.
  groups.side = [...groups.near, ...groups.over];
  // Rows per page: what fits the stage with no scroll (desktop stage vs phone).
  const pageSize = deskZoom ? { fit: 4, side: 3 } : { fit: 3, side: 2 };
  const pageKey = [budgetAmount, budgetCommit, budgetKind, bDown, budgetYears, visBrands.join(',')].join('|');
  const curPage = (st) => (budgetPage.key === pageKey ? budgetPage[st] : 0);
  const pageOf = (st) => {
    const pages = Math.max(1, Math.ceil(groups[st].length / pageSize[st]));
    const p = Math.min(curPage(st), pages - 1);
    return { p, pages, rows: groups[st].slice(p * pageSize[st], (p + 1) * pageSize[st]) };
  };
  const nextPage = (st, pages) => setBudgetPage({
    key: pageKey, fit: curPage('fit'), side: curPage('side'), [st]: (Math.min(curPage(st), pages - 1) + 1) % pages,
  });
  // Take-home pay mode: each row's commitments as a share of pay, coloured by
  // its own band (it follows the variant a model card row is switched to).
  const dsrFor = (monthly) => (payMode ? dsrOf(monthly, commit, amount) : null);
  // Viewer view: the same rows, told as one answer (liveMaths revealPick).
  const revealOn = budgetKind === 'pay' && budgetView === 'reveal';
  // A phone stage holds one row of the ladder, the desktop stage two.
  const reveal = revealOn && payMode ? revealPick(allRows, deskZoom ? 10 : 5) : null;
  const addToQueue = () => {
    const h = viewerHandle(viewerDraft);
    if (h) setViewerQueue((q) => [...q, h].slice(-20));
    setViewerDraft('');
  };
  // Next viewer: their name from the queue, and a clean slate for their numbers.
  const nextViewer = () => {
    setViewer(viewerQueue[0] || '');
    setViewerQueue((q) => q.slice(1));
    setBudgetAmount('');
    setBudgetCommit('');
  };
  // LIVE-LEADS: what a save keeps. On the Cars screen: the car on screen with the
  // viewer's picks (deposit chip, tenure, NCD in the insurance). In Budget > Viewer:
  // the car the answer named (or the one just above), with the Budget settings and
  // the viewer's take-home pay + commitments. The same figures the stage shows.
  const leadFromCar = () => ({
    handle: viewer, n: idx + 1, car: shown, variantId: variant?.model_id || null,
    monthly: canLoan ? answer : 0, deposit: picked.down, years: pickYears, rate, basis,
    rebate, insurance: insAmt, pay: payMode ? amount : 0, commit, at: new Date().toISOString(),
  });
  const closeLiteHint = () => { markLiteQuoteHintSeen(); setLiteHint(false); };
  const openLiteQuote = () => { closeLiteHint(); setLiteQuote(leadFromCar()); };
  const leadFromReveal = () => {
    const m = reveal?.best || reveal?.next;
    if (!m) return null;
    const r = rateOf(m.car);
    return {
      handle: viewer, n: m.n, car: m.car, variantId: m.car._variantId || null,
      monthly: m.monthly, deposit: bDown, years: m.years, rate: r.rate, basis: r.basis,
      rebate: netPrice(m.car, rebates).rebate, insurance: budgetOpts.extraFor(m.car), pay: amount, commit,
      at: new Date().toISOString(),
    };
  };
  const openLeadSave = (entry) => {
    if (!canSaveLead || !entry?.car) return;
    setLeadAsk({ handle: entry.handle || '', entry });
  };
  // LIVE-LEADS: ONE way a viewer becomes a lead on Live, used by Premium's Save lead (submitLead) and by
  // Lite's Live quote (LiteQuoteSheet `onSaveLead`, LITE-QUOTE-LEAD, owner 2026-12-22: "it should save to leads
  // once it's made"). Ordinary hand-added lead (liveLeadRow, src/utils/liveLeads.js), no database change; RLS lets a
  // solo salesman add their own leads on Lite and Premium alike. The same viewer again in this Live = ONE lead,
  // updated with the newer car and figures. `extra` rides along on the saved list (Lite: the quote message, so
  // the report copies that link instead of making a second quote). Throws on failure; returns the lead id.
  const saveViewerLead = async (e, extra = {}) => {
    const row = liveLeadRow(e, { sellerId, dealerId: getDealerIdFromProfile(me), lang });
    const existing = savedLeads.find((x) => sameViewer(x.handle, e.handle));
    let id = existing?.id || null;
    if (id) {
      const { error } = await supabase.from('leads').update({
        car_listing_id: row.car_listing_id, new_car_model_id: row.new_car_model_id ?? null,
        car_rebate: row.car_rebate, notes: row.notes,
      }).eq('id', id);
      if (error) throw error;
    } else {
      const { data, error } = await supabase.from('leads').insert(row).select('id').single();
      if (error || !data?.id) throw error || new Error('no_id');
      id = data.id;
    }
    setSavedLeads((l) => upsertSaved(l, { ...e, ...extra, id }));
    return id;
  };
  const submitLead = async () => {
    if (!leadAsk || leadSaving) return;
    const handle = viewerHandle(leadAsk.handle);
    if (!handle) return;
    const e = { ...leadAsk.entry, handle };
    setLeadSaving(true);
    try {
      await saveViewerLead(e);
      setLeadAsk(null);
      toast.success(t.savedToast(handle));
    } catch (err) {
      console.error('saveLiveLead:', err);
      toast.error(t.saveFailed);
    } finally {
      setLeadSaving(false);
    }
  };
  const budgetViewSwitch = budgetKind === 'pay' && (
    <div className="lp-chips lp-chips2 lp-ink lp-bview" role="group" aria-label={t.budgetViewAria}>
      <button type="button" className="lp-chip" aria-pressed={budgetView === 'list'} onClick={() => setBudgetView('list')}>{t.viewList}</button>
      <button type="button" className="lp-chip" aria-pressed={budgetView === 'reveal'} onClick={() => setBudgetView('reveal')}>{t.viewReveal}</button>
    </div>
  );
  const budgetKindSwitch = (
    <div className={`lp-chips ${basic ? 'lp-chips2' : 'lp-chips3'} lp-ink lp-bkind`} role="group" aria-label={t.budgetIs}>
      <button type="button" className="lp-chip" aria-pressed={budgetKind === 'monthly'} onClick={() => setBudgetKind('monthly')}>{t.monthlyBudget}</button>
      <button type="button" className="lp-chip" aria-pressed={budgetKind === 'pay'} onClick={() => setBudgetKind('pay')}>{t.takeHome}</button>
      {!basic && <button type="button" className="lp-chip" aria-pressed={depKind} onClick={() => setBudgetKind('dep')}>{t.depForBtn}</button>}
    </div>
  );
  // The rate settings, one row per rate group on this live. ONE store (rates,
  // saved per device) shown in two places: Adjust > Financing and the Budget
  // tab's Change panel (owner, 2026-10-24), so the two can never disagree.
  const rateRow = (g, idPrefix) => {
    const r = rates[g];
    return (
      <div className="lp-wide lp-rate" key={g}>
        <label htmlFor={`${idPrefix}-${g}`}>{rateGroups.length > 1 ? (g === 'local' ? t.rateLocal : t.rateOther) : t.rateLabel}</label>
        <div className="lp-rate-row">
          <span className="lp-rate-in">
            <input id={`${idPrefix}-${g}`} type="number" inputMode="decimal" step="0.01" min="0" max={RATE_MAX}
              value={r.eir} onChange={(e) => setRate(g, { eir: clampRateInput(e.target.value) })}
              onBlur={() => askIfFlat({ group: g }, r.eir, r.basis)}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
            <span>%</span>
          </span>
          <div className="lp-seg" role="group" aria-label={t.rateQuoted}>
            <button type="button" aria-pressed={r.basis === 'eir'} onClick={() => setRate(g, { basis: 'eir' })}>EIR</button>
            <button type="button" aria-pressed={r.basis === 'flat'} onClick={() => setRate(g, { basis: 'flat' })}>{t.flat}</button>
          </div>
        </div>
        {r.basis === 'flat' && (
          <small className="lp-hint">
            {t.flatHint(TENURES.map((y) => `${t.yrsShort(y)} ${fmtRate(eirForTenure(Math.max(0, Number(r.eir) || 0), 'flat', y))}%`).join(', '))}
          </small>
        )}
      </div>
    );
  };
  // Budget prices each car on its own group's rate, so its summary line names
  // every rate in play ("4.8% / 6.5% EIR"), not just the car on the Cars screen.
  const budgetRateText = rateGroups.map((g) => {
    const r = rates[g];
    return `${fmtRate(Math.max(0, Number(r.eir) || 0))}% ${r.basis === 'flat' ? t.flat : 'EIR'}`;
  }).join(' / ');
  // The viewer's number and commitments, shared by the phone and desktop layouts.
  // A 5-digit take-home pay ("15000") did not fit the desktop sum line beside
  // the commitments box; it steps down a size instead of being cut off.
  const moneyIn = (
    <label className={budgetAmount.length >= 5 ? 'lp-money lp-long' : 'lp-money'}>
      <span>RM</span>
      <input type="text" inputMode="numeric" value={budgetAmount} placeholder="0"
        aria-label={budgetKind === 'pay' ? t.takeHomeAria : t.monthlyBudget}
        onChange={(e) => setBudgetAmount(digits(e.target.value, 6))} />
    </label>
  );
  const depForIn = (
    <label className="lp-money">
      <span>RM</span>
      <input type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off" value={depForAmt} placeholder="500" aria-label={t.depForAsk}
        onChange={(e) => setDepForAmt(digits(e.target.value, 5))} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
    </label>
  );
  const commitIn = (
    <label className="lp-money lp-money-sm">
      <small>{t.commitShort}</small>
      <span className="lp-money-in"><span>RM</span>
        <input type="text" inputMode="numeric" value={budgetCommit} placeholder="0" aria-label={t.commitments}
          onChange={(e) => setBudgetCommit(digits(e.target.value, 6))} />
      </span>
    </label>
  );
  // The seller's settings are one line; Change opens them in a pop-up.
  const budgetSetLine = (
    <div className="lp-bsetline">
      <span>{bDown > 0 ? t.depositAmt(`RM ${fmt(bDown)}`) : t.noDeposit} · {t.yearsAt(budgetYears, budgetRateText)}
        {focusOn && <> · <b>{focusLabel}</b></>}</span>
      <button type="button" className="lp-bchange" onClick={() => setBudgetSetOpen(true)}>{t.changeSet}</button>
    </div>
  );
  const stLabel = (st) => (payMode ? t.dsrSt[st] : { fit: t.stFit, near: t.stNear, over: t.stOver }[st]);
  const openFromBudget = (m) => {
    if (m.car._variantId) pickNewCarVariant(m.car.id, m.car._variantId);
    setIdx(m.n - 1);
    setDir(0);
    setImgIdx(0);
    // A "just above" car opens with the extra deposit that makes it fit.
    const dep = bDown + (m.topUp || 0);
    setCustomDown(dep > 0 ? String(dep) : '');
    setPick({ row: dep > 0 ? 'c' : 0, years: m.years });
    setDepEdit(false);
    setMode('cars');
  };
  const anyHighValue = allRows.some((m) => m.status !== 'over' && m.price > HIGH_VALUE_THRESHOLD);
  // Adjust > Rebates: how many cars have one, and the day the saved list clears.
  const rebateCount = Object.entries(rebates)
    .filter(([k, v]) => Number(v) > 0 && listings.some((c) => c.id === k.split(':')[0])).length;

  // Jump to a car. Only with 3+ cars (with 2, Next already is the list).
  // Phone: a list button in the bottom nav. Computer: the car's name in the controller.
  const canPick = !basic && !embedded && !report && listings.length >= 3;
  // Computer + Classic look + Live still running: the CLASSIC-DESK layout.
  const classicDesk = !!deskZoom && !dark && !report;
  const pickQn = pickQ.trim().replace(/^#\s*/, '').toLowerCase();
  // Search looks only at brands on show (a hidden brand stays hidden).
  const pickRows = listings.map((c, i) => ({ c, i }))
    .filter(({ c }) => arrange || visBrands.includes(brandName(c)))
    .filter(({ c, i }) => !pickQn
      || (/^[0-9]+$/.test(pickQn) ? String(i + 1) === pickQn : carLabel(c).toLowerCase().includes(pickQn)));
  // Arrange shows every brand (with its eye); normal mode only the ones on show.
  const brandRows = brandGroups(listings, []).filter((g) => arrange || visBrands.includes(g.brand));
  const canArrange = !!onReorder;
  // The page reorders at once and saves; a failed save puts the old order back.
  const reorderTo = async (ids) => {
    if (!ids) return;
    const ok = await onReorder(ids);
    if (ok === false) toast.error(t.orderFailed);
  };
  // The car on screen keeps its brand open, so the list always shows where you are.
  const curBrand = car ? brandName(car) : null;
  const isOpen = (b) => openBrands.has(b) !== (b === curBrand);
  const toggleBrand = (b) => setOpenBrands((s) => { const n = new Set(s); if (n.has(b)) n.delete(b); else n.add(b); return n; });
  const carText = (c, grouped) => (
    <span className="lp-pick-name">
      <b>{[c.model, c.variant].filter(Boolean).join(' ')}</b>
      <small>{(grouped ? [c.year] : [c.year, c.brand]).filter(Boolean).join(' ')}</small>
    </span>
  );
  const pickRow = (c, i, grouped = false, gRows = null) => {
    const img = Array.isArray(c.images) ? c.images.find(Boolean) : null;
    const thumb = <span className="lp-pick-img">{img && <img src={cdnImg(img, 120, 60)} alt="" loading="lazy" decoding="async" onError={imgFallback(img)} />}</span>;
    if (arrange) {
      const k = gRows ? gRows.indexOf(i) : -1;
      return (
        <div key={c.id || i} className="lp-pick-row lp-pick-arr">
          <span className="lp-badge">#{i + 1}</span>
          {carText(c, grouped)}
          <button type="button" className="lp-brand-mv" aria-label={t.carUp} disabled={k <= 0} onClick={() => reorderTo(moveCarIds(listings, i, -1))}><ChevronUp size={16} /></button>
          <button type="button" className="lp-brand-mv" aria-label={t.carDown} disabled={k < 0 || k >= gRows.length - 1} onClick={() => reorderTo(moveCarIds(listings, i, 1))}><ChevronDown size={16} /></button>
        </div>
      );
    }
    return (
      <button key={c.id || i} type="button" className="lp-pick-row" aria-current={i === idx && mode === 'cars'} onClick={() => goTo(i)}>
        <span className="lp-badge">#{i + 1}</span>
        {thumb}
        {/* Model + variant first: that is what the seller is looking for. */}
        {carText(c, grouped)}
      </button>
    );
  };
  const stepNo = (d) => {
    const at = walk.indexOf(idx);
    return (at < 0 ? 0 : walk[(at + d + walk.length) % walk.length]) + 1;
  };
  const typedOk = typedNo && Number(typedNo) >= 1 && Number(typedNo) <= listings.length;
  const pickBody = (
    <>
      <div className="lp-pick-h">
        <b>{arrange ? t.arrangeTitle : t.jumpTitle}</b>
        <span className="lp-pick-acts">
          {canArrange && (
            <button type="button" className="lp-pick-btn" aria-pressed={arrange} onClick={() => { setArrange((v) => !v); setPickQ(''); }}>
              {arrange ? t.done : <><ArrowUpDown size={13} /> {t.arrange}</>}
            </button>
          )}
        </span>
      </div>
      {arrange ? <p className="lp-pick-hint">{t.arrangeHint}</p> : (
        <>
          {focusOn && (
            <button type="button" className="lp-pick-focus" onClick={showAllBrands}>
              <EyeOff size={13} /> <span>{t.focusShowing(focusLabel)}</span> <b>{t.showAll}</b>
            </button>
          )}
          <label className="lp-pick-q">
            <Search size={15} />
            <input type="text" value={pickQ} placeholder={t.jumpSearch} aria-label={t.jumpSearch}
              onChange={(e) => setPickQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && pickRows[0]) { goTo(pickRows[0].i); e.currentTarget.blur(); }
                if (e.key === 'Escape') { e.stopPropagation(); setPickQ(''); e.currentTarget.blur(); }
              }} />
          </label>
        </>
      )}
      <div className="lp-pick-list" ref={pickListRef}>
        {(pickQn || (!arrange && brandRows.length < 2)) ? pickRows.map(({ c, i }) => pickRow(c, i)) : brandRows.map((g, gi) => {
          const open = arrange ? openBrands.has(g.brand) : isOpen(g.brand);
          const hidden = focusOn && !shownBrands.includes(g.brand);
          return (
            <div key={g.brand} className={`lp-bgrp${hidden ? ' lp-bgrp-off' : ''}`}>
              <div className="lp-brand-h">
                <button type="button" className="lp-brand-t" aria-expanded={open} onClick={() => toggleBrand(g.brand)}>
                  <ChevronRight size={15} className="lp-brand-cv" />
                  <b>{g.brand}</b>
                  <small>{g.rows.length}</small>
                </button>
                {arrange && (
                  <>
                    <button type="button" className="lp-brand-mv" aria-pressed={!hidden}
                      aria-label={hidden ? t.brandShow(g.brand) : t.brandHide(g.brand)} title={hidden ? t.brandShow(g.brand) : t.brandHide(g.brand)}
                      onClick={() => toggleBrandShown(g.brand)}>
                      {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                    <button type="button" className="lp-brand-mv" aria-label={t.brandUp(g.brand)} disabled={gi === 0} onClick={() => reorderTo(moveBrandIds(listings, g.brand, -1))}><ChevronUp size={16} /></button>
                    <button type="button" className="lp-brand-mv" aria-label={t.brandDown(g.brand)} disabled={gi === brandRows.length - 1} onClick={() => reorderTo(moveBrandIds(listings, g.brand, 1))}><ChevronDown size={16} /></button>
                  </>
                )}
              </div>
              {open && <div className="lp-brand-rows">{g.rows.map((i) => pickRow(listings[i], i, true, g.rows))}</div>}
            </div>
          );
        })}
        {!pickRows.length && <p className="lp-pick-none">{t.jumpNone}</p>}
      </div>
      {deskZoom && !arrange && (
        <p className="lp-pick-f" aria-live="polite">
          {typedNo ? <b>{typedOk ? t.jumpGo(typedNo) : t.jumpNoCar(typedNo)}</b> : t.jumpKeys}
        </p>
      )}
    </>
  );

  // Drevo Live studio (LIVE-STUDIO): the owner's mockup layout, picked in Adjust > Look.
  // Same state, same maths: it is handed the numbers this screen already worked out.
  const studioOn = dark && !report;
  // The figures the seller can type over: handed to Drevo Live and to the Classic computer layout.
  const finProps = {
  rate: { text: carRates[car?.id]?.r ?? '', placeholder: fmtRate(rates[rateGroup].eir), basis, eff: fmtRate(rate), own: ownRate,
    onChange: typeCarRate, onBlur: () => { if (ownRate) askIfFlat({ carId: car.id }, rate, basis); },
    setBasis: (b) => setCarRates((m) => ({ ...m, [car.id]: { r: m[car.id]?.r || String(rate), b } })),
    warn: rateWarn === 'looksFlat' ? t.looksFlat : rateWarn ? t.aboveCap(eirCap(pickYears)) : null, flat: t.flat },
  ins: price > 0 ? { text: insTyped[insK] ?? '', placeholder: ins > 0 ? String(Math.round(ins)) : '0', typed: insIsTyped,
    onChange: (v) => { const d = String(v).replace(/\D/g, '').slice(0, 6); setInsTyped((m) => ({ ...m, [insK]: d })); } } : null,
  ncd: price > 0 ? { value: ncd, set: setNcd, tiers: NCD_TIERS.map((v) => [v, ncdLabel(v)]) } : null,
  };
  const studioEl = studioOn ? (
    <LiveStudio
      lang={lang} t={t} desk={!!deskZoom} mode={mode} setMode={setMode}
      car={shown} carInfo={car?.is_model_card ? carInfo : null} variant={variant} extras={extras}
      n={idx + 1} images={images} imgIdx={imgIdx}
      price={price} rebate={rebate} net={net} financeable={financeable}
      working={canLoan && totals && price > 0 ? {
        cells: [
          ['price', <>RM {fmt(price - colourPlus)}</>],
          [insIsTyped ? 'insTyped' : 'ins', ins > 0 ? <>RM {fmt(ins)}</> : '-'],
          ['interest', <>RM {fmt(totals.totalInterest)}</>],
          ['total', <>RM {fmt(picked.down + totals.totalRepayment)}</>],
        ],
        how: t.totalPayHow(pickYears * 12),
      } : null}
      fin={finProps}
      ansMsg={!financeable ? (price > 0 ? (rebate >= price ? t.rebateCovers : null) : t.onRequest)
        : noLoan ? t.depositCovers : !tenures.length ? t.tooOld(MAX_CAR_AGE_AT_END) : null}
      big={<RollingNumber value={answer} snapKey={car?.id} />} answer={answer}
      tenuresDesc={canLoan ? tenuresDesc : []} pickYears={pickYears} onYears={(y) => setPick((p) => ({ ...p, years: y }))}
      monthlyFor={monthlyFor} picked={picked}
      depRows={rows.filter((r) => !r.custom)} onDeposit={(k) => { setDepEdit(false); setPick((p) => ({ ...p, row: k })); }}
      customDown={customDown} onTypeDeposit={typeDeposit} onCloseDeposit={closeDeposit}
      rebateText={rebates[rk] ?? ''} onRebateFocus={() => rememberRebate(rk)} onRebateBlur={() => checkRebate(rk, price)}
      onRebate={(v) => { const d = String(v).replace(/\D/g, '').slice(0, 6); setRebates((r) => ({ ...r, [rk]: d })); }}
      variants={variants}
      pickVariant={chooseVariant}
      compare={compareProps ? <LiveCompare key={car.id} {...compareProps} /> : null}
      colours={palette.length > 0 ? {
        list: palette.map((r) => ({ colour: r.colour, swatch: swatchFor(r.colour, r.hex), extra: colourExtra(r, colourExtras) })),
        picked: pickedColour?.colour || null, plus: colourPlus,
        pick: (name) => setColourPick((m) => ({ ...m, [car.id]: pickedColour?.colour === name ? undefined : name })),
        plusText: t.carColourPlus(fmt(colourPlus)), stdText: t.carColourStd,
      } : null}
      nextVariant={() => { const i = variants.findIndex((v) => v.model_id === variant?.model_id); const nx = variants[(i + 1) % variants.length]; if (nx) chooseVariant(nx.model_id); }}
      onList={canPick ? () => setPickOpen(true) : null}
      onLead={canSaveLead ? () => openLeadSave(leadFromCar()) : null} leadLabel={t.saveLead} leadCount={savedLeads.length}
      canNext={listings.length > 1} onNext={() => go(1)} onPrev={() => go(-1)}
      nextN={listings.length > 1 ? stepNo(1) : null} prevN={listings.length > 1 ? stepNo(-1) : null}
      gifts={carGifts} onGift={basic ? null : (k) => flipGift(rk, k)} offerText={offer} onOffer={changeOffer}
      onGiftAll={!basic && variants.length > 1 ? () => giftsEveryVariant(car.id, carGifts) : null}
      light={classicTheme === 'light'} onTheme={() => changeClassicTheme(classicTheme === 'light' ? 'dark' : 'light')}
      offer={basic ? '' : offer.trim()} cta={ctaLine(basic ? '' : ctaCustom, idx + 1, t.cta(idx + 1))} bio={basic || bioOn} bioLine={t.bioLine}
      contact={contact} showContact={showContact} toggleContact={() => setShowContact((v) => !v)}
      canFull={canFull} isFull={isFull} toggleFull={toggleFull}
      onLang={toggleLang} onAdjust={() => setAdjustOpen((v) => !v)} onExit={embedded ? null : requestExit}
      onLook={canLook ? () => changeDark(false) : null}
      onDepFor={openDepFor}
      depFor={depKind ? { props: depForProps, amountText: depForAmt, setAmount: (v) => setDepForAmt(digits(v, 5)) } : null}
      docsKind={docsKind} setDocsKind={setDocsKind}
      budget={{
        kind: budgetKind, setKind: setBudgetKind, canDep: !basic,
        amountText: budgetAmount, setAmount: (v) => setBudgetAmount(digits(v, 6)), amount,
        commitText: budgetCommit, setCommit: (v) => setBudgetCommit(digits(v, 6)), commit,
        on: budgetOn, payMode, max: maxMonthly,
        downs: BUDGET_DOWNS, depKey: budgetDep, down: bDown, setDep: (d) => { setBudgetDepEdit(false); setBudgetDep(d); },
        years: budgetYears, setYears: setBudgetYears,
        viewerMode: revealOn, reveal, setView: setBudgetView,
        viewer, setViewer: (v) => setViewer(String(v).slice(0, HANDLE_MAX)), viewerDone: () => setViewer((v) => viewerHandle(v)), nextViewer,
        groups, open: openFromBudget, rateText: budgetRateText, pageKey,
        note: `${t.budgetNote}${anyHighValue ? t.budgetHigh : ''}`,
      }}
    />
  ) : null;

  // The Classic look's blocks. A phone stacks them; a computer arranges them in ClassicDesk.jsx.
  const carHead = (
    <div className="lc-head">
      <span className="lp-num lc-num">#{idx + 1}</span>
      <div className="lc-tt">
        {/* The variant sits in the title (owner, 2026-10-18); on a model card its short chip name. */}
        <h2 className="lc-name">{carName(car)}{titleVar ? <span> {titleVar}</span> : null}</h2>
        <p className="lc-spec">
          {(shown.condition === 'new'
            ? [t.newTag, shown.transmission]
            : [shown.mileage ? `${fmt(shown.mileage)} km` : null, shown.transmission]
          ).filter(Boolean).join(' · ') || ' '}
          {/* What this variant adds (variantExtras), read out by the seller: a strip on the photo. */}
          {(extras?.items.length > 0 || extras?.seats) && (
            <button type="button" className="lc-i" aria-label={extrasOver ? t.extrasOver(extrasOver) : t.extrasTop} aria-pressed={showExtras}
              onClick={() => setShowExtras((v) => !v)}><Info size={12} /></button>
          )}
          {canCompare && !classicDesk && <button type="button" className="lc-cmp" onClick={() => setCmpCar(car.id)}>{cmpText.open}</button>}
        </p>
      </div>
    </div>
  );
  // The comment line sits at the top: the bottom of the stream is under TikTok's comments.
  const carCta = (
    <p className="lc-cta"><b>{ctaLine(basic ? '' : ctaCustom, idx + 1, t.cta(idx + 1))}</b>{(basic || bioOn) && <span>{t.bioShort}</span>}</p>
  );
  const carPhoto = (
    <div className={`lp-photo lc-photo keep-alpha${carGifts.length ? ' lc-photo-g' : ''}`}>
      {images[imgIdx]
        ? <PhotoFit key={images[imgIdx]} src={images[imgIdx]} alt={carLabel(shown)} onError={imgFallback(images[imgIdx])} />
        : <div className="lc-nophoto">{t.noPhoto}</div>}
      {images.length > 1 && (
        <>
          <button aria-label={t.prevPhoto} className="lc-half" onClick={() => setImgIdx((i) => (i - 1 + images.length) % images.length)} style={{ left: 0 }} />
          <button aria-label={t.nextPhoto} className="lc-half" onClick={() => setImgIdx((i) => (i + 1) % images.length)} style={{ right: 0 }} />
          <div className="lp-dots lc-dots">
            {images.slice(0, 12).map((_, i) => <span key={i} data-on={i === imgIdx ? '1' : '0'} />)}
          </div>
        </>
      )}
      {showExtras && (extras?.items.length > 0 || extras?.seats) && (
        <div className="lp-extras lc-extras">
          <b>{extrasOver ? t.extrasOver(extrasOver) : t.extrasTop}</b>
          <span>{[
            ...(extras.seats ? [t.seatsN(extras.seats)] : []),
            ...extras.items.map((x) => (extrasOver ? `+ ${x}` : x)),
          ].join('  ·  ')}</span>
        </div>
      )}
      {images[imgIdx] && (
        <button type="button" className="lp-expand lc-round" aria-label={t.fullPhoto} onClick={() => setPhotoFull(true)}>
          <Maximize2 size={14} />
        </button>
      )}
      {openDepFor && <DepositForButton t={t} className="lc-bud" onClick={openDepFor} />}
    </div>
  );
  const carGiftRow = (
    <GiftRow keys={carGifts} lang={lang} t={t} />
  );
  const carPick = (variants.length > 1 || palette.length > 0) && (
      <div className="lc-pick">
        {variants.length > 1 && (
          <div className="lc-vars" role="group" aria-label={t.variant}>
            {variants.map((v, i) => (
              <button key={v.model_id} type="button" className="lc-chip" aria-pressed={v.model_id === variant?.model_id}
                onClick={() => chooseVariant(v.model_id)}>{variantChips[i]}</button>
            ))}
          </div>
        )}
        {palette.length > 0 && (
          <div className="lc-pal" role="radiogroup" aria-label={t.carColourPick}>
            {!pickedColour && <span className="lc-pal-lbl">{t.carColourPick}</span>}
            {palette.map((r) => {
              const on = pickedColour?.colour === r.colour;
              const x = colourExtra(r, colourExtras);
              return (
                <button key={r.colour} type="button" role="radio" aria-checked={on} className="lc-dot"
                  aria-label={`${r.colour}, ${x > 0 ? t.carColourPlus(fmt(x)) : t.carColourStd}`} title={r.colour}
                  style={{ background: swatchFor(r.colour, r.hex) }}
                  onClick={() => setColourPick((m) => ({ ...m, [car.id]: on ? undefined : r.colour }))} />
              );
            })}
          </div>
        )}
        {/* A picked colour's name gets its own row: a long one (Honda's two-tone names) ran over
            the variant pills (owner, 2026-12-24). */}
        {palette.length > 0 && pickedColour && (
          <p className="lc-pal-name">{pickedColour.colour}{colourPlus > 0 ? <em> {t.carColourPlus(fmt(colourPlus))}</em> : null}</p>
        )}
      </div>
    );
  const carSide = ((showQr && qrOk) || (deskZoom && showContact && contact)) && (
      <div className="lc-side">
        {deskZoom && showContact && contact && (
          <div className="lc-who">
            <span className="ph">{contact.photo ? <img src={cdnImg(contact.photo, 160, 80)} alt="" /> : <i>{(contact.name || 'D').charAt(0).toUpperCase()}</i>}</span>
            <small>{t.contactMe}</small>
            {contact.name && <b>{contact.name}</b>}
            {contact.phone && <span className="no">{contact.phone}</span>}
          </div>
        )}
        {showQr && qrOk && <SectionBoundary name="live-qr" silent><LiveQr slug={slug} card scanLabel={liveQrHasOffer({ pageOffers, rebates, gifts: carGifts, offer: basic ? '' : offer }) ? t.scanOfferShort : t.scanMeShort} alt={t.qrAlt} /></SectionBoundary>}
      </div>
    );
  const carAnswer = (
    <div className="lc-ans-n">
      {!financeable ? (price > 0 && rebate >= price ? <p className="lc-msg">{t.rebateCovers}</p> : <p className="lc-msg">{price > 0 ? null : t.onRequest}</p>)
        : noLoan ? <p className="lc-msg">{t.depositCovers}</p>
        : !tenures.length ? <p className="lc-msg">{t.tooOld(MAX_CAR_AGE_AT_END)}</p> : (<>
          <p className="lc-lbl">{t.monthlyEst}</p>
          <p className="lp-big lc-big" style={{ '--n': fmt(answer).length }}><span className="lp-rm">RM</span><RollingNumber value={answer} snapKey={car?.id} /><small>{t.perMonth}</small></p>
          <p className="lc-for">{tenuresDesc.length === 1 && tenureCapped ? t.yearsMax(pickYears) : t.forYears(pickYears)}</p>
        </>)}
    </div>
  );
  const carTens = financeable && tenures.length > 0 && !noLoan && (
      <div className="lc-tens" role="group" aria-label={t.tenure}
        style={{ gridTemplateColumns: `repeat(${tenuresDesc.length}, minmax(0, 1fr))` }}>
        {tenuresDesc.map((y) => (
          <button key={y} type="button" className="lc-chip lc-ten" aria-pressed={y === pickYears}
            onClick={() => setPick((p) => ({ ...p, years: y }))}>
            <span>{tenuresDesc.length === 1 && tenureCapped ? t.yearsMax(y) : t.years(y)}</span>
            <b>RM {fmt(monthlyFor(picked.down, y))}</b>
          </button>
        ))}
      </div>
    );
  const carDeposit = financeable && (
      <div className="lc-row lc-dep" role="group" aria-label={t.deposit}>
        <span className="lc-tag">{t.deposit}</span>
        <DepositChip editing={depEdit} value={customDown} pressed={picked.custom === true}
          label={custom > 0 ? `RM ${fmt(custom)}` : t.other} aria={t.customDeposit}
          onOpen={() => setDepEdit(true)} onType={typeDeposit} onClose={closeDeposit} />
        {rows.filter((r) => !r.custom).map((r) => (
          <button key={r.key} type="button" className="lp-chip" aria-pressed={r.key === picked.key}
            onClick={() => { setDepEdit(false); setPick((p) => ({ ...p, row: r.key })); }}>
            {r.key === 0 ? t.none : `${r.key}%`}
          </button>
        ))}
      </div>
    );
  // The viewer's NCD: tap, never type. ALWAYS shown on a priced car (owner, 2026-10-31).
  const carNcd = price > 0 && (
      <div className="lc-row lc-ncd" role="group" aria-label={t.ncd}>
        <span className="lc-tag">{t.ncd}</span>
        {NCD_TIERS.map((n) => (
          <button key={n} type="button" className="lp-chip" aria-pressed={n === ncd} onClick={() => setNcd(n)}>{ncdLabel(n)}</button>
        ))}
      </div>
    );
  const carWorking = (
    <div className="lc-brk">
      <table>
        <tbody>
          <tr><td>{t.carPrice}</td>{price > 0 ? <><td className="lc-op">RM</td><td>{fmt(price - colourPlus)}</td></> : <td colSpan={2}>{t.onRequest}</td>}</tr>
          {pickedColour && colourPlus > 0 && (
            <tr><td>{t.carColourRow(pickedColour.colour)}</td><td className="lc-op">+ RM</td><td>{fmt(colourPlus)}</td></tr>
          )}
          {price > 0 && (
            insEdit ? (
              <tr>
                <td>{t.insuranceBeforeNcd}</td>
                <td colSpan={2}>
                  <input className="lp-cellin" autoFocus type="text" inputMode="numeric" placeholder={ins ? String(ins) : '0'}
                    aria-label={t.insuranceEdit} value={insTyped[insK] ?? ''}
                    onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 6); setInsTyped((m) => ({ ...m, [insK]: d })); }}
                    onBlur={() => setInsEdit(false)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
                </td>
              </tr>
            ) : (
              <tr className="lp-tap" role="button" tabIndex={0} aria-label={t.insuranceEdit}
                onClick={() => setInsEdit(true)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setInsEdit(true); } }}>
                <td>{insIsTyped ? t.insurance : t.insuranceEst}</td>
                {ins > 0 ? <><td className="lc-op">+ RM</td><td><u>{fmt(ins)}</u></td></> : <><td className="lc-op" /><td><u>-</u></td></>}
              </tr>
            )
          )}
          {/* New cars always show the Rebate line (brands run promos every month). */}
          {price > 0 && (rebate > 0 || shown.condition === 'new' || rebateEdit) && (
            rebateEdit ? (
              <tr className="lp-r-reb">
                <td>{t.rebate}</td>
                <td colSpan={2}>
                  <input className="lp-cellin" autoFocus type="text" inputMode="numeric" placeholder="0"
                    aria-label={t.rebateEdit} value={rebates[rk] ?? ''}
                    onFocus={() => rememberRebate(rk)}
                    onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 6); setRebates((r) => ({ ...r, [rk]: d })); }}
                    onBlur={() => { setRebateEdit(false); checkRebate(rk, price); }}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
                </td>
              </tr>
            ) : (
              <tr className="lp-r-reb lp-tap" role="button" tabIndex={0} aria-label={t.rebateEdit}
                onClick={() => setRebateEdit(true)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setRebateEdit(true); } }}>
                <td>{t.rebate}</td>
                {rebate > 0 ? <><td className="lc-op">- RM</td><td><u>{fmt(rebate)}</u></td></> : <><td className="lc-op" /><td><u>{t.none}</u></td></>}
              </tr>
            )
          )}
          {financeable && (<>
            <tr><td>{t.deposit}</td>{picked.down > 0 ? <><td className="lc-op">- RM</td><td>{fmt(picked.down)}</td></> : <><td className="lc-op" /><td>{t.none}</td></>}</tr>
            <tr className="lc-loan"><td>{t.loan}</td><td className="lc-op">= RM</td><td>{fmt(loanAmt)}</td></tr>
            <tr className="lc-r-rate">
              <td>
                {totals && !basic ? `${t.interest} ` : `${t.rate} `}
                {/* The rate, typed in place: this car's own rate, kept on the device (owner, 2026-10-24). */}
                {rateEdit ? (
                  <input className="lp-cellin lc-ratein" autoFocus type="text" inputMode="decimal"
                    placeholder={fmtRate(rates[rateGroup].eir)} aria-label={t.rateEdit}
                    value={carRates[car.id]?.r ?? ''}
                    onChange={(e) => typeCarRate(e.target.value)}
                    onBlur={() => { setRateEdit(false); if (ownRate) askIfFlat({ carId: car.id }, rate, basis); }}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
                ) : (
                  <span className="lp-tap lc-rate" role="button" tabIndex={0} aria-label={t.rateEdit}
                    onClick={() => setRateEdit(true)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setRateEdit(true); } }}>
                    <u>{fmtRate(rate)}%</u>
                  </span>
                )}
                {' '}{basis === 'flat' ? t.flat : 'EIR'}{totals && !basic ? `, ${t.years(pickYears)}` : ''}
                {/* What the rate means: hover on a mouse, tap on a phone. */}
                <button type="button" className="lc-i" aria-label={t.rateInfoLabel} aria-expanded={rateInfo}
                  onClick={() => setRateInfo((v) => !v)}
                  onPointerEnter={(e) => { if (e.pointerType === 'mouse') setRateInfo(true); }}
                  onPointerLeave={(e) => { if (e.pointerType === 'mouse') setRateInfo(false); }}>
                  <Info size={12} />
                </button>
              </td>
              {totals && !basic ? <><td className="lc-op">+ RM</td><td>{fmt(totals.totalInterest)}</td></> : <><td className="lc-op" /><td /></>}
            </tr>
            {totals && !basic && (<>
              {picked.down > 0 && <tr><td>{t.depositFirst}</td><td className="lc-op">+ RM</td><td>{fmt(picked.down)}</td></tr>}
              <tr className="lc-total"><td>{t.totalPay}</td><td className="lc-op">= RM</td><td>{fmt(picked.down + totals.totalRepayment)}</td></tr>
            </>)}
          </>)}
        </tbody>
      </table>
      {rateInfo && <p className="lp-tip lc-tip" role="tooltip">{t.rateInfo(fmtRate(rate), basis === 'flat')}</p>}
    </div>
  );
  // A typed rate that is probably a mistake: a flat number on the EIR switch, or above the cap.
  const carWarn = rateWarn && (
      <p className="lp-warn lc-wide">
        {rateWarn === 'looksFlat'
          ? <>{t.looksFlat}<button type="button" onClick={() => (ownRate
              ? setCarRates((m) => ({ ...m, [car.id]: { ...m[car.id], b: 'flat' } }))
              : setRate(rateGroup, { basis: 'flat' }))}>{t.switchFlat}</button></>
          : t.aboveCap(eirCap(pickYears))}
      </p>
    );
  // The salary guide always prints its 35% rule; the bank decides, never us.
  const carSalary = (
    <p className="lc-sal">
      {!basic && salary ? <>{t.salaryShort(`RM ${fmt(salary)}`, Math.round(SALARY_SHARE * 100))}{' '}</> : null}
      <button type="button" className="lc-i" aria-label={t.noteInfo} aria-expanded={noteInfo} onClick={() => setNoteInfo((v) => !v)}><Info size={12} /></button>
    </p>
  );
  const carBank = (
    <p className="lc-bank">{highValue ? t.highValue : <><span className="lc-ph">{t.bankDecides}</span><span className="lc-dk">{t.bankDecidesLong}</span></>}</p>
  );
  // The small print behind the (i) by the salary line; a capped tenure is always said.
  const smallPrint = <>
    {!basic && salary ? `${t.salary(pickYears)}${t.about(`RM ${fmt(salary)}`)}${t.salaryRule(Math.round(SALARY_SHARE * 100))} ` : ''}
    {officialNew && car.condition === 'new' && car.is_model_card !== false ? `${t.newPriceNote} ` : ''}{t.reducing}{basis === 'flat' ? t.flatAsEir(pickYears, fmtRate(rateFor(pickYears))) : ''}. {highValue ? t.highValue : t.subjectBank}
  </>;
  const capText = tenureCapped ? t.tenureCap(Math.max(...tenures), MAX_CAR_AGE_AT_END) : '';
  const carNote = (noteInfo || tenureCapped) && (
    <p className="lp-note lc-note lc-wide">{capText ? `${capText} ` : ''}{noteInfo ? smallPrint : null}</p>
  );
  const carOffer = !basic && offer.trim() ? <p className="lc-offer"><b>{t.offer}</b>{offer.trim()}</p> : null;
  const depForProps = depKind && car ? {
    t, lang, title: `#${idx + 1} ${carName(car)}${titleVar ? ` ${titleVar}` : ''}`, amount: depForAmt, loan: depLoan,
    net, ins: insAmt, tenures: tenuresDesc, rateFor, onPick: applyDepFor,
    ...(listings.length > 1 ? { onPrev: () => go(-1), onNext: () => go(1), prevN: stepNo(-1), nextN: stepNo(1) } : null),
  } : null;
  // The cars that fit the viewer's number: the same block on a phone and a computer.
  const budgetResults = mode === 'budget' && (
    <div className="lp-res">
      {depForProps ? <LiveDepositFor {...depForProps} /> : revealOn ? (
        <BudgetReveal reveal={reveal} on={budgetOn} amount={amount} viewer={viewer} queue={viewerQueue}
          onViewer={(v) => setViewer(String(v).slice(0, HANDLE_MAX))} onViewerDone={() => setViewer((v) => viewerHandle(v))}
          draft={viewerDraft} onDraft={setViewerDraft} onAdd={addToQueue} onNext={nextViewer} onOpen={openFromBudget} t={t}
          onSave={canSaveLead && (reveal?.best || reveal?.next) ? () => openLeadSave(leadFromReveal()) : null}
          note={(
            <p className="lp-note">
              {maxMonthly === 0 ? `${t.noRoom(Math.round(SALARY_SHARE * 100))} ` : ''}
              {t.budgetNote}{anyHighValue ? t.budgetHigh : ''} {t.dsrRule(Math.round(SALARY_SHARE * 100))}
            </p>
          )} />
      ) : !budgetOn ? (
        <p className="lp-empty">{t.budgetEmpty}</p>
      ) : (<>
        {payMode && maxMonthly === 0 && <p className="lp-warn">{t.noRoom(Math.round(SALARY_SHARE * 100))}</p>}
        {/* Every car on one screen: fits on the left, tight / just above
            and over on the right. A long column pages, it never scrolls. */}
        <div className="lp-bcols">
          {['fit', 'side'].map((st) => {
            const { p, pages, rows } = pageOf(st);
            const head = (g) => <h3><i aria-hidden="true" />{stLabel(g)} · {groups[g].length}</h3>;
            const more = pages > 1 && (
              <button type="button" className="lp-bmore" aria-label={t.morePage} onClick={() => nextPage(st, pages)}>
                {p + 1}/{pages}<ChevronRight size={14} aria-hidden="true" />
              </button>
            );
            const rowOf = (m) => (
              <BudgetRow key={`${m.car.id}-${m.car._variantId || ''}`} m={m} over={m.status !== 'fit'} years={budgetYears} dsrFor={dsrFor}
                pay={payMode} pick={budgetPick[m.n]} onPick={pickBudgetVariant} onOpen={openFromBudget} t={t} />
            );
            if (st === 'fit') {
              return (
                <div key={st} className="lp-bcolr lp-s-fit">
                  <div className="lp-bh">{head('fit')}{more}</div>
                  {rows.map(rowOf)}
                </div>
              );
            }
            // Right column: tight rows, then over-budget rows, as full
            // rows (owner, 2026-10-24: the over list was only #N chips).
            const near = rows.filter((m) => m.status === 'near');
            const over = rows.filter((m) => m.status === 'over');
            return (
              <div key={st} className="lp-bcolr">
                <div className="lp-s-near lp-bh">{head('near')}{more}</div>
                {near.map(rowOf)}
                {groups.over.length > 0 && (near.length < rows.length || p === pages - 1) && (
                  <div className="lp-s-over lp-bh">{head('over')}</div>
                )}
                {over.map(rowOf)}
              </div>
            );
          })}
        </div>
        <p className="lp-note">
          {t.budgetNote}
          {anyHighValue ? t.budgetHigh : ''}
          {budgetKind === 'pay' ? ` ${t.dsrRule(Math.round(SALARY_SHARE * 100))}` : ''}
        </p>
      </>)}
    </div>
  );
  const budgetDepGroup = (
    <div className="lp-chips lp-chips4 lp-ink" role="group" aria-label={t.deposit}>
      <DepositChip editing={budgetDepEdit} value={budgetCustom} pressed={budgetDep === 'c'}
        label={Number(budgetCustom) > 0 ? `RM ${fmt(budgetCustom)}` : t.other} aria={t.customDeposit}
        onOpen={() => setBudgetDepEdit(true)} onType={typeBudgetDeposit} onClose={closeBudgetDeposit} />
      {BUDGET_DOWNS.map((d) => (
        <button key={d} type="button" className="lp-chip" aria-pressed={budgetDep === d}
          onClick={() => { setBudgetDepEdit(false); setBudgetDep(d); }}>
          {d === 0 ? t.none : `RM ${d / 1000}k`}
        </button>
      ))}
    </div>
  );
  const budgetYearsGroup = (
    <div className="lp-chips lp-chips3 lp-ink" role="group" aria-label={t.yearsAria}>
      {[...TENURES].reverse().map((y) => (
        <button key={y} type="button" className="lp-chip" aria-pressed={budgetYears === y} onClick={() => setBudgetYears(y)}>{t.years(y)}</button>
      ))}
    </div>
  );
  const docsChips = (
    <div className="lp-chips lp-chips2 lp-ink" role="group" aria-label={t.docsTitle}>
      <button type="button" className="lp-chip" aria-pressed={docsKind === 'employee'} onClick={() => setDocsKind('employee')}>{t.docsEmployee}</button>
      <button type="button" className="lp-chip" aria-pressed={docsKind === 'self'} onClick={() => setDocsKind('self')}>{t.docsSelf}</button>
    </div>
  );
  const docsBody = (
    <>
      <p className="lp-privacy"><Lock size={18} aria-hidden="true" />{t.docsPrivacy}</p>
      <ol>
        {t.docsList[docsKind].map((d, i) => <li key={d}><span>{i + 1}</span>{d}</li>)}
      </ol>
      <p className="lp-note">{t.docsAnyCar} {t.docsNote}</p>
    </>
  );
  // The top bar's parts. A phone lays them in one bar; a computer in the controller.
  const topSeg = report ? <span className="lp-count">{t.liveEnded}</span> : !budgetOk ? <span className="lp-count">{t.cars}</span> : (
      <div className="lp-seg" role="group" aria-label="Show">
        <button type="button" aria-pressed={mode === 'cars'} onClick={() => setMode('cars')}>{t.cars}</button>
        <button type="button" aria-pressed={mode === 'budget'} onClick={() => setMode('budget')}>{t.budget}</button>
        {/* Docs stays Premium: Lite's full Live opens Budget only (LITE-FULL-LIVE). */}
        {!basic && <button type="button" aria-pressed={mode === 'docs'} onClick={() => setMode('docs')}>{t.docs}</button>}
      </div>
    );
  const lookBtn = canLook && !report && (
      <button type="button" className="lp-look" onClick={() => changeDark(true)} aria-label={`${t.lookLabel}: ${t.lookDark}`}>
        <LayoutTemplate size={15} />{t.lookDark}
      </button>
    );
  const topTools = (
    <>
      {/* Shows the language on screen now; tap to switch. */}
      <button className="lp-iconbtn lp-lang" onClick={toggleLang} aria-label={t.langLabel}>
        {lang === 'ms' ? 'BM' : 'EN'}
      </button>
      {deskZoom && (
        <button className="lp-iconbtn" onClick={() => changeClassicTheme(classicTheme === 'light' ? 'dark' : 'light')}
          aria-label={classicTheme === 'light' ? STUDIO_COPY[lang].themeDark : STUDIO_COPY[lang].themeLight}>
          {classicTheme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
        </button>
      )}
      {!report && mode === 'cars' && contact && (
        <button className="lp-iconbtn" onClick={() => setShowContact((v) => !v)}
          aria-label={showContact ? t.hideContact : t.showContact} aria-pressed={showContact}>
          <Contact size={17} />
        </button>
      )}
      {!report && mode === 'cars' && qrOk && (
        <button className="lp-iconbtn" onClick={() => setShowQr((v) => !v)}
          aria-label={showQr ? t.hideQr : t.showQr} aria-pressed={showQr}>
          <QrCode size={17} />
        </button>
      )}
      {deskZoom && canFull && (
        <button className="lp-iconbtn" onClick={toggleFull} aria-label={isFull ? t.exitFullScreen : t.fullScreen} aria-pressed={isFull}>
          {isFull ? <Shrink size={17} /> : <Expand size={17} />}
        </button>
      )}
      {!report && mode !== 'docs' && (
        <button data-adjust-open="" className="lp-iconbtn" onClick={() => setAdjustOpen((v) => !v)} aria-label={t.adjust} aria-pressed={adjustOpen}>
          <SlidersHorizontal size={17} />
        </button>
      )}
      {!embedded && (
        <button className="lp-iconbtn" onClick={report ? onClose : requestExit}
          aria-label={!report && adjustOpen ? t.closeAdjust : t.exit}><X size={18} /></button>
      )}
    </>
  );

  // CLASSIC-DESK: the computer layout of the Classic look (ClassicDesk.jsx). It is handed these
  // blocks and figures; nothing is worked out there.
  const typedNote = typedNo ? (typedOk ? t.jumpGo(typedNo) : t.jumpNoCar(typedNo)) : null;
  const deskEl = classicDesk ? (
    <ClassicDesk
      lang={lang} t={t} mode={mode} n={idx + 1}
      typed={typedNote}
      head={carHead} answer={carAnswer}
      cap={capText ? <p className="lp-note lc-note">{capText}</p> : null}
      side={carSide} pick={carPick} photo={carPhoto} gifts={carGiftRow} offer={carOffer}
      tens={carTens}
      money={[
        [t.carPrice, price > 0 ? `RM ${fmt(price)}` : t.onRequest],
        ...(price > 0 && (rebate > 0 || shown.condition === 'new') ? [[t.rebate, rebate > 0 ? `RM ${fmt(rebate)}` : t.none]] : []),
        ...(financeable ? [[!picked.custom && picked.key > 0 ? `${t.deposit} ${picked.key}%` : t.deposit, picked.down > 0 ? `RM ${fmt(picked.down)}` : t.none]] : []),
        ...(financeable && totals && !basic ? [[t.totalPay, `RM ${fmt(picked.down + totals.totalRepayment)}`, true]] : []),
      ]}
      working={carWorking} workLabel={t.noteInfo}
      cta={carCta}
      salary={financeable ? carSalary : null} bank={financeable ? carBank : null}
      note={financeable && noteInfo ? <p className="lp-note lc-note">{smallPrint}</p> : null}
      onCloseNote={() => setNoteInfo(false)}
      seg={topSeg} look={lookBtn} tools={topTools}
      name={[car.brand, car.model].filter(Boolean).join(' ') || carName(car)}
      sub={[titleVar, shown.condition === 'new' ? t.newTag : shown.year].filter(Boolean).join(' · ')}
      canNext={listings.length > 1} onPrev={() => go(-1)} onNext={() => go(1)}
      prevN={listings.length > 1 ? stepNo(-1) : null} nextN={listings.length > 1 ? stepNo(1) : null}
      onList={canPick ? () => setPickOpen(true) : null}
      acts={(canSaveLead || canLiteQuote) && (
        <div className="cd-acts">
          {/* LIVE-LEADS: save the viewer who asked, with this car and these figures. */}
          {canSaveLead && (
            <button type="button" className="cd-act" onClick={() => openLeadSave(leadFromCar())} aria-label={t.saveLeadAria}>
              <UserPlus size={18} /> {t.saveLead}{savedLeads.length > 0 ? ` · ${savedLeads.length}` : ''}
            </button>
          )}
          {canLiteQuote && (
            <button type="button" className="cd-act" onClick={openLiteQuote}>
              <Receipt size={18} /> {i18n.t('liteTaste.liveQuote.title', { lng: lang })}
            </button>
          )}
        </div>
      )}
      deposit={carDeposit} ncd={carNcd} warn={carWarn}
      fin={{ ins: finProps.ins, rate: canLoan ? finProps.rate : null }}
      insLabel={insIsTyped ? t.insurance : t.insuranceEst} insNow={ins > 0 ? `RM ${fmt(ins)}` : '-'}
      rateLabel={`${t.rate} ${basis === 'flat' ? t.flat : 'EIR'}`} rateNow={`${fmtRate(rate)}%`}
      rebate={price > 0 && (rebate > 0 || shown.condition === 'new') ? {
        shown: rebate > 0 ? `RM ${fmt(rebate)}` : t.none, text: rebates[rk] ?? '',
        onFocus: () => rememberRebate(rk), onBlur: () => checkRebate(rk, price),
        onChange: (v) => { const d = String(v).replace(/\D/g, '').slice(0, 6); setRebates((r) => ({ ...r, [rk]: d })); },
      } : null}
      gift={!basic ? {
        keys: carGifts, count: carGifts.length + (offer.trim() ? 1 : 0),
        onToggle: (k) => flipGift(rk, k), onAll: variants.length > 1 ? () => giftsEveryVariant(car.id, carGifts) : null,
        other: offer, onOther: changeOffer,
      } : null}
      compare={compareProps ? { label: cmpText.open, open: () => setCmpCar(car.id) } : null}
      budget={<>
        <header className="cd-head">
          <div>
            <p className="lc-lbl">{depKind ? t.depForTitle : t.monthlyBudget}</p>
            {depKind && Number(depForAmt) > 0 && <p className="cd-big"><span className="lp-rm">RM</span>{fmt(depForAmt)}<small>{t.perMonth}</small></p>}
            {!depKind && budgetOn && <p className="cd-big"><span className="lp-rm">RM</span>{fmt(maxMonthly)}<small>{t.perMonth}</small></p>}
            {!depKind && budgetOn && payMode && (
              <p className="lp-work">RM {fmt(amount)} <em>×</em> {Math.round(SALARY_SHARE * 100)}%{commit > 0 && <> <em>−</em> RM {fmt(commit)} {t.commitWord}</>}</p>
            )}
          </div>
          <div className="cd-head-r">
            <span className="cd-brand" aria-hidden="true">Drevo</span>
            <p className="lp-cta">{depKind ? t.depForCta : t.budgetCta}</p>
          </div>
        </header>
        <div className="lp-body"><div className="lp-fit" ref={fitRef}><div className="lp-card lp-bud">{budgetResults}</div></div></div>
      </>}
      budgetControls={<>
        {budgetKindSwitch}
        {depKind ? <div><span className="lp-lbl">{t.depForAsk}</span>{depForIn}</div> : <>
          {moneyIn}
          {budgetKind === 'pay' && commitIn}
          <div><span className="lp-lbl">{t.deposit}</span>{budgetDepGroup}</div>
          <div><span className="lp-lbl">{t.yearsAria}</span>{budgetYearsGroup}</div>
          {budgetViewSwitch}
          <div style={{ marginTop: 'auto' }}>{budgetSetLine}</div>
        </>}
      </>}
      docs={<div className="lp-card lp-docs">
        <div className="lp-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="lp-name">{t.docsTitle}</h2>
          <span className="cd-brand" aria-hidden="true">Drevo</span>
        </div>
        {docsBody}
      </div>}
      docsControls={docsChips}
    />
  ) : null;

  const screen = (
    <div className={`lp${embedded ? ' lp-embed' : ''}${deskZoom ? ' lp-desk' : ''}${studioOn ? ' lp-studio-on' : ` lp-cl lp-cl-${classicTheme}`} lp-th-${classicTheme}${deskZoom && !studioOn ? ' lp-cd' : ''}`} style={{ '--lp-a': theme.accent, '--lp-a2': theme.dark, '--lp-rgb': theme.rgb }}>
      {/* Phones and tablets: ONE portrait stage, 9:16 at most, sized in
          container units so it fits a 375px phone with no scroll.
          Desktop (mouse, 1024px+): the phone's height, TWICE its width
          (DESK_W x STAGE_H, about square), magnified with CSS zoom to the
          monitor's full height. Sellers film the monitor with a phone held
          upright: the 2026-10-04 full-screen wide sheet spilled out of that
          frame, and the phone-shaped column (2026-10-18) was too small to read
          on camera. Owner, 2026-10-18: double the width, no wider. */}
      <style>{GIFT_CSS}</style>
      <style>{`
        .lp { position: fixed; inset: 0; z-index: 1000; background: #DEDCD8; color: #111827; font-family: var(--xd-font-body); -webkit-font-smoothing: antialiased; }
        .lp *, .lp *::before, .lp *::after { box-sizing: border-box; }
        /* Inputs: never under 16px (iOS zooms the page into a smaller field and
           never zooms back, mid-live), and no number-box arrows on camera. */
        .lp input { font-size: max(16px, 1em); }
        .lp input[type="number"] { -moz-appearance: textfield; appearance: textfield; }
        .lp input::-webkit-inner-spin-button, .lp input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        /* Embedded demo: fills its parent box instead of the viewport. */
        .lp.lp-embed { position: absolute; z-index: auto; }
        .lp-embed .lp-stage { width: 100%; }
        /* One neutral stage, ink on white cards (owner, 2026-10-22). The seller's
           colour (--lp-a) marks exactly three things: the #N badge, whatever is
           selected, and the big monthly. The red corner glow (2026-10-05) and
           the tinted rows (2026-10-13) put six colours on one screen. */
        .lp-stage { position: relative; height: 100%; width: min(100%, calc(100dvh * 9 / 16)); margin: 0 auto; background: #EEEDEA; display: flex; flex-direction: column; container-type: size; }
        .lp-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; background: #EEEDEA; border-bottom: 1px solid rgba(33,31,30,.08); flex-shrink: 0; }
        .lp-count { font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #6b7280; }
        .lp-iconbtn { width: 40px; height: 40px; border-radius: 10px; border: 1px solid #E5E7EB; background: #fff; color: #111827; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
        .lp-lang { font-size: 13px; font-weight: 800; letter-spacing: .04em; font-family: inherit; }
        .lp-iconbtn[aria-pressed="true"] { background: #0f1115; border-color: transparent; color: #fff; }
        .lp-body { flex: 1; min-height: 0; overflow-x: hidden; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
        .lp-body > * { flex-shrink: 0; }
        .lp-card { background: #fff; border-radius: 16px; border: 1px solid rgba(33,31,30,.06); box-shadow: 0 1px 2px rgba(17,24,39,.06); }
        .lp-fit { display: flex; flex-direction: column; gap: 10px; }

        /* Head: #N + title, and the comment line. Phone: the comment line is a
           bar under the title. Desktop: a pill on the title's right. Either way
           it is at the TOP: the bottom of the stream is under the comments. */
        .lp-sheet { padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
        .lp-desk .lp-sheet { padding: 10px 16px; gap: 6px; }
        .lp:not(.lp-desk) .lp-sheet { gap: 6px; padding: 9px 11px; }
        .lp:not(.lp-desk) .lp-body { padding: 10px; }
        .lp:not(.lp-desk) .lp-grid { row-gap: 6px; }
        .lp:not(.lp-desk) .lp-ans { gap: 4px; }
        .lp-head { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; min-width: 0; }
        .lp-head > .lp-title, .lp-head > .lp-name { flex: 1 1 55%; min-width: 0; }
        .lp-title { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .lp-num { font-family: 'Bebas Neue', sans-serif; font-size: clamp(24px, 7cqw, 40px); line-height: 1; letter-spacing: .02em; color: #fff; background: var(--lp-a); border-radius: 8px; padding: 6px 9px 3px; flex-shrink: 0; }
        .lp-tt { min-width: 0; }
        .lp-name { font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: clamp(22px, 6.8cqw, 38px); line-height: .95; letter-spacing: .015em; margin: 0; color: #0f1115; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        /* Year + make + model + variant can be long ("2022 Lexus IS 300 2.0L(T) F-Sport"): two lines, never cut mid-name. */
        .lp-name-car { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
        .lp-var { color: #6b7280; }
        .lp-spec { font-size: clamp(11px, 3cqw, 14px); color: #6b7280; margin: 3px 0 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .lp-cta { flex: 1 1 100%; margin: 0; padding: 7px 12px; border-radius: 4px; background: #0f1115; color: #fff; text-align: center; font-size: clamp(11px, 3cqw, 14px); font-weight: 800; letter-spacing: .06em; line-height: 1.25; text-transform: uppercase; overflow-wrap: anywhere; }
        .lp-desk .lp-head > .lp-cta { flex: 0 1 auto; max-width: 44%; padding: 9px 16px; font-size: 13px; }
        /* Second line of the same bar: quieter, never the accent (one accent rule). */
        /* LIVE-QR (owner 2026-12-22): square corners, no pill, on every screen. */
        .lp-bio { display: block; margin-top: 2px; font-size: .78em; font-weight: 700; letter-spacing: .04em; opacity: .72; }
        .lp-desk .lp-name { font-size: 34px; }
        .lp-desk .lp-num { font-size: 32px; }
        .lp-desk .lp-spec { font-size: 14px; }
        /* A model card's variant chips name the variant, so the title drops it. */
        .lp-has-vars .lp-var { display: none; }

        /* The Cars grid. Phone (owner, 2026-12-22, LIVE-QR mockup "QR + bars left: full"): the
           photo LARGE across the card first (the car was a thumbnail beside the working), then
           answer, deposit chips, the working across, NCD, the rest.
           Desktop: photo | answer, chips across, working | the rest. */
        .lp-grid { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-areas: "photo" "ans" "dep" "work" "ncd" "rest"; gap: 8px 10px; align-items: start; }
        .lp-desk .lp-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "photo ans" "dep dep" "work rest"; column-gap: 18px; row-gap: 12px; }
        /* The frame is a fixed size; the photo fits INSIDE it, never cropped
           (owner, 2026-10-21). White bars melt into studio shots. */
        .lp-photo { grid-area: photo; position: relative; aspect-ratio: 4 / 3; border-radius: 10px; overflow: hidden; background: #fff; box-shadow: inset 0 0 0 1px rgba(33,31,30,.10); }
        /* Phone: a wide, short frame across the card (the mockup's 770 x 228): a cut-out car
           shows about 2.2x as wide as the old thumbnail and the monthly stays high on screen. */
        .lp:not(.lp-desk) .lp-photo { aspect-ratio: 770 / 228; }
        /* With the QR on, its scan words sit over the photo's top-right corner: the expand
           button moves to the top-left. */
        .lp-qr-on .lp-expand { right: auto; left: 6px; }
        /* LIVE-DEPOSIT-FOR: Monthly budget, on the car, beside the full-view button (both swap sides with the QR). */
        .lc-bud { position: absolute; top: 6px; right: 44px; z-index: 3; display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--c-chipline); background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); color: var(--c-ink); box-shadow: var(--c-chipsh); font-family: var(--xd-font-body); font-size: 12px; font-weight: 700; white-space: nowrap; cursor: pointer; }
        .lp-qr-on .lc-bud { right: auto; left: 44px; }
        /* Desktop: the photo fills its column's height, so no empty band sits
           under it beside a taller answer (a model card's variants). */
        .lp-desk .lp-photo { aspect-ratio: auto; align-self: stretch; min-height: 200px; }
        .lp-photo img { position: absolute; inset: 0; width: 100%; height: 100%; box-sizing: border-box; padding: 4px; object-fit: contain; }
        /* LIVE-MOTION: the photo drifts in 4% over 9s, then holds, so a car
           left on screen never looks like a frozen stream. Too slow to smear
           on a phone camera. Keyed by photo, so each photo starts over. */
        /* The drift only zooms OUT of the frame: a stock photo that fills its box (Honda HR-V)
           lost its grille at the edge. It now drifts 1.00 -> 0.97 inside the box, never past it. */
        .lp-photo img { animation: lp-drift 9s cubic-bezier(.25,.1,.25,1) both; transform-origin: 50% 55%; }
        /* LIVE-FIT: a cut-out cropped to the car's outline, centred with 8% each side and 10% top and bottom. */
        .lp-photo { container-type: size; }
        .lp-photo .lp-fit { position: absolute; left: 50%; top: 50%; translate: -50% -50%; aspect-ratio: var(--car-ar); width: min(calc(84cqw * var(--car-k, 1)), calc(80cqh * var(--car-ar))); overflow: hidden; animation: lp-drift 9s cubic-bezier(.25,.1,.25,1) both; transform-origin: 50% 55%; }
        .lp-photo .lp-fit img { position: absolute; inset: auto; max-width: none; padding: 0; animation: none; object-fit: fill; }
        @keyframes lp-drift { from { transform: scale(1); } to { transform: scale(.97); } }
        /* A new car slides in from the side the seller went (one move, ~0.45s),
           and its #N pops once. */
        .lp-sheet[data-in="next"] { animation: lp-in-next .45s cubic-bezier(.22,1,.36,1) both; }
        .lp-sheet[data-in="prev"] { animation: lp-in-prev .45s cubic-bezier(.22,1,.36,1) both; }
        .lp-sheet[data-in="fade"] { animation: lp-in-fade .35s ease-out both; }
        @keyframes lp-in-next { from { opacity: 0; transform: translateX(36px); } to { opacity: 1; transform: none; } }
        @keyframes lp-in-prev { from { opacity: 0; transform: translateX(-36px); } to { opacity: 1; transform: none; } }
        @keyframes lp-in-fade { from { opacity: 0; } to { opacity: 1; } }
        .lp-sheet .lp-num { animation: lp-pop .5s cubic-bezier(.34,1.4,.64,1) .12s both; }
        @keyframes lp-pop { from { transform: scale(.6); } to { transform: scale(1); } }
        @media (prefers-reduced-motion: reduce) {
          .lp-photo img, .lp-photo .lp-fit, .lp-sheet, .lp-sheet .lp-num, .lp-picksheet { animation: none; }
        }
        .lp-expand { position: absolute; top: 6px; right: 6px; z-index: 2; width: 32px; height: 32px; border: none; border-radius: 8px; background: rgba(15,17,21,.55); color: #fff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
        .lp-dots { position: absolute; z-index: 2; bottom: 6px; left: 0; right: 0; display: flex; justify-content: center; gap: 4px; pointer-events: none; }
        .lp-dots span { width: 5px; height: 5px; border-radius: 50%; background: rgba(255,255,255,.55); box-shadow: 0 0 2px rgba(0,0,0,.4); }
        .lp-dots span[data-on="1"] { background: #fff; }
        /* What this variant adds (variantExtras): a caption strip on the photo,
           read by the seller, so it costs the sheet no height. */
        .lp-extras { position: absolute; left: 0; right: 0; bottom: 0; z-index: 1; display: flex; flex-direction: column; gap: 1px; padding: 18px 10px 14px; background: linear-gradient(to top, rgba(15,17,21,.86), rgba(15,17,21,.6) 70%, rgba(15,17,21,0)); color: #fff; pointer-events: none; line-height: 1.3; }
        .lp-extras b { font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; opacity: .8; }
        .lp-extras span { font-size: 13px; font-weight: 700; }
        /* Phone: the photo is a thumbnail; the strip would cover the car. */
        .lp:not(.lp-desk) .lp-extras { display: none; }

        /* The answer: the one big number on the sheet, then the three tenures. */
        .lp-ans { grid-area: ans; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .lp-desk .lp-ans { align-self: stretch; justify-content: space-between; gap: 8px; }
        .lp-ans-lbl { margin: 0; font-size: clamp(12px, 3.5cqw, 15px); font-weight: 600; color: #4b5563; font-variant-numeric: tabular-nums; }
        .lp-ans-msg { margin: 0; font-size: clamp(14px, 4cqw, 18px); font-weight: 700; color: #0f1115; line-height: 1.35; }
        .lp-big { margin: 0; display: flex; align-items: baseline; color: var(--lp-a); font-size: clamp(40px, 14cqw, 60px); font-weight: 800; line-height: .95; letter-spacing: -.02em; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .lp-big .lp-rm { font-size: .32em; opacity: 1; margin-right: .3em; }
        .lp-big small { margin-left: .35em; font-size: .24em; font-weight: 600; letter-spacing: 0; color: #6b7280; }
        .lp-desk .lp-big { font-size: 72px; }
        /* Camera-safe desktop (LIVE-CAM, owner 2026-10-24). Sellers either film
           the monitor with a phone held upright (the sides get cut) or put the
           screen under their camera in a split (TikTok's comments cover the
           bottom half). Only the top-centre is safe in both, so everything a
           viewer reads sits there: title, comment line, monthly, tenures,
           deposit. Photo and working go to the bottom, where losing them costs
           nothing. */
        /* Cars sheet only: a column head on Budget or Docs turns every flex
           basis into a HEIGHT (the 340px-tall kind switch, 2026-10-24). */
        .lp-desk .lp-sheet .lp-head { flex-direction: column; flex-wrap: nowrap; align-items: center; text-align: center; gap: 8px; }
        .lp-desk .lp-sheet .lp-head > .lp-title { flex: none; max-width: 64%; justify-content: center; }
        /* The spec line rides beside the name (wraps under it when long): one
           line less above the monthly. */
        .lp-desk .lp-sheet .lp-tt { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; column-gap: 10px; }
        .lp-desk .lp-sheet .lp-spec { margin: 0; }
        .lp-desk .lp-sheet .lp-head > .lp-cta { flex: none; max-width: 64%; }
        /* With contact on, the head is TWO rows (owner, 2026-11-04: the banner
           under the comment line cost a row, the fit shrank the whole sheet and
           the small print went tiny): the title, then comment line | contact. */
        .lp-desk .lp-sheet .lp-head.lp-has-contact { flex-direction: row; flex-wrap: wrap; justify-content: center; align-items: stretch; }
        .lp-desk .lp-sheet .lp-head.lp-has-contact > .lp-title { flex: 0 0 100%; max-width: none; }
        .lp-desk .lp-sheet .lp-head.lp-has-contact > .lp-cta { max-width: none; display: flex; flex-direction: column; justify-content: center; }
        .lp-desk .lp-sheet .lp-head.lp-has-contact > .lp-contact { max-width: none; }
        .lp-desk .lp-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "ans ans" "dep dep" "photo work" "photo ncd" "rest rest"; row-gap: 6px; }
        .lp-desk .lp-ans { justify-self: center; width: 64%; align-items: center; justify-content: flex-start; gap: 6px; }
        .lp-desk .lp-ans > .lp-tens { align-self: stretch; }
        .lp-desk .lp-ans > .lp-vars { justify-content: center; }
        .lp-desk .lp-deprow { justify-self: center; width: 64%; }
        .lp-desk .lp-photo { min-height: 120px; }
        /* Under photo | working: totals beside the salary guide, notes across. */
        .lp-desk .lp-rest { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 18px; align-items: center; }
        .lp-desk .lp-rest > * { grid-column: 1 / -1; }
        .lp-desk .lp-rest > .lp-totals { grid-column: 1; }
        .lp-desk .lp-rest > .lp-salary { grid-column: 2; margin: 0; }
        .lp-desk .lp-ans-lbl { font-size: 15px; }
        .lp-tens { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
        .lp-ten { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; min-width: 0; padding: 5px 8px; border-radius: 10px; border: 1.5px solid #E5E7EB; background: #fff; color: #111827; font: inherit; text-align: left; cursor: pointer; font-variant-numeric: tabular-nums; }
        .lp-ten span { font-size: clamp(10px, 2.8cqw, 12px); font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
        .lp-ten b { font-size: clamp(14px, 4.2cqw, 18px); font-weight: 800; white-space: nowrap; }
        /* Picked: white, the colour on the border and the figures only (owner, 2026-12-20: no tint). */
        .lp-ten[aria-pressed="true"] { background: #fff; border-color: var(--lp-a); color: var(--lp-a2); }
        .lp-desk .lp-ten { padding: 5px 10px; }
        .lp-desk .lp-ten span { font-size: 13px; }
        .lp-desk .lp-ten b { font-size: 26px; }

        /* Chips: one row, equal heights. The first deposit chip is wider: it
           holds a typed amount. Selected = the accent, filled. */
        .lp-deprow { grid-area: dep; display: flex; flex-direction: column; gap: 5px; min-width: 0; }
        .lp-desk .lp-deprow { flex-direction: row; align-items: center; gap: 10px; }
        .lp-desk .lp-deprow > .lp-lbl { width: 76px; flex-shrink: 0; }
        .lp-desk .lp-deprow > .lp-chips { flex: 1; }
        .lp-lbl { font-size: clamp(10px, 2.8cqw, 12px); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #6b7280; }
        .lp-desk .lp-lbl { font-size: 12px; }
        .lp-chips { display: grid; gap: 5px; min-width: 0; }
        .lp-chips2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .lp-chips3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .lp-chips4 { grid-template-columns: minmax(0, 1.6fr) repeat(3, minmax(0, 1fr)); }
        .lp-chips5 { grid-template-columns: minmax(0, 1.6fr) repeat(4, minmax(0, 1fr)); }
        /* Variants: ONE row (a second row pushed the model card off a phone),
           scrolling sideways if they still do not fit. */
        .lp-chips.lp-vars { display: flex; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
        .lp-chips.lp-vars::-webkit-scrollbar { display: none; }
        .lp-vars .lp-chip { flex: 1 0 auto; width: auto; padding: 4px 12px; white-space: nowrap; }
        .lp-desk .lp-chips.lp-vars { flex-wrap: wrap; overflow: visible; gap: 5px; }
        /* Desktop variant chips size to their name: stretched, six of them took
           two tall rows and pushed the sheet past the stage. */
        .lp-desk .lp-vars .lp-chip { flex: 0 0 auto; min-height: 30px; padding: 2px 12px; font-size: 14px; }
        .lp-chip { display: flex; align-items: center; justify-content: center; gap: 5px; width: 100%; min-width: 0; min-height: 34px; padding: 4px 6px; border-radius: 10px; border: 1.5px solid #E5E7EB; background: #fff; color: #111827; font: inherit; font-size: clamp(12px, 3.4cqw, 15px); font-weight: 700; line-height: 1.15; text-align: center; cursor: pointer; font-variant-numeric: tabular-nums; }
        .lp-chip[aria-pressed="true"] { background: var(--lp-a); border-color: var(--lp-a); color: #fff; }
        .lp-chip svg { flex-shrink: 0; opacity: .7; }
        .lp-chip-edit { justify-content: flex-start; padding: 0 8px; border-color: var(--lp-a); cursor: text; }
        .lp-chip-edit span { color: #6b7280; }
        .lp-chip-edit input { flex: 1; width: 100%; min-width: 0; padding: 0; border: none; outline: none; background: transparent; font: inherit; font-size: max(16px, 1em); color: #0f1115; }
        /* The seller's settings (Budget deposit / years / view, Docs): picked =
           ink. The accent stays on the viewer's number and the answer. */
        .lp-ink .lp-chip[aria-pressed="true"] { background: #0f1115; border-color: #0f1115; color: #fff; }
        .lp-desk .lp-chip { min-height: 36px; font-size: 15px; }

        /* The working: read-only lines, a receipt's rule above the loan. */
        .lp-brkwrap { grid-area: work; position: relative; min-width: 0; }
        .lp-brk { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
        .lp-brk td { padding: 3px 0; font-size: clamp(12px, 3.5cqw, 16px); color: #4b5563; border-bottom: 1px solid #EFEEEC; }
        .lp-brk td:last-child { text-align: right; font-weight: 700; color: #0f1115; white-space: nowrap; }
        .lp-brk tr.lp-r-reb td:last-child { color: #0f1115; } /* black like every figure (owner, 2026-12-22; was green) */
        .lp-brk tr.lp-loan td { padding-top: 6px; border-top: 2px solid #0f1115; border-bottom: none; font-weight: 700; color: #0f1115; }
        .lp-brk tr.lp-loan td:last-child { font-size: clamp(15px, 4.4cqw, 20px); font-weight: 800; }
        .lp-brk tr.lp-r-rate td { padding-top: 1px; border-bottom: none; font-size: clamp(11px, 3cqw, 14px); color: #6b7280; }
        .lp-brk tr.lp-r-rate td:last-child { color: #374151; font-weight: 600; }
        /* The seller reads these aloud mid-live ("rebat berapa?"): figures large,
           labels quiet (owner, 2026-10-24, after a rival's sheet read faster). */
        .lp-desk .lp-brk td { padding: 2px 0; font-size: 15px; }
        .lp-desk .lp-brk td:last-child { font-size: 21px; }
        .lp-desk .lp-brk tr.lp-loan td:last-child { font-size: 27px; }
        .lp-desk .lp-brk tr.lp-r-rate td { font-size: 14px; }
        .lp-desk .lp-brk tr.lp-r-rate td:last-child { font-size: 17px; }
        /* "RM" is a unit, not the number: smaller and lighter so the digits lead. */
        .lp-rm { font-size: .7em; font-weight: 700; opacity: .62; margin-right: .22em; letter-spacing: .02em; }
        .lp-info { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; margin-left: 4px; padding: 0; border: none; border-radius: 50%; background: rgba(15,17,21,.08); color: #4b5563; vertical-align: middle; cursor: pointer; }
        .lp-tip { position: absolute; left: 0; right: 0; top: calc(100% + 6px); z-index: 4; margin: 0; padding: 10px 12px; border-radius: 10px; background: #0f1115; color: #fff; font-size: clamp(12px, 3.2cqw, 15px); font-weight: 500; line-height: 1.45; box-shadow: 0 10px 30px rgba(15,17,21,.3); }

        /* Everything else: smaller, quieter, and fine to sit under the comments. */
        .lp-rest { grid-area: rest; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .lp-desk .lp-rest { gap: 6px; }
        .lp-totals { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px; }
        .lp-totals > div { display: flex; flex-direction: column; min-width: 0; padding: 6px 10px; border-radius: 8px; background: #fff; border: 1px solid #E5E7EB; }
        .lp-totals span { font-size: clamp(10px, 2.7cqw, 12px); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #6b7280; }
        .lp-totals b { font-size: clamp(14px, 4.2cqw, 18px); font-weight: 800; color: #0f1115; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .lp-totals small { font-size: clamp(10px, 2.6cqw, 12px); color: #6b7280; }
        /* Phone: the two figures only; how they are made up is on desktop. */
        .lp:not(.lp-desk) .lp-totals small { display: none; }
        .lp-desk .lp-totals > div { padding: 5px 12px; }
        .lp-desk .lp-totals span { font-size: 13px; }
        .lp-desk .lp-totals b { font-size: 22px; }
        .lp-desk .lp-totals small { font-size: 13px; }
        .lp-salary { font-size: clamp(12px, 3.1cqw, 14px); color: #4b5563; margin: 0; line-height: 1.4; }
        .lp-salary b { color: #0f1115; font-variant-numeric: tabular-nums; }
        .lp-note { font-size: clamp(11px, 2.8cqw, 13px); color: #6b7280; line-height: 1.4; margin: 0; }
        .lp-offer { margin: 0; padding: 7px 12px; border-radius: 8px; background: #fff; border: 1px solid #E5E7EB; color: #0f1115; font-size: clamp(12px, 3.3cqw, 16px); font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
        .lp-offer b { margin-right: 8px; font-size: .8em; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #4b5563; }
        .lp-head > .lp-contact { flex: 1 1 100%; }
        /* Contact (owner, 2026-11-04: "so small"): the NUMBER is the hero, the
           name sits beside it in display type, "Contact me" is the quiet label.
           Side by side, never stacked, so it stays one row high. */
        .lp-contact { display: flex; align-items: center; justify-content: center; gap: 14px; width: 100%; padding: 7px 16px; border: none; border-radius: 4px; background: var(--lp-a); font: inherit; color: #fff; text-align: left; min-width: 0; }
        .lp-c-who { display: flex; flex-direction: column; min-width: 0; padding-right: 14px; border-right: 1px solid rgba(255,255,255,.35); }
        .lp-c-who small { font-size: clamp(9px, 2.4cqw, 11px); font-weight: 800; line-height: 1.1; letter-spacing: .12em; text-transform: uppercase; opacity: .8; }
        .lp-c-who b { min-width: 0; font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: clamp(17px, 4.8cqw, 22px); line-height: 1; letter-spacing: .04em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .lp-c-who:last-child { padding-right: 0; border-right: none; }
        .lp-c-ph { flex-shrink: 0; font-family: 'Bebas Neue', sans-serif; font-size: clamp(26px, 8cqw, 38px); line-height: .95; letter-spacing: .04em; font-variant-numeric: tabular-nums; white-space: nowrap; }
        /* Desktop head is a column: "fill 100%" would mean its HEIGHT there. */
        .lp-desk .lp-sheet .lp-head > .lp-contact { flex: none; width: auto; max-width: 64%; padding: 6px 20px; gap: 16px; }
        .lp-desk .lp-c-who small { font-size: 10px; }
        .lp-desk .lp-c-who b { font-size: 22px; }
        .lp-desk .lp-c-ph { font-size: 36px; }
        /* Phone: the SLIM contact bar (owner, 2026-12-22: "too big, make it smaller"): "Contact me",
           the name and the number on ONE line, about the comment bar's height. */
        .lp:not(.lp-desk) .lp-contact { gap: 10px; padding: 4px 12px; }
        .lp:not(.lp-desk) .lp-c-who { flex-direction: row; align-items: baseline; gap: 7px; padding-right: 10px; }
        .lp:not(.lp-desk) .lp-c-who small { font-size: clamp(8px, 2.2cqw, 10px); }
        .lp:not(.lp-desk) .lp-c-who b { font-size: clamp(15px, 4.4cqw, 20px); }
        .lp:not(.lp-desk) .lp-c-ph { font-size: clamp(18px, 5.6cqw, 26px); }
        .lp:not(.lp-desk) .lp-c-who small { white-space: nowrap; }
        .lp:not(.lp-desk) .lp-c-who b { min-width: 3em; }
        /* Narrower beside the QR: the number gives a little so the name still shows. */
        .lp:not(.lp-desk) .lp-has-qr > .lp-contact { gap: 8px; padding: 4px 10px; }
        .lp:not(.lp-desk) .lp-has-qr .lp-c-who { padding-right: 8px; gap: 5px; }
        .lp:not(.lp-desk) .lp-has-qr .lp-c-ph { font-size: clamp(16px, 5cqw, 24px); }
        /* LIVE-QR head: the title, comment line and contact bar on the LEFT, the QR on the right
           (LiveQr.jsx), as in the owner's mockup "QR + bars left: full" (2026-12-22). */
        .lp-sheet .lp-head.lp-has-qr { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; row-gap: 6px; align-items: center; }
        .lp-head.lp-has-qr > .lp-title { grid-column: 1; grid-row: 1; }
        .lp-head.lp-has-qr > .lp-cta { grid-column: 1; grid-row: 2; padding: 6px 8px; font-size: clamp(9.5px, 2.6cqw, 13px); }
        .lp-head.lp-has-qr > .lp-contact { grid-column: 1; grid-row: 3; }
        .lp-head.lp-has-qr > .lq { grid-column: 2; grid-row: 1 / span 2; align-self: end; }
        .lp-head.lp-has-qr.lp-has-contact > .lq { grid-row: 1 / span 3; }
        /* Desktop: the same, held inside the camera-safe middle of the card. */
        .lp-desk .lp-sheet .lp-head.lp-has-qr { display: grid; align-self: center; width: 76%; text-align: left; }
        .lp-desk .lp-sheet .lp-head.lp-has-qr > .lp-title,
        .lp-desk .lp-sheet .lp-head.lp-has-qr > .lp-cta,
        .lp-desk .lp-sheet .lp-head.lp-has-qr > .lp-contact { max-width: none; width: auto; justify-self: stretch; }
        .lp-desk .lp-sheet .lp-head.lp-has-qr .lp-tt { justify-content: flex-start; }
        .lp-desk .lp-sheet .lp-head.lp-has-qr > .lp-title { justify-content: flex-start; }
        .lp-warn { margin: 0; padding: 6px 10px; border-radius: 8px; background: #fff; border: 1.5px solid #f59e0b; color: #92400e; font-size: clamp(11px, 3cqw, 14px); font-weight: 700; line-height: 1.35; }
        .lp-warn button { margin-left: 8px; padding: 2px 8px; border: none; border-radius: 6px; background: #92400e; color: #fff; font: inherit; font-size: .9em; cursor: pointer; }
        /* NCD pills: the viewer's pick, six on one phone row. */
        .lp-seg.lp-ncd { grid-area: ncd; align-items: center; padding: 3px; background: #fff; border: 1px solid #E5E7EB; }
        .lp-seg.lp-ncd > span { padding: 0 6px 0 4px; font-size: clamp(10px, 2.8cqw, 12px); font-weight: 800; letter-spacing: .08em; color: #4b5563; }
        .lp-seg.lp-ncd button { flex: 1 1 0; min-width: 0; padding: 0 2px; height: 26px; font-size: clamp(11px, 3cqw, 13px); }
        .lp-seg.lp-ncd button[aria-pressed="true"] { background: var(--lp-a); color: #fff; }
        .lp-desk .lp-salary { font-size: 16px; line-height: 1.35; }
        .lp-desk .lp-note { font-size: 13px; }
        .lp-desk .lp-seg.lp-ncd > span { font-size: 13px; }
        .lp-desk .lp-seg.lp-ncd button { height: 32px; font-size: 15px; }

        /* Full photo: fills the stage, never the window (owner, 2026-10-22). */
        .lp-full { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; background: #0f1115; color: #fff; }
        .lp-full-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; flex-shrink: 0; }
        .lp-full-top span { min-width: 0; font-family: 'Bebas Neue', sans-serif; font-size: clamp(20px, 6cqw, 32px); letter-spacing: .02em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .lp-full-img { position: relative; flex: 1; min-height: 0; }
        .lp-full-img img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
        .lp-full-half { position: absolute; top: 0; bottom: 0; width: 50%; display: flex; align-items: center; padding: 0 8px; border: none; background: none; color: rgba(255,255,255,.85); filter: drop-shadow(0 1px 3px rgba(0,0,0,.7)); cursor: pointer; }
        .lp-full-count { margin: 0; padding: 8px 0 calc(10px + env(safe-area-inset-bottom)); text-align: center; font-size: 14px; font-weight: 700; color: rgba(255,255,255,.7); font-variant-numeric: tabular-nums; }

        /* Adjust: the seller's settings, never on the viewer's screen for long. */
        .lp-adjust { padding: 14px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .lp-adjhead { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; }
        .lp-adjhead .lp-adjtabs { flex: 1; min-width: 0; }
        /* Four tabs (Financing, Rebates, Colours, Look) must fit a phone: tighter, and they scroll as a last resort. */
        .lp-adjhead .lp-adjtabs { overflow-x: auto; scrollbar-width: none; }
        .lp-adjhead .lp-adjtabs::-webkit-scrollbar { display: none; }
        .lp:not(.lp-desk) .lp-adjhead .lp-adjtabs button { flex: 1 0 auto; padding: 0 7px; font-size: 12px; }
        /* Settings pop-up: over the whole stage, top bar included, so the live's
           X cannot be hit while it is open. */
        .lp-modal { position: absolute; inset: 0; z-index: 6; display: flex; align-items: flex-start; justify-content: center; padding: 12px; background: rgba(15,17,21,.35); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); overflow-y: auto; }
        .lp-modal .lp-adjust { width: 100%; max-width: 560px; margin: auto 0; box-shadow: 0 16px 40px rgba(0,0,0,.25); }
        .lp-adjclose { flex-shrink: 0; width: 44px; height: 44px; border: none; border-radius: 10px; background: var(--lp-a); color: #fff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
        .lp-rate { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #4b5563; }
        .lp-rate-row { display: flex; gap: 8px; align-items: center; }
        .lp-rate-in { flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px; height: 44px; padding: 0 12px; border: 1px solid rgba(0,0,0,.12); border-radius: 10px; background: #fff; }
        .lp-rate-in input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; font: inherit; font-size: 16px; font-weight: 700; color: #111827; font-variant-numeric: tabular-nums; }
        .lp-rate-in span { font-size: 14px; font-weight: 700; color: #6b7280; }
        .lp-rate-row .lp-seg { flex-shrink: 0; }
        .lp-confirm { position: absolute; inset: 0; z-index: 6; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(15,17,21,.45); }
        .lp-confirm-card { width: 100%; max-width: 320px; padding: 18px; border-radius: 14px; background: #fff; color: #0f1115; box-shadow: 0 12px 32px rgba(0,0,0,.25); }
        .lp-confirm-card h2 { margin: 0 0 4px; font-size: 18px; font-weight: 800; }
        .lp-confirm-card p { margin: 0 0 14px; font-size: 14px; color: #4b5563; }
        .lp-confirm-btns { display: flex; gap: 8px; }
        .lp-confirm-btns button { flex: 1; height: 44px; border-radius: 10px; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }
        .lp-confirm-keep { border: none; background: var(--lp-a); color: #fff; }
        .lp-flat-in { display: block; margin: 0 0 14px; }
        .lp-flat-in span { display: block; margin-bottom: 4px; font-size: 12px; font-weight: 700; color: #4b5563; }
        .lp-flat-in input { width: 100%; height: 44px; border-radius: 10px; border: 1.5px solid #d1d5db; padding: 0 12px; font-weight: 700; }
        .lp-confirm-end { border: 1.5px solid #d1d5db; background: #fff; color: #0f1115; }
        .lp-brk tr.lp-tap, .lp-brk td.lp-tap { cursor: pointer; }
        .lp-cellin { font-size: max(16px, 1em) !important; box-sizing: border-box; width: 100%; min-width: 0; max-width: 7.5em; height: 1.9em; padding: 0 6px; border: 2px solid var(--lp-a); border-radius: 6px; background: #fff; color: #0f1115; font: inherit; font-weight: 800; text-align: right; font-variant-numeric: tabular-nums; }
        /* Tailwind preflight makes every svg display:block, which dropped the pen onto
           its own line under the number. Inline, and BEFORE the number so the
           figures keep one right edge. */
        .lp-brk .lp-pen { display: inline-block; margin-right: 6px; vertical-align: -1px; opacity: .55; }
        .lp-adjust label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #4b5563; min-width: 0; }
        .lp-in { width: 100%; height: 44px; background: #fff; border: 1px solid rgba(0,0,0,.12); border-radius: 10px; color: #111827; padding: 0 12px; font-size: 16px; font-family: inherit; font-variant-numeric: tabular-nums; }
        .lp-in:focus { outline: none; border-color: #0f1115; }
        .lp-in:disabled { opacity: .5; }
        .lp-seg { display: flex; gap: 4px; padding: 4px; background: rgba(33,31,30,.08); border-radius: 10px; }
        .lp-adjust .lp-seg { grid-column: 1 / -1; }
        .lp-seg button { flex: 1; height: 34px; padding: 0 12px; border: none; border-radius: 7px; background: transparent; font: inherit; font-size: 13px; font-weight: 700; color: #4b5563; cursor: pointer; white-space: nowrap; }
        .lp-seg button[aria-pressed="true"] { background: #fff; color: #0f1115; box-shadow: 0 1px 2px rgba(15,23,42,.12); }
        .lp-adjust .lp-wide { grid-column: 1 / -1; }
        .lp-adjust .lp-wide .lp-hint { font-weight: 500; }
        .lp-hint { grid-column: 1 / -1; font-size: 12px; color: #6b7280; line-height: 1.5; margin: 0; }
        .lp-insadj { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #4b5563; }
        /* Adjust > Rebates: every car, one box each, set before the live. */
        .lp-rebs { display: flex; flex-direction: column; }
        .lp-rebs-h { margin: 0 0 6px; font-size: 12px; color: #4b5563; line-height: 1.45; }
        .lp-rebs-h b { display: block; margin-bottom: 2px; font-size: 15px; color: #0f1115; }
        .lp-rebchips { display: flex; flex-wrap: wrap; gap: 6px; margin: 2px 0 10px; }
        .lp-rebchip { display: inline-flex; align-items: center; gap: 5px; min-height: 36px; padding: 4px 11px; border-radius: 999px; border: 1.5px solid #E5E7EB; background: #fff; color: #111827; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
        .lp-rebchip b { font-weight: 800; color: #6b7280; }
        .lp-rebchip i { font-style: normal; font-size: 11px; font-weight: 800; min-width: 18px; padding: 1px 5px; border-radius: 999px; background: rgba(4,120,87,.12); color: #047857; text-align: center; }
        .lp-rebchip[aria-pressed="true"] { background: #111827; border-color: #111827; color: #fff; }
        .lp-rebchip[aria-pressed="true"] b { color: rgba(255,255,255,.7); }
        .lp-rebcar { margin: 0 0 2px; font-size: 15px; font-weight: 800; color: #0f1115; }
        .lp-reb { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-top: 1px solid #EFEEEC; }
        .lp-badge { flex-shrink: 0; min-width: 34px; padding: 5px 5px 3px; border-radius: 7px; background: #F1F0EE; color: #374151; font-family: 'Bebas Neue', sans-serif; font-size: 19px; line-height: 1; text-align: center; }
        .lp-adjust .lp-reb-car { flex: 1; gap: 1px; min-width: 0; }
        .lp-reb-car b { font-size: 14px; line-height: 1.25; color: #0f1115; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
        .lp-reb-car small { font-size: 12px; font-weight: 500; color: #6b7280; }
        .lp-reb-in { display: flex; align-items: center; gap: 4px; height: 40px; padding: 0 10px; border-radius: 10px; border: 1.5px solid #E5E7EB; background: #fff; flex-shrink: 0; }
        .lp-reb-in.lp-on { border-color: #047857; background: rgba(4,120,87,.06); }
        .lp-reb-in span { font-size: 13px; font-weight: 700; color: #6b7280; white-space: nowrap; }
        .lp-reb-in input { width: 64px; padding: 0; border: none; outline: none; background: transparent; font: inherit; font-size: 16px; font-weight: 700; color: #0f1115; text-align: right; font-variant-numeric: tabular-nums; }
        .lp-reb-x { flex-shrink: 0; width: 32px; height: 32px; border-radius: 8px; border: 1px solid #E5E7EB; background: #fff; color: #374151; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
        span.lp-reb-x { border: none; background: none; cursor: default; }
        .lp-colours { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
        .lp-colours > span { flex-basis: 100%; font-size: 12px; font-weight: 700; color: #4b5563; }
        .lp-sw { width: 28px; height: 28px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.15); cursor: pointer; padding: 0; flex-shrink: 0; position: relative; overflow: hidden; }
        .lp-sw[aria-pressed="true"], .lp-sw[data-on="1"] { box-shadow: 0 0 0 2px #0f1115; }
        .lp-sw-any { background: conic-gradient(#ef4444, #f59e0b, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444); }
        .lp-sw-any [data-colorfield] { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; border: 0; padding: 0; }

        /* Docs: the privacy line first, then the list as tiles. */
        .lp-docs { padding: 14px; display: flex; flex-direction: column; gap: 12px; width: 100%; }
        .lp-docs .lp-name { white-space: normal; }
        .lp-docs .lp-head > .lp-chips { flex: 1 1 220px; }
        .lp-privacy { margin: 0; display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 10px; background: #0f1115; color: #fff; font-size: clamp(13px, 3.8cqw, 16px); font-weight: 700; line-height: 1.3; }
        .lp-privacy svg { flex-shrink: 0; }
        .lp-docs ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
        .lp-desk .lp-docs ol { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .lp-docs li { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 12px; background: #F4F3F1; font-size: clamp(15px, 4.4cqw, 18px); font-weight: 700; color: #0f1115; line-height: 1.25; }
        .lp-desk .lp-docs li { min-height: 60px; font-size: 18px; }
        .lp-docs li span { flex-shrink: 0; width: 1.8em; height: 1.8em; border-radius: 50%; background: var(--lp-a); color: #fff; display: inline-flex; align-items: center; justify-content: center; font-size: .85em; font-variant-numeric: tabular-nums; }

        /* Budget: the viewer's number is the big one, then the cars that fit. */
        .lp-bud { padding: 14px; display: flex; flex-direction: column; gap: 12px; }
        .lp-money { display: flex; align-items: center; gap: 8px; height: clamp(56px, 15cqw, 76px); padding: 0 14px; border: 1.5px solid #E5E7EB; border-radius: 12px; background: #fff; }
        .lp-money:focus-within { border-color: var(--lp-a); }
        .lp-money span { font-size: clamp(18px, 5.6cqw, 24px); font-weight: 700; color: var(--lp-a); }
        .lp-money input { flex: 1; min-width: 0; height: 100%; border: none; outline: none; background: transparent; font: inherit; font-size: clamp(30px, 11cqw, 56px); font-weight: 800; letter-spacing: -.02em; color: var(--lp-a); font-variant-numeric: tabular-nums; }
        .lp-desk .lp-money { height: 76px; }
        /* Take-home pay mode: pay and commitments side by side. */
        .lp-moneys { display: flex; gap: 8px; min-width: 0; }
        .lp-moneys > .lp-money { flex: 1 1 0; min-width: 0; }
        .lp-moneys2 > .lp-money:first-child { flex-grow: 1.4; }
        .lp-money.lp-money-sm { flex-direction: column; align-items: stretch; justify-content: center; gap: 0; padding: 4px 12px; }
        .lp-money-sm small { font-size: clamp(10px, 2.7cqw, 12px); font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lp-money-in { display: flex; align-items: center; gap: 6px; min-width: 0; }
        .lp-money-sm .lp-money-in > span { font-size: clamp(13px, 3.8cqw, 16px); color: #4b5563; }
        .lp .lp-money.lp-money-sm input { height: auto; font-size: clamp(20px, 6.5cqw, 32px); color: #0f1115; }
        .lp-desk .lp-money.lp-money-sm input { font-size: 32px; }
        /* Verdict colours: muted, and only on the column dots. */
        .lp-s-fit { --st: #15803d; --st-bg: rgba(21,128,61,.12); }
        .lp-s-near { --st: #b45309; --st-bg: rgba(180,83,9,.13); }
        .lp-s-over { --st: #b91c1c; --st-bg: rgba(185,28,28,.10); }
        .lp-desk .lp-money input { font-size: 52px; }
        .lp-work { font-size: clamp(13px, 3.6cqw, 17px); font-weight: 600; color: #374151; margin: 0; font-variant-numeric: tabular-nums; line-height: 1.6; }
        .lp-work em { font-style: normal; color: #9ca3af; font-weight: 500; }
        /* The result of the 35% sum (or the budget itself): the number the list is cut at. */
        .lp-hl { padding: 2px 8px; border-radius: 6px; background: rgba(var(--lp-rgb),.12); color: var(--lp-a2); font-weight: 800; white-space: nowrap; }
        .lp-res { border-top: 1px solid #EFEEEC; padding-top: 2px; }
        .lp-res h3 { font-size: clamp(11px, 2.8cqw, 13px); font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #374151; margin: 8px 0 2px; }
        .lp-vchips { display: flex; flex-wrap: wrap; gap: 6px; padding-top: 10px; }
        .lp-pal { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; min-width: 0; }
        .lp-pal-dots { display: flex; flex-wrap: wrap; gap: 8px; }
        .lp-dot { width: 30px; height: 30px; padding: 0; border-radius: 50%; border: 2px solid #d1d5db; cursor: pointer; box-shadow: inset 0 0 0 2px rgba(255,255,255,.55); }
        .lp-dot.lp-on { border-color: #0f1115; outline: 3px solid var(--lp-a); outline-offset: 2px; }
        .lp-pal-lbl { font-size: clamp(12px, 3.4cqw, 15px); font-weight: 600; color: #4b5563; min-width: 0; overflow-wrap: anywhere; }
        .lp-pal-lbl b { color: #0f1115; font-weight: 800; }
        .lp-pal-lbl em { font-style: normal; font-weight: 800; color: var(--lp-a); font-variant-numeric: tabular-nums; }
        /* Desktop: the colours sit in the empty space RIGHT of the big monthly (owner, 2026-12-08: as their own
           row they pushed Total + Interest below the screen). Out of the flow, so they add no height; top is left
           at auto (where the row would have been) and nudged down level with the price. One row of dots, the
           name under them, so a long name never moves a dot. */
        .lp-desk .lp-ans { position: relative; }
        .lp-desk .lp-ans > .lp-pal { position: absolute; left: 79%; width: 48%; margin-top: 62px; flex-direction: column; align-items: flex-start; gap: 6px; }
        .lp-desk .lp-ans > .lp-pal .lp-pal-dots { gap: 7px; }
        .lp-desk .lp-ans > .lp-pal .lp-dot { width: 26px; height: 26px; }
        .lp-desk .lp-ans > .lp-pal .lp-pal-lbl { font-size: 13px; line-height: 1.3; }
        .lp-vchips button { min-height: 30px; padding: 3px 10px; border-radius: 8px; border: 1.5px solid #E5E7EB; background: #fff; color: #111827; font: inherit; font-size: clamp(12px, 3.4cqw, 15px); font-weight: 700; line-height: 1.15; cursor: pointer; }
        .lp-vchips button[aria-pressed="true"] { background: var(--lp-a); border-color: var(--lp-a); color: #fff; }
        .lp-vchips button:disabled { border: 1px dashed rgba(0,0,0,.18); background: transparent; color: #9ca3af; text-decoration: line-through; font-weight: 600; cursor: default; }
        .lp-empty { font-size: 14px; color: #6b7280; line-height: 1.5; margin: 10px 0; }

        /* Budget input: the kind switch, then the viewer's number (and
           commitments); one row on the desktop stage. */
        .lp-bin { display: flex; flex-direction: column; gap: 8px; }
        /* Desktop: one centred sum, [pay] x 35% - [commitments] = [up to],
           then the comment line beside the settings line (the mockup). */
        .lp-bsum { display: flex; align-items: center; justify-content: center; gap: 8px; min-width: 0; }
        .lp-bsum > .lp-bkind { display: flex; flex-direction: column; gap: 3px; flex: none; padding: 3px; border-radius: 10px; background: #F4F3F1; }
        .lp-bsum > .lp-bkind .lp-chip { min-height: 28px; padding: 2px 10px; border: none; font-size: 12px; white-space: nowrap; }
        .lp-bsum > .lp-money { flex: 1 1 240px; max-width: 330px; min-width: 0; height: 64px; padding: 0 10px; border: 2px solid #0f1115; }
        .lp-bsum > .lp-money input { min-width: 4ch; font-size: 38px; }
        .lp-bsum > .lp-money.lp-long input { min-width: 5ch; font-size: 27px; }
        .lp-bsum > .lp-money-sm { flex: 0 0 136px; max-width: none; overflow: hidden; border-width: 1.5px; border-color: #D1D5DB; }
        .lp .lp-bsum > .lp-money-sm input { min-width: 0; height: 28px; font-size: 22px; }
        /* The label must keep its line: in a fixed-height column the box
           shrank it to 0px and viewers saw a bare "RM 0" (2026-10-24). */
        .lp-money-sm small, .lp-money-sm .lp-money-in { flex: none; }
        .lp-bop { flex: none; font-size: 17px; font-weight: 700; color: #9ca3af; white-space: nowrap; }
        .lp-bop small { font-size: 15px; }
        .lp-bres { flex: none; display: flex; flex-direction: column; justify-content: center; min-height: 64px; padding: 4px 12px; border-radius: 12px; background: var(--lp-a); color: #fff; line-height: 1.1; font-variant-numeric: tabular-nums; }
        .lp-bres small { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; opacity: .85; }
        .lp-bres b { font-size: 25px; font-weight: 800; white-space: nowrap; }
        .lp-bres b span { font-size: 13px; font-weight: 600; }
        .lp-bsetrow { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .lp-bsetrow > .lp-cta { flex: none; max-width: 42%; padding: 8px 16px; font-size: 13px; }
        .lp-bsetrow > .lp-bsetline { flex: 1; min-width: 0; }
        /* The seller's settings as one line; Change opens the pop-up. */
        .lp-bsetline { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 5px 5px 5px 12px; border-radius: 10px; background: #F4F3F1; font-size: clamp(12px, 3.4cqw, 14px); color: #374151; font-variant-numeric: tabular-nums; }
        .lp-bsetline > span { min-width: 0; }
        .lp-bchange { flex-shrink: 0; min-height: 34px; padding: 0 16px; border: 1.5px solid #0f1115; border-radius: 999px; background: #fff; color: #0f1115; font: inherit; font-weight: 800; cursor: pointer; }
        .lp-modal .lp-bsetpop { max-width: 460px; }
        .lp-bsetpop > .lp-wide { display: flex; flex-direction: column; gap: 6px; }
        .lp-bbrands { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 6px; }
        .lp-bbrands .lp-chip { width: auto; min-height: 40px; padding: 0 10px; }
        .lp-bbrands .lp-chip:first-child { grid-column: 1 / -1; }
        .lp-bsettitle { flex: 1; margin: 0; font-size: 18px; font-weight: 800; color: #0f1115; }
        .lp-bsetpop > .lp-bdone { display: flex; align-items: center; justify-content: center; }
        .lp-bdone { min-height: 46px; border: none; border-radius: 12px; background: #0f1115; color: #fff; font: inherit; font-size: 15px; font-weight: 800; cursor: pointer; }
        /* Results: fits | tight + over, side by side on the desktop stage, one
           column on a phone. A long column pages (lp-bmore), never scrolls. */
        .lp-bcols { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; padding-top: 8px; }
        .lp-desk .lp-bcols { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 14px; }
        .lp-bcolr { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .lp-bh { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 30px; }
        .lp-bh h3 { display: flex; align-items: center; gap: 6px; margin: 0; }
        .lp-res h3 i { width: 8px; height: 8px; border-radius: 50%; background: var(--st); flex-shrink: 0; }
        .lp-bmore { display: inline-flex; align-items: center; gap: 2px; min-height: 30px; padding: 0 8px 0 12px; border: 1.5px solid #0f1115; border-radius: 999px; background: #fff; color: #0f1115; font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; font-variant-numeric: tabular-nums; }
        /* One car: the photo fills the row's height, so no row is mostly blank. */
        .lp-brow { border: 1.5px solid #E5E7EB; border-radius: 12px; overflow: hidden; background: #fff; }
        .lp-brow.lp-over { background: #FBF8F1; }
        .lp-brow-main { display: flex; align-items: stretch; gap: 10px; width: 100%; min-height: clamp(62px, 17cqw, 70px); padding: 7px 10px 7px 7px; border: none; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; }
        .lp-desk .lp-brow-main { min-height: 64px; }
        /* The photo sits inset in the card with its own rounded frame, never
           flush against the card's edge. */
        .lp-bimg { position: relative; flex: 0 0 clamp(92px, 27cqw, 112px); min-height: clamp(56px, 16cqw, 66px); border-radius: 9px; overflow: hidden; background: #EDEAE3; box-shadow: inset 0 0 0 1px rgba(0,0,0,.06); }
        .lp-desk .lp-bimg { flex-basis: 104px; }
        .lp-bimg img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        .lp-bimg .lp-n { position: absolute; top: 4px; left: 4px; min-width: 28px; padding: 3px 4px 1px; border-radius: 6px; background: rgba(255,255,255,.94); color: #111827; font-family: 'Bebas Neue', sans-serif; font-size: clamp(15px, 4.4cqw, 18px); line-height: 1; text-align: center; }
        .lp-brow-main .lp-rn { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 2px; padding: 1px 0; }
        .lp-bdsr { font-size: 12px; font-weight: 800; color: var(--st); font-variant-numeric: tabular-nums; }
        .lp-brow-main .lp-rn b { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: clamp(13px, 3.6cqw, 15px); font-weight: 700; line-height: 1.2; color: #111827; }
        .lp-bfoot { display: flex; align-items: baseline; justify-content: space-between; gap: 2px 8px; min-width: 0; flex-wrap: wrap; }
        .lp-bfoot > span:first-child { min-width: 0; font-size: 12px; line-height: 1.3; color: #6b7280; font-variant-numeric: tabular-nums; }
        .lp-bfoot .lp-m { margin-left: auto; }
        .lp-bfoot > .lp-fitdep { color: #0f1115; font-weight: 700; }
        .lp-bfoot .lp-m { flex-shrink: 0; font-size: clamp(16px, 4.6cqw, 19px); font-weight: 800; color: #0f1115; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .lp-bfoot .lp-m small { font-size: 11px; font-weight: 600; color: #6b7280; }
        .lp-brow .lp-vchips { padding: 0 7px 8px; }
        /* Desktop stage: a smaller title and tighter gaps, so the cars get the height. */
        .lp-desk .lp-bud { gap: 8px; padding: 12px 14px; }
        .lp-desk .lp-bud .lp-name { font-size: 26px; }
        .lp-desk .lp-bud .lp-work { font-size: 15px; line-height: 1.4; }
        .lp-desk .lp-bud .lp-bkind .lp-chip { min-height: 30px; font-size: 14px; }
        .lp-desk .lp-bcols { padding-top: 4px; }
        .lp-desk .lp-bud .lp-note { margin: 0; }
        /* Budget > Viewer (REVEAL-1): the seller's name + queue row, then one answer.
           Ink hero, the accent only on the big monthly and the best ladder step. */
        .lp-bview { flex: none; display: flex; gap: 3px; padding: 3px; border-radius: 10px; background: #F4F3F1; }
        .lp-bview .lp-chip { min-height: 30px; padding: 2px 10px; border: none; font-size: 13px; white-space: nowrap; }
        /* Phone: the settings line keeps its full width, the view switch goes under it. */
        .lp:not(.lp-desk) .lp-bud .lp-bsetrow { flex-wrap: wrap; gap: 6px; }
        .lp:not(.lp-desk) .lp-bud .lp-bsetrow > .lp-bsetline { flex: 1 1 100%; }
        .lp:not(.lp-desk) .lp-bview { flex: 1 1 100%; }
        .lp:not(.lp-desk) .lp-bview .lp-chip { flex: 1; }
        .lp-rv { display: flex; flex-direction: column; gap: 8px; padding-top: 8px; }
        .lp-rv-who { display: flex; align-items: center; gap: 8px; min-width: 0; }
        .lp-rv-name { flex: 1; min-width: 0; height: 44px; padding: 0 12px; border: 2px solid #0f1115; border-radius: 10px; background: #fff; font: inherit; font-size: clamp(18px, 5.4cqw, 24px); font-weight: 800; color: #0f1115; }
        .lp-rv-name:focus { outline: none; border-color: var(--lp-a); }
        .lp-rv-q { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; font-size: 13px; }
        .lp-rv-ql { color: #6b7280; font-weight: 700; }
        .lp-rv-chip { padding: 3px 9px; border-radius: 999px; background: #F4F3F1; color: #111827; font-weight: 700; }
        .lp-rv-add { display: flex; gap: 6px; flex: 1 1 200px; min-width: 0; margin: 0 0 0 auto; }
        .lp-rv-add input { flex: 1; min-width: 0; height: 34px; padding: 0 10px; border: 1.5px solid #E5E7EB; border-radius: 8px; background: #fff; font: inherit; font-size: 14px; color: #0f1115; }
        .lp-rv-add input:focus { outline: none; border-color: var(--lp-a); }
        .lp-rv-add button { flex: none; height: 34px; padding: 0 12px; border: 1.5px solid #0f1115; border-radius: 999px; background: #fff; color: #0f1115; font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; }
        .lp-rv-hero { display: flex; align-items: stretch; gap: 12px; width: 100%; padding: 12px; border: none; border-radius: 14px; background: #0f1115; color: #fff; font: inherit; text-align: left; cursor: pointer; }
        .lp-rv-hero:disabled { cursor: default; }
        .lp-rv-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 5px; }
        .lp-rv-txt > small { font-size: clamp(11px, 3.2cqw, 14px); font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: #d1d5db; }
        .lp-rv-txt > b { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: clamp(20px, 6.4cqw, 32px); font-weight: 800; line-height: 1.12; }
        .lp-rv-m { align-self: flex-start; padding: 2px 12px; border-radius: 10px; background: var(--lp-a); color: #fff; font-size: clamp(24px, 7.4cqw, 38px); font-weight: 800; line-height: 1.2; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .lp-rv-m small { font-size: 13px; font-weight: 600; opacity: .9; }
        .lp-bimg.lp-rv-img { flex: 0 0 clamp(112px, 32cqw, 190px); min-height: clamp(88px, 24cqw, 120px); }
        .lp-rv-next { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 44px; padding: 6px 10px; border: 1.5px solid #E5E7EB; border-radius: 12px; background: #FBF8F1; color: #0f1115; font: inherit; text-align: left; cursor: pointer; }
        .lp-rv-tag { flex: none; padding: 2px 8px; border-radius: 999px; background: var(--st-bg); color: var(--st); font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
        .lp-rv-nn { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 700; }
        .lp-rv-fix { flex: none; font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .lp-rv-lad { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; }
        .lp-rv-step { display: flex; align-items: center; gap: 4px; min-width: 0; padding: 5px 6px; border: 1.5px solid #E5E7EB; border-radius: 8px; background: #fff; color: #6b7280; font-size: 12px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lp-rv-step i { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--st); }
        .lp-rv-step b { color: #111827; font-variant-numeric: tabular-nums; }
        .lp-rv-step.lp-s-fit { background: #0f1115; border-color: #0f1115; color: #fff; }
        .lp-rv-step.lp-s-fit b { color: #fff; }
        .lp-rv-step.lp-rv-best { background: var(--lp-a); border-color: var(--lp-a); }
        .lp-rv-step.lp-rv-best i { background: #fff; }
        .lp-desk .lp-rv-hero { padding: 14px 16px; }

        /* Top bar + nav: ink for what is picked, never the accent. */
        .lp-top > .lp-seg { min-width: 0; background: #fff; border: 1px solid #E5E7EB; }
        .lp-brand { flex: 1 1 auto; min-width: 0; text-align: center; font-size: 17px; font-weight: 800; letter-spacing: .04em; color: #0f1115; white-space: nowrap; overflow: hidden; text-overflow: clip; }
        .lp:not(.lp-desk) .lp-brand { display: none; }
        /* Look switch in the empty middle of the desktop bar; the phone's bar is full (Adjust has it). */
        .lp-look { display: none; flex: none; height: 36px; padding: 0 12px; border-radius: 10px; border: 1px solid #E5E7EB; background: #fff; color: #111827; font: 700 13px/1 var(--xd-font-body); align-items: center; gap: 7px; cursor: pointer; white-space: nowrap; }
        .lp.lp-desk .lp-look { display: inline-flex; }
        .lp-top > .lp-seg button { flex: 1 1 auto; padding: 0 8px; font-size: 13px; }
        .lp-top > .lp-seg button[aria-pressed="true"] { background: #0f1115; color: #fff; box-shadow: none; }
        .lp-tools { display: flex; gap: 8px; flex-shrink: 0; }
        /* Three mode labels + four buttons must share one row on a 360px phone
           (BM "Dokumen" is the longest label), so the bar tightens there. */
        @container (max-width: 400px) {
          .lp-top { padding: 8px; gap: 6px; }
          .lp-tools { gap: 4px; }
          /* Five buttons with the Live QR one (LIVE-QR): a little narrower still. */
          .lp-top .lp-iconbtn { width: 34px; height: 36px; }
          .lp-top > .lp-seg { padding: 3px; gap: 2px; }
          .lp-top > .lp-seg button { padding: 0 6px; font-size: 12px; }
        }
        .lp-nav { display: flex; gap: 10px; padding: 10px 12px calc(10px + env(safe-area-inset-bottom)); background: #EEEDEA; border-top: 1px solid rgba(33,31,30,.08); flex-shrink: 0; }
        .lp-navbtn { flex: 1; height: 48px; border-radius: 12px; border: 1px solid #E5E7EB; background: #fff; color: #111827; font-size: 16px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer; font-family: inherit; font-variant-numeric: tabular-nums; }
        .lp-navbtn.lp-next { background: #0f1115; border-color: transparent; color: #fff; }
        .lp-navbtn.lp-navlist { flex: 0 0 56px; }
        .lp-navbtn.lp-navlead { position: relative; }
        .lp-rv-save { flex: none; display: inline-flex; align-items: center; justify-content: center; padding: 0 12px; }
        .lp-navn { position: absolute; top: -6px; right: -6px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: var(--lp-a); color: #fff; font-size: 12px; font-weight: 800; line-height: 20px; text-align: center; }
        .lp-lead-sum { margin: 0 0 6px !important; color: #0f1115 !important; font-weight: 700; }
        .lp-lead-tip { margin: 0 0 14px !important; font-size: 13px !important; }
        .lp-confirm-btns button:disabled { opacity: .5; cursor: default; }
        .lp-lq-text { width: 100%; box-sizing: border-box; margin: 0 0 12px; padding: 10px; border: 1.5px solid #d1d5db; border-radius: 10px; font: inherit; font-size: 13px; color: #0f1115; background: #fff; resize: none; }
        .lp-lq-hint { position: absolute; right: 12px; bottom: 84px; z-index: 5; width: min(280px, calc(100% - 24px)); display: flex; flex-direction: column; gap: 6px; padding: 14px 14px 12px; border: 1.5px solid #dc2626; border-radius: 14px; background: #fff; color: #0f1115; box-shadow: 0 10px 28px rgba(0,0,0,.18); }
        .lp-lq-hint b { font-size: 16px; font-weight: 800; padding-right: 26px; }
        .lp-lq-hint span { font-size: 13px; line-height: 1.45; color: #4b5563; }
        .lp-lq-x { position: absolute; top: 8px; right: 8px; width: 30px; height: 30px; display: grid; place-items: center; border: none; background: none; color: #4b5563; cursor: pointer; }
        .lp-lq-try { align-self: flex-start; height: 36px; padding: 0 14px; border: none; border-radius: 10px; background: var(--lp-a); color: #fff; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
        .lp-saved { gap: 8px; }
        .lp-saved-row { display: flex; flex-direction: column; gap: 6px; padding: 10px 0; border-top: 1px solid #EEEDEA; }
        .lp-tile.lp-saved .lp-saved-row b { font-size: 18px; line-height: 1.2; }
        .lp-saved-btns { display: flex; flex-wrap: wrap; gap: 8px; }
        .lp-saved-btns .lp-copy { margin-top: 0; height: 36px; font-size: 13px; text-decoration: none; display: inline-flex; align-items: center; }
        .lp-saved-btns .lp-copy-ghost { background: #fff; color: #0f1115; border: 1.5px solid #0f1115; }
        .lp-saved-msg { width: 100%; min-height: 128px; padding: 8px; border: 1.5px solid #d1d5db; border-radius: 8px; font: inherit; font-size: 13px; }
        /* Jump to a car: a sheet over the stage that closes after a pick (a computer sets it at the right). */
        .lp-pickwrap { position: absolute; inset: 0; z-index: 6; display: flex; align-items: flex-end; background: rgba(15,17,21,.35); }
        .lp-picksheet { width: 100%; max-height: 78%; display: flex; flex-direction: column; background: #fff; border-radius: 18px 18px 0 0; box-shadow: 0 -10px 40px rgba(0,0,0,.18); padding-bottom: env(safe-area-inset-bottom); animation: lp-sheet-up .3s cubic-bezier(.22,1,.36,1) both; }
        @keyframes lp-sheet-up { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
        .lp-pick-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 14px 14px 8px; }
        .lp-pick-h b { font-size: 15px; font-weight: 700; color: #111827; }
        .lp-pick-h span { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #6b7280; white-space: nowrap; }
        .lp-pick-q { display: flex; align-items: center; gap: 8px; margin: 0 12px 8px; padding: 0 10px; height: 42px; border-radius: 10px; background: #F4F3F1; color: #6b7280; }
        .lp-pick-q input { flex: 1; min-width: 0; border: none; background: none; outline: none; font-family: inherit; color: #111827; }
        .lp-pick-list { flex: 1; min-height: 0; overflow-y: auto; padding: 0 8px 8px; display: flex; flex-direction: column; gap: 2px; }
        .lp-pick-row { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 50px; padding: 6px 8px; border: none; border-radius: 10px; background: none; color: #111827; font: inherit; text-align: left; cursor: pointer; }
        .lp-pick-row:hover { background: #F4F3F1; }
        .lp-pick-row[aria-current="true"] { background: rgba(var(--lp-rgb), .08); box-shadow: inset 0 0 0 1.5px var(--lp-a); }
        .lp-pick-row[aria-current="true"] .lp-badge { background: var(--lp-a); color: #fff; }
        .lp-pick-img { position: relative; width: 48px; height: 34px; flex-shrink: 0; border-radius: 6px; overflow: hidden; background: #E9E7E3; }
        .lp-pick-img img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        .lp-pick-name { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; line-height: 1.25; }
        .lp-pick-name b { font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .lp-pick-name small { font-size: 12px; color: #6b7280; }
        .lp-bgrp + .lp-bgrp { border-top: 1px solid rgba(33,31,30,.06); }
        .lp-brand-h { display: flex; align-items: center; gap: 2px; padding: 4px 0; }
        .lp-brand-t { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 4px; border: none; border-radius: 10px; background: none; color: #111827; font: inherit; text-align: left; cursor: pointer; }
        .lp-brand-t:hover { background: #F4F3F1; }
        .lp-brand-t b { font-size: 14px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .lp-brand-t small { font-size: 12px; color: #6b7280; font-variant-numeric: tabular-nums; }
        .lp-brand-cv { flex-shrink: 0; color: #6b7280; transition: transform .15s ease; }
        .lp-brand-t[aria-expanded="true"] .lp-brand-cv { transform: rotate(90deg); }
        .lp-brand-mv { width: 30px; height: 34px; flex-shrink: 0; display: grid; place-items: center; border: none; border-radius: 8px; background: #F4F3F1; color: #111827; cursor: pointer; }
        .lp-brand-mv:hover:not(:disabled) { background: #E9E7E3; }
        .lp-brand-mv:disabled { opacity: .3; cursor: default; }
        .lp-brand-rows { display: flex; flex-direction: column; gap: 2px; padding: 0 0 6px; }
        .lp-pick-acts { display: inline-flex; align-items: center; gap: 6px; }
        .lp-pick-btn { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 10px; border: none; border-radius: 8px; background: #F4F3F1; color: #111827; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; }
        .lp-pick-btn[aria-pressed="true"] { background: #111827; color: #fff; }
        .lp-pick-hint { margin: 0 14px 8px; font-size: 12px; line-height: 1.4; color: #6b7280; }
        .lp-pick-focus { display: flex; align-items: center; gap: 6px; margin: 0 12px 8px; padding: 7px 10px; border: none; border-radius: 10px; background: #F4F3F1; color: #374151; font: inherit; font-size: 12px; text-align: left; cursor: pointer; }
        .lp-pick-focus span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .lp-pick-focus b { color: #111827; white-space: nowrap; }
        .lp-pick-arr { cursor: default; gap: 6px; padding: 4px 4px 4px 8px; min-height: 44px; }
        .lp-pick-arr .lp-brand-mv { width: 28px; }
        .lp-pick-h { flex-wrap: wrap; row-gap: 6px; }
        .lp-pick-h > b { flex: 1 1 auto; }
        .lp-pick-arr:hover { background: none; }
        .lp-bgrp-off .lp-brand-t b, .lp-bgrp-off .lp-brand-rows { opacity: .45; }
        .lp-brand-mv[aria-pressed="false"] { color: #9ca3af; }
        .lp-pick-none { margin: 12px 8px; font-size: 14px; color: #6b7280; }
        .lp-pick-f { margin: 0; padding: 10px 14px; border-top: 1px solid rgba(33,31,30,.08); font-size: 12px; line-height: 1.4; color: #6b7280; }
        .lp-pick-f b { color: #111827; font-size: 14px; }
        .lp-report { flex: 1; min-height: 0; overflow-y: auto; padding: 24px 16px; display: flex; flex-direction: column; gap: 16px; }
        .lp-report h2 { font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: 40px; line-height: 1; letter-spacing: .015em; color: #0f1115; margin: 0; }
        .lp-tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .lp-tile { padding: 16px; }
        .lp-tile b { display: block; font-size: 32px; font-weight: 800; color: #0f1115; font-variant-numeric: tabular-nums; line-height: 1.1; }
        .lp-tile span { display: block; font-size: 13px; color: #4b5563; margin-top: 4px; }
        .lp-copy-a { display: inline-flex; align-items: center; justify-content: center; text-decoration: none; align-self: flex-start; }
        .lp-adjtitle { flex: 1; font-size: 15px; font-weight: 700; color: #111827; }
        .lp-basicnote { margin-top: 10px; }
        .lp-copy { margin-top: 12px; height: 40px; padding: 0 16px; border: none; border-radius: 10px; background: #0f1115; color: #fff; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }

        /* ===== LIVE-CLASSIC-2 (owner's mockup "1-phones-dark-and-light", 2026-12-24) =====
           The Classic stage, dark (default) or light (Adjust > Look). Raised chips, two panels
           (the monthly, the working), the seller's colour on the #N, the picks and the total,
           and a soft glow of it behind the car. Budget and Docs keep their white cards. */
        .lp-cl-dark { --c-ink: #F3F4F6; --c-mute: #9CA3AF; --c-bg1: #31343B; --c-bg2: #1B1D21; --c-panel: rgba(16,18,22,.42); --c-pline: rgba(255,255,255,.07);
          --c-chip1: #3B3E45; --c-chip2: #2D3036; --c-chipline: rgba(255,255,255,.08); --c-chipsh: 0 2px 5px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.05);
          --c-tag: #4B4F58; --c-well: rgba(0,0,0,.28); --c-rule: rgba(255,255,255,.13); --c-glow: .30; --c-ring: rgba(255,255,255,.35); }
        .lp-cl-light { --c-ink: #15171C; --c-mute: #6B7280; --c-bg1: #F8F8FA; --c-bg2: #E5E6EA; --c-panel: rgba(225,228,234,.62); --c-pline: rgba(255,255,255,.95);
          --c-chip1: #FFFFFF; --c-chip2: #F8F8FA; --c-chipline: rgba(17,24,39,.05); --c-chipsh: 0 2px 6px rgba(30,35,60,.10), inset 0 1px 0 #fff;
          --c-tag: #E1E3E8; --c-well: #E7E8EC; --c-rule: rgba(17,24,39,.12); --c-glow: .20; --c-ring: rgba(17,24,39,.18); }
        .lp.lp-cl { background: var(--c-bg2); color: var(--c-ink); }
        .lp.lp-cl .lp-stage { background: radial-gradient(90% 42% at 88% 14%, rgba(var(--lp-rgb), var(--c-glow)) 0%, rgba(var(--lp-rgb), 0) 70%), linear-gradient(180deg, var(--c-bg1) 0%, var(--c-bg2) 100%); }
        .lp.lp-cl.lp-desk .lp-stage { background: radial-gradient(50% 45% at 22% 32%, rgba(var(--lp-rgb), var(--c-glow)) 0%, rgba(var(--lp-rgb), 0) 70%), linear-gradient(180deg, var(--c-bg1) 0%, var(--c-bg2) 100%); }
        /* Top bar: no strip, the tabs in a well, round raised buttons. */
        .lp.lp-cl .lp-top { background: transparent; border-bottom: none; padding: 10px 14px 4px; gap: 6px; }
        .lp.lp-cl .lp-top > .lp-seg { background: var(--c-well); border: 1px solid var(--c-chipline); border-radius: 12px; padding: 3px; gap: 2px; }
        .lp.lp-cl .lp-top > .lp-seg button { position: relative; height: 27px; padding: 0 7px; border-radius: 9px; color: var(--c-mute); font-size: 10.5px; font-weight: 600; }
        .lp.lp-cl .lp-top > .lp-seg button[aria-pressed="true"] { background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); color: var(--c-ink); box-shadow: var(--c-chipsh); font-weight: 700; }
        .lp.lp-cl .lp-top > .lp-seg button[aria-pressed="true"]::after { content: ''; position: absolute; left: 50%; bottom: 2px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--lp-a); }
        .lp.lp-cl .lp-tools { gap: 5px; }
        .lp.lp-cl .lp-iconbtn { width: 30px; height: 30px; border-radius: 10px; background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1px solid var(--c-chipline); color: var(--c-ink); box-shadow: var(--c-chipsh); }
        .lp.lp-cl .lp-iconbtn svg { width: 15px; height: 15px; }
        .lp.lp-cl .lp-iconbtn[aria-pressed="true"] { background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); color: var(--lp-a); border-color: var(--c-chipline); }
        .lp.lp-cl .lp-lang { font-size: 11px; font-weight: 800; }
        .lp.lp-cl .lp-brand { color: var(--lp-a); font-size: 17px; }
        .lp.lp-cl .lp-look { height: 32px; padding: 0 12px; border-radius: 10px; background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1px solid var(--c-chipline); color: var(--c-ink); box-shadow: var(--c-chipsh); font-size: 11px; }
        .lp.lp-cl .lp-look svg { display: none; }
        .lp.lp-cl .lp-body { padding: 6px 14px 4px; }
        .lp.lp-cl .lp-count { color: var(--c-mute); }

        /* The Cars card: no card, the stage is the surface. Phone: one column. */
        .lp.lp-cl .lp-sheet.lc { background: transparent; border: none; box-shadow: none; border-radius: 0; padding: 0; display: flex; flex-direction: column; gap: 7px; color: var(--c-ink); }
        .lc-l, .lc-r { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
        .lc-head { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .lp.lp-cl .lc-num { font-family: inherit; font-size: 15px; font-weight: 800; letter-spacing: 0; padding: 8px 8px; border-radius: 9px; box-shadow: 0 3px 10px rgba(var(--lp-rgb), .45); }
        .lc-tt { min-width: 0; }
        .lc-name { margin: 0; font-size: 18px; font-weight: 600; line-height: 1.15; color: var(--c-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lc-spec { margin: 2px 0 0; display: flex; align-items: center; gap: 3px; font-size: 11px; color: var(--c-mute); white-space: nowrap; }
        .lc-i { display: inline-flex; align-items: center; padding: 0 2px; border: none; background: none; color: var(--c-mute); cursor: pointer; font: inherit; }
        .lc-i[aria-pressed="true"], .lc-i[aria-expanded="true"] { color: var(--lp-a); }
        .lc-cmp { flex-shrink: 0; margin-left: 4px; padding: 2px 8px; border: 1.5px solid var(--lp-a); border-radius: 8px; background: none; color: inherit; font: inherit; font-weight: 700; cursor: pointer; }
        .lc-cta { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin: 2px 0 0; min-width: 0; }
        .lc-cta b { min-width: 0; font-size: 12.5px; font-weight: 700; color: var(--c-ink); overflow-wrap: anywhere; }
        .lc-cta span { flex-shrink: 0; font-size: 10px; color: var(--c-mute); }

        /* The photo straight on the stage: no frame. */
        .lp.lp-cl .lc-photo { background: transparent; box-shadow: none; border-radius: 0; overflow: visible; aspect-ratio: 337 / 158; }
        .lp.lp-cl .lc-photo img { padding: 0; }
        .lp.lp-cl .lc-photo .lp-fit { width: min(calc(98cqw * var(--car-k, 1)), calc(96cqh * var(--car-ar))); }
        .lc-half { position: absolute; top: 0; bottom: 0; width: 50%; background: none; border: none; cursor: pointer; }
        .lc-nophoto { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: var(--c-mute); font-size: 13px; }
        .lp.lp-cl .lc-dots { bottom: -6px; gap: 3px; }
        .lp.lp-cl .lc-dots span { width: 4px; height: 4px; background: var(--c-mute); opacity: .55; box-shadow: none; }
        .lp.lp-cl .lc-dots span[data-on="1"] { background: var(--lp-a); opacity: 1; }
        .lp.lp-cl .lc .lc-round { top: 2px; right: 0; left: auto; width: 28px; height: 28px; border-radius: 9px; background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1px solid var(--c-chipline); color: var(--c-ink); box-shadow: var(--c-chipsh); }
        .lp.lp-cl .lc-extras { display: flex; border-radius: 10px; }

        /* Raised chips: variants, tenures, deposit, NCD. The pick takes the seller's colour. */
        .lp.lp-cl .lc .lc-chip, .lp.lp-cl .lc .lp-chip { display: inline-flex; align-items: center; justify-content: center; gap: 4px; width: auto; min-width: 0; min-height: 28px; padding: 0 6px; border-radius: 9px;
          background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1px solid var(--c-chipline); box-shadow: var(--c-chipsh); color: var(--c-ink);
          font: inherit; font-size: 11.5px; font-weight: 600; line-height: 1.1; cursor: pointer; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .lp.lp-cl .lc .lc-chip[aria-pressed="true"], .lp.lp-cl .lc .lp-chip[aria-pressed="true"] { background: linear-gradient(180deg, rgba(255,255,255,.16), rgba(255,255,255,0) 60%), var(--lp-a); border-color: transparent; color: #fff; box-shadow: 0 3px 10px rgba(var(--lp-rgb), .45); }
        .lp.lp-cl .lc .lp-chip svg { width: 11px; height: 11px; opacity: .7; }
        .lp.lp-cl .lc .lp-chip-edit { border: 1.5px solid var(--lp-a); cursor: text; }
        .lp.lp-cl .lc .lp-chip-edit span { color: var(--c-mute); font-size: 10px; }
        .lp.lp-cl .lc .lp-chip-edit input { color: var(--c-ink); background: transparent; border: none; outline: none; width: 100%; padding: 0; }
        .lc-pick { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 8px; min-width: 0; }
        .lc-vars { display: flex; flex-shrink: 0; gap: 6px; }
        .lp.lp-cl .lc .lc-vars .lc-chip { min-width: 36px; min-height: 24px; padding: 0 10px; font-size: 10.5px; color: var(--c-mute); }
        .lp.lp-cl .lc .lc-vars .lc-chip[aria-pressed="true"] { color: #fff; }
        .lc-pal { display: flex; align-items: center; gap: 7px; min-width: 0; margin-left: auto; }
        .lc-pal-lbl { min-width: 0; font-size: 10px; color: var(--c-mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lc-pal-name { flex-basis: 100%; margin: 0; font-size: 10.5px; line-height: 1.3; color: var(--c-mute); text-align: right; }
        .lc-pal-name em { font-style: normal; color: var(--c-ink); }
        .lc-dot { flex-shrink: 0; width: 15px; height: 15px; padding: 0; border-radius: 50%; border: 1px solid var(--c-ring); cursor: pointer; }
        .lc-dot[aria-checked="true"] { box-shadow: 0 0 0 2px var(--c-bg1), 0 0 0 3.5px var(--c-ink); }

        /* The monthly's panel: the QR left, the number right. */
        .lc-ans { display: grid; grid-template-columns: minmax(0, 1fr); align-items: center; gap: 12px; min-height: 104px; padding: 7px 14px 7px 8px; border-radius: 14px; background: var(--c-panel); border: 1px solid var(--c-pline); }
        .lc-ans.lc-has-qr { grid-template-columns: 82px minmax(0, 1fr); }
        .lc-ans-n { display: flex; flex-direction: column; align-items: safe flex-end; min-width: 0; text-align: right; container-type: inline-size; }
        .lc-lbl, .lc-for { margin: 0; font-size: 12.5px; font-weight: 500; color: var(--c-ink); opacity: .88; }
        /* The big monthly is sized to the width beside the QR, never wider (owner, 2026-12-25: the QR
           covered "RM" on his Android phone). --n is the figure's length ("2,300" is 5), so the line
           RM + figure + /bulan fits; RM and /bulan are in em so they shrink with it. If it still runs
           out of room (very large phone text), /bulan wraps under and the line stays clear of the QR. */
        .lp.lp-cl .lc-big { margin: 2px 0 0; display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: baseline; max-width: 100%; color: var(--c-ink); font-size: min(66px, calc(100cqi / (.56 * var(--n, 5) + 1.25))); font-weight: 500; line-height: .9; letter-spacing: -.02em; }
        .lp.lp-cl .lc-big .lp-rm { margin-right: .15em; font-size: .26em; font-weight: 700; color: var(--lp-a); letter-spacing: 0; }
        .lp.lp-cl .lc-big small { margin-left: .12em; font-size: .18em; font-weight: 500; color: var(--c-mute); letter-spacing: 0; }
        .lc-msg { margin: 0; font-size: 15px; font-weight: 700; line-height: 1.35; color: var(--c-ink); }

        .lc-tens { display: grid; gap: 8px; }
        .lp.lp-cl .lc .lc-ten { flex-direction: column; gap: 1px; min-height: 40px; padding: 3px 6px; border-radius: 11px; }
        .lc-ten span { font-size: 9.5px; font-weight: 500; color: var(--c-mute); }
        .lc-ten b { font-size: 14px; font-weight: 700; }
        .lc-ten[aria-pressed="true"] span { color: rgba(255,255,255,.88); }
        .lc-row { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 5px; }
        .lc-tag { display: flex; align-items: center; justify-content: center; min-height: 28px; border-radius: 9px; background: var(--c-tag); color: var(--c-ink); font-size: 10.5px; font-weight: 700; }
        .lp.lp-cl .lc .lc-ncd .lp-chip { font-size: 10.5px; padding: 0 2px; }

        /* The working: one table, label | sign | figure. Underlined figures are typed in place. */
        .lc-brk { position: relative; padding: 6px 14px; border-radius: 14px; background: var(--c-panel); border: 1px solid var(--c-pline); }
        .lc-brk table { width: 100%; border-collapse: collapse; font-size: 11px; line-height: 1.3; font-variant-numeric: tabular-nums; }
        .lc-brk td { padding: 1px 0; color: var(--c-mute); white-space: nowrap; }
        .lc-brk td:first-child { width: 100%; white-space: normal; }
        .lc-brk td.lc-op { padding: 0 14px 0 8px; text-align: right; font-size: 9.5px; }
        .lc-brk td:last-child:not(:first-child) { min-width: 52px; text-align: right; color: var(--c-ink); font-weight: 600; }
        .lc-brk u { text-decoration: underline; text-decoration-color: var(--lp-a); text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
        .lc-brk .lp-tap { cursor: pointer; }
        .lc-brk tr.lc-loan td { padding-top: 3px; border-top: 1px solid var(--c-rule); color: var(--c-ink); font-weight: 700; }
        .lc-brk tr.lc-loan td.lc-op { font-weight: 500; color: var(--c-mute); }
        .lc-brk tr.lc-total td:first-child { color: var(--c-ink); font-weight: 700; }
        .lc-brk tr.lc-total td:last-child { color: var(--lp-a); font-weight: 800; }
        .lc-rate { cursor: pointer; }
        .lc-brk .lc-i { vertical-align: -2px; margin-left: 2px; }
        .lp.lp-cl .lc-brk .lp-cellin { height: 1.6em; padding: 0 4px; background: var(--c-chip1); color: var(--c-ink); }
        .lp.lp-cl .lc-brk .lc-ratein { display: inline-block; width: 4.2em; text-align: center; }

        .lc-foot { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; row-gap: 3px; align-items: center; font-size: 10px; }
        .lc-foot > p { margin: 0; }
        .lc-wide { grid-column: 1 / -1; }
        .lc-sal { grid-column: 1; display: flex; align-items: center; gap: 4px; font-weight: 700; color: var(--c-ink); }
        .lc-bank { grid-column: 2; color: var(--c-mute); text-align: right; }
        .lc-dk { display: none; }
        .lc-offer { grid-column: 1; min-width: 0; color: var(--c-ink); overflow-wrap: anywhere; }
        .lc-offer b { margin-right: 8px; color: var(--lp-a); font-weight: 700; }
        .lc-contact { grid-column: 2; text-align: right; white-space: nowrap; }
        .lc-contact b { margin-right: 6px; color: var(--c-ink); font-weight: 700; }
        .lc-contact span { color: var(--lp-a); font-size: 12px; font-weight: 800; letter-spacing: .02em; }
        .lp.lp-cl .lc-note { margin: 0; font-size: 10px; line-height: 1.4; color: var(--c-mute); }
        .lp.lp-cl .lc-foot .lp-warn { font-size: 11px; }

        /* Bottom bar: back left, next right in the seller's colour, the round tools between. */
        .lp.lp-cl .lp-nav { background: transparent; border-top: none; padding: 4px 14px calc(12px + env(safe-area-inset-bottom)); gap: 10px; }
        .lp.lp-cl .lp-navbtn { flex: 0 0 90px; height: 42px; border-radius: 13px; background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1px solid var(--c-chipline); color: var(--c-ink); box-shadow: var(--c-chipsh); font-size: 14px; font-weight: 700; }
        .lp.lp-cl .lp-navbtn svg { width: 17px; height: 17px; }
        .lp.lp-cl .lp-navbtn.lp-navlist { flex: 0 0 52px; }
        .lp.lp-cl .lp-nav > .lp-navbtn:first-child { margin-right: auto; }
        .lp.lp-cl .lp-navbtn.lp-next { margin-left: auto; background: linear-gradient(180deg, rgba(255,255,255,.16), rgba(255,255,255,0) 60%), var(--lp-a); border-color: transparent; color: #fff; box-shadow: 0 4px 14px rgba(var(--lp-rgb), .45); }
        .lp.lp-cl .lp-navn { top: -7px; right: -5px; min-width: 16px; height: 16px; padding: 0 4px; font-size: 10px; line-height: 16px; }

        /* The car screen's groups and the contact card. Where a computer puts them: ClassicDesk.jsx. */
        .lc-top, .lc-m { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
        .lc-side { display: flex; flex-direction: column; align-items: center; gap: 10px; min-width: 0; }
        .lc-who { display: flex; flex-direction: column; align-items: center; gap: 2px; width: 100%; min-width: 0; text-align: center; color: var(--c-ink); }
        .lc-who .ph { width: 54px; height: 54px; margin-bottom: 3px; border-radius: 34%; overflow: hidden; border: 2px solid var(--lp-a); display: grid; place-items: center; }
        .lc-who .ph img { width: 100%; height: 100%; object-fit: cover; }
        .lc-who .ph i { font-style: normal; font-size: 22px; font-weight: 800; }
        .lc-who small { font-size: 9px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--c-mute); }
        .lc-who b { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px; font-weight: 700; }
        .lc-who .no { font-size: 14px; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .lp.lp-cl.lp-desk .lp-top { padding: 10px 18px 4px; gap: 10px; }
        .lp.lp-cl.lp-desk .lp-top > .lp-seg button { height: 34px; padding: 0 18px; font-size: 14px; }
        .lp.lp-cl.lp-desk .lp-iconbtn { width: 38px; height: 38px; }
        .lp.lp-cl.lp-desk .lp-iconbtn svg { width: 18px; height: 18px; }
        .lp.lp-cl.lp-desk .lp-lang { font-size: 14px; }
        .lp.lp-cl.lp-desk .lp-look { height: 38px; font-size: 13px; }
        .lp.lp-cl.lp-desk .lp-brand { font-size: 22px; }
        .lp-desk .lp-fit { flex: 1 0 auto; }
        .lp-desk .lc-tt { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; column-gap: 12px; }
        .lp-desk .lc-name { font-size: 28px; font-weight: 700; }
        .lp-desk .lc-spec { font-size: 14px; }
        .lp.lp-cl.lp-desk .lc-num { font-size: 22px; padding: 9px 11px; }
        .lp-desk .lc-cta { justify-content: center; margin: 0; }
        .lp-desk .lc-cta b { font-size: 17px; }
        .lp-desk .lc-cta span { font-size: 13px; }
        .lp.lp-cl.lp-desk .lc-photo { flex: 1 1 0; min-height: 190px; aspect-ratio: auto; }
        .lp-desk .xg-classic { min-height: 70px; }
        .lp-desk .xg-classic .xg-h { font-size: 15px; }
        .lp-desk .xg-classic li { font-size: 11.5px; }
        .lp-desk .lc-pick { justify-content: center; gap: 10px; }
        .lp-desk .lc-vars { flex-wrap: wrap; justify-content: center; flex-shrink: 1; min-width: 0; max-width: 100%; }
        .lp.lp-cl.lp-desk .lc .lc-vars .lc-chip { min-height: 34px; padding: 0 12px; font-size: 13.5px; }
        .lp-desk .lc-pal { margin: 0; justify-content: center; gap: 10px; }
        .lp-desk .lc-dot { width: 24px; height: 24px; }
        .lp-desk .lc-pal-lbl { font-size: 13px; }
        .lp-desk .lc-pal-name { text-align: center; font-size: 13px; }
        .lp-desk .lc-ans { min-height: 216px; padding: 10px 14px 10px 10px; }
        .lp-desk .lc-ans.lc-has-qr { grid-template-columns: 118px minmax(0, 1fr); }
        .lp-desk .lc-ans-n { align-items: center; text-align: center; }
        .lp-desk .lc-lbl, .lp-desk .lc-for { font-size: 16px; }
        .lp.lp-cl.lp-desk .lc-big { justify-content: center; font-size: min(100px, calc(100cqi / (.56 * var(--n, 5) + 1.25))); margin: 10px 0 12px; font-weight: 600; }
        .lp.lp-cl.lp-desk .lc-big small { font-size: .17em; }
        .lp-desk .lc-msg { font-size: 19px; }
        .lp-desk .lc-tens { gap: 9px; }
        .lp.lp-cl.lp-desk .lc .lc-ten { min-height: 66px; border-radius: 12px; align-items: center; }
        .lp-desk .lc-ten span { font-size: 13px; }
        .lp-desk .lc-ten b { font-size: 22px; }
        .lp.lp-cl.lp-desk .lc .lc-row .lp-chip, .lp-desk .lc-tag { min-height: 42px; font-size: 14.5px; }
        .lp-desk .lc-tag { font-size: 12.5px; }
        .lp.lp-cl.lp-desk .lc .lc-ncd .lp-chip { font-size: 14px; }
        .lp-desk .lc-row { gap: 5px; }
        .lp-desk .lc-dep { grid-auto-columns: minmax(0, 1fr); }
        .lp-desk .lc-brk { padding: 12px 16px; }
        .lp-desk .lc-brk table { font-size: 16px; }
        .lp-desk .lc-brk td { padding: 7px 0; }
        .lp-desk .lc-brk td.lc-op { padding: 7px 10px 7px 8px; font-size: 12px; }
        .lp-desk .lc-brk td:last-child:not(:first-child) { font-size: 19px; font-weight: 700; }
        .lp-desk .lc-brk tr.lc-loan td { border-top: 1px solid var(--c-rule); }
        .lp-desk .lc-brk tr.lc-total td:last-child { font-size: 24px; }
        .lp-desk .lc-brk .lc-i svg { width: 15px; height: 15px; }
        .lp-desk .lc-foot { font-size: 13px; row-gap: 5px; }
        .lp-desk .lc-sal, .lp-desk .lc-bank, .lp-desk .lc-offer { grid-column: 1 / -1; text-align: left; }
        .lp-desk .lc-sal { justify-content: space-between; }
        .lp-desk .lc-ph { display: none; }
        .lp-desk .lc-dk { display: inline; }
        .lp.lp-cl.lp-desk .lc-note { font-size: 12px; }
        .lp.lp-cl.lp-desk .lp-navbtn { flex-basis: 110px; height: 46px; font-size: 17px; }

        /* ── Classic Budget and Documents in the same look as the Cars card (owner, 2026-12-31). ── */
        .lp.lp-cl .lp-bud, .lp.lp-cl .lp-docs { background: transparent; border: none; box-shadow: none; padding: 4px 0; color: var(--c-ink); }
        .lp.lp-cl .lp-bud .lp-name, .lp.lp-cl .lp-docs .lp-name { color: var(--c-ink); }
        .lp.lp-cl .lp-bud .lp-cta { background: transparent; border: 1.5px solid var(--lp-a); border-radius: 10px; color: var(--c-ink); }
        .lp.lp-cl .lp-bud .lp-chip, .lp.lp-cl .lp-docs .lp-chip { background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1px solid var(--c-chipline); border-radius: 10px; color: var(--c-ink); box-shadow: var(--c-chipsh); }
        .lp.lp-cl .lp-bud .lp-chip[aria-pressed="true"], .lp.lp-cl .lp-docs .lp-chip[aria-pressed="true"] { background: var(--lp-a); border-color: transparent; color: #fff; box-shadow: 0 3px 10px rgba(var(--lp-rgb), .45); }
        .lp.lp-cl .lp-bsum > .lp-bkind, .lp.lp-cl .lp-bview { background: var(--c-well); }
        .lp.lp-cl .lp-money, .lp.lp-cl .lp-bsum > .lp-money, .lp.lp-cl .lp-bsum > .lp-money-sm { background: var(--c-panel); border: 1.5px solid var(--c-pline); border-radius: 14px; }
        .lp.lp-cl .lp-money:focus-within { border-color: var(--lp-a); }
        .lp.lp-cl .lp-money input, .lp.lp-cl .lp-money.lp-money-sm input { color: var(--c-ink); background: transparent; }
        .lp.lp-cl .lp-money input::placeholder { color: var(--c-mute); }
        .lp.lp-cl .lp-money-sm small, .lp.lp-cl .lp-money-sm .lp-money-in > span { color: var(--c-mute); }
        .lp.lp-cl .lp-bop { color: var(--c-mute); }
        .lp.lp-cl .lp-bsetline { background: var(--c-panel); border: 1px solid var(--c-pline); color: var(--c-ink); }
        .lp.lp-cl .lp-bchange, .lp.lp-cl .lp-bmore, .lp.lp-cl .lp-rv-add button { background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1.5px solid var(--lp-a); border-radius: 10px; color: var(--c-ink); }
        .lp.lp-cl .lp-work { color: var(--c-ink); }
        .lp.lp-cl .lp-work em { color: var(--c-mute); }
        .lp.lp-cl .lp-hl { background: transparent; border: 1.5px solid var(--lp-a); color: var(--c-ink); }
        .lp.lp-cl .lp-res { border-top-color: var(--c-rule); }
        .lp.lp-cl .lp-res h3 { color: var(--c-ink); }
        .lp.lp-cl .lp-note, .lp.lp-cl .lp-empty { color: var(--c-mute); }
        .lp.lp-cl .lp-bud .lp-warn { background: var(--c-panel); color: var(--c-ink); }
        .lp.lp-cl .lp-brow, .lp.lp-cl .lp-brow.lp-over { background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1px solid var(--c-chipline); box-shadow: var(--c-chipsh); }
        .lp.lp-cl .lp-brow-main .lp-rn b, .lp.lp-cl .lp-bfoot .lp-m, .lp.lp-cl .lp-bfoot > .lp-fitdep { color: var(--c-ink); }
        .lp.lp-cl .lp-bfoot > span:first-child, .lp.lp-cl .lp-bfoot .lp-m small { color: var(--c-mute); }
        .lp.lp-cl .lp-bfoot > .lp-fitdep { color: var(--c-ink); }
        .lp.lp-cl .lp-bimg { background: var(--c-well); box-shadow: none; }
        .lp.lp-cl .lp-bimg .lp-n { background: var(--lp-a); color: #fff; }
        .lp.lp-cl .lp-vchips button { background: var(--c-well); border: 1px solid var(--c-chipline); color: var(--c-ink); }
        .lp.lp-cl .lp-vchips button[aria-pressed="true"] { background: var(--lp-a); border-color: transparent; color: #fff; }
        .lp.lp-cl .lp-vchips button:disabled { background: transparent; border: 1px dashed var(--c-rule); color: var(--c-mute); }
        .lp.lp-cl .lp-rv-name, .lp.lp-cl .lp-rv-add input { background: var(--c-panel); border-color: var(--c-pline); color: var(--c-ink); }
        .lp.lp-cl .lp-rv-ql { color: var(--c-mute); }
        .lp.lp-cl .lp-rv-chip { background: var(--c-tag); border-radius: 8px; color: var(--c-ink); }
        .lp.lp-cl .lp-rv-hero { background: var(--c-panel); border: 1.5px solid var(--lp-a); color: var(--c-ink); }
        .lp.lp-cl .lp-rv-txt > small { color: var(--c-mute); }
        .lp.lp-cl .lp-rv-next, .lp.lp-cl .lp-rv-step { background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1px solid var(--c-chipline); color: var(--c-ink); }
        .lp.lp-cl .lp-rv-step b { color: var(--c-ink); }
        .lp.lp-cl .lp-rv-step.lp-s-fit { border-color: var(--c-ink); }
        .lp.lp-cl .lp-rv-step.lp-rv-best { background: var(--lp-a); border-color: var(--lp-a); color: #fff; }
        .lp.lp-cl .lp-rv-step.lp-rv-best b { color: #fff; }
        .lp.lp-cl .lp-rv-tag { background: transparent; border: 1px solid var(--st); border-radius: 6px; }
        .lp.lp-cl-dark .lp-s-fit { --st: #4ade80; }
        .lp.lp-cl-dark .lp-s-near { --st: #fbbf24; }
        .lp.lp-cl-dark .lp-s-over { --st: #f87171; }
        .lp.lp-cl .lp-docs li { background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1px solid var(--c-chipline); box-shadow: var(--c-chipsh); color: var(--c-ink); }
        .lp.lp-cl .lp-privacy { background: transparent; border: 1.5px solid var(--lp-a); color: var(--c-ink); }
        /* Budget and Documents on the computer stage: bigger, the same as the Cars card. */
        .lp.lp-cl.lp-desk .lp-bud .lp-chip, .lp.lp-cl.lp-desk .lp-docs .lp-chip { min-height: 40px; font-size: 15px; }
        .lp.lp-cl.lp-desk .lp-bsum > .lp-bkind .lp-chip { min-height: 32px; font-size: 13px; }
        .lp.lp-cl.lp-desk .lp-bsetline { font-size: 15px; }
        .lp.lp-cl.lp-desk .lp-bud .lp-cta { font-size: 15px; }
        .lp.lp-cl.lp-desk .lp-res h3 { font-size: 14px; }
        .lp.lp-cl.lp-desk .lp-brow-main { min-height: 84px; }
        .lp.lp-cl.lp-desk .lp-bimg { flex-basis: 132px; }
        .lp.lp-cl.lp-desk .lp-brow-main .lp-rn b { font-size: 18px; }
        .lp.lp-cl.lp-desk .lp-bfoot > span:first-child { font-size: 14px; }
        .lp.lp-cl.lp-desk .lp-bfoot .lp-m { font-size: 24px; }
        .lp.lp-cl.lp-desk .lp-docs { gap: 16px; padding-top: 14px; }
        .lp.lp-cl.lp-desk .lp-docs .lp-name { font-size: 40px; }
        .lp.lp-cl.lp-desk .lp-docs li { min-height: 76px; font-size: 21px; }
        .lp.lp-cl.lp-desk .lp-privacy { font-size: 18px; }
        .lp.lp-cl.lp-desk .lp-docs .lp-note { font-size: 15px; }

        /* The end-of-Live report in the same look (owner, 2026-12-31: on the dark stage the heading
           could not be read and the cards glared white). Both looks end on this screen. */
        .lp.lp-cl .lp-report h2 { color: var(--c-ink); }
        .lp.lp-cl .lp-report .lp-card { background: var(--c-panel); border: 1px solid var(--c-pline); box-shadow: none; color: var(--c-ink); }
        .lp.lp-cl .lp-report .lp-tile b { color: var(--c-ink); }
        .lp.lp-cl .lp-report .lp-tile span { color: var(--c-ink); opacity: .8; }
        .lp.lp-cl .lp-report .lp-note b { color: var(--c-ink); }
        .lp.lp-cl .lp-report .lp-copy { background: linear-gradient(180deg, var(--c-chip1), var(--c-chip2)); border: 1.5px solid var(--lp-a); color: var(--c-ink); }
        .lp.lp-cl .lp-report .lp-saved-row { border-top-color: var(--c-rule); }
        .lp .lp-err, .lp .lp-confirm-card p.lp-err, .lp.lp-cl .lp-report .lp-tile span.lp-err { color: #b91c1c; opacity: 1; }
        .lp.lp-th-dark .lp-err, .lp.lp-th-dark .lp-confirm-card p.lp-err, .lp.lp-cl-dark .lp-report .lp-tile span.lp-err { color: #f87171; }
        .lp.lp-th-dark .lp-lq-x { color: #d1d5db; }

        /* ── Offers tab: brand, model, then each variant (owner, 2026-12-31). ── */
        .lp-off-h { display: flex; align-items: center; gap: 8px; margin: 4px 0 2px; font-size: 12px; color: #4b5563; }
        .lp-off-i { width: 20px; height: 20px; padding: 0; border-radius: 50%; border: 1px solid currentColor; background: none; color: inherit; font-size: 12px; font-weight: 700; display: grid; place-items: center; cursor: pointer; }
        .lp-off .lp-rebchip { border-radius: 10px; }
        .lp-off .lp-rebchip i { background: transparent; border: 1px solid currentColor; color: inherit; }
        .lp-var-off { border-top: 1px solid #EFEEEC; padding: 8px 0; display: flex; flex-direction: column; gap: 8px; }
        .lp-var-off .lp-reb { border-top: none; padding: 0; }
        .lp-var-off .lp-reb-in.lp-on { background: #fff; }
        .lp-gbtn { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 12px; border-radius: 10px; border: 1.5px solid var(--lp-a); background: #fff; color: #111827; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
        .lp-gbtn[aria-expanded="true"] svg { transform: rotate(90deg); }
        .lp-var-off .xgp-classic { margin-top: 0; padding-top: 0; border-top: none; }
        .lp .lp-adjust label.lp-off-other { margin-top: 6px; border-top: 1px solid #EFEEEC; padding-top: 10px; }
        .lp-desk .lp-modal .lp-adjust { max-width: 640px; }

        /* ── Dark theme for everything the seller opens: settings, pop-ups, the car list
           (owner, 2026-12-31: a white panel beside a dark calculator was blinding). Both looks. ── */
        .lp.lp-th-dark { color-scheme: dark; } /* dark scrollbars and native fields, never a white bar */
        .lp.lp-th-dark .lp-adjust, .lp.lp-th-dark .lp-confirm-card, .lp.lp-th-dark .lp-picksheet, .lp.lp-th-dark .lp-pick, .lp.lp-th-dark .lp-lq-hint { background: #181a20; color: #f3f4f6; border-color: rgba(255,255,255,.12); }
        .lp.lp-th-dark .lp-adjust label, .lp.lp-th-dark .lp-rate, .lp.lp-th-dark .lp-hint, .lp.lp-th-dark .lp-rebs-h, .lp.lp-th-dark .lp-colours > span, .lp.lp-th-dark .lp-insadj, .lp.lp-th-dark .lp-off-h { color: #b6bcc8; }
        .lp.lp-th-dark .lp-adjtitle, .lp.lp-th-dark .lp-bsettitle, .lp.lp-th-dark .lp-rebs-h b, .lp.lp-th-dark .lp-rebcar, .lp.lp-th-dark .lp-reb-car b, .lp.lp-th-dark .lp-pick-h b, .lp.lp-th-dark .lp-brand-t, .lp.lp-th-dark .lp-pick-row, .lp.lp-th-dark .lp-pick-focus b, .lp.lp-th-dark .lp-confirm-card h2, .lp.lp-th-dark .lp-lead-sum, .lp.lp-th-dark .lp-off-h b { color: #f3f4f6 !important; }
        .lp.lp-th-dark .lp-confirm-card p, .lp.lp-th-dark .lp-flat-in span, .lp.lp-th-dark .lp-reb-car small, .lp.lp-th-dark .lp-pick-hint, .lp.lp-th-dark .lp-pick-name small, .lp.lp-th-dark .lp-pick-f, .lp.lp-th-dark .lp-pick-none, .lp.lp-th-dark .lp-lq-hint span { color: #9ca3af; }
        .lp.lp-th-dark .lp-pick-f b { color: #f3f4f6; }
        .lp.lp-th-dark .lp-in, .lp.lp-th-dark .lp-rate-in, .lp.lp-th-dark .lp-rate-in input, .lp.lp-th-dark .lp-reb-in, .lp.lp-th-dark .lp-reb-in input, .lp.lp-th-dark .lp-var-off .lp-reb-in.lp-on, .lp.lp-th-dark .lp-flat-in input, .lp.lp-th-dark .lp-pick-q, .lp.lp-th-dark .lp-pick-q input, .lp.lp-th-dark .lp-saved-msg, .lp.lp-th-dark .lp-lq-text { background: #23262f; color: #f3f4f6; border-color: rgba(255,255,255,.14); }
        .lp.lp-th-dark .lp-reb-in.lp-on { border-color: var(--lp-a); }
        .lp.lp-th-dark .lp-adjust .lp-seg, .lp.lp-th-dark .lp-bview { background: #101217; }
        .lp.lp-th-dark .lp-adjust .lp-seg button { color: #b6bcc8; }
        .lp.lp-th-dark .lp-adjust .lp-seg button[aria-pressed="true"] { background: var(--lp-a); color: #fff; }
        .lp.lp-th-dark .lp-adjust .lp-chip, .lp.lp-th-dark .lp-rebchip, .lp.lp-th-dark .lp-gbtn, .lp.lp-th-dark .lp-pick-btn, .lp.lp-th-dark .lp-brand-mv, .lp.lp-th-dark button.lp-reb-x, .lp.lp-th-dark .lp-confirm-end, .lp.lp-th-dark .lp-pick-unfold, .lp.lp-th-dark .lp-badge, .lp.lp-th-dark .lp-pick-focus { background: #23262f; color: #f3f4f6; border-color: rgba(255,255,255,.14); }
        .lp.lp-th-dark .lp-gbtn { border-color: var(--lp-a); }
        .lp.lp-th-dark .lp-adjust .lp-chip[aria-pressed="true"], .lp.lp-th-dark .lp-rebchip[aria-pressed="true"], .lp.lp-th-dark .lp-pick-btn[aria-pressed="true"], .lp.lp-th-dark .lp-pick-row[aria-current="true"] .lp-badge { background: var(--lp-a); border-color: var(--lp-a); color: #fff; }
        .lp.lp-th-dark .lp-rebchip[aria-pressed="true"] b { color: #fff; }
        .lp.lp-th-dark .lp-pick-row:hover, .lp.lp-th-dark .lp-brand-t:hover { background: #23262f; }
        .lp.lp-th-dark .lp-reb, .lp.lp-th-dark .lp-var-off, .lp.lp-th-dark .lp-bgrp + .lp-bgrp, .lp.lp-th-dark .lp-pick-f, .lp.lp-th-dark .xgp-classic, .lp.lp-th-dark .lp-adjust label.lp-off-other { border-color: rgba(255,255,255,.1); }
        .lp.lp-th-dark .lp-bdone { background: var(--lp-a); }
        .lp.lp-th-dark .xgp-classic { color: #f3f4f6; }
        .lp.lp-th-dark .xgp-classic .xgp-t i { background: #3a3f4b; }
        .lp.lp-th-dark .xgp-classic .xgp-t[aria-checked="true"] i { background: var(--lp-a); }
        .lp.lp-th-dark .xgp-classic .xgp-o input { color: #f3f4f6; border-color: rgba(255,255,255,.14); }

      `}</style>

      {/* The computer layout's and the computer report's styles come after the block above, so they win. */}
      {deskZoom && !studioOn && <style>{CD_CSS}</style>}
      <div className="lp-stage" style={studioOn ? { width: '100%', background: '#05070c' } : deskZoom ? { width: deskW, height: CD_H, zoom: deskZoom } : undefined}>
      {studioOn ? studioEl : (<>
      {classicDesk ? deskEl : (<>
      {/* Top bar: mode + controls. Contact only shows when the seller turns it on. */}
      <div className="lp-top">
        {topSeg}
        {/* The site's name in the empty middle of the bar (owner, 2026-10-26). Plain text, never
            a link, URL or QR code (TikTok LIVE rules). Desktop stage only: on a phone the bar is already full.
            Rename with everything else on the Drevo switch day (BRAND-1). */}
        <span className="lp-brand" aria-hidden="true">Drevo</span>
        {lookBtn}
        <div className="lp-tools">
          {topTools}
        </div>
      </div>

      {report ? <LiveReport desk={!!deskZoom} report={report} onDone={onClose} t={t} slug={slug} basic={basic} fullTaste={liteFull} lang={lang} canInvite={canInvite} panelPath={panelPath} saved={savedLeads} me={me} /> : (<>
      <div className="lp-body" onTouchStart={mode === 'cars' ? onTouchStart : undefined} onTouchEnd={mode === 'cars' ? onTouchEnd : undefined}>
        <div className="lp-fit" ref={fitRef}>
        {mode === 'cars' ? (
        <div className={`lp-card lp-sheet lc${showQr && qrOk ? ' lp-qr-on' : ''}`} key={car?.id || idx} data-in={dir > 0 ? 'next' : dir < 0 ? 'prev' : 'fade'}>
          {/* LIVE-CLASSIC-2 (owner's mockup, 2026-12-24): phone = one column. A computer draws the same
              blocks in another order (ClassicDesk.jsx, CLASSIC-DESK). */}
          <div className="lc-top">
          {carHead}
          {carCta}
          </div>
          <div className="lc-l">
          {carPhoto}
          {carGiftRow}
          {carPick}
          </div>
          <div className="lc-m">
          {/* The answer: the Live QR (LIVE-QR) on the left, the picked monthly big on the right. */}
          <div className={`lc-ans${showQr && qrOk ? ' lc-has-qr' : ''}`}>
            {carSide}
            {carAnswer}
          </div>
          {carTens}
          {carDeposit}
          {carNcd}
          </div>
          <div className="lc-r">
          {carWorking}
          <div className="lc-foot">
            {carWarn}
            {financeable && (<>
              {carSalary}
              {carBank}
              {carNote}
            </>)}
            {carOffer}
            {/* Contact: the top-bar contact button is the one switch (off when a Live starts). */}
            {showContact && contact && (
              <p className="lc-contact">{contact.name && <b>{contact.name}</b>}{contact.phone && <span>{contact.phone}</span>}</p>
            )}
          </div>
          </div>
        </div>
        ) : mode === 'docs' ? (
        /* Docs: what the bank asks the BUYER for. The car (new, used, recon)
           does not change it; how the buyer earns does. The privacy line sits
           at the top, where TikTok's comments do not cover it. */
        <div className="lp-card lp-docs">
          <div className="lp-head">
            <h2 className="lp-name">{t.docsTitle}</h2>
            {docsChips}
          </div>
          {docsBody}
        </div>
        ) : (
        /* Budget: the viewer's number in, the cars that fit out. Take-home
           pay mode also takes their commitments and scores every car by DSR. */
        <div className="lp-card lp-bud">
          {deskZoom ? (<>
            {/* Desktop (the mockup): the sum on one centred line, then the
                comment line beside the seller's settings. */}
            <div className="lp-bsum">
              {budgetKindSwitch}
              {depKind ? depForIn : moneyIn}
              {budgetKind === 'pay' && <>
                <span className="lp-bop">× {Math.round(SALARY_SHARE * 100)}% −</span>
                {commitIn}
              </>}
              {!depKind && budgetOn && <>
                <span className="lp-bop">=</span>
                <div className="lp-bres">
                  <small>{t.upTo.trim()}</small>
                  <b>RM {fmt(maxMonthly)}<span>{t.perMonth}</span></b>
                </div>
              </>}
            </div>
            <div className="lp-bsetrow">
              <p className="lp-cta">{t.budgetCta}</p>
              {budgetSetLine}
              {budgetViewSwitch}
            </div>
          </>) : (<>
          <div className="lp-head">
            <h2 className="lp-name">{depKind ? t.depForTitle : t.budgetTitle}</h2>
            <p className="lp-cta">{depKind ? t.depForCta : t.budgetCta}</p>
          </div>
          <div className="lp-bin">
            {budgetKindSwitch}
            {depKind && <span className="lp-lbl">{t.depForAsk}</span>}
            <div className={budgetKind === 'pay' ? 'lp-moneys lp-moneys2' : 'lp-moneys'}>
              {depKind ? depForIn : moneyIn}
              {budgetKind === 'pay' && commitIn}
            </div>
          </div>
          {!depKind && budgetOn && (
            /* What they can pay a month, worked out in front of them: for
               take-home pay, 35% of it minus what they already pay. */
            <p className="lp-work">
              {payMode && <>RM {fmt(amount)} <em>×</em> {Math.round(SALARY_SHARE * 100)}%{commit > 0 && <> <em>−</em> RM {fmt(commit)} {t.commitWord}</>} <em>=</em> </>}
              <mark className="lp-hl">{t.upTo}RM {fmt(maxMonthly)}{t.perMonth}</mark>
            </p>
          )}
          {depKind ? null : budgetKind === 'pay' ? <div className="lp-bsetrow">{budgetSetLine}{budgetViewSwitch}</div> : budgetSetLine}
          </>)}

          {budgetResults}
        </div>
        )}
        </div>
      </div>

      {/* Big prev / next: a seller talking to camera needs a target they can hit blind. */}
      {mode === 'cars' && (listings.length > 1 || canSaveLead || canLiteQuote) && (
        <div className="lp-nav">
          {listings.length > 1 && <button className="lp-navbtn" onClick={() => go(-1)}><ChevronLeft size={20} /> #{stepNo(-1)}</button>}
          {/* LIVE-LEADS: save the viewer who asked, with this car and these figures. */}
          {canSaveLead && (
            <button className="lp-navbtn lp-navlist lp-navlead" onClick={() => openLeadSave(leadFromCar())} aria-label={t.saveLeadAria} title={t.saveLead}>
              <UserPlus size={20} />{savedLeads.length > 0 && <span className="lp-navn">{savedLeads.length}</span>}
            </button>
          )}
          {/* LITE-TASTE: always on the Cars screen for a Lite seller on their own page. */}
          {canLiteQuote && (
            <button className="lp-navbtn lp-navlist" onClick={openLiteQuote}
              aria-label={i18n.t('liteTaste.liveQuote.title', { lng: lang })} title={i18n.t('liteTaste.liveQuote.title', { lng: lang })}>
              <Receipt size={20} />
            </button>
          )}
          {canPick && (
            <button className="lp-navbtn lp-navlist" onClick={() => setPickOpen(true)} aria-label={t.jumpTitle}><List size={20} /></button>
          )}
          {listings.length > 1 && <button className="lp-navbtn lp-next" onClick={() => go(1)}>#{stepNo(1)} <ChevronRight size={20} /></button>}
        </div>
      )}
      </>)}
      </>)}

      {/* Variant comparison over the Classic stage (Drevo Live draws its own inside LiveStudio). */}
      {cmpCar === car.id && compareProps && !studioOn && !report && mode === 'cars' && (
        <LiveCompare key={car.id} className="lvc-full" {...compareProps} onClose={() => setCmpCar(null)} />
      )}
      {/* Full photo, inside the stage: contained, uncropped, never wider than
          the calculator. Tap a half (or swipe, or arrow keys) for the next. */}
      {photoFull && images[imgIdx] && !report && (
        <div className="lp-full" role="dialog" aria-label={carLabel(shown)}
          onTouchStart={(e) => { photoTouchX.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (photoTouchX.current == null) return;
            const dx = e.changedTouches[0].clientX - photoTouchX.current;
            photoTouchX.current = null;
            if (Math.abs(dx) > 50) stepPhoto(dx < 0 ? 1 : -1);
          }}>
          <div className="lp-full-top">
            <span>#{idx + 1} {carLabel(shown)}</span>
            <button type="button" className="lp-iconbtn" onClick={() => setPhotoFull(false)} aria-label={t.closePhoto}><X size={18} /></button>
          </div>
          <div className="lp-full-img" style={isSeeThroughPhoto(images[imgIdx]) ? { background: '#fff' } : undefined}>
            <img key={images[imgIdx]} src={photoUrl(images[imgIdx])} alt={carLabel(shown)}
              decoding="async" onError={imgFallback(images[imgIdx])} />
            {images.length > 1 && (<>
              <button type="button" className="lp-full-half" style={{ left: 0 }} aria-label={t.prevPhoto} onClick={() => stepPhoto(-1)}><ChevronLeft size={28} /></button>
              <button type="button" className="lp-full-half" style={{ right: 0, justifyContent: 'flex-end' }} aria-label={t.nextPhoto} onClick={() => stepPhoto(1)}><ChevronRight size={28} /></button>
            </>)}
          </div>
          {images.length > 1 && <p className="lp-full-count">{imgIdx + 1} / {images.length}</p>}
        </div>
      )}

      </>)}

        {budgetSetOpen && mode === 'budget' && !report && (
          // Budget settings: the same pop-up as Adjust (it covers the top bar, so
          // the live's X cannot be hit), opened by Change on the summary line.
          // A tap on the backdrop or Esc closes it.
          <div className="lp-modal" onClick={(e) => { if (e.target === e.currentTarget) setBudgetSetOpen(false); }}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setBudgetSetOpen(false); } }}>
          <div className="lp-card lp-adjust lp-bsetpop" role="dialog" aria-modal="true" aria-label={t.budgetSetTitle}>
            <div className="lp-adjhead">
              <h2 className="lp-bsettitle">{t.budgetSetTitle}</h2>
              <button type="button" className="lp-adjclose" onClick={() => setBudgetSetOpen(false)} aria-label={t.done}>
                <X size={20} />
              </button>
            </div>
            {!classicDesk && (<>
              <div className="lp-wide">
                <span className="lp-lbl">{t.deposit}</span>
                {budgetDepGroup}
              </div>
              <div className="lp-wide">
                <span className="lp-lbl">{t.yearsAria}</span>
                {budgetYearsGroup}
              </div>
            </>)}
            {/* Which brands Budget shows. Tap to hide or show; the last one stays. */}
            {brands.length > 1 && (
              <div className="lp-wide">
                <span className="lp-lbl">{t.brandsLbl}</span>
                <div className="lp-bbrands lp-ink" role="group" aria-label={t.brandsLbl}>
                  <button type="button" className="lp-chip" aria-pressed={!focusOn} onClick={showAllBrands}>{t.allBrands}</button>
                  {brands.map((b) => (
                    <button key={b} type="button" className="lp-chip" aria-pressed={focusOn && shownBrands.includes(b)}
                      onClick={() => pickBudgetBrand(b)}>
                      {b}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {/* Interest rate: the same saved setting as Adjust > Financing. */}
            {rateGroups.map((g) => rateRow(g, 'lp-brate'))}
            <button type="button" className="lp-bdone lp-wide" onClick={() => setBudgetSetOpen(false)}>{t.done}</button>
          </div>
          </div>
        )}

        {adjustOpen && mode !== 'docs' && !report && (
          // A pop-up over the stage (owner, 2026-10-22): blurred backdrop, its own
          // red close. The backdrop covers the top bar, so a miss-tap can only
          // close Settings, never end the live. A tap on the backdrop closes it.
          <div className="lp-modal">
          <div ref={adjustRef} className="lp-card lp-adjust" role="dialog" aria-modal="true" aria-label={t.adjust}>
            {/* Tabs: Financing (rates), Offers (rebate + free gifts per car and variant),
                Colours, Look (dark / light, colour, comment line). */}
            {!basic && (
              <div className="lp-seg lp-looksw" role="group" aria-label={t.lookLabel}>
                <button type="button" aria-pressed={!dark} onClick={() => changeDark(false)}>{t.lookClassic}</button>
                <button type="button" aria-pressed={dark} onClick={() => changeDark(true)}>{t.lookDark}</button>
              </div>
            )}
            <div className="lp-adjhead">
              {basic ? <b className="lp-adjtitle">{t.adjFin}</b> : (
              <div className="lp-seg lp-adjtabs" role="group" aria-label={t.adjust}>
                <button type="button" aria-pressed={adjustTab === 'fin'} onClick={() => setAdjustTab('fin')}>{t.adjFin}</button>
                <button type="button" aria-pressed={adjustTab === 'rebates'} onClick={() => setAdjustTab('rebates')}>
                  {t.adjRebates}{rebateCount > 0 ? ` · ${rebateCount}` : ''}
                </button>
                {palette.length > 0 && (
                  <button type="button" aria-pressed={adjustTab === 'colours'} onClick={() => setAdjustTab('colours')}>{t.adjColours}</button>
                )}
                <button type="button" aria-pressed={adjustTab === 'look'} onClick={() => setAdjustTab('look')}>{t.adjLook}</button>
              </div>
              )}
              <button type="button" className="lp-adjclose" onClick={() => setAdjustOpen(false)} aria-label={t.closeAdjust}>
                <X size={20} />
              </button>
            </div>

            {(basic || adjustTab === 'fin') && (<>
              {/* One row per rate group the seller actually has on this live. */}
              {rateGroups.map((g) => rateRow(g, 'lp-rate'))}
              {mode === 'cars' && car && (<>
                <p className="lp-hint">{t.carRateNote(`#${idx + 1}`, `${fmtRate(rate)}% ${basis === 'flat' ? t.flat : 'EIR'}`)}</p>
              </>)}
              {basic && liteFull && <p className="lp-hint lp-basicnote" style={{ border: '1px solid #dc2626', borderRadius: 8, padding: '8px 10px', color: '#111827' }}>{t.fullLiveAdjust(Number(liteAllowance?.full_live_grace_min) || 5)}</p>}
              {basic && !liteFull && <p className="lp-hint lp-basicnote">{t.basicNote}</p>}
            </>)}

            {!basic && adjustTab === 'rebates' && (
              <div className="lp-wide lp-rebs lp-off">
                {/* Brand, then model, then each variant with its rebate and free gifts (owner, 2026-12-31). */}
                {(() => {
                  const sel = listings.find((c) => c.id === rebCar) || car || listings[0];
                  if (!sel) return null;
                  const brand = brandName(sel);
                  const models = listings.map((c, i) => ({ c, i })).filter(({ c }) => brandName(c) === brand);
                  const setFor = (c) => Object.entries(rebates).filter(([k, v]) => Number(v) > 0 && k.split(':')[0] === c.id).length;
                  const vs = sel.is_model_card ? (cardInfos[sel.id]?.variants || []).filter((x) => x.price != null) : [];
                  const rows = vs.length
                    ? vs.map((x) => ({ key: `${sel.id}:${x.model_id}`, label: x.variant || carLabel(sel), price: x.price }))
                    : sel.is_model_card ? [] : [{ key: sel.id, label: t.rebateOne, price: Number(sel.selling_price) || 0 }];
                  const pickCar = (id) => { setRebCar(id); setGiftOpen(null); };
                  return (<>
                    <p className="lp-off-h"><b>{t.offBrand}</b>
                      <button type="button" className="lp-off-i" aria-expanded={offHelp} aria-label={t.offAbout} onClick={() => setOffHelp((v) => !v)}>i</button>
                    </p>
                    {offHelp && <p className="lp-hint">{embedded ? t.rebatesHintDemo : t.rebatesHint} {t.rebateModelNote}</p>}
                    <div className="lp-rebchips" role="group" aria-label={t.offBrand}>
                      {orderedBrands(listings, []).map((b) => (
                        <button key={b} type="button" className="lp-rebchip" aria-pressed={b === brand}
                          onClick={() => pickCar(listings.find((c) => brandName(c) === b).id)}>{b}</button>
                      ))}
                    </div>
                    <p className="lp-off-h"><b>{t.offModel}</b></p>
                    <div className="lp-rebchips" role="group" aria-label={t.offModel}>
                      {models.map(({ c, i }) => {
                        const n = setFor(c);
                        return (
                          <button key={c.id} type="button" className="lp-rebchip" aria-pressed={c.id === sel.id} onClick={() => pickCar(c.id)}>
                            <b>#{i + 1}</b> {c.model || carLabel(c)}{n > 0 ? <i>{n}</i> : null}
                          </button>
                        );
                      })}
                    </div>
                    <p className="lp-rebcar">{[sel.year, sel.brand, sel.model].filter(Boolean).join(' ')}</p>
                    {sel.is_model_card && !rows.length && <p className="lp-hint">{t.rebateLoading}</p>}
                    {rows.map((row) => {
                      const v = rebates[row.key] ?? '';
                      const on = Number(v) > 0;
                      const gifts = giftsFor(giftMap, row.key);
                      const open = giftOpen === row.key;
                      return (
                        <div className="lp-var-off" key={row.key}>
                          <div className="lp-reb">
                            <label className="lp-reb-car" htmlFor={`lp-reb-${row.key}`}>
                              <b>{row.label}</b>
                              {row.price > 0 && <small>RM {fmt(row.price)}</small>}
                            </label>
                            <span className={on ? 'lp-reb-in lp-on' : 'lp-reb-in'}>
                              <span>- RM</span>
                              <input id={`lp-reb-${row.key}`} type="text" inputMode="numeric" placeholder="0" value={v}
                                onFocus={() => rememberRebate(row.key)} onBlur={() => checkRebate(row.key, row.price)}
                                onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 6); setRebates((r) => ({ ...r, [row.key]: d })); }} />
                            </span>
                            {on
                              ? <button type="button" className="lp-reb-x" onClick={() => setRebates((r) => { const n = { ...r }; delete n[row.key]; return n; })}
                                  aria-label={`${t.clear} ${row.label}`}><X size={15} /></button>
                              : <span className="lp-reb-x" aria-hidden="true" />}
                          </div>
                          <button type="button" className="lp-gbtn" aria-expanded={open} onClick={() => setGiftOpen(open ? null : row.key)}>
                            {t.offGifts(gifts.length)}<ChevronRight size={14} aria-hidden="true" />
                          </button>
                          {open && (
                            <GiftPicker keys={gifts} onToggle={(k) => flipGift(row.key, k)} lang={lang} t={t}
                              onAll={rows.length > 1 ? () => giftsEveryVariant(sel.id, gifts) : null} />
                          )}
                        </div>
                      );
                    })}
                    <label className="lp-off-other">
                      {t.giftsOther}
                      <input className="lp-in" type="text" maxLength={OFFER_MAX} value={offer} placeholder={t.giftsOtherPh} onChange={(e) => changeOffer(e.target.value)} />
                    </label>
                  </>);
                })()}
              </div>
            )}

            {!basic && adjustTab === 'colours' && (
              <div className="lp-wide lp-rebs">
                <p className="lp-rebs-h"><b>{t.adjColours}</b>{t.coloursHint}</p>
                <p className="lp-rebcar">{[car?.brand, car?.model, variant?.variant].filter(Boolean).join(' ')}</p>
                {palette.length === 0 && <p className="lp-hint">{t.coloursNone}</p>}
                {palette.map((r) => {
                  const k = colourKey(r);
                  const v = colourExtras[k] ?? '';
                  return (
                    <div className="lp-reb" key={k}>
                      <label className="lp-reb-car" htmlFor={`lp-col-${k}`}>
                        <b>{r.colour}</b>
                        <small>{t.coloursOurs(Number(r.surcharge) > 0 ? `+ RM ${fmt(Number(r.surcharge))}` : t.carColourStd)}</small>
                      </label>
                      <span className={String(v) !== '' ? 'lp-reb-in lp-on' : 'lp-reb-in'}>
                        <span>+ RM</span>
                        <input id={`lp-col-${k}`} type="text" inputMode="numeric" placeholder={String(Math.round(Number(r.surcharge) || 0))} value={v}
                          onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 5); setColourExtras((m) => ({ ...m, [k]: d })); }} />
                      </span>
                      {String(v) !== ''
                        ? <button type="button" className="lp-reb-x" onClick={() => setColourExtras((m) => { const n = { ...m }; delete n[k]; return n; })}
                            aria-label={`${t.clear} ${r.colour}`}><X size={15} /></button>
                        : <span className="lp-reb-x" aria-hidden="true" />}
                    </div>
                  );
                })}
              </div>
            )}

            {!basic && adjustTab === 'look' && (<>
              <div className="lp-wide lp-insadj">
                <span>{t.classicTheme}</span>
                <div className="lp-seg" role="group" aria-label={t.classicTheme}>
                  <button type="button" aria-pressed={classicTheme === 'dark'} onClick={() => changeClassicTheme('dark')}>{t.classicDark}</button>
                  <button type="button" aria-pressed={classicTheme === 'light'} onClick={() => changeClassicTheme('light')}>{t.classicLight}</button>
                </div>
              </div>
              <div className="lp-colours" role="group" aria-label={t.colour}>
                <span>{t.colour}</span>
                {ACCENT_PRESETS.map((c) => (
                  <button key={c} type="button" className="lp-sw" style={{ background: accentTheme(c).accent }}
                    aria-label={c} aria-pressed={theme.accent === accentTheme(c).accent} onClick={() => pickAccent(c)} />
                ))}
                {/* Any colour; a too-light pick is darkened so white text stays readable. */}
                <label className="lp-sw lp-sw-any" aria-label={t.colourAny}
                  data-on={ACCENT_PRESETS.every((c) => accentTheme(c).accent !== theme.accent) ? '1' : '0'}>
                  <ColorField type="color" value={theme.accent.toLowerCase()} onChange={(e) => pickAccent(e.target.value)} />
                </label>
              </div>
              <small className="lp-hint lp-wide">{t.lookHint}</small>
              <label className="lp-wide">
                {t.ctaLabel}
                <input className="lp-in" type="text" maxLength={CTA_MAX} placeholder={t.cta('')}
                  value={ctaCustom} onChange={(e) => changeCta(e.target.value)} />
                <small className="lp-hint">{t.ctaHint}</small>
              </label>
              <div className="lp-wide lp-insadj">
                <span>{t.bioLabel}</span>
                <div className="lp-seg" role="group" aria-label={t.bioLabel}>
                  <button type="button" aria-pressed={!bioOn} onClick={() => changeBio(false)}>{t.bioOff}</button>
                  <button type="button" aria-pressed={bioOn} onClick={() => changeBio(true)}>{t.bioOn}</button>
                </div>
                <small className="lp-hint">{t.bioHint}</small>
              </div>
            </>)}
          </div>
          </div>
        )}

      {/* Ending the live always asks. Keep presenting is the focused, accent
          button, so a stray Enter or second tap keeps the stream going. */}
      {canLook && !report && sellerId && (
        <SectionBoundary name="live-LiveLookIntro" silent><LiveLookIntro sellerId={sellerId} lang={lang} desk={!!deskZoom} dark={dark} adjustOpen={adjustOpen}
          paused={confirmEnd || photoFull || pickOpen || budgetSetOpen || !!rebateAsk || !!leadAsk}
          onFinish={() => setAdjustOpen(false)} /></SectionBoundary>
      )}
      {/* LIVE-LEADS: the save sheet. The viewer's handle (already public in the comments)
          and the figures already on screen; never a phone number on stream (LIVE-1). */}
      {liteHint && !liteQuote && !report && mode === 'cars' && (
        <SectionBoundary name="live-LiteQuoteHint" silent><LiteQuoteHint lang={lang} onOpen={openLiteQuote} onClose={closeLiteHint} /></SectionBoundary>
      )}
      {liteQuote && !report && (
        <SectionBoundary name="live-LiteQuoteSheet" silent onError={() => setLiteQuote(null)}><LiteQuoteSheet entry={liteQuote} lang={lang} me={me} allowance={liteAllowance}
          onUsed={reloadLiteAllowance} onClose={() => setLiteQuote(null)}
          onSaveLead={(e, quoteText) => saveViewerLead({ ...e, handle: viewerHandle(e.handle) }, { quoteText })} /></SectionBoundary>
      )}
      {leadAsk && !report && (
        <div className="lp-confirm" role="dialog" aria-modal="true" aria-labelledby="lp-lead-h"
          onClick={(e) => { if (e.target === e.currentTarget) setLeadAsk(null); }}>
          <form className="lp-confirm-card" onSubmit={(e) => { e.preventDefault(); submitLead(); }}>
            <h2 id="lp-lead-h">{t.saveTitle}</h2>
            <label className="lp-flat-in">
              <span>{t.saveField}</span>
              <input autoFocus type="text" value={leadAsk.handle} placeholder="@" maxLength={40} autoComplete="off"
                onChange={(e) => setLeadAsk((a) => ({ ...a, handle: e.target.value }))}
                onKeyDown={(e) => { if (e.key === 'Escape') setLeadAsk(null); }} />
            </label>
            <p className="lp-lead-sum">{t.saveWhat(`#${leadAsk.entry.n} ${carLabel(leadAsk.entry.car)} · ${leadAsk.entry.monthly > 0 ? t.savedLine(fmt(leadAsk.entry.monthly), leadAsk.entry.years) : t.savedNoLoan}`)}</p>
            <p className="lp-lead-tip">{t.saveNoPhone}</p>
            <div className="lp-confirm-btns">
              <button type="button" className="lp-confirm-end" onClick={() => setLeadAsk(null)}>{t.saveCancel}</button>
              <button type="submit" className="lp-confirm-keep" disabled={!viewerHandle(leadAsk.handle) || leadSaving}>{t.saveBtn}</button>
            </div>
          </form>
        </div>
      )}
      {confirmEnd && !report && (
        <div className="lp-confirm" role="alertdialog" aria-modal="true" aria-labelledby="lp-confirm-h"
          onClick={(e) => { if (e.target === e.currentTarget) setConfirmEnd(false); }}>
          <div className="lp-confirm-card">
            <h2 id="lp-confirm-h">{t.endTitle}</h2>
            <p>{t.endBody}</p>
            <div className="lp-confirm-btns">
              <button type="button" className="lp-confirm-end" onClick={() => { setConfirmEnd(false); finish(); }}>{t.endYes}</button>
              <button type="button" className="lp-confirm-keep" autoFocus onClick={() => setConfirmEnd(false)}>{t.endKeep}</button>
            </div>
          </div>
        </div>
      )}
      {flatNotice && (
        <div className="lp-confirm" role="dialog" aria-modal="true" aria-labelledby="lp-flat-h">
          <div className="lp-confirm-card">
            <h2 id="lp-flat-h">{t.flatNoticeTitle}</h2>
            <p>{t.flatNoticeBody}</p>
            <label className="lp-flat-in">
              <span>{t.flatNoticeField}</span>
              <input type="text" inputMode="decimal" value={flatDraft}
                onChange={(e) => setFlatDraft(e.target.value.replace(/[^\d.]/g, '').slice(0, 5))}
                onKeyDown={(e) => { if (e.key === 'Enter') closeFlatNotice(true); }} />
            </label>
            <div className="lp-confirm-btns">
              <button type="button" className="lp-confirm-end" onClick={() => closeFlatNotice(false)}>{t.flatNoticeKeep}</button>
              <button type="button" className="lp-confirm-keep" onClick={() => closeFlatNotice(true)}>{t.flatNoticeApply}</button>
            </div>
          </div>
        </div>
      )}
      {rateAsk && (
        <div className="lp-confirm" role="alertdialog" aria-modal="true" aria-labelledby="lp-rate-ask-h"
          onClick={(e) => { if (e.target === e.currentTarget) setRateAsk(null); }}>
          <div className="lp-confirm-card">
            {/* No autoFocus: the Enter that closed the rate box would press it too. */}
            <h2 id="lp-rate-ask-h">{t.rateAskTitle(fmtRate(rateAsk.rate))}</h2>
            <p>{t.rateAskBody(fmtRate(rateAsk.rate), fmtRate(eirForTenure(rateAsk.rate, 'flat', DEFAULT_TENURE)), DEFAULT_TENURE)}</p>
            <div className="lp-confirm-btns">
              <button type="button" className="lp-confirm-end" onClick={() => answerRateAsk(false)}>{t.rateAskEir}</button>
              <button type="button" className="lp-confirm-keep" onClick={() => answerRateAsk(true)}>{t.rateAskFlat}</button>
            </div>
          </div>
        </div>
      )}
      {rebateAsk && (
        <div className="lp-confirm" role="alertdialog" aria-modal="true" aria-labelledby="lp-reb-ask-h"
          onClick={(e) => { if (e.target === e.currentTarget) undoRebate(); }}>
          <div className="lp-confirm-card">
            <h2 id="lp-reb-ask-h">{t.rebateAskTitle}</h2>
            <p>
              {t.rebateAskBody(fmt(rebateAsk.value), fmt(rebateAsk.price), Math.round((rebateAsk.value / rebateAsk.price) * 100))}
              {rebateAsk.value >= rebateAsk.price ? ` ${t.rebateAskAll}` : ''}
            </p>
            <div className="lp-confirm-btns">
              <button type="button" className="lp-confirm-end" onClick={() => setRebateAsk(null)}>{t.rebateAskKeep}</button>
              <button type="button" className="lp-confirm-keep" autoFocus onClick={undoRebate}>{t.rebateAskChange}</button>
            </div>
          </div>
        </div>
      )}
      {pickOpen && canPick && (
        <div className="lp-pickwrap" role="dialog" aria-modal="true" aria-label={t.jumpTitle}
          onClick={(e) => { if (e.target === e.currentTarget) setPickOpen(false); }}>
          <div className="lp-picksheet">{pickBody}</div>
        </div>
      )}
      </div>
    </div>
  );
  return embedded ? screen : createPortal(screen, document.body);
}

// One budget result. Tapping it opens that car on the Cars screen with the
// same deposit and years picked, so the big number matches this row.
// A car the budget's tenure is too long for is priced at its own limit, and
// the row says which; a "just above" car says the longer tenure, or else the
// deposit, that makes it fit. In take-home pay mode it also says its DSR.
// A model card shows its variants on top: the ones this budget buys are
// tappable (the row's price and monthly follow the pick, and so does the car
// it opens); the rest are dimmed and struck through. Never blurred: on a
// camera filming a screen, blur reads as a glitch.
// One car in a Budget column: a photo that fills the row's height, #N, the
// name (a model card names the variant it is priced at, and lists the others
// that fit as chips), the price, and the monthly. A tight / just-above row
// says what would make it fit instead of the price.
function BudgetRow({ m, over, years, dsrFor, pay, pick, onPick, onOpen, t }) {
  const row = m.options?.find((o) => o.car._variantId === pick && o.fits) || m;
  const img = Array.isArray(m.car.images) ? m.car.images.find(Boolean) : null;
  const names = m.options ? shortVariantNames(m.options.map((o) => o.car.variant)) : [];
  const fix = !over ? null
    : row.fitYears ? t.fitIfYears(row.fitYears, pay)
    : row.topUp > 0 ? (pay ? t.topUpComfort(`RM ${fmt(row.topUp)}`) : t.topUp(`RM ${fmt(row.topUp)}`))
    : null;
  const dsr = dsrFor(row.monthly);
  const band = dsr == null ? null : dsr <= SALARY_SHARE ? 'fit' : dsr <= DSR_TIGHT ? 'near' : 'over';
  return (
    <div className={over ? 'lp-brow lp-over' : 'lp-brow'}>
      <button type="button" className="lp-brow-main" onClick={() => onOpen(row)}>
        <span className="lp-bimg">
          {img ? <img src={cdnImg(img, 320, 70)} alt="" decoding="async" onError={imgFallback(img)} /> : null}
          <span className="lp-n">#{m.n}</span>
        </span>
        {/* The name gets the row's full width (it carries the variant); the
            price, or what would make it fit, shares the last line with the monthly. */}
        <span className="lp-rn">
          <b>{carLabel(m.options ? { ...row.car, variant: null } : row.car)}</b>
          {band && <span className={`lp-bdsr lp-s-${band}`}>{t.dsrLine(Math.round(dsr * 100))}</span>}
          <span className="lp-bfoot">
            <span className={fix ? 'lp-fitdep' : undefined}>
              {fix || `RM ${fmt(row.price)}`}{row.years !== years ? ` · ${t.yrsShort(row.years)}` : ''}
            </span>
            <span className="lp-m">RM {fmt(row.monthly)}<small>{t.perMonth}</small></span>
          </span>
        </span>
      </button>
      {m.options && (
        <div className="lp-vchips" role="group" aria-label={t.variant}>
          {m.options.map((o, i) => (
            <button key={o.car._variantId} type="button" disabled={!o.fits}
              aria-pressed={o.car._variantId === row.car._variantId}
              onClick={() => onPick(m.n, o.car._variantId)}>{names[i]}</button>
          ))}
        </div>
      )}
    </div>
  );
}

// Budget > Viewer (REVEAL-1, owner 2026-10-30): one viewer's name, their take-home
// pay, and ONE answer: the dearest comfortable car, the next one up with what
// would make it fit, and a short ladder of the stock by price. Rows come from
// budgetAll via revealPick, so this view and the List view can never disagree.
// Never worded as approval: "best fit", with the 35% rule printed under it.
function BudgetReveal({ reveal, on, amount, viewer, queue, onViewer, onViewerDone, draft, onDraft, onAdd, onNext, onOpen, onSave, note, t }) {
  const { best, next, ladder } = reveal || { best: null, next: null, ladder: [] };
  const img = best && Array.isArray(best.car.images) ? best.car.images.find(Boolean) : null;
  const fixOf = (m) => (m.fitYears ? t.fitIfYears(m.fitYears, true)
    : m.topUp > 0 ? t.topUpComfort(`RM ${fmt(m.topUp)}`) : `RM ${fmt(m.monthly)}${t.perMonth}`);
  const shown = queue.slice(0, 4);
  return (
    <div className="lp-rv">
      <div className="lp-rv-who">
        <input className="lp-rv-name" type="text" value={viewer} placeholder={t.viewerPh} aria-label={t.viewerAria}
          onChange={(e) => onViewer(e.target.value)} onBlur={onViewerDone}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
        {/* LIVE-LEADS: this viewer, with the car the answer names, into Leads. */}
        {onSave && <button type="button" className="lp-bchange lp-rv-save" onClick={onSave} aria-label={t.saveLeadAria} title={t.saveLead}><UserPlus size={18} aria-hidden="true" /></button>}
        <button type="button" className="lp-bchange" onClick={onNext}>{t.nextViewer}</button>
      </div>
      <div className="lp-rv-q">
        <span className="lp-rv-ql">{t.queueLabel}:</span>
        {shown.length ? shown.map((q, i) => <span key={`${q}-${i}`} className="lp-rv-chip">{q}</span>) : <span className="lp-rv-ql">{t.queueEmpty}</span>}
        {queue.length > shown.length && <span className="lp-rv-ql">+{queue.length - shown.length}</span>}
        <form className="lp-rv-add" onSubmit={(e) => { e.preventDefault(); onAdd(); }}>
          <input type="text" value={draft} placeholder={t.queuePh} aria-label={t.queueAria} maxLength={40}
            onChange={(e) => onDraft(e.target.value)} />
          <button type="submit">{t.queueAdd}</button>
        </form>
      </div>
      {!on ? (
        <p className="lp-empty">{t.revealEmpty(viewer)}</p>
      ) : (<>
        <button type="button" className="lp-rv-hero" disabled={!best} onClick={() => best && onOpen(best)}>
          <span className="lp-rv-txt">
            <small>{best ? t.revealHead(viewer, fmt(amount)) : (viewer || t.revealNone)}</small>
            <b>{best ? carLabel(best.car) : t.revealNone}</b>
            {best && <span className="lp-rv-m">RM {fmt(best.monthly)}<small>{t.perMonth} · {t.yrsShort(best.years)}</small></span>}
          </span>
          {best && (
            <span className="lp-bimg lp-rv-img">
              {img ? <img src={cdnImg(img, 480, 70)} alt="" decoding="async" onError={imgFallback(img)} /> : null}
              <span className="lp-n">#{best.n}</span>
            </span>
          )}
        </button>
        {next && (
          <button type="button" className="lp-rv-next lp-s-near" onClick={() => onOpen(next)}>
            <span className="lp-rv-tag">{t.revealNear}</span>
            <span className="lp-rv-nn">#{next.n} {carLabel(next.car)}</span>
            <span className="lp-rv-fix">{fixOf(next)}</span>
          </button>
        )}
        {ladder.length > 0 && (
          <div className="lp-rv-lad" role="list" aria-label={t.ladderAria}>
            {ladder.map((m) => (
              <span role="listitem" key={`${m.car.id}-${m.car._variantId || ''}`}
                className={`lp-rv-step lp-s-${m.status}${m.best ? ' lp-rv-best' : ''}`}>
                <i aria-hidden="true" /><b>#{m.n}</b>{m.car.model || carLabel(m.car)}
              </span>
            ))}
          </div>
        )}
        {note}
      </>)}
    </div>
  );
}

// After the live. Counts only: this can still be on the stream, so no buyer
// name, phone or message ever renders here.
// LITE-TASTE: how long a Lite seller's Live must run before the report introduces Live Quote
// (owner, 2026-12-21 "more than 10 minutes", then 2026-12-22 "make it 5 minutes"). Same number as the in-Live hint.
const LITE_QUOTE_INTRO_MS = LITE_QUOTE_HINT_MS;

function LiveReport({ desk = false, report, onDone, t, slug, basic, fullTaste = false, lang, canInvite, panelPath, saved = [], me = null }) {
  const [copied, setCopied] = useState(false);
  const [carCopied, setCarCopied] = useState(false);
  const [about, setAbout] = useState(false);
  const fc = report.focus;
  // The car's own page, credited to this seller (?ref) and counted as a share.
  const carLink = fc?.slug ? `${SITE_URL}/showroom/${fc.slug}?ref=${slug}&src=share` : null;
  const copyCar = () => { if (carLink) navigator.clipboard?.writeText(carLink).then(() => setCarCopied(true), () => {}); };
  const copyLink = () => {
    navigator.clipboard?.writeText(`${SITE_URL}/s/${slug}`).then(() => setCopied(true), () => {});
  };
  const { i18n } = useTranslation();
  // LITE-TASTE: only Lite sellers on their own page (panelPath is set for the owner, not a dealer-linked rep).
  const { allowance } = usePlanAllowances(!!(basic && panelPath));
  if (report.loading) {
    return <div className="lp-report"><p className="lp-note">{t.adding}</p></div>;
  }
  const quoteIntro = !!(basic && panelPath && allowance && allowance.quote_limit != null
    && Number(report.liveMs) > LITE_QUOTE_INTRO_MS);
  const n = (v) => (v === null || v === undefined ? '-' : fmt(v));
  return (
    <div className="lp-report">
      <div className="lp-rep-h">
        <h2>{t.yourLive(report.minutes)}</h2>
        {desk && (
          <button type="button" className="lp-rep-i" aria-label={t.noteInfo} aria-expanded={about} onClick={() => setAbout((v) => !v)}><Info size={18} /></button>
        )}
      </div>
      {desk && about && <p className="lp-note">{t.reportNote}</p>}
      <div className="lp-tiles">
        <div className="lp-card lp-tile"><b>{report.eventsFailed ? '-' : n(report.visitors)}</b><span>{t.openedPage}</span></div>
        <div className="lp-card lp-tile"><b>{report.eventsFailed ? '-' : n(report.carTaps)}</b><span>{t.carTaps}</span></div>
        <div className="lp-card lp-tile"><b>{report.eventsFailed ? '-' : n(report.whatsappTaps)}</b><span>{t.waTaps}</span></div>
        <div className="lp-card lp-tile"><b>{n(report.newLeads)}</b><span>{t.newLeads}</span></div>
      </div>
      {saved.length > 0 && <LiveSavedList saved={saved} t={t} lang={lang} me={me} />}
      {/* Same car as "most shown" below: that card already carries its taps. */}
      {report.topCar && report.topCar.n !== fc?.n && (
        <div className="lp-card lp-tile">
          <span>{t.mostTapped}</span>
          <b style={{ fontSize: 22 }}>#{report.topCar.n} {report.topCar.name}</b>
          <span>{t.topTaps(report.topCar.taps)}</span>
        </div>
      )}
      {/* IDEA-62: the car this live was about (most time on screen), with the
          buyer taps on it, then ONE next step: a tool not used yet (a loan
          poster if none this month), else its link to post. */}
      {fc && (
        <div className="lp-card lp-tile">
          <span>{t.mostShown}</span>
          <b style={{ fontSize: 22 }}>#{fc.n} {fc.name}</b>
          <span>{t.shownFacts(fc)}</span>
          <span>{fc.pageTaps + fc.waTaps > 0 ? t.shownBuyers(fc.pageTaps, fc.waTaps) : t.shownNoTaps}</span>
          {report.focusStep === 'poster' && panelPath ? (
            <>
              <span>{t.shownPoster}</span>
              <a className="lp-copy lp-copy-a" href={`${panelPath}?poster=${fc.id}`} style={{ alignSelf: 'flex-start' }}>{t.shownPosterBtn}</a>
            </>
          ) : carLink ? (
            <>
              <span>{t.shownShare}</span>
              <button type="button" className="lp-copy" onClick={copyCar} style={{ alignSelf: 'flex-start' }}>{carCopied ? t.bioCopied : t.shownShareBtn}</button>
            </>
          ) : null}
        </div>
      )}
      {/* Where the viewers came from. None from TikTok/IG = the bio link is
          probably missing, so the fix is offered right here. */}
      {!report.eventsFailed && (report.fromBio > 0 ? (
        <p className="lp-note"><b>{fmt(report.fromBio)}</b> {t.fromBio}</p>
      ) : slug ? (
        <div className="lp-card lp-tile">
          <span>{t.noBioTitle}</span>
          <span>{t.noBioBody}</span>
          <button type="button" className="lp-copy" onClick={copyLink}>{copied ? t.bioCopied : t.bioCopy}</button>
        </div>
      ) : null)}
      {/* IDEA-32: right after a live is when a seller tells a friend about it.
          Full presenter only: on Lite this slot is the Premium offer below, and
          one ask per screen. Standalone sellers only (claim_referral refuses
          an invite from a dealer-linked rep). Same terms as ReferralCard. */}
      {canInvite && !basic && slug && (
        <div className="lp-card lp-tile">
          <span>{t.inviteTitle}</span>
          <span>{t.inviteBody}</span>
          <button type="button" className="lp-copy" onClick={() => runInviteShare(slug, lang)} style={{ alignSelf: 'flex-start' }}>{t.inviteBtn}</button>
        </div>
      )}
      {!desk && <p className="lp-note">{t.reportNote}</p>}
      {/* LITE-TASTE (owner, 2026-12-21: "introduce it only after the user has been doing live for more than
          10 minutes"; 2026-12-22: 5 minutes): a Lite seller whose Live ran past LITE_QUOTE_INTRO_MS meets Live Quote here, on the report
          (off camera; never on the stage, LIVE-BASIC rule). It takes the Premium card's slot: one ask per screen.
          The button opens the quote sheet in the Lite panel (/salesman-lite/leads?quote=1, LiteQuoteSheet). Shows
          only for the seller on their own page (panelPath) with the month's allowance loaded (migration 20261226a). */}
      {/* LITE-FULL-LIVE: this Live was the Lite seller's free full Live of the month. Takes the slot first (one ask
          per screen): they just used Budget and Viewer, so that is the Premium reason that lands. Off the stage. */}
      {basic && fullTaste ? (
        <div className="lp-card lp-tile" style={{ border: '1px solid #dc2626' }}>
          {/* Under the grace (from the DB, 5 min) the month's full Live is not used: say so, so the seller is not misled. */}
          <span>{Number(report.liveMs) < (Number(allowance?.full_live_grace_min) || 5) * 60000 ? t.fullTasteShort(Number(allowance?.full_live_grace_min) || 5) : t.fullTasteReport}</span>
          <a className="lp-copy lp-copy-a" href="/salesman-lite/settings?section=premium">{t.basicReportCta}</a>
        </div>
      ) : quoteIntro ? (
        <div className="lp-card lp-tile" style={{ border: '1px solid #dc2626' }}>
          <b style={{ fontSize: 20 }}>{i18n.t('liteTaste.liveIntro.title', { lng: lang })}</b>
          <span>{i18n.t('liteTaste.liveIntro.body', { lng: lang })}</span>
          <span>{Number(allowance.quotes_left) > 0
            ? i18n.t('liteTaste.liveIntro.left', { lng: lang, left: allowance.quotes_left, limit: allowance.quote_limit })
            : i18n.t('liteTaste.liveIntro.usedUp', { lng: lang, limit: allowance.quote_limit })}</span>
          <a className="lp-copy lp-copy-a" style={{ alignSelf: 'flex-start' }}
            href={Number(allowance.quotes_left) > 0 ? '/salesman-lite/leads?quote=1' : '/salesman-lite/settings?section=premium'}>
            {Number(allowance.quotes_left) > 0 ? i18n.t('liteTaste.liveIntro.cta', { lng: lang }) : i18n.t('liteTaste.quote.cta', { lng: lang })}
          </a>
        </div>
      ) : basic && (
        <div className="lp-card lp-tile">
          <span>{t.basicReport}</span>
          <a className="lp-copy lp-copy-a" href="/salesman-lite/settings?section=premium">{t.basicReportCta}</a>
        </div>
      )}
      <button className="lp-navbtn lp-next" onClick={onDone} style={{ flex: 'none' }}>{t.done}</button>
    </div>
  );
}

// LIVE-LEADS: the viewers saved during this Live, each with a quote link to copy (for
// their TikTok DM or WhatsApp) and their lead to open. Names stay hidden until the
// seller taps: the screen may still be on stream (LIVE-1 report rule). A quote is made
// once per viewer; a second tap copies the same message again.
function LiveSavedList({ saved, t, lang, me }) {
  const [show, setShow] = useState(false);
  const [msgs, setMsgs] = useState({}); // lead id -> { text, copied, manual }
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const copyText = async (id, text) => {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { /* no clipboard: show the text */ }
    setMsgs((m) => ({ ...m, [id]: { text, copied: ok, manual: !ok } }));
  };
  const quote = async (v) => {
    setErr('');
    if (msgs[v.id]?.text) { copyText(v.id, msgs[v.id].text); return; }
    // LITE-QUOTE-LEAD: saved from a Lite Live quote, so the link already exists. Copy it again.
    if (v.quoteText) { copyText(v.id, v.quoteText); return; }
    const args = quoteArgsFor(v);
    if (!args) return;
    setBusy(v.id);
    try {
      const { data, error } = await supabase.rpc('create_quote', args);
      if (error || !data?.token) throw error || new Error('no_token');
      if (me?.id) saveQuoteToken(me.id, data.id, data.token);
      const url = `${SITE_URL}/q/${data.token}`;
      // The monthly from the price the server used: the buyer's page works from that one.
      const price = Number(data.price) > 0 ? Number(data.price) : Number(v.car?.selling_price) || 0;
      const fx = quoteFigures({ price, rebate: args.p_rebate, insurance: args.p_insurance, deposit: args.p_deposit, years: args.p_years, rate: args.p_rate, basis: args.p_basis });
      await copyText(v.id, quoteMessage({ lang, car: carLabel(v.car), monthly: fx.monthly, years: args.p_years, url, buyer: v.handle }));
    } catch (e) {
      console.error('liveQuote:', e);
      setErr(v.id);
    } finally {
      setBusy('');
    }
  };
  return (
    <div className="lp-card lp-tile lp-saved">
      <b style={{ fontSize: 20 }}>{t.savedTitle(saved.length)}</b>
      <span>{t.savedNext}</span>
      {!show ? (
        <>
          <span>{t.savedHidden}</span>
          <button type="button" className="lp-copy" onClick={() => setShow(true)} style={{ alignSelf: 'flex-start' }}>{t.savedShow}</button>
        </>
      ) : saved.map((v) => {
        const path = v.id ? leadPathFor(me, v.id) : null;
        const m = msgs[v.id];
        return (
          <div key={v.id || v.handle} className="lp-saved-row">
            <b>{v.handle}</b>
            <span>#{v.n} {carLabel(v.car)} · {v.monthly > 0 ? t.savedLine(fmt(v.monthly), v.years) : t.savedNoLoan}</span>
            <div className="lp-saved-btns">
              {(v.quoteText || quoteArgsFor(v)) && (
                <button type="button" className="lp-copy" disabled={busy === v.id} onClick={() => quote(v)}>
                  {busy === v.id ? t.savedQuoteBusy : m?.copied ? t.savedQuoteCopied : t.savedQuote}
                </button>
              )}
              {path && <a className="lp-copy lp-copy-ghost" href={path}>{t.savedOpen}</a>}
            </div>
            {err === v.id && <span className="lp-err">{t.savedQuoteFail}</span>}
            {m?.manual && (
              <>
                <span>{t.savedQuoteManual}</span>
                <textarea className="lp-saved-msg" readOnly value={m.text} onFocus={(e) => e.currentTarget.select()} />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

// The first deposit chip: shows the typed amount (or "Other") with a pencil;
// tapped, it turns into an RM box the same size, in the same slot, so the row
// never moves. The sheet follows each keystroke; Enter or tapping away sets it.
function DepositChip({ editing, value, pressed, label, aria, onOpen, onType, onClose }) {
  if (editing) {
    return (
      <label className="lp-chip lp-chip-edit">
        <span>RM</span>
        <input autoFocus type="text" inputMode="numeric" aria-label={aria} value={value} placeholder="0"
          onChange={(e) => onType(e.target.value)} onBlur={onClose}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
      </label>
    );
  }
  return (
    <button type="button" className="lp-chip" aria-pressed={pressed} onClick={onOpen}>
      {label}<Pencil size={13} aria-hidden="true" />
    </button>
  );
}
