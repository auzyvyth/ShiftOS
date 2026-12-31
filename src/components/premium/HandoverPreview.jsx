import React from 'react';
import { useTranslation } from 'react-i18next';
import { cdnImg } from '../../utils/img';
import { soldMonthLabel } from '../../utils/agentTrust';
import { HANDOVER_STARTERS } from '../../utils/pageSite';

// A small copy of the page's "Handover day" block (agent/site/HandoverBlock.jsx) for Settings > Public Profile, step 5.
// With nothing saved it shows a sample that says so. The sample is drawn HERE, in the dashboard only, so a buyer can
// never see it.
export default function HandoverPreview({ lines = [], photos = [], dark = false }) {
  const { t, i18n } = useTranslation();
  const list = lines.filter((x) => String(x?.t || '').trim());
  const sample = !list.length && !photos.length;
  const shownLines = sample ? HANDOVER_STARTERS.slice(0, 2) : list;
  const shownPhotos = sample
    ? [{ id: 'sample', photo_url: '/home/sedan.webp', car_name: 'Perodua Bezza', delivered_month: new Date().toISOString().slice(0, 7), fit: 'contain' }]
    : photos.slice(0, 6);
  const ink = dark ? '#f2f4f7' : '#111827';
  const soft = dark ? '#a3a9b5' : '#6b7280';
  return (
    <div style={{ display: 'grid', gap: 8, borderRadius: 12, padding: 12, background: dark ? '#0e0f12' : '#f7f6f2', color: ink }}>
      {sample && <span style={{ justifySelf: 'start', background: '#fff', color: '#111', border: '2px solid #dc2626', borderRadius: 6, padding: '3px 8px', fontSize: 11, fontWeight: 700 }}>{t('profileSteps.sample')}</span>}
      <span style={{ fontSize: 10, letterSpacing: '.2em', textTransform: 'uppercase', fontWeight: 700, color: soft }}>{t('ap.hand.aria')}</span>
      <p style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{t('ap.hand.h')} {t('ap.hand.hSpan')}</p>
      {shownLines.map((x, i) => (
        <p key={i} style={{ margin: 0, fontSize: 12, lineHeight: 1.35 }}>
          <b style={{ display: 'block' }}>✓ {x.t}</b>{x.d && <span style={{ color: soft }}>{x.d}</span>}
        </p>
      ))}
      {shownPhotos.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
          {shownPhotos.map((p) => (
            <figure key={p.id} style={{ margin: 0, aspectRatio: '3 / 4', borderRadius: 8, overflow: 'hidden', background: '#dfe3e8', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
              <img src={cdnImg(p.photo_url, 300, 70)} alt="" loading="lazy" style={{ flex: 1, minHeight: 0, width: '100%', objectFit: p.fit || 'cover' }} />
              <figcaption style={{ background: '#111', color: '#fff', fontSize: 10, lineHeight: 1.25, padding: '4px 6px' }}>{p.car_name}<br />{soldMonthLabel(p.delivered_month, i18n.language)}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
