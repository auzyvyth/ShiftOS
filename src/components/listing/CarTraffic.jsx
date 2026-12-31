// The numbers on one listing card (Seller panels > Listings): views, WhatsApp taps and saves over
// 30 days, and, for a seller who posts through Drevo (Apex), what their own posts of the car got.
// Drawing only. The numbers arrive as props (utils/carTraffic.js says where from).
// The explanation sits in the small "i" circle (owner, 2026-12-23: no long text on screen).
import React from 'react';
import { useTranslation } from 'react-i18next';
import InfoHint from '../ui/InfoHint';

// stats: { views, enquiries }. linkOnly: counted from this seller's link only (not their car).
// posts: postsByCar()[car.slug] or undefined. needsGrant: a network has not allowed statistics.
export default function CarTraffic({ stats, saves = 0, linkOnly = false, posts, needsGrant = false, colors }) {
  const { t } = useTranslation();
  const num = (v) => Number(v || 0).toLocaleString('en-MY');
  const fact = (key, value) => (
    <span key={key} style={{ whiteSpace: 'nowrap' }}>
      <strong style={{ color: colors.text, fontWeight: 600 }}>{num(value)}</strong> {t(`carTraffic.${key}`, { count: Number(value) || 0 })}
    </span>
  );
  const join = (items) => items.flatMap((el, i) => (i ? [' · ', el] : [el]));
  const got = posts ? ['views', 'likes', 'comments'].filter((k) => posts[k] !== null).map((k) => fact(k, posts[k])) : [];
  const info = [
    t(linkOnly ? 'carTraffic.infoLink' : 'carTraffic.info'),
    !linkOnly && saves > 0 ? t('carTraffic.infoSaves') : '',
    posts ? t('carTraffic.infoPosts') : '',
    posts && needsGrant ? t('carTraffic.infoGrant') : '',
  ].filter(Boolean).join(' ');

  return (
    <div style={{ marginBottom: 10, fontSize: 12.5, lineHeight: 1.6, color: colors.sub, fontVariantNumeric: 'tabular-nums' }}>
      <div>
        {join([
          fact('views', stats?.views),
          fact('taps', stats?.enquiries),
          ...(saves > 0 ? [fact('saves', saves)] : []),
        ])}
        <span style={{ color: colors.muted, whiteSpace: 'nowrap' }}> · {t('carTraffic.period')}</span>
        <InfoHint text={info} />
      </div>
      {posts && (
        <div>
          <span style={{ color: colors.muted }}>{t('carTraffic.posts')} </span>
          {got.length ? join(got) : t('carTraffic.pending')}
        </div>
      )}
    </div>
  );
}
