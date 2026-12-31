import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { premiumDark as PD } from '../../theme/tokens';
import { agentShareImage, agentPageTitle, agentPageDescription } from '../../utils/agentSeo';
import { TipRow } from './ProfileSteps';

// What a buyer's WhatsApp shows when the seller shares their page link. The picture is the REAL one (api/_cards/agent.js,
// the same URL api/og.js gives crawlers), so it shows what is SAVED, not what is half typed. The title and line under
// it come from the same functions the crawler render uses.
export default function LinkPicturePreview({ profile, cars = [] }) {
  const { t } = useTranslation();
  const src = agentShareImage(profile, '');
  const [bad, setBad] = useState(null); // the address that failed to load
  if (!src) return null;
  const live = cars.filter((c) => c.status === 'available' || c.status === 'reserved');
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <TipRow tip={t('profileSteps.linkTip')}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: PD.text }}>
          {t(profile.cover_url ? 'profileSteps.linkWith' : 'profileSteps.linkWithout')}
        </p>
      </TipRow>
      <div style={{ borderRadius: 12, overflow: 'hidden', background: '#fff', color: '#111827' }}>
        {bad === src
          ? <div style={{ aspectRatio: '1200 / 630', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, textAlign: 'center', fontSize: 12.5, color: '#4b5563', background: '#f0f2f5' }}>{t('profileSteps.linkFailed')}</div>
          : <img src={src} alt={t('profileSteps.linkAlt')} width="1200" height="630" loading="lazy" onError={() => setBad(src)} style={{ display: 'block', width: '100%', height: 'auto' }} />}
        <div style={{ padding: '8px 10px', background: '#f0f2f5', fontSize: 12, lineHeight: 1.4, overflowWrap: 'anywhere' }}>
          <b style={{ display: 'block', fontSize: 13 }}>{agentPageTitle(profile, live, 'ms')}</b>
          {agentPageDescription(profile, live.length, live, 'ms')}
          <span style={{ display: 'block', color: '#667781' }}>drevo.my</span>
        </div>
      </div>
    </div>
  );
}
