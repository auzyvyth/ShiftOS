// When a Premium account ends, in Malaysia time (console People tab, "Premium" filter).
// One rule file: the table and the sort both read it. Pure, so it is easy to test.

const DAY = 86400000;
const MY = "Asia/Kuala_Lumpur";

// "15 Dec 2026, 14:30" in Malaysia time, whatever the admin's own time zone is.
export function fmtMalaysia(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("en-MY", { timeZone: MY, day: "numeric", month: "short", year: "numeric" });
  const time = d.toLocaleTimeString("en-GB", { timeZone: MY, hour: "2-digit", minute: "2-digit", hour12: false });
  return `${date}, ${time}`;
}

// state: "none" (no end date) | "left" (still running) | "ended".
// days = whole days left / whole days since it ended (never rounded up, so "1 day left" means 24h+).
export function premiumEnds(iso, now = Date.now()) {
  const t = iso ? new Date(iso).getTime() : NaN;
  if (Number.isNaN(t)) return { state: "none", at: "", text: "No end date", days: null, ms: null };
  const diff = t - now;
  const at = fmtMalaysia(iso);
  if (diff > 0) {
    const days = Math.floor(diff / DAY);
    const hours = Math.floor((diff % DAY) / 3600000);
    const text = days >= 1 ? `${days} day${days === 1 ? "" : "s"} left` : hours >= 1 ? `${hours}h left (under 1 day)` : "Under 1 hour left";
    return { state: "left", at, text, days, ms: diff };
  }
  const days = Math.floor(-diff / DAY);
  const text = days >= 1 ? `Ended ${days} day${days === 1 ? "" : "s"} ago` : "Ended today";
  return { state: "ended", at, text, days, ms: diff };
}

// Soonest to end first: still-running by end time, then ended (most recently ended first), then no end date.
export function comparePremiumEnds(a, b) {
  const rank = (e) => (e.state === "left" ? 0 : e.state === "ended" ? 1 : 2);
  const ea = premiumEnds(a), eb = premiumEnds(b);
  if (rank(ea) !== rank(eb)) return rank(ea) - rank(eb);
  if (ea.state === "left") return ea.ms - eb.ms;
  if (ea.state === "ended") return eb.ms - ea.ms;
  return 0;
}
