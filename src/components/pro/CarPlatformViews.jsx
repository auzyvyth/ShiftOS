// Pro: which platform brought this car's views (SELLER-SOCIAL step 3, 2026-12-22; docs/PRO.md
// value 2). Shown inside the car pop-up (src/components/CarDetailPopup.jsx `extra` slot) in Salesman
// Premium, only for a seller whose `zernio-seller` status says they may post (Pro, or testing).
// Data: the rows Salesman Premium already loads for its Analytics tab
// (`get_salesman_channel_breakdown`, `channelMap[car.id]` in src/pages/SalesmanPremium.jsx), so this
// costs no extra query. Drawn by the shared ChannelBreakdown (premium theme: neutral bars, no tint).
// A post from the seller's own Facebook carries ?src=facebook; Instagram and TikTok cannot carry a
// clickable link, so their visits are counted from the app the buyer opened Drevo in.
import React from 'react';
import { useTranslation } from 'react-i18next';
import ChannelBreakdown from '../ChannelBreakdown';
import { channelMeta } from '../../utils/detectChannel';
import { premiumDark as P } from '../../theme/tokens';

export default function CarPlatformViews({ rows }) {
  const { t } = useTranslation();
  const list = Array.isArray(rows) ? rows : [];
  const top = [...list].sort((a, b) => (b.views || 0) - (a.views || 0))[0];
  const total = list.reduce((n, r) => n + (Number(r.views) || 0), 0);
  return (
    <div style={{ marginTop: 20, paddingTop: 16, borderTop: `1px solid ${P.line}` }}>
      <ChannelBreakdown
        rows={list}
        theme="premium"
        compact
        title={t('sellerSocial.pro.carTitle')}
        emptyHint={t('sellerSocial.pro.carEmpty')}
        viewsLabel={t('sellerSocial.pro.views')}
        enquiriesLabel="WA"
      />
      {top && total > 0 && (
        <p style={{ margin: '10px 0 0', fontSize: 12, color: P.textSec, lineHeight: 1.5 }}>
          {t('sellerSocial.pro.carVerdict', { name: top.channel === 'direct' ? t('sellerSocial.pro.direct') : channelMeta(top.channel).label, pct: Math.round(((top.views || 0) / total) * 100) })}
        </p>
      )}
    </div>
  );
}
