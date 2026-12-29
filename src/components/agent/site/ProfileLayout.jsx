import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { cdnImg, cdnSrcSet, isSeeThroughPhoto } from '../../../utils/img';
import { isModelPhoto } from './StageCar';
import { publicPrice, HIDDEN_PRICE_CARD } from '../../../utils/hiddenPrice';
import { isReconCar, reconLedger } from '../../../utils/reconPage';
import FitName from '../../ui/FitName';
import { useSellerFeed, HighlightRow, PostGrid, SellerPostOverlays } from './SellerPosts';

// PROFILE-STYLE (owner, 2026-12-05): the page laid out like a social-media profile (cover, round photo on it,
// name + handle, a stats row, bio, one button, icon tabs, a 2-column photo grid with the price on each tile).
// LAYOUT only: no other app's logo, name or colours. Dark. Every number is one we hold (cars for sale, sold,
// measured reply time); never followers or likes. Car grade / mileage are the seller's claim, so the page
// keeps the "as stated" line, and the List tab keeps the full auction-sheet rows.

const short = (n) => (n >= 1e6 ? `RM ${(n / 1e6).toFixed(n % 1e6 ? 2 : 0)}m` : n >= 1000 ? `RM ${Math.round(n / 1000)}k` : `RM ${n}`);

const IC = {
  grid: <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />,
  posts: <path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9h.01" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  calc: <path d="M5 3h14v18H5zM8 7h8M8 12h2M14 12h2M8 16h2M14 16h2" />,
  sold: <path d="M5 12l5 5L20 7" />,
  about: <path d="M12 8v.01M11 12h1v5h1M12 21a9 9 0 100-18 9 9 0 000 18z" />,
};
const Ico = ({ k }) => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{IC[k]}</svg>;

export default function ProfileLayout({
  profile, cars, numById, refSlug, topButtons, waHref, onWaTap, waIcon, firstName, isVerified, handle, role, place,
  stats, replyLabel, socials, socialIcons, claim, listSec, calcSec, soldSec, aboutSec, allBody, loading, ownerId,
}) {
  const { t } = useTranslation();
  // SELLER-POSTS: the seller's own photo posts and highlights (SellerPosts.jsx).
  const feed = useSellerFeed(refSlug, ownerId);
  const tabs = [
    ['grid', t('apx.tCars')], feed.hasPosts && ['posts', t('apx.tPosts')], ['list', t('apx.tList')], calcSec && ['calc', t('apx.tCalc')], ['sold', t('apx.tSold')], ['about', t('apx.tAbout')],
  ].filter(Boolean);
  // 'all' = the page as a visitor who taps nothing sees it: the grid, then the other sections stacked under it.
  // An icon shows only that section; tapping it again goes back to 'all'.
  const [tab, setTab] = useState('all');
  const pick = (k) => setTab((cur) => (cur === k ? 'all' : k));
  const show = (k) => tab === 'all' || tab === k;
  const cells = [
    ...stats.map((st) => ({ k: st.key, n: st.n, suffix: st.suffix, l: st.l })),
    replyLabel && { k: 'reply', n: replyLabel, l: t('apx.replies') },
  ].filter(Boolean).slice(0, 3);
  const initial = (profile.full_name || 'A')[0].toUpperCase();
  return (
    <div className="pf">
      <style>{CSS}</style>
      <div className="pf-cover">
        {profile.cover_url && <img src={cdnImg(profile.cover_url, 1200, 70)} srcSet={cdnSrcSet(profile.cover_url, [640, 960, 1200], 70)} sizes="100vw" alt="" fetchPriority="high" decoding="async" />}
        {topButtons}
      </div>
      <div className="pf-in">
        <div className="pf-top">
          {profile.avatar_url
            ? <img className="pf-av" src={cdnImg(profile.avatar_url, 360, 80)} alt={profile.full_name} />
            : <div className="pf-av pf-mono" aria-hidden="true">{initial}</div>}
          <div className="pf-id">
            <FitName text={profile.full_name}>{profile.full_name}{isVerified && <ShieldCheck size={18} aria-label={t("apx.idVerified")} />}</FitName>
            <p>{[handle && `@${handle}`, role, place].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        {cells.length > 0 && (
          <div className="pf-stats">
            {cells.map((c) => (
              <div key={c.k}><b className={String(c.n).length > 5 ? 'pf-sm' : undefined}>{c.n}{c.suffix}</b><span>{c.l}</span></div>
            ))}
          </div>
        )}
        {profile.bio && <p className="pf-bio">{profile.bio}</p>}
        <div className="pf-act">
          {waHref && <a href={waHref} target="_blank" rel="noopener noreferrer" className="ap-btn" onClick={onWaTap}>{waIcon}<span>WhatsApp {firstName}</span></a>}
          {socials.map((so) => (
            <a key={so.key} href={so.href} target="_blank" rel="noopener noreferrer" className="pf-ico" title={so.label} aria-label={so.label}>{socialIcons[so.key]}</a>
          ))}
        </div>
        {claim && <p className="pf-claim">{claim}</p>}
        <HighlightRow feed={feed} />
      </div>
      <div className="pf-tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} title={label} aria-label={label} onClick={() => pick(k)}><Ico k={k} /></button>
        ))}
      </div>
      <div className="pf-body">
        {tab === 'all' && <PostGrid feed={feed} preview onSeeAll={() => setTab('posts')} />}
        {tab === 'posts' && <PostGrid feed={feed} />}
        {show('grid') && (
          cars.length === 0
            ? <p className="pf-empty">{loading ? t('apx.loadingCars') : t('apx.noCars')}</p>
            : (
              <div className="pf-grid">
                {cars.map((car) => {
                  const img = (Array.isArray(car.images) ? car.images : []).filter(Boolean)[0];
                  const price = publicPrice(car);
                  const L = isReconCar(car) ? reconLedger(car) : null;
                  // PF-TILE-STAGE (owner, 2026-12-19: "make the white cards the same background as the cards below"):
                  // a cut-out car stands on the same stage as the Models section (--gl-stage, with a wash of the seller's
                  // colour at the floor), not a white box. The console's model photos load straight from storage, as
                  // in ModelPicker. keep-alpha opts out of index.css's white-behind-cut-outs rule (that was the white box).
                  const cut = img && (isModelPhoto(img) || isSeeThroughPhoto(img));
                  const src = img && (isModelPhoto(img) ? img : cdnImg(img, 420, 68));
                  return (
                    <Link key={car.id} className={`pf-tile${cut ? ' pf-tile--cut keep-alpha' : ''}`} to={`/showroom/${car.slug || car.id}${refSlug ? `?ref=${encodeURIComponent(refSlug)}` : ''}`}
                      aria-label={[car.year, car.brand, car.model, car.variant].filter(Boolean).join(' ')}>
                      {img && <img src={src} alt="" loading="lazy" decoding="async" />}
                      {numById.get(car.id) && <i className="pf-n">#{numById.get(car.id)}</i>}
                      {L?.grade && <i className="pf-g">{L.grade}</i>}
                      <b>{price ? short(Number(car.selling_price)) : HIDDEN_PRICE_CARD}</b>
                    </Link>
                  );
                })}
              </div>
            )
        )}
        {tab === 'list' && <div className="pf-sec">{listSec}</div>}
        {/* PROFILE-FULL: with nothing tapped, the page's own sections (models, promos, booking...) follow the grid,
            in the seller's order. A tapped icon still shows only its own section. */}
        {tab === 'all' && allBody
          ? <div className="pf-sec pf-all">{allBody}</div>
          : (
            <>
              {calcSec && show('calc') && <div className="pf-sec">{calcSec}</div>}
              {show('sold') && <div className="pf-sec">{soldSec}</div>}
              {show('about') && <div className="pf-sec">{aboutSec}</div>}
            </>
          )}
      </div>
      <SellerPostOverlays feed={feed} profile={profile} waHref={waHref} waIcon={waIcon} firstName={firstName} onWaTap={onWaTap} />
    </div>
  );
}

const CSS = `
.ap .pf { width: 100%; max-width: 760px; margin: 0 auto; color: var(--t1, #fff); }
.pf-cover { position: relative; height: 150px; background: #15171c; overflow: hidden; }
.pf-cover > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.pf-cover::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(180deg, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 40%, var(--k0, #0a0a0b) 100%); }
.pf-cover .ap-back, .pf-cover .ap-share, .pf-cover .ap-owner { z-index: 3; }
.pf-in { padding: 0 16px 12px; margin-top: -44px; position: relative; z-index: 2; display: grid; gap: 14px; }
.pf-top { display: flex; align-items: flex-end; gap: 14px; min-width: 0; }
.pf-av { width: 92px; height: 92px; flex: none; border-radius: 50%; object-fit: cover; border: 4px solid var(--k0, #0a0a0b); background: #222; }
.pf-mono { display: grid; place-items: center; background: var(--ink, #dc2626); color: var(--on-ink, #fff); font: 400 40px/1 'Bebas Neue', sans-serif; }
.pf-id { min-width: 0; padding-bottom: 6px; }
.pf-id h1 { margin: 0; display: flex; align-items: center; gap: 6px; font-family: var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-weight: 800; font-size: 22px; line-height: 1.15; overflow-wrap: normal; color: var(--t1, #fff); }
.pf-id h1 svg { flex: none; color: var(--ink, #fff); }
.pf-id p { margin: 3px 0 0; font-size: 13px; font-weight: 500; color: var(--t2, rgba(255,255,255,.65)); }
.pf-stats { display: flex; gap: 22px; }
.pf-stats > div { min-width: 0; }
.pf-stats b { display: block; font-size: 20px; font-weight: 800; line-height: 1.1; }
.pf-stats b.pf-sm { font-size: 14px; line-height: 1.25; }
.pf-stats span { display: block; margin-top: 2px; font-size: 12px; font-weight: 500; color: var(--t2, rgba(255,255,255,.6)); }
.pf-bio { margin: 0; font-size: 14px; line-height: 1.5; color: var(--t1, #fff); white-space: pre-line; }
.pf-act { display: flex; gap: 8px; align-items: center; }
.pf-act .ap-btn { flex: 1; min-width: 0; justify-content: center; padding: 0 12px; }
.pf-ico { width: 44px; height: 44px; flex: none; border-radius: 10px; display: grid; place-items: center; color: var(--t1, #fff); background: rgba(255,255,255,.08); }
.pf-ico svg { width: 19px; height: 19px; }
.pf-claim { margin: 0; font-size: 11.5px; color: var(--t3, rgba(255,255,255,.5)); }
.pf-tabs { display: flex; border-bottom: 1px solid var(--line, rgba(255,255,255,.14)); position: sticky; top: 0; z-index: 5; background: var(--k0, #0a0a0b); }
.pf-tabs button { flex: 1; height: 48px; border: 0; background: transparent; color: var(--t3, rgba(255,255,255,.5)); display: grid; place-items: center; cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; }
.pf-tabs button[aria-selected="true"] { color: var(--t1, #fff); border-bottom-color: var(--t1, #fff); }
.pf-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; padding: 4px 4px 0; }
.pf-tile { position: relative; display: block; aspect-ratio: 4 / 3; background: #15171c; overflow: hidden; border-radius: 6px; color: #fff; text-decoration: none; }
.pf-tile img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.pf-tile::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(0deg, rgba(0,0,0,.7) 0%, rgba(0,0,0,0) 45%); }
.pf-tile--cut { background: radial-gradient(ellipse 62% 24% at 50% 78%, var(--gl-glow, rgba(var(--ap-rgb, 220,38,38), .30)), rgba(0,0,0,0) 72%), var(--gl-stage, radial-gradient(ellipse 72% 58% at 50% 40%, #2a2d33 0%, #17191d 55%, #0c0d10 100%)); box-shadow: inset 0 0 0 1px var(--line, rgba(255,255,255,.1)); }
.pf-tile--cut::before { content: ''; position: absolute; inset: 0; pointer-events: none; background-image: var(--gl-grain, none); opacity: var(--gl-grain-o, 0); }
.pf-tile--cut img { left: 6%; top: 6%; width: 88%; height: 74%; object-fit: contain; filter: drop-shadow(0 10px 10px rgba(0,0,0,.4)); }
.pf-tile--cut::after { background: linear-gradient(0deg, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 34%); }
.pf-tile b { position: absolute; left: 6px; bottom: 5px; z-index: 1; font-size: 15px; font-weight: 800; text-shadow: 0 1px 3px rgba(0,0,0,.6); }
.pf-n, .pf-g { position: absolute; z-index: 1; top: 5px; font-style: normal; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 5px; background: rgba(0,0,0,.6); color: #fff; }
.pf-n { left: 5px; }
.pf-g { right: 5px; }
.pf-sec { padding: 28px 16px 8px; }
.pf-sec + .pf-sec { border-top: 1px solid var(--line, rgba(255,255,255,.14)); margin-top: 28px; }
.pf-empty { padding: 48px 16px; text-align: center; font-size: 14px; color: var(--t2, rgba(255,255,255,.6)); }
@media (min-width: 640px) { .pf-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (min-width: 900px) { .pf-cover { height: 220px; } .pf-av { width: 112px; height: 112px; } .pf-id h1 { font-size: 26px; } .pf-tile b { font-size: 15px; } }
`;
