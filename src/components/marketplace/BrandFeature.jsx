import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronRight, Star, ListChecks, BadgeDollarSign, Zap } from 'lucide-react';
import { LOGOS } from '../../config/brandLogos';
import { hubPath } from '../../utils/brandHub';
import { featureSpans } from '../../utils/brandFeature';
import { seeThroughBox } from '../../utils/seeThrough';

// "Explore your favourite brand" (BRAND-FEATURE, owner's mockup 2026-12-09). Carlist sells this
// spot to brands; here the order is how many Drevo advisors sell each brand, and every number is
// counted from live model cards (brandFeatureCards). Each card opens the brand hub /new-cars/:brand.
// Owner-removed on purpose: brand slogans, "verified/trusted advisors", AI art, "View all brands".
export default function BrandFeature({ cards }) {
  const { t } = useTranslation();
  if (!cards?.length) return null;
  const spans = featureSpans(cards.length);
  const rm = (n) => `RM ${Number(n).toLocaleString('en-MY')}`;
  return (
    <section className="bf2 bf2--home keep-alpha" aria-labelledby="bf2-h">
      <style>{BRAND_CARD_CSS}</style>
      <div className="bf2-in">
        <span className="bf2-pill"><Star size={15} fill="currentColor" aria-hidden="true" />{t('mkt.feat.pill')}</span>
        <h2 className="bf2-h" id="bf2-h">{t('mkt.feat.h')}</h2>
        <p className="bf2-sub">{t('mkt.feat.sub')}</p>
        <div className="bf2-grid">
          {cards.map((c, i) => (
            <BrandCard
              key={c.brand}
              c={c}
              to={hubPath(c.brand)}
              span={spans[i]}
              fromLabel={c.from ? t('mkt.feat.from', { price: rm(c.from) }) : null}
              stats={[
                { num: c.advisors, label: t('mkt.feat.advisors', { count: c.advisors }) },
                { num: c.models, label: t('mkt.feat.models', { count: c.models }) },
              ]}
              cta={t('mkt.feat.explore', { brand: c.brand })}
              fit
            />
          ))}
        </div>
        <div className="bf2-bar">
          <div className="bf2-it"><ListChecks aria-hidden="true" /><div><div className="bf2-t">{t('mkt.feat.b1t')}</div><div className="bf2-d">{t('mkt.feat.b1d')}</div></div></div>
          <div className="bf2-it"><BadgeDollarSign aria-hidden="true" /><div><div className="bf2-t">{t('mkt.feat.b2t')}</div><div className="bf2-d">{t('mkt.feat.b2d')}</div></div></div>
          <div className="bf2-it"><Zap aria-hidden="true" /><div><div className="bf2-t">{t('mkt.feat.b3t')}</div><div className="bf2-d">{t('mkt.feat.b3d')}</div></div></div>
          <img className="bf2-logo" src="/drevo-logo.svg" width="688" height="120" alt="Drevo" />
        </div>
      </div>
    </section>
  );
}

// The photos carry different empty margins, so the same box drew one car half the size of the next.
// seeThroughBox (the seller page already uses it) finds the car inside the file; the SVG viewBox then
// shows only that, as large as the box allows. A photo that is not a cut-out stays a plain <img>.
// `?a=1` is the URL seeThroughBox reads, so the measuring and the drawing share one download.
export function FittedCar({ src, alt, style, className = 'bf2-car' }) {
  const [box, setBox] = useState(null);
  const [cors, setCors] = useState(true);
  const url = cors ? src + (src.includes('?') ? '&' : '?') + 'a=1' : src;
  if (box) {
    const w = 1000 * box.ar;
    return (
      <svg className={className} viewBox={`${box.x * w} ${box.y * 1000} ${box.w * w} ${box.h * 1000}`} preserveAspectRatio="xMidYMax meet" role="img" aria-label={alt} style={style}>
        <image href={url} width={w} height="1000" crossOrigin="anonymous" />
      </svg>
    );
  }
  return (
    <img
      className={className}
      src={url}
      crossOrigin={cors ? 'anonymous' : undefined}
      alt={alt}
      loading="lazy"
      decoding="async"
      style={style}
      onLoad={() => { if (cors) seeThroughBox(src).then((b) => { if (b) setBox(b); }); }}
      onError={() => setCors(false)}
    />
  );
}

// One brand card. Shared by the marketplace home (above) and /deals, so the two never drift:
// c = { brand, photo, photoModel, flip, theme }, span = grid columns of 6, two stats, one button.
export function BrandCard({ c, to, span = 2, fromLabel, stats, cta, fit = false }) {
  return (
    <Link
      to={to}
      className={`bf2-card${c.theme.light ? ' bf2-card--light' : ''}${span >= 3 ? ' bf2-card--wide' : ''}`}
      style={{ '--bf2-bg': c.theme.bg, '--bf2-span': span }}
    >
      <div className="bf2-brand">
        {c.theme.wordmark && LOGOS[c.brand] ? (
          <img className="bf2-word" src={LOGOS[c.brand]} alt={c.brand} />
        ) : (
          <>
            <span className="bf2-emb">{LOGOS[c.brand] && <img src={LOGOS[c.brand]} alt="" />}</span>
            <div>
              <div className="bf2-name">{c.brand}</div>
              {fromLabel && <div className="bf2-from">{fromLabel}</div>}
            </div>
          </>
        )}
      </div>
      {c.theme.wordmark && fromLabel && <div className="bf2-from bf2-from--under">{fromLabel}</div>}
      {c.photo && (fit ? (
        <FittedCar key={c.photo} src={c.photo} alt={c.photoModel ? `${c.brand} ${c.photoModel}` : c.brand} style={c.flip ? { transform: 'scaleX(-1)' } : undefined} />
      ) : (
        <img
          className="bf2-car"
          src={c.photo}
          alt={c.photoModel ? `${c.brand} ${c.photoModel}` : c.brand}
          loading="lazy"
          decoding="async"
          style={c.flip ? { transform: 'scaleX(-1)' } : undefined}
        />
      ))}
      <div className="bf2-stats">
        <div>
          <div className="bf2-num">{stats[0].num}</div>
          <div className="bf2-lbl">{stats[0].label}</div>
        </div>
        <span className="bf2-sep" aria-hidden="true" />
        <div className="bf2-pm">
          <div><div className="bf2-num">{stats[1].num}</div><div className="bf2-lbl">{stats[1].label}</div></div>
          <ChevronRight size={16} aria-hidden="true" />
        </div>
      </div>
      <div className="bf2-btn">{cta}<ArrowRight size={18} aria-hidden="true" /></div>
    </Link>
  );
}

export const BRAND_CARD_CSS = `
.bf2{background:#f4f6fa;padding:40px 0 44px;border-top:1px solid rgba(0,0,0,.06);font-family:var(--xd-font-body)}
.bf2-in{max-width:1360px;margin:0 auto;padding:0 clamp(20px,4vw,48px)}
.bf2-pill{display:inline-flex;align-items:center;gap:7px;background:#dc2626;color:#fff;font-weight:700;font-size:13px;letter-spacing:.03em;padding:7px 16px;border-radius:999px;text-transform:uppercase}
.bf2-h{font-size:clamp(28px,3.4vw,44px);font-weight:800;letter-spacing:-.02em;line-height:1.1;margin:12px 0 0;color:#0f172a}
.bf2-sub{color:#475569;font-size:clamp(15px,1.4vw,19px);margin:8px 0 0}
.bf2-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:18px;margin-top:24px}
.bf2-card{grid-column:span var(--bf2-span);position:relative;min-height:310px;border-radius:18px;overflow:hidden;color:#fff;text-decoration:none;display:flex;flex-direction:column;padding:26px 18px 14px;isolation:isolate;box-shadow:0 10px 28px rgba(15,23,42,.14);transition:transform .2s ease,box-shadow .2s ease}
.bf2-card:hover{transform:translateY(-3px);box-shadow:0 16px 36px rgba(15,23,42,.2)}
.bf2-card:active{transform:translateY(0)}
.bf2-card::before{content:"";position:absolute;inset:0;z-index:-2;background:var(--bf2-bg)}
.bf2-card::after{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse 70% 60% at 85% 20%,rgba(255,255,255,.22),transparent 60%),linear-gradient(180deg,transparent 55%,rgba(0,0,0,.35))}
.bf2-card--light{color:#0f172a}
.bf2-card--light::after{background:radial-gradient(ellipse 70% 60% at 85% 15%,rgba(255,255,255,.9),transparent 60%),linear-gradient(180deg,transparent 60%,rgba(15,23,42,.08))}
.bf2-brand{display:flex;align-items:center;gap:14px;position:relative;z-index:2}
.bf2-emb{width:66px;height:66px;border-radius:50%;background:#fff;display:grid;place-items:center;flex:none;box-shadow:0 4px 14px rgba(0,0,0,.25)}
.bf2-emb img{max-width:48px;max-height:40px}
.bf2-word{height:28px;width:auto;filter:brightness(0) invert(1)}
.bf2-card--light .bf2-word{filter:none}
.bf2-name{font-size:32px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;line-height:1}
.bf2-from{position:relative;z-index:2;font-size:16px;font-weight:500;opacity:.92;margin-top:7px}
.bf2-from--under{margin-top:12px}
.bf2-car{position:absolute;right:2%;bottom:70px;width:60%;height:58%;object-fit:contain;object-position:right bottom;z-index:1;filter:drop-shadow(0 18px 14px rgba(0,0,0,.35))}
.bf2-card--wide .bf2-car{width:56%;right:3%;bottom:62px;height:calc(100% - 68px)}
.bf2-card:only-child{grid-column:span 3}
.bf2-stats{margin-top:auto;display:flex;align-items:center;gap:16px;position:relative;z-index:2;padding:12px 0 16px}
.bf2-num{font-size:28px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums}
.bf2-lbl{font-size:15px;line-height:1.15;margin-top:3px;max-width:7ch}
.bf2-sep{width:1px;align-self:stretch;background:currentColor;opacity:.45}
.bf2-pm{display:flex;align-items:flex-end;gap:6px}
.bf2-btn{position:relative;z-index:2;height:48px;border-radius:10px;background:#fff;color:#0f172a;display:flex;align-items:center;justify-content:center;gap:12px;font-weight:700;font-size:17px;box-shadow:0 2px 6px rgba(0,0,0,.12)}
.bf2-bar{margin-top:26px;background:#eaeef4;border-radius:18px;display:flex;align-items:center;padding:20px 30px;gap:26px}
.bf2-it{display:flex;align-items:center;gap:16px;flex:1;min-width:0;color:#0f172a}
.bf2-it+.bf2-it{border-left:1px solid #cbd5e1;padding-left:26px}
.bf2-it svg{width:34px;height:34px;flex:none;stroke-width:1.6}
.bf2-t{font-weight:600;font-size:17px}
.bf2-d{color:#475569;font-size:14px;margin-top:2px}
.bf2-logo{height:30px;width:auto;flex:none;margin-left:auto}
@media (max-width:899px){
  .bf2{padding:28px 0 32px}
  .bf2-grid{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:12px;margin:18px calc(-1 * clamp(20px,4vw,48px)) 0;padding:4px clamp(20px,4vw,48px) 14px;scrollbar-width:none}
  .bf2-grid::-webkit-scrollbar{display:none}
  .bf2-card{flex:0 0 84%;scroll-snap-align:center;min-height:262px;padding:20px 14px 12px}
  .bf2-emb{width:54px;height:54px}.bf2-emb img{max-width:38px;max-height:32px}
  .bf2-name{font-size:25px}.bf2-from{font-size:14px}
  .bf2-car,.bf2-card--wide .bf2-car{width:60%;height:44%;right:2%;bottom:94px}
  .bf2-num{font-size:23px}.bf2-lbl{font-size:13px}
  .bf2-btn{height:44px;font-size:15px}
  .bf2-bar{flex-direction:column;align-items:stretch;padding:14px 18px;gap:12px}
  .bf2-it+.bf2-it{border-left:0;padding-left:0;border-top:1px solid #cbd5e1;padding-top:12px}
  .bf2-it svg{width:28px;height:28px}
  .bf2-t{font-size:15px}.bf2-d{font-size:13px}
  .bf2-logo{margin:2px auto 0;height:26px}
}
/* Home only (/deals keeps its swipe row): below 900px the brands wrap into a grid, two
   across on a phone and three from 600px, instead of one long sideways line. A short last
   row's cards widen to fill it. */
@media (max-width:899px){
  .bf2--home .bf2-grid{flex-wrap:wrap;overflow:visible;gap:10px;margin:18px 0 0;padding:0}
  .bf2--home .bf2-card{flex:1 1 calc(50% - 5px);min-width:0;min-height:0;padding:14px 10px 10px}
  .bf2--home .bf2-brand{gap:8px}
  .bf2--home .bf2-emb{width:38px;height:38px}
  .bf2--home .bf2-emb img{max-width:27px;max-height:23px}
  .bf2--home .bf2-name{font-size:16px;letter-spacing:.02em}
  .bf2--home .bf2-word{height:18px}
  .bf2--home .bf2-from{font-size:12px;margin-top:4px}
  .bf2--home .bf2-from--under{margin-top:8px}
  .bf2--home .bf2-car{position:static;flex:none;width:100%;height:92px;object-position:center;margin-top:8px}
  .bf2--home .bf2-stats{gap:10px;padding:10px 0}
  .bf2--home .bf2-num{font-size:18px}
  .bf2--home .bf2-lbl{font-size:11px}
  .bf2--home .bf2-btn{height:38px;gap:6px;font-size:13px}
  .bf2--home .bf2-btn svg{width:14px;height:14px;flex:none}
  .bf2--home .bf2-bar{flex-direction:row;flex-wrap:wrap;gap:0;margin-top:18px;padding:14px 6px}
  .bf2--home .bf2-it{flex:1 1 0;flex-direction:column;justify-content:flex-start;gap:6px;text-align:center;padding:0 6px}
  .bf2--home .bf2-it+.bf2-it{border-top:0;border-left:1px solid #cbd5e1;padding:0 6px}
  .bf2--home .bf2-t{font-size:12.5px;line-height:1.25}
  .bf2--home .bf2-d{font-size:11px;line-height:1.3}
  .bf2--home .bf2-logo{flex:0 0 100%;height:22px;object-fit:contain;margin:12px 0 0}
}
@media (min-width:600px) and (max-width:899px){
  .bf2--home .bf2-card{flex-basis:calc(33.333% - 8px)}
  .bf2--home .bf2-car{height:128px}
}
/* Three across on a mid-size screen is too narrow for the car to sit beside the numbers
   (it covered the model count), so the car keeps its own line until the cards are wide enough. */
@media (min-width:900px) and (max-width:1279px){
  .bf2--home .bf2-card .bf2-car,.bf2--home .bf2-card--wide .bf2-car{position:static;flex:none;width:100%;height:140px;object-position:center;margin-top:10px}
}
/* Cars are cropped to their outline on the home cards, so on wide cards the box stops short of the numbers. */
@media (min-width:1280px){
  .bf2--home .bf2-card .bf2-car{width:49%}
  .bf2--home .bf2-card--wide .bf2-car{width:54%}
}
@media (prefers-reduced-motion:reduce){.bf2-card{transition:none}}
`;
