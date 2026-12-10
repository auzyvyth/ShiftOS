import React, { useEffect, useMemo, useState } from 'react';
import { Share2, Check, ChevronLeft, ChevronRight, Clock, MapPin, ShieldCheck, Star, Handshake } from 'lucide-react';
import { cdnImg } from '../../../utils/img';
import { LOGOS } from '../../../config/brandLogos';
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

const CSS = `
/* Full bleed: the band runs edge to edge of the screen, its content keeps the page's width. */
.ap .aph.sr { position: relative; width: 100vw; margin: 0 0 0 calc(50% - 50vw); border-radius: 0; overflow: clip; color: #fff; background:
  linear-gradient(115deg, transparent 52%, rgba(255,255,255,.07) 62%, transparent 63%),
  radial-gradient(1100px 520px at 72% 28%, rgba(var(--ap-rgb, 220,38,38), .16), transparent 70%),
  radial-gradient(900px 480px at 70% 30%, rgba(255,255,255,.06), transparent 70%), #0a0b0f; }
.sr-wrap { position: relative; max-width: 1400px; margin: 0 auto; }
.sr-in { display: grid; grid-template-columns: minmax(0, 1fr); padding: 64px 18px 0; }
.sr-text { display: contents; }
.sr-id { order: 0; display: flex; align-items: center; gap: 16px; }
.sr-av { position: relative; flex: none; width: 92px; height: 92px; }
.sr-av > img, .sr-av > i { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: grid; place-items: center; font: italic 900 38px/1 var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-style: italic; background: #15171c; color: #fff; box-shadow: 0 0 0 3px #0a0b0f, 0 0 0 5px var(--ap-a, #dc2626), 0 14px 30px rgba(0,0,0,.5); }
.sr-av svg { position: absolute; right: -2px; bottom: 2px; width: 28px; height: 28px; padding: 4px; border-radius: 50%; background: #fff; color: #0f1115; box-shadow: 0 0 0 3px #0a0b0f; }
.sr .sr-name { margin: 0; color: #fff; font: italic 900 clamp(34px, 9.5vw, 46px)/1 var(--xd-font-body, 'Outfit', system-ui, sans-serif); letter-spacing: -.02em; overflow-wrap: normal; }
.sr-role { margin: 6px 0 0; font-size: 14px; font-weight: 500; letter-spacing: .02em; color: rgba(255,255,255,.65); }
.sr-tiles { order: 2; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 8px; }
.sr-tile { min-width: 0; padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.04); }
.sr-tile b { display: block; font-size: 18px; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sr-tile b i { font-style: normal; font-size: 13px; font-weight: 400; color: rgba(255,255,255,.6); }
.sr-tile small { display: block; margin-top: 4px; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: rgba(255,255,255,.6); }
.sr-meta { order: 3; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; margin-top: 18px; font-size: 14px; color: rgba(255,255,255,.62); }
.sr-meta span { display: inline-flex; align-items: center; gap: 8px; }
.sr-meta b { font-weight: 500; color: #fff; }
.sr-meta svg { width: 18px; height: 18px; flex: none; }
.sr-cta { order: 4; display: flex; gap: 10px; margin-top: 20px; }
.sr-cta .ap-btn { height: 52px; border-radius: 30px; font-size: 16px; }
.sr-save { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 52px; width: 52px; padding: 0; border-radius: 30px; border: 1.5px solid rgba(255,255,255,.5); background: transparent; color: #fff; font: 600 16px inherit; font-family: inherit; cursor: pointer; }
.sr-sl { display: none; }
/* The stage: the model's name stands beside the car, the car overlaps its last letters. */
.sr-stage { position: relative; order: 1; height: clamp(300px, 80vw, 360px); margin: 6px -18px 18px; }
.sr-title { position: absolute; z-index: 1; left: 18px; top: 6px; max-width: 70%; pointer-events: none; }
.sr-title span { display: flex; align-items: center; gap: 10px; font-size: 13px; letter-spacing: .38em; font-weight: 700; font-style: italic; text-transform: uppercase; color: rgba(255,255,255,.85); }
.sr-title span img { height: 40px; width: auto; max-width: 96px; object-fit: contain; letter-spacing: 0; }
.sr .sr-title b { display: block; margin-top: 2px; color: #fff; font: italic 900 clamp(48px, 15vw, 72px)/.92 var(--xd-font-body, 'Outfit', system-ui, sans-serif); letter-spacing: -.03em; overflow-wrap: anywhere; text-shadow: 0 6px 30px rgba(0,0,0,.45); }
/* A long model name (City Hatchback) is set smaller so it never breaks mid-word under the car. */
.sr .sr-title b.long { font-size: clamp(36px, 10vw, 48px); }
.sr-title em { display: block; margin-top: 16px; font-style: normal; font-size: 14px; color: rgba(255,255,255,.65); }
.sr-ghost { position: absolute; z-index: 0; left: 0; right: 0; top: 70px; text-align: center; font: italic 900 clamp(110px, 38vw, 190px)/1 var(--xd-font-body, 'Outfit', system-ui, sans-serif); letter-spacing: -.04em; color: transparent; -webkit-text-stroke: 1.5px rgba(255,255,255,.05); white-space: nowrap; overflow: hidden; pointer-events: none; user-select: none; }
/* Phone: the car is centred between the two arrows (38px each, 10px in), tyres 65px above the stage's bottom (owner, 2026-12-07: it sat under the Next arrow). */
.sr-car { position: absolute; z-index: 2; left: 54px; right: 54px; top: 50px; bottom: 65px; display: flex; align-items: flex-end; justify-content: center; animation: sr-in .5s ease both; }
.sr-car svg, .sr-car img { width: 100%; height: 100%; display: block; overflow: hidden; filter: drop-shadow(0 26px 24px rgba(0,0,0,.6)); }
.sr-car img { object-fit: contain; object-position: 50% 100%; }
@keyframes sr-in { from { opacity: 0; transform: translateX(14px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .sr-car { animation: none; } }
.sr-floor { position: absolute; z-index: 1; left: 10%; right: 8%; bottom: 74px; height: 40px; background: radial-gradient(ellipse at 50% 50%, rgba(255,255,255,.16), transparent 70%); }
.sr-arrow { position: absolute; z-index: 3; top: 52%; width: 38px; height: 38px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,.6); background: rgba(0,0,0,.35); color: #fff; display: grid; place-items: center; cursor: pointer; padding: 0; }
.sr-arrow.p { left: 10px; } .sr-arrow.n { right: 10px; }
.sr-dots { position: absolute; z-index: 3; left: 0; right: 0; bottom: 6px; display: flex; justify-content: center; gap: 8px; }
.sr-dots button { width: 8px; height: 8px; padding: 0; border: 0; border-radius: 4px; background: rgba(255,255,255,.3); cursor: pointer; }
.sr-dots button[aria-current="true"] { width: 22px; background: #fff; }
.sr-price { position: absolute; z-index: 3; left: 18px; bottom: 26px; }
.sr-price small { display: block; font-size: 13px; font-style: italic; color: rgba(255,255,255,.62); }
.sr-price b { font: italic 800 clamp(30px, 9vw, 40px)/1 var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-variant-numeric: tabular-nums; }
.sr-facts { display: none; }
.sr-trust { margin: 22px 18px 0; display: grid; grid-template-columns: minmax(0, 1fr); border-radius: 16px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.04); }
.sr-ti { display: flex; align-items: center; gap: 14px; padding: 12px 16px; min-width: 0; }
.sr-ti svg { width: 26px; height: 26px; flex: none; }
.sr-ti b { display: block; font-size: 14px; font-weight: 600; }
.sr-ti small { display: block; font-size: 12px; color: rgba(255,255,255,.62); }
.sr-tabs { display: flex; margin: 22px 0 0; padding: 0 18px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid rgba(255,255,255,.1); }
.sr-tabs::-webkit-scrollbar { display: none; }
.sr-tabs button { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 8px; height: 50px; padding: 0 16px; border: 0; background: transparent; color: rgba(255,255,255,.85); font: 500 14px inherit; font-family: inherit; cursor: pointer; position: relative; }
.sr-tabs button em { font-style: normal; font-size: 12px; color: rgba(255,255,255,.55); }
.sr-tabs button[aria-pressed="true"] { color: #fff; font-weight: 600; }
.sr-tabs button[aria-pressed="true"]::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 3px; background: var(--ap-a, #dc2626); }
@media (min-width: 900px) {
  .sr-in { grid-template-columns: minmax(0, 500px) minmax(0, 1fr); column-gap: 24px; padding: 52px 54px 0; min-height: 480px; align-items: center; }
  .sr-av { width: 128px; height: 128px; } .sr-av > i { font-size: 52px; } .sr-av svg { width: 34px; height: 34px; }
  .sr-id { gap: 22px; }
  .sr .sr-name { font-size: clamp(46px, 4.4vw, 64px); }
  .sr-role { font-size: 15px; }
  .sr-tiles { gap: 12px; }
  .sr-tile { padding: 14px 16px; } .sr-tile b { font-size: 20px; }
  .sr-meta { margin-top: 26px; font-size: 15px; }
  .sr-cta { margin-top: 30px; } .sr-cta .ap-btn { font-size: 18px; height: 58px; max-width: 320px; } .sr-save { height: 58px; font-size: 18px; }
  .sr-sl { display: inline; } .sr-save { width: auto; padding: 0 22px; }
  .sr-text { display: block; grid-column: 1; grid-row: 1; }
  .sr-tiles, .sr-meta, .sr-cta { order: 0; }
  .sr-tiles { margin-top: 30px; }
  .sr-stage { order: 0; grid-column: 2; grid-row: 1; height: 480px; margin: 0; }
  .sr-title { left: 4px; top: 14px; } .sr-title em { margin-top: 36px; font-size: 15px; } .sr-title span { font-size: 18px; } .sr-title span img { height: 60px; max-width: 140px; }
  .sr .sr-title b { font-size: clamp(84px, 8vw, 124px); }
  .sr .sr-title b.long { font-size: clamp(52px, 4.6vw, 72px); }
  .sr-ghost { top: 120px; font-size: clamp(180px, 17vw, 280px); }
  .sr-car { inset: 78px 20px 82px 170px; }
  .sr-floor { bottom: 76px; left: 24%; right: 4%; }
  .sr-arrow { top: 50%; width: 52px; height: 52px; } .sr-arrow.p { left: 0; } .sr-arrow.n { right: -44px; }
  .sr-dots { bottom: 60px; }
  .sr-price { left: 4px; bottom: 6px; } .sr-price small { font-size: 19px; } .sr-price b { font-size: 52px; }
  .sr-facts { display: flex; position: absolute; z-index: 3; right: 6px; bottom: 8px; }
  .sr-facts div { padding: 0 30px; text-align: center; border-left: 1px solid rgba(255,255,255,.1); }
  .sr-facts div:first-child { border-left: 0; }
  .sr-facts b { display: block; font-size: 18px; font-weight: 600; }
  .sr-facts span { display: block; margin-top: 6px; font-size: 16px; color: rgba(255,255,255,.62); }
  .sr-trust { margin: 14px 54px 0; grid-auto-flow: column; grid-auto-columns: 1fr; }
  .sr-ti { padding: 15px 28px; border-left: 1px solid rgba(255,255,255,.1); }
  .sr-ti:first-child { border-left: 0; }
  .sr-ti svg { width: 38px; height: 38px; } .sr-ti b { font-size: 17px; } .sr-ti small { font-size: 14px; }
  .sr-tabs { margin: 36px 54px 0; padding: 0; } .sr-tabs button { flex: 1; justify-content: center; font-size: 16px; }
}
`;

export default function ShowroomHero({ profile, cars, topButtons, waHref, waIcon, firstName, sellerKind, isVerified, soldCount, forSale, reviews, replyLabel, place, types, pickedType, onPickType, shareCopied, onShare }) {
  const list = cars || [];
  const [idx, setIdx] = useState(0);
  useEffect(() => { setIdx(0); }, [list.map((c) => c.id).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = list.length;
  const car = list[Math.min(idx, Math.max(0, n - 1))];
  const infos = useNewCarInfos(list.filter((c) => c.card).map((c) => c.id));
  const info = car?.card ? infos[car.id] : null;
  const vs = (info?.variants || []).filter(Boolean);
  const cheapest = vs.slice().sort((a, b) => (Number(a.price) || 1e12) - (Number(b.price) || 1e12))[0];
  const price = car ? fromPrice({ selling_price: car.price }, info) : null;
  // The line under the name = the engine + economy from the spec sheet, never a slogan.
  const sp = cheapest?.specs || {};
  const line = [sp.engine, sp.fuel_kml ? `${sp.fuel_kml} km/l` : null].filter(Boolean).join(' · ');
  const facts = cheapest ? modelFacts(sp).slice(0, 3).map((f) => (f.label.length > 10 ? { ...f, label: 'power' } : f)) : [];
  const step = (d) => setIdx((i) => (((i + d) % n) + n) % n);
  const logo = LOGOS[car?.brand] || null;
  const role = profile.job_title || sellerKind;
  const hasRating = reviews && reviews.count > 0;
  const trust = useMemo(() => [
    isVerified && { k: 'v', icon: <ShieldCheck />, t: 'ID checked', s: 'Verified by Drevo' },
    replyLabel && { k: 'r', icon: <Clock />, t: replyLabel.replace('Usually replies', 'Replies'), s: 'Measured on chat' },
    soldCount > 0 && { k: 's', icon: <Handshake />, t: `${soldCount} ${soldCount === 1 ? 'car' : 'cars'} sold on Drevo`, s: 'Counted from closed deals' },
    hasRating && { k: 'rv', icon: <Star />, t: `${reviews.avg.toFixed(1)}/5`, s: `from ${reviews.count} ${reviews.count === 1 ? 'review' : 'reviews'}` },
  ].filter(Boolean), [isVerified, replyLabel, soldCount, hasRating, reviews]);

  const initial = (profile.full_name || 'A')[0].toUpperCase();
  // One word stays on one line and shrinks; two or more wrap at spaces, at most 2 lines (useFitText).
  const nameRef = useFitText(profile.full_name);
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
              {isVerified && <ShieldCheck aria-label="Verified by Drevo" />}
            </span>
            <div style={{ minWidth: 0 }}>
              <h1 className="sr-name" ref={nameRef}>{profile.full_name}</h1>
              {role && <p className="sr-role">{role}</p>}
            </div>
          </div>
          <div className="sr-tiles">
            <div className="sr-tile"><b>{forSale}</b><small>For sale</small></div>
            {isVerified && <div className="sr-tile"><b>Verified</b><small>By Drevo</small></div>}
            {hasRating
              ? <div className="sr-tile"><b>{reviews.avg.toFixed(1)}<i>/5</i></b><small>{reviews.count} {reviews.count === 1 ? 'review' : 'reviews'}</small></div>
              : soldCount > 0 && <div className="sr-tile"><b>{soldCount}</b><small>Cars sold</small></div>}
          </div>
          {(replyLabel || place) && (
            <div className="sr-meta">
              {replyLabel && <span><Clock /><b>{replyLabel}</b></span>}
              {place && <span><MapPin />{place}</span>}
            </div>
          )}
          <div className="sr-cta">
            {waHref && <a href={waHref} target="_blank" rel="noopener noreferrer" className="ap-btn">{waIcon}<span>WhatsApp {firstName}</span></a>}
            <button type="button" className="sr-save" onClick={onShare} aria-label="Share this page">{shareCopied ? <Check size={18} /> : <Share2 size={18} />}<span className="sr-sl">{shareCopied ? 'Copied' : 'Share'}</span></button>
          </div>
        </div>
        {car && (
          <div className="sr-stage keep-alpha">
            <div className="sr-ghost" aria-hidden="true">{car.model}</div>
            <div className="sr-title" key={`t${car.id}`}>
              <span>{logo && <img src={logo} alt="" />}{car.brand}</span>
              <b className={String(car.model || '').length > 9 ? 'long' : undefined}>{car.model}</b>
              {line && <em>{line}</em>}
            </div>
            <div className="sr-floor" aria-hidden="true" />
            <div className="sr-car" key={car.id}>
              {/* The photo is cropped to the car's own outline (the same box the Car ring uses), so the box's front edge and
                  tyre line ARE the car's: the insets below put them exactly where the design wants them. */}
              {car.box
                ? (
                  <svg viewBox={`${car.box.x * car.box.ar} ${car.box.y} ${car.box.w * car.box.ar} ${car.box.h}`} preserveAspectRatio="xMidYMax meet" role="img" aria-label={`${car.brand} ${car.model}`}>
                    <image href={cdnImg(car.url, 960, 82)} x="0" y="0" width={car.box.ar} height="1" preserveAspectRatio="none" />
                  </svg>
                )
                : <img src={cdnImg(car.url, 960, 82)} alt={`${car.brand} ${car.model}`} />}
            </div>
            {n > 1 && (
              <>
                <button type="button" className="sr-arrow p" onClick={() => step(-1)} aria-label="Previous model"><ChevronLeft size={22} /></button>
                <button type="button" className="sr-arrow n" onClick={() => step(1)} aria-label="Next model"><ChevronRight size={22} /></button>
                <div className="sr-dots">{list.map((c, i) => <button key={c.id} type="button" aria-label={`${c.brand} ${c.model}`} aria-current={i === idx} onClick={() => setIdx(i)} />)}</div>
              </>
            )}
            {price > 0 && <div className="sr-price"><small>From</small><b>{formatRm(price)}</b></div>}
            {facts.length > 0 && <div className="sr-facts">{facts.map((f) => <div key={f.label}><b>{f.value}</b><span>{f.label}</span></div>)}</div>}
          </div>
        )}
      </div>
      {trust.length > 1 && (
        <div className="sr-trust">
          {trust.map((t) => <div key={t.k} className="sr-ti">{t.icon}<div><b>{t.t}</b><small>{t.s}</small></div></div>)}
        </div>
      )}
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
