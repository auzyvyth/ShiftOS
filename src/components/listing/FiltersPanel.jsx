import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { valLabel } from '../../utils/valLabel';
import { ChevronRight, ChevronLeft, Search } from 'lucide-react';
import { CAR_DATA } from '../../data/carData';
import { MY_STATES } from '../../utils/locations';
import { LOGOS } from '../../config/brandLogos';
import { PRICE_STEPS } from '../PriceDrumPicker';
import { calcMonthly } from '../../utils/financing';
import { COLOURS as COLOUR_SWATCHES } from '../../utils/carFormOptions';
import {
  BRAND_OPTIONS, TRANSMISSIONS, FINANCING_TYPES, MILEAGE_OPTIONS, CONDITION_OPTIONS,
  FUEL_TYPES, COLOURS, YEARS,
} from '../../config/marketplaceConfig';
import { sv } from '../storefront/sections/shared';

// The showroom + dealer /cars filter panel (owner, 2026-11-22: Carlist's grouped drawer, done better).
// Sections: Car (Brand > Model rows that open a picker, Variant as a text box), Budget (Monthly | Price),
// Condition, Year & mileage, Location, then "More" (gearbox, fuel, colour, seller, payment) folded.
// It only edits the DRAFT: nothing loads until the buyer presses Search (owner: "only let it work once
// when user click search"), so there is no live car count on the button. Hot deals + body type are the
// chip row's job and are not repeated here.

const SELLER_TYPES = [{ value: 'dealer', key: 'lst.f.dealer' }, { value: 'agent', key: 'lst.f.agent' }, { value: 'private', key: 'lst.f.private' }];
const TOP_BRANDS = ['Perodua', 'Proton', 'Honda', 'Toyota'];
const MONTHLY_CHIPS = [800, 1200, 2000, 3000, 4000];
const PRICE_CHIPS = [50000, 80000, 100000, 150000, 200000, 300000];
const STEPS = PRICE_STEPS.filter((s) => s.value).map((s) => Number(s.value));
const fmt = (n) => Number(n).toLocaleString('en-MY');
const priceLabel = (n) => (n >= 1000000 ? `RM ${n / 1000000}M` : `RM ${n / 1000}k`);

// A monthly budget -> the nearest allowed max price, on the SAME loan the cards quote (calcMonthly:
// 90% loan, 7 years, DEFAULT_EIR). Nearest, not floor: the steps are 100k apart above RM 100k.
export function maxPriceForMonthly(monthly) {
  const per = calcMonthly(100000) / 100000;
  const raw = monthly / per;
  return STEPS.reduce((best, s) => (Math.abs(s - raw) < Math.abs(best - raw) ? s : best), STEPS[0]);
}

// Theme for the panel AND its container (drawer / sidebar), so both are painted from one place.
// Dealer sites use their saved theme (--sf-*, Dark or Light); the marketplace is the light surface.
export function filterTheme(dark) {
  return dark ? {
    '--fp-pg': sv('bg', '#0b0e14'), '--fp-card': sv('card', '#141821'),
    '--fp-row': 'color-mix(in srgb, var(--sf-text, #f3f4f6) 7%, transparent)',
    '--fp-text': sv('text', '#f3f4f6'), '--fp-muted': sv('muted', 'rgba(255,255,255,0.6)'),
    '--fp-line': sv('border', 'rgba(255,255,255,0.08)'),
    '--fp-ink': sv('text', '#f3f4f6'), '--fp-ink-text': sv('card', '#141821'),
  } : {
    '--fp-pg': '#f5f4f1', '--fp-card': '#ffffff', '--fp-row': '#f2f3f5',
    '--fp-text': '#111827', '--fp-muted': '#6b7280', '--fp-line': 'rgba(17,24,39,0.08)',
    '--fp-ink': '#0f1115', '--fp-ink-text': '#ffffff',
  };
}

const S = {
  sec: { marginBottom: '18px' },
  title: { fontSize: '11.5px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--fp-muted)', margin: '0 4px 8px' },
  card: { background: 'var(--fp-card)', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 0 0 1px var(--fp-line)' },
  pad: { padding: '14px' },
  row: { width: '100%', display: 'flex', alignItems: 'center', gap: '12px', padding: '13px 14px', background: 'none', border: 'none', color: 'var(--fp-text)', fontSize: '15px', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' },
  k: { color: 'var(--fp-muted)', width: '64px', flexShrink: 0, fontSize: '13.5px', overflowWrap: 'anywhere' },
  sub: { fontSize: '13px', color: 'var(--fp-muted)', margin: '0 2px 7px' },
};
const val = (on) => ({ flex: 1, minWidth: 0, fontWeight: on ? 700 : 500, color: on ? 'var(--fp-text)' : 'var(--fp-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
const chip = (on) => ({
  padding: '8px 13px', borderRadius: '999px', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
  fontSize: '13.5px', fontWeight: 600, whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis',
  background: on ? 'var(--fp-ink)' : 'var(--fp-card)', color: on ? 'var(--fp-ink-text)' : 'var(--fp-text)',
  boxShadow: on ? 'none' : '0 0 0 1px var(--fp-line)',
});
const line = { borderTop: '1px solid var(--fp-line)' };

function Seg({ options, value, onPick, onCard }) {
  return (
    <div role="group" style={{ display: 'flex', padding: '3px', borderRadius: '999px', background: onCard ? 'var(--fp-card)' : 'var(--fp-row)', boxShadow: onCard ? '0 0 0 1px var(--fp-line)' : 'none' }}>
      {options.map(([v, label]) => {
        const on = (value || '') === v;
        return (
          <button key={v || 'any'} type="button" aria-pressed={on} onClick={() => onPick(v)}
            style={{ flex: 1, minWidth: 0, padding: '8px 6px', borderRadius: '999px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: '13.5px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', background: on ? 'var(--fp-ink)' : 'transparent', color: on ? 'var(--fp-ink-text)' : 'var(--fp-muted)', transition: 'background-color 120ms var(--xd-ease-out), color 120ms var(--xd-ease-out)' }}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

function Logo({ brand, size = 26 }) {
  const src = LOGOS[brand];
  return (
    <span style={{ width: size, height: size, flexShrink: 0, borderRadius: '8px', background: '#fff', boxShadow: '0 0 0 1px var(--fp-line)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {src
        ? <img src={src} alt="" width={size - 6} height={size - 6} style={{ objectFit: 'contain', width: size - 6, height: size - 6 }} />
        : <span style={{ fontSize: size > 30 ? '11px' : '9.5px', fontWeight: 800, color: '#111827' }}>{brand.slice(0, 3).toUpperCase()}</span>}
    </span>
  );
}

// One picker screen (brand / model / state): back, search box, a list. Tapping a row sets it and
// goes back to the main screen.
// `inTop` = items already shown as tiles above the list: left out of the list until the buyer
// types, so the four big brands are not listed twice (2026-12-02 design pass).
function Picker({ title, searchPh, items, current, anyLabel, onPick, onBack, top, inTop = [] }) {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const shown = q ? items.filter((x) => x.toLowerCase().includes(q.toLowerCase())) : items.filter((x) => !inTop.includes(x));
  const rowStyle = (on) => ({ ...S.row, fontWeight: on ? 700 : 500 });
  return (
    <div>
      <button type="button" onClick={onBack} style={{ ...S.row, padding: '2px 2px 12px', fontSize: '17px', fontWeight: 800 }}>
        <ChevronLeft size={20} /> {title}
      </button>
      {items.length > 8 && (
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--fp-card)', borderRadius: '14px', padding: '0 12px', boxShadow: '0 0 0 1px var(--fp-line)', marginBottom: '12px' }}>
          <Search size={16} style={{ color: 'var(--fp-muted)', flexShrink: 0 }} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPh}
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', color: 'var(--fp-text)', fontSize: '16px', padding: '11px 0', fontFamily: 'inherit' }} />
        </label>
      )}
      {!q && top}
      <div style={S.card}>
        {!q && <button type="button" onClick={() => onPick('')} style={rowStyle(!current)}>{anyLabel}</button>}
        {shown.map((x, i) => (
          <button key={x} type="button" onClick={() => onPick(x)} style={{ ...rowStyle(current === x), ...((i || !q) ? line : null) }}>
            <span style={{ flex: 1 }}>{x}</span>
            {current === x && <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--fp-muted)' }}>{t('lst.f.selected')}</span>}
          </button>
        ))}
        {!shown.length && <div style={{ ...S.row, color: 'var(--fp-muted)', cursor: 'default' }}>{t('lst.f.noMatch')}</div>}
      </div>
    </div>
  );
}

// Budget's Monthly | Price is the SAME setting as the page's Monthly | Price switch (priceMode,
// src/utils/priceMode.js): two switches that looked alike but meant different things confused
// buyers (2026-12-02). It stays in the panel because the phone sheet covers the page's switch.
export default function FiltersPanel({ isMarketplace, draft, setDraftParam, priceMode, setPriceMode }) {
  const { t } = useTranslation();
  const d = draft;
  const [view, setView] = useState('main');
  const budget = priceMode === 'monthly' ? 'monthly' : 'price';
  const setBudget = (v) => setPriceMode?.(v);
  const moreCount = ['transmission', 'fuel_type', 'colour', 'seller_type', 'financing'].filter((k) => d[k]).length;
  const [moreOpen, setMoreOpen] = useState(moreCount > 0);
  const models = CAR_DATA[d.brand] || [];
  const maxP = Number(d.max_price) || 0;

  if (view === 'brand') {
    const topBrands = TOP_BRANDS.filter((b) => BRAND_OPTIONS.includes(b));
    const top = (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: '8px', marginBottom: '12px' }}>
        {topBrands.map((b) => (
          <button key={b} type="button" onClick={() => { setDraftParam('brand', b); setView('main'); }}
            style={{ background: 'var(--fp-card)', borderRadius: '14px', padding: '12px 4px 9px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', color: 'var(--fp-text)', fontSize: '12px', fontWeight: 700, minWidth: 0, overflowWrap: 'anywhere', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', boxShadow: d.brand === b ? '0 0 0 2px var(--fp-ink)' : '0 0 0 1px var(--fp-line)' }}>
            <Logo brand={b} size={36} />{b}
          </button>
        ))}
      </div>
    );
    return <Picker title={t('lst.f.brand')} searchPh={t('lst.f.searchBrand')} items={BRAND_OPTIONS} current={d.brand} anyLabel={t('lst.f.anyBrand')} top={top} inTop={topBrands}
      onPick={(b) => { setDraftParam('brand', b); setView('main'); }} onBack={() => setView('main')} />;
  }
  if (view === 'model') {
    return <Picker title={t('lst.f.brandModel', { brand: d.brand })} searchPh={t('lst.f.searchModel')} items={models} current={d.model} anyLabel={t('lst.f.anyBrandModel', { brand: d.brand })}
      onPick={(m) => { setDraftParam('model', m); setView('main'); }} onBack={() => setView('main')} />;
  }
  if (view === 'state') {
    return <Picker title={t('lst.f.state')} searchPh={t('lst.f.searchState')} items={MY_STATES} current={d.state} anyLabel={t('lst.f.allMalaysia')}
      onPick={(s) => { setDraftParam('state', s); setView('main'); }} onBack={() => setView('main')} />;
  }

  const chevron = <ChevronRight size={17} style={{ color: 'var(--fp-muted)', flexShrink: 0 }} />;
  const yearSel = (key, label) => (
    <label style={{ flex: 1, minWidth: 0, position: 'relative', background: 'var(--fp-row)', borderRadius: '12px', padding: '8px 12px' }}>
      <span style={{ display: 'block', fontSize: '11.5px', color: 'var(--fp-muted)' }}>{label}</span>
      <span style={{ display: 'block', fontSize: '15px', fontWeight: 700, color: 'var(--fp-text)' }}>{d[key] || t('lst.f.any')}</span>
      <select aria-label={key === 'year_from' ? t('lst.f.yearFrom') : t('lst.f.yearTo')} value={d[key] || ''} onChange={(e) => setDraftParam(key, e.target.value)}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer', fontSize: '16px' }}>
        <option value="">{t('lst.f.any')}</option>
        {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
    </label>
  );

  return (
    <div style={{ color: 'var(--fp-text)' }}>
      <div style={S.sec}>
        <p style={S.title}>{t('lst.f.car')}</p>
        <div style={S.card}>
          <button type="button" style={S.row} onClick={() => setView('brand')}>
            <span style={S.k}>{t('lst.f.brand')}</span>
            {d.brand && <Logo brand={d.brand} />}
            <span style={val(!!d.brand)}>{d.brand || t('lst.f.anyBrand')}</span>{chevron}
          </button>
          <button type="button" style={{ ...S.row, ...line, opacity: d.brand && models.length ? 1 : 0.45, cursor: d.brand && models.length ? 'pointer' : 'default' }}
            disabled={!d.brand || !models.length} onClick={() => setView('model')}>
            <span style={S.k}>{t('lst.f.model')}</span>
            <span style={val(!!d.model)}>{d.model || (d.brand ? t('lst.f.anyModel') : t('lst.f.pickBrand'))}</span>{chevron}
          </button>
          {d.model && (
            <div style={{ ...S.row, ...line, cursor: 'default' }}>
              <span style={S.k}>{t('lst.f.variant')}</span>
              <input value={d.variant || ''} onChange={(e) => setDraftParam('variant', e.target.value)} placeholder={t('lst.f.variantPh')}
                style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', color: 'var(--fp-text)', fontSize: '16px', fontWeight: 600, fontFamily: 'inherit', padding: 0 }} />
            </div>
          )}
        </div>
      </div>

      <div style={S.sec}>
        <p style={S.title}>{t('lst.f.budget')}</p>
        <div style={{ ...S.card, ...S.pad }}>
          <div style={{ marginBottom: '12px' }}>
            <Seg options={[['monthly', t('lst.f.monthly')], ['price', t('lst.f.price')]]} value={budget} onPick={setBudget} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
            {budget === 'monthly'
              ? MONTHLY_CHIPS.map((m) => {
                const p = maxPriceForMonthly(m);
                const on = maxP === p;
                return <button key={m} type="button" aria-pressed={on} style={chip(on)} onClick={() => setDraftParam('max_price', on ? '' : String(p))}>{t('lst.f.perMonth', { n: fmt(m) })}</button>;
              })
              : PRICE_CHIPS.map((p) => {
                const on = maxP === p;
                return <button key={p} type="button" aria-pressed={on} style={chip(on)} onClick={() => setDraftParam('max_price', on ? '' : String(p))}>{t('lst.f.upTo', { p: priceLabel(p) })}</button>;
              })}
            <button type="button" style={chip(!maxP)} onClick={() => setDraftParam('max_price', '')}>{t('lst.f.any')}</button>
          </div>
          {maxP > 0 && (
            <p style={{ fontSize: '12px', color: 'var(--fp-muted)', margin: '10px 2px 0', lineHeight: 1.45 }}>
              {t('lst.f.budgetNote', { max: fmt(maxP), monthly: fmt(calcMonthly(maxP)) })}
            </p>
          )}
          {Number(d.min_price) > 0 && (
            <button type="button" onClick={() => setDraftParam('min_price', '')} style={{ ...chip(false), marginTop: '10px' }}>{t('lst.f.fromPrice', { n: fmt(d.min_price) })}</button>
          )}
        </div>
      </div>

      <div style={S.sec}>
        <p style={S.title}>{t('lst.f.condition')}</p>
        <Seg onCard options={[['', t('lst.f.any')], ...CONDITION_OPTIONS.map((c) => [c.value, c.value === 'recon' ? t('lst.f.recon') : c.value === 'used' ? t('lst.f.used') : c.label])]}
          value={d.condition} onPick={(v) => setDraftParam('condition', v)} />
      </div>

      <div style={S.sec}>
        <p style={S.title}>{t('lst.f.yearMileage')}</p>
        <div style={{ ...S.card, ...S.pad }}>
          <div style={{ display: 'flex', gap: '8px' }}>{yearSel('year_from', t('lst.f.from'))}{yearSel('year_to', t('lst.f.to'))}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginTop: '10px' }}>
            {MILEAGE_OPTIONS.map((o) => {
              const on = d.mileage_max === o.value;
              return <button key={o.value} type="button" aria-pressed={on} style={chip(on)} onClick={() => setDraftParam('mileage_max', on ? '' : o.value)}>{t('lst.f.underKm', { k: Number(o.value) / 1000 })}</button>;
            })}
          </div>
        </div>
      </div>

      <div style={S.sec}>
        <p style={S.title}>{t('lst.f.location')}</p>
        <div style={S.card}>
          <button type="button" style={S.row} onClick={() => setView('state')}>
            <span style={val(!!d.state)}>{d.state || t('lst.f.allMalaysia')}</span>{chevron}
          </button>
        </div>
      </div>

      <div style={S.sec}>
        <div style={S.card}>
          <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((o) => !o)} style={{ ...S.row, fontWeight: 700 }}>
            <span style={{ flex: 1 }}>{moreCount ? t('lst.f.moreCount', { n: moreCount }) : t('lst.f.more')}</span>
            <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--fp-muted)' }}>{moreOpen ? t('lst.f.hide') : t('lst.f.moreHint')}</span>
            <ChevronRight size={17} style={{ color: 'var(--fp-muted)', transform: moreOpen ? 'rotate(90deg)' : 'none', transition: 'transform 160ms var(--xd-ease-out)' }} />
          </button>
          {moreOpen && (
            <div style={{ ...line, padding: '14px' }}>
              <p style={S.sub}>{t('lst.f.gearbox')}</p>
              <div style={{ marginBottom: '14px' }}>
                <Seg options={[['', t('lst.f.any')], ...TRANSMISSIONS.map((g) => [g, valLabel('trans', g)])]} value={d.transmission} onPick={(v) => setDraftParam('transmission', v)} />
              </div>
              <p style={S.sub}>{t('lst.f.fuel')}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginBottom: '14px' }}>
                {FUEL_TYPES.map((f) => <button key={f} type="button" aria-pressed={d.fuel_type === f} style={chip(d.fuel_type === f)} onClick={() => setDraftParam('fuel_type', d.fuel_type === f ? '' : f)}>{valLabel('fuel', f)}</button>)}
              </div>
              <p style={S.sub}>{t('lst.f.colour')}{d.colour ? `: ${valLabel('colour', d.colour)}` : ''}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                {COLOUR_SWATCHES.filter((c) => COLOURS.includes(c.label)).map((c) => {
                  const on = d.colour === c.label;
                  return (
                    <button key={c.label} type="button" aria-label={valLabel('colour', c.label)} aria-pressed={on} title={valLabel('colour', c.label)}
                      onClick={() => setDraftParam('colour', on ? '' : c.label)}
                      style={{ width: '28px', height: '28px', borderRadius: '999px', border: 'none', cursor: 'pointer', background: c.hex, boxShadow: on ? '0 0 0 2px var(--fp-card), 0 0 0 4px var(--fp-ink)' : 'inset 0 0 0 1px rgba(0,0,0,0.18)' }} />
                  );
                })}
              </div>
              {isMarketplace && (
                <>
                  <p style={S.sub}>{t('lst.f.seller')}</p>
                  <div style={{ marginBottom: '14px' }}>
                    <Seg options={[['', t('lst.f.any')], ...SELLER_TYPES.map((s) => [s.value, t(s.key)])]} value={d.seller_type} onPick={(v) => setDraftParam('seller_type', v)} />
                  </div>
                </>
              )}
              <p style={S.sub}>{t('lst.f.payment')}</p>
              <Seg options={[['', t('lst.f.any')], ...FINANCING_TYPES.map((f) => [f.value, f.value === 'cash' ? t('lst.f.cashOnly') : t('lst.f.loan')])]} value={d.financing} onPick={(v) => setDraftParam('financing', v)} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
