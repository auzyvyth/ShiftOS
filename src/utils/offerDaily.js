// BRAND-DEALS-DAILY (owner, 2026-12-19). The brand deals pop-up (components/offers/OfferWizard.jsx) asks ONE model a day.
// Its record lives on the seller's own row, starter_tasks.brand_deals_daily, so a second phone follows it too:
//   { day: 'YYYY-MM-DD',          // the Malaysia day the salesman answered (an offer or "no promo"): nothing more that day
//     later: 'YYYY-MM-DD',        // the day he pressed Later: the next showing that day has no Later
//     none: { '<model>': 'YYYY-MM-DD' } }  // "No promo this month": not asked again until that day has passed
// No database change: starter_tasks is the seller's own jsonb, written the same way as the pop-up stamps (newsSeen.js).
import { patchStarterTasks } from '../components/news/newsSeen';
import { modelKey } from '../config/dealModelOrder';

export const DAILY_KEY = 'brand_deals_daily';

// The last day of the month `ymd` is in.
export const monthEnd = (ymd) => {
  const [y, m] = String(ymd).split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};

export const cleanDaily = (raw) => {
  const d = raw && typeof raw === 'object' ? raw : {};
  const none = d.none && typeof d.none === 'object' ? d.none : {};
  return { day: typeof d.day === 'string' ? d.day : null, later: typeof d.later === 'string' ? d.later : null, none };
};

export const answeredToday = (daily, today) => !!daily && daily.day === today;
export const laterUsedToday = (daily, today) => !!daily && daily.later === today;
export const saidNoPromo = (daily, model, today) => {
  const until = daily?.none?.[modelKey(model)];
  return typeof until === 'string' && until >= today;
};

// Applies `patch` to the record and saves it; "none" entries that have run out are dropped. Returns the new record.
export function saveDaily(uid, current, patch, today) {
  const merge = (base) => {
    const b = cleanDaily(base);
    const none = { ...b.none, ...(patch.none || {}) };
    Object.keys(none).forEach((k) => { if (!(typeof none[k] === 'string' && none[k] >= today)) delete none[k]; });
    return { ...b, ...patch, none };
  };
  patchStarterTasks(uid, (tasks) => ({ ...tasks, [DAILY_KEY]: merge(tasks[DAILY_KEY]) }));
  return merge(current);
}
