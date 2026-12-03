// SHOOT-1: tyre facts typed beside each tyre photo. ONE rules file, read by the shoot flow
// and the listing save. The database repeats the shape in `_tyres_ok()` (migration
// 20261203d_listing_tyres.sql); `npm run test:tyres` checks both say the same.
//
//   tyres = { fl: {brand, size, dot}, fr: {...}, rl: {...}, rr: {...}, spare?: {...} }
//   dot = the 4 digits after "DOT": week then year (2424 = week 24 of 2024). Stored as typed,
//   age is worked out when it is shown, never saved.

import { STAGING_HOST } from "../config/site.js";

// Flip to true THE NIGHT migration 20261203d is applied (same release). While false the shoot
// plan has no tyre shots and a listing save never names the `tyres` column, so staging (which
// shares the live database) cannot fail on a column that does not exist yet.
export const DB_TYRES = false;

// The shoot ASKS for tyres when the column is live, and also on the staging preview so the owner can
// test the tyre screens before the migration night (owner, 2026-12-03). On staging the typed tyres are
// not saved until DB_TYRES is on. Production never asks for a fact it cannot save.
export const shootAsksTyres = () => DB_TYRES || (typeof location !== "undefined" && location.hostname === STAGING_HOST);

export const TYRE_POSITIONS = ["fl", "fr", "rl", "rr"];
export const TYRE_BRANDS = [
  "Michelin", "Bridgestone", "Yokohama", "Continental", "Goodyear", "Dunlop",
  "Pirelli", "Hankook", "Toyo", "Falken", "Maxxis", "GT Radial",
];

// 205/55R16, 205/55ZR16, 205/55 R16, 205/55-16 all become 205/55R16 / 205/55ZR16.
const SIZE_DB = /^[0-9]{3}\/[0-9]{2} ?[A-Z]{0,2}R?[0-9]{2}$/; // what the database accepts
export function normalizeSize(raw) {
  const s = String(raw ?? "").toUpperCase().replace(/\s+/g, "").replace(/-/g, "R");
  // Only the Z (high speed) mark is kept in front of the R; other letters are not size, so refuse them.
  // Typed without the slash (2055516, 205 55 R16) is still a size.
  const m = s.match(/^([0-9]{3})\/?([0-9]{2})(Z?)R?([0-9]{2})$/);
  if (!m) return null;
  const out = `${m[1]}/${m[2]}${m[3]}R${m[4]}`;
  return SIZE_DB.test(out) ? out : null;
}

// What is wrong with a typed size, for the line under the box: null when fine or still empty.
//   width   the first number is not 3 digits      (20/55R16)
//   profile the number after the slash is not 2   (205/5R16)
//   rim     the rim size is missing or not 2 digits (205/55R, 205/55R1)
//   letters a letter that is not R or Z            (205/55X16)
export function sizeProblem(raw) {
  const s = String(raw ?? "").toUpperCase().replace(/\s+/g, "").replace(/-/g, "R");
  if (!s || normalizeSize(s)) return null;
  if (/[^0-9/RZ]/.test(s)) return "letters";
  const parts = s.split(/\/|R|Z/).filter(Boolean);
  if (!s.includes("/")) return /^[0-9]{3}$/.test(s.slice(0, 3)) && s.length < 7 ? "rim" : "width";
  if (!/^[0-9]{3}$/.test(parts[0] || "")) return "width";
  if (!/^[0-9]{2}$/.test(parts[1] || "")) return "profile";
  return "rim";
}

// DOT date code. Week 1-53 (the database check), year 2000-now. Returns { ok, week, year, ageMonths }.
export function parseDot(raw, now = new Date()) {
  const d = String(raw ?? "").replace(/\D/g, "");
  if (d.length !== 4) return { ok: false, reason: "length" };
  const week = parseInt(d.slice(0, 2), 10);
  const year = 2000 + parseInt(d.slice(2), 10);
  if (week < 1 || week > 53) return { ok: false, reason: "week" };
  const made = new Date(Date.UTC(year, 0, 1 + (week - 1) * 7));
  // A tyre cannot be made in the future (a week of slack for the clock).
  if (made.getTime() > now.getTime() + 7 * 86400000) return { ok: false, reason: "future" };
  const months = (now.getUTCFullYear() - made.getUTCFullYear()) * 12 + (now.getUTCMonth() - made.getUTCMonth());
  return { ok: true, week, year, code: d, ageMonths: Math.max(0, months) };
}

export function ageLabel(ageMonths) {
  const y = Math.floor(ageMonths / 12);
  const m = ageMonths % 12;
  return `${y} yr${y === 1 ? "" : "s"} ${m} mo`;
}

// One tyre -> only valid fields, in the shape the database accepts. Null when nothing is left.
export function cleanTyre(t) {
  if (!t || typeof t !== "object") return null;
  const out = {};
  const brand = String(t.brand ?? "").trim().slice(0, 40);
  if (brand) out.brand = brand;
  const size = normalizeSize(t.size);
  if (size) out.size = size;
  const dot = parseDot(t.dot);
  if (dot.ok) out.dot = dot.code;
  return Object.keys(out).length ? out : null;
}

export function cleanTyres(all) {
  if (!all || typeof all !== "object") return null;
  const out = {};
  for (const k of [...TYRE_POSITIONS, "spare"]) {
    const c = cleanTyre(all[k]);
    if (c) out[k] = c;
  }
  return Object.keys(out).length ? out : null;
}

// A tyre shot counts as done when brand + a valid size are there and the DOT is either valid
// or the seller said it cannot be read (worn or hidden). `dotUnreadable` is never saved.
export function tyreComplete(t) {
  if (!t) return false;
  if (!String(t.brand ?? "").trim()) return false;
  if (!normalizeSize(t.size)) return false;
  return !!t.dotUnreadable || parseDot(t.dot).ok;
}
