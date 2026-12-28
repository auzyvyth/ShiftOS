import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { cdnImg, cdnSrcSet } from '../../../utils/img';
import { publicPrice, HIDDEN_PRICE_CARD } from '../../../utils/hiddenPrice';
import { reconLedger, reconSubline } from '../../../utils/reconPage';
import useFitText from '../../../hooks/useFitText';
import { coverObjectPosition } from '../../../utils/coverFocus';

// RECON-HERO (owner, 2026-12-04): the Premium page's hero in "Recon" page style. The SELLER is the trust
// source, so their photo, name and (only when Drevo verified them) the verified line lead; the car photo is
// the band above, an ordinary photo (not a cut-out) shown full. Every number is something we hold: cars for
// sale, cars sold, measured reply time, review rows. A cell with no data is not drawn. The car's grade,
// mileage and origin are the seller's own claim and sit under the fixed "as stated" line.

const fmt = (n) => Number(n).toLocaleString('en-MY');

export default function ReconHero({
  profile, cars, topButtons, waHref, onWaTap, waIcon, firstName, isVerified, place, role,
  nameHead, nameTail, stats, replyLabel, socials, socialIcons, refSlug, copy,
}) {
  const { t } = useTranslation();
  const [i, setI] = useState(0);
  const nameRef = useFitText(`${nameHead || ''}${nameTail || ''}`);
  // RECON-TOP: `cars` is the slide list from reconTopSlides (reconPage.js): the seller's ticked cars, and their
  // cover photo first when they switched it on. A cover slide has no car caption, only the slide count.
  const list = cars || [];
  const idx = Math.min(i, Math.max(0, list.length - 1));
  const car = list[idx];
  if (!car) return null;
  const isCover = !!car.cover;
  const img = isCover ? car.url : (Array.isArray(car.images) ? car.images : []).filter(Boolean)[0];
  const L = isCover ? {} : reconLedger(car);
  const price = isCover ? null : publicPrice(car);
  const facts = [
    L.grade && `${copy.colGrade} ${L.grade}${L.interior ? ` / ${L.interior}` : ''}`,
    L.mileage && `${fmt(L.mileage)} km`,
    L.origin,
    price ? `RM ${fmt(car.selling_price)}` : HIDDEN_PRICE_CARD,
  ].filter(Boolean).join(' · ');
  const cells = [
    ...stats.map((st) => ({ k: st.key, n: st.n, suffix: st.suffix, l: st.l })),
    replyLabel && { k: 'reply', n: replyLabel, small: true, l: t('apx.measured') },
  ].filter(Boolean).slice(0, 4);
  const initial = (profile.full_name || 'A')[0].toUpperCase();
  const photo = profile.avatar_url;
  return (
    <header className="rh">
      <style>{CSS}</style>
      <div className="rh-band">
        {img && <img src={cdnImg(img, 1600, 72)} srcSet={cdnSrcSet(img, [800, 1200, 1600], 72)} sizes="100vw"
          alt={isCover ? (profile.dealership || profile.full_name || '') : [car.year, car.brand, car.model].filter(Boolean).join(' ')}
          style={isCover ? { objectPosition: coverObjectPosition(img) } : undefined} fetchPriority="high" decoding="async" />}
        {topButtons}
        {isCover ? (
          // No name on the cover: the seller's name, role and town sit right under the photo already.
          list.length > 1 ? <div className="rh-cap"><span className="rh-eb">{`${idx + 1} / ${list.length}`}</span></div> : null
        ) : (
          <Link className="rh-cap" to={`/showroom/${car.slug || car.id}${refSlug ? `?ref=${encodeURIComponent(refSlug)}` : ''}`}>
            <span className="rh-eb">{copy.featured}{list.length > 1 ? ` · ${idx + 1} / ${list.length}` : ''}</span>
            <b>{[car.year, car.brand, car.model, car.variant].filter(Boolean).join(' ')}</b>
            <span className="rh-fact">{[reconSubline(car), facts].filter(Boolean).join(' · ')}</span>
          </Link>
        )}
        {list.length > 1 && (
          <div className="rh-dots" role="group" aria-label={t("apx.featured")}>
            {list.map((c, k) => (
              <button key={c.id} type="button" aria-label={c.cover ? t('apx.cover') : t('apx.carN', { n: k + 1 })} aria-pressed={k === idx} onClick={() => setI(k)}><i /></button>
            ))}
          </div>
        )}
      </div>
      <div className="rh-in">
        <div className="rh-who">
          {photo
            ? <img className="rh-pf" src={cdnImg(photo, 360, 80)} alt={profile.full_name} />
            : <div className="rh-pf rh-mono" aria-hidden="true">{initial}</div>}
          <div className="rh-id">
            <h1 className="rh-name" ref={nameRef}>{nameHead}{nameTail}</h1>
            {(role || place) && <p className="rh-role">{[role, place].filter(Boolean).join(' · ')}</p>}
            {isVerified && <p className="rh-vf"><ShieldCheck size={16} />{t('apx.idVerified')}</p>}
          </div>
        </div>
        {cells.length > 0 && (
          <div className="rh-stats" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
            {cells.map((c) => (
              <div key={c.k}><span>{c.l}</span><b className={c.small ? 'rh-small' : undefined}>{c.n}{c.suffix && <small>{c.suffix}</small>}</b></div>
            ))}
          </div>
        )}
        <div className="rh-act">
          {waHref && <a href={waHref} target="_blank" rel="noopener noreferrer" className="ap-btn" onClick={onWaTap}>{waIcon}<span>WhatsApp {firstName}</span></a>}
          {socials.map((so) => (
            <a key={so.key} href={so.href} target="_blank" rel="noopener noreferrer" className="rh-ico" title={so.label} aria-label={so.label}>{socialIcons[so.key]}</a>
          ))}
        </div>
        <p className="rh-claim">{copy.heroClaim(firstName)}</p>
      </div>
    </header>
  );
}

const CSS = `
.ap .rh { position: relative; width: 100vw; margin: 0 0 0 calc(50% - 50vw); background: #0a0a0b; color: #fff; overflow: clip; }
.rh-band { position: relative; aspect-ratio: 16 / 10; max-height: 520px; width: 100%; overflow: hidden; background: #111; }
.rh-band > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.rh-band::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(0deg, rgba(0,0,0,.82) 0%, rgba(0,0,0,0) 55%), linear-gradient(180deg, rgba(0,0,0,.5) 0%, rgba(0,0,0,0) 24%); }
.rh-band .ap-back, .rh-band .ap-share, .rh-band .ap-owner { z-index: 3; }
.rh-cap { position: absolute; left: 16px; right: 16px; bottom: 30px; z-index: 2; color: #fff; text-decoration: none; display: block; }
.rh-eb { display: block; font-size: 10px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: rgba(255,255,255,.72); }
.rh-cap b { display: block; margin-top: 6px; font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: 24px; line-height: 1.05; letter-spacing: .03em; text-transform: uppercase; }
.rh-fact { display: block; margin-top: 5px; font-size: 12.5px; font-weight: 500; color: rgba(255,255,255,.82); }
.rh-dots { position: absolute; left: 4px; bottom: 2px; z-index: 3; display: flex; }
.rh-dots button { width: 44px; height: 28px; border: 0; background: transparent; padding: 0; display: grid; place-items: center; cursor: pointer; }
.rh-dots i { display: block; width: 20px; height: 3px; background: rgba(255,255,255,.35); }
.rh-dots button[aria-pressed="true"] i { background: #fff; }
.rh-in { padding: 22px 20px 30px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; max-width: 1120px; margin: 0 auto; }
.rh-who { display: flex; gap: 16px; align-items: center; min-width: 0; }
.rh-pf { width: 104px; height: 104px; flex: none; border-radius: 4px; object-fit: cover; background: #222; }
.rh-mono { display: grid; place-items: center; background: var(--ink, #dc2626); color: var(--on-ink, #fff); font: 400 48px/1 'Bebas Neue', sans-serif; }
.rh-id { min-width: 0; }
.rh .rh-name { margin: 0; font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: clamp(32px, 9vw, 64px); line-height: .92; letter-spacing: .02em; text-transform: uppercase; color: #fff; overflow-wrap: normal; }
.rh-role { margin: 6px 0 0; font-size: 13px; font-weight: 500; color: rgba(255,255,255,.65); }
.rh-vf { margin: 10px 0 0; display: inline-flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 700; letter-spacing: .02em; }
.rh-vf svg { flex: none; }
.rh-stats { display: grid; border-top: 1px solid rgba(255,255,255,.28); border-bottom: 1px solid rgba(255,255,255,.14); }
.rh-stats > div { padding: 12px 0 13px 14px; border-left: 1px solid rgba(255,255,255,.14); min-width: 0; }
.rh-stats > div:first-child { padding-left: 0; border-left: 0; }
.rh-stats span { display: block; font-size: 10px; font-weight: 700; line-height: 1.2; letter-spacing: .16em; text-transform: uppercase; color: rgba(255,255,255,.55); }
.rh-stats b { display: block; margin-top: 7px; font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: 34px; line-height: 1; letter-spacing: .02em; }
.rh-stats b.rh-small { font-family: var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-weight: 700; font-size: 15px; line-height: 1.2; letter-spacing: 0; margin-top: 10px; }
.rh-stats small { font-family: var(--xd-font-body, 'Outfit', system-ui, sans-serif); font-size: 12px; font-weight: 700; opacity: .7; margin-left: 2px; }
.rh-act { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; max-width: 520px; }
.rh-act .ap-btn { flex: 1 1 100%; min-width: 0; justify-content: center; padding: 0 12px; }
.rh-ico { width: 40px; height: 40px; flex: none; border-radius: 50%; display: grid; place-items: center; color: #fff; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.14); }
.rh-ico svg { width: 18px; height: 18px; }
.rh-claim { margin: 0; font-size: 12px; font-weight: 500; color: rgba(255,255,255,.5); }
@media (min-width: 900px) {
  .rh { min-height: 640px; display: flex; flex-direction: column; justify-content: flex-end; }
  .rh-band { position: absolute; inset: 0; aspect-ratio: auto; max-height: none; height: auto; }
  .rh-band::after { background: linear-gradient(0deg, rgba(0,0,0,.92) 0%, rgba(0,0,0,.35) 52%, rgba(0,0,0,0) 78%), linear-gradient(180deg, rgba(0,0,0,.5) 0%, rgba(0,0,0,0) 22%); }
  .rh-cap { left: auto; right: 40px; bottom: 64px; width: min(400px, 30vw); text-align: right; }
  .rh-cap b { font-size: 32px; }
  .rh-dots { left: auto; right: 28px; top: auto; bottom: 28px; }
  .rh-in { position: relative; z-index: 2; width: 100%; padding: 96px 40px 44px; grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .rh-pf { width: 176px; height: 176px; }
  .rh-who { gap: 28px; }
  .rh-stats { max-width: 760px; }
}
`;
