// FESTIVE (owner, 2026-12-31): the Chinese New Year and Hari Raya looks on the home page and /deals.
// ONE place for when each look runs. No database: change the dates here.
//
// Connects to:
//  - components/season/*                  the festive hero, the festive /deals page and the drawings
//  - pages/MarketplacePage.jsx            swaps the home hero while a season runs (and offers exist)
//  - pages/deals/DealsPage.jsx            swaps the /deals home, decorates the brand and model banners
//  - components/MarketplaceHeader.jsx     the offers link reads "Tawaran CNY" / "Tawaran Raya"
//
// Preview before the date (never on drevo.my): add ?season=cny or ?season=raya to a staging or preview
// address; ?season=off goes back. It is remembered for that browser tab only.
import { malaysiaDate } from '../utils/myDay';

// Malaysia dates, both ends included. CNY 2027 is 6-7 Feb; Ramadan starts about 8 Feb; Raya about 10 Mar.
export const SEASONS = [
  { key: 'cny', from: '2027-01-11', to: '2027-02-07' },
  { key: 'raya', from: '2027-02-08', to: '2027-03-24' },
];

const PREVIEW_KEY = 'xd_season_preview';
const KNOWN = ['cny', 'raya', 'off'];
const isTestHost = (host) => host === 'localhost' || host.endsWith('.vercel.app');

function previewSeason() {
  if (typeof window === 'undefined' || !isTestHost(window.location.hostname)) return null;
  const q = new URLSearchParams(window.location.search).get('season');
  try {
    if (KNOWN.includes(q)) { sessionStorage.setItem(PREVIEW_KEY, q); return q; }
    const kept = sessionStorage.getItem(PREVIEW_KEY);
    return KNOWN.includes(kept) ? kept : null;
  } catch {
    return KNOWN.includes(q) ? q : null;
  }
}

// 'cny' | 'raya' | null
export function activeSeason(today = malaysiaDate()) {
  const preview = previewSeason();
  if (preview) return preview === 'off' ? null : preview;
  return SEASONS.find((s) => today >= s.from && today <= s.to)?.key || null;
}
