import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, ArrowRight, Zap, Info, Users, Clock, User, Search, Handshake } from 'lucide-react';
import { postName, postYears, postBudget, postPlace, postAge, MAX_SELLERS_PER_POST } from '../../utils/findMe';
import { CarDrawing, ShieldIcon, Thumb, photoFor, useModelPhotos } from './shared';

// /find-me landing (FINDME-4, reworked to the owner's reference layout 2026-12-20). Top to bottom:
//   hero = our headline + one short line, the two choice cards (onStart('new' | 'used') opens
//   FindMeWizard.jsx; beside the headline on desktop, under it on a phone), the
//   "Percuma untuk pembeli" line -> latest buyer requests as rows (car photo left, details,
//   status + time right) -> the buyer's own requests -> how it works (3 steps with arrows;
//   each step = big number on top, then the icon in a ring, then the words).
// Owner's rules: no badges, no pill shapes, no tints (white fills, colour only on lines and
// text), no car picture in the hero, no search box. Rows open /find-me/:id (FindMeRequest.jsx).
// Data: posts = list_find_me_posts, mine = the buyer's own (both from FindMePage.jsx).

const PREVIEW_ROWS = 3; // "Lihat semua" opens the rest

function RequestRow({ post, photos, to }) {
  const { t } = useTranslation();
  const line = [postYears(post), postPlace(post)].filter(Boolean).join(' · ');
  const n = Number(post.reply_count) || 0;
  const closed = post.status && post.status !== 'open';
  return (
    <Link to={to} className="fm-row">
      <Thumb src={photoFor(photos, post)} kind={post.body_type} />
      <div className="fm-row-main">
        <b>{postName(post)}</b>
        {line && <span>{line}</span>}
        <strong>{postBudget(post)}</strong>
        {n > 0
          ? <em className="on"><Users size={14} /> {t('fm.nAnswered', { n })}</em>
          : <em><Clock size={14} /> {t('fm.waitingMatch')}</em>}
      </div>
      <div className="fm-row-side">
        <span className={closed ? 'fm-state' : 'fm-state open'}>
          {closed ? t(`fm.status.${post.status}`, { defaultValue: post.status }) : t('fm.active')}
        </span>
        <small>{postAge(post.created_at)}</small>
      </div>
      <ChevronRight size={20} className="fm-row-chev" />
    </Link>
  );
}

function RowList({ posts, photos }) {
  return <div className="fm-rows">{posts.map((p) => <RequestRow key={p.id} post={p} photos={photos} to={`/find-me/${p.id}`} />)}</div>;
}

export default function FindMeLanding({ viewer, posts, mine, loadErr, onStart }) {
  const { t } = useTranslation();
  const photos = useModelPhotos();
  const [showAll, setShowAll] = useState(false);
  const board = posts || [];
  const shown = showAll ? board : board.slice(0, PREVIEW_ROWS);
  const steps = [
    { Icon: User, title: t('fm.how1'), sub: t('fm.how1Sub') },
    { Icon: Search, title: t('fm.how2'), sub: t('fm.how2Sub') },
    { Icon: Handshake, title: t('fm.how3'), sub: t('fm.how3Sub', { max: MAX_SELLERS_PER_POST }) },
  ];

  return (
    <div className="fm">
      <section className="fm-hero">
        <div className="fm-wrap fm-hero-top">
          <div>
            <h1 className="fm-h fm-title">{t('fm.heroA')} <b>{t('fm.heroB')}</b></h1>
            <p className="fm-lead">{t('fm.heroBody')}</p>
          </div>
          <div>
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
            <p className="fm-free"><ShieldIcon size={15} grey /> {t('fm.free')}</p>
          </div>
        </div>
      </section>

      <div className="fm-wrap">
        <section className="fm-sec">
          <div className="fm-sec-top">
            <h2 className="fm-sec-h"><Zap size={22} className="fm-ic" /> {viewer.isSeller ? t('fm.looking') : t('fm.latestTitle')}</h2>
            {board.length > PREVIEW_ROWS && (
              <button type="button" className="fm-link" onClick={() => setShowAll((x) => !x)}>
                {showAll ? t('fm.showLess') : t('fm.seeAll', { n: board.length })} <ArrowRight size={16} />
              </button>
            )}
          </div>
          {posts === null ? (
            <div className="fm-rows">{[1, 2].map((i) => <div key={i} className="fm-row fm-row-wait" />)}</div>
          ) : board.length === 0 ? (
            <p className="fm-empty">{loadErr || t('fm.noPostsV2')}</p>
          ) : (
            <RowList posts={shown} photos={photos} />
          )}
        </section>

        {mine.length > 0 && (
          <section className="fm-sec">
            <div className="fm-sec-top"><h2 className="fm-sec-h">{t('fm.myRequests')}</h2></div>
            <RowList posts={mine} photos={photos} />
          </section>
        )}

        <section className="fm-sec fm-sec-last">
          <div className="fm-sec-top"><h2 className="fm-sec-h"><Info size={22} className="fm-ic" /> {t('fm.howTitle')}</h2></div>
          <div className="fm-how">
            {steps.map(({ Icon, title, sub }, i) => (
              <React.Fragment key={title}>
                {i > 0 && <ChevronRight size={20} className="fm-how-arrow" aria-hidden />}
                <div className="fm-how-step">
                  <i className="fm-how-n">{i + 1}</i>
                  <span className="fm-how-ic"><Icon size={30} strokeWidth={1.7} /></span>
                  <b>{title}</b>
                  <span>{sub}</span>
                </div>
              </React.Fragment>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
