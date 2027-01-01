// HERO-SLIDES (owner, 2026-12-26): which live offers the home page hero shows. The console saves only a
// POINTER to each offer (marketplace_settings.home_hero); every figure, gift and end date is read live from
// get_deals, so an offer that ends or is removed drops off by itself. Pure rules, no browser imports.
// Used by: components/marketplace/HeroSlides.jsx, components/platform/HeroSlidesCard.jsx.
// Test: npm run test:heroslides.
//
// home_hero = { headline: true, slides: [ pick, ... ] }
//   pick = { kind: "model", card: <card_id> }                  one car
//        | { kind: "brand", seller: <slug>, brand: "Proton" }  one seller's offers on one brand
//   plus, when the owner wrote a note: { note, rebate, until } (the figure and date the note was written for).

import { stillShown } from './offerNote.js';

export const MAX_SLIDES = 6;
export const NOTE_MAX = 90;

const isText = (v) => typeof v === "string" && v.length > 0;

function cleanPick(p) {
  if (!p || typeof p !== "object") return null;
  let out = null;
  if (p.kind === "model" && isText(p.card)) out = { kind: "model", card: p.card };
  if (p.kind === "brand" && isText(p.seller) && isText(p.brand)) out = { kind: "brand", seller: p.seller, brand: p.brand };
  if (!out) return null;
  const note = typeof p.note === "string" ? p.note.trim().slice(0, NOTE_MAX) : "";
  if (note) Object.assign(out, { note, rebate: Number(p.rebate) || null, until: isText(p.until) ? p.until : null });
  return out;
}

export const pickKey = (p) => (p.kind === "model" ? `m:${p.card}` : `b:${p.seller}|${p.brand}`);

export function normalizeHero(raw) {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const seen = new Set();
  const slides = [];
  for (const p of Array.isArray(o.slides) ? o.slides : []) {
    const pick = cleanPick(p);
    if (!pick || seen.has(pickKey(pick))) continue;
    seen.add(pickKey(pick));
    slides.push(pick);
    if (slides.length === MAX_SLIDES) break;
  }
  return { headline: o.headline !== false, slides };
}

// Today in Malaysia as YYYY-MM-DD (MYT has no daylight saving). An offer runs through its end date.
export const todayMY = (now = new Date()) => new Date(now.getTime() + 8 * 3600e3).toISOString().slice(0, 10);

// OFFER-NOTE: a just-ended year-end offer stays (utils/offerNote.js); the slide prints the precaution line.
export const liveOnly = (offers, today) => (offers || []).filter((d) => stillShown(d.until, today));

// The live offer rows behind one pick, biggest rebate first.
export function rowsFor(pick, offers) {
  const rows = (offers || []).filter((d) => (pick.kind === "model"
    ? String(d.card_id) === pick.card
    : d.slug === pick.seller && d.brand === pick.brand));
  rows.sort((a, b) => (Number(b.rebate) || 0) - (Number(a.rebate) || 0) || String(a.model).localeCompare(String(b.model)));
  return pick.kind === "model" ? rows.slice(0, 1) : rows;
}

// The top rebate and the first end date of a set of offers.
export function pickFacts(rows) {
  const rebate = rows.reduce((n, d) => Math.max(n, Number(d.rebate) || 0), 0) || null;
  const until = rows.map((d) => d.until).filter(Boolean).sort()[0] || null;
  return { rebate, until };
}

// A note is shown only while the figure and end date it was written for still stand, so a changed or
// renewed offer never carries last month's conditions.
export function noteFor(pick, rows) {
  if (!pick.note) return null;
  const f = pickFacts(rows);
  return (pick.rebate || null) === f.rebate && (pick.until || null) === f.until ? pick.note : null;
}

// The versions of one offer that get its top rebate, when not every version does; [] otherwise.
export function topVersions(row) {
  const all = Array.isArray(row?.variants) ? row.variants.filter((v) => v && v.variant) : [];
  const top = all.filter((v) => Number(v.rebate) === Number(row.rebate));
  return top.length && top.length < all.length ? top : [];
}

// The built-in rebate conditions (useDeals REBATE_TERMS) are written in English; the Malay slide needs its own.
export const TERMS_MS = { "2025 units, incl. trade-in support": "Unit 2025, termasuk sokongan trade-in" };
export const termsIn = (lang, text) => (lang === "ms" && TERMS_MS[text]) || text || null;

// Where a slide's button goes: the seller's page for a brand, that seller's car for one model, opened on
// the version the figure belongs to.
export function slideHref(slide) {
  const d = slide.rows[0];
  if (slide.kind === "brand" || !d.card_slug) return `/s/${d.slug}`;
  const id = topVersions(d)[0]?.id;
  return `/showroom/${d.card_slug}${id ? `?variant=${encodeURIComponent(id)}` : ""}`;
}

// The slides to draw, in the console's order. A pick with no live offer is left out.
export function buildSlides(hero, offers, today = todayMY()) {
  const live = liveOnly(offers, today);
  return hero.slides.map((pick) => {
    const rows = rowsFor(pick, live);
    if (!rows.length) return null;
    return {
      key: pickKey(pick),
      kind: pick.kind,
      brand: rows[0].brand,
      rows,
      ...pickFacts(rows),
      oneEndDate: new Set(rows.map((d) => d.until)).size === 1,
      note: noteFor(pick, rows),
      gifts: [...new Set(rows.flatMap((d) => d.gifts || []))],
    };
  }).filter(Boolean);
}

// Staging only (the caller checks the host): ?hero=<card_id>,brand:<seller-slug>:<Brand> shows those
// slides without saving anything. It can only pick live offers; it carries no text.
export function previewHero(search) {
  const raw = new URLSearchParams(search).get("hero");
  if (!raw) return null;
  const slides = raw.split(",").map((s) => {
    const [a, b, c] = s.split(":");
    return a === "brand" ? { kind: "brand", seller: b, brand: c } : { kind: "model", card: a };
  });
  const hero = normalizeHero({ slides });
  return hero.slides.length ? hero : null;
}

export const previewQuery = (hero) => `?hero=${encodeURIComponent(hero.slides
  .map((p) => (p.kind === "model" ? p.card : `brand:${p.seller}:${p.brand}`)).join(","))}`;
