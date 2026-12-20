import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, ArrowRight, Lock } from 'lucide-react';
import { postName, postYears, postBudget, postPlace, postAge, MAX_SELLERS_PER_POST } from '../../utils/findMe';
import { CarDrawing, ShieldIcon, Thumb, photoFor, useModelPhotos } from './shared';

// /find-me landing (FINDME-4, owner's own design, 2026-12-20). Top to bottom:
//   hero (badge, car picture, headline) -> two choice cards that START the form
//   (onStart('new' | 'used') opens FindMeWizard.jsx) -> privacy box -> the buyer's own
//   requests -> how it works -> latest requests (list_find_me_posts) -> brand strip.
// A seller sees the latest requests straight under the hero: answering is their job here.
// Rows open /find-me/:id (FindMeRequest.jsx), where a seller's "Saya ada" lives.

// The hero picture: a model photo Drevo already shows on /new-cars. Swap it here.
// Owner's reference image is NOT used until he confirms Drevo has the right to it.
export const HERO_IMAGE = 'https://lemdkdizdlcirhbzqlos.supabase.co/storage/v1/object/public/car-images/d34d145d-ccd1-4a07-b14b-43db42a20a56/new-car-models/1796743602109-gde8t8m9d4w-fit2.webp';

const PREVIEW_ROWS = 3;

function RequestRow({ post, photos, to }) {
  const { t } = useTranslation();
  const years = postYears(post);
  const line = [years, postPlace(post)].filter(Boolean).join(' · ');
  const n = Number(post.reply_count) || 0;
  const closed = post.status && post.status !== 'open';
  return (
    <Link to={to} className="fm-row">
      <Thumb src={photoFor(photos, post)} kind={post.body_type} />
      <div className="fm-row-main">
        <b>{postName(post)}</b>
        {line && <span>{line}</span>}
        <strong>{postBudget(post)}</strong>
        <span>{t('fm.requestedAgo', { when: postAge(post.created_at) })}</span>
      </div>
      {closed
        ? <span className="fm-pill grey">{t(`fm.status.${post.status}`, { defaultValue: post.status })}</span>
        : <span className={`fm-pill${n ? '' : ' grey'}`}>{n ? t('fm.nAnswered', { n }) : t('fm.noAnswerYet')}</span>}
    </Link>
  );
}

export default function FindMeLanding({ viewer, posts, mine, loadErr, onStart }) {
  const { t } = useTranslation();
  const photos = useModelPhotos();
  const [showAll, setShowAll] = useState(false);
  const board = posts || [];
  const shown = showAll ? board : board.slice(0, PREVIEW_ROWS);

  const latest = (
    <section className="fm-sec">
      <div className="fm-panel">
        <div className="fm-panel-h">
          <h2>{viewer.isSeller ? t('fm.looking') : t('fm.latestTitle')}</h2>
          {board.length > PREVIEW_ROWS && (
            <button type="button" className="fm-link" onClick={() => setShowAll((x) => !x)}>
              {showAll ? t('fm.showLess') : t('fm.seeAll', { n: board.length })} <ArrowRight size={14} />
            </button>
          )}
        </div>
        {posts === null ? (
          [1, 2].map((i) => <div key={i} style={{ height: 72, borderRadius: 10, background: '#f3f4f6', margin: '8px 0' }} />)
        ) : board.length === 0 ? (
          <p style={{ margin: '4px 0', fontSize: 14, color: '#4b5563', lineHeight: 1.5 }}>{loadErr || t('fm.noPostsV2')}</p>
        ) : (
          shown.map((p) => <RequestRow key={p.id} post={p} photos={photos} to={`/find-me/${p.id}`} />)
        )}
      </div>
    </section>
  );

  return (
    <div className="fm">
      <section className="fm-hero">
        <img className="fm-hero-car" src={HERO_IMAGE} alt="" />
        <div className="fm-wrap fm-hero-in">
          <span className="fm-badge"><ShieldIcon size={14} /> {t('fm.badge')}</span>
          <p className="fm-eyebrow">{t('fm.heroEyebrow')}</p>
          <h1 className="fm-h fm-title">{t('fm.heroA')} <b>{t('fm.heroB')}</b></h1>
          <p className="fm-lead">{t('fm.heroBody')}</p>
          <div className="fm-choices">
            <button type="button" className="fm-choice" onClick={() => onStart('new')}>
              <CarDrawing kind="sedan" color="#dc2626" size={54} />
              <span><b>{t('fm.cardNew')}</b><small>{t('fm.cardNewSub')}</small></span>
              <ChevronRight size={18} className="fm-chev" />
            </button>
            <button type="button" className="fm-choice" onClick={() => onStart('used')}>
              <CarDrawing kind="sedan" color="#374151" size={54} />
              <span><b>{t('fm.cardUsed')}</b><small>{t('fm.cardUsedSub')}</small></span>
              <ChevronRight size={18} className="fm-chev" />
            </button>
          </div>
          <div className="fm-priv">
            <ShieldIcon size={28} />
            <div style={{ flex: 1, minWidth: 0 }}><b>{t('fm.privTitle')}</b><span>{t('fm.privBody')}</span></div>
            <Lock size={22} color="#166534" style={{ flexShrink: 0 }} />
          </div>
        </div>
      </section>

      <div className="fm-wrap">
        {viewer.isSeller && latest}

        {mine.length > 0 && (
          <section className="fm-sec">
            <div className="fm-panel">
              <div className="fm-panel-h"><h2>{t('fm.myRequests')}</h2></div>
              {mine.map((p) => <RequestRow key={p.id} post={p} photos={photos} to={`/find-me/${p.id}`} />)}
            </div>
          </section>
        )}

        <section className="fm-sec">
          <h2 className="fm-h fm-sec-h">{t('fm.howTitle')}</h2>
          <div className="fm-how">
            <div><i>1</i><b>{t('fm.how1')}</b><span>{t('fm.how1Sub')}</span></div>
            <div><i>2</i><b>{t('fm.how2')}</b><span>{t('fm.how2Sub')}</span></div>
            <div><i>3</i><b>{t('fm.how3')}</b><span>{t('fm.how3Sub', { max: MAX_SELLERS_PER_POST })}</span></div>
          </div>
        </section>

        {!viewer.isSeller && latest}
      </div>

      <div className="fm-strip">
        <div className="fm-wrap"><ShieldIcon size={26} /><p>{t('fm.stripText')}</p><em>Drevo</em></div>
      </div>
    </div>
  );
}
