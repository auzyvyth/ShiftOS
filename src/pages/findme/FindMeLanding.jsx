import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { postName, postYears, postBudget, postPlace, postAge, MAX_SELLERS_PER_POST } from '../../utils/findMe';
import { ShieldIcon, Thumb, photoFor, useModelPhotos } from './shared';

// /find-me landing (FINDME-4). Layout = the owner's hand sketch (2026-12-20), look = the
// marketplace home (src/components/marketplace/home.css). Action first, top to bottom:
//   1. Headline, 4 words ("Minta kereta, terima tawaran.") + one short line.
//   2. Two buttons side by side: Kereta baharu | Kereta terpakai -> onStart('new' | 'used')
//      opens the form (FindMeWizard.jsx, via FindMePage.jsx).
//   3. One table of buyer requests: the request on the left, "Saya ada" on the right of
//      each row -> onHaveIt(post) (FindMePage.jsx: a seller gets the reply sheet, anyone else
//      the join sheet). A buyer, or the owner of the request, gets "Lihat" instead.
//      The request text opens /find-me/:id (FindMeRequest.jsx).
//   4. The buyer's own requests, same table.
//   5. How it works: 3 full-width boxes open on one side (1 right, 2 left, 3 right), big
//      number left / right / left, words always left-aligned.
// Owner's rules: no tints (colour on lines and text), no badges, no pills, no picture, no
// search box. Data: posts = list_find_me_posts, mine = the buyer's own (FindMePage.jsx).

const PREVIEW_ROWS = 5; // "Lihat semua" opens the rest

function RequestTable({ posts, photos, viewer, onHaveIt }) {
  const { t } = useTranslation();
  return (
    <div className="fm-table">
      {posts.map((p) => {
        const to = `/find-me/${p.id}`;
        const years = postYears(p);
        const more = [postBudget(p), postPlace(p), postAge(p.created_at)].filter(Boolean).join(' · ');
        const n = Number(p.reply_count) || 0;
        const open = !p.status || p.status === 'open';
        const full = p.is_full && !p.i_replied;
        const canHave = open && !p.is_mine && !viewer.isBuyer && !full;
        return (
          <div key={p.id} className="fm-tr">
            <Link to={to} className="fm-td-req">
              <Thumb src={photoFor(photos, p)} kind={p.body_type} />
              {/* Phone: photo, name (brand, model, variant) and year only. Desktop adds one
                  compact line (budget · place · time) and the answer count. */}
              <div className="fm-td-in">
                <b>{postName(p)}</b>
                {years && <span className="fm-td-year">{years}</span>}
                <span className="fm-td-more">{more}</span>
                <em className={`fm-td-more${n ? ' on' : ''}`}>
                  {!open ? t(`fm.status.${p.status}`, { defaultValue: p.status }) : n ? t('fm.nAnswered', { n }) : t('fm.waitingMatch')}
                </em>
              </div>
            </Link>
            <div className="fm-td-act">
              {canHave
                ? <button type="button" className="fm-btn red" onClick={() => onHaveIt(p)}>{p.i_replied ? t('fm.openChat') : t('fm.haveIt')}</button>
                : <Link to={to} className="fm-btn">{full ? t('fm.full') : t('fm.viewRequest')}</Link>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function FindMeLanding({ viewer, posts, mine, loadErr, onStart, onHaveIt }) {
  const { t } = useTranslation();
  const photos = useModelPhotos();
  const [showAll, setShowAll] = useState(false);
  const board = posts || [];
  const shown = showAll ? board : board.slice(0, PREVIEW_ROWS);
  const steps = [
    { title: t('fm.how1'), sub: t('fm.how1Sub') },
    { title: t('fm.how2'), sub: t('fm.how2Sub') },
    { title: t('fm.how3'), sub: t('fm.how3Sub', { max: MAX_SELLERS_PER_POST }) },
  ];

  return (
    <div className="fm">
      <div className="fm-wrap fm-page">
        <section className="fm-hero">
          <h1 className="fm-h fm-title">{t('fm.heroA')} <b>{t('fm.heroB')}</b></h1>
          <p className="fm-lead">{t('fm.heroBody')}</p>
          <div className="fm-choices">
            <button type="button" className="fm-choice" onClick={() => onStart('new')}>{t('fm.cardNew')}</button>
            <button type="button" className="fm-choice" onClick={() => onStart('used')}>{t('fm.cardUsed')}</button>
          </div>
          <p className="fm-free"><ShieldIcon size={15} grey /> {t('fm.free')}</p>
        </section>

        <section className="fm-sec">
          <div className="fm-sec-top">
            <h2 className="fm-sec-h">{viewer.isSeller ? t('fm.looking') : t('fm.latestTitle')}</h2>
            {board.length > PREVIEW_ROWS && (
              <button type="button" className="fm-link" onClick={() => setShowAll((x) => !x)}>
                {showAll ? t('fm.showLess') : t('fm.seeAll', { n: board.length })} <ArrowRight size={18} />
              </button>
            )}
          </div>
          {posts === null ? (
            <div className="fm-table fm-table-wait" />
          ) : board.length === 0 ? (
            <p className="fm-empty">{loadErr || t('fm.noPostsV2')}</p>
          ) : (
            <RequestTable posts={shown} photos={photos} viewer={viewer} onHaveIt={onHaveIt} />
          )}
        </section>

        {mine.length > 0 && (
          <section className="fm-sec">
            <div className="fm-sec-top"><h2 className="fm-sec-h">{t('fm.myRequests')}</h2></div>
            <RequestTable posts={mine} photos={photos} viewer={viewer} onHaveIt={onHaveIt} />
          </section>
        )}

        <section className="fm-sec fm-sec-last">
          <div className="fm-sec-top"><h2 className="fm-sec-h">{t('fm.howTitle')}</h2></div>
          <div className="fm-how">
            {steps.map(({ title, sub }, i) => (
              <div key={title} className={`fm-how-step${i % 2 ? ' flip' : ''}`}>
                <i className="fm-how-n">{i + 1}</i>
                <div><b>{title}</b><span>{sub}</span></div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
