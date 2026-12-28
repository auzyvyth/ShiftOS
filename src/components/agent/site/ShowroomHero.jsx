import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import { Share2, Check, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { cdnImg } from '../../../utils/img';
import { fromPrice } from '../../../utils/configurator';
import { modelFacts, rm as formatRm } from '../../../utils/newCars';
import { useNewCarInfos } from '../../newcar/NewCarListingInfo';
import useFitText from '../../../hooks/useFitText';
import { carSizeK } from '../../../utils/carSize';
import { LOGOS } from '../../../config/brandLogos';

// SHOWROOM-HERO (owner, 2026-11-29): the Premium page's third hero layout (`hl=showroom`).
// A dark band: the seller's chips, the model's name huge, ONE cut-out car on a floor, price + three facts.
// Every word is a fact we hold (profile row, the model's spec sheet, measured reply time, review rows):
// nothing is typed in here, and a block with no data behind it is not drawn (no reviews = no stars).
// The cars are the seller's own cars for one brand (useRingCars / ringCarsFor in CarRing.jsx, the same list the
// business card's ring uses), so the arrows page through the models they actually sell.
// PHOTO-FRAME (owner, 2026-12-22): a car with no cut-out comes with `box.full` (CarRing.jsx FULL_BOX) and is drawn
// as its whole photo in ONE uniform frame: 80% of the stage width, 4:3, corners rounded 14px, no border, no
// reflection, no shadow (.sr-car--photo / .sr-photo below). A cut-out car is drawn exactly as before.
// MATTE-GLOSS (owner, 2026-12-13): the stats sit in one strip under the name, so each fact shows ONCE in the hero
// (the old trust bar below repeated reply time + cars sold, and the Verified tile repeated the badge).

// "Usually replies within 15 minutes" (replyTimeLabel) -> "15 min" for the strip. Same buckets, shorter words.
const REPLY_SHORT = [['within 5 minutes', '5 min'], ['within 15 minutes', '15 min'], ['within an hour', '1 hour'], ['within a few hours', 'Few hours'], ['within a day', '1 day'],
  ['dalam 5 minit', '5 min'], ['dalam 15 minit', '15 min'], ['dalam sejam', '1 jam'], ['dalam beberapa jam', 'Beberapa jam'], ['dalam sehari', '1 hari']];
function replyShort(label) {
  // Match the whole "within ..." phrase: "15 minutes" also ends in "5 minutes".
  const hit = label && REPLY_SHORT.find(([k]) => label.endsWith(k));
  return hit ? hit[1] : null;
}
const pad2 = (x) => String(x).padStart(2, '0');

// BRAND-LOGO (owner, 2026-12-20: "Add the logo"): the brand line over the model name carries the brand's logo
// from the ONE map (src/config/brandLogos.js), drawn white like the words. A brand with no logo there keeps the
// words only. Matched without case, because a car's brand is typed by sellers ("PROTON", "proton").
const logoFor = (brand) => {
  const key = Object.keys(LOGOS).find((k) => k.toLowerCase() === String(brand || '').trim().toLowerCase());
  return key ? LOGOS[key] : null;
};

const CSS = `
/* The band runs edge to edge of the screen but its CONTENT sits in the page's own column (.ap-shell), so the
   photo, name, car and price line up with every section below it at every width (they were 2-126px off).
   Only the paint is full bleed: ::before (colour) and ::after (grain) reach out to the screen edges.
   MATTE-GLOSS (owner, 2026-12-13): matte black with a film grain, a graphite pool of light behind the car, the seller's
   colour glowing under it (no white beams: owner, "the lights are a little over, keep the purple ones"), and every
   control a matte surface with a thin shiny rim (.sh). */
.ap .aph.sr { position: relative; margin: 0; border-radius: 0; overflow: visible; overflow-y: clip; color: #fff; isolation: isolate; background: none; }
.ap .aph.sr::before, .ap .aph.sr::after { content: ''; position: absolute; top: 0; bottom: 0; left: calc(50% - 50vw); right: calc(50% - 50vw); pointer-events: none; }
.ap .aph.sr::before { z-index: -1; background: radial-gradient(560px 400px at 50% 420px, #2c2c31 0%, #16161a 46%, #070708 80%, #000 100%), #000; }
.ap .aph.sr::after { z-index: 0; opacity: .07; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); background-size: 180px 180px; }
.sr-wrap { position: relative; z-index: 1; }
/* Back sits on the column edge, over the photo's left edge. */
.ap .aph.sr .ap-back { left: 0; }
.ap .aph.sr .ap-owner { right: 0; }
/* The shiny rim: a 1px gradient ring drawn over any matte surface, whatever its fill. The element must be positioned. */
.sr .sh::before { content: ''; position: absolute; inset: 0; border-radius: inherit; corner-shape: inherit; padding: 1px; pointer-events: none;
  background: linear-gradient(160deg, rgba(255,255,255,.55) 0%, rgba(255,255,255,.10) 30%, rgba(255,255,255,.04) 60%, rgba(255,255,255,.30) 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); mask-composite: exclude; }
.sr-in { display: grid; grid-template-columns: minmax(0, 1fr); padding: 60px 0 0; container-type: inline-size; }
.sr-text { display: contents; }
.sr-id { order: 0; display: flex; align-items: center; gap: 16px; }
/* Photo in a polished ring: white catching the light, the seller's colour, graphite, and a soft glow in their colour. */
.sr-av { position: relative; flex: none; width: 92px; height: 92px; box-sizing: border-box; padding: 3px; border-radius: 50%;
  background: linear-gradient(150deg, #fff 0%, var(--ap-a, #dc2626) 38%, #2a2a2e 64%, var(--ap-a, #dc2626) 100%);
  box-shadow: 0 0 22px rgba(var(--ap-rgb, 220,38,38), .35), 0 14px 30px rgba(0,0,0,.5); }
.sr-av > img, .sr-av > i { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: grid; place-items: center; font: italic 900 38px/1 var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-style: italic; background: #15171c; color: #fff; box-shadow: 0 0 0 3px #000; }
/* Gloss on the big words: white at the top falling to silver. background-clip:text only paints inside the box, so
   the box gets room for the italic's last letter (right) and for g / y tails (bottom); the bottom room is taken back
   with a negative margin, so nothing below moves. */
.sr .sr-name, .sr .sr-title b, .sr-price b, .sr-tile b { background: linear-gradient(180deg, #fff 30%, #a8a8b0 100%); -webkit-background-clip: text; background-clip: text; color: transparent; padding-right: .16em; }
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
/* All four numbers in a narrow column ("REPLY TI..." on a small phone): two rows of two, nothing cut. The column is
   .sr-text on desktop and .sr-in on a phone (.sr-text has no box there). */
@container (max-width: 435px) {
  .sr-tiles:has(.sr-tile:nth-child(4)) { grid-auto-flow: row; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sr-tiles:has(.sr-tile:nth-child(4)) .sr-tile:nth-child(3) { border-left: 0; }
  .sr-tiles:has(.sr-tile:nth-child(4)) .sr-tile:nth-child(n+3) { border-top: 1px solid rgba(255,255,255,.08); }
}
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
/* The stage. Phone + tablet: one column in normal flow, so a long model name or the engine chip pushes the car down
   instead of hiding under it: brand + model, the car on its reflection, the progress bar, then price + arrows.
   CAR SIZE: --car-w is the width a long car (carSize.js REF_AR) gets; every car is drawn at the same AREA as that
   (carSizeK, the rule the ring and the model picker use), so an SUV and a long sedan read as the same size. The car
   box is --car-w / 2.136 tall: room for the squarest car we show (a hatchback, ~1.75) at that same area. Inside the
   box the full width is read back from its height (100cqh * 2.136), so it is right in both layouts. */
.sr-stage { position: relative; order: 2; margin-top: 16px; display: grid; grid-template-columns: minmax(0, 1fr); --car-w: min(86vw, 580px); --nm: clamp(48px, 15vw, 72px); --sp: 16px; --ch: 26px; }
.sr-glow { position: absolute; z-index: 0; left: -12%; right: -12%; bottom: 30px; height: 210px; border-radius: 50%; pointer-events: none; background: radial-gradient(closest-side, rgba(var(--ap-rgb, 220,38,38), .32), rgba(var(--ap-rgb, 220,38,38), 0)); }
.sr-title { grid-row: 1; position: relative; z-index: 1; max-width: calc(100% - 72px); pointer-events: none; }
.sr-title span { display: block; font-size: 12px; letter-spacing: .38em; font-weight: 700; font-style: italic; text-transform: uppercase; color: rgba(255,255,255,.78); }
/* BRAND-LOGO: the logo sits left of the brand word, white (any colour logo turns white), the same see-through as the
   words. Its negative margins keep the brand line exactly as tall as the words alone, so the name, car and price
   below do not move (STATIC SLOTS) whether a brand has a logo or not. */
.sr-title span.has-logo { display: flex; align-items: center; gap: .7em; }
.sr-logo { flex: none; height: 2em; width: auto; max-width: 5em; margin: -.5em 0; object-fit: contain; filter: brightness(0) invert(1); opacity: .78; }
.sr .sr-title b { display: block; margin-top: 4px; font: italic 900 clamp(48px, 15vw, 72px)/.95 var(--xd-font-body, 'Outfit', system-ui, sans-serif); letter-spacing: -.03em; overflow-wrap: anywhere; filter: drop-shadow(0 6px 24px rgba(0,0,0,.45)); }
/* A long model name (City Hatchback) is set smaller so it never breaks mid-word. */
.sr .sr-title b.long { font-size: clamp(36px, 10vw, 48px); }
.sr-title em { position: relative; z-index: 3; display: inline-flex; align-items: center; height: 26px; margin-top: 10px; padding: 0 11px; border-radius: 13px; font-style: normal; font-size: 12px; font-weight: 500; letter-spacing: .02em; color: #e4e4e7; background: rgba(24,24,27,.85); white-space: nowrap; }
.sr-count { position: absolute; z-index: 3; top: 4px; right: 0; font-size: 12px; font-weight: 500; letter-spacing: .06em; color: rgba(255,255,255,.6); font-variant-numeric: tabular-nums; }
.sr-count b { color: #fff; font-weight: 600; }
.sr-car, .sr-refl { grid-row: 2; grid-column: 1; position: relative; height: calc(var(--car-w) / 2.136); margin-top: 14px; container-type: size; display: flex; align-items: flex-end; justify-content: center; }
.sr-car { z-index: 2; animation: sr-in .5s ease both; }
.sr-car svg, .sr-refl svg { flex: none; display: block; overflow: hidden; aspect-ratio: var(--ar, 2); height: auto;
  width: min(calc(var(--k, 1) * min(100cqw, 100cqh * 2.136)), calc(100cqh * var(--ar, 2))); }
.sr-car img, .sr-refl img { width: 100%; height: 100%; display: block; object-fit: contain; object-position: 50% 100%; }
.sr-car svg, .sr-car img { filter: drop-shadow(0 18px 18px rgba(0,0,0,.55)); }
/* PHOTO-FRAME: a whole photo (not a cut-out) in one frame, the same size for every car. The box gives up
   container-type: size (its height comes from the photo; size containment would make it 0 tall). */
.sr-car.sr-car--photo { height: auto; container-type: normal; align-items: center; }
.sr-photo { display: block; flex: none; width: 80%; aspect-ratio: 4 / 3; border-radius: 14px; overflow: hidden; }
.sr-car .sr-photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 50%; filter: none; }
/* Phone + tablet: when the list mixes photos and cut-outs, a cut-out's box is as tall as the photo frame (80% of the
   stage width x 3/4 = 60cqw of .sr-in), so the bar and price below do not jump between cars (STATIC SLOTS). */
@media (max-width: 1023.98px) { .sr-stage--photo .sr-car:not(.sr-car--photo), .sr-stage--photo .sr-refl { height: 60cqw; } }
/* The floor reflection: the same cut-out flipped under the tyres, fading out within a third of its height. */
.sr-refl { z-index: 1; pointer-events: none; transform: translateY(100%) scaleY(-1); opacity: .26; animation: sr-fade .5s ease both;
  -webkit-mask-image: linear-gradient(to top, #000 0%, rgba(0,0,0,0) 30%); mask-image: linear-gradient(to top, #000 0%, rgba(0,0,0,0) 30%); }
@keyframes sr-in { from { opacity: 0; transform: translateX(14px); } to { opacity: 1; transform: none; } }
@keyframes sr-fade { from { opacity: 0; } to { opacity: .26; } }
.sr-title, .sr-price { animation: sr-in .5s ease both; }
@media (prefers-reduced-motion: reduce) { .sr-car, .sr-refl, .sr-title, .sr-price { animation: none; } }
.sr-floor { grid-row: 2; grid-column: 1; position: relative; z-index: 1; align-self: end; height: 22px; margin: 0 10% -11px 12%; border-radius: 50%; background: radial-gradient(closest-side, rgba(0,0,0,.85), rgba(0,0,0,0)); }
.sr-arrow { position: absolute; z-index: 3; bottom: 12px; width: 44px; height: 44px; border-radius: 50%; border: 0; background: rgba(14,14,16,.72); color: #fff; display: grid; place-items: center; cursor: pointer; padding: 0; box-shadow: 0 6px 20px rgba(0,0,0,.5); }
.sr-arrow.p { right: 52px; } .sr-arrow.n { right: 0; }
.sr-arrow.n { background: linear-gradient(180deg, #fff 0%, #d6d6db 100%); color: #0a0a0b; box-shadow: inset 0 -2px 4px rgba(0,0,0,.12), 0 6px 20px rgba(255,255,255,.12); }
.sr-arrow.n::before { display: none; }
/* Progress bar in place of dots: one segment per model, the shown one lit. Each segment is a real button. */
.sr-seg { grid-row: 3; position: relative; z-index: 3; margin-top: 24px; display: flex; gap: 4px; }
.sr-seg button { position: relative; flex: 1; min-width: 0; height: 20px; padding: 0; border: 0; background: none; cursor: pointer; }
.sr-seg button::after { content: ''; position: absolute; left: 0; right: 0; top: 9px; height: 3px; border-radius: 2px; background: rgba(255,255,255,.18); }
.sr-seg button[aria-current="true"]::after { background: #fff; box-shadow: 0 0 8px rgba(255,255,255,.6); }
.sr-price { grid-row: 4; position: relative; z-index: 3; justify-self: start; max-width: calc(100% - 112px); margin: 8px 0 12px; }
.sr-car + .sr-price { margin-top: 32px; }
.sr-price small { display: block; font-size: 13px; font-style: italic; color: rgba(255,255,255,.62); }
.sr-price b { display: block; font: italic 900 clamp(28px, 8vw, 36px)/1.1 var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-variant-numeric: tabular-nums; white-space: nowrap; }
.sr-facts { display: none; }
.sr-tabs { display: flex; margin: 18px 0 0; padding: 0; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid rgba(255,255,255,.1); }
.sr-tabs::-webkit-scrollbar { display: none; }
.sr-tabs button { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 8px; height: 50px; padding: 0 16px; border: 0; background: transparent; color: rgba(255,255,255,.85); font: 500 14px inherit; font-family: inherit; cursor: pointer; position: relative; }
.sr-tabs button em { font-style: normal; font-size: 12px; color: rgba(255,255,255,.55); }
.sr-tabs button[aria-pressed="true"] { color: #fff; font-weight: 600; }
.sr-tabs button[aria-pressed="true"]::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 3px; background: var(--ap-a, #dc2626); }
/* STATIC SLOTS (owner, 2026-12-14: "nothing goes up and down, it only slides sideways"): paging to another model must not
   move the price, the bar or the location row. So on a phone / tablet the title is three FIXED rows (brand, name, engine
   chip) whether or not the model has a chip, the name is one line (useFitText shrinks it, never wraps), the gap above the
   car is one number, and the price slot is always there. The desktop stage is already absolute + fixed height. */
@media (max-width: 1023.98px) {
  .sr-title { display: grid; grid-template-rows: var(--sp) calc(var(--nm) * .95 + 4px) calc(var(--ch) + 10px); align-content: start; justify-items: start; }
  .sr-title span { height: var(--sp); line-height: var(--sp); }
  .sr .sr-title b { align-self: center; overflow-wrap: normal; }
  .sr-title em { align-self: start; }
  .sr-car, .sr-refl { margin-top: 6px; }
}
/* Tablet, and "desktop site" on a phone (~980px): still one column, every part a step up, and the stats + buttons
   capped so they do not stretch across a wide screen. */
@media (min-width: 600px) {
  .sr-tiles, .sr-cta { max-width: 560px; }
  .sr-sl { display: inline; } .sr-save { width: auto; padding: 0 22px; }
  .sr-stage { --nm: clamp(72px, 9vw, 88px); --sp: 18px; --ch: 28px; }
  .sr-title span { font-size: 14px; }
  .sr .sr-title b { font-size: clamp(72px, 9vw, 88px); }
  .sr .sr-title b.long { font-size: clamp(48px, 6vw, 60px); }
  .sr-title em { height: 28px; padding: 0 12px; border-radius: 14px; font-size: 13px; }
  .sr-count { font-size: 13px; }
  .sr-price { max-width: calc(100% - 124px); }
  .sr-price small { font-size: 15px; } .sr-price b { font-size: 44px; }
  .sr-arrow { width: 48px; height: 48px; bottom: 14px; } .sr-arrow.p { right: 58px; }
}
@media (min-width: 768px) {
  .sr-av { width: 112px; height: 112px; } .sr-av > i { font-size: 46px; }
  .sr-id { gap: 20px; }
  .sr .sr-name { font-size: clamp(46px, 5.6vw, 56px); }
  .sr-role { font-size: 15px; }
}
/* Desktop: the seller on the left, the stage on the right. The car is centred in the stage with the big name behind
   it; the progress bar under the car; price, spec facts and arrows on one row at the foot. The stage's height follows
   its width (container units of .sr-in), so the car keeps the same share of the screen from 1024px to a wide monitor. */
@media (min-width: 1024px) {
  .ap .aph.sr::before { background: radial-gradient(820px 540px at 70% 52%, #2c2c31 0%, #16161a 46%, #070708 80%, #000 100%), #000; }
  .sr-in { container-type: inline-size; grid-template-columns: clamp(380px, 34vw, 500px) minmax(0, 1fr); column-gap: 32px; padding: 52px 0 0; align-items: center; }
  .sr-av { width: clamp(104px, 9vw, 128px); height: clamp(104px, 9vw, 128px); } .sr-av > i { font-size: clamp(42px, 3.6vw, 52px); }
  .sr-id { gap: 22px; }
  .sr .sr-name { font-size: clamp(46px, 4.4vw, 64px); }
  .sr-tiles, .sr-cta { max-width: none; }
  .sr-tile { padding: 14px 18px; } .sr-tile b { font-size: 22px; }
  .sr-meta { margin-top: 22px; font-size: 15px; }
  .sr-cta { margin-top: 28px; } .sr-cta .ap-btn { font-size: 18px; height: 58px; max-width: 320px; } .sr-save { height: 58px; font-size: 18px; }
  .sr-text { display: block; grid-column: 1; grid-row: 1; container-type: inline-size; }
  .sr-tiles, .sr-meta, .sr-cta { order: 0; }
  .sr-tiles { margin-top: 28px; }
  .sr-stage { display: block; order: 0; grid-column: 2; grid-row: 1; margin: 0;
    --car-w: min((100cqw - clamp(380px, 34vw, 500px) - 32px) * .84, 46vw, 720px);
    height: calc(var(--car-w) / 2.136 + 210px); }
  .sr-glow { left: 12%; right: -4%; bottom: 60px; height: 320px; }
  /* No z-index on the title: the name goes behind the car (the look), the engine chip stays in front of it. */
  .sr-title { position: absolute; z-index: auto; left: 0; top: 14px; max-width: calc(100% - 90px); }
  .sr-title span, .sr .sr-title b { position: relative; z-index: 1; }
  .sr-title span { font-size: 18px; }
  .sr-title em { margin-top: 22px; height: 30px; padding: 0 13px; border-radius: 15px; font-size: 14px; }
  .sr .sr-title b { font-size: clamp(84px, 8vw, 124px); }
  .sr .sr-title b.long { font-size: clamp(52px, 4.6vw, 72px); }
  .sr-count { top: 22px; right: 0; font-size: 14px; }
  /* The car box: 78px from the top (under the brand line, over the name), 132px from the bottom (bar + price row),
     and 16% in from the left so the engine chip under the name keeps its corner. */
  .sr-car, .sr-refl { position: absolute; top: 78px; bottom: 132px; left: 16%; right: 0; height: auto; margin: 0; }
  .sr-floor { position: absolute; bottom: 121px; left: 28%; right: 8%; margin: 0; }
  /* PHOTO-FRAME on desktop: a whole photo cannot sit over the big name the way a cut-out does (it would hide it), so
     when the list has any photo car the stage grows and the frame sits UNDER the name, over the bar + price row.
     Frame = 80% of the stage width, at most 520px wide, 4:3. --ph-w is measured in .sr-in's container units (the
     stage's own width is 100cqw - the left column - the gap). The stage height stays the same for every car
     (STATIC SLOTS): 214px title area + the frame + 132px foot. */
  .sr-stage.sr-stage--photo { --ph-w: min((100cqw - clamp(380px, 34vw, 500px) - 32px) * .8, 520px); height: calc(var(--ph-w) * 3 / 4 + 214px + 132px); }
  .sr-car.sr-car--photo { top: 214px; left: 0; right: 0; bottom: 132px; align-items: center; }
  .sr-car--photo .sr-photo { width: var(--ph-w); }
  .sr-seg { position: absolute; left: 0; right: 0; bottom: 96px; margin: 0; }
  .sr-price { position: absolute; left: 0; bottom: 6px; margin: 0; max-width: none; }
  .sr-price small { font-size: 19px; } .sr-price b { font-size: clamp(40px, 3.4vw, 52px); }
  .sr-arrow { width: 52px; height: 52px; bottom: 16px; } .sr-arrow.p { right: 62px; }
  .sr-facts { position: absolute; z-index: 3; right: 138px; bottom: 16px; }
  .sr-facts div { padding: 0 20px; text-align: center; border-left: 1px solid rgba(255,255,255,.1); }
  .sr-facts div:first-child { border-left: 0; }
  .sr-facts b { display: block; font-size: 17px; font-weight: 600; }
  .sr-facts span { display: block; margin-top: 4px; font-size: 14px; color: rgba(255,255,255,.62); }
  .sr-tabs { margin: 36px 0 0; } .sr-tabs button { flex: 1; justify-content: center; font-size: 16px; }
}
/* The three spec facts sit between the price and the arrows only where all three fit on one row. */
@media (min-width: 1366px) { .sr-facts { display: flex; } }
`;

export default function ShowroomHero({ profile, cars, topButtons, waHref, onWaTap, waIcon, firstName, sellerKind, isVerified, soldCount, forSale, models, total, reviews, replyLabel, place, socials, socialIcons, types, pickedType, onPickType, shareCopied, onShare }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ms';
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
  const facts = cheapest ? modelFacts(sp, lang).slice(0, 3).map((f) => (f.label.length > 10 ? { ...f, label: lang === 'ms' ? 'kuasa' : 'power' } : f)) : [];
  const step = (d) => setIdx((i) => (((i + d) % n) + n) % n);
  const role = profile.job_title || sellerKind;
  const hasRating = reviews && reviews.count > 0;
  const reply = replyShort(replyLabel);
  // Every tile always shows, even at 0 (owner, 2026-12-14: a missing tile makes the page look empty).
  // Numbers are still measured, never typed: 0 means none counted yet. Reply time stays hidden until
  // 5 answered chats (a made-up time would be worse than none). With no reviews the tile reads
  // "0 Reviews", never "0.0/5", which would look like a terrible rating.
  const tiles = [
    // STOCK-VS-CATALOGUE: a seller with only model cards gets a model count, never a "for sale" one.
    !forSale && models
      ? { k: 'fs', v: models, l: t('ap.newModels'), t: t('apx.newModelsT') }
      : { k: 'fs', v: forSale, l: t('apx.forSale'), t: t('apx.forSaleT') },
    reply && { k: 'rp', v: reply, l: t('apx.replyTime'), t: t('apx.measured') },
    { k: 'sd', v: soldCount || 0, l: t('apx.carsSold', { count: soldCount || 0 }), t: t('apx.soldT') },
    hasRating
      ? { k: 'rv', v: <>{reviews.avg.toFixed(1)}<i>/5</i></>, l: t('apx.nReviews', { count: reviews.count }), t: t('apx.reviewsT') }
      : { k: 'rv', v: 0, l: t('ap2.reviews'), t: t('apx.reviewsT') },
  ].filter(Boolean);
  const soc = Array.isArray(socials) ? socials.filter((so) => socialIcons?.[so.key]) : [];

  const initial = (profile.full_name || 'A')[0].toUpperCase();
  // One word stays on one line and shrinks; two or more wrap at spaces, at most 2 lines (useFitText).
  const nameRef = useFitText(profile.full_name);
  // The model name is ONE line: it shrinks to fit, it never wraps, so the rows under it never move between models.
  const modelRef = useFitText(`${car?.id}:${car?.model}`, { maxLines: 1.2, min: 24 } /* 1.2: the gradient text's .14em padding is not a second line */);
  // CAR-SIZE: the car's own shape (width / height of its outline) and its share of the full width (same area rule).
  const carAr = car?.box ? (car.box.w * car.box.ar) / Math.max(0.0001, car.box.h) : 2;
  const carVars = { '--ar': carAr.toFixed(4), '--k': carSizeK(carAr).toFixed(4) };
  // The car art, drawn twice: the car, and its reflection on the floor (hidden from screen readers).
  const art = (c, shown) => (c.box?.full
    // PHOTO-FRAME: the whole photo in the uniform frame (only ever drawn once: a photo gets no reflection).
    ? <span className="sr-photo"><img src={cdnImg(c.url, 960, 82)} alt={shown ? `${c.brand} ${c.model}` : ''} /></span>
    : c.box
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
                  <svg viewBox="0 0 24 24" role="img" aria-label={t("apx.verifiedBy")}><circle cx="12" cy="12" r="11" fill="#fff" /><path d="M7.3 12.4l3.1 3.1 6.3-6.6" stroke="#0a0a0b" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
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
            {tiles.map((tl) => <div key={tl.k} className="sr-tile" title={tl.t}><b>{tl.v}</b><small>{tl.l}</small></div>)}
          </div>
          {place && <div className="sr-meta"><span><MapPin />{place}</span></div>}
          <div className="sr-cta">
            {waHref && <a href={waHref} target="_blank" rel="noopener noreferrer" className="ap-btn" onClick={onWaTap}>{waIcon}<span>WhatsApp {firstName}</span></a>}
            <button type="button" className="sr-save sh" onClick={onShare} aria-label={t('apx.sharePage')}>{shareCopied ? <Check size={18} /> : <Share2 size={18} />}<span className="sr-sl">{shareCopied ? t('apx.copied') : t('apx.share')}</span></button>
          </div>
        </div>
        {car && (
          <div className={`sr-stage keep-alpha${list.some((c) => c.box?.full) ? ' sr-stage--photo' : ''}`}>
            <div className="sr-glow" aria-hidden="true" />
            <div className="sr-title" key={`t${car.id}`}>
              <span className={logoFor(car.brand) ? 'has-logo' : undefined}>
                {logoFor(car.brand) && <img className="sr-logo" src={logoFor(car.brand)} alt="" />}
                {car.brand}
              </span>
              <b ref={modelRef} className={String(car.model || '').length > 9 ? 'long' : undefined}>{car.model}</b>
              {line && <em className="sh">{line}</em>}
            </div>
            {n > 1 && <span className="sr-count" aria-label={t("apx.modelN", { n: at + 1, total: n })}><b>{pad2(at + 1)}</b> / {pad2(n)}</span>}
            <div className="sr-floor" aria-hidden="true" />
            {/* The photo is cropped to the car's own outline (the same box the Car ring uses), so the box's front edge and
                tyre line ARE the car's: the insets put them exactly where the design wants them. */}
            {!car.box?.full && <div className="sr-refl" key={`r${car.id}`} style={carVars}>{art(car, false)}</div>}
            <div className={`sr-car${car.box?.full ? ' sr-car--photo' : ''}`} key={car.id} style={carVars}>{art(car, true)}</div>
            {n > 1 && (
              <>
                <div className="sr-seg">{list.map((c, i) => <button key={c.id} type="button" aria-label={`${c.brand} ${c.model}`} aria-current={i === at} onClick={() => setIdx(i)} />)}</div>
                <button type="button" className="sr-arrow p sh" onClick={() => step(-1)} aria-label={t("apx.prevModel")}><ChevronLeft size={22} /></button>
                <button type="button" className="sr-arrow n" onClick={() => step(1)} aria-label={t("apx.nextModel")}><ChevronRight size={22} /></button>
              </>
            )}
            {/* Always drawn (hidden when there is no price) so the slot keeps its height and nothing below it jumps. */}
            <div className="sr-price" key={`p${car.id}`} aria-hidden={price > 0 ? undefined : 'true'} style={price > 0 ? undefined : { visibility: 'hidden' }}><small>{t('apx.from')}</small><b>{price > 0 ? formatRm(price) : 'RM 0'}</b></div>
            {facts.length > 0 && <div className="sr-facts">{facts.map((f) => <div key={f.label}><b>{f.value}</b><span>{f.label}</span></div>)}</div>}
          </div>
        )}
      </div>
      {types.length > 1 && (
        <div className="sr-tabs" role="group" aria-label={t("apx.bodyType")}>
          <button type="button" aria-pressed={!pickedType} onClick={() => onPickType('')}>{t(models ? 'ap.all' : 'apx.allVehicles')} <em>{total}</em></button>
          {types.map(([ty, c]) => <button key={ty} type="button" aria-pressed={pickedType === ty} onClick={() => onPickType(ty)}>{ty} <em>{c}</em></button>)}
        </div>
      )}
      </div>
    </header>
  );
}
