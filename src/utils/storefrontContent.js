// What a dealer writes for the new home-page sections (STOREFRONT phase D, 2026-12-05), edited in
// dashboard Storefront > Content and saved on profiles (migration 20261206a):
//   storefront_included  { items: [key...], warranty_months?: n }   "What you get with every car"
//   storefront_faq       [ { q, a } ... ]                            "Questions buyers ask"
// ONE rules file for the editor, the page and the test (`node tests/storefrontContent.test.mjs`).
// The caps mirror the SQL CHECKs (object <= 2048 bytes, FAQ <= 10 rows and <= 8192 bytes), kept
// well under them so a save never hits the database limit.
// No invented claims: every line on the page is one the dealer ticked or typed. Pure, no DOM.

// The items a dealer can tick. Fixed wording (a free-text list would be another About box).
// `warranty` takes its months from warranty_months.
export const INCLUDED_ITEMS = [
  { key: "inspection", label: "Inspected before sale", note: "Checked by us before it goes on sale" },
  { key: "puspakom", label: "Puspakom inspection", note: "Puspakom B5 done for you" },
  { key: "service", label: "Full service before handover", note: "Oil, filters and fluids changed" },
  { key: "warranty", label: "Warranty", note: "Engine and gearbox cover" },
  { key: "transfer", label: "Name transfer handled", note: "JPJ ownership transfer done for you" },
  { key: "road_tax", label: "Road tax and insurance", note: "Renewed or arranged before you drive off" },
  { key: "loan", label: "Loan application help", note: "We send your papers to the banks" },
  { key: "detailing", label: "Cleaned and polished", note: "Inside and out, before handover" },
  { key: "spare_key", label: "Spare key", note: "Both keys when there are two" },
  { key: "records", label: "Service records shown", note: "What we have, you see before you pay" },
];
export const INCLUDED_KEYS = INCLUDED_ITEMS.map((i) => i.key);
export const WARRANTY_MONTHS = [3, 6, 12, 18, 24, 36];

export const FAQ_MAX = 8;
export const FAQ_Q_MAX = 120;
export const FAQ_A_MAX = 500;

const text = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

// Anything -> { items, warranty_months? } with known keys only, in list order, or null when empty.
export function cleanIncluded(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const picked = new Set(Array.isArray(v.items) ? v.items.filter((k) => typeof k === "string") : []);
  const items = INCLUDED_KEYS.filter((k) => picked.has(k));
  if (!items.length) return null;
  const out = { items };
  const m = Number(v.warranty_months);
  if (items.includes("warranty") && WARRANTY_MONTHS.includes(m)) out.warranty_months = m;
  return out;
}

// What the page prints: [{ key, label, note }], warranty with its months when set.
export function includedLines(v) {
  const c = cleanIncluded(v);
  if (!c) return [];
  return c.items.map((k) => {
    const item = INCLUDED_ITEMS.find((i) => i.key === k);
    if (k === "warranty" && c.warranty_months) return { ...item, label: `${c.warranty_months}-month warranty` };
    return item;
  });
}

// Anything -> [{ q, a }] with both filled, trimmed and capped, at most FAQ_MAX; [] when none.
export function cleanFaq(v) {
  if (!Array.isArray(v)) return [];
  const out = [];
  for (const r of v) {
    if (!r || typeof r !== "object") continue;
    const q = text(r.q, FAQ_Q_MAX);
    const a = text(r.a, FAQ_A_MAX);
    if (q && a) out.push({ q, a });
    if (out.length >= FAQ_MAX) break;
  }
  return out;
}

// Starting questions the editor offers (the dealer writes every ANSWER; a question with no answer
// is never saved, so nothing shows that the dealer did not write).
export const FAQ_STARTERS = [
  "Can I trade in my current car?",
  "Do you help with car loans?",
  "Can I book a test drive?",
  "What is included in the price?",
  "Do your cars come with a warranty?",
  "How long does the name transfer take?",
];

// schema.org FAQPage for the page's JSON-LD (only the dealer's own words).
export function faqSchema(faq) {
  const rows = cleanFaq(faq);
  if (!rows.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: rows.map((r) => ({ "@type": "Question", name: r.q, acceptedAnswer: { "@type": "Answer", text: r.a } })),
  };
}
