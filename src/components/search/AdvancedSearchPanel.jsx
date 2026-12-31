// The marketplace's advanced search: one white panel opened from the header search (drops under
// it) and from the hero search (a centred window). Phones get a full-screen sheet either way.
// Every field is optional: whatever is picked (even only a colour) goes into a /showroom link,
// read by the one filter rule in utils/showroomFilters.js.
// Reads: public_car_listings through useShowroomFacets (live "See N cars", models, variants,
// areas). Writes nothing. Used by: MarketplaceHeader, MarketplacePage.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import Select from '../popups/Select';
import { useModalHistory } from '../../hooks/useModalHistory';
import useShowroomFacets from '../../hooks/useShowroomFacets';
import { useHasDrive } from '../../utils/driveColumn';
import { readFilters, facetCounts, matches } from '../../utils/showroomFilters';
import { ADV_KEYS, advFrom, countAdv } from '../../utils/advancedSearch';
import { PRICE_STEPS_FINE, PRICE_WHEEL_VALUES, priceStepLabel } from '../../utils/priceSteps';
import { COLOURS as SWATCHES } from '../../utils/carFormOptions';
import {
  BRAND_OPTIONS, BODY_TYPES, MY_STATES, YEARS, MILEAGE_OPTIONS, FUEL_TYPES, DRIVETRAINS, COLOURS,
} from '../../config/marketplaceConfig';
import { CAR_DATA } from '../../data/carData';
import { valLabel } from '../../utils/valLabel';
import './advancedSearch.css';

const MARKET = { isMarketplace: true };
const byName = (a, b) => a.localeCompare(b);

// Distinct values, one per spelling ignoring case, sorted.
function distinct(values) {
  const seen = new Map();
  for (const v of values) {
    const s = String(v || '').trim();
    if (s && !seen.has(s.toLowerCase())) seen.set(s.toLowerCase(), s);
  }
  return [...seen.values()].sort(byName);
}

function Field({ label, half, children }) {
  return (
    <div className={`as-field${half ? ' as-half' : ''}`}>
      <span className="as-label">{label}</span>
      {children}
    </div>
  );
}

const Pick = React.forwardRef(function Pick({ label, value, onChange, disabled, any, options, thenOpen }, ref) {
  return (
    <Select ref={ref} thenOpen={thenOpen} className={`as-select${value ? ' is-set' : ''}`} value={value || ''} onChange={(e) => onChange(e.target.value)}
      disabled={disabled} aria-label={label} title={label}>
      <option value="">{any}</option>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </Select>
  );
});

function Segmented({ label, value, onChange, options, disabled }) {
  return (
    <div className="as-seg" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v || 'any'} type="button" role="radio" aria-checked={(value || '') === v} disabled={disabled}
          onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export default function AdvancedSearchPanel({ open, onClose, variant = 'modal', anchorRef, text = '', params, onCount, onApply }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [d, setD] = useState({});
  const [top, setTop] = useState(0);
  const [q, setQ] = useState(text);
  const panel = useRef(null);
  // A pick on the low end opens the high end's list (Select `thenOpen`).
  const maxPriceRef = useRef(null);
  const yearToRef = useRef(null);
  const hasDrive = useHasDrive(open);
  useModalHistory(!!open, onClose);

  // Each opening starts from what the address already says.
  useEffect(() => { if (open) { setD(advFrom(params)); setQ(text); } }, [open]); // eslint-disable-line
  // The search words narrow the count too; wait for a pause in typing.
  useEffect(() => {
    if (!open) return undefined;
    const id = setTimeout(() => setQ(text), 400);
    return () => clearTimeout(id);
  }, [open, text]);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]); // eslint-disable-line

  // The header dropdown hangs from the bottom edge of the header, wherever that is.
  useEffect(() => {
    const el = anchorRef?.current;
    if (!open || variant !== 'drop' || !el) return undefined;
    const place = () => setTop(Math.max(0, Math.round(el.getBoundingClientRect().bottom)));
    place();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    ro?.observe(el);
    window.addEventListener('resize', place);
    return () => { ro?.disconnect(); window.removeEventListener('resize', place); };
  }, [open, variant, anchorRef]);

  const words = q.trim();
  const facets = useShowroomFacets({ isMarketplace: true, q: readFilters(new URLSearchParams({ q: words }), PRICE_STEPS_FINE).q }, { enabled: !!open });
  const { rows, ready, refresh } = facets;
  useEffect(() => { if (open) refresh(); }, [open, refresh]);

  const filters = useMemo(() => {
    const p = new URLSearchParams();
    for (const k of ADV_KEYS) if (d[k] && (k !== 'drive' || hasDrive)) p.set(k, d[k]);
    return readFilters(p, PRICE_STEPS_FINE);
  }, [d, hasDrive]);
  const count = facets.count(filters);
  const picked = countAdv(d);
  useEffect(() => { onCount?.(open ? picked : null); }, [open, picked]); // eslint-disable-line

  const models = useMemo(() => {
    if (!d.brand) return [];
    const inStock = ready ? Object.keys(facetCounts(rows, { brand: d.brand }, MARKET).model).sort(byName) : [];
    return [...new Set([...inStock, ...(CAR_DATA[d.brand] || []), ...(d.model ? [d.model] : [])])];
  }, [rows, ready, d.brand, d.model]);
  const variants = useMemo(() => {
    if (!d.brand || !d.model) return [];
    const mine = (rows || []).filter((c) => matches(c, { brand: d.brand, model: d.model }, MARKET));
    return distinct([...mine.map((c) => c.variant), d.variant]);
  }, [rows, d.brand, d.model, d.variant]);
  // Areas = the real towns on live listings in that state, not the state's own name.
  const areas = useMemo(() => {
    if (!d.state) return [];
    const skip = new Set(['wilayah persekutuan', d.state.toLowerCase()]);
    const towns = (rows || []).filter((c) => c.state === d.state).map((c) => c.city)
      .filter((c) => c && !skip.has(String(c).trim().toLowerCase()));
    return distinct([...towns, d.area]);
  }, [rows, d.state, d.area]);

  if (!open) return null;

  const set = (key, val) => setD((prev) => {
    const next = { ...prev };
    if (val) next[key] = val; else delete next[key];
    if (key === 'brand') { delete next.model; delete next.variant; }
    if (key === 'model') delete next.variant;
    if (key === 'state') delete next.area;
    // A range stays the right way round: the older pick on the other end gives way.
    for (const [lo, hi] of [['min_price', 'max_price'], ['year_from', 'year_to']]) {
      if ((key === lo || key === hi) && next[lo] && next[hi] && Number(next[lo]) > Number(next[hi])) delete next[key === lo ? hi : lo];
    }
    return next;
  });

  const apply = (e) => {
    e?.preventDefault();
    const p = new URLSearchParams();
    if (text.trim()) p.set('q', text.trim());
    for (const k of ADV_KEYS) if (d[k] && (k !== 'drive' || hasDrive)) p.set(k, d[k]);
    const s = p.toString();
    // Navigating first hands the panel's history entry to the new page (useModalHistory).
    navigate(`/showroom${s ? `?${s}` : ''}`);
    onApply?.();
    onClose();
  };

  const any = t('asx.any');
  const brands = d.brand && !BRAND_OPTIONS.includes(d.brand) ? [d.brand, ...BRAND_OPTIONS] : BRAND_OPTIONS;
  const prices = PRICE_WHEEL_VALUES.map((n) => [String(n), priceStepLabel(n)]);
  const years = YEARS.map((y) => [String(y), String(y)]);
  const bodies = BODY_TYPES.map((b) => [b, valLabel('body', b)]);
  if (d.body_type?.includes(',')) bodies.unshift([d.body_type, d.body_type.split(',').map((b) => valLabel('body', b)).join(', ')]);

  return createPortal(
    <div className={`as-root as-${variant}`} style={variant === 'drop' ? { '--as-top': `${top}px` } : undefined}>
      <div className="as-dim" onClick={onClose} />
      <form ref={panel} tabIndex={-1} className="as-panel" role="dialog" aria-modal="true" aria-label={t('asx.title')} onSubmit={apply}>
        <div className="as-head">
          <b>{t('asx.title')}</b>
          <button type="button" className="as-x" onClick={onClose} aria-label={t('common.close')}><X size={20} /></button>
        </div>

        <div className="as-body">
          <div className="as-grid">
            <section className="as-col">
              <h3>{t('asx.car')}</h3>
              <Field label={t('asx.condition')}>
                <Segmented label={t('asx.condition')} value={d.condition} onChange={(v) => set('condition', v)}
                  options={[['', any], ['used', t('asx.used')], ['recon', t('asx.recon')]]} />
              </Field>
              <Field label={t('asx.brand')}>
                <Pick label={t('asx.brand')} value={d.brand} onChange={(v) => set('brand', v)} any={t('asx.allBrands')} options={brands.map((b) => [b, b])} />
              </Field>
              <Field label={t('asx.model')} half>
                <Pick label={t('asx.model')} value={d.model} onChange={(v) => set('model', v)} disabled={!d.brand}
                  any={d.brand ? t('asx.allModels') : t('asx.pickBrand')} options={models.map((m) => [m, m])} />
              </Field>
              <Field label={t('asx.variant')} half>
                <Pick label={t('asx.variant')} value={d.variant} onChange={(v) => set('variant', v)} disabled={!d.model}
                  any={d.model ? t('asx.allVariants') : t('asx.pickModel')} options={variants.map((v) => [v, v])} />
              </Field>
            </section>

            <section className="as-col">
              <h3>{t('asx.budget')}</h3>
              <Field label={t('asx.price')}>
                <div className="as-pair">
                  <Pick label={t('asx.minPrice')} value={d.min_price} thenOpen={maxPriceRef} onChange={(v) => set('min_price', v)} any={t('asx.min')} options={prices} />
                  <Pick ref={maxPriceRef} label={t('asx.maxPrice')} value={d.max_price} onChange={(v) => set('max_price', v)} any={t('asx.max')} options={prices} />
                </div>
              </Field>
              <Field label={t('asx.year')}>
                <div className="as-pair">
                  <Pick label={t('asx.yearFrom')} value={d.year_from} thenOpen={yearToRef} onChange={(v) => set('year_from', v)} any={t('asx.from')} options={years} />
                  <Pick ref={yearToRef} label={t('asx.yearTo')} value={d.year_to} onChange={(v) => set('year_to', v)} any={t('asx.to')} options={years} />
                </div>
              </Field>
              <Field label={t('asx.mileage')} half>
                <Pick label={t('asx.mileage')} value={d.mileage_max} onChange={(v) => set('mileage_max', v)} any={any}
                  options={MILEAGE_OPTIONS.map((o) => [o.value, t('lst.chip.underKm', { n: Number(o.value).toLocaleString('en-MY') })])} />
              </Field>
              <Field label={t('asx.bodyType')} half>
                <Pick label={t('asx.bodyType')} value={d.body_type} onChange={(v) => set('body_type', v)} any={t('asx.allTypes')} options={bodies} />
              </Field>
            </section>

            <section className="as-col">
              <h3>{t('asx.specs')}</h3>
              <Field label={t('asx.transmission')}>
                <Segmented label={t('asx.transmission')} value={d.transmission} onChange={(v) => set('transmission', v)}
                  options={[['', any], ['Auto', valLabel('trans', 'Auto')], ['Manual', valLabel('trans', 'Manual')]]} />
              </Field>
              <Field label={t('asx.fuel')}>
                <Pick label={t('asx.fuel')} value={d.fuel_type} onChange={(v) => set('fuel_type', v)} any={any}
                  options={FUEL_TYPES.map((f) => [f, valLabel('fuel', f)])} />
              </Field>
              <Field label={t('asx.drive')}>
                <Segmented label={t('asx.drive')} value={hasDrive ? d.drive : ''} onChange={(v) => set('drive', v)} disabled={!hasDrive}
                  options={[['', any], ...DRIVETRAINS.map((v) => [v, v])]} />
                {hasDrive === false && <span className="as-note">{t('asx.driveSoon')}</span>}
              </Field>
              <Field label={t('asx.colour')}>
                <div className="as-colours">
                  {SWATCHES.filter((c) => COLOURS.includes(c.label)).map((c) => (
                    <button key={c.label} type="button" style={{ background: c.hex }} aria-pressed={d.colour === c.label}
                      aria-label={valLabel('colour', c.label)} title={valLabel('colour', c.label)}
                      onClick={() => set('colour', d.colour === c.label ? '' : c.label)} />
                  ))}
                </div>
                {d.colour && <span className="as-note">{valLabel('colour', d.colour)}</span>}
              </Field>
            </section>

            <section className="as-col">
              <h3>{t('asx.place')}</h3>
              <Field label={t('asx.state')} half>
                <Pick label={t('asx.state')} value={d.state} onChange={(v) => set('state', v)} any={t('asx.allMalaysia')} options={MY_STATES.map((s) => [s, s])} />
              </Field>
              <Field label={t('asx.area')} half>
                <Pick label={t('asx.area')} value={d.area} onChange={(v) => set('area', v)} disabled={!d.state || !areas.length}
                  any={!d.state ? t('asx.pickState') : areas.length ? t('asx.allAreas') : t('asx.noAreas')} options={areas.map((a) => [a, a])} />
              </Field>
              <Field label={t('asx.seller')}>
                <Segmented label={t('asx.seller')} value={d.seller_type} onChange={(v) => set('seller_type', v)}
                  options={[['', any], ['dealer', t('asx.dealer')], ['agent', t('asx.agent')], ['private', t('asx.private')]]} />
              </Field>
            </section>
          </div>
        </div>

        <div className="as-foot">
          <div className="as-foot-in">
            <button type="button" className="as-reset" onClick={() => setD({})}>{t('asx.reset')}</button>
            {picked > 0 && <span className="as-picked">{t('asx.picked', { count: picked })}</span>}
            <button type="submit" className="as-go xd-crimson-fill">
              {count === null ? t('asx.showAll') : t('asx.show', { count })}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}
