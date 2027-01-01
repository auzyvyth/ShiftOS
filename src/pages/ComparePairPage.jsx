// CMP-PAIRS (owner 2027-01-01): /compare/<slug>, one popular new-car comparison written out for search.
// Pairs: config/comparePairs.js. Words and figures: utils/comparePairs.js (shared with api/og.js).
// Marketplace only: a dealer subdomain never serves it (config/storefrontRoutes.js).
// "Tanya harga" and the rebate row open the same advisor list as /compare (offers/AdvisorSheet).
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Info } from 'lucide-react';
import { publicClient, supabase } from '../supabaseClient';
import MarketplaceHeader from '../components/MarketplaceHeader';
import MarketplaceFooter from '../components/MarketplaceFooter';
import ComparePairLinks from '../components/ComparePairLinks';
import AdvisorSheet from '../components/offers/AdvisorSheet';
import OfferNote from '../components/offers/OfferNote';
import Select from '../components/popups/Select';
import NotFoundPage from './NotFoundPage';
import { isSubdomain } from '../hooks/useTenant';
import { useLiveOffers } from '../hooks/useLiveOffers';
import { useMarketplaceTracking } from '../hooks/useMarketplaceTracking';
import { SITE_URL } from '../config/site';
import { carSeoLang } from '../config/carSeoCopy';
import { comparePair, comparePairPath } from '../config/comparePairs';
import { COMPARE_COPY, comparePairData, comparePairJsonLd, pairRows, sideDbModels } from '../utils/comparePairs';
import { rebateRange } from '../utils/newCarCompare';
import { newModelPath, rm } from '../utils/newCars';

// The rows, photos and advisors of one pair. The page draws on the rows alone; photos and advisor counts fill in.
function usePairData(pair) {
  const [state, setState] = useState({ slug: null });
  useEffect(() => {
    if (!pair) return undefined;
    let alive = true;
    const brands = [...new Set([pair.a[0], pair.b[0]])];
    const put = (patch) => { if (alive) setState((s) => ({ ...(s.slug === pair.slug ? s : {}), ...patch, slug: pair.slug })); };
    publicClient.from('new_car_models')
      .select('id, brand, model, variant, price_peninsular, price_sabah_sarawak, effective_from, is_active, specs')
      .in('brand', brands).eq('is_active', true)
      .then(({ data, error }) => put(error ? { failed: true } : { rows: data || [] }));
    publicClient.from('new_car_model_media').select('brand, model, images').in('brand', brands)
      .then(({ data }) => put({ media: data || [] }));
    return () => { alive = false; };
  }, [pair]);
  return state.slug === pair?.slug ? state : {};
}

// get_new_model_advisors for each database model of both sides: { "Brand|Model": [advisor] }.
function useAdvisors(data) {
  const keys = data ? [data.a, data.b].flatMap((s) => sideDbModels(s).map((m) => `${s.brand}|${m}`)) : [];
  const [lists, setLists] = useState({});
  useEffect(() => {
    let alive = true;
    keys.forEach((k) => {
      const [p_brand, p_model] = k.split('|');
      supabase.rpc('get_new_model_advisors', { p_brand, p_model }).then(({ data: list, error }) => {
        if (alive && !error) setLists((l) => ({ ...l, [k]: list || [] }));
      });
    });
    return () => { alive = false; };
  }, [keys.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  return lists;
}

export default function ComparePairPage() {
  useMarketplaceTracking();
  const { pair: slug } = useParams();
  const { i18n } = useTranslation();
  const lang = carSeoLang(i18n.language) === 'ms' ? 'ms' : 'en';
  const L = COMPARE_COPY[lang];
  const pair = comparePair(slug);
  const { rows, media = [], failed } = usePairData(pair);
  const data = useMemo(() => (pair && rows ? comparePairData(pair, rows, lang) : null), [pair, rows, lang]);
  const lists = useAdvisors(data);
  const offers = useLiveOffers(true);
  const [pick, setPick] = useState({});
  const [sheet, setSheet] = useState(null);
  const [showSource, setShowSource] = useState(false);
  useEffect(() => { setPick({}); setSheet(null); }, [slug]);

  if (!pair || isSubdomain() || (rows && !data)) return <NotFoundPage />;

  const sides = data ? [['a', data.a], ['b', data.b]].map(([k, s]) => {
    const v = s.variants.find((x) => x.id === pick[k]) || s.variants[0];
    const advisors = lists[`${s.brand}|${v.dbModel}`] || [];
    const offerOf = (a) => (a.card_id ? offers.get(String(a.card_id)) || null : null);
    const range = rebateRange(advisors, offerOf, v.id);
    const photo = media.find((m) => m.brand === s.brand && m.model === s.model)?.images?.find(Boolean) || null;
    const until = advisors.map((a) => offerOf(a)?.until).filter(Boolean).sort()[0] || null;
    return { k, s, v, advisors, range, photo, until, open: () => setSheet({ brand: s.brand, v }) };
  }) : [];
  const table = data ? pairRows(sides[0].v, sides[1].v, lang) : [];
  const rebateWords = (r) => (!r ? L.noRebate : r.min === r.max ? rm(r.max) : `${rm(r.min)} – ${rm(r.max)}`);
  const until = sides.map((x) => x.until).filter(Boolean).sort()[0] || null;

  const row = (r) => (
    <div className="cpp-row" key={r.key}>
      <div className="cpp-lbl">{r.label}</div>
      <div className="cpp-cols">
        <div className={`cpp-val${r.win === 'a' ? ' win' : ''}`}>{r.a}</div>
        <div className={`cpp-val${r.win === 'b' ? ' win' : ''}`}>{r.b}</div>
      </div>
    </div>
  );

  return (
    <>
      {data && (
        <Helmet>
          <title>{data.title}</title>
          <meta name="description" content={data.description} />
          <link rel="canonical" href={`${SITE_URL}${comparePairPath(pair.slug)}`} />
          <html lang={lang} />
          <meta property="og:locale" content={lang === 'ms' ? 'ms_MY' : 'en_MY'} />
          {comparePairJsonLd(pair, data, SITE_URL, lang).map((o) => (
            <script key={o['@type']} type="application/ld+json">{JSON.stringify(o).replace(/</g, '\\u003c')}</script>
          ))}
        </Helmet>
      )}
      <style>{CSS}</style>
      <MarketplaceHeader />
      <main className="cpp">
        <div className="cpp-wrap">
          {!data && <p className="cpp-msg">{failed ? L.failed : L.loading}</p>}
          {data && (
            <>
              <p className="cpp-crumb"><Link to="/">Drevo</Link> <ChevronRight size={12} /> <Link to="/compare">{L.crumb}</Link> <ChevronRight size={12} /> <b>{data.short}</b></p>
              <h1>{data.h1}</h1>
              <p className="cpp-lead">{data.lead}</p>

              <div className="cpp-cols">
                {sides.map(({ k, s, v, photo, open }) => (
                  <div className="cpp-card" key={k}>
                    <div className="cpp-photo">{photo && <img src={photo} alt={s.full} width="400" height="300" />}</div>
                    <p className="cpp-brand">{s.brand}</p>
                    <p className="cpp-model">{s.model}</p>
                    <Select className="cpp-sel" value={v.id} onChange={(e) => setPick((p) => ({ ...p, [k]: s.variants.find((x) => String(x.id) === String(e.target.value))?.id }))} aria-label={L.variantOf(s.model)}>
                      {s.variants.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                    </Select>
                    <p className="cpp-price">{rm(v.price)}</p>
                    <p className="cpp-mon">~{rm(v.monthly)}{L.perMonth}</p>
                    <button type="button" className="cpp-btn xd-crimson-fill" onClick={open}>{L.ask}</button>
                    <Link className="cpp-btn cpp-line" to={newModelPath(s.brand, s.model)}>{L.model}</Link>
                  </div>
                ))}
              </div>

              <h2>{L.main}</h2>
              {table.slice(0, 2).map(row)}
              <div className="cpp-row">
                <div className="cpp-lbl">{L.rebate}</div>
                <div className="cpp-cols">
                  {sides.map(({ k, range, advisors, open }) => (
                    <div className="cpp-val" key={k}>
                      {advisors.length ? (
                        <button type="button" className="cpp-adv" onClick={open}>
                          <span>{rebateWords(range)}</span>
                          <small>{L.advisors(advisors.length)} ›</small>
                        </button>
                      ) : rebateWords(range)}
                    </div>
                  ))}
                </div>
                {until !== null && <OfferNote until={until} lang={i18n.language} many />}
              </div>
              {table.slice(2).map(row)}

              {data.matches.length > 0 && (
                <>
                  <h2>{L.near}</h2>
                  {data.matches.map((m) => (
                    <div className="cpp-match" key={m.heading + m.cols[0].name}>
                      <h3>{m.heading}</h3>
                      <div className="cpp-cols">
                        {m.cols.map((c) => (
                          <div key={c.name}>
                            <b>{c.name}</b><i>{c.price}</i>
                            <ul>{c.has.map((x) => <li key={x}>{x}</li>)}</ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </>
              )}

              <h2>{L.all}</h2>
              {[data.a, data.b].map((s) => (
                <table key={s.full}>
                  <caption>{s.full}</caption>
                  <thead><tr><th>{L.variant}</th><th>{L.price}</th><th>{L.monthly}</th></tr></thead>
                  <tbody>{s.variants.map((x) => <tr key={x.id}><td>{x.label}</td><td>{rm(x.price)}</td><td>{rm(x.monthly)}</td></tr>)}</tbody>
                </table>
              ))}

              <h2>{L.faq}</h2>
              {data.faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}

              <ComparePairLinks title={L.other} exclude={pair.slug} />

              <div className="cpp-src">
                <button type="button" className="cpp-i" aria-label={L.sourceAria} aria-expanded={showSource} onClick={() => setShowSource((x) => !x)}><Info size={13} /></button>
                <span>{L.checked(data.checked)}</span>
              </div>
              {showSource && <p className="cpp-srcbox">{L.sourceText}</p>}
            </>
          )}
        </div>
      </main>
      {sheet && (
        <AdvisorSheet brand={sheet.brand} model={sheet.v.dbModel} variant={sheet.v.label} variantId={sheet.v.id}
          price={sheet.v.price} source="compare_pair" onClose={() => setSheet(null)} />
      )}
      <MarketplaceFooter />
    </>
  );
}

// Same look as /compare: white, black and red, no tint, no pill.
const CSS = `
  .cpp { background: #fff; color: #0f1115; font-family: var(--xd-font-body, 'Outfit', system-ui); min-height: 100vh; }
  .cpp-wrap { max-width: 720px; margin: 0 auto; padding: 0 16px 48px; }
  .cpp-msg { color: #6b7280; padding: 40px 0; }
  .cpp-crumb { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; margin: 14px 0 0; font-size: 13px; color: #6b7280; }
  .cpp-crumb a { color: #6b7280; text-decoration: none; } .cpp-crumb b { color: #0f1115; }
  .cpp h1 { font-family: 'Bebas Neue', sans-serif; font-weight: 400; letter-spacing: 1px; font-size: clamp(34px, 7vw, 48px); line-height: 1.02; margin: 10px 0 8px; }
  .cpp-lead { margin: 0; font-size: 15px; line-height: 1.5; color: #374151; }
  .cpp-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
  .cpp-card { display: flex; flex-direction: column; align-items: center; text-align: center; min-width: 0; margin-top: 16px; }
  .cpp-sel { box-sizing: border-box; width: 100%; min-height: 40px; border: 1px solid #d1d5db; border-radius: 8px; background: #fff; color: #0f1115; padding: 0 8px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
  .cpp-photo { width: 100%; aspect-ratio: 4 / 3; border: 1px solid #e5e7eb; border-radius: 12px; display: flex; align-items: center; justify-content: center; padding: 6px; }
  .cpp-photo img { max-width: 100%; max-height: 100%; object-fit: contain; }
  .cpp-brand { margin: 10px 0 2px; font-size: 11px; font-weight: 700; letter-spacing: .14em; color: #6b7280; text-transform: uppercase; }
  .cpp-model { margin: 0 0 8px; font-family: 'Bebas Neue', sans-serif; font-size: 27px; letter-spacing: 1px; line-height: 1; }
  .cpp-price { margin: 10px 0 2px; font-size: 22px; font-weight: 800; color: #dc2626; font-variant-numeric: tabular-nums; }
  .cpp-mon { margin: 0 0 12px; font-size: 12.5px; color: #6b7280; }
  .cpp-btn { box-sizing: border-box; width: 100%; min-height: 44px; border: 0; border-radius: 10px; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; text-decoration: none; }
  .cpp-btn.cpp-line { margin-top: 8px; border: 1px solid #d1d5db; background: #fff; color: #0f1115; }
  .cpp h2 { font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: 28px; letter-spacing: 1px; line-height: 1.05; margin: 0; padding: 34px 0 12px; border-bottom: 1px solid #0f1115; }
  .cpp h2::after { content: ''; display: block; width: 24px; height: 2px; background: #dc2626; margin-top: 6px; }
  .cpp-row { padding: 14px 0; border-bottom: 1px solid #eceef1; }
  .cpp-lbl { text-align: center; font-size: 11px; font-weight: 600; letter-spacing: .12em; text-transform: uppercase; color: #6b7280; margin-bottom: 8px; }
  .cpp-val { text-align: center; font-size: 17px; font-weight: 600; font-variant-numeric: tabular-nums; min-width: 0; overflow-wrap: anywhere; }
  .cpp-val.win { font-weight: 800; color: #15803d; }
  .cpp-val.win::after { content: ' ✓'; }
  .cpp-adv { width: 100%; min-height: 46px; border: 1px solid #d1d5db; border-radius: 10px; background: #fff; color: #0f1115; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; padding: 6px; }
  .cpp-adv small { display: block; font-size: 12px; font-weight: 600; color: #6b7280; }
  .cpp-match { border: 1px solid #e5e7eb; border-radius: 14px; padding: 14px; margin-top: 12px; }
  .cpp-match h3 { margin: 0 0 10px; font-size: 16px; font-weight: 800; }
  .cpp-match .cpp-cols { font-size: 13.5px; line-height: 1.45; }
  .cpp-match b { display: block; font-size: 13px; margin-bottom: 2px; }
  .cpp-match i { display: block; font-style: normal; color: #dc2626; font-weight: 800; margin-bottom: 6px; }
  .cpp-match ul { margin: 0; padding: 0; list-style: none; }
  .cpp table { width: 100%; border-collapse: collapse; font-size: 14px; }
  .cpp th, .cpp td { text-align: left; padding: 10px 0; border-bottom: 1px solid #eceef1; }
  .cpp th { font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: #6b7280; font-weight: 600; }
  .cpp td:not(:first-child), .cpp th:not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; padding-left: 8px; }
  .cpp caption { text-align: left; padding: 16px 0 0; font-weight: 800; font-size: 15px; }
  .cpp details { border-bottom: 1px solid #eceef1; }
  .cpp summary { list-style: none; cursor: pointer; display: flex; justify-content: space-between; gap: 10px; padding: 14px 0; font-size: 15px; font-weight: 700; }
  .cpp summary::-webkit-details-marker { display: none; }
  .cpp summary::after { content: '+'; color: #6b7280; }
  .cpp details[open] summary::after { content: '−'; }
  .cpp details p { margin: 0 0 14px; font-size: 14px; line-height: 1.5; color: #374151; }
  .cpp-src { display: flex; align-items: center; gap: 8px; margin: 18px 0 0; font-size: 12.5px; color: #6b7280; }
  .cpp-i { width: 24px; height: 24px; padding: 0; border-radius: 50%; border: 1px solid #d1d5db; background: #fff; color: #6b7280; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
  .cpp-srcbox { margin: 10px 0 0; font-size: 12.5px; line-height: 1.5; color: #6b7280; }
`;
