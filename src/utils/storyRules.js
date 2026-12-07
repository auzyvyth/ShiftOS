// Drevo Stories (STORIES-1, dealers only, owner 2026-12-05): a won deal becomes a public case-study page on
// the dealer's own site, ONLY when all four gates pass. This is the ONE rules file for the browser; the
// database repeats every rule in migration 20261206b (dealer_story_gate, _story_words_problem) and
// `npm run test:storyrules` checks both say the same. Scope: docs/DREVO_STORIES_SCOPE.md.
//
// G1 Real records  : a won deal on this dealer's sold car.
// G2 Photos + words: STORY_MIN_PHOTOS usable photos and the dealer's own paragraph (STORY_MIN_TEXT+ chars,
//                    not copied from their other stories).
// G3 Logged work   : at least STORY_MIN_SECTIONS of inspection / preparation / handover have a record.
// G4 Buyer said yes: the buyer ticked "publish" on their own link and has not withdrawn.
// No gate = no page. Nothing here invents a fact: every section comes from a row.

export const STORY_MIN_PHOTOS = 3;
export const STORY_MAX_PHOTOS = 12;
export const STORY_MIN_TEXT = 200;
export const STORY_MAX_TEXT = 2000;
export const STORY_MIN_SECTIONS = 2;
export const STORY_SIGN_MAX = 60;
export const QUOTE_MAX = 300;
export const COPY_SHARE_MAX = 0.5; // more than half the sentences shared with another story = copied

// Claims a record cannot prove. A story never says them, in English or Malay.
export const BANNED_CLAIMS = [
  "accident free", "accident-free", "no accident", "never accident",
  "flood free", "flood-free", "never flooded", "not flooded",
  "genuine mileage", "original mileage", "mileage verified", "verified mileage",
  "warranty", "guarantee", "guaranteed",
  "tiada kemalangan", "bebas kemalangan", "bebas banjir", "tidak pernah banjir", "mileage asli", "jaminan",
];

// Inspection areas (same keys as src/components/AppraisalChecklist.jsx APPRAISAL_AREAS).
export const STORY_AREAS = [
  ["exterior", "Exterior, body and paint"],
  ["interior", "Interior and upholstery"],
  ["engine", "Engine"],
  ["transmission", "Transmission"],
  ["suspension", "Suspension and brakes"],
  ["electrical", "Electrical and aircon"],
  ["tyres", "Tyres"],
  ["documents", "Documents"],
];

// Handover steps a story may show. loan_settlement and puspakom_b7 are NEVER shown: B7 only exists on a
// financed car, so listing it would tell the world the buyer took a loan.
export const STORY_STEPS = [
  ["insurance", "Insurance cover note"],
  ["puspakom_b5", "Puspakom B5 inspection"],
  ["jpj_transfer", "JPJ ownership transfer"],
  ["road_tax", "Road tax in the buyer's name"],
  ["geran_collection", "New geran collected"],
  ["handover", "Vehicle handover"],
];

export const SOURCE_WORDS = {
  whatsapp: "WhatsApp", chat: "chat on Drevo", enquiry: "an enquiry form", drevo_enquiry: "an enquiry on Drevo",
  walk_in: "a walk-in", referral: "a referral", find_me: "a Find me request", manual: "the dealership",
};

// The characters stripped before looking for a phone / IC number (same as deliveryCaption.js).
const SEPARATORS = /[\s\-.+()]/g;
export const hasNumberRun = (s) => /[0-9]{7,}/.test(String(s || "").replace(SEPARATORS, ""));
export const hasMoney = (s) => /\brm\s*[0-9]/i.test(String(s || ""));
export const cleanText = (s, max) => String(s ?? "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);

// What is wrong with typed words, as a short key, or "" when fine. Same order as the SQL.
export function wordsProblem(s) {
  const v = String(s || "").toLowerCase();
  if (hasNumberRun(v)) return "number";
  if (hasMoney(v)) return "money";
  if (BANNED_CLAIMS.some((c) => v.includes(c))) return "claim";
  return "";
}
export const WORDS_MESSAGE = {
  number: "Take out the long number. No phone, IC or other numbers.",
  money: "Take out the price. A story never shows money.",
  claim: "Take out claims a record cannot prove (accident free, flood free, mileage, warranty, guarantee).",
};
export const bannedClaimIn = (s) => BANNED_CLAIMS.find((c) => String(s || "").toLowerCase().includes(c)) || "";

// Sentences used for the copy check: lower case, longer than 20 characters.
export function sentences(s) {
  return String(s || "").toLowerCase().split(/[.!?\n]+/).map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => x.length > 20);
}
// Share of this text's sentences found in another text, 0..1.
export function copyShare(text, other) {
  const mine = sentences(text);
  if (!mine.length) return 0;
  const theirs = new Set(sentences(other));
  return mine.filter((x) => theirs.has(x)).length / mine.length;
}
export const isCopied = (text, others = []) => others.some((o) => copyShare(text, o) > COPY_SHARE_MAX);

// A cost row's label may show only when it says no money, number or unprovable claim.
export const costLabelOk = (label) => !!String(label || "").trim() && !wordsProblem(label) && !/[0-9]{4,}/.test(String(label));

// The four gates from what the editor holds. `d` = {
//   won, carSold, photos: [{shows_buyer}], text, otherTexts, sections: {inspection, preparation, handover},
//   consent: {ok_publish, ok_face, withdrawn_at} }
// Returns { ok, gates: [{key, ok, why}] }; the database runs the same checks before publishing.
export function storyGates(d = {}) {
  const c = d.consent || {};
  const face = !!c.ok_face && !c.withdrawn_at;
  const usable = (d.photos || []).filter((p) => face || !p.shows_buyer).length;
  const text = cleanText(d.text, STORY_MAX_TEXT);
  const words = wordsProblem(text) || wordsProblem(d.signedBy);
  const copied = isCopied(text, d.otherTexts || []);
  const s = d.sections || {};
  const backed = ["inspection", "preparation", "handover"].filter((k) => !!s[k]).length;
  const gates = [
    { key: "records", ok: !!d.won && !!d.carSold, why: !d.won ? "The deal is not marked won." : !d.carSold ? "The car is not marked sold." : "" },
    {
      key: "photos_words",
      ok: usable >= STORY_MIN_PHOTOS && text.length >= STORY_MIN_TEXT && !words && !copied,
      why: usable < STORY_MIN_PHOTOS ? `Add ${STORY_MIN_PHOTOS - usable} more photo${STORY_MIN_PHOTOS - usable === 1 ? "" : "s"}${(d.photos || []).length > usable ? " (photos showing the buyer only count once they agree)" : ""}.`
        : text.length < STORY_MIN_TEXT ? `Write ${STORY_MIN_TEXT - text.length} more characters about this deal.`
        : words ? WORDS_MESSAGE[words]
        : copied ? "This paragraph repeats one of your other stories. Write this one fresh." : "",
    },
    { key: "work", ok: backed >= STORY_MIN_SECTIONS, why: backed >= STORY_MIN_SECTIONS ? "" : `Log ${STORY_MIN_SECTIONS - backed} more: the inspection grades, a repair cost, or the handover steps.` },
    { key: "consent", ok: !!c.ok_publish && !c.withdrawn_at, why: c.withdrawn_at ? "The buyer said no or took it back." : c.ok_publish ? "" : "Waiting for the buyer to say yes on their link." },
  ];
  return { ok: gates.every((g) => g.ok), gates };
}

// "2026-10-14" -> "Oct 2026".
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function monthLabel(d) {
  const m = /^(\d{4})-(\d{2})/.exec(String(d || ""));
  return m && +m[2] >= 1 && +m[2] <= 12 ? `${MONTHS[+m[2] - 1]} ${m[1]}` : "";
}

export const carTitle = (car = {}) => [car.year, car.brand, car.model, car.variant].filter(Boolean).join(" ");

// The story's headline, from facts only.
export function storyHeadline(snap = {}) {
  const car = [snap.car?.brand, snap.car?.model, snap.car?.variant].filter(Boolean).join(" ");
  const days = Number(snap.days_to_delivery);
  if (car && Number.isFinite(days) && days >= 1 && days <= 120) return `${car}, from first message to the keys in ${days} day${days === 1 ? "" : "s"}`;
  return car ? `${car}, delivered ${monthLabel(snap.delivered_month) || ""}`.trim().replace(/,$/, "") : "A delivered car";
}

// The storage folder a story photo must live in. Reuses the dealer's delivery-photo folder rule
// (car_images_deliveries_insert), so no new storage policy is needed.
export const storyFolder = (dealerId, storyId) => `deliveries/${dealerId}/stories/${storyId}`;
