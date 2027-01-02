// APEX-PAGE (owner, 2027-01-02): the page a seller with Drevo Apex gets at /s/:slug, instead of the
// Drive page. White and blue, recon and used cars only, one page per subject behind header tabs.
// Shown by pages/SalesmanProfilePage.jsx when useApexPage says yes; that page loads everything, this one
// only draws it (no reads of its own; BookBlock posts to /api/booking as it does on the Drive page).
// Everything on it is the seller's own listing, profile and page settings, plus fixed safe words
// (config/apexPageCopy.js). Styles: apexPage.css, all under .axp.
import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight, MapPin, MessageCircle, X } from 'lucide-react';
import { cdnImg, cdnSrcSet, imgFallback } from '../../../utils/img';
import { publicPrice } from '../../../utils/hiddenPrice';
import { calcMonthly, defaultEir, monthlyPayment } from '../../../utils/financing';
import { carWarmProps } from '../../../utils/carPrefetch';
import { visibleSections } from '../../../utils/pageSite';
import { soldMonthLabel } from '../../../utils/agentTrust';
import { APEX_TABS, APEX_HASH, tabFromHash, apexCars, carName, dialFill, yearFill } from '../../../utils/apexPage';
import { apexCopy, fill } from '../../../config/apexPageCopy';
import { LOGOS } from '../../../config/brandLogos';
import SiteStyle from '../site/SiteStyle';
import BookBlock from '../site/BookBlock';
import PromoBoard from '../site/PromoBoard';
import './apexPage.css';

const rm = (n) => `RM ${Number(n).toLocaleString('en-MY')}`;
const FONT = 'https://fonts.googleapis.com/css2?family=Saira:wdth,wght@50..125,100..900&display=swap';
const PICKS = 8;
const TURN_MS = 5000;
const DEPOSITS = [10, 20, 30];
const YEARS = [5, 7, 9];
const BUDGETS = [2000, 3000, 4000, 6000];
// A brand with a logo in the one map shows it over the model name; the rest show the word only.
const logoFor = (brand) => {
  const key = Object.keys(LOGOS).find((k) => k.toLowerCase() === String(brand || '').trim().toLowerCase());
  return key ? LOGOS[key] : null;
};

function Dial({ value, label, pct }) {
  const ring = { cx: 60, cy: 60, r: 44, pathLength: 100, transform: 'rotate(135 60 60)' };
  return (
    <div className="axp-dial">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="tick" cx="60" cy="60" r="55" pathLength="100" strokeDasharray=".1 2.4" transform="rotate(135 60 60)" />
        <circle className="track" {...ring} strokeDasharray="75 100" />
        <circle className="val" {...ring} strokeDasharray={`${pct * 0.75} 100`} />
      </svg>
      <div><b>{value}</b><span>{label}</span></div>
    </div>
  );
}

function Photo({ car, c, w = 640, sizes, eager }) {
  const src = Array.isArray(car.images) ? car.images.find(Boolean) : null;
  if (!src) return <div className="axp-ph"><span>{c.noPhoto}</span></div>;
  return (
    <div className="axp-ph">
      <img src={cdnImg(src, w, 74)} srcSet={cdnSrcSet(src, [320, 480, 640, 960, 1280], 74)} sizes={sizes} onError={imgFallback(src)}
        alt={[car.year, car.brand, carName(car)].filter(Boolean).join(' ')} loading={eager ? 'eager' : 'lazy'} decoding="async" />
    </div>
  );
}

// WhatsApp link; draws nothing when the seller has no number.
const Wa = ({ href, onClick, className, children }) => (href
  ? <a className={className} href={href} target="_blank" rel="noopener noreferrer" onClick={onClick}>{children}</a>
  : null);

const Title = ({ kick, title, more }) => <div className="axp-sec"><div><span className="axp-kick">{kick}</span><h2>{title}</h2></div>{more}</div>;

function Chips({ label, value, options, onPick }) {
  return (
    <div className="axp-chips" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{text}</button>)}
    </div>
  );
}

export default function ApexPage({
  lang, profile, slug, listings, site, handoverPhotos, soldCount, firstName, locationStr, mapLocationStr, socials, terms,
  hasWa, waUrl, onWa, onCarClick, liveCar, liveWaHref, onShare, shareCopied, isOwner, ownerHref, publicLive,
  meta, reviews, report, safetyLine,
}) {
  const c = apexCopy(lang);
  const location = useLocation();
  const tab = tabFromHash(location.hash);
  const thisYear = new Date().getFullYear();
  const cars = useMemo(() => apexCars(listings), [listings]);
  const priced = useMemo(() => cars.filter((x) => publicPrice(x)), [cars]);
  const picks = cars.slice(0, PICKS);
  // The front car changes by itself until the visitor takes over (arrows or a thumbnail).
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(true);
  const here = picks.length ? at % picks.length : 0;
  const hero = picks[here] || null;
  const turnTo = (i) => { setAuto(false); setAt((i + picks.length) % picks.length); };
  useEffect(() => {
    if (!auto || tab !== 'home' || picks.length < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setAt((i) => (i + 1) % picks.length), TURN_MS);
    return () => clearInterval(t);
  }, [auto, tab, picks.length]);
  // Burger menu: closes on a new tab or Escape, and holds the page still while open.
  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); }, [location.hash, location.search]);
  useEffect(() => {
    if (!menu) return undefined;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener('keydown', onKey); };
  }, [menu]);
  const [year, setYear] = useState('');
  const years = useMemo(() => [...new Set(cars.map((x) => x.year).filter(Boolean))].sort((a, b) => b - a), [cars]);
  const [calc, setCalc] = useState({ id: '', dep: 10, yrs: 7, budget: 4000 });
  // Body type tabs on Home, drawn only when there are two or more types to pick between.
  const [type, setType] = useState('');
  const types = useMemo(() => Object.entries(cars.reduce((m, x) => { if (x.body_type) m[x.body_type] = (m[x.body_type] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]), [cars]);
  const homeCars = type ? cars.filter((x) => x.body_type === type) : cars;
  const calcCar = priced.find((x) => x.id === calc.id) || priced[0] || null;
  const monthlyOf = (car) => Math.round(monthlyPayment(publicPrice(car) * (1 - calc.dep / 100), defaultEir(car), calc.yrs * 12));
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);
  // The app's body is dark; this page is white, so the overscroll must be too.
  useEffect(() => {
    // index.css paints the body dark with !important, so a plain style would lose to it.
    const before = document.body.style.getPropertyValue('background-color');
    document.body.style.setProperty('background-color', '#fff', 'important');
    return () => { document.body.style.setProperty('background-color', before); };
  }, []);

  const shown = visibleSections(site, { models: false, cars: true, calculator: priced.length > 0, photos: handoverPhotos.length > 0, book: cars.some((x) => x.status === 'available' && x.dealer_id) });
  const has = (id) => shown.includes(id);
  const calcOn = priced.length > 0 && !(site.off || []).includes('calculator');
  const tabs = APEX_TABS.filter((k) => k !== 'calculator' || calcOn);
  const to = (k) => ({ search: location.search, hash: APEX_HASH[k] });
  const isBroker = profile.seller_type === 'broker';
  const role = isBroker ? c.broker : c.seller;
  const url = `https://drevo.my/s/${encodeURIComponent(profile.slug || slug)}`;
  const carUrl = (car) => `/showroom/${car.slug || car.id}?ref=${encodeURIComponent(profile.slug || slug)}`;
  const askHref = (car, note) => (hasWa ? waUrl(note || '', car) : null);
  const cheapest = priced.length ? Math.min(...priced.map((x) => calcMonthly(publicPrice(x), x))) : null;
  const wa = (source, car) => () => onWa(source, car);
  const monogram = (profile.full_name || 'A').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  const waProps = (source, car, note) => ({ href: askHref(car, note), onClick: wa(source, car) });

  const priceBlock = (car) => (publicPrice(car)
    ? <div className="axp-price"><b>{rm(publicPrice(car))}</b><span>{c.from} {rm(calcMonthly(publicPrice(car), car))} {c.perMonth}*</span></div>
    : <div className="axp-price"><b>{c.enquire}</b></div>);

  const card = (car) => (
    <article key={car.id} className="axp-card axp-unit">
      <Link to={carUrl(car)} {...carWarmProps(car)} onClick={() => onCarClick(car)}>
        <Photo car={car} c={c} sizes="(max-width: 760px) 100vw, 420px" />
        <div className="axp-body">
          <span className="axp-kick">{[car.is_recon || car.condition === 'recon' ? 'Recon' : car.brand, car.year].filter(Boolean).join(' · ')}</span>
          <h3>{[car.brand, carName(car)].filter(Boolean).join(' ')}</h3>
          <p>{[car.colour, car.mileage ? `${Number(car.mileage).toLocaleString('en-MY')} km` : null].filter(Boolean).join(' · ')}</p>
          {car.status === 'reserved' && <p className="axp-reserved">{c.reserved}</p>}
          {priceBlock(car)}
        </div>
      </Link>
      <div className="axp-two">
        {calcOn && publicPrice(car) ? <Link className="axp-btn soft" to={to('calculator')} onClick={() => setCalc((x) => ({ ...x, id: car.id }))}>{c.calc}</Link> : null}
        <Wa {...waProps('apex_card', car)} className="axp-btn main">{c.ask}</Wa>
      </div>
    </article>
  );

  const askCard = (
    <div className="axp-card axp-ask">
      <div><span className="axp-kick">{c.askKick}</span><h3>{c.askTitle}</h3><p>{c.askBody}</p></div>
      <Wa {...waProps('apex_request', null, c.askMsg)} className="axp-btn main">{c.askBtn}</Wa>
    </div>
  );

  const liveCard = liveCar && (
    <div className="axp-live">
      <Link to={carUrl(liveCar)} onClick={() => onCarClick(liveCar)}>
        <span className="axp-kick">{c.live}</span>
        <b>{[liveCar.year, liveCar.brand, carName(liveCar)].filter(Boolean).join(' ')}</b>
        {publicPrice(liveCar) && <span>{rm(publicPrice(liveCar))}</span>}
      </Link>
      {liveWaHref && <a className="axp-btn ivory" href={liveWaHref} target="_blank" rel="noopener noreferrer" onClick={wa('minipage_live', liveCar)}>{c.liveAsk}</a>}
    </div>
  );

  const fit = priced.map((car) => ({ car, m: monthlyOf(car) })).filter((x) => x.m <= calc.budget).sort((a, b) => b.m - a.m).slice(0, 4);

  return (
    <div className="axp">
      <Helmet>
        <html lang={lang} />
        <title>{meta.title}</title>
        <meta name="description" content={meta.description} />
        <link rel="canonical" href={url} />
        <meta property="og:url" content={url} />
        <meta property="og:type" content="profile" />
        <meta property="og:site_name" content="Drevo" />
        <meta property="og:title" content={meta.title} />
        <meta property="og:description" content={meta.description} />
        {meta.image && <meta property="og:image" content={meta.image} />}
        <link rel="stylesheet" href={FONT} />
      </Helmet>
      <div className="axp-wrap">
        {isOwner && (
          <div className="axp-owner">
            {!publicLive && <span>{c.onlyYou}</span>}
            {ownerHref && <Link to={ownerHref}>{c.dashboard}</Link>}
            <Link to={{ search: '?classic=1' }}>{c.classic}</Link>
          </div>
        )}
        <header className="axp-top">
          <Link className="axp-brand" to={to('home')}>
            {profile.avatar_url ? <img className="axp-mono" src={cdnImg(profile.avatar_url, 128, 80)} alt="" onError={imgFallback(profile.avatar_url)} /> : <span className="axp-mono">{monogram}</span>}
            <span><b>{profile.full_name}</b><small>{[role, locationStr].filter(Boolean).join(' · ')}</small></span>
          </Link>
          <nav className="axp-nav" aria-label={c.menu}>
            {tabs.map((k) => <Link key={k} to={to(k)} aria-current={k === tab ? 'page' : undefined}>{c[k]}</Link>)}
          </nav>
          <div className="axp-keys">
            {hasWa && <a className="axp-key fill" href={askHref(null)} target="_blank" rel="noopener noreferrer" onClick={wa('apex_header')} aria-label={c.whatsapp}><MessageCircle size={20} /></a>}
            <button type="button" className="axp-key axp-burger" aria-label={c.menu} aria-expanded={menu} onClick={() => setMenu(true)}><i /><i /><i /></button>
          </div>
        </header>
        {menu && (
          <div className="axp-menu" role="dialog" aria-modal="true" aria-label={c.menu}>
            <div className="axp-menu-head">
              <b>{profile.full_name}</b>
              <button type="button" className="axp-key" aria-label={c.close} onClick={() => setMenu(false)}><X size={22} /></button>
            </div>
            <nav>
              {tabs.map((k, i) => (
                <Link key={k} to={to(k)} aria-current={k === tab ? 'page' : undefined} onClick={() => setMenu(false)}>
                  <em>{String(i + 1).padStart(2, '0')}</em>{c[k]}
                </Link>
              ))}
            </nav>
            <Wa {...waProps('apex_menu')} className="axp-btn ivory">{fill(c.whatsappName, { name: firstName })}</Wa>
          </div>
        )}
        {liveCard}

        {tab === 'home' && (
          <main>
            {hero ? (
              <>
                <div className="axp-tick" aria-hidden="true">
                  <div>
                    {[0, 1].map((n) => (
                      <p key={n}>{cars.slice(0, 10).map((car) => <span key={car.id}><b>{[car.brand, carName(car)].filter(Boolean).join(' ')}</b>{publicPrice(car) ? rm(publicPrice(car)) : c.enquire}</span>)}</p>
                    ))}
                  </div>
                </div>
                {/* Laid out like the Drive page's Showroom top: the seller beside one car on a stage. */}
                <section className="axp-show">
                  <div className="axp-me">
                    {profile.avatar_url ? <img className="axp-face" src={cdnImg(profile.avatar_url, 320, 80)} alt="" onError={imgFallback(profile.avatar_url)} /> : <span className="axp-face">{monogram}</span>}
                    <div>
                      <h2>{profile.full_name}</h2>
                      <p>{role}</p>
                    </div>
                  </div>
                  <div key={hero.id} className="axp-stage">
                    <div className="axp-title">
                      <span className="axp-brandline">{logoFor(hero.brand) && <img src={logoFor(hero.brand)} alt="" />}{hero.brand}</span>
                      <h1 className={String(hero.model || carName(hero)).length > 9 ? 'long' : undefined}>{hero.model || carName(hero)}</h1>
                      <p>{[hero.variant, hero.is_recon || hero.condition === 'recon' ? 'Recon' : null, hero.year, hero.colour].filter(Boolean).join(' · ')}</p>
                    </div>
                    {picks.length > 1 && <span className="axp-count"><b>{String(here + 1).padStart(2, '0')}</b> / {String(picks.length).padStart(2, '0')}</span>}
                    <Link className="axp-car" to={carUrl(hero)} onClick={() => onCarClick(hero)}><Photo car={hero} c={c} w={1280} sizes="(max-width: 1100px) 100vw, 760px" eager /></Link>
                    <div className="axp-deck">
                      <div className="axp-from">
                        {publicPrice(hero) ? (
                          <><b>{rm(publicPrice(hero))}</b><span>{c.from} {rm(calcMonthly(publicPrice(hero), hero))} {c.perMonth}*</span></>
                        ) : <b>{c.enquire}</b>}
                      </div>
                      <div className="axp-dials">
                        {hero.mileage > 0 && <Dial value={`${Math.max(1, Math.round(hero.mileage / 1000))}k`} label={c.km} pct={dialFill(hero.mileage, 80000)} />}
                        {hero.year && <Dial value={hero.year} label={c.year} pct={yearFill(hero.year, thisYear)} />}
                      </div>
                      {picks.length > 1 && (
                        <div className="axp-arrows">
                          <button type="button" className="axp-key" aria-label={c.prev} onClick={() => turnTo(here - 1)}><ChevronLeft size={20} /></button>
                          <button type="button" className="axp-key next" aria-label={c.next} onClick={() => turnTo(here + 1)}><ChevronRight size={20} /></button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="axp-stats">
                    <Link to={to('stock')}><b>{cars.length}</b><span>{c.inStock}</span></Link>
                    {soldCount > 0 && <div><b>{soldCount}</b><span>{c.soldLabel}</span></div>}
                    {cheapest && (calcOn
                      ? <Link to={to('calculator')}><b>{rm(cheapest)}</b><span>{c.fromLabel}</span></Link>
                      : <div><b>{rm(cheapest)}</b><span>{c.fromLabel}</span></div>)}
                  </div>
                  <div className="axp-cta">
                    {locationStr && <Link className="axp-place" to={to('about')}><MapPin size={16} />{locationStr}</Link>}
                    <div className="axp-two">
                      <Wa {...waProps('apex_hero', hero)} className="axp-btn ivory">{c.askCar}</Wa>
                      {calcOn && publicPrice(hero) ? <Link className="axp-btn ghost" to={to('calculator')} onClick={() => setCalc((x) => ({ ...x, id: hero.id }))}>{c.calc}</Link> : null}
                    </div>
                  </div>
                </section>
                {picks.length > 4 && (
                  <div className="axp-thumbs">
                    {picks.map((car, i) => (
                      <button key={car.id} type="button" aria-pressed={i === here} onClick={() => turnTo(i)}>
                        <Photo car={car} c={c} w={320} sizes="240px" />
                        <span>{[car.year, carName(car)].filter(Boolean).join(' ')}</span>
                      </button>
                    ))}
                  </div>
                )}
                {has('promos') && <><SiteStyle /><PromoBoard site={site} cars={cars} firstName={firstName} hasWa={hasWa} waUrlFor={waUrl} onWhatsApp={onWa} /></>}
                <Title kick={c.stockKick} title={c.stockTitle} more={<Link to={to('stock')}>{fill(c.seeAll, { n: cars.length })}</Link>} />
                {types.length > 1 && <Chips label={c.stockTitle} value={type} options={[['', `${c.all} ${cars.length}`], ...types.map(([t, n]) => [t, `${t} ${n}`])]} onPick={setType} />}
                <div className="axp-grid">{homeCars.slice(0, 8).map(card)}</div>
                <p className="axp-note">{c.estimate}</p>
              </>
            ) : <div className="axp-card axp-empty">{c.noCars}</div>}
            <Title kick={c.flowKick} title={c.flowTitle} />
            <ol className="axp-flow">
              {c.flow.map(([t, d], i) => <li key={t}><em>{i + 1}</em><div><h3>{t}</h3><p>{d}</p></div></li>)}
            </ol>
            <div className="axp-who">
              {profile.avatar_url ? <img className="axp-mono big" src={cdnImg(profile.avatar_url, 240, 80)} alt="" onError={imgFallback(profile.avatar_url)} /> : <span className="axp-mono big">{monogram}</span>}
              <div>
                <span className="axp-kick">{c.realKick}</span>
                <h3>{profile.full_name}</h3>
                <p>{[role, locationStr].filter(Boolean).join(' · ')}</p>
              </div>
              <Link className="axp-btn ivory" to={to('about')}>{c.meetMe}</Link>
            </div>
            <div className="axp-gap" />
            {askCard}
          </main>
        )}

        {tab === 'stock' && (
          <main>
            <Title kick={c.stockKick} title={c.stockTitle} />
            {years.length > 1 && <Chips label={c.year} value={year} options={[['', c.all], ...years.map((y) => [y, y])]} onPick={setYear} />}
            {cars.length
              ? <div className="axp-grid">{cars.filter((x) => !year || x.year === year).map(card)}</div>
              : <div className="axp-card axp-empty">{c.noCars}</div>}
            <p className="axp-note">{c.estimate}</p>
            <div className="axp-gap" />
            {askCard}
          </main>
        )}

        {tab === 'calculator' && calcCar && (
          <main>
            <Title kick={c.calcKick} title={c.calcTitle} />
            <div className="axp-calc">
              <div className="axp-card">
                <label htmlFor="axp-car">{c.car}</label>
                <select id="axp-car" value={calcCar.id} onChange={(e) => setCalc((x) => ({ ...x, id: e.target.value }))}>
                  {priced.map((car) => <option key={car.id} value={car.id}>{[car.year, carName(car), car.colour].filter(Boolean).join(' ')} · {rm(publicPrice(car))}</option>)}
                </select>
                <p className="axp-label">{c.deposit}</p>
                <Chips label={c.deposit} value={calc.dep} options={DEPOSITS.map((d) => [d, `${d}%`])} onPick={(dep) => setCalc((x) => ({ ...x, dep }))} />
                <p className="axp-label">{c.years}</p>
                <Chips label={c.years} value={calc.yrs} options={YEARS.map((y) => [y, fill(c.yearsN, { n: y })])} onPick={(yrs) => setCalc((x) => ({ ...x, yrs }))} />
              </div>
              <div className="axp-result">
                <span className="axp-kick">{c.monthly}</span>
                <b className="axp-big">{rm(monthlyOf(calcCar))}</b>
                <p>{carName(calcCar)} · {c.deposit} {rm(Math.round(publicPrice(calcCar) * calc.dep / 100))} · {fill(c.yearsN, { n: calc.yrs })} · EIR {defaultEir(calcCar)}%</p>
                <p>{c.calcNote}</p>
                <Wa {...waProps('apex_calculator', calcCar)} className="axp-btn ivory">{c.askCar}</Wa>
              </div>
            </div>
            <Title kick={c.budget} title={c.fit} />
            <Chips label={c.budget} value={calc.budget} options={BUDGETS.map((b) => [b, rm(b)])} onPick={(budget) => setCalc((x) => ({ ...x, budget }))} />
            <div className="axp-rows">
              {fit.length ? fit.map(({ car, m }) => (
                <Link key={car.id} className="axp-row" to={carUrl(car)} onClick={() => onCarClick(car)}>
                  <span><b>{[car.year, carName(car)].filter(Boolean).join(' ')}</b><em>{rm(publicPrice(car))}</em></span>
                  <strong>{rm(m)} {c.perMonth}</strong>
                </Link>
              )) : <div className="axp-row"><b>{c.noFit}</b></div>}
            </div>
          </main>
        )}

        {tab === 'buying' && (
          <main>
            <Title kick={c.buyKick} title={c.buyTitle} />
            <ol className={has('steps') ? 'axp-four' : 'axp-three'}>
              {(has('steps') ? site.steps.map((s) => [s.t, s.d]) : c.flow).map(([t, d], i, all) => (
                <li key={`${t}${i}`} className="axp-card"><Dial value={i + 1} label="" pct={(i + 1) / all.length * 100} /><h3>{t}</h3>{d && <p>{d}</p>}</li>
              ))}
            </ol>
            <div className="axp-gap" />
            <div className="axp-pair">
              <div className="axp-safe"><span className="axp-kick">{c.payKick}</span><h3>{c.payTitle}</h3><p>{c.payBody}</p>
                {terms.length > 0 && <><span className="axp-kick gap">{c.terms}</span>{terms.map((x) => <p key={x}>{x}</p>)}</>}
              </div>
              <div className="axp-card"><span className="axp-kick">{c.docsKick}</span><h3>{c.docsTitle}</h3><p>{c.docsBody}</p></div>
            </div>
            {has('delivery') && (
              <>
                <Title kick={c.delKick} title={c.delTitle} />
                <div className="axp-three">{site.delivery.items.map((d) => <div key={d.town} className="axp-card"><h3>{d.town}</h3><p>{d.km} km{d.min ? ` · ${d.min} min` : ''}</p></div>)}</div>
                <p className="axp-note">{c.delNote}</p>
              </>
            )}
            {has('book') && (
              <div className="axp-book">
                <Title kick={c.bookKick} title={c.bookTitle} />
                <SiteStyle />
                <BookBlock cars={cars} firstName={firstName} slug={profile.slug || slug} place={mapLocationStr} avatar={profile.avatar_url || null} />
              </div>
            )}
            {has('handover') && (
              <>
                <Title kick={c.handKick} title={c.handTitle} />
                <div className="axp-three">{site.handover.map((h) => <div key={h.t} className="axp-card"><h3>{h.t}</h3>{h.d && <p>{h.d}</p>}</div>)}</div>
                {handoverPhotos.length > 0 && (
                  <div className="axp-photos">
                    {handoverPhotos.slice(0, 6).map((p) => (
                      <figure key={p.id}><img src={cdnImg(p.photo_url, 640, 74)} alt={p.car_name || ''} loading="lazy" onError={imgFallback(p.photo_url)} />
                        <figcaption>{[p.car_name, soldMonthLabel(p.delivered_month, lang)].filter(Boolean).join(' · ')}</figcaption></figure>
                    ))}
                  </div>
                )}
              </>
            )}
            {has('faq') && (
              <>
                <Title kick={c.faqKick} title={c.faqTitle} />
                {site.faq.map((f, i) => <details key={f.q} open={i === 0}><summary>{f.q}</summary><p>{f.a}</p></details>)}
              </>
            )}
            <div className="axp-gap" />
            {askCard}
          </main>
        )}

        {tab === 'about' && (
          <main>
            <Title kick={c.aboutKick} title={c.aboutTitle} />
            <div className="axp-pair">
              <div className="axp-safe me">
                {profile.avatar_url ? <img className="axp-mono big" src={cdnImg(profile.avatar_url, 240, 80)} alt="" onError={imgFallback(profile.avatar_url)} /> : <span className="axp-mono big">{monogram}</span>}
                <h3>{profile.full_name}</h3>
                <p>{[role, locationStr].filter(Boolean).join(' · ')}</p>
                {profile.bio && <p className="axp-bio">{profile.bio}</p>}
                {soldCount > 0 && <p>{fill(c.sold, { n: soldCount })}</p>}
                <Wa {...waProps('apex_about')} className="axp-btn ivory">{fill(c.whatsappName, { name: firstName })}</Wa>
              </div>
              <div className="axp-card">
                {mapLocationStr && (
                  <><span className="axp-kick">{c.place}</span><h3>{mapLocationStr}</h3>
                    <p><a className="axp-btn soft" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapLocationStr)}`} target="_blank" rel="noopener noreferrer">{c.directions}</a></p></>
                )}
                {socials.length > 0 && (
                  <><span className="axp-kick gap">{c.links}</span>
                    <div className="axp-chips">{socials.map((s) => <a key={s.key} href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a>)}</div></>
                )}
              </div>
            </div>
            <Title kick={c.reviewsKick} title={c.reviews} />
            <div className="axp-card">{reviews}</div>
          </main>
        )}

        <footer className="axp-foot">
          <b>{profile.full_name}</b>
          <p>{c.footLine}</p>
          <div className="axp-two">
            <Wa {...waProps('apex_footer')} className="axp-btn ivory">{fill(c.whatsappName, { name: firstName })}</Wa>
            <button type="button" className="axp-btn ghost" onClick={onShare}>{shareCopied ? c.shared : c.share}</button>
          </div>
        </footer>
        <div className="axp-legal">
          <p>{safetyLine}</p>
          {report}
          <p>{profile.full_name} {c.via} · <Link to="/showroom">{c.browse}</Link></p>
        </div>
      </div>
      <div className="axp-bar">
        <Link className="axp-btn soft" to={to('stock')}>{c.seeStock}</Link>
        <Wa {...waProps('apex_sticky')} className="axp-btn main">{fill(c.whatsappName, { name: firstName })}</Wa>
      </div>
    </div>
  );
}
