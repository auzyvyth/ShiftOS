import { useTranslation } from 'react-i18next';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { cdnImg } from '../../../utils/img';
import StageCar, { isModelPhoto } from './StageCar';
import { colourSwatch } from '../../../utils/newCars';
import { pageCalc } from '../../../utils/pageCalc';
import { modelNote, modelRm as rm } from '../../../utils/modelPick';
import { groupBrands, fromPrice, variantLine, stageTag, orderSpecs } from '../../../utils/configurator';
import { LOGOS } from '../../../config/brandLogos';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNewCarInfo, useNewCarVariant, useNewCarInfos, specRows } from '../../newcar/NewCarListingInfo';
import { useModelColours } from '../../../hooks/useModelColours';
import { colourDot, colourPhoto, withColourPhoto } from '../../../utils/modelColours';
import ModelHelper from './ModelHelper';
import { findPublicOffer, untilLabel, myToday } from '../../../utils/pageSite';
import OfferNote from '../../offers/OfferNote';
import { hasEnded } from '../../../utils/offerNote';
import { offerPrice, offerWords, isPerVariant, rebateFor } from '../../../utils/offerPrice';
import { urgencyWords, urgencyLine } from '../../../utils/offerUrgency';
import OfferUrgency from '../../offers/OfferUrgency';

// The vehicle configurator on a Premium advisor page (CONFIG-1, owner 2026-11-26: a manufacturer's
// configurator, not a listing page). Brand -> model -> the stage (one big car) beside the build panel
// (price, colour, variant, specs, ask). Same data the car page uses: the seller's model cards and the
// brand price list through useNewCarInfo / useNewCarVariant, so a price here is the price there, and
// a variant picked here is the one the car page shows. Rules in src/utils/configurator.js.
// Honest by design: a colour with its own photo (console > New car prices, new_car_colours.image_url) puts
// that photo first on the stage (COLOUR-PHOTO, owner 2026-12-08); a colour without one changes only the
// swatch, its name and the words of the ask, and the panel says so. Colours only show where the brand
// list names them (Proton, Perodua, BYD today). Prices are the brand's list price for the seller's zone.
// OFFER-PRICE (owner 2026-12-21): the seller's own offer for the model (page_site promos, the same row the Promo
// board shows) sits under the price as "Rebat sehingga RM X" + "Serendah RM Y dengan rebat penuh" for the picked
// variant, and a per-variant offer also names each variant's rebate in the variant list. Rules: utils/offerPrice.js.
// OFFER-UNITS (owner 2026-12-21): the same box opens with the urgency line ("Unit terhad: baki 3 unit · Tamat dalam 4 hari"),
// red text only, from utils/offerUrgency.js. The box also shows for an offer with units or a close end date but no rebate.

// The seller's live offer for this card: same model, and the same brand when the offer names one.
const offerFor = (site, car) => {
  const o = findPublicOffer(site, car?.model, myToday());
  if (!o) return null;
  return !o.brand || String(o.brand).toLowerCase() === String(car?.brand || '').toLowerCase() ? o : null;
};

const carName = (c) => [c?.brand, c?.model].filter(Boolean).join(' ');

// PHOTO-SPEED (owner, 2026-11-27): the console's new-car photos are already framed + compressed WebP
// (about 75 KB, never over 150 KB), so the free wsrv.nl resizer only added a cold third-party hop for
// no saving. Big views load them straight from storage (cached for a year); the small rail and
// shot tiles still go through cdnImg, where the resize does cut bytes. A card carrying the
// seller's own photos keeps the resizer.
function Photo({ src, alt, w, q, className, eager, raw }) {
  const [bad, setBad] = useState(false);
  useEffect(() => { setBad(false); }, [src]);
  if (!src || bad) return <span className={`cfg-nophoto ${className || ''}`} aria-hidden="true">{alt}</span>;
  return <img className={className} src={raw && isModelPhoto(src) ? src : cdnImg(src, w, q)} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setBad(true)} />;
}

function Build({ car, note, offer, firstName, hasWa, waUrlFor, onWhatsApp, onCalc }) {
  const { t, i18n } = useTranslation();
  const lang = String(i18n.language || '').startsWith('ms') ? 'ms' : 'en';
  const raw = useNewCarInfo(car.id);
  const { variants, current, choose } = useNewCarVariant(car.id, raw);
  const [colourPick, setColourPick] = useState(null);
  const [shot, setShot] = useState(0);
  const colours = Array.isArray(current?.specs?.colours) ? current.specs.colours.filter((x) => typeof x === 'string' && x.trim()) : [];
  const colour = colours.includes(colourPick) ? colourPick : null;
  const colourRows = useModelColours(colours.length ? car.brand : null, car.model);
  const colourImg = colourPhoto(colourRows, colour);
  const photos = withColourPhoto(car.images, colourImg);
  const anyColourPhoto = colours.some((c) => colourPhoto(colourRows, c));
  // A new colour photo goes first, so the stage jumps back to it.
  useEffect(() => { if (colourImg) setShot(0); }, [colourImg]);
  const at = Math.max(0, Math.min(shot, photos.length - 1));
  const price = Number(current?.price) || Number(car.selling_price) || 0;
  const calc = price > 0 ? pageCalc({ ...car, selling_price: price }, { depositPct: 0.1, years: 7 }) : null;
  const info = current ? { ...(raw || {}), ...current, specs: current.specs || {} } : raw;
  const specs = info ? orderSpecs(specRows(info).filter(([k]) => k !== 'Body')) : [];
  const name = carName(car);
  const vname = current?.variant || car.variant || '';
  const tag = stageTag(current, raw);
  const loading = !raw;
  const deal = offerPrice(offer, current?.model_id, price);
  const words = offerWords(deal, lang);
  const perVariant = isPerVariant(offer);
  const urg = urgencyWords(offer, myToday(), lang);
  const urgent = urgencyLine(urg);
  return (
    <div className="cfg-build gl-rim keep-alpha">
      <div className="cfg-stage">
        {tag && <span className="cfg-tag">{tag}</span>}
        <StageCar key={`${car.id}:${photos[at]}`} src={photos[at]} alt={name} plain={(src, alt) => <Photo src={src} alt={alt} w={1280} q={80} eager raw />} />
        <span className="cfg-floor" aria-hidden="true" />
        {photos.length > 1 && (
          <div className="cfg-shots" role="group" aria-label={t("apm.photos")}>
            {photos.slice(0, 6).map((u, i) => (
              <button key={u} type="button" aria-pressed={i === at} aria-label={t("apm.photoN", { n: i + 1, total: photos.length })} onClick={() => setShot(i)}>
                <Photo src={u} alt="" w={160} q={60} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="cfg-panel">
        <p className="cfg-eyebrow">{car.brand}</p>
        <h3 className="cfg-name">{car.model}</h3>
        <p className="cfg-var">{loading ? <span className="cfg-skel" style={{ width: 120 }} /> : (vname || t('apm.variant'))}</p>
        <div className="cfg-price">
          <p className="cfg-lbl">{variants.length > 1 ? t('apm.priceVar') : t('apm.price')}</p>
          <p className="cfg-rm" aria-live="polite">{price > 0 ? rm(price) : t('apm.askPrice')}</p>
          {calc && <p className="cfg-est">{t("apm.est", { rm: rm(calc.monthly) })}</p>}
          {(words || urgent) && (
            <div className="cfg-offer">
              {urgent && <OfferUrgency offer={offer} today={myToday()} lang={lang} style={{ marginBottom: 8 }} />}
              {words && <p className="cfg-offer-r">{words.rebate}</p>}
              {words?.net && <p className="cfg-offer-n">{words.net}</p>}
              {/* The end day is said once: in red above when it is close, else here. */}
              <p className="cfg-offer-f">{urg?.ending || hasEnded(offer.until, myToday()) ? t('apm.offerFineNoDate', { name: firstName }) : t('apm.offerFine', { until: untilLabel(offer.until, myToday(), lang), name: firstName })}</p>
              <OfferNote until={offer.until} lang={lang} />
            </div>
          )}
        </div>

        {colours.length > 0 && (
          <div className="cfg-block">
            <p className="cfg-lbl">{t('apm.colour')} <b>{colour || t('apm.chooseOne')}</b></p>
            <div className="cfg-cols" role="radiogroup" aria-label={t("apm.colour")}>
              {colours.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={c === colour} aria-label={c} title={c} className="cfg-col"
                  onClick={() => setColourPick(c === colour ? null : c)}><i style={{ background: colourDot(colourRows, c, colourSwatch(c)) }} /></button>
              ))}
            </div>
            <p className="cfg-fine">{t('apm.colFine')}{' '}
              {colourImg ? t('apm.photoShows', { colour }) : colour && anyColourPhoto ? t('apm.noPhotoOf', { colour }) : anyColourPhoto ? t('apm.tapColour') : t('apm.oneColour')}</p>
          </div>
        )}

        {(loading || variants.length > 1) && (
          <div className="cfg-block">
            <p className="cfg-lbl">{t("apm.variant")}</p>
            {loading ? (
              <div className="cfg-vars">{[0, 1, 2].map((i) => <div key={i} className="cfg-v cfg-v--skel"><span className="cfg-skel" /><span className="cfg-skel" style={{ width: 70 }} /></div>)}</div>
            ) : (
              <div className="cfg-vars" role="radiogroup" aria-label={t("apm.variant")}>
                {variants.map((v) => {
                  const line = variantLine(variants, v);
                  const vRebate = perVariant ? rebateFor(offer, v.model_id) : 0;
                  return (
                    <button key={v.model_id} type="button" role="radio" aria-checked={v.model_id === current?.model_id} className="cfg-v"
                      onClick={() => choose(v.model_id)}>
                      <span className="cfg-v-n">{v.variant}{line && <small>{line}</small>}</span>
                      <span className="cfg-v-p">{rm(v.price)}{vRebate > 0 && <small>{t('apm.vRebate', { rm: rm(vRebate) })}</small>}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {specs.length > 0 && (
          <div className="cfg-block">
            <p className="cfg-lbl">{t("apm.specs")}</p>
            <dl className="cfg-specs">
              {specs.slice(0, 8).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </div>
        )}

        {note && (
          <div className="cfg-note">
            <p className="cfg-lbl">{t("apm.view", { name: firstName })}</p>
            <p>{note}</p>
          </div>
        )}

        <div className="cfg-act">
          {hasWa && (
            <a className="ps-wa" href={waUrlFor('', car, { ask: 'price', variant: vname, colour, price })} target="_blank" rel="noopener noreferrer" onClick={() => onWhatsApp?.('model', car)}>
              {t("apm.askStock")}
            </a>
          )}
          {calc && onCalc && (
            <button type="button" className="ps-ghost" onClick={() => onCalc({ carId: car.id, price, variant: vname || null })}>
              {t("apm.instalment")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// The model rail scrolls sideways. A mouse has no swipe, so on desktop it gets a round arrow on
// each side, shown only while there is more to see that way (owner, 2026-11-27). Touch keeps swiping.
function ScrollRail({ label, children }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const [edge, setEdge] = useState({ l: false, r: false });
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const l = el.scrollLeft > 4;
    const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdge((e) => (e.l === l && e.r === r ? e : { l, r }));
  };
  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  });
  const go = (dir) => {
    const el = ref.current;
    if (!el) return;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' });
  };
  return (
    <div className="cfg-railwrap gl-rim">
      <div ref={ref} onScroll={measure} className="cfg-rail keep-alpha" role="group" aria-label={label}>{children}</div>
      {edge.l && <button type="button" className="cfg-arrow is-prev" onClick={() => go(-1)} aria-label={t("apm.scrollL")}><ChevronLeft size={18} /></button>}
      {edge.r && <button type="button" className="cfg-arrow is-next" onClick={() => go(1)} aria-label={t("apm.scrollR")}><ChevronRight size={18} /></button>}
    </div>
  );
}

export default function ModelPicker({ cars, site, firstName, hasWa, waUrlFor, onWhatsApp, onCalc }) {
  const { t } = useTranslation();
  const models = useMemo(() => (cars || []).filter((c) => c.is_model_card), [cars]);
  const brands = useMemo(() => groupBrands(models), [models]);
  const [brandKey, setBrandKey] = useState(null);
  const [pickId, setPickId] = useState(null);
  const stageRef = useRef(null);
  // ONE call for every model's variants + specs: the rail's "from" prices and the helper read it.
  const infos = useNewCarInfos(models.map((c) => c.id));
  // The top banner's "Explore details" (CarRing) asks for a model: pick it and bring its panel into view.
  useEffect(() => {
    const onPick = (e) => {
      const id = e?.detail?.id;
      const b = brands.find((x) => x.models.some((c) => c.id === id));
      if (!b) return;
      setBrandKey(b.brand);
      setPickId(id);
      setTimeout(() => document.getElementById('ap-models')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    };
    window.addEventListener('ap-pick-model', onPick);
    return () => window.removeEventListener('ap-pick-model', onPick);
  }, [brands]);
  if (!models.length) return null;

  const brand = brands.find((b) => b.brand === brandKey) || brands.find((b) => b.models.some((c) => c.id === pickId)) || brands[0];
  const car = brand.models.find((c) => c.id === pickId) || brand.models[0];
  const pickBrand = (b) => { setBrandKey(b.brand); setPickId(b.models[0]?.id || null); };
  const show = (id) => {
    const b = brands.find((x) => x.models.some((c) => c.id === id));
    if (b) setBrandKey(b.brand);
    setPickId(id);
    setTimeout(() => stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  };

  return (
    <section className="ps cfg" id="ap-models" aria-label={t("apm.pick")}>
      <ConfigStyle />
      <div className="ps-head">
        <div>
          <h2>{t("apm.pickH")} <span>{t("apm.pickSpan")}</span></h2>
          <p>{t("apm.pickSub", { name: firstName })}</p>
        </div>
      </div>

      {brands.length > 1 && (
        <div className="cfg-brands" role="group" aria-label={t("apm.brand")}>
          {brands.map((b) => (
            <button key={b.brand} type="button" aria-pressed={b.brand === brand.brand} onClick={() => pickBrand(b)}>
              {LOGOS[b.brand] ? <img src={LOGOS[b.brand]} alt="" /> : null}
              <span>{b.brand}</span>
              <small>{t('apm.nModels', { count: b.models.length })}</small>
            </button>
          ))}
        </div>
      )}

      {brand.models.length > 1 && <ScrollRail label={t("apm.brandModels", { brand: brand.brand })}>
        {brand.models.map((c) => {
          const from = fromPrice(c, infos[c.id]);
          return (
            <button key={c.id} type="button" aria-pressed={c.id === car.id} onClick={() => setPickId(c.id)}>
              <span className="cfg-rail-ph"><Photo src={Array.isArray(c.images) ? c.images[0] : null} alt={c.model} w={360} q={70} /></span>
              <b>{c.model}</b>
              <span>{from ? t('apm.from', { rm: rm(from) }) : t('apm.askPrice')}</span>
            </button>
          );
        })}
      </ScrollRail>}

      <div ref={stageRef} style={{ scrollMarginTop: 70 }}>
        <Build key={car.id} car={car} note={modelNote(site, car)} offer={offerFor(site, car)} firstName={firstName} hasWa={hasWa} waUrlFor={waUrlFor} onWhatsApp={onWhatsApp} onCalc={onCalc} />
      </div>
      <p className="ps-fine">{t("apm.fine", { name: firstName })}</p>
      {models.length >= 3 && (
        <ModelHelper cars={models} infos={infos} firstName={firstName} hasWa={hasWa} waUrlFor={waUrlFor} onWhatsApp={onWhatsApp} onShow={show} />
      )}
    </section>
  );
}

// The configurator's own styles (Premium pages only: this component only renders there).
// White page, hairlines, squircle corners, picked = solid ink, wide labels: the same language as PageLook (its --head,
// --bold and --r-* tokens are inherited, with fallbacks).
function ConfigStyle() {
  return (
    <style>{`
      .cfg { --c-line: rgba(10,10,11,.1); --c-line2: rgba(10,10,11,.2); --c-t1: #0a0a0b; --c-t2: rgba(10,10,11,.66); --c-t3: rgba(10,10,11,.48); --c-ink: var(--ink, #dc2626);
        --c-wide: var(--wide, 'Inter', var(--xd-font-body)); --c-head: var(--head, 'Bebas Neue', sans-serif); --c-bold: var(--bold, var(--xd-font-body));
        --c-rc: var(--r-card, 16px); --c-rb: var(--r-btn, 12px); --c-rs: var(--r-chip, 9px); }
      .cfg-lbl, .cfg-eyebrow, .cfg-tag, .cfg-brands small, .cfg-rail span:not(.cfg-rail-ph) { font-family: var(--c-wide); font-size: 10.5px; font-weight: 400;
        letter-spacing: .16em; text-transform: uppercase; color: var(--c-t3); }
      .cfg-lbl { margin: 0 0 12px; display: flex; gap: 10px; flex-wrap: wrap; }
      .cfg-lbl b { color: var(--c-t1); font-family: var(--c-bold); font-weight: 700; letter-spacing: .12em; }

      /* Brands: logo tiles, the picked one underlined */
      .cfg-brands { display: flex; gap: 0; overflow-x: auto; scrollbar-width: none; border-top: 1px solid var(--c-line); border-bottom: 1px solid var(--c-line); margin: 0 0 18px; }
      .cfg-brands::-webkit-scrollbar { display: none; }
      .cfg-brands button { flex: 1 0 auto; min-width: 116px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 16px 18px 14px;
        border: none; background: none; cursor: pointer; color: var(--c-t2); font-family: var(--c-wide); box-shadow: inset 0 -2px 0 transparent;
        transition: color .2s, box-shadow .2s, background .2s; }
      .cfg-brands button + button { border-left: 1px solid var(--c-line); }
      .cfg-brands img { height: 26px; width: auto; max-width: 90px; object-fit: contain; filter: brightness(0); opacity: .5; transition: opacity .2s; }
      .cfg-brands span { font-family: var(--c-bold); font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
      .cfg-brands button[aria-pressed="true"] { color: var(--on-ink, #fff); background: var(--c-ink); }
      .cfg-brands button[aria-pressed="true"] img { filter: brightness(0) invert(1); }
      .cfg-brands button[aria-pressed="true"] small { color: rgba(var(--on-rgb, 255,255,255), .86); }
      .cfg-brands button[aria-pressed="true"] img, .cfg-brands button:hover img { opacity: 1; }
      .cfg-brands button:not([aria-pressed="true"]):hover { color: var(--c-t1); background: rgba(10,10,11,.03); }

      /* Model rail: photo tiles */
      .cfg-rail { display: grid; grid-auto-flow: column; grid-auto-columns: 158px; width: max-content; max-width: 100%; gap: 0; overflow-x: auto; scroll-snap-type: x proximity;
        scrollbar-width: none; border: 1px solid var(--c-line); border-radius: var(--c-rc); margin: 0; }
      .cfg-rail::-webkit-scrollbar { display: none; }
      .cfg-railwrap { position: relative; width: max-content; max-width: 100%; margin: 0 0 18px; }
      .cfg-arrow { display: none; }
      @media (hover: hover) and (pointer: fine) {
        .cfg-arrow { display: flex; align-items: center; justify-content: center; position: absolute; top: calc(50% - 18px); width: 36px; height: 36px; padding: 0; border: none; border-radius: 50%;
          background: #fff; color: #0f1115; cursor: pointer; z-index: 2; box-shadow: 0 0 0 1px rgba(15,17,21,.08), 0 4px 14px rgba(15,17,21,.18);
          transition: transform .25s cubic-bezier(.22,1,.36,1); }
        .cfg-arrow.is-prev { left: -10px; }
        .cfg-arrow.is-next { right: -10px; }
        .cfg-arrow:hover { transform: scale(1.06); }
        .cfg-arrow:active { transform: scale(.94); transition-duration: .1s; }
      }
      .cfg-rail button { scroll-snap-align: start; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px 14px 14px; min-width: 0;
        border: none; background: none; cursor: pointer; text-align: left; color: var(--c-t1); font-family: inherit; box-shadow: inset 0 -2px 0 transparent; transition: background .2s, box-shadow .2s; }
      .cfg-rail button + button { border-left: 1px solid var(--c-line); }
      .cfg-rail button[aria-pressed="true"] { background: var(--c-ink); color: var(--on-ink, #fff); }
      .cfg-rail button[aria-pressed="true"] span:not(.cfg-rail-ph) { color: rgba(var(--on-rgb, 255,255,255), .86); }
      .cfg-rail button[aria-pressed="true"] .cfg-rail-ph { background: var(--ink-2, #b91c1c); border-radius: calc(var(--c-rs) - 2px); }
      .cfg-rail button:not([aria-pressed="true"]):hover { background: rgba(10,10,11,.03); }
      .cfg-rail-ph { width: 100%; aspect-ratio: 16 / 9; display: flex; align-items: center; justify-content: center; overflow: hidden; margin-bottom: 6px; }
      .cfg-rail-ph img { width: 100%; height: 100%; object-fit: contain; }
      .cfg-rail b { font-family: var(--c-head); font-size: 19px; font-weight: 400; line-height: 1.05; letter-spacing: .03em; text-transform: uppercase; overflow-wrap: anywhere; }
      .cfg-rail span:not(.cfg-rail-ph) { letter-spacing: .06em; text-transform: none; font-size: 12px; font-family: var(--xd-font-body); color: var(--c-t2); font-variant-numeric: tabular-nums; }

      /* The build: stage + panel */
      .cfg-build { display: grid; grid-template-columns: minmax(0, 1fr); border: 1px solid var(--c-line); border-radius: var(--c-rc); overflow: clip; }
      .cfg-stage { position: relative; overflow: hidden; min-height: 260px; aspect-ratio: 16 / 11; display: flex; align-items: center; justify-content: center;
        background: radial-gradient(ellipse 75% 60% at 50% 40%, #ffffff 0%, #f1f1f3 55%, #e5e5e8 100%); }
      .cfg-tag { position: absolute; left: 16px; top: 16px; z-index: 2; color: var(--c-t2); }
      .cfg-car { position: relative; z-index: 1; width: 88%; height: 78%; display: flex; align-items: center; justify-content: center; animation: cfg-in .5s cubic-bezier(.2,.7,.2,1) both; }
      .cfg-car img { width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 22px 24px rgba(0,0,0,.22)); }
      /* A cut-out: the car's own outline, ONE width (or less when tall), tyres on the floor shadow. */
      .cfg-stage { container-type: size; }
      .cfg-fit { position: absolute; z-index: 1; left: 50%; bottom: calc(13% + 13px); translate: -50% 0; width: min(calc(78cqw * var(--car-k, 1)), calc(60cqh * var(--car-ar)));
        aspect-ratio: var(--car-ar); animation: cfg-in .5s cubic-bezier(.2,.7,.2,1) both; }
      .cfg-crop { position: absolute; inset: 0; overflow: hidden; filter: drop-shadow(0 22px 24px rgba(0,0,0,.22)); }
      .cfg-crop img { position: absolute; max-width: none; pointer-events: none; }
      .cfg-car--wait { opacity: 0; }
      .cfg-floor { position: absolute; left: 12%; right: 12%; bottom: 13%; height: 26px; border-radius: 50%; background: radial-gradient(closest-side, rgba(0,0,0,.28), rgba(0,0,0,0)); }
      .cfg-nophoto { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; font-family: var(--c-head); font-weight: 400;
        text-transform: uppercase; color: rgba(10,10,11,.25); font-size: 22px; letter-spacing: .08em; text-align: center; }
      .cfg-shots { position: absolute; left: 12px; bottom: 12px; z-index: 2; display: flex; gap: 6px; }
      .cfg-shots button { width: 52px; height: 36px; padding: 0; border: 1px solid var(--c-line2); border-radius: var(--c-rs); background: #fff; cursor: pointer; opacity: .7; overflow: hidden; }
      .cfg-shots button[aria-pressed="true"] { opacity: 1; border-color: var(--c-ink); }
      .cfg-shots img { width: 100%; height: 100%; object-fit: cover; display: block; }
      @keyframes cfg-in { from { opacity: 0; transform: translateX(24px) scale(.98); } to { opacity: 1; transform: none; } }

      .cfg-panel { padding: 22px 18px 20px; display: flex; flex-direction: column; min-width: 0; border-top: 1px solid var(--c-line); }
      .cfg-eyebrow { margin: 0; }
      .cfg-name { margin: 6px 0 0; font-family: var(--c-head); font-weight: 400; text-transform: uppercase; color: var(--c-t1);
        font-size: clamp(36px, 8vw, 54px); line-height: .95; letter-spacing: .02em; overflow-wrap: anywhere; }
      .cfg-var { margin: 8px 0 0; font-size: 15px; color: var(--c-t2); min-height: 20px; }
      .cfg-price { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--c-line); }
      .cfg-price .cfg-lbl { margin-bottom: 6px; }
      .cfg-rm { margin: 0; font-family: var(--c-bold); font-weight: 700; letter-spacing: -.02em; color: var(--c-t1); font-size: clamp(28px, 6.4vw, 38px); line-height: 1.05; font-variant-numeric: tabular-nums; }
      .cfg-est { margin: 8px 0 0; font-size: 13px; color: var(--c-t2); line-height: 1.5; }
      .cfg-block { margin-top: 22px; padding-top: 18px; border-top: 1px solid var(--c-line); }
      .cfg-fine { margin: 10px 0 0; font-size: 12px; color: var(--c-t3); line-height: 1.5; }

      .cfg-cols { display: flex; flex-wrap: wrap; gap: 10px; }
      .cfg-col { width: 40px; height: 40px; padding: 4px; border: 1px solid transparent; border-radius: var(--c-rs); background: none; cursor: pointer; transition: border-color .2s; }
      .cfg-col i { display: block; width: 100%; height: 100%; border-radius: calc(var(--c-rs) - 3px); box-shadow: inset 0 0 0 1px rgba(10,10,11,.18); }
      .cfg-col[aria-checked="true"] { border-color: var(--c-ink); }

      .cfg-vars { display: grid; border-top: 1px solid var(--c-line); }
      .cfg-v { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 14px 12px; min-height: 52px; border: none;
        border-bottom: 1px solid var(--c-line); background: none; cursor: pointer; text-align: left; color: var(--c-t2); font-family: inherit;
        box-shadow: inset 2px 0 0 transparent; transition: background .2s, color .2s, box-shadow .2s; }
      .cfg-v:not([aria-checked="true"]):hover { background: rgba(10,10,11,.03); color: var(--c-t1); }
      /* The picked variant: the whole row turns ink (owner, 2026-11-26: an outline "looks cheap") */
      .cfg-v[aria-checked="true"] { background: var(--c-ink); color: var(--on-ink, #fff); border-radius: var(--c-rs); border-bottom-color: transparent; }
      .cfg-v[aria-checked="true"] .cfg-v-n small { color: rgba(var(--on-rgb, 255,255,255), .88); }
      .cfg-v-n { min-width: 0; font-size: 14.5px; font-weight: 600; overflow-wrap: anywhere; }
      .cfg-v-n small { display: block; margin-top: 4px; font-size: 12px; font-weight: 400; color: var(--c-t3); }
      .cfg-v-p { flex-shrink: 0; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; }
      .cfg-v-p small { display: block; margin-top: 4px; font-size: 12px; font-weight: 400; opacity: .78; }
      /* OFFER-PRICE: the seller's offer under the price. Owner rules: no tint, no pill, no badge. Colour sits on the
         border only, the box itself stays the panel's own surface. */
      .cfg-offer { margin-top: 14px; padding: 12px 14px; border: 1px solid var(--c-ink); border-radius: var(--c-rs); background: transparent; }
      .cfg-offer p { margin: 0; }
      .cfg-offer-u { margin-bottom: 6px !important; font-size: 13px; font-weight: 700; color: #dc2626; line-height: 1.4; }
      .cfg-offer-r { font-family: var(--c-bold); font-size: 15px; font-weight: 700; color: var(--c-t1); font-variant-numeric: tabular-nums; }
      .cfg-offer-n { margin-top: 4px !important; font-size: 14px; color: var(--c-t1); font-variant-numeric: tabular-nums; }
      .cfg-offer-f { margin-top: 6px !important; font-size: 12px; color: var(--c-t3); line-height: 1.5; }
      .cfg-v--skel { cursor: default; }
      .cfg-skel { display: inline-block; height: 12px; width: 150px; border-radius: 6px; background: rgba(10,10,11,.08); animation: cfg-pulse 1.4s ease-in-out infinite; }
      @keyframes cfg-pulse { 50% { opacity: .45; } }

      .cfg-specs { margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border-top: 1px solid var(--c-line); }
      .cfg-specs div { padding: 12px 12px 12px 0; border-bottom: 1px solid var(--c-line); min-width: 0; }
      .cfg-specs div:nth-child(even) { padding-left: 14px; border-left: 1px solid var(--c-line); }
      .cfg-specs dt { font-family: var(--c-wide); font-size: 10px; font-weight: 400; letter-spacing: .16em; text-transform: uppercase; color: var(--c-t3); }
      .cfg-specs dd { margin: 4px 0 0; font-size: 14.5px; font-weight: 600; color: var(--c-t1); overflow-wrap: anywhere; }

      .cfg-note { margin-top: 22px; padding: 2px 0 2px 14px; border-left: 1px solid var(--c-line2); }
      .cfg-note .cfg-lbl { margin-bottom: 6px; }
      .cfg-note p:last-child { margin: 0; font-size: 14px; line-height: 1.55; color: var(--c-t2); overflow-wrap: anywhere; }

      .cfg-act { display: flex; gap: 8px; margin-top: 24px; }
      .cfg-act > * { flex: 1 1 0; min-width: 0; height: 52px; padding: 0 12px; white-space: normal; line-height: 1.2; text-align: center; }

      @media (min-width: 1000px) {
        .cfg-build { grid-template-columns: minmax(0, 1.55fr) minmax(360px, 1fr); }
        .cfg-stage { aspect-ratio: auto; height: min(600px, calc(100vh - 120px)); min-height: 440px; position: sticky; top: 56px; align-self: start; }
        .cfg-panel { border-top: none; border-left: 1px solid var(--c-line); padding: 32px 30px 28px; }
        .cfg-rail { grid-auto-columns: 200px; }
      }
      @media (max-width: 999px) { .cfg-stage { aspect-ratio: 4 / 3; } }
      @supports (corner-shape: squircle) { .cfg-rail, .cfg-railwrap, .cfg-build, .cfg-shots button, .cfg-col, .cfg-col i, .cfg-skel, .cfg-v { corner-shape: squircle; } }
      @media (prefers-reduced-motion: reduce) { .cfg-car { animation: none; } .cfg-skel { animation: none; } .cfg * { transition: none !important; } }

      /* ---------- GLOSS (owner, 2026-12-13): the hero's finish, in the page's Light or Dark ----------
         Every colour here is a --gl-* token from PageLook, so Light gets a white gloss and Dark the black matte gloss.
         .ap.ap--pro .cfg out-ranks PageLook's own Light/Dark rules for these elements. */
      .ap.ap--pro .cfg .cfg-railwrap { border-radius: var(--c-rc); box-shadow: var(--gl-shadow); }
      .ap.ap--pro .cfg .cfg-rail { border: none; background: var(--gl-surf); }
      .ap.ap--pro .cfg .cfg-arrow { z-index: 4; background: linear-gradient(180deg, #ffffff 0%, #e6e7eb 100%); }
      .ap.ap--pro .cfg .cfg-rail button:not([aria-pressed="true"]):hover, .ap.ap--pro .cfg .cfg-brands button:not([aria-pressed="true"]):hover,
      .ap.ap--pro .cfg .cfg-v:not([aria-checked="true"]):hover { background: var(--gl-hover); }
      /* Picked = the seller's colour with the sheen on top, never a flat slab */
      .ap.ap--pro .cfg .cfg-rail button[aria-pressed="true"], .ap.ap--pro .cfg .cfg-brands button[aria-pressed="true"], .ap.ap--pro .cfg .cfg-v[aria-checked="true"] {
        background: var(--gl-btn), var(--c-ink); box-shadow: inset 0 1px 0 rgba(255,255,255,.3); }
      .ap.ap--pro .cfg .cfg-v[aria-checked="true"] { box-shadow: var(--gl-btn-shadow); }
      .ap.ap--pro .cfg .cfg-rail button[aria-pressed="true"] .cfg-rail-ph { background: radial-gradient(ellipse 70% 60% at 50% 45%, rgba(255,255,255,.26), rgba(255,255,255,0) 72%); }

      .ap.ap--pro .cfg .cfg-build { border: none; background: var(--gl-surf); box-shadow: var(--gl-shadow); }
      /* The stage: a studio sweep, a glow in the seller's colour where the car stands, a fine grain */
      .ap.ap--pro .cfg .cfg-stage { background: radial-gradient(ellipse 46% 20% at 50% 84%, var(--gl-glow), rgba(0,0,0,0) 72%), var(--gl-stage); }
      .ap.ap--pro .cfg .cfg-stage::after { content: ''; position: absolute; inset: 0; pointer-events: none; background-image: var(--gl-grain); opacity: var(--gl-grain-o); }
      .ap.ap--pro .cfg .cfg-refl { top: 100%; bottom: auto; height: 100%; filter: none; transform: scaleY(-1); opacity: var(--gl-refl);
        -webkit-mask-image: linear-gradient(to top, #000 0%, rgba(0,0,0,0) 46%); mask-image: linear-gradient(to top, #000 0%, rgba(0,0,0,0) 46%); }
      .ap.ap--pro .cfg .cfg-shots button { background: var(--gl-surf2); border-color: var(--c-line); }
      .ap.ap--pro .cfg .cfg-shots button[aria-pressed="true"] { border-color: var(--c-ink); box-shadow: 0 0 0 3px rgba(var(--ap-rgb, 220,38,38), .16); }

      /* Big type in the build panel shines like the hero's */
      .ap.ap--pro .cfg .cfg-name, .ap.ap--pro .cfg .cfg-rm { background: var(--gl-text); -webkit-background-clip: text; background-clip: text; color: transparent; padding-right: .06em; }
      .ap.ap--pro .cfg .cfg-col i { box-shadow: inset 0 0 0 1px rgba(10,10,11,.18), inset 0 10px 12px -8px rgba(255,255,255,.6); }
      .ap.ap--pro .cfg .cfg-col[aria-checked="true"] { border-color: var(--c-ink); box-shadow: 0 0 0 3px rgba(var(--ap-rgb, 220,38,38), .16); }

      /* Buttons: the hero's glossy key, and a matte twin with a shiny edge */
      .ap.ap--pro .cfg .ps-wa { position: relative; background: var(--gl-btn), var(--ink) !important; box-shadow: var(--gl-btn-shadow) !important; }
      .ap.ap--pro .cfg .ps-wa:hover { background: var(--gl-btn), var(--ink-2, var(--ink)) !important; }
      .ap.ap--pro .cfg .ps-wa:active { background: linear-gradient(0deg, rgba(255,255,255,.14) 0%, rgba(0,0,0,.1) 100%), var(--ink-3, var(--ink)) !important; }
      .ap.ap--pro .cfg .ps-ghost { position: relative; background: var(--gl-surf2); border-color: transparent; }
      .ap.ap--pro .cfg .ps-ghost:hover { background: var(--gl-hover); }
      .ap.ap--pro .cfg .ps-wa::before, .ap.ap--pro .cfg .ps-ghost::before { content: ''; position: absolute; inset: 0; border-radius: inherit; corner-shape: inherit; padding: 1px; pointer-events: none;
        -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); mask-composite: exclude; }
      .ap.ap--pro .cfg .ps-wa::before { background: linear-gradient(180deg, rgba(255,255,255,.5) 0%, rgba(255,255,255,.08) 45%, rgba(255,255,255,0) 70%, rgba(255,255,255,.14) 100%); }
      .ap.ap--pro .cfg .ps-ghost::before { background: var(--gl-rim); }
      /* The two buttons are one pair (owner, 2026-12-13: the red one was taller, tighter and on another line height):
         same box, same type, the shiny edge is the only border. PageLook gives .ps-wa an auto height for long names elsewhere. */
      .ap.ap--pro .cfg .cfg-act > :is(.ps-wa, .ps-ghost) { box-sizing: border-box; display: flex; align-items: center; justify-content: center;
        height: 52px !important; min-height: 52px; padding: 0 12px !important; border: 0 !important; font-size: 12.5px !important;
        line-height: 1.25 !important; letter-spacing: .08em !important; }

      /* "Not sure which model?" */
      .ap.ap--pro .cfg .ps-help { border: none; background: var(--gl-surf); box-shadow: var(--gl-shadow); }
      .ap.ap--pro .cfg .ps-help-r { border: none !important; background: var(--gl-surf2); }
      .ap.ap--pro .cfg .ps-q-o button, .ap.ap--pro .cfg .ps-steps button { background: var(--gl-surf2); border-color: var(--c-line); }
      .ap.ap--pro .cfg .ps-q-o button:not([aria-checked="true"]):hover, .ap.ap--pro .cfg .ps-steps button:hover:not(:disabled) { background: var(--gl-hover); }
      .ap.ap--pro .cfg .ps-q-o button[aria-checked="true"] { background: var(--gl-btn), var(--ink); border-color: transparent; color: var(--on-ink); box-shadow: var(--gl-btn-shadow); }
    `}</style>
  );
}
