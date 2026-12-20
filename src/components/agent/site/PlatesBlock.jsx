import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { groupByRegion, lastChecked, areaName, JPJ_LOOKUP_URL } from '../../../utils/runningPlates';

// "Latest JPJ plate numbers" (RUNNING-PLATES, owner 2026-12-16): one shared list, updated by the
// owner in Console (platform/RunningPlatesTab.jsx), on Premium new-car pages. Rows come in already
// checked as fresh (SalesmanProfilePage hides a stale list). The page says where the numbers come
// from and that they are for reference only, and links to JPJ's own lookup.
export default function PlatesBlock({ rows }) {
  const { t, i18n } = useTranslation();
  const groups = groupByRegion(rows);
  const [pick, setPick] = useState(0);
  if (!groups.length) return null;
  const g = groups[Math.min(pick, groups.length - 1)];
  const when = lastChecked(rows);
  const whenText = when ? when.toLocaleString(i18n.language?.startsWith('ms') ? 'ms-MY' : 'en-MY', {
    timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }) : '';
  return (
    <section className="ps rp" id="ap-plates" aria-label={t('ap.plates.aria')}>
      <div className="ps-head">
        <div>
          <h2>{t('ap.plates.h')} <span>{t('ap.plates.hSpan')}</span></h2>
          <p>{t('ap.plates.sub')}</p>
        </div>
      </div>
      <div className="ps-card rp-card">
        {groups.length > 1 && (
          <div className="rp-tabs" role="group" aria-label={t('ap.plates.regions')}>
            {groups.map((x, i) => (
              <button key={x.region} type="button" aria-pressed={i === pick} onClick={() => setPick(i)}>
                {t(`ap.plates.region.${x.region}`)} <small>{x.rows.length}</small>
              </button>
            ))}
          </div>
        )}
        <ul className="rp-grid">
          {g.rows.map((r) => (
            <li key={r.area}>
              <span className="rp-area">{areaName(r.area)}</span>
              <b className="rp-plate">{r.plate}</b>
            </li>
          ))}
        </ul>
        <div className="rp-foot">
          <p>{whenText && <>{t('ap.plates.updated', { when: whenText })}<br /></>}{t('ap.plates.source')}</p>
          <a className="ps-ghost rp-jpj" href={JPJ_LOOKUP_URL} target="_blank" rel="noopener noreferrer">
            {t('ap.plates.jpj')} <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
      <style>{`
        .rp-card { padding: 16px; }
        .rp-tabs { display: flex; gap: 6px; flex-wrap: wrap; margin: 0 0 14px; }
        .rp-tabs button { display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 14px; border-radius: 19px; border: 1px solid var(--line, #e5e7eb);
          background: transparent; color: var(--t1, #0a0a0b); font: 600 13.5px/1 var(--xd-font-body); cursor: pointer; }
        .rp-tabs button small { font-size: 11.5px; font-weight: 600; color: var(--t3, #6b7280); }
        .rp-tabs button[aria-pressed="true"] { background: var(--t1, #0a0a0b); border-color: var(--t1, #0a0a0b); color: var(--k0, #fff); }
        .rp-tabs button[aria-pressed="true"] small { color: inherit; opacity: .7; }
        .rp-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
        @media (min-width: 700px) { .rp-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        @media (min-width: 1000px) { .rp-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
        .rp-grid li { display: flex; flex-direction: column; align-items: flex-start; gap: 7px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--line, #e5e7eb); min-width: 0; }
        .rp-area { font-size: 13px; font-weight: 500; color: var(--t2, #4b5563); overflow-wrap: anywhere; }
        .rp-plate { display: inline-block; padding: 5px 9px; border-radius: 7px; background: #0a0a0b; color: #fff; box-shadow: 0 0 0 1.5px #0a0a0b, inset 0 0 0 1.5px rgba(255,255,255,.85);
          font: 800 15px/1 var(--xd-font-body); letter-spacing: .05em; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .rp-foot { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 14px; }
        .rp-foot p { margin: 0; flex: 1 1 260px; font-size: 12px; line-height: 1.55; color: var(--t3, #6b7280); }
        .rp-jpj { gap: 6px; flex: 0 0 auto; color: var(--t1, #0f1115); border-color: var(--line2, rgba(15,17,21,.16)); }
        @media (max-width: 520px) { .rp-jpj { width: 100%; } }
      `}</style>
    </section>
  );
}
