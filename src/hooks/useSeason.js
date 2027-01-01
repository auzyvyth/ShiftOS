// Which festive look the public pages wear now: 'cny' | 'raya' | null (rule: config/seasons.js).
// Reads marketplace_settings.home_hero.festive through useMarketplaceSettings, and keeps the last answer on
// the device so a return visit paints the look at once. A failed read keeps that answer.
// Used by: pages/MarketplacePage.jsx, pages/deals/DealsPage.jsx, components/MarketplaceHeader.jsx.
import { useEffect } from 'react';
import useMarketplaceSettings from './useMarketplaceSettings';
import { pickSeason } from '../config/seasons';
import { todayMY } from '../utils/heroSlides';

const KEY = 'xd_season_ticks';

function kept() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

export function useSeason() {
  const { settings } = useMarketplaceSettings();
  // The saved row always has home_hero; the built-in fallback does not, so "not read yet" is not "unticked".
  const read = settings.home_hero ? settings.home_hero.festive || {} : null;
  const saved = read && JSON.stringify(read);
  useEffect(() => {
    if (saved) try { localStorage.setItem(KEY, saved); } catch { /* private mode */ }
  }, [saved]);
  return pickSeason(read || kept(), todayMY());
}
