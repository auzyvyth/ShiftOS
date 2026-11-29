import React from 'react';
import { createRoot } from 'react-dom/client';
import '../../../../src/i18n/config.js';
import '../../../../src/index.css';
import './fonts.css';
import LivePresenter from '../../../../src/components/live/LivePresenter.jsx';
import { LISTINGS } from './fixture.js';
import { PERODUA } from './perodua.js';
import { ALLBRANDS, BRAND_ROW } from './allbrands.js';

const q = new URLSearchParams(location.search);
const lang = q.get('lang') === 'en' ? 'en' : 'ms';
try { localStorage.clear(); if (q.get('dark')) localStorage.setItem('xd_live_dark', '1'); } catch {}
// The brand label still reads XDrive in the app until switch night (BRAND-1); the ad says Drevo.
new MutationObserver(() => { document.querySelectorAll('.lp-brand').forEach((e) => { if (e.textContent !== 'Drevo') e.textContent = 'Drevo'; }); }).observe(document.body, { childList: true, subtree: true, characterData: true });
import ThisWeek from '../../../../src/components/crm/ThisWeek.jsx';
import { SAMPLE_LEADS, SAMPLE_CUSTOMERS } from './thisweek.jsx';
const TW = q.get('view') === 'thisweek';
import LoanPosterSheet from '../../../../src/components/poster/LoanPosterSheet.jsx';
import { rememberCutout } from '../../../../src/components/poster/renderCarPoster.js';
import LoanCheck from '../../../../src/components/loans/LoanCheck.jsx';
const VIEW = q.get('view');
const S70 = BRAND_ROW.find((c) => c.model === 'S70');
const SELLER = { id: 'demo', full_name: 'Aida Rahman', slug: 'aida', whatsapp_number: '0100000000', avatar_url: null };
const SAMPLE_LEAD = { id: 'l-hafiz', buyer_name: 'Hafiz Rahman', phone: '60100000001', stage: 'negotiating', car_listing_id: S70?.id, car_listings: S70 };
import i18next from 'i18next';
if (TW) { document.body.style.background = '#0b0c0f'; i18next.changeLanguage(lang); }
if (VIEW === 'poster' || VIEW === 'loancheck') { document.body.style.background = '#0b0c0f'; i18next.changeLanguage(lang); }
// Poster: the S70 with its platform photos 2 + 3 (new_car_model_media, S70 RS) for the Showroom frames.
// The hero is the S70 already cut out by Drevo's own model, handed to the sheet the way its
// "Remove background" button does (rememberCutout), so the car stands uncropped on the glow.
const POSTER_CAR = S70 && { ...S70, images: ['/nc/s70.webp', '/nc/s70-2.jpg', '/nc/s70-3.jpg'] };
const cutImg = new Image();
if (VIEW === 'poster') { cutImg.src = '/nc/s70.webp'; await cutImg.decode().catch(() => {}); rememberCutout('/nc/s70.webp', cutImg); }
createRoot(document.getElementById('root')).render(VIEW === 'poster' ? (
  <LoanPosterSheet car={POSTER_CAR} seller={SELLER} onClose={() => {}} theme="premium" />
) : VIEW === 'loancheck' ? (
  <LoanCheck lead={SAMPLE_LEAD} listings={[S70]} userId="demo" onClose={() => {}} onSaved={() => {}} onApply={() => {}} />
) : TW ? (
  <div className="tw-wrap" style={{ padding: '28px 40px', maxWidth: 860, margin: '0 auto' }}>
    <ThisWeek leads={SAMPLE_LEADS} customers={SAMPLE_CUSTOMERS} nudges={[]} packages={[]} repName="Aida" onContacted={() => {}}
      style={{ background: '#111318', border: 'none', borderRadius: 20, padding: 20, color: '#fff' }} />
  </div>
) :
  <LivePresenter listings={q.get('cars') === 'perodua' ? PERODUA : q.get('cars') === 'all' ? ALLBRANDS : q.get('cars') === 'brands' ? BRAND_ROW : LISTINGS} slug="aida" sellerId="demo" sellerName="Aida" sellerPhone="" onClose={() => {}} officialNew initialLang={lang} onReorder={async () => true} />
);
