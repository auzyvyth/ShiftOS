// Takes for the 10 s rebuild of the reference ad (src/refad). Mounts the REAL brand deals wizard
// (src/components/offers/OfferWizard.jsx) and the REAL "Promosi bulan ini" board (PromoBoard) on the
// owner's own page data (airymotors, his offers as they are on drevo.my today). The Proton X90 offer is
// the one typed in the ad: it is NOT saved anywhere (stubSupabase.js answers every write locally).
//   /refad.html?view=wizard              the wizard on its Proton X90 step (refad.cjs types into it)
//   /refad.html?view=board&x90=1         the board with the X90 offer added (refad.cjs moves it to that slide)
// Drevo red as the page colour (the owner asked for red, white and black in this ad).
import React from 'react';
import { createRoot } from 'react-dom/client';
import { i18nReady } from '../../../../src/i18n/config.js';
import '../../../../src/index.css';
import './fonts.css';
import OfferWizard from '../../../../src/components/offers/OfferWizard.jsx';
import PromoBoard from '../../../../src/components/agent/site/PromoBoard.jsx';
import SiteStyle from '../../../../src/components/agent/site/SiteStyle.jsx';
import PageLook from '../../../../src/components/agent/site/PageLook.jsx';

const q = new URLSearchParams(location.search);
const view = q.get('view') || 'wizard';
try { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('i18nextLng', 'ms'); } catch { /* fresh every take */ }

// airymotors' offers on drevo.my (read 2026-12-16), unchanged.
export const PROMOS = [
  { brand: 'Perodua', model: 'Myvi', until: '2026-12-31', rebate: 2350, gifts: ['tint', 'service', 'mats'], text: '' },
  { brand: 'Proton', model: 'S70 RS', until: '2027-01-31', rebate: 3200, gifts: ['tint', 'dashcam', 'fuel'], text: '' },
  { brand: 'Perodua', model: 'Alza', until: '2027-01-31', rebate: 3245, gifts: ['service', 'coating', 'fuel'], text: '' },
  { brand: 'Perodua', model: 'Axia', until: '2027-02-28', gifts: ['tint', 'roadtax', 'cover'], text: '' },
  { brand: 'Honda', model: 'WR-V', until: '2027-02-28', rebate: 369, gifts: ['mats', 'tint', 'coating'], text: '' },
  { brand: 'Honda', model: 'City Hatchback', until: '2027-02-28', rebate: 3322, gifts: ['tint', 'coating', 'cover'], text: '' },
  { brand: 'Honda', model: 'City', until: '2027-02-28', rebate: 3262, gifts: ['mats', 'tint', 'coating', 'fuel'], text: '' },
  { brand: 'Jaecoo', model: 'J5', until: '2027-02-28', rebate: 33333, gifts: ['tint', 'fuel'], text: '' },
  { brand: 'Toyota', model: 'Camry', until: '2027-02-28', rebate: 3200, gifts: ['mats', 'service', 'coating'], text: '' },
  { brand: 'Honda', model: 'HR-V', until: '2027-02-28', rebate: 3232, gifts: ['mats', 'service', 'fuel'], text: '' },
  { brand: 'Proton', model: 'e.MAS 7', until: '2027-02-28', rebate: 32332, gifts: ['service', 'fuel'], text: '' },
  { brand: 'Perodua', model: 'Bezza', until: '2027-02-28', rebate: 3200, gifts: ['tint', 'coating', 'service', 'cover'], text: 'Test' },
];
// What the ad types into the wizard (refad.cjs). Words in formal Malay.
export const X90 = { brand: 'Proton', model: 'X90', until: '2026-12-31', rebate: 3000, gifts: ['tint', 'service'], text: 'Penghantaran ke rumah percuma' };

globalThis.__STUB_TABLES = { profiles: [{ page_site: { promos: PROMOS } }] };
const LISTINGS = [{ id: 'x90-card', brand: 'Proton', model: 'X90', status: 'approved', new_car_model_id: 'x90-model', images: ['/refad-x90.png'] }];

function Board() {
  const promos = q.get('x90') === '1' ? [...PROMOS, X90] : PROMOS;
  return (
    <div className="ap ap--pro" data-mode="dark" style={{ '--ap-a': '#dc2626', '--ap-a2': '#ef4444', '--ap-b2': '#b91c1c', '--ap-b3': '#991b1b', '--ap-rgb': '220,38,38', minHeight: '100vh', padding: '40px 48px', boxSizing: 'border-box' }}>
      <SiteStyle />
      <PageLook dark />
      <div id="board"><PromoBoard site={{ promos }} cars={[]} firstName="airymotors" hasWa waUrlFor={() => '#'} onWhatsApp={() => {}} /></div>
    </div>
  );
}

i18nReady.then(() => createRoot(document.getElementById('root')).render(
  view === 'board' ? <Board /> : <OfferWizard userId="00000000-0000-4000-8000-000000000001" listings={LISTINGS} />,
));
