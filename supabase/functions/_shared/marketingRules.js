// MARKETING-1 (owner, 2026-12-05): the rules for Drevo's own Threads posts that talk to sellers
// (brand sales advisors + recon sellers). ONE file, read by supabase/functions/zernio-marketing and
// by tests/marketingRules.test.mjs (npm run test:marketing). The posts are written by Claude, read and
// approved by the owner, and sent on a schedule through Zernio. Nothing here is AI talking to a buyer.
//
// Zernio does NOT check text length (501 characters for Threads went through when tested), so this
// file is the only guard. Words follow CLAUDE.md: "Drevo" never the old name, no claim the platform does
// not check, no named competitor, no phone number (CDP-3), no invented price.

export const SITE = 'https://drevo.my';
export const LANES = ['advisors', 'recon'];
export const THREADS_MAX = 500;
// Where a post may send a reader. A path outside this list is refused, so a post can never link to
// somewhere else. Add a page here only when it has a crawler entry in api/og.js.
export const LINK_PATHS = ['/for-salesmen', '/plans'];
// Posts a day while the account is new. A new account that posts ten times on day one looks like a
// bot to Meta: week 1 = 3, week 2 = 5, week 3 = 7, week 4 on = 10. Zernio's own cap is 250 a day.
export const RAMP = [3, 5, 7, 10];
export const MIN_GAP_MIN = 45;      // minutes between two posts
export const MAX_BATCH = 30;        // drafts per request
export const MAX_AHEAD_DAYS = 10;   // how far ahead a post may be scheduled
export const LEAD_MIN = 10;         // a post must be at least this far in the future when approved

const len = (s) => Array.from(String(s || '')).length;

export function dailyCap(weeksLive) {
  const w = Math.max(0, Math.floor(Number(weeksLive) || 0));
  return RAMP[Math.min(w, RAMP.length - 1)];
}

const PHONE = /(?:\+?60|\b0)1\d[\s-]?\d{3,4}[\s-]?\d{4}\b|wa\.me\/|api\.whatsapp\.com/i;

// Claims the platform does not back, words the owner banned, and competitors. Case-insensitive.
// "verified" / "inspected" / "official": only is_verified (a person checked) may say verified, and
// nothing checks a car was inspected or a seller is a brand's official agent.
const BANNED = [
  [/x\s?-?drive/i, 'brand_old_name'],
  [/\b(verified|verify|inspected|inspection|puspakom[- ]checked|certified|official agent|authorised|authorized)\b/i, 'unbacked_claim'],
  [/\b(guarantee[sd]?|terjamin|no risk|risk[- ]free)\b|\b100\s?%/i, 'unbacked_claim'],
  [/\b(was|dulu|asal)\s*rm\s?49\b|rm\s?49\s*(was|dulu)/i, 'fake_was_price'],
  [/\b(mudah|carlist|carsome|carro|wapcar|mytukar|sa studio|zigwheels|paultan|carsifu|motortrader)\b/i, 'competitor'],
  [/\b(approved loan|loan approved|bank approval guaranteed|pasti lulus)\b/i, 'loan_promise'],
];

export function checkPost({ text, lane, cta, path } = {}) {
  const errors = [];
  const t = String(text || '');
  if (!t.trim()) errors.push('empty');
  if (!LANES.includes(lane)) errors.push('bad_lane');
  if (len(t) > THREADS_MAX) errors.push('too_long');
  if (PHONE.test(t) || PHONE.test(String(cta || ''))) errors.push('phone_number');
  // Links live ONLY in the automatic first comment (built by the server from `path`), never typed in
  // the post: a post that is only a link is how an account gets marked as spam.
  if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(my|com|net|io)\b/i.test(t)) errors.push('link_in_text');
  if (/https?:\/\/|www\./i.test(String(cta || ''))) errors.push('link_in_text');
  if ((t.match(/#/g) || []).length > 1) errors.push('too_many_hashtags');
  if (path != null && !LINK_PATHS.includes(path)) errors.push('bad_path');
  if (cta != null && len(cta) > 120) errors.push('cta_too_long');
  for (const [re, code] of BANNED) {
    if (re.test(t) || re.test(String(cta || ''))) errors.push(code);
  }
  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}

// The first comment: a short line + our link, tagged so the console can tell the two lanes apart.
export function firstComment({ lane, cta, path }) {
  if (!path) return null;
  const url = `${SITE}${path}?src=threads&c=${lane}`;
  const line = String(cta || '').trim();
  return line ? `${line}\n${url}` : url;
}

export const ERROR_TEXT = {
  empty: 'The post is empty.',
  bad_lane: 'Pick a lane: advisors or recon.',
  too_long: 'Over 500 characters (the Threads limit).',
  phone_number: 'Take the phone number out.',
  link_in_text: 'No link in the post. Links go only in the first comment (set a path).',
  too_many_hashtags: 'At most one hashtag.',
  bad_path: 'That page is not on the allowed list.',
  cta_too_long: 'The line above the link is over 120 characters.',
  brand_old_name: 'The brand is Drevo, not the old name.',
  unbacked_claim: 'Drevo does not check that claim (verified, inspected, official, guaranteed). Take it out.',
  fake_was_price: 'No "was RM49": nobody has paid it.',
  competitor: 'No competitor names.',
  loan_promise: 'Never promise a loan approval. The bank decides.',
};

// Planning checks used when a draft is approved. `slots` = ISO times of the other posts (scheduled or
// published) in the last/next days; `at` = this post's time. Returns an error code or null.
export function slotProblem(at, slots, now = new Date(), cap = RAMP[0], tz = 'Asia/Kuala_Lumpur') {
  const t = new Date(at).getTime();
  if (!Number.isFinite(t)) return 'bad_time';
  if (t < now.getTime() + LEAD_MIN * 60000) return 'too_soon';
  if (t > now.getTime() + MAX_AHEAD_DAYS * 86400000) return 'too_far';
  const day = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: tz });
  let sameDay = 0;
  for (const s of slots) {
    const o = new Date(s).getTime();
    if (!Number.isFinite(o)) continue;
    if (Math.abs(o - t) < MIN_GAP_MIN * 60000) return 'too_close';
    if (day(o) === day(t)) sameDay++;
  }
  if (sameDay >= cap) return 'daily_cap';
  return null;
}
