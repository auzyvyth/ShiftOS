import React, { useEffect, useState } from 'react';
import { Share2, Check, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { cdnImg } from '../../../utils/img';
import { fromPrice } from '../../../utils/configurator';
import { modelFacts, rm as formatRm } from '../../../utils/newCars';
import { useNewCarInfos } from '../../newcar/NewCarListingInfo';
import useFitText from '../../../hooks/useFitText';

// SHOWROOM-HERO (owner, 2026-11-29): the Premium page's third hero layout (`hl=showroom`).
// A dark band: the seller's chips, the model's name huge, ONE cut-out car on a floor, price + three facts.
// Every word is a fact we hold (profile row, the model's spec sheet, measured reply time, review rows):
// nothing is typed in here, and a block with no data behind it is not drawn (no reviews = no stars).
// The cars are the seller's own cut-outs for one brand (useRingCars / ringCarsFor, the same list the
// business card's ring uses), so the arrows page through the models they actually sell.
// MATTE-GLOSS (owner, 2026-12-13): the stats sit in one strip under the name, so each fact shows ONCE in the hero
// (the old trust bar below repeated reply time + cars sold, and the Verified tile repeated the badge).

// "Usually replies within 15 minutes" (replyTimeLabel) -> "15 min" for the strip. Same buckets, shorter words.
const REPLY_SHORT = [['5 minutes', '5 min'], ['15 minutes', '15 min'], ['an hour', '1 hour'], ['a few hours', 'Few hours'], ['a day', '1 day']];
function replyShort(label) {
  // Match the whole "within ..." phrase: "15 minutes" also ends in "5 minutes".
  const hit = label && REPLY_SHORT.find(([k]) => label.endsWith(`within ${k}`));
  return hit ? hit[1] : null;
}
const pad2 = (x) => String(x).padStart(2, '0');

const CSS = `
/* Full bleed: the band runs edge to edge of the screen, its content keeps the page's width.
   MATTE-GLOSS (owner, 2026-12-13): matte black with a film grain, a graphite pool of light behind the car, the seller's
   colour glowing under it (no white beams: owner, "the lights are a little over, keep the purple ones"), and every
   control a matte surface with a thin shiny rim (.sh). */
.ap .aph.sr { position: relative; width: 100vw; margin: 0 0 0 calc(50% - 50vw); border-radius: 0; overflow: clip; color: #fff; isolation: isolate;
  background: radial-gradient(560px 400px at 50% 420px, #2c2c31 0%, #16161a 46%, #070708 80%, #000 100%), #000; }
.ap .aph.sr::after { content: ''; position: absolute; inset: 0; z-index: 0; pointer-events: none; opacity: .07; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); background-size: 180px 180px; }
.sr-wrap { position: relative; z-index: 1; max-width: 1400px; margin: 0 auto; }
/* The shiny rim: a 1px gradient ring drawn over any matte surface, whatever its fill. The element must be positioned. */
.sr .sh::before { content: ''; position: absolute; inset: 0; border-radius: inherit; corner-shape: inherit; padding: 1px; pointer-events: none;
  background: linear-gradient(160deg, rgba(255,255,255,.55) 0%, rgba(255,255,255,.10) 30%, rgba(255,255,255,.04) 60%, rgba(255,255,255,.30) 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); mask-composite: exclude; }
.sr-in { display: grid; grid-template-columns: minmax(0, 1fr); padding: 60px 18px 0; }
.sr-text { display: contents; }
.sr-id { order: 0; display: flex; align-items: center; gap: 16px; }
/* Photo in a polished ring: white catching the light, the seller's colour, graphite, and a soft glow in their colour. */
.sr-av { position: relative; flex: none; width: 92px; height: 92px; box-sizing: border-box; padding: 3px; border-radius: 50%;
  background: linear-gradient(150deg, #fff 0%, var(--ap-a, #dc2626) 38%, #2a2a2e 64%, var(--ap-a, #dc2626) 100%);
  box-shadow: 0 0 22px rgba(var(--ap-rgb, 220,38,38), .35), 0 14px 30px rgba(0,0,0,.5); }
.sr-av > img, .sr-av > i { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: grid; place-items: center; font: italic 900 38px/1 var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-style: italic; background: #15171c; color: #fff; box-shadow: 0 0 0 3px #000; }
/* Gloss on the big words: white at the top falling to silver. Padding keeps the italic's last letter inside the paint. */
.sr .sr-name, .sr .sr-title b, .sr-price b, .sr-tile b { background: linear-gradient(180deg, #fff 30%, #a8a8b0 100%); -webkit-background-clip: text; background-clip: text; color: transparent; padding-right: .16em; }
/* background-clip:text only paints inside the box: a tight line-height cut the tail of g/y and the italic's last letter. */
.sr .sr-title b, .sr-price b { padding-bottom: .14em; margin-bottom: -.14em; width: fit-content; max-width: 100%; box-sizing: border-box; }
.sr .sr-name { margin: 0; font: italic 900 clamp(34px, 9.5vw, 46px)/1.04 var(--xd-font-body, 'Outfit', system-ui, sans-serif); letter-spacing: -.02em; overflow-wrap: normal; }
.sr .sr-name svg { display: inline-block; width: .5em; height: .5em; margin-left: .14em; vertical-align: .12em; }
.sr-role { margin: 6px 0 0; font-size: 14px; font-weight: 500; letter-spacing: .02em; color: rgba(255,255,255,.65); }
.sr-soc { display: flex; gap: 6px; margin-top: 10px; }
.sr-ico { position: relative; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: rgba(255,255,255,.04); }
.sr-ico svg { width: 17px; height: 17px; }
/* The numbers a buyer checks first, measured, in one strip under the name (owner: "keep the stats on screen when a lead lands"). */
.sr-tiles { order: 1; position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); width: fit-content; min-width: min(100%, 140px); margin-top: 16px; border-radius: 16px;
  background: rgba(255,255,255,.035); box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 8px 24px rgba(0,0,0,.45); }
.sr-tiles:has(.sr-tile + .sr-tile) { width: auto; }
.sr-tile { min-width: 0; padding: 12px 14px; }
.sr-tile + .sr-tile { border-left: 1px solid rgba(255,255,255,.08); }
.sr-tile b { display: block; font: italic 900 20px/1.15 var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sr-tile b i { font-size: 13px; font-weight: 600; }
.sr-tile small { display: block; margin-top: 3px; font-size: 11px; font-weight: 500; letter-spacing: .06em; text-transform: uppercase; color: rgba(255,255,255,.62); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sr-meta { order: 3; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; margin-top: 4px; font-size: 14px; color: rgba(255,255,255,.62); }
.sr-meta span { display: inline-flex; align-items: center; gap: 8px; }
.sr-meta svg { width: 18px; height: 18px; flex: none; }
.sr-cta { order: 4; display: flex; gap: 10px; margin-top: 16px; }
.sr-cta .ap-btn { height: 52px; border-radius: 30px; font-size: 16px; }
/* The WhatsApp key: the seller's colour with a gloss on top, a shiny rim and a glow in the same colour. */
.ap--pro .aph.sr .sr-cta .ap-btn { position: relative; background: linear-gradient(180deg, rgba(255,255,255,.24) 0%, rgba(255,255,255,.04) 50%, rgba(0,0,0,.14) 100%), var(--ink, #dc2626) !important;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.4), 0 12px 32px rgba(var(--ap-rgb, 220,38,38), .35) !important; }
.ap--pro .aph.sr .sr-cta .ap-btn:hover { background: linear-gradient(180deg, rgba(255,255,255,.24) 0%, rgba(255,255,255,.04) 50%, rgba(0,0,0,.14) 100%), var(--ink-2, var(--ink, #dc2626)) !important; }
.ap--pro .aph.sr .sr-cta .ap-btn:active { background: linear-gradient(0deg, rgba(255,255,255,.14) 0%, rgba(0,0,0,.10) 100%), var(--ink-3, var(--ink, #dc2626)) !important; }
.sr-save { position: relative; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 52px; width: 52px; padding: 0; border-radius: 30px; border: 0; background: rgba(255,255,255,.04); color: #fff; font: 600 16px inherit; font-family: inherit; cursor: pointer; box-shadow: 0 6px 20px rgba(0,0,0,.5); }
.sr-sl { display: none; }
/* One Share per hero: the round one beside WhatsApp. The floating top Share would be a second copy. */
.ap .aph.sr .ap-share { display: none; }
/* Back / Share over the band: matte with the same rim. */
.ap--pro .aph.sr .ap-back, .ap--pro .aph.sr .ap-share { background: rgba(14,14,16,.6) !important; border-color: transparent !important; box-shadow: inset 0 1px 0 rgba(255,255,255,.08), 0 6px 18px rgba(0,0,0,.5) !important; }
.ap--pro .aph.sr .ap-back::before, .ap--pro .aph.sr .ap-share::before { content: ''; position: absolute; inset: 0; border-radius: inherit; corner-shape: inherit; padding: 1px; pointer-events: none;
  background: linear-gradient(160deg, rgba(255,255,255,.55) 0%, rgba(255,255,255,.10) 30%, rgba(255,255,255,.04) 60%, rgba(255,255,255,.30) 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); mask-composite: exclude; }
/* The stage: brand + model top left, the car across the middle on its own reflection, price and the arrows on one row at the foot. */
.sr-stage { position: relative; order: 2; height: clamp(330px, 88vw, 370px); margin: 10px -18px 0; }
.sr-stage.has-line { height: clamp(370px, 98vw, 410px); }
.sr-stage.has-line .sr-car, .sr-stage.has-line .sr-refl { top: 128px; }
.sr-glow { position: absolute; z-index: 0; left: -12%; right: -12%; bottom: 30px; height: 210px; border-radius: 50%; pointer-events: none; background: radial-gradient(closest-side, rgba(var(--ap-rgb, 220,38,38), .32), rgba(var(--ap-rgb, 220,38,38), 0)); }
.sr-title { position: absolute; z-index: 1; left: 18px; top: 6px; max-width: 72%; pointer-events: none; }
.sr-title span { display: block; font-size: 12px; letter-spacing: .38em; font-weight: 700; font-style: italic; text-transform: uppercase; color: rgba(255,255,255,.78); }
.sr .sr-title b { display: block; margin-top: 4px; font: italic 900 clamp(48px, 15vw, 72px)/.95 var(--xd-font-body, 'Outfit', system-ui, sans-serif); letter-spacing: -.03em; overflow-wrap: anywhere; filter: drop-shadow(0 6px 24px rgba(0,0,0,.45)); }
/* A long model name (City Hatchback) is set smaller so it never breaks mid-word under the car. */
.sr .sr-title b.long { font-size: clamp(36px, 10vw, 48px); }
.sr-title em { position: relative; display: inline-flex; align-items: center; height: 26px; margin-top: 10px; padding: 0 11px; border-radius: 13px; font-style: normal; font-size: 12px; font-weight: 500; letter-spacing: .02em; color: #e4e4e7; background: rgba(255,255,255,.04); white-space: nowrap; }
.sr-count { position: absolute; z-index: 3; top: 10px; right: 18px; font-size: 12px; font-weight: 500; letter-spacing: .06em; color: rgba(255,255,255,.6); font-variant-numeric: tabular-nums; }
.sr-count b { color: #fff; font-weight: 600; }
.sr-car, .sr-refl { position: absolute; left: 18px; right: 18px; top: 86px; bottom: 118px; display: flex; align-items: flex-end; justify-content: center; }
.sr-car { z-index: 2; animation: sr-in .5s ease both; }
.sr-car svg, .sr-car img, .sr-refl svg, .sr-refl img { width: 100%; height: 100%; display: block; overflow: hidden; }
.sr-car svg, .sr-car img { filter: drop-shadow(0 18px 18px rgba(0,0,0,.55)); }
.sr-car img, .sr-refl img { object-fit: contain; object-position: 50% 100%; }
/* The floor reflection: the same cut-out flipped under the tyres, fading out within a third of its height. */
.sr-refl { z-index: 1; pointer-events: none; transform: translateY(100%) scaleY(-1); opacity: .26; animation: sr-fade .5s ease both;
  -webkit-mask-image: linear-gradient(to top, #000 0%, rgba(0,0,0,0) 30%); mask-image: linear-gradient(to top, #000 0%, rgba(0,0,0,0) 30%); }
@keyframes sr-in { from { opacity: 0; transform: translateX(14px); } to { opacity: 1; transform: none; } }
@keyframes sr-fade { from { opacity: 0; } to { opacity: .26; } }
@media (prefers-reduced-motion: reduce) { .sr-car, .sr-refl { animation: none; } }
.sr-floor { position: absolute; z-index: 1; left: 12%; right: 10%; bottom: 108px; height: 22px; border-radius: 50%; background: radial-gradient(closest-side, rgba(0,0,0,.85), rgba(0,0,0,0)); }
.sr-arrow { position: absolute; z-index: 3; bottom: 12px; width: 44px; height: 44px; border-radius: 50%; border: 0; background: rgba(14,14,16,.72); color: #fff; display: grid; place-items: center; cursor: pointer; padding: 0; box-shadow: 0 6px 20px rgba(0,0,0,.5); }
.sr-arrow.p { right: 70px; } .sr-arrow.n { right: 18px; }
.sr-arrow.n { background: linear-gradient(180deg, #fff 0%, #d6d6db 100%); color: #0a0a0b; box-shadow: inset 0 -2px 4px rgba(0,0,0,.12), 0 6px 20px rgba(255,255,255,.12); }
.sr-arrow.n::before { display: none; }
/* Progress bar in place of dots: one segment per model, the shown one lit. Each segment is a real button. */
.sr-seg { position: absolute; z-index: 3; left: 18px; right: 18px; bottom: 74px; display: flex; gap: 4px; }
.sr-seg button { position: relative; flex: 1; min-width: 0; height: 20px; padding: 0; border: 0; background: none; cursor: pointer; }
.sr-seg button::after { content: ''; position: absolute; left: 0; right: 0; top: 9px; height: 3px; border-radius: 2px; background: rgba(255,255,255,.18); }
.sr-seg button[aria-current="true"]::after { background: #fff; box-shadow: 0 0 8px rgba(255,255,255,.6); }
.sr-price { position: absolute; z-index: 3; left: 18px; bottom: 12px; }
.sr-price small { display: block; font-size: 13px; font-style: italic; color: rgba(255,255,255,.62); }
.sr-price b { display: block; font: italic 900 clamp(28px, 8vw, 36px)/1.1 var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-variant-numeric: tabular-nums; }
.sr-facts { display: none; }
.sr-tabs { display: flex; margin: 18px 0 0; padding: 0 18px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid rgba(255,255,255,.1); }
.sr-tabs::-webkit-scrollbar { display: none; }
.sr-tabs button { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 8px; height: 50px; padding: 0 16px; border: 0; background: transparent; color: rgba(255,255,255,.85); font: 500 14px inherit; font-family: inherit; cursor: pointer; position: relative; }
.sr-tabs button em { font-style: normal; font-size: 12px; color: rgba(255,255,255,.55); }
.sr-tabs button[aria-pressed="true"] { color: #fff; font-weight: 600; }
.sr-tabs button[aria-pressed="true"]::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 3px; background: var(--ap-a, #dc2626); }
@media (min-width: 600px) and (max-width: 1099px) {
  .sr-in { padding: 60px 36px 0; }
  .sr-stage { height: 470px; margin: 16px -36px 0; }
  .sr-stage.has-line { height: 510px; }
  .sr-title { left: 36px; } .sr-count { right: 36px; }
  .sr-car, .sr-refl { left: 8%; right: 8%; top: 110px; bottom: 120px; }
  .sr-stage.has-line .sr-car, .sr-stage.has-line .sr-refl { top: 150px; }
  .sr-seg { left: 36px; right: 36px; } .sr-price { left: 36px; } .sr-arrow.p { right: 92px; } .sr-arrow.n { right: 36px; }
  .sr-tabs { padding: 0 36px; }
}
@media (min-width: 1100px) {
  .ap .aph.sr { background: radial-gradient(820px 540px at 70% 52%, #2c2c31 0%, #16161a 46%, #070708 80%, #000 100%), #000; }
  .sr-in { grid-template-columns: minmax(0, 500px) minmax(0, 1fr); column-gap: 24px; padding: 52px 54px 0; min-height: 480px; align-items: center; }
  .sr-av { width: 128px; height: 128px; } .sr-av > i { font-size: 52px; }
  .sr-id { gap: 22px; }
  .sr .sr-name { font-size: clamp(46px, 4.4vw, 64px); }
  .sr-role { font-size: 15px; }
  .sr-tile { padding: 14px 18px; } .sr-tile b { font-size: 22px; }
  .sr-meta { margin-top: 22px; font-size: 15px; }
  .sr-cta { margin-top: 28px; } .sr-cta .ap-btn { font-size: 18px; height: 58px; max-width: 320px; } .sr-save { height: 58px; font-size: 18px; }
  .sr-sl { display: inline; } .sr-save { width: auto; padding: 0 22px; }
  .sr-text { display: block; grid-column: 1; grid-row: 1; }
  .sr-tiles, .sr-meta, .sr-cta { order: 0; }
  .sr-tiles { margin-top: 28px; }
  .sr-stage, .sr-stage.has-line { order: 0; grid-column: 2; grid-row: 1; height: 480px; margin: 0; }
  .sr-glow { left: 8%; right: -14%; bottom: 10px; height: 320px; }
  .sr-title { left: 4px; top: 14px; } .sr-title em { margin-top: 22px; height: 30px; padding: 0 13px; border-radius: 15px; font-size: 14px; } .sr-title span { font-size: 18px; }
  .sr .sr-title b { font-size: clamp(84px, 8vw, 124px); }
  .sr .sr-title b.long { font-size: clamp(52px, 4.6vw, 72px); }
  .sr-count { top: 22px; right: 0; font-size: 14px; }
  .sr-car, .sr-refl, .sr-stage.has-line .sr-car, .sr-stage.has-line .sr-refl { inset: 78px 20px 82px 170px; }
  .sr-floor { bottom: 72px; left: 26%; right: 6%; }
  .sr-arrow { bottom: auto; top: 50%; width: 52px; height: 52px; } .sr-arrow.p { left: 0; right: auto; } .sr-arrow.n { right: -44px; }
  .sr-seg { left: 34%; right: 10%; bottom: 74px; }
  .sr-price { left: 4px; bottom: 6px; } .sr-price small { font-size: 19px; } .sr-price b { font-size: 52px; }
  .sr-facts { display: none; position: absolute; z-index: 3; right: 6px; bottom: 8px; }
  .sr-facts div { padding: 0 30px; text-align: center; border-left: 1px solid rgba(255,255,255,.1); }
  .sr-facts div:first-child { border-left: 0; }
  .sr-facts b { display: block; font-size: 18px; font-weight: 600; }
  .sr-facts span { display: block; margin-top: 6px; font-size: 16px; color: rgba(255,255,255,.62); }
  .sr-tabs { margin: 36px 54px 0; padding: 0; } .sr-tabs button { flex: 1; justify-content: center; font-size: 16px; }
}
/* Three spec facts beside the price only where both fit (they overlapped "RM 89,800" on a narrow desktop). */
@media (min-width: 1360px) { .sr-facts { display: flex; } }
`;

export default function ShowroomHero({ profile, cars, topButtons, waHref, waIcon, firstName, sellerKind, isVerified, soldCount, forSale, reviews, replyLabel, place, socials, socialIcons, types, pickedType, onPickType, shareCopied, onShare }) {
  const list = cars || [];
  const [idx, setIdx] = useState(0);
  useEffect(() => { setIdx(0); }, [list.map((c) => c.id).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = list.length;
  const at = Math.min(idx, Math.max(0, n - 1));
  const car = list[at];
  const infos = useNewCarInfos(list.filter((c) => c.card).map((c) => c.id));
  const info = car?.card ? infos[car.id] : null;
  const vs = (info?.variants || []).filter(Boolean);
  const cheapest = vs.slice().sort((a, b) => (Number(a.price) || 1e12) - (Number(b.price) || 1e12))[0];
  const price = car ? fromPrice({ selling_price: car.price }, info) : null;
  // The chip under the model = the engine + economy from the spec sheet, never a slogan.
  const sp = cheapest?.specs || {};
  const line = [sp.engine, sp.fuel_kml ? `${sp.fuel_kml} km/l` : null].filter(Boolean).join(' · ');
  const facts = cheapest ? modelFacts(sp).slice(0, 3).map((f) => (f.label.length > 10 ? { ...f, label: 'power' } : f)) : [];
  const step = (d) => setIdx((i) => (((i + d) % n) + n) % n);
  const role = profile.job_title || sellerKind;
  const hasRating = reviews && reviews.count > 0;
  const reply = replyShort(replyLabel);
  // Measured only, and only what exists: a new seller sees "For sale" alone until the rest is earned
  // (reply time after 5 answered chats, cars sold after a closed deal on Drevo, rating after a review).
  const tiles = [
    { k: 'fs', v: forSale, l: 'For sale', t: 'Cars on this page right now' },
    reply && { k: 'rp', v: reply, l: 'Reply time', t: 'Measured on chat' },
    soldCount > 0 && { k: 'sd', v: soldCount, l: soldCount === 1 ? 'Car sold' : 'Cars sold', t: 'Counted from closed deals on Drevo' },
    hasRating && { k: 'rv', v: <>{reviews.avg.toFixed(1)}<i>/5</i></>, l: `${reviews.count} ${reviews.count === 1 ? 'review' : 'reviews'}`, t: 'From buyer reviews' },
  ].filter(Boolean);
  const soc = Array.isArray(socials) ? socials.filter((so) => socialIcons?.[so.key]) : [];

  const initial = (profile.full_name || 'A')[0].toUpperCase();
  // One word stays on one line and shrinks; two or more wrap at spaces, at most 2 lines (useFitText).
  const nameRef = useFitText(profile.full_name);
  // The car art, drawn twice: the car, and its reflection on the floor (hidden from screen readers).
  const art = (c, shown) => (c.box
    ? (
      <svg viewBox={`${c.box.x * c.box.ar} ${c.box.y} ${c.box.w * c.box.ar} ${c.box.h}`} preserveAspectRatio="xMidYMax meet" {...(shown ? { role: 'img', 'aria-label': `${c.brand} ${c.model}` } : { 'aria-hidden': 'true' })}>
        <image href={cdnImg(c.url, 960, 82)} x="0" y="0" width={c.box.ar} height="1" preserveAspectRatio="none" />
      </svg>
    )
    : <img src={cdnImg(c.url, 960, 82)} alt={shown ? `${c.brand} ${c.model}` : ''} />);
  return (
    <header className="aph sr">
      <style>{CSS}</style>
      <div className="sr-wrap">
      {topButtons}
      <div className="sr-in">
        <div className="sr-text">
          <div className="sr-id">
            <span className="sr-av">
              {profile.avatar_url
                ? <img src={cdnImg(profile.avatar_url, 320, 80)} alt={profile.full_name} width="128" height="128" />
                : <i aria-hidden="true">{initial}</i>}
            </span>
            <div style={{ minWidth: 0 }}>
              <h1 className="sr-name" ref={nameRef}>
                {profile.full_name}
                {/* Only is_verified (granted by a person after an ID check) may say "verified" on a public page. */}
                {isVerified && (
                  <svg viewBox="0 0 24 24" role="img" aria-label="Verified by Drevo"><circle cx="12" cy="12" r="11" fill="#fff" /><path d="M7.3 12.4l3.1 3.1 6.3-6.6" stroke="#0a0a0b" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                )}
              </h1>
              {role && <p className="sr-role">{role}</p>}
              {soc.length > 0 && (
                <div className="sr-soc">
                  {soc.map((so) => <a key={so.key} href={so.href} target="_blank" rel="noopener noreferrer" className="sr-ico sh" title={so.label} aria-label={so.label}>{socialIcons[so.key]}</a>)}
                </div>
              )}
            </div>
          </div>
          <div className="sr-tiles sh">
            {tiles.map((t) => <div key={t.k} className="sr-tile" title={t.t}><b>{t.v}</b><small>{t.l}</small></div>)}
          </div>
          {place && <div className="sr-meta"><span><MapPin />{place}</span></div>}
          <div className="sr-cta">
            {waHref && <a href={waHref} target="_blank" rel="noopener noreferrer" className="ap-btn">{waIcon}<span>WhatsApp {firstName}</span></a>}
            <button type="button" className="sr-save sh" onClick={onShare} aria-label="Share this page">{shareCopied ? <Check size={18} /> : <Share2 size={18} />}<span className="sr-sl">{shareCopied ? 'Copied' : 'Share'}</span></button>
          </div>
        </div>
        {car && (
          <div className={`sr-stage keep-alpha${line ? ' has-line' : ''}`}>
            <div className="sr-glow" aria-hidden="true" />
            <div className="sr-title" key={`t${car.id}`}>
              <span>{car.brand}</span>
              <b className={String(car.model || '').length > 9 ? 'long' : undefined}>{car.model}</b>
              {line && <em className="sh">{line}</em>}
            </div>
            {n > 1 && <span className="sr-count" aria-label={`Model ${at + 1} of ${n}`}><b>{pad2(at + 1)}</b> / {pad2(n)}</span>}
            <div className="sr-floor" aria-hidden="true" />
            {/* The photo is cropped to the car's own outline (the same box the Car ring uses), so the box's front edge and
                tyre line ARE the car's: the insets put them exactly where the design wants them. */}
            <div className="sr-refl" key={`r${car.id}`}>{art(car, false)}</div>
            <div className="sr-car" key={car.id}>{art(car, true)}</div>
            {n > 1 && (
              <>
                <div className="sr-seg">{list.map((c, i) => <button key={c.id} type="button" aria-label={`${c.brand} ${c.model}`} aria-current={i === at} onClick={() => setIdx(i)} />)}</div>
                <button type="button" className="sr-arrow p sh" onClick={() => step(-1)} aria-label="Previous model"><ChevronLeft size={22} /></button>
                <button type="button" className="sr-arrow n" onClick={() => step(1)} aria-label="Next model"><ChevronRight size={22} /></button>
              </>
            )}
            {price > 0 && <div className="sr-price"><small>From</small><b>{formatRm(price)}</b></div>}
            {facts.length > 0 && <div className="sr-facts">{facts.map((f) => <div key={f.label}><b>{f.value}</b><span>{f.label}</span></div>)}</div>}
          </div>
        )}
      </div>
      {types.length > 1 && (
        <div className="sr-tabs" role="group" aria-label="Body type">
          <button type="button" aria-pressed={!pickedType} onClick={() => onPickType('')}>All vehicles <em>{forSale}</em></button>
          {types.map(([t, c]) => <button key={t} type="button" aria-pressed={pickedType === t} onClick={() => onPickType(t)}>{t} <em>{c}</em></button>)}
        </div>
      )}
      </div>
    </header>
  );
}
