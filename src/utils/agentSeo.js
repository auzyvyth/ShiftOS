// What Google is handed for an agent page (/s/:slug) — ONE definition, read by
// the crawler render (api/og.js buildSalesmanHtml), the SPA page
// (SalesmanProfilePage) and the Premium settings preview (AgentSearchPreview).
// The preview is only honest if it runs the same code as the crawler, so never
// re-type this title or description anywhere else.
//
// Pure: no React, no Supabase. Imported by an edge function.

import { splitStock } from "./stock.js";

// Roughly where Google cuts a title / snippet on a phone. It measures pixels,
// not characters, so these are the safe side of the line, not the line itself.
export const TITLE_LIMIT = 60;
export const DESC_LIMIT = 155;

const clean = (v) => String(v ?? "").replace(/\s+/g, " ").trim();

export function agentName(p) {
  return clean(p?.full_name) || clean(p?.dealership) || clean(p?.slug);
}

// The seller's social media name (NICKNAME-1), without a leading @. Read from `p.nickname`, which the public
// page and the crawler render fetch with get_agent_nickname() on every plan, Lite included.
export function agentNickname(p) {
  const nick = clean(p?.nickname).replace(/^@+/, "");
  const key = (v) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
  // The same word as the name, or the page name, says nothing new.
  return nick && key(nick) !== key(agentName(p)) ? nick : "";
}

export function agentLocation(p) {
  return [p?.city, p?.state].map(clean).filter(Boolean).join(", ");
}

// What the agent sells, read from the cars on the page (owner, 2026-10-23): a
// page of nothing but new cars of ONE brand is a "<Brand> Sales Advisor", which
// is what buyers search ("Proton Selayang"). "Sales advisor" is the seller's own
// claim (nothing checks brand employment), so never "official" or "authorised".
// Any used/recon car, or two brands, keeps the plain "Car Agent".
export function agentRole(cars, lang = "ms") {
  const list = Array.isArray(cars) ? cars : [];
  const brandRole = (() => {
    if (!list.length || list.some((c) => c?.condition !== "new")) return null;
    const brands = new Set(list.map((c) => clean(c?.brand)).filter(Boolean));
    return brands.size === 1 ? [...brands][0] : null;
  })();
  // "Sales Advisor" is what Malaysian buyers type ("Proton Sales Advisor"), so it stays in Malay too.
  if (brandRole) return `${brandRole} Sales Advisor`;
  return null;
}

// The business name the agent trades under, when it is not just their own name
// again: buyers search "Premium Motors", and the title only carried the person.
export function agentBusiness(p) {
  const biz = clean(p?.dealership);
  const key = (v) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
  return biz && key(biz) !== key(agentName(p)) ? biz : "";
}

// Malay first (owner, 2026-12-02): `lang` is "ms" (default) or "en". The crawler page and the
// SPA both call these, so Google and the visitor read the same words.
const isEn = (lang) => String(lang || "").toLowerCase().startsWith("en");

export function agentPageTitle(p, cars, lang = "ms") {
  const en = isEn(lang);
  const loc = agentLocation(p);
  const biz = agentBusiness(p);
  const nick = agentNickname(p);
  const role = agentRole(cars, lang) || (en ? "Car Agent" : "Ejen Kereta");
  const at = en ? "in" : "di";
  const tail = (withLoc) => ` — ${role}${withLoc && loc ? ` ${at} ${loc}` : ""} | Drevo`;
  const base = `${agentName(p)}${biz ? ` (${biz})` : ""}${tail(true)}`;
  if (!nick) return base;
  // The nickname is what a buyer who knows the seller by their TikTok name types, so it stays and the
  // LOCATION gives way first when the title would be cut (it also sits in the description and the page).
  const head = `${agentName(p)} (@${nick})${biz ? ` · ${biz}` : ""}`;
  for (const withLoc of [true, false]) {
    const t = `${head}${tail(withLoc)}`;
    if (t.length <= TITLE_LIMIT) return t;
  }
  return base; // even the short form is too long (a very long name + business): leave the title as it was
}

// The agent's own bio, else a sentence built only from facts we hold.
// `bio` only — `about_text` is the DEALER's "About us", never the agent's.
export function agentPageDescription(p, carCount = 0, carList, lang = "ms") {
  const en = isEn(lang);
  const bio = clean(p?.bio);
  if (bio) return bio.length > DESC_LIMIT ? `${bio.slice(0, DESC_LIMIT - 3).trimEnd()}...` : bio;
  const loc = agentLocation(p);
  const nick = agentNickname(p) ? ` (@${agentNickname(p)})` : "";
  const role = agentRole(carList, lang);
  // STOCK-VS-CATALOGUE: only real cars are "for sale"; new-car model cards are a catalogue, never counted.
  const split = carList ? splitStock(carList) : null;
  const n = split ? split.cars.length : carCount;
  const hasModels = !!split?.models.length;
  if (en) {
    const cars = n > 0 ? ` Browse ${n} ${n === 1 ? "car" : "cars"} for sale and message them directly.`
      : hasModels ? " See new car models and prices, and message them directly." : "";
    return `${agentName(p)}${nick} is a ${role ? role.replace(/Sales Advisor$/, "sales advisor") : "car sales agent"}${loc ? ` in ${loc}` : ""} on Drevo.${cars}`;
  }
  const who = role ? role.replace(/Sales Advisor$/, "sales advisor") : "ejen jualan kereta";
  const cars = n > 0 ? ` Layari ${n} kereta dijual di Drevo dan mesej terus kepada mereka.`
    : hasModels ? " Lihat model kereta baharu dan harga di Drevo, dan mesej terus kepada mereka." : " Di Drevo.";
  return `${agentName(p)}${nick}, ${who}${loc ? ` di ${loc}` : ""}.${cars}`;
}

// Plain-English problems with how the result will read, worst first. Each is
// something the agent can fix in Settings; nothing here is a guess about rank.
export function agentSeoIssues(p) {
  const issues = [];
  const name = clean(p?.full_name);
  const bio = clean(p?.bio);
  if (!name) issues.push({ key: "name", kind: "missing", text: "Add your name. Without it Google shows your username instead." });
  else if (name === name.toLowerCase() && /[a-z]/.test(name)) issues.push({ key: "name", kind: "lower", text: "Your name is all lowercase. Capitalise it the way you write it, e.g. \"Ali Hassan\"." });
  else if (name === name.toUpperCase() && /[A-Z]{3}/.test(name)) issues.push({ key: "name", kind: "caps", text: "Your name is in capitals, which reads like shouting in a search result. Write it as \"Ali Hassan\"." });
  if (!clean(p?.nickname)) issues.push({ key: "nickname", text: "Add your social media name (the one you use on TikTok or Facebook). Buyers who know you by it can then find your page." });
  if (!bio) issues.push({ key: "bio", kind: "missing", text: "Add a bio. It is the grey text under your name on Google, and the words in it are what buyers search for (car models, area)." });
  else if (bio.length > DESC_LIMIT) issues.push({ key: "bio", kind: "long", text: `Google shows about the first ${DESC_LIMIT} characters of your bio. Put the cars you sell and your area first.` });
  if (!agentLocation(p)) issues.push({ key: "location", text: "Add your city and state (Contact & Location). Buyers search \"car agent <area>\"." });
  else if (agentPageTitle(p).length > TITLE_LIMIT) issues.push({ key: "title", text: "Your title is long enough that Google will cut the end off. A shorter city name helps, e.g. \"Kuala Lumpur\" instead of \"Wilayah Persekutuan Kuala Lumpur\"." });
  return issues;
}

// The link-preview picture for an agent page, made by api/agent-card.js: cover,
// profile photo, role, name, town and chips. `v` changes when anything drawn on
// it changes, so an edit is a new URL and WhatsApp/Facebook fetch it again
// instead of showing their cached copy. (The car count is not in it; the image
// itself is re-made at most a day later.)
// CARD_LOOK changes whenever the picture's DRAWING changes, so every link already shared gets the new one
// (WhatsApp keeps a preview per exact URL for days). 2 = SHARE-STAGE: no cover shows the lead car (2026-12-19).
// 3 = STOCK-VS-CATALOGUE: model cards are a "new models" chip, not "cars for sale" (2026-12-26).
const CARD_LOOK = 3;
export function agentCardVersion(p) {
  const key = [CARD_LOOK, p?.cover_url, p?.avatar_url, p?.full_name, p?.dealership, p?.job_title, p?.city, p?.state, p?.is_verified,
    (Array.isArray(p?.specializations) ? p.specializations : []).join(",")].map((v) => String(v ?? "")).join("|");
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h * 33) ^ key.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
export function agentShareImage(p, siteUrl) {
  if (!p?.slug) return null;
  return `${siteUrl}/api/agent-card?slug=${encodeURIComponent(p.slug)}&v=${agentCardVersion(p)}`;
}

// The words of the crawler render's body (api/og.js buildSalesmanHtml), BM + EN. Seller-typed text (name, bio,
// job title, specialisations, dealership) always passes through untouched.
const BODY = {
  ms: {
    htmlLang: "ms", ogLocale: "ms_MY",
    defaultJob: "Ejen Jualan Kereta",
    at: "di",
    specialises: (list) => `Pakar dalam: ${list}.`,
    sold: (n) => `${n} kereta telah dijual di Drevo.`,
    carsFrom: (name) => `Kereta dijual oleh ${name}`,
    modelsFrom: (name) => `Model kereta baharu daripada ${name}`,
    soon: "Senarai baharu akan datang.",
    browse: "Layari semua kereta terpakai di drevo.my",
    madeWith: "Halaman ini dibuat dengan Drevo. Salesman kereta boleh buat halaman sendiri secara percuma.",
  },
  en: {
    htmlLang: "en", ogLocale: "en_MY",
    defaultJob: "Car Sales Agent",
    at: "at",
    specialises: (list) => `Specialises in: ${list}.`,
    sold: (n) => `${n} car${n === 1 ? "" : "s"} sold on Drevo.`,
    carsFrom: (name) => `Cars for sale from ${name}`,
    modelsFrom: (name) => `New car models from ${name}`,
    soon: "New listings coming soon.",
    browse: "Browse all used cars on drevo.my",
    madeWith: "This page is made with Drevo. Car salesmen can make their own page for free.",
  },
};
export const agentBodyCopy = (lang) => BODY[isEn(lang) ? "en" : "ms"];
