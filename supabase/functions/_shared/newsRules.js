// NEWS-1 (owner, 2026-12-27: "for the news update and everything, I will post it on console"): the rules
// for news posts to Drevo's OWN Facebook Page, Instagram and Threads. One file, read by
// src/components/platform/NewsTab.jsx, supabase/functions/zernio-news and tests/newsRules.test.mjs
// (npm run test:news). The owner writes every post and presses the button: nothing posts on its own.
// Separate from marketingRules.js (Threads messages that sell Drevo to sellers): news may name JPJ or
// PUSPAKOM rules and carry a source link, so it has none of those word bans.

export const NEWS_PLATFORMS = ['facebook', 'instagram', 'threads'];
export const NEWS_LABEL = { facebook: 'Facebook Page', instagram: 'Instagram', threads: 'Threads' };
export const NEWS_MAX = { facebook: 5000, instagram: 2200, threads: 500 };
export const IG_MAX_HASHTAGS = 30;
export const LEAD_MIN = 10;        // a scheduled post must be at least this far ahead
export const MAX_AHEAD_DAYS = 60;

export const textLength = (s) => Array.from(String(s || '')).length;

// The words each network gets: Threads may carry its own shorter version.
export function textFor(platform, { text, threadsText } = {}) {
  const own = platform === 'threads' ? String(threadsText || '').trim() : '';
  return own || String(text || '').trim();
}

export function checkNews({ text, threadsText, platforms, hasPhoto } = {}) {
  const errors = [];
  const list = Array.isArray(platforms) ? platforms : [];
  if (!list.length) errors.push('no_platform');
  if (list.some((p) => !NEWS_PLATFORMS.includes(p)) || new Set(list).size !== list.length) errors.push('bad_platform');
  if (!String(text || '').trim()) errors.push('empty');
  for (const p of list) {
    if (!NEWS_PLATFORMS.includes(p)) continue;
    if (textLength(textFor(p, { text, threadsText })) > NEWS_MAX[p]) errors.push(`too_long_${p}`);
  }
  if (list.includes('instagram')) {
    if (!hasPhoto) errors.push('instagram_needs_photo');
    if ((String(text || '').match(/#[\p{L}\p{N}_]+/gu) || []).length > IG_MAX_HASHTAGS) errors.push('too_many_hashtags');
  }
  if (/x\s?-?drive/i.test(`${text || ''} ${threadsText || ''}`)) errors.push('brand_old_name');
  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}

export function timeProblem(at, now = new Date()) {
  const t = new Date(at).getTime();
  if (!Number.isFinite(t)) return 'bad_time';
  if (t < now.getTime() + LEAD_MIN * 60000) return 'too_soon';
  if (t > now.getTime() + MAX_AHEAD_DAYS * 86400000) return 'too_far';
  return null;
}

export const ERROR_TEXT = {
  no_platform: 'Pick where to post it.',
  bad_platform: 'That network cannot be used here.',
  empty: 'Write the post first.',
  too_long_facebook: 'Too long for Facebook (5,000 characters).',
  too_long_instagram: 'Too long for Instagram (2,200 characters).',
  too_long_threads: 'Too long for Threads (500 characters). Write a shorter Threads version.',
  instagram_needs_photo: 'Instagram needs a photo.',
  too_many_hashtags: 'Instagram allows 30 hashtags at most.',
  brand_old_name: 'The brand is Drevo, not the old name.',
  bad_time: 'Pick a date and time.',
  too_soon: 'Pick a time at least 10 minutes from now.',
  too_far: 'Pick a time within the next 60 days.',
};
