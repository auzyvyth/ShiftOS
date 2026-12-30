import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Car, ChevronLeft, ChevronRight } from 'lucide-react';
import { publicClient } from '../../supabaseClient';
import ShowroomCard, { ShowroomCardSkeleton } from '../ShowroomCard';
import { BRANDS, BODY_TYPES, CAR_FIELDS, withTimeout } from '../../config/marketplaceConfig';
import { newModelPath, readBuyerState, slugPart } from '../../utils/newCars';
import { MY_STATES } from '../../utils/locations';
import { cdnImg } from '../../utils/img';
import { valLabel } from '../../utils/valLabel';
import BodyIcon from './BodyIcon';
import './sideMenu.css';

/* "Browse by brand" and "Browse by body type" on the marketplace home, as a side
   menu that opens its cars beside it (owner's reference picture, mock-up approved
   2026-12-30). The rail carries a hint of red; the picked tab runs into the white
   panel. Words for brands, drawn cars for body types (owner, 2026-12-29). */

const SHOWN_BRANDS = 6;
const SHOWN_CARS = 2;

/* One read per page session of every live used or recon car (never model cards),
   so a brand nobody listed before shows up by itself, with true counts.
   Paged: one read stops at 1000 rows. */
let _stockPromise = null;
async function readStock() {
  const brands = new Map();
  const bodies = {};
  for (let from = 0; ; from += 1000) {
    const { data, error } = await publicClient
      .from('public_car_listings')
      .select('brand,body_type')
      .in('status', ['available', 'reserved'])
      .eq('is_model_card', false)
      .order('id')
      .range(from, from + 999);
    if (error) throw error;
    for (const row of data || []) {
      if (row.body_type) bodies[row.body_type] = (bodies[row.body_type] || 0) + 1;
      const raw = String(row.brand || '').trim();
      const key = raw.toLowerCase();
      if (!raw || key === 'other') continue;
      const seen = brands.get(key) || { name: BRANDS.find((b) => b.toLowerCase() === key) || raw, count: 0 };
      seen.count += 1;
      brands.set(key, seen);
    }
    if (!data || data.length < 1000) break;
  }
  return {
    brands: [...brands.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    bodies,
  };
}

/* null = loading, false = the read failed. */
function useStock() {
  const [stock, setStock] = useState(null);
  useEffect(() => {
    let active = true;
    if (!_stockPromise) {
      _stockPromise = readStock().catch(() => { _stockPromise = null; return false; });
    }
    _stockPromise.then((v) => { if (active) setStock(v); });
    return () => { active = false; };
  }, []);
  return stock;
}

/* The newest cars of the picked brand or body type, read once each.
   null = loading, false = the read failed. */
const _carsByKey = new Map();
function useNewestCars(column, value) {
  const key = value ? `${column}:${value}` : '';
  const [state, setState] = useState({ key: '', cars: null });
  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    if (!_carsByKey.has(key)) {
      const base = publicClient
        .from('public_car_listings')
        .select(CAR_FIELDS)
        .in('status', ['available', 'reserved'])
        .eq('is_model_card', false);
      // ilike: a seller may have saved "toyota"; % and _ are escaped so it stays an exact match.
      const filtered = column === 'brand'
        ? base.ilike('brand', value.replace(/[\\%_]/g, '\\$&'))
        : base.eq(column, value);
      _carsByKey.set(key, withTimeout(filtered.order('created_at', { ascending: false }).limit(SHOWN_CARS))
        .then(({ data, error }) => { if (error) throw error; return data || []; })
        .catch(() => { _carsByKey.delete(key); return false; }));
    }
    _carsByKey.get(key).then((cars) => { if (active) setState({ key, cars }); });
    return () => { active = false; };
  }, [key, column, value]);
  return state.key === key ? state.cars : null;
}

/* The white panel's head: the picked name, its count, and the way to all of them. */
function PanelHead({ title, count, to, all }) {
  return (
    <div className="sm-head">
      <div className="sm-title">
        <h3>{title}</h3>
        {count && <span>{count}</span>}
      </div>
      {to && (
        <Link to={to} className="sm-all">
          {all} <ArrowRight aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function CarPanel({ name, column, value, count, to }) {
  const { t } = useTranslation();
  const cars = useNewestCars(column, count === 0 ? '' : value);
  const none = count === 0 || (Array.isArray(cars) && cars.length === 0);
  return (
    <>
      <PanelHead
        title={name}
        count={count > 0 ? t('mkt.side.forSale', { count }) : ''}
        to={none ? null : to}
        all={t('mkt.side.seeAll', { name })}
      />
      {none ? (
        <div className="sm-none">
          <p>{t('mkt.side.none', { name })}</p>
          <Link to="/find-me">{t('mkt.findMe')} <ArrowRight aria-hidden="true" /></Link>
        </div>
      ) : cars !== false && (
        <div className="sm-cards">
          {cars == null
            ? [0, 1].map((i) => <ShowroomCardSkeleton key={i} big />)
            : cars.map((car) => <ShowroomCard key={car.id} car={car} size="big" />)}
        </div>
      )}
    </>
  );
}

/* New cars are the makers' catalogue, not stock: count and show MODELS. */
function ModelPanel({ brand, models }) {
  const { t } = useTranslation();
  const state = readBuyerState(MY_STATES);
  return (
    <>
      <PanelHead
        title={brand}
        count={t('mkt.side.models', { count: models.length })}
        to={`/new-cars/${slugPart(brand)}`}
        all={t('mkt.side.seeAll', { name: brand })}
      />
      <div className="sm-cards sm-cards--models">
        {models.slice(0, 4).map((m) => (
          <Link key={m.model} className="sm-model"
            to={newModelPath(brand, m.model) + (state ? `?state=${encodeURIComponent(state)}` : '')}>
            {m.photo
              ? <img src={cdnImg(m.photo, 640, 72)} alt="" loading="lazy" decoding="async" />
              : <span className="sm-noimg"><Car size={28} strokeWidth={1.5} aria-hidden="true" /></span>}
            <b>{brand} {m.model}</b>
            <small>{m.from ? t('mkt.fromRm', { n: Number(m.from).toLocaleString('en-MY') }) : t('mkt.seePrices')}</small>
          </Link>
        ))}
      </div>
    </>
  );
}

/* The box itself: rail on the left, panel on the right. `kind` sets the rail's
   narrow width (names need more room than drawn cars). */
function SideMenu({ kind, heading, headingId, top, rail, children }) {
  const { t } = useTranslation();
  const [slim, setSlim] = useState(false);
  return (
    <section className="hm-sec" aria-labelledby={headingId}>
      <div className="hm-head">
        <h2 id={headingId}>{heading}</h2>
      </div>
      <div className={`sm sm--${kind}${slim ? ' sm--slim' : ''}`}>
        <div className="sm-rail">
          <div className="sm-brandbar">
            <img src="/drevo-mark.svg" alt="" width="28" height="28" />
            <button type="button" onClick={() => setSlim((v) => !v)} aria-pressed={slim}
              aria-label={t(slim ? 'mkt.side.expand' : 'mkt.side.collapse')}>
              {slim ? <ChevronRight aria-hidden="true" /> : <ChevronLeft aria-hidden="true" />}
            </button>
          </div>
          {top}
          {rail}
        </div>
        <div className="sm-panel">{children}</div>
      </div>
    </section>
  );
}

export function HomeBrands({ newBrands }) {
  const { t } = useTranslation();
  const stock = useStock();
  const [tab, setTab] = useState('used');
  const [picked, setPicked] = useState('');
  const [open, setOpen] = useState(false);

  const used = stock ? stock.brands : [];
  const fresh = newBrands.map((b) => ({ name: b.brand, count: b.models.length, models: b.models }));
  if (!used.length && !fresh.length) return null;

  const which = (tab === 'used' && used.length) || !fresh.length ? 'used' : 'new';
  const items = which === 'used' ? used : fresh;
  const active = items.find((b) => b.name === picked) || items[0];
  const shown = open ? items : items.filter((b, i) => i < SHOWN_BRANDS || b === active);
  const hidden = items.length - shown.length;
  // The showroom drops a brand it does not know, so a new one goes by text search.
  const usedPath = `/showroom?${BRANDS.includes(active.name) ? 'brand' : 'q'}=${encodeURIComponent(active.name)}`;

  const choose = (next) => { setTab(next); setPicked(''); setOpen(false); };

  return (
    <SideMenu
      kind="brand"
      heading={t('mkt.home.browseBrand')}
      headingId="hm-brand-h"
      top={used.length > 0 && fresh.length > 0 && (
        <div className="sm-switch">
          <button type="button" aria-pressed={which === 'used'} onClick={() => choose('used')}>
            <span className="sm-wide">{t('mkt.usedRecon')}</span>
            <span className="sm-narrow">{t('card.used')}</span>
          </button>
          <button type="button" aria-pressed={which === 'new'} onClick={() => choose('new')}>{t('mkt.new')}</button>
        </div>
      )}
      rail={(
        <>
          <ul className="sm-list">
            {shown.map((b) => (
              <li key={b.name}>
                <button type="button" className="sm-item sm-item--brand" aria-pressed={b === active}
                  onClick={() => setPicked(b.name)}>
                  <span className="sm-name">{b.name}</span>
                  <span className="sm-count">{b.count}</span>
                </button>
              </li>
            ))}
          </ul>
          {(hidden > 0 || (open && items.length > SHOWN_BRANDS)) && (
            <button type="button" className="sm-more" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open ? t('mkt.side.less') : (
                <>
                  <span className="sm-wide">{t('mkt.side.more', { n: hidden })}</span>
                  <span className="sm-narrow">{t('mkt.side.moreShort', { n: hidden })}</span>
                </>
              )}
            </button>
          )}
        </>
      )}
    >
      {which === 'used'
        ? <CarPanel name={active.name} column="brand" value={active.name} count={active.count} to={usedPath} />
        : <ModelPanel brand={active.name} models={active.models} />}
    </SideMenu>
  );
}

export function HomeBodyTypes() {
  const { t } = useTranslation();
  const stock = useStock();
  const [picked, setPicked] = useState('');
  const counts = stock ? stock.bodies : {};
  const active = picked || (stock && !counts.SUV
    ? [...BODY_TYPES].sort((a, b) => (counts[b] || 0) - (counts[a] || 0))[0]
    : 'SUV');

  return (
    <SideMenu
      kind="body"
      heading={t('mkt.home.browseBody')}
      headingId="hm-body-h"
      rail={(
        <ul className="sm-list">
          {BODY_TYPES.map((b) => (
            <li key={b}>
              <button type="button" className="sm-item sm-item--body" aria-pressed={b === active}
                aria-label={valLabel('body', b)} onClick={() => setPicked(b)}>
                <BodyIcon type={b} />
                <span className="sm-name">{valLabel('body', b)}</span>
                <span className="sm-count">{counts[b] || ''}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    >
      <CarPanel
        name={valLabel('body', active)}
        column="body_type"
        value={active}
        // undefined while the counts load (or failed): the cars still read.
        count={stock ? counts[active] || 0 : undefined}
        to={`/showroom?body_type=${active}`}
      />
    </SideMenu>
  );
}
