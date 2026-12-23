// PRO-DASH, bottom left: the way into the Live calculator (the seller's own page with ?live=1,
// the same link the Premium dashboard's "Kalkulator (Live)" button opens).
import React from 'react';
import { useTranslation } from 'react-i18next';
import { W } from './proTheme';

export default function ProLiveCard({ slug, images = [], style }) {
  const { t } = useTranslation();
  const [big] = images;
  return (
    <section style={{ position: 'relative', overflow: 'hidden', borderRadius: W.radius, background: W.live, color: W.text, padding: 18, minWidth: 0, minHeight: 260, display: 'flex', flexDirection: 'column', ...style }}>
      {big && (
        <img src={big} alt="" style={{ position: 'absolute', right: 0, bottom: 40, width: '85%', height: '55%', objectFit: 'cover', opacity: 0.9, WebkitMaskImage: 'radial-gradient(closest-side,#000 55%,transparent 100%)', maskImage: 'radial-gradient(closest-side,#000 55%,transparent 100%)' }} />
      )}
      <h2 style={{ position: 'relative', margin: 0, fontSize: 21, fontWeight: 600, lineHeight: 1.25 }}>{t('salesmanPremium.proDash.liveTitle1')}<br />{t('salesmanPremium.proDash.liveTitle2')}</h2>
      <p style={{ position: 'relative', margin: '8px 0 0', fontSize: 12, color: '#fae4d4' }}>{t('salesmanPremium.proDash.liveSub')}</p>
      {images.length > 0 && (
        <span style={{ position: 'relative', display: 'flex', marginTop: 14 }} aria-hidden="true">
          {images.slice(0, 3).map((src, i) => (
            <img key={src} src={src} alt="" style={{ width: 38, height: 38, marginLeft: i ? -10 : 0, borderRadius: 19, border: '2px solid #f0e8e2', objectFit: 'cover', background: '#3a2a22' }} />
          ))}
        </span>
      )}
      {slug && (
        <a href={`/s/${slug}?live=1`} target="_blank" rel="noopener noreferrer"
          style={{ position: 'relative', marginTop: 'auto', height: 46, borderRadius: 14, background: '#fcfaf8', color: '#1e140e', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>
          {t('salesmanPremium.proDash.liveBtn')}
        </a>
      )}
    </section>
  );
}
