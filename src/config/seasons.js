// FESTIVE (owner, 2026-12-31): the Chinese New Year and Hari Raya looks on the home page and /deals.
// A look shows only while the owner has TICKED it (2027-01-01): console > Marketplace > Settings, "Festive look".
// The ticks live in marketplace_settings.home_hero.festive = { cny, raya }. After its last day a ticked look
// stops by itself. Both ticked: CNY first, then Hari Raya. No imports, so tests can load it.
//
// Connects to:
//  - hooks/useSeason.js                       reads the ticks for the public pages
//  - components/platform/FestiveTicksCard.jsx the two tick boxes
//  - components/season/*                      the festive hero, the festive /deals page and the drawings
// Test: npm run test:season.

// Last day of each look, Malaysia date, in the order they run. CNY 2027 is 6-7 Feb; Raya about 10 Mar.
export const SEASONS = [
  { key: 'cny', name: 'Chinese New Year', until: '2027-02-07' },
  { key: 'raya', name: 'Hari Raya', until: '2027-03-24' },
];

// 'cny' | 'raya' | null
export function pickSeason(ticks, today) {
  return SEASONS.find((s) => ticks?.[s.key] === true && today <= s.until)?.key || null;
}
