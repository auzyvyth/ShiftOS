// LIVE-GIFTS (owner, 2026-12-30): the free gifts a seller gives with a car, ticked per car and
// shown under the car in both Live looks. Drive only (LivePresenter passes nothing for `basic`).
// A model card keeps a set PER VARIANT (LIVE-GIFTS-VARIANT, owner 2026-12-31), under the same key
// as that variant's rebate (rebateKey: `carId:variantId`). A variant with no set of its own uses
// the car's (`carId`), so sets ticked before this keep showing.
// Saved on this device only, never to the listing or the server.
// Used by LivePresenter.jsx (Classic stage, Adjust > Offers) and LiveStudio.jsx (Drevo Live stage
// and its controller). The gift list and icons are the shared ones (offers/offerIcons.jsx); the
// words are in liveCopy.js. "Lain-lain" is the seller's existing all-cars offer text (xd_live_offer).
import React, { useEffect, useRef, useState } from 'react';
import { GIFTS, OfferIcon } from '../offers/offerIcons';
import { OFFER_MAX } from './liveCopy';

export const LIVE_GIFTS_KEY = 'xd_live_gifts';
// Two rows of four is the most that fits under a car without shrinking it further.
export const GIFT_MAX = 8;

const KNOWN = new Set(GIFTS.map((g) => g.key));
const clean = (list) => (Array.isArray(list) ? [...new Set(list)].filter((k) => KNOWN.has(k)).slice(0, GIFT_MAX) : []);
// Shorter than the offer page's words: these sit in a narrow column on a stream.
const SHORT = { service: { en: 'Free service', ms: 'Servis percuma' } };
export const liveGiftLabel = (g, lang) => SHORT[g.key]?.[lang === 'ms' ? 'ms' : 'en'] || g[lang === 'ms' ? 'ms' : 'en'];

export function initialLiveGifts() {
  try {
    const o = JSON.parse(window.localStorage.getItem(LIVE_GIFTS_KEY) || '{}');
    // An empty VARIANT set is kept: it means "this variant has none", not "use the car's".
    return Object.fromEntries(Object.entries(o || {}).map(([id, l]) => [id, clean(l)]).filter(([id, l]) => l.length || id.includes(':')));
  } catch { return {}; }
}

export function saveLiveGifts(map) {
  try { window.localStorage.setItem(LIVE_GIFTS_KEY, JSON.stringify(map)); } catch { /* storage blocked */ }
}

// The set viewers see for a car or one of its variants. `id` = rebateKey(car).
export function giftsFor(map, id) {
  if (!id) return [];
  return map[id] ?? map[String(id).split(':')[0]] ?? [];
}

export function toggleGift(map, id, key) {
  const now = giftsFor(map, id);
  const next = now.includes(key) ? now.filter((k) => k !== key) : clean([...now, key]);
  const out = { ...map };
  const base = String(id).split(':')[0];
  // An empty variant set must stay stored while the car still has a set it would fall back to.
  if (next.length || (id !== base && map[base]?.length)) out[id] = next; else delete out[id];
  return out;
}

// One set for every variant of a model card: it becomes the car's set, and the variants follow it.
export function giftsToAll(map, carId, list) {
  const out = Object.fromEntries(Object.entries(map).filter(([id]) => id !== carId && !id.startsWith(`${carId}:`)));
  if (list.length) out[carId] = clean(list);
  return out;
}

// What viewers see: a heading, up to 5 in one row (icon over name) or 6 to 8 in two rows
// (icon beside name), and a line under it that turns up halfway at both ends.
// `other` is the seller's typed gift. Drevo Live passes it so viewers see it in this row; Classic
// has its own "Offer" line for it and passes nothing.
export function GiftRow({ keys, lang, t, look = 'classic', style, other = '' }) {
  const list = GIFTS.filter((g) => keys?.includes(g.key));
  const extra = String(other || '').trim();
  if (!list.length && !extra) return null;
  const two = list.length > 5;
  return (
    <div className={`xg xg-${look}${two ? ' xg-two' : ''}${list.length && extra ? ' xg-more' : ''}`} style={style}>
      <p className="xg-h"><span>{t.giftsHead[0]}</span><span className="xg-a">{t.giftsHead[1]}</span></p>
      {list.length > 0 ? (
        <ul style={{ gridTemplateColumns: `repeat(${two ? Math.ceil(list.length / 2) : list.length}, minmax(0, 1fr))` }}>
          {list.map((g) => (
            <li key={g.key}><OfferIcon name={g.key} size={two ? 19 : 25} /><span>{liveGiftLabel(g, lang)}</span></li>
          ))}
        </ul>
      ) : <p className="xg-x">{extra}</p>}
      {list.length > 0 && extra && <p className="xg-x xg-x2">+ {extra}</p>}
      <i className="xg-l" aria-hidden="true" /><i className="xg-r" aria-hidden="true" /><i className="xg-b" aria-hidden="true" />
    </div>
  );
}

// The typed gift (all cars). It is kept on every keystroke, so closing the box loses nothing;
// Save (or Enter) is the seller's confirmation and puts the keyboard away.
export function OtherGift({ value, onChange, t, className, inputClass }) {
  const [saved, setSaved] = useState(false);
  const ref = useRef(null);
  const save = () => { onChange(value.trim()); ref.current?.blur(); setSaved(true); };
  return (
    <label className={className}>
      <span>{t.giftsOther}</span>
      <span className="xg-save">
        <input ref={ref} type="text" className={inputClass} maxLength={OFFER_MAX} value={value} placeholder={t.giftsOtherPh} enterKeyHint="done"
          onChange={(e) => { setSaved(false); onChange(e.target.value); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }} />
        <button type="button" className="xg-savebtn" onClick={save} disabled={!value.trim()}>{saved && value.trim() ? t.giftsSaved : t.giftsSave}</button>
      </span>
    </label>
  );
}

// Where the seller ticks them. `onOther` edits the all-cars typed line.
export function GiftPicker({ keys, onToggle, lang, t, other, onOther, onAll = null, look = 'classic', icon = null }) {
  const [done, setDone] = useState(false);
  const [help, setHelp] = useState(false);
  const full = keys.length >= GIFT_MAX;
  useEffect(() => { setDone(false); }, [keys.join()]);
  return (
    <div className={`xgp xgp-${look}`}>
      <div className="xgp-h">{icon}<b>{t.giftsH}</b>
        <button type="button" className="xgp-i" aria-expanded={help} aria-label={t.giftsAbout} onClick={() => setHelp((v) => !v)}>i</button>
      </div>
      {help && <p className="xgp-hint">{t.giftsHint}</p>}
      <div className="xgp-g">
        {GIFTS.map((g) => {
          const on = keys.includes(g.key);
          return (
            <button key={g.key} type="button" role="checkbox" aria-checked={on} disabled={!on && full} className="xgp-t" onClick={() => onToggle(g.key)}>
              <i>{on && <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</i>
              <span>{liveGiftLabel(g, lang)}</span>
            </button>
          );
        })}
      </div>
      {onAll && (
        <button type="button" className="xgp-all" onClick={() => { onAll(); setDone(true); }}>{done ? t.giftsAllDone : t.giftsAll}</button>
      )}
      {onOther && <OtherGift className="xgp-o" value={other} onChange={onOther} t={t} />}
    </div>
  );
}

export const GIFT_CSS = `
.xg { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; }
.xg ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px 4px; min-width: 0; }
.xg li { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; text-align: center; line-height: 1.1; font-weight: 700; }
.xg li svg { display: block; flex: none; }
.xg li span { min-width: 0; overflow-wrap: break-word; }
.xg.xg-two ul { column-gap: 9px; }
.xg.xg-two li { flex-direction: row; justify-content: flex-start; gap: 5px; text-align: left; }
.xg-x { margin: 0; min-width: 0; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; line-height: 1.2; font-weight: 700; }
.xg-studio .xg-x { font-size: 14px; }
.xg-studio.xg-more { height: 94px; align-content: center; row-gap: 4px; }
.xg-studio .xg-x2 { grid-column: 1 / -1; font-size: 11.5px; text-align: center; }
.xg-save { display: flex; align-items: center; gap: 8px; min-width: 0; }
.xg-save input { flex: 1; min-width: 0; }
.xg-save .xg-savebtn { flex: none; min-height: 38px; padding: 0 14px; border: 0; border-radius: 10px; background: var(--lp-a); color: #fff; font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.xg-save .xg-savebtn:disabled { opacity: .45; cursor: default; }
.xg-h { margin: 0; display: flex; flex-direction: column; line-height: 1.05; font-style: normal; white-space: nowrap; }
.xg i { position: absolute; bottom: 0; pointer-events: none; }
/* Drevo Live: ends slant outwards like the red slash beside the monthly; brightest and thickest in the middle. */
.xg-studio { position: absolute; z-index: 2; height: 66px; padding: 0 18px 8px; color: #fff; --oi-a: color-mix(in srgb, var(--lp-a) 65%, #fff); }
.xg-studio .xg-h { font-size: 16px; font-weight: 800; text-transform: uppercase; }
.xg-studio .xg-a { color: color-mix(in srgb, var(--lp-a) 65%, #fff); }
.xg-studio li { font-size: 11.5px; }
.xg-studio.xg-two li { font-size: 10.5px; }
.xg-studio .xg-l, .xg-studio .xg-r { width: 1px; height: 50%; background: linear-gradient(0deg, var(--lp-a), rgba(var(--lp-rgb),.18)); transform-origin: bottom; }
.xg-studio .xg-l { left: 14px; transform: skewX(22deg); }
.xg-studio .xg-r { right: 14px; transform: skewX(-22deg); }
.xg-studio .xg-b { left: 14px; right: 14px; height: 2px; background: linear-gradient(90deg, var(--lp-a), color-mix(in srgb, var(--lp-a) 65%, #fff) 50%, var(--lp-a)); clip-path: polygon(0 50%, 50% 0, 100% 50%, 100% 100%, 0 100%); }
.xg-studio::after { content: ""; position: absolute; left: 12%; right: 12%; bottom: -6px; height: 14px; background: radial-gradient(50% 50% at 50% 50%, rgba(var(--lp-rgb),.55), transparent); pointer-events: none; }
.ls-light .xg-studio { color: #0f1115; }
.ls-light .xg-studio .xg-a { color: var(--lp-a2); }
/* Classic: the same shape in the seller's colour, corners rounded. */
.xg-classic { min-height: 56px; padding: 0 10px 7px; color: var(--c-ink); --oi-a: var(--lp-a); }
.xg-classic .xg-h { font-size: 12.5px; font-weight: 700; }
.xg-classic .xg-a { color: var(--lp-a); }
.xg-classic li { font-size: 10px; font-weight: 600; }
.xg-classic::before { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 50%; border: 1px solid var(--lp-a); border-top: 0; border-radius: 0 0 11px 11px; pointer-events: none; }
.xg-classic .xg-b { left: 14%; right: 14%; height: 2px; background: var(--lp-a); border-radius: 2px; clip-path: polygon(0 50%, 50% 0, 100% 50%, 100% 100%, 0 100%); }
.xg-classic .xg-l, .xg-classic .xg-r { display: none; }
/* The seller's tick list: no outlines (owner: "it looks cheap"). */
.xgp { display: flex; flex-direction: column; gap: 8px; }
.xgp-h { display: flex; align-items: center; gap: 8px; font-size: 14px; }
.xgp-h .xgp-i { width: 20px; height: 20px; border-radius: 50%; border: 1px solid currentColor; opacity: .6; font-size: 12px; font-weight: 700; line-height: 1; display: grid; place-items: center; background: none; color: inherit; cursor: pointer; padding: 0; }
.xgp-hint { margin: 0; font-size: 12px; line-height: 1.4; opacity: .75; }
.xgp-g { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.xgp .xgp-t { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 40px; padding: 0 10px; border: 0; border-radius: 10px; font: inherit; font-size: 12.5px; font-weight: 700; text-align: left; cursor: pointer; color: inherit; }
.xgp .xgp-t:disabled { opacity: .4; cursor: default; }
.xgp-t i { flex: none; width: 17px; height: 17px; border-radius: 5px; display: grid; place-items: center; }
.xgp-t span { min-width: 0; line-height: 1.2; }
.xgp-o { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 700; }
.xgp .xgp-all { min-height: 34px; padding: 0 12px; border: 1.5px solid var(--lp-a); border-radius: 10px; background: none; color: inherit; font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.xgp-studio .xgp-h { margin-top: 12px; color: #fff; }
.xgp-studio .xgp-t { background: #171b24; }
.xgp-studio .xgp-t i { background: #2b313e; }
.xgp-studio .xgp-t[aria-checked="true"] i { background: var(--lp-a); }
.xgp-studio .xgp-o span { color: #8e95a5; }
.xgp-studio .xgp-o input { height: 40px; padding: 0 12px; border: 0; border-radius: 10px; background: #171b24; color: #fff; outline: 0; font: inherit; }
.ls-light .xgp-studio .xgp-h { color: #0f1115; }
.ls-light .xgp-studio .xgp-t, .ls-light .xgp-studio .xgp-o input { background: #eef0f4; color: #0f1115; }
.ls-light .xgp-studio .xgp-t i { background: #c6cad4; }
.ls-light .xgp-studio .xgp-t[aria-checked="true"] i { background: var(--lp-a); }
.xgp-classic { margin-top: 10px; padding-top: 12px; border-top: 1px solid #E5E7EB; color: #111827; }
.xgp-classic .xgp-t { background: none; padding: 0; }
.xgp-classic .xgp-t i { background: #E5E7EB; }
.xgp-classic .xgp-t[aria-checked="true"] i { background: var(--lp-a); }
.xgp-classic .xgp-o input { height: 38px; padding: 0; border: 0; border-bottom: 1px solid #E5E7EB; border-radius: 0; background: none; outline: 0; font: inherit; color: #111827; }
`;
