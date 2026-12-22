import React, { useEffect, useMemo, useRef, useState } from 'react';
import { isSeeThroughPhoto, cdnImg } from '../../../utils/img';
import { seeThroughBox, knownSeeThroughBox } from '../../../utils/seeThrough';
import { carSizeK } from '../../../utils/carSize';
import { ChevronLeft, ChevronRight, Leaf } from 'lucide-react';
import { modelFacts, ecoKind, rm as formatRm } from '../../../utils/newCars';
import { fromPrice } from '../../../utils/configurator';
import { useNewCarInfos } from '../../newcar/NewCarListingInfo';

// CAR-RING (owner, 2026-11-26): the business card's top band. ONE brand's cars (the seller picks it
// in Settings > Your photo, saved as `hb` on the hero link; none picked = the brand with the most) go
// round a turntable, THREE on show at a time, the front one named at the top centre.
// - A real cut-out (corners see-through, any of a car's first 4 photos) is preferred. PHOTO-FRAME (owner,
//   2026-12-22: "make the frame uniform then, all images same size ... don't add borders, round the corners a
//   bit"): a car with no cut-out still takes part, with its FIRST photo shown whole in one uniform frame
//   (FULL_BOX below: 4:3, rounded, no border). Used by this ring AND ShowroomHero.jsx (`box.full`).
// - Every car is cropped to its own outline (seeThroughBox) and drawn at the SAME AREA (carSize.js; it was
//   the same width, which made long low cars look small), standing on
//   the SAME floor line, so the tyres land on one spot whatever empty margin the photo had (owner).
// - Movement is one continuous angle: a car's slot offset k maps to a point on the circle (sin for
//   across, cos for depth), so every car travels the same arc. A car grows as it reaches the front
//   (scaled from its tyres, so the landing never moves) and is lit brighter; no lift.
// Paused while hovered or the tab is hidden; under reduced motion it only turns on a tap.

const MAX_CARS = 24;
const STEP_MS = 3400;
const TURN_MS = 1100;
const SLOT_DEG = 58;     // angle between neighbours on the turntable
const SHOW = 1.5;        // slots either side still visible (1 = the side cars, fading out by 1.5)
const SIDE_SCALE = 0.6;  // default side-car size; the page can set `--side` on the ring (desktop: small, so a big front car overlaps them)
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const brandKeyOf = (b) => String(b || '').trim().toLowerCase();

// PHOTO-FRAME: the "box" of a car shown as a whole photo. The frame is always 4:3 and the photo fills it
// (object-fit: cover), so nothing has to be downloaded or measured first: the answer is known at once.
// `full: true` is what the ring (below) and ShowroomHero.jsx check to draw the frame instead of a cut-out.
export const FULL_RATIO = 4 / 3;
export const FULL_BOX = Object.freeze({ full: true, x: 0, y: 0, w: 1, h: 1, ar: FULL_RATIO });

// Every car the seller has, one per brand + model, newest first: { id, brand, model, url, box, card, price }.
// Each car's own cut-out when it has one (box = the car's outline), else its first photo (box = FULL_BOX).
// Feeds: SalesmanProfilePage (Business card ring + Showroom hero) and HeroPhotoCard (Settings preview).
export function useRingCars(listings) {
  const cands = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const c of Array.isArray(listings) ? listings : []) {
      const key = `${c.brand}|${c.model}`.toLowerCase();
      if (seen.has(key)) continue;
      const photos = (Array.isArray(c.images) ? c.images : []).filter((u) => typeof u === 'string' && u);
      if (!photos.length) continue;
      seen.add(key);
      // cuts = photos that might be cut-outs (checked below); photo = the fallback shown whole.
      out.push({ id: c.id, brand: c.brand || '', model: c.model || '', cuts: photos.slice(0, 4).filter(isSeeThroughPhoto), photo: photos[0], card: !!c.is_model_card, price: Number(c.selling_price) || 0 });
    }
    return out.slice(0, MAX_CARS);
  }, [listings]);
  const key = cands.map((c) => `${c.photo}>${c.cuts.join(',')}`).join('|');
  const pick = (c, url, box) => ({ id: c.id, brand: c.brand, model: c.model, url, box, card: c.card, price: c.price });
  const asPhoto = (c) => pick(c, c.photo, FULL_BOX);
  // PAGE-FAST: when this device already checked every possible cut-out, the answer is there on the first render.
  // A car with no possible cut-out needs no check at all (it is a full photo straight away).
  const known = () => {
    const out = [];
    for (const c of cands) {
      let hit = null;
      for (const u of c.cuts) {
        const b = knownSeeThroughBox(u);
        if (b === undefined) return undefined; // not checked on this device yet: wait for the check below
        if (b) { hit = pick(c, u, b); break; }
      }
      out.push(hit || asPhoto(c));
    }
    return out;
  };
  // The answer is kept WITH the car list it was for: when the list changes, the old answer is not handed
  // out for even one render (the page waits on this before drawing the hero).
  const [res, setRes] = useState(() => ({ key, cars: listings ? known() ?? null : null }));
  const setCars = (v) => setRes({ key, cars: v });
  const nowKnown = res.key === key ? res.cars : (listings ? known() ?? null : null);
  useEffect(() => {
    let off = false;
    const k = listings ? known() : undefined;
    if (k !== undefined) { setCars(k); return undefined; }
    (async () => {
      const found = await Promise.all(cands.map(async (c) => {
        for (const u of c.cuts) {
          const box = await seeThroughBox(u);
          if (box) return pick(c, u, box);
        }
        return asPhoto(c);
      }));
      if (!off) setCars(found);
    })();
    return () => { off = true; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return nowKnown; // null while checking
}

// Brands the seller has cars of (cut-out or photo), most cars first: [{ brand, key, count }].
export function ringBrands(cars) {
  const m = new Map();
  for (const c of cars || []) {
    const k = brandKeyOf(c.brand);
    if (!k) continue;
    const e = m.get(k) || { brand: c.brand, key: k, count: 0 };
    e.count += 1;
    m.set(k, e);
  }
  return [...m.values()].sort((a, b) => b.count - a.count);
}

// The cars of the picked brand; an unknown or empty pick = the brand with the most.
export function ringCarsFor(cars, brand) {
  const brands = ringBrands(cars);
  if (!brands.length) return [];
  const k = brands.some((b) => b.key === brandKeyOf(brand)) ? brandKeyOf(brand) : brands[0].key;
  return cars.filter((c) => brandKeyOf(c.brand) === k);
}

// The ring's own styles, so the page and the Settings preview draw the same thing. The page sizes it
// for desktop with `.aph-band .cring...` rules; `small` is the Settings preview.
const CSS = `
.cring { position: relative; container-type: inline-size; --spread: 44cqw; --car-w: 62.5cqw; --side: .35; --under: 14px; padding: 16px 0 0; }
.cring-label { position: relative; z-index: 200; display: grid; justify-items: center; gap: 2px; text-align: center; color: #fff; pointer-events: none; animation: cringIn .45s ease-out both; }
.cring-label span { font: italic 600 11px/1 var(--xd-font-body); letter-spacing: .26em; text-transform: uppercase; color: color-mix(in srgb, var(--ap-a, #dc2626) 55%, #fff); }
.cring-label b { font: italic 400 30px/1 'Bebas Neue', sans-serif; letter-spacing: .03em; white-space: nowrap; padding-right: .08em;
  background: linear-gradient(180deg, #fff 35%, color-mix(in srgb, var(--ap-a, #dc2626) 40%, #fff)); -webkit-background-clip: text; background-clip: text; color: transparent; }
@keyframes cringIn { from { opacity: 0; translate: 0 6px; } to { opacity: 1; translate: 0 0; } }
/* The stage is exactly as tall as the tallest car at full size, plus the floor margin under it. */
.cring-stage { position: relative; margin-top: 10px; height: calc(var(--car-w) * var(--ratio, .5) + var(--under, 26px)); }
.cring-floor { position: absolute; left: 50%; bottom: 0; width: 100%; height: calc(var(--under, 26px) * 2.6); translate: -50% 0; border-radius: 50%; pointer-events: none;
  background: radial-gradient(closest-side, rgba(255,255,255,.10), rgba(255,255,255,.03) 55%, rgba(255,255,255,0)); }
.cring-car { position: absolute; left: 50%; bottom: var(--under, 26px); width: calc(var(--car-w) * var(--k, 1)); padding: 0; border: 0; background: none; cursor: pointer; transform-origin: 50% 100%; will-change: transform, opacity; -webkit-tap-highlight-color: transparent; filter: brightness(var(--lit, 1)); }
.cring-crop { position: relative; display: block; width: 100%; overflow: hidden; }
.cring-crop img { position: absolute; max-width: none; pointer-events: none; }
/* PHOTO-FRAME: a car with no cut-out is its whole photo in the same 4:3 frame for every car: rounded, no border. */
.cring-crop.is-photo { border-radius: 12px; }
.cring-crop.is-photo img { inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 50%; }
/* One contact shadow under every car, at the shared floor line: the tyres land on it. */
.cring-shadow { position: absolute; left: 6%; right: 6%; bottom: -7px; height: 14px; border-radius: 50%; background: radial-gradient(closest-side, rgba(0,0,0,.65), rgba(0,0,0,0)); }
/* PAGE-BANNER (owner, 2026-11-27: "like this" Bezza banner): round arrows on both sides, dots, then one
   foot row: price + one button on the left, dots in the middle, three spec-sheet facts on the right. */
.cring-arrow { position: absolute; z-index: 300; top: calc(50% - 22px); width: 44px; height: 44px; padding: 0; border: 1px solid rgba(255,255,255,.28); border-radius: 50%;
  display: flex; align-items: center; justify-content: center; color: #fff; background: rgba(12,13,16,.55); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); cursor: pointer;
  transition: transform .25s cubic-bezier(.22,1,.36,1), background .25s; -webkit-tap-highlight-color: transparent; }
.cring-arrow.is-prev { left: 12px; } .cring-arrow.is-next { right: 12px; }
.cring-arrow:active { transform: scale(.92); transition-duration: .1s; }
@media (hover: hover) and (pointer: fine) { .cring-arrow:hover { background: rgba(12,13,16,.8); transform: scale(1.06); } }
.cring-foot { position: relative; z-index: 300; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 12px; padding: 4px 16px 0; color: #fff; }
.cring-buy { display: grid; justify-items: start; gap: 6px; min-width: 0; }
.cring-from { display: flex; align-items: baseline; font: italic 500 16px/1 var(--xd-font-body); color: rgba(255,255,255,.7); font-variant-numeric: tabular-nums; }
.cring-from b { font-size: 40px; font-weight: 700; letter-spacing: -.01em; color: #fff; margin-left: 4px; }
.cring-go { white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; min-height: 38px; padding: 0 12px 0 16px; border: 0; border-radius: 12px; color: var(--ap-on, #fff); cursor: pointer;
  background: linear-gradient(var(--ap-a, #dc2626), var(--ap-b2, #b91c1c)); box-shadow: inset 0 1px 0 rgba(255,255,255,.35), 0 6px 18px rgba(var(--ap-rgb, 220,38,38), .35);
  font: italic 700 13px/1 var(--xd-font-body); -webkit-tap-highlight-color: transparent; }
.cring-go:active { transform: scale(.97); }
.cring-dots { display: flex; align-items: center; gap: 2px; }
.cring-dots button { display: flex; align-items: center; justify-content: center; width: 22px; height: 28px; padding: 0; border: 0; background: none; cursor: pointer; }
.cring-dots i { display: block; width: 10px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.45); transition: width .3s cubic-bezier(.22,1,.36,1), background .3s; }
.cring-dots button[aria-current="true"] i { width: 22px; background: color-mix(in srgb, var(--ap-a, #dc2626) 60%, #fff); }
.cring-count { font: 600 12px/1 var(--xd-font-body); color: rgba(255,255,255,.75); font-variant-numeric: tabular-nums; }
.cring-facts { display: flex; justify-content: flex-end; gap: 26px; min-width: 0; }
.cring-facts div { display: grid; gap: 3px; text-align: left; min-width: 0; padding-left: 24px; border-left: 1px solid rgba(255,255,255,.18); }
.cring-facts div:first-child { border-left: 0; padding-left: 0; }
.cring-facts b { display: inline-flex; align-items: center; gap: 5px; font: italic 700 23px/1 var(--xd-font-body); font-variant-numeric: tabular-nums; white-space: nowrap; }
.cring-facts .is-eco b { color: #4ade80; }
.cring-facts .is-eco svg { color: #22c55e; fill: rgba(34,197,94,.25); }
.cring-facts span { font: italic 500 14px/1.1 var(--xd-font-body); color: rgba(255,255,255,.68); }
.cring-facts .is-eco span { color: rgba(134,239,172,.8); }
@container (max-width: 640px) {
  /* Phone (owner, 2026-11-27): no dots, the button on the left and the price on the right, one short row. */
  .cring-foot { grid-template-columns: minmax(0, 1fr); padding-top: 0; }
  .cring-dots, .cring-count, .cring-facts { display: none; }
  /* Right-hand corner: the small button over the price (the photo takes the left). */
  .cring-buy { display: flex; flex-direction: column-reverse; align-items: flex-end; gap: 6px; }
  .cring-from { font-size: 13px; }
  .cring-from b { font-size: 22px; white-space: nowrap; }
  .cring-go { white-space: nowrap; min-height: 28px; padding: 0 8px 0 11px; border-radius: 10px; font-size: 11.5px; }
  .cring-arrow { width: 38px; height: 38px; top: calc(50% - 19px); }
  .cring-arrow.is-prev { left: 6px; } .cring-arrow.is-next { right: 6px; }
}
}
.cring--sm { padding-top: 10px; --under: 30px; --car-w: 50cqw; --side: .6; --spread: 41cqw; }
.cring--sm .cring-label span { font-size: 8px; }
.cring--sm .cring-label b { font-size: 18px; }
.cring--sm .cring-stage { margin-top: 4px; }
.cring--sm .cring-shadow { bottom: -4px; height: 8px; }
@media (prefers-reduced-motion: reduce) { .cring-label { animation: none; } }
`;

export default function CarRing({ cars, small = false }) {
  const n = cars.length;
  const sig = cars.map((c) => c.id).join(','); // the ring restarts only when the cars change, not on every parent render
  const itemRefs = useRef([]);
  const rot = useRef(0);
  const anim = useRef(0);
  const hover = useRef(false);
  const [front, setFront] = useState(0);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const place = (r) => {
    for (let i = 0; i < n; i++) {
      const el = itemRefs.current[i];
      if (!el) continue;
      let k = ((((i - r) % n) + n) % n);       // 0..n
      if (k > n / 2) k -= n;                    // -n/2..n/2, the shortest way to the front
      const th = (k * SLOT_DEG * Math.PI) / 180;
      const x = Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, th)));
      const depth = (Math.cos(Math.min(Math.PI / 2, Math.abs(th))) + 1) / 2; // 1 front .. .5 at the side
      const fade = Math.abs(k) <= 1 ? 1 : Math.max(0, (SHOW - Math.abs(k)) / (SHOW - 1));
      const t = (depth - 0.5) * 2; // 0 at the sides .. 1 at the front
      // Grows from the tyres: the landing never moves. `--side` = a side car's size as a share of the front one.
      el.style.transform = `translateX(-50%) translateX(calc(${x.toFixed(4)} * var(--spread))) scale(calc(var(--side, ${SIDE_SCALE}) + (1 - var(--side, ${SIDE_SCALE})) * ${t.toFixed(4)}))`;
      el.style.zIndex = String(Math.round(depth * 100));
      el.style.opacity = fade.toFixed(3);
      el.style.visibility = fade > 0 ? 'visible' : 'hidden';
      el.style.setProperty('--lit', (0.18 + 0.82 * t * t).toFixed(3)); // side cars sit well back in the dark (owner, 2026-11-27)
    }
  };

  const turnTo = (target) => {
    cancelAnimationFrame(anim.current);
    const from = rot.current;
    const t0 = performance.now();
    const dur = reduced ? 0 : TURN_MS * Math.min(2, Math.max(1, Math.abs(target - from)));
    const tick = (now) => {
      const t = dur ? Math.min(1, (now - t0) / dur) : 1;
      rot.current = from + (target - from) * ease(t);
      place(rot.current);
      if (t < 1) anim.current = requestAnimationFrame(tick);
    };
    anim.current = requestAnimationFrame(tick);
    setFront(((Math.round(target) % n) + n) % n);
  };

  useEffect(() => { cancelAnimationFrame(anim.current); rot.current = 0; place(0); setFront(0); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (n < 2 || reduced) return undefined;
    const id = setInterval(() => {
      if (hover.current || document.hidden) return;
      turnTo(Math.round(rot.current) + 1);
    }, STEP_MS);
    return () => { clearInterval(id); cancelAnimationFrame(anim.current); };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  const bring = (i) => {
    const cur = Math.round(rot.current);
    let delta = (((i - cur) % n) + n) % n;
    if (delta > n / 2) delta -= n;
    if (delta) turnTo(cur + delta);
  };

  const car = cars[front];
  // The banner's price + facts: the brand price list's cheapest variant, read once for the whole ring.
  // The Settings preview (`small`) asks for nothing.
  const infos = useNewCarInfos(small ? [] : cars.filter((c) => c.card).map((c) => c.id));
  const info = car?.card ? infos[car.id] : null;
  const vs = (info?.variants || []).filter((v) => v);
  const cheapest = vs.slice().sort((a, b) => (Number(a.price) || 1e12) - (Number(b.price) || 1e12))[0];
  const from = car?.card ? fromPrice({ selling_price: car.price }, info) : null;
  // Up to three facts. A hybrid / EV / plug-in leads with a green leaf (from the spec sheet, never typed).
  const eco = cheapest ? ecoKind(cheapest.specs) : null;
  const rangeKm = cheapest?.specs?.range_km || cheapest?.specs?.ev_range_km;
  const facts = cheapest
    ? [
        ...(eco ? [{ eco: true, value: eco, label: rangeKm ? `${rangeKm} km range` : 'electrified' }] : []),
        ...modelFacts(cheapest.specs).filter((f) => !(eco && /range/i.test(f.label))).map((f) => (f.label.length > 16 ? { ...f, label: 'power' } : f)),
      ].slice(0, 3)
    : [];
  const step = (d) => turnTo(Math.round(rot.current) + d);
  const explore = () => { window.dispatchEvent(new CustomEvent('ap-pick-model', { detail: { id: car.id } })); };
  // Height of the tallest car per unit of width, so the stage fits the cars and nothing more.
  // CAR-SIZE (2026-12-08): each car is drawn at carSizeK of the full width (same area, not same width).
  const carK = (b) => carSizeK((b.w * b.ar) / Math.max(0.0001, b.h));
  const ratio = Math.max(0.3, ...cars.map((c) => (carK(c.box) * c.box.h) / Math.max(0.01, c.box.w * c.box.ar)));
  return (
    <div className={`cring keep-alpha${small ? ' cring--sm' : ''}`} onPointerEnter={() => { hover.current = true; }} onPointerLeave={() => { hover.current = false; }}>
      <style>{CSS}</style>
      <div className="cring-label" key={car?.id} aria-live="polite">
        <span>{car?.brand}</span>
        <b>{car?.model}</b>
      </div>
      <div className="cring-stage" style={{ '--ratio': ratio.toFixed(4) }}>
      <div className="cring-floor" aria-hidden="true" />
      {cars.map((c, i) => {
        const b = c.box;
        return (
          <button key={c.id} type="button" ref={(el) => { itemRefs.current[i] = el; }} className="cring-car"
            onClick={() => bring(i)} aria-label={`${c.brand} ${c.model}`} tabIndex={i === front ? 0 : -1} style={{ '--k': carK(b).toFixed(4) }}>
            {b.full
              ? (
                // PHOTO-FRAME: the whole photo in the uniform frame (FULL_BOX), no contact shadow.
                <span className="cring-crop is-photo" style={{ aspectRatio: `${FULL_RATIO}` }}>
                  <img src={cdnImg(c.url, 720, 82)} alt="" draggable={false} decoding="async" />
                </span>
              )
              : (
                <>
                  <span className="cring-shadow" aria-hidden="true" />
                  {/* The crop: a box the shape of the car itself; the photo inside is moved and sized so
                      only the car shows. Its bottom edge IS the tyres, on the shared floor line. */}
                  <span className="cring-crop" style={{ aspectRatio: `${(b.w * b.ar).toFixed(4)} / ${b.h.toFixed(4)}` }}>
                    <img src={cdnImg(c.url, 720, 82)} alt="" draggable={false} decoding="async"
                      style={{ width: `${(100 / b.w).toFixed(3)}%`, height: `${(100 / b.h).toFixed(3)}%`, left: `${(-b.x / b.w * 100).toFixed(3)}%`, top: `${(-b.y / b.h * 100).toFixed(3)}%` }} />
                  </span>
                </>
              )}
          </button>
        );
      })}
      {!small && n > 1 && (
        <>
          <button type="button" className="cring-arrow is-prev" onClick={() => step(-1)} aria-label="Previous model"><ChevronLeft size={22} /></button>
          <button type="button" className="cring-arrow is-next" onClick={() => step(1)} aria-label="Next model"><ChevronRight size={22} /></button>
        </>
      )}
      </div>
      {!small && (
        <div className="cring-foot">
          <div className="cring-buy">
            {from ? <span className="cring-from">From <b>{formatRm(from)}</b></span> : null}
            {car?.card && <button type="button" className="cring-go" onClick={explore}>Explore details <ChevronRight size={15} /></button>}
          </div>
          {n > 1 && (n <= 8
            ? <div className="cring-dots" role="group" aria-label="Models">
                {cars.map((c, i) => (
                  <button key={c.id} type="button" onClick={() => bring(i)} aria-label={`${c.brand} ${c.model}`} aria-current={i === front}><i /></button>
                ))}
              </div>
            : <span className="cring-count" aria-live="polite">{front + 1} / {n}</span>)}
          {facts.length > 0 && (
            <div className="cring-facts">
              {facts.map((f) => (
                <div key={f.label} className={f.eco ? 'is-eco' : undefined}>
                  <b>{f.eco && <Leaf size={14} aria-hidden="true" />}{f.value}</b><span>{f.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
