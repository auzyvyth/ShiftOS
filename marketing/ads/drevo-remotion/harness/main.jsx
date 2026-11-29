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
import i18next from 'i18next';
if (TW) { document.body.style.background = '#0b0c0f'; i18next.changeLanguage(lang); }
createRoot(document.getElementById('root')).render(TW ? (
  <div className="tw-wrap" style={{ padding: '28px 40px', maxWidth: 860, margin: '0 auto' }}>
    <ThisWeek leads={SAMPLE_LEADS} customers={SAMPLE_CUSTOMERS} nudges={[]} packages={[]} repName="Aida" onContacted={() => {}}
      style={{ background: '#111318', border: 'none', borderRadius: 20, padding: 20, color: '#fff' }} />
  </div>
) :
  <LivePresenter listings={q.get('cars') === 'perodua' ? PERODUA : q.get('cars') === 'all' ? ALLBRANDS : q.get('cars') === 'brands' ? BRAND_ROW : LISTINGS} slug="aida" sellerId="demo" sellerName="Aida" sellerPhone="" onClose={() => {}} officialNew initialLang={lang} onReorder={async () => true} />
);
