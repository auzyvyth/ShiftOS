// SHOOT-1: the guided photo flow's shot list and its rules. Pure: no React, no network.
// Read by `src/components/shoot/ShootFlow.jsx`; `npm run test:shot` checks it.
//
// Every shot is Required or Optional. Required cannot be skipped. A shot has a KIND:
//   photo   a plain picture (public gallery)
//   plate   number plate: photo is read, the number typed; the photo is NEVER kept
//   vin     VIN plate: same, never kept (a public VIN photo is what someone needs to clone a listing)
//   odo     odometer: photo is public, mileage typed
//   tyre    a tyre sidewall: photo is public, brand + size + DOT typed
//   flaw    a defect close-up: photo is public, the spot is marked on the damage map
// Two tiers: Quick = the required shots, Full = required + optional.

import { isLikelyVin } from "./vinDecode.js";
import { isChassisCode } from "./chassisDecode.js";
import { TYRE_POSITIONS, tyreComplete, cleanTyres } from "./tyres.js";

export const CHAPTERS = ["exterior", "interior", "mechanical", "flaws"];
export const TIERS = ["quick", "full"];

const s = (id, chapter, kind, required, extra = {}) => ({ id, chapter, kind, required, public: !["plate", "vin"].includes(kind), ...extra });

export const SHOTS = [
  // Exterior: six angles + the plate are required
  s("ext_front_l34", "exterior", "photo", true, { guide: "front34" }),
  s("ext_front", "exterior", "photo", true, { guide: "front" }),
  s("ext_side_l", "exterior", "photo", true, { guide: "side" }),
  s("ext_rear", "exterior", "photo", true, { guide: "rear" }),
  s("ext_rear_r34", "exterior", "photo", true, { guide: "rear34", flip: true }),
  s("ext_side_r", "exterior", "photo", true, { guide: "side", flip: true }),
  s("plate", "exterior", "plate", true, { guide: "plate" }),
  s("ext_front_r34", "exterior", "photo", false, { guide: "front34", flip: true }),
  s("ext_rear_l34", "exterior", "photo", false, { guide: "rear34" }),
  s("ext_roof", "exterior", "photo", false, { guide: "roof" }),
  s("wheel_fl", "exterior", "photo", false, { guide: "wheel" }),
  s("wheel_fr", "exterior", "photo", false, { guide: "wheel" }),
  s("wheel_rl", "exterior", "photo", false, { guide: "wheel" }),
  s("wheel_rr", "exterior", "photo", false, { guide: "wheel" }),
  // One stop per corner (owner, 2026-12-03): when tyres are asked, the tyre shot REPLACES the wheel
  // shot at the same corner: photo of the wheel, then brand / size / DOT typed straight after, like
  // the odometer. Never both: that walked the seller round the car twice.
  ...TYRE_POSITIONS.map((p) => s(`tyre_${p}`, "exterior", "tyre", true, { guide: "wheel", pos: p })),
  // Interior
  s("int_dash", "interior", "photo", true, { guide: "dash" }),
  s("int_odo", "interior", "odo", true, { guide: "odo" }),
  s("int_front_seats", "interior", "photo", true, { guide: "seats" }),
  s("int_rear_seats", "interior", "photo", false, { guide: "seats" }),
  s("int_boot", "interior", "photo", false, { guide: "boot" }),
  s("int_screen", "interior", "photo", false, { guide: "screen" }),
  s("int_gear", "interior", "photo", false, { guide: "gear" }),
  // Mechanical
  s("vin", "mechanical", "vin", true, { guide: "vin" }),
  s("engine", "mechanical", "photo", false, { guide: "engine" }),
  s("underbody", "mechanical", "photo", false, { guide: "underbody" }),
  s("spare", "mechanical", "photo", false, { guide: "tyre" }),
];

// The shots a tier walks, in order. `tyres:false` drops the tyre shots while the database column
// is not live (DB_TYRES), so no one is asked for a fact there is nowhere to save.
export function planFor(tier, { tyres = true } = {}) {
  return SHOTS.filter((x) => {
    if (x.kind === "tyre" && !tyres) return false;
    if (x.id.startsWith("wheel_") && tyres) return false; // the tyre shot covers that corner
    return tier === "full" || x.required;
  });
}

export const requiredIds = (plan) => plan.filter((x) => x.required).map((x) => x.id);

// ---- state --------------------------------------------------------------
// state = { tier, brand, model, year, shots: { [id]: { taken, skipped, url } }, f: { plate, vin, mileage, tyres: {fl:{...}} }, flaws: [{ url }], damageMap: [] }
export function emptyState(tier = "quick", brand = "", model = "", year = "") {
  return { tier, brand, model, year: String(year || ""), shots: {}, f: { plate: "", vin: "", mileage: "", tyres: {} }, flaws: [], damageMap: [] };
}

// Year of manufacture: 1980 .. next year (a new model year goes on sale the year before).
export const yearOk = (y) => { const n = parseInt(y, 10); return n >= 1980 && n <= new Date().getFullYear() + 1; };
export const cleanPlate = (raw) => String(raw ?? "").toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);
// A real plate has a letter and a number, but bespoke plates exist: only "too short" blocks.
export const plateOk = (raw) => cleanPlate(raw).replace(/ /g, "").length >= 2;
export const plateLooksUsual = (raw) => /^[A-Z]{1,3} ?[0-9]{1,4} ?[A-Z]?$/.test(cleanPlate(raw));
export const vinOk = (raw) => { const v = String(raw ?? "").trim().toUpperCase(); return isLikelyVin(v) || isChassisCode(v); };
export const mileageOk = (raw) => { const n = parseInt(String(raw ?? "").replace(/\D/g, ""), 10); return Number.isFinite(n) && n >= 0 && n <= 999999 && String(raw ?? "").replace(/\D/g, "") !== ""; };

// Is this shot finished? A data shot needs its fact as well as its photo (a restored draft has the
// fact but not the discarded photo, so the typed fact alone is enough for plate and VIN).
export function shotDone(shot, st) {
  const r = st.shots[shot.id] || {};
  if (r.skipped) return !shot.required;
  const taken = !!r.taken;
  switch (shot.kind) {
    case "plate": return plateOk(st.f.plate) && (taken || r.factOnly);
    case "vin": return vinOk(st.f.vin) && (taken || r.factOnly);
    case "odo": return taken && mileageOk(st.f.mileage);
    case "tyre": return taken && tyreComplete(st.f.tyres?.[shot.pos]);
    default: return taken;
  }
}

export function shotState(shot, st) {
  const r = st.shots[shot.id] || {};
  if (r.skipped && !shot.required) return "skipped";
  return shotDone(shot, st) ? "done" : "todo";
}

export const requiredLeft = (plan, st) => plan.filter((x) => x.required && !shotDone(x, st));
export const canFinish = (plan, st) => requiredLeft(plan, st).length === 0;

export function chapterProgress(plan, st) {
  return CHAPTERS.map((c) => {
    const all = plan.filter((x) => x.chapter === c);
    const req = all.filter((x) => x.required);
    return {
      chapter: c,
      total: all.length,
      required: req.length,
      requiredDone: req.filter((x) => shotDone(x, st)).length,
      done: all.filter((x) => shotDone(x, st)).length,
      finished: all.every((x) => shotDone(x, st) || shotState(x, st) === "skipped"),
    };
  });
}

// The next shot to show after `fromId`: the first one in plan order that is neither done nor skipped.
export function nextShot(plan, st, fromId = null) {
  const start = fromId ? plan.findIndex((x) => x.id === fromId) + 1 : 0;
  for (let i = start; i < plan.length; i++) if (shotState(plan[i], st) === "todo") return plan[i];
  for (let i = 0; i < start; i++) if (shotState(plan[i], st) === "todo") return plan[i];
  return null;
}

// What the form receives when the seller finishes. Public photos only, in plan order (the first
// is always the hero front-left shot), then flaw close-ups. A plate or VIN photo is never in here.
export function buildResult(plan, st) {
  const images = [];
  for (const x of plan) {
    if (!x.public || x.kind === "flaw") continue;
    const u = st.shots[x.id]?.url;
    if (u) images.push(u);
  }
  for (const f of st.flaws || []) if (f.url) images.push(f.url);
  return {
    images,
    brand: st.brand || "",
    model: st.model || "",
    year: yearOk(st.year) ? String(st.year) : "",
    plate_number: plateOk(st.f.plate) ? cleanPlate(st.f.plate) : "",
    vin_number: vinOk(st.f.vin) ? String(st.f.vin).trim().toUpperCase() : "",
    mileage: mileageOk(st.f.mileage) ? String(parseInt(String(st.f.mileage).replace(/\D/g, ""), 10)) : "",
    tyres: cleanTyres(st.f.tyres),
    damageMap: st.damageMap || [],
  };
}

// A draft keeps URLs and typed facts only. A photo still uploading or never uploaded is dropped
// (the seller retakes it); a plate / VIN keeps its typed fact (`factOnly`) because its photo is
// discarded by design.
export function toDraft(st) {
  const shots = {};
  for (const [id, r] of Object.entries(st.shots || {})) {
    const keep = { skipped: !!r.skipped };
    if (r.url) { keep.url = r.url; keep.taken = true; }
    if (id === "plate" || id === "vin") keep.factOnly = !!r.taken || !!r.factOnly;
    shots[id] = keep;
  }
  return { v: 1, savedAt: Date.now(), state: { ...st, shots, flaws: (st.flaws || []).filter((f) => f.url) } };
}

// ---- editing a finished shoot (SHOOT-EDIT, owner 2026-12-03) --------------
// The form (new car or Edit from the listing card) reopens the shoot to retake a photo or fix a typed
// fact. The shoot's photos are found by the shot id in their file name (photoTags.js), so nothing extra
// is stored. A plate / VIN has no photo by design: its typed fact counts (`factOnly`). Tyres typed with
// no tyre photo can still be corrected (`factOnly`), they just are not "done" until the photo exists.
// `shotIdOf` is passed in so this file keeps no import of the car page's helper.
export function seedFromForm(form, shotIdOf, tier = "full") {
  const st = emptyState(tier, form?.brand || "", form?.model || "", form?.year || "");
  for (const url of form?.images || []) {
    const id = shotIdOf(url);
    if (!id || id === "flaw" || !SHOTS.some((x) => x.id === id) || st.shots[id]) continue;
    st.shots[id] = { taken: true, url };
  }
  st.f.plate = form?.plate_number ? cleanPlate(form.plate_number) : "";
  st.f.vin = form?.vin_number ? String(form.vin_number).trim().toUpperCase() : "";
  st.f.mileage = form?.mileage != null && form.mileage !== "" ? String(form.mileage).replace(/\D/g, "") : "";
  if (plateOk(st.f.plate)) st.shots.plate = { ...(st.shots.plate || {}), factOnly: true };
  if (vinOk(st.f.vin)) st.shots.vin = { ...(st.shots.vin || {}), factOnly: true };
  const ty = form?.tyres && typeof form.tyres === "object" ? form.tyres : {};
  for (const p of TYRE_POSITIONS) {
    if (!ty[p]) continue;
    st.f.tyres[p] = { ...ty[p] };
    st.shots[`tyre_${p}`] = { ...(st.shots[`tyre_${p}`] || {}), factOnly: true };
  }
  st.damageMap = Array.isArray(form?.damageMap) ? form.damageMap : [];
  return st;
}

// Does the form hold anything a shoot made (a tagged photo or typed tyres)? Then the form offers
// "Retake or fix" instead of a fresh shoot.
export const formHasShoot = (form, shotIdOf) =>
  (form?.images || []).some((u) => shotIdOf(u)) || !!(form?.tyres && Object.keys(form.tyres).length);

// The photo URL per shot after an edit, plus the flaw photos taken in THIS session.
export function shotUrls(plan, st) {
  const out = {};
  for (const x of plan) if (x.public && st.shots[x.id]?.url) out[x.id] = st.shots[x.id].url;
  return out;
}

// Put an edited shoot back into the form's photo list WITHOUT moving anything: a retaken shot takes
// its old photo's place (so the seller's #1 stays #1), a shot taken for the first time goes on the end,
// and every untagged or flaw photo is left as it is. Returns the new list, capped at `max`.
export function mergeShootImages(images, urls, newFlaws, shotIdOf, max = 30) {
  const left = { ...urls };
  const out = (images || []).map((u) => {
    const id = shotIdOf(u);
    if (id && left[id]) { const n = left[id]; delete left[id]; return n; }
    return u;
  });
  for (const u of [...Object.values(left), ...(newFlaws || [])]) if (u && !out.includes(u)) out.push(u);
  return out.slice(0, max);
}
