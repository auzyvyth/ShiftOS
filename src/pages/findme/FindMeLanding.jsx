import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, ArrowRight } from 'lucide-react';
import { postName, postYears, postBudget, postPlace, postAge, MAX_SELLERS_PER_POST } from '../../utils/findMe';
import { CarDrawing, Thumb, photoFor, useModelPhotos } from './shared';

// /find-me landing (FINDME-4, cleaned up at the owner's ask 2026-12-20). Top to bottom:
//   hero = headline + one short line on the left, the two choice cards beside it
//   (onStart('new' | 'used') opens FindMeWizard.jsx), then the latest buyer requests
//   as cards, 3 to a row, so a visitor sees at once that people ask for cars here
//   -> the buyer's own requests -> how it works (big plain numbers).
// No car picture, no badge, no eyebrow, no privacy box and no dark strip (owner removed
// them; the privacy note comes back somewhere else later). No pill shapes anywhere.
// Cards open /find-me/:id (FindMeRequest.jsx), where a seller's "Saya ada" lives.
// Data: posts = list_find_me_posts, mine = the buyer's own (both from FindMePage.jsx).

const PER_ROW = 3; // the hero shows one row; "Lihat semua" opens the rest

function RequestCard({ post, photos, to }) {
  const { t } = useTranslation();
  const line = [postYears(post), postPlace(post)].filter(Boolean).join(' · ');
  const n = Number(post.reply_count) || 0;
  const closed = post.status && post.status !== 'open';
  const status = closed
    ? t(`fm.status.${post.status}`, { defaultValue: post.status })
    : (n ? t('fm.nAnswered', { n }) : t('fm.noAnswerYet'));
  return (
    <Link to={to} className="fm-card">
      <Thumb src={photoFor(photos, post)} kind={post.body_type} />
      <div className="fm-card-in">
        <b>{postName(post)}</b>
        {line && <span>{line}</span>}
        <strong>{postBudget(post)}</strong>
        <em className={!closed && n ? 'on' : ''}>{status}</em>
        <span>{t('fm.requestedAgo', { when: postAge(post.created_at) })}</span>
      </div>
    </Link>
  );
}

function CardGrid({ posts, photos }) {
  return (
    <div className="fm-cards">
      {posts.map((p) => <RequestCard key={p.id} post={p} photos={photos} to={`/find-me/${p.id}`} />)}
    </div>
  );
}

export default function FindMeLanding({ viewer, posts, mine, loadErr, onStart }) {
  const { t } = useTranslation();
  const photos = useModelPhotos();
  const [showAll, setShowAll] = useState(false);
  const board = posts || [];
  const shown = showAll ? board : board.slice(0, PER_ROW);

  return (
    <div className="fm">
      <section className="fm-hero">
        <div className="fm-wrap">
          <div className="fm-hero-top">
            <div>
              <h1 className="fm-h fm-title">{t('fm.heroA')} <b>{t('fm.heroB')}</b></h1>
              <p className="fm-lead">{t('fm.heroBody')}</p>
            </div>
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
          </div>

          {/* Latest requests sit inside the hero on purpose: proof that buyers ask here. */}
          <div className="fm-latest">
            <div className="fm-sec-top">
              <h2 className="fm-h fm-sec-h">{viewer.isSeller ? t('fm.looking') : t('fm.latestTitle')}</h2>
              {board.length > PER_ROW && (
                <button type="button" className="fm-link" onClick={() => setShowAll((x) => !x)}>
                  {showAll ? t('fm.showLess') : t('fm.seeAll', { n: board.length })} <ArrowRight size={14} />
                </button>
              )}
            </div>
            {posts === null ? (
              <div className="fm-cards">{[1, 2, 3].map((i) => <div key={i} className="fm-card fm-card-wait" />)}</div>
            ) : board.length === 0 ? (
              <p className="fm-empty">{loadErr || t('fm.noPostsV2')}</p>
            ) : (
              <CardGrid posts={shown} photos={photos} />
            )}
          </div>
        </div>
      </section>

      <div className="fm-wrap">
        {mine.length > 0 && (
          <section className="fm-sec">
            <h2 className="fm-h fm-sec-h">{t('fm.myRequests')}</h2>
            <CardGrid posts={mine} photos={photos} />
          </section>
        )}

        <section className="fm-sec fm-sec-last">
          <h2 className="fm-h fm-sec-h">{t('fm.howTitle')}</h2>
          <div className="fm-how">
            <div><i>1</i><b>{t('fm.how1')}</b><span>{t('fm.how1Sub')}</span></div>
            <div><i>2</i><b>{t('fm.how2')}</b><span>{t('fm.how2Sub')}</span></div>
            <div><i>3</i><b>{t('fm.how3')}</b><span>{t('fm.how3Sub', { max: MAX_SELLERS_PER_POST })}</span></div>
          </div>
        </section>
      </div>
    </div>
  );
}
