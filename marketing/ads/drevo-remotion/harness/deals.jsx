// Drevo Deals ad (briefs/brand-deals.md): the app's REAL offer wizard and REAL /deals page on made-up advisors.
// Sample data only: Jaecoo is used because its model photos ship in the repo (public/new-cars/jaecoo); no real
// advisor, buyer or price. Clock fixed at 2026-12-15 by harness/deals.cjs.
// ?view=wizard|deals   &lng=ms|en
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '../../../../src/i18n/config.js';
import '../../../../src/index.css';
import './fonts.css';
import OfferWizard from '../../../../src/components/offers/OfferWizard.jsx';
import DealsPage from '../../../../src/pages/deals/DealsPage.jsx';
import SalesmanProfilePage from '../../../../src/pages/SalesmanProfilePage.jsx';
import { premiumDark as PD } from '../../../../src/theme/tokens.js';

const q = new URLSearchParams(location.search);
const lang = q.get('lng') === 'en' ? 'en' : 'ms';
const view = q.get('view') || 'wizard';

const MODELS = [['J5', 'j5'], ['J5 EV', 'j5-ev'], ['J7', 'j7'], ['J7 PHEV', 'j7-phev'], ['J8', 'j8']];
const photo = (f) => `/new-cars/jaecoo/${f}.webp`;

// The seller's model cards (what the wizard walks through). No offers yet.
const LISTINGS = MODELS.map(([model, f]) => ({
  id: `c-${f}`, brand: 'Jaecoo', model, status: 'available', new_car_model_id: `m-${f}`, new_car_unit: false, images: [photo(f)],
}));
globalThis.__STUB_TABLES = {
  profiles: [{ page_site: {} }],
  new_car_model_media: MODELS.map(([model, f]) => ({ brand: 'Jaecoo', model, images: [photo(f)] })),
  new_car_models: [], // no invented prices: "after rebate" stays off
};

// Four made-up advisors with an offer on the J7 (what a buyer compares).
const ADV = [
  ['Aida Rahman', 'Shah Alam', 'Selangor', 1500, ['mats', 'dashcam', 'fuel'], '', '2026-12-31', 12],
  ['Hafiz Ismail', 'Petaling Jaya', 'Selangor', 1000, ['mats', 'fuel'], '', '2026-12-28', 25],
  ['Mei Ling Tan', 'Klang', 'Selangor', 800, ['dashcam', 'coating'], 'Naik taraf filem percuma', '2026-12-31', 9],
  ['Farid Azman', 'Subang Jaya', 'Selangor', 0, ['mats', 'cover', 'fuel', 'dashcam'], '', '2027-01-05', 40],
];
globalThis.__STUB_RPC = {
  get_deals: ADV.map(([full_name, city, state, rebate, gifts, other, until, reply], i) => ({
    brand: 'Jaecoo', model: 'J7', rebate, gifts, other: other || null, until, slug: `contoh-${i + 1}`, full_name, avatar_url: null, city, state,
    is_verified: i === 0, has_whatsapp: true, card_id: null, card_slug: null, reply_median_minutes: reply, reply_samples: 14,
  })),
};

// The advisor's own page (/s/<slug>): Promos of the month + Book a visit. A made-up Premium advisor.
const PAGE_CARS = MODELS.map(([model, f]) => ({
  id: `c-${f}`, slug: `jaecoo-${f}`, brand: 'Jaecoo', model, year: null, variant: null, selling_price: null, images: [photo(f)], dealer_id: 'adv-1',
  status: 'available', is_model_card: true, condition: 'new', state: 'Selangor', new_car_model_id: `m-${f}`,
}));
const PROMOS = [['J7', 1500, ['mats', 'dashcam', 'fuel'], '2026-12-31'], ['J5', 1000, ['mats', 'fuel'], '2026-12-31'], ['J8', 2000, ['dashcam', 'tint', 'fuel'], '2026-12-31']]
  .map(([model, rebate, gifts, until]) => ({ brand: 'Jaecoo', model, text: '', until, rebate, gifts }));
if (view === 'page') {
  globalThis.__STUB_TABLES = { ...globalThis.__STUB_TABLES, public_car_listings: PAGE_CARS, seller_public_stats: [{ sold_count: 12 }], reviews: [] };
  globalThis.__STUB_RPC = {
    get_agent_site: { promos: PROMOS }, get_agent_hero: null, get_agent_pins: [], get_agent_car_order: [],
    get_salesman_by_slug: {
      id: 'adv-1', full_name: 'Aida Rahman', avatar_url: null, dealership: null, site_name: null, brand_color: '#dc2626', slug: 'contoh-aida', subdomain: null,
      whatsapp_number: null, dealer_id: null, bio: 'Penasihat jualan Jaecoo. Boleh tanya apa-apa.', city: 'Shah Alam', state: 'Selangor', facebook: null, website: null,
      is_verified: false, deposit_policy: null, deposit_terms: null, processing_fee: null, handles_roadtax_insurance: false, location: 'Shah Alam, Selangor',
      business_hours: null, phone: null, has_whatsapp: true, has_phone: false, page_basic: false, job_title: 'Penasihat Jualan Jaecoo',
    },
    get_salesman_featured_listings: [], get_agent_about: null, get_agent_handover_photos: [], get_agent_nickname: null, get_salesman_live: null,
    get_booking_slots: null,
  };
}

function App() {
  if (view === 'page') {
    return (
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/s/contoh-aida']}>
          <Routes><Route path="/s/:slug" element={<SalesmanProfilePage />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
  }
  if (view === 'deals') {
    return (
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/deals/jaecoo/j7']}>
          <Routes><Route path="/deals/:brand/:model" element={<DealsPage />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
  }
  return (
    <div style={{ minHeight: '100vh', background: PD.canvas, fontFamily: 'var(--xd-font-body)' }}>
      <OfferWizard userId="demo-advisor" listings={LISTINGS} blocked={false} />
    </div>
  );
}

i18n.changeLanguage(lang).then(() => {
  createRoot(document.getElementById('root')).render(<App />);
  setTimeout(() => { window.DEALS_READY = true; }, 3400); // the wizard opens itself after 2.5 s
});
