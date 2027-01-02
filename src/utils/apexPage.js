// APEX-PAGE: pure rules for the page a seller with Drevo Apex gets at /s/:slug
// (src/components/agent/apex/ApexPage.jsx). Run: npm run test:apexpage
import { isStockCar } from './reconPage.js';

// Buyers see the Apex page only once get_agent_apex exists (migration 20270126a). Until that is
// applied, only the signed-in seller sees it on their own page (my_pro_status). Flip the same
// night the migration runs.
export const DB_APEX_PAGE = false;

export const APEX_TABS = ['home', 'stock', 'calculator', 'buying', 'about'];
export const APEX_HASH = { home: '', stock: 'stok', calculator: 'kalkulator', buying: 'cara-beli', about: 'tentang' };
export const tabFromHash = (hash) => APEX_TABS.find((k) => APEX_HASH[k] && APEX_HASH[k] === String(hash || '').replace('#', '')) || 'home';

// Recon and used cars the seller has for sale. Never new cars or a brand's model cards.
export const apexCars = (listings) => (listings || []).filter((c) => isStockCar(c) && !c.is_model_card && !c.new_car_model_id);

export const carName = (c) => [c?.model, c?.variant].filter(Boolean).join(' ') || c?.brand || '';

export const dialFill = (value, max) => Math.max(6, Math.min(100, Math.round((Number(value) || 0) / max * 100)));
// Newer is fuller: this year = full, six years back = almost empty.
export const yearFill = (year, thisYear) => dialFill(6 - (thisYear - (Number(year) || thisYear)), 6);
