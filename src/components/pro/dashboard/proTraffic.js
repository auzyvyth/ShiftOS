// PRO-DASH: turns the rows of get_seller_pro_traffic() into what the two charts draw.
// Pure functions (no React, no Supabase) so tests/proTraffic.test.mjs can run them in node.
// "On one of their cars" includes visits with no page name in the link (migration 20270119a).
// A row is { d: 'YYYY-MM-DD' (Malaysian day), ch: channel, v: visits, t: WhatsApp + call taps }.
// 'shared' = links passed on (Share button, copied link, Telegram) and auto-posts; 'direct' = no source
// seen. Both used to sit in 'other', which held most visits and said nothing.
export const PLATFORM_KEYS = ['facebook', 'instagram', 'tiktok', 'google', 'whatsapp', 'shared', 'direct', 'other'];

export const platformOf = (ch) => {
  if (ch === 'facebook' || ch === 'messenger' || ch === 'fbads') return 'facebook';
  if (ch === 'google' || ch === 'search' || ch === 'googleads') return 'google';
  if (ch === 'instagram' || ch === 'tiktok' || ch === 'whatsapp') return ch;
  if (ch === 'share' || ch === 'copy' || ch === 'telegram' || ch === 'autopost') return 'shared';
  if (!ch || ch === 'direct') return 'direct';
  return 'other';
};

const DAY = 86400000;
export const todayKey = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(now);
// Day keys are handled as UTC midnight so adding days never crosses a clock change.
const toMs = (key) => Date.parse(`${key}T00:00:00Z`);
export const addDays = (key, n) => new Date(toMs(key) + n * DAY).toISOString().slice(0, 10);

const sumBetween = (rows, from, to, pick) =>
  rows.reduce((s, r) => (r.d >= from && r.d <= to ? s + pick(r) : s), 0);

// Change against the same number of days before. null when there is nothing fair to compare:
// no visits then, or the seller's records start inside that earlier window.
const change = (rows, days, today, now) => {
  const prevFrom = addDays(today, -2 * days + 1);
  const first = rows.reduce((m, r) => (m === null || r.d < m ? r.d : m), null);
  if (first === null || first > prevFrom) return null;
  const prev = sumBetween(rows, prevFrom, addDays(today, -days), (r) => r.v);
  return prev > 0 ? ((now - prev) / prev) * 100 : null;
};

// The big chart: daily points up to a month, weekly points (7 days ending today) beyond.
export function series(rows, days, today = todayKey()) {
  const from = addDays(today, -days + 1);
  const size = days <= 31 ? 1 : 7;
  const points = [];
  for (let end = today; end >= from; end = addDays(end, -size)) {
    const start = addDays(end, -size + 1) < from ? from : addDays(end, -size + 1);
    points.unshift({
      from: start,
      to: end,
      visits: sumBetween(rows, start, end, (r) => r.v),
      taps: sumBetween(rows, start, end, (r) => r.t),
    });
  }
  const total = sumBetween(rows, from, today, (r) => r.v);
  return { points, total, delta: change(rows, days, today, total), perMonth: Math.round((total / days) * 30) };
}

// The strip under the big chart: one piece per calendar month in the window.
export function months(rows, days, today = todayKey()) {
  const from = addDays(today, -days + 1);
  const out = [];
  for (let key = from.slice(0, 7); key <= today.slice(0, 7);) {
    const tapped = rows.some((r) => r.t > 0 && r.d >= from && r.d <= today && r.d.startsWith(key));
    out.push({ key, tapped, current: key === today.slice(0, 7) });
    const [y, m] = key.split('-').map(Number);
    key = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  }
  return out;
}

export function platforms(rows, days, today = todayKey()) {
  const from = addDays(today, -days + 1);
  const bars = PLATFORM_KEYS.map((key) => ({
    key,
    value: sumBetween(rows, from, today, (r) => (platformOf(r.ch) === key ? r.v : 0)),
  }));
  const total = bars.reduce((s, b) => s + b.value, 0);
  return { bars, total, delta: change(rows, days, today, total) };
}
