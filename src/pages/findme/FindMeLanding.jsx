import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { postName, postYears, postBudget, postPlace, postAge, MAX_SELLERS_PER_POST } from '../../utils/findMe';
import { FIND_ME_SEO, FIND_ME_GUIDES } from '../../config/findMeCopy';
import { ShieldIcon, Thumb, photoFor, useModelPhotos } from './shared';

// /find-me landing (FINDME-4, desktop redesign FINDME-5A 2026-12-26). White page, hairlines, one
// layout for phone and desktop (findme.css). Phone top to bottom; from 900px the hero is two
// columns (action left, "how it works" panel right) and request cards sit two to a row.
//   1. Headline, 4 words ("Namakan kereta, penjual datang.") + one short line.
//   2. Two buttons side by side: Kereta baharu | Kereta terpakai -> onStart('new' | 'used')
//      opens the form (FindMeWizard.jsx, via FindMePage.jsx).
//   3. Buyer requests in two sections, new cars then used cars. Each request is its own card;
//      "Saya ada" is a plain underlined link on the right -> onHaveIt(post) (FindMePage.jsx:
//      a seller gets the reply sheet, anyone else the join sheet). A buyer, or the owner of the
//      request, gets "Lihat" instead. The card opens /find-me/:id (FindMeRequest.jsx). An empty
//      section shows one card with that kind's button.
//   4. The buyer's own requests, same cards.
// Words (owner, 20 Dec): the buyer NAMES a car and sellers who have it come to them. Never
// "pilih kereta": there are no cars to choose from here.
//   5. How it works: 3 numbered steps (in the hero's right column from 900px).
//   6. Questions: FIND_ME_SEO.faq, the same words the crawler page serves.
// Owner's rules: no tints (colour on lines and text), no badges, no pills, no picture, no
// search box. Data: posts = list_find_me_posts, mine = the buyer's own (FindMePage.jsx).

const PREVIEW_ROWS = 3; // per section; "Lihat semua" opens the rest

function RequestTable({ posts, photos, viewer, onHaveIt }) {
  const { t } = useTranslation();
  return (
    <div className="fm-list">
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
                ? <button type="button" className="fm-act" onClick={() => onHaveIt(p)}>{p.i_replied ? t('fm.openChat') : t('fm.haveIt')}</button>
                : <Link to={to} className="fm-act">{full ? t('fm.full') : t('fm.viewRequest')}</Link>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// One section per kind: "Permintaan kereta baharu" then "Permintaan kereta terpakai".
// Posts made before the new/used question (condition null) sit with the used ones.
function RequestSection({ kind, posts, loadErr, photos, viewer, onStart, onHaveIt }) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const all = (posts || []).filter((p) => (kind === 'new' ? p.condition === 'new' : p.condition !== 'new'));
  const shown = showAll ? all : all.slice(0, PREVIEW_ROWS);
  return (
    <section className="fm-sec">
      <div className="fm-sec-top">
        <h2 className="fm-sec-h">{kind === 'new' ? t('fm.latestNew') : t('fm.latestUsed')}</h2>
        {all.length > PREVIEW_ROWS && (
          <button type="button" className="fm-link" onClick={() => setShowAll((x) => !x)}>
            {showAll ? t('fm.showLess') : t('fm.seeAll', { n: all.length })} <ArrowRight size={18} />
          </button>
        )}
      </div>
      {posts === null ? (
        <div className="fm-list"><div className="fm-tr fm-tr-wait" /><div className="fm-tr fm-tr-wait" /></div>
      ) : all.length === 0 ? (
        loadErr ? <p className="fm-empty">{loadErr}</p> : (
          <div className="fm-none">
            <p>{posts.length ? t('fm.noPostsKind') : t('fm.noPostsV2')}</p>
            <button type="button" className="fm-btn" onClick={() => onStart(kind)}>{kind === 'new' ? t('fm.cardNew') : t('fm.cardUsed')} <ArrowRight size={16} /></button>
          </div>
        )
      ) : (
        <RequestTable posts={shown} photos={photos} viewer={viewer} onHaveIt={onHaveIt} />
      )}
    </section>
  );
}

export default function FindMeLanding({ viewer, posts, mine, loadErr, onStart, onHaveIt }) {
  const { t, i18n } = useTranslation();
  const seo = FIND_ME_SEO[i18n.language?.startsWith('ms') ? 'ms' : 'en'];
  const photos = useModelPhotos();
  const steps = [
    { title: t('fm.how1'), sub: t('fm.how1Sub') },
    { title: t('fm.how2'), sub: t('fm.how2Sub') },
    { title: t('fm.how3'), sub: t('fm.how3Sub', { max: MAX_SELLERS_PER_POST }) },
  ];

  return (
    <div className="fm fm-land">
      <div className="fm-wrap fm-page">
        <section className="fm-hero">
          <h1 className="fm-h fm-title">{t('fm.heroA')} <b>{t('fm.heroB')}</b></h1>
          <p className="fm-lead">{t('fm.heroBody')}</p>
          <div className="fm-choices">
            <button type="button" className="fm-choice red" onClick={() => onStart('new')}>{t('fm.cardNew')}</button>
            <button type="button" className="fm-choice" onClick={() => onStart('used')}>{t('fm.cardUsed')}</button>
          </div>
          <p className="fm-free"><ShieldIcon size={15} grey /> {t('fm.free')}</p>
        </section>

        <div className="fm-board">
          {['new', 'used'].map((kind) => (
            <RequestSection key={kind} kind={kind} posts={posts} loadErr={loadErr} photos={photos} viewer={viewer} onStart={onStart} onHaveIt={onHaveIt} />
          ))}

          {mine.length > 0 && (
            <section className="fm-sec">
              <div className="fm-sec-top"><h2 className="fm-sec-h">{t('fm.myRequests')}</h2></div>
              <RequestTable posts={mine} photos={photos} viewer={viewer} onHaveIt={onHaveIt} />
            </section>
          )}
        </div>

        <section className="fm-sec fm-how-sec">
          <div className="fm-sec-top"><h2 className="fm-sec-h">{t('fm.howTitle')}</h2></div>
          <div className="fm-how">
            {steps.map(({ title, sub }, i) => (
              <div key={title} className="fm-how-step">
                <i className="fm-how-n">{i + 1}</i>
                <div><b>{title}</b><span>{sub}</span></div>
              </div>
            ))}
          </div>
        </section>

        <section className="fm-sec fm-faq-sec">
          <div className="fm-sec-top"><h2 className="fm-sec-h">{seo.faqTitle}</h2></div>
          <div className="fm-faq">
            {seo.faq.map(([q, a]) => (
              <details key={q}>
                <summary>{q}<ChevronDown size={18} aria-hidden="true" /></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="fm-sec fm-sec-last">
          <div className="fm-sec-top"><h2 className="fm-sec-h">{FIND_ME_GUIDES[i18n.language?.startsWith('ms') ? 'ms' : 'en']}</h2></div>
          <ul className="fm-reads">
            {FIND_ME_GUIDES.links.map(([to, title]) => (
              <li key={to}><Link to={to}>{title} <ArrowRight size={16} aria-hidden="true" /></Link></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
