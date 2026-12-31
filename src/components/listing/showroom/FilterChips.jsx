// The five filter chips + "More" under the /showroom search (marketplace only). Each chip opens a
// PopupPanel (under the chip; a bottom sheet on a phone) and writes its value straight into the
// link through `onApply(patch)`. "More" opens the full FiltersPanel drawer. Reads no table.
// Year and Price open on the low end and move to the high end by themselves (rules in
// utils/rangePick.js).
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, CalendarDays, Banknote, CircleCheck, Sun, ChevronDown, ChevronLeft, Check, SlidersHorizontal } from 'lucide-react';
import PopupPanel from '../../popups/PopupPanel';
import { useDeferredPick } from '../../popups/useDeferredPick';
import { CAR_DATA } from '../../../data/carData';
import { BRANDS, YEARS, CONDITION_OPTIONS } from '../../../config/marketplaceConfig';
import { PRICE_STEPS_FINE, priceStepLabel } from '../../../utils/priceSteps';
import { rangePick } from '../../../utils/rangePick';

function Opt({ on, onClick, children }) {
  return (
    <button type="button" className="pp-opt" role="option" aria-selected={on} onClick={onClick}>
      <span>{children}</span>{on && <Check size={16} />}
    </button>
  );
}

function Chip({ icon: Icon, label, value, set, width, children }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  // The link changes only after the popup has closed (see useDeferredPick).
  const later = useDeferredPick(open, (run) => run());
  const done = (run) => { later(run); setOpen(false); };
  return (
    <>
      <button ref={ref} type="button" className={`shr-chip${set ? ' set' : ''}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <Icon size={19} className="shr-chip-ico" aria-hidden="true" />
        <span className="shr-chip-txt"><b>{label}</b><small>{value}</small></span>
        <ChevronDown size={17} className="shr-chip-car" aria-hidden="true" />
      </button>
      <PopupPanel open={open} anchorRef={ref} title={label} width={width} onDismiss={() => setOpen(false)}>
        {children(done, later)}
      </PopupPanel>
    </>
  );
}

// Brand first, then that brand's models.
function BrandModel({ filters, done, onApply }) {
  const { t } = useTranslation();
  const [brand, setBrand] = useState(null);
  const [q, setQ] = useState('');
  const items = brand ? (CAR_DATA[brand] || []) : BRANDS;
  const shown = q ? items.filter((x) => x.toLowerCase().includes(q.trim().toLowerCase())) : items;
  const pick = (b, m) => done(() => onApply({ brand: b, model: m, variant: '' }));
  return (
    <>
      <input className="pp-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={brand ? t('lst.f.searchModel') : t('lst.f.searchBrand')} />
      <div className="pp-list" role="listbox">
        {brand && (
          <button type="button" className="pp-opt" onClick={() => { setBrand(null); setQ(''); }}>
            <ChevronLeft size={16} /><span><b>{brand}</b></span>
          </button>
        )}
        {!q && (brand
          ? <Opt on={filters.brand === brand && !filters.model} onClick={() => pick(brand, '')}>{t('lst.f.anyBrandModel', { brand })}</Opt>
          : <Opt on={!filters.brand} onClick={() => pick('', '')}>{t('lst.f.anyBrand')}</Opt>)}
        {shown.map((x) => (
          <Opt key={x} on={brand ? filters.model === x : filters.brand === x}
            onClick={() => {
              setQ('');
              if (brand) pick(brand, x);
              else if ((CAR_DATA[x] || []).length) setBrand(x);
              else pick(x, '');
            }}>{x}</Opt>
        ))}
      </div>
    </>
  );
}

// Two ends of a range (years, prices): a switch on top, one list under it. A pick on the low end
// is held (`hold`) and the list moves to the high end; the pick there closes the popup. Closing it
// any other way still applies what was held, so a minimum on its own is never lost.
function Range({ lo, hi, sameOk, hold, done, onApply }) {
  const [side, setSide] = useState('lo');
  const [values, setValues] = useState({ lo: lo.value, hi: hi.value });
  const ends = { lo, hi };
  const pick = (v) => {
    const next = rangePick(values, side, v, { sameOk });
    const patch = {};
    ['lo', 'hi'].forEach((k) => { if (String(next[k] || '') !== String(ends[k].value || '')) patch[ends[k].key] = next[k]; });
    const run = () => { if (Object.keys(patch).length) onApply(patch); };
    setValues(next);
    if (side === 'lo') { hold(run); setSide('hi'); } else done(run);
  };
  return (
    <>
      <div className="shr-ends">
        {['lo', 'hi'].map((k) => <button key={k} type="button" aria-pressed={side === k} onClick={() => setSide(k)}>{ends[k].label}</button>)}
      </div>
      <div className="pp-list" role="listbox" key={side}>
        {ends[side].options.map(([v, label]) => (
          <Opt key={v} on={String(values[side] || '') === String(v)} onClick={() => pick(v)}>{label}</Opt>
        ))}
      </div>
    </>
  );
}

export default function FilterChips({ filters, onApply, onMore, moreCount }) {
  const { t } = useTranslation();
  const { brand, model, yearFrom, yearTo, minPrice, maxPrice, condition, transmission } = filters;
  const rm = (v) => priceStepLabel(Number(v));
  const years = yearFrom && yearTo ? `${yearFrom} - ${yearTo}` : yearFrom ? t('lst.chip.from', { y: yearFrom }) : yearTo ? t('lst.chip.to', { y: yearTo }) : t('shr.anyYear');
  const price = minPrice && maxPrice ? `${rm(minPrice)} - ${rm(maxPrice)}` : maxPrice ? t('lst.chip.upTo', { p: rm(maxPrice) }) : minPrice ? t('lst.chip.fromPrice', { p: rm(minPrice) }) : t('shr.anyPrice');
  const cond = condition === 'recon' ? t('lst.f.recon') : condition === 'used' ? t('lst.f.used') : t('shr.anyCondition');
  const conds = [['', t('shr.anyCondition')], ...CONDITION_OPTIONS.map((c) => [c.value, c.value === 'recon' ? t('lst.f.recon') : t('lst.f.used')])];
  const gears = [['', t('shr.anyGear')], ['Auto', t('lst.f.automatic')], ['Manual', t('lst.f.manual')]];
  const yearOptions = [['', t('shr.anyYear')], ...YEARS.map((y) => [y, y])];
  const priceOptions = PRICE_STEPS_FINE.filter((s) => s.value).map((s) => [s.value, s.label]);
  const list = (options, value, key, done) => (
    <div className="pp-list" role="listbox">
      {options.map(([v, label]) => <Opt key={v} on={(value || '') === v} onClick={() => done(() => onApply({ [key]: v }))}>{label}</Opt>)}
    </div>
  );
  return (
    <div className="shr-chips">
      <Chip icon={Tag} label={t('shr.brandModel')} value={brand ? [brand, model].filter(Boolean).join(' ') : t('lst.f.anyBrand')} set={!!brand} width={280}>
        {(done) => <BrandModel filters={filters} done={done} onApply={onApply} />}
      </Chip>
      <Chip icon={CalendarDays} label={t('shr.year')} value={years} set={!!(yearFrom || yearTo)} width={250}>
        {(done, hold) => <Range done={done} hold={hold} onApply={onApply} sameOk
          lo={{ key: 'year_from', label: t('lst.f.from'), value: yearFrom, options: yearOptions }}
          hi={{ key: 'year_to', label: t('lst.f.to'), value: yearTo, options: yearOptions }} />}
      </Chip>
      <Chip icon={Banknote} label={t('shr.priceRange')} value={price} set={!!(minPrice || maxPrice)} width={250}>
        {(done, hold) => <Range done={done} hold={hold} onApply={onApply}
          lo={{ key: 'min_price', label: t('lst.f.min'), value: minPrice, options: [['', t('lst.f.noMin')], ...priceOptions] }}
          hi={{ key: 'max_price', label: t('lst.f.max'), value: maxPrice, options: [['', t('lst.f.noMax')], ...priceOptions] }} />}
      </Chip>
      <Chip icon={CircleCheck} label={t('lst.f.condition')} value={cond} set={!!condition} width={230}>
        {(done) => list(conds, condition, 'condition', done)}
      </Chip>
      <Chip icon={Sun} label={t('lst.f.transmission')} value={transmission ? t(transmission === 'Auto' ? 'lst.f.automatic' : 'lst.f.manual') : t('shr.anyGear')} set={!!transmission} width={230}>
        {(done) => list(gears, transmission, 'transmission', done)}
      </Chip>
      <button type="button" className="shr-chip shr-chip--more" onClick={onMore}>
        <SlidersHorizontal size={19} aria-hidden="true" /><b>{t('shr.more')}</b>
        {moreCount > 0 && <em>{moreCount}</em>}
      </button>
    </div>
  );
}
