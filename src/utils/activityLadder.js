// ACTIVITY-1 (owner, 2026-12-10): "how many people used the app today, a week ago, two weeks ago, a month ago".
// ONE rules file for the console's "Who is using it" block (platform/ActivityLadder.jsx).
//
// "Last seen" is `last_active_at` from get_account_activity: the latest of a car added, a lead, the last
// sign-in, the last session refresh (about hourly while the app is open) and a Live heartbeat. It is NOT
// auth.users.last_sign_in_at alone: a seller who stays signed in and uses the app every day has an old
// sign-in date, so a sign-in-only count calls the best users inactive.
//
// Days are Malaysia calendar days (UTC+8), so "Today" means since midnight in Malaysia, not the last 24 hours.

const MYT_MS = 8 * 3600 * 1000;
const DAY_MS = 86400000;

// Exclusive buckets: every counted account lands in exactly one, so the row counts add up to the total.
export const BUCKETS = [
  { id: "today",     label: "Today",            from: 0,  to: 0 },
  { id: "week",      label: "1 to 7 days ago",  from: 1,  to: 7 },
  { id: "fortnight", label: "8 to 14 days ago", from: 8,  to: 14 },
  { id: "month",     label: "15 to 30 days ago", from: 15, to: 30 },
  { id: "older",     label: "Over a month ago", from: 31, to: Infinity },
];

const dayNo = (ms) => Math.floor((ms + MYT_MS) / DAY_MS);

// Whole Malaysia calendar days between a moment and now; null when there is no moment.
export function daysAgo(iso, now = Date.now()) {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, dayNo(now) - dayNo(t));
}

export function bucketOf(iso, now = Date.now()) {
  const d = daysAgo(iso, now);
  if (d == null) return "never";
  const b = BUCKETS.find((x) => d >= x.from && d <= x.to);
  return b ? b.id : "older";
}

// Who counts as a user of the product: a customer's own account. Not the platform's own account, not a
// deleted one, not a seller the owner switched off for a reason (suspended).
export function isCounted(a) {
  if (!a) return false;
  if (a.role === "superadmin" || a.plan === "superadmin") return false;
  if (a.account_status === "deleted") return false;
  if (a.is_active === false && a.suspended_at) return false;
  return true;
}

// rows: accounts. lastOf(account) -> ISO string or null. hidden: Set of ids the owner marked "mine".
export function ladder(rows, lastOf, { hidden = new Set(), now = Date.now() } = {}) {
  const groups = { never: [] };
  BUCKETS.forEach((b) => { groups[b.id] = []; });
  let counted = 0;
  for (const a of rows || []) {
    if (!isCounted(a) || hidden.has(a.id)) continue;
    counted += 1;
    const iso = lastOf(a);
    groups[bucketOf(iso, now)].push({ account: a, last: iso, days: daysAgo(iso, now) });
  }
  Object.values(groups).forEach((g) => g.sort((x, y) => (x.days ?? 1e9) - (y.days ?? 1e9)));
  const n = (id) => groups[id].length;
  return {
    counted,
    groups,
    today: n("today"),
    last7: n("today") + n("week"),
    last30: n("today") + n("week") + n("fortnight") + n("month"),
    // Was using it in the last 30 days, but not this week: the people worth a WhatsApp.
    goingQuiet: [...groups.fortnight, ...groups.month],
  };
}

// "today", "yesterday", "5 days ago" -- the same words the Accounts table uses for its Last activity column.
export function sinceWords(days) {
  if (days == null) return "never";
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}
