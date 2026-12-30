// PRO-DASH, bottom middle: visits by where they came from, as block bars (highest in green).
// Data: `rows` from useProTraffic. When null, `fallback` = all-time car views per channel
// the panel already loaded (channelMap), with no period picker and no change figure.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import StatSkeleton from '../../ui/StatSkeleton';
import InfoDot from './InfoDot';
import { PLATFORM_KEYS, platformOf, platforms } from './proTraffic';
import { W, chip, panel, title, figure } from './proTheme';
import Select from '../../popups/Select';

const SHORT = { facebook: 'FB', instagram: 'IG', tiktok: 'TikTok', google: 'Google', whatsapp: 'WA' };
const BARS = 128;

export default function ProPlatformBars({ rows, fallback = [], ready = true, style }) {
  const { t } = useTranslation();
  const [days, setDays] = useState(30);
  const [sorted, setSorted] = useState(false);
  const full = rows !== null;
  const data = full ? platforms(rows, days) : {
    bars: PLATFORM_KEYS.map((key) => ({ key, value: fallback.reduce((s, r) => (platformOf(r.channel) === key ? s + (Number(r.views) || 0) : s), 0) })),
    delta: null,
  };
  const total = data.bars.reduce((s, b) => s + b.value, 0);
  const bars = sorted ? [...data.bars].sort((a, b) => b.value - a.value) : data.bars;
  const max = Math.max(...bars.map((b) => b.value), 0);
  const nf = (n) => n.toLocaleString('en-MY');

  return (
    <section style={{ ...panel, display: 'flex', flexDirection: 'column', ...style }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div>
          <h2 style={title}>{t('salesmanPremium.proDash.byPlatform')}<InfoDot label={t('salesmanPremium.proDash.more')} text={t('salesmanPremium.proDash.platformInfo')} /></h2>
          <p style={{ margin: '4px 0 0', display: 'flex', alignItems: 'baseline', gap: 10 }}>
            {ready ? <span style={{ ...figure, fontSize: 20 }}>{nf(total)}</span> : <StatSkeleton width={60} height={22} />}
            {ready && data.delta !== null && (
              <span style={{ fontSize: 12, fontWeight: 600, color: data.delta < 0 ? W.red : W.green }}>{data.delta < 0 ? '↓' : '↑'} {Math.abs(data.delta).toFixed(1)}%</span>
            )}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" aria-pressed={sorted} onClick={() => setSorted((v) => !v)} style={chip}>{t('salesmanPremium.proDash.sort')} ↑↓</button>
          {full ? (
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label={t('salesmanPremium.proDash.byPlatform')} style={{ ...chip, background: '#251b16' }}>
              {[7, 30, 90].map((n) => <option key={n} value={n}>{t('salesmanPremium.proDash.days', { n })}</option>)}
            </Select>
          ) : (
            <span style={{ alignSelf: 'center', fontSize: 12, color: W.muted }}>{t('salesmanPremium.proDash.allTime')}</span>
          )}
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: 4, marginTop: 16, minHeight: BARS + 46 }}>
        {bars.map(({ key, value }) => {
          const best = max > 0 && value === max;
          const h = max > 0 ? 8 + (value / max) * (BARS - 8) : 8;
          return (
            <div key={key} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <span style={best
                ? { marginBottom: 5, padding: '2px 8px', borderRadius: 7, background: '#3cbe73', color: '#fff', fontSize: 11.5, fontWeight: 600 }
                : { marginBottom: 5, color: W.sec, fontSize: 11.5 }}>
                {ready ? nf(value) : ''}
              </span>
              <span className="pp-bar" style={{ width: '100%', height: h, borderRadius: 3, borderTop: `3px solid ${best ? '#96ffbe' : '#965630'}`, background: best ? 'linear-gradient(180deg,#4ade80,rgba(20,60,36,0.15))' : 'linear-gradient(180deg,rgba(96,58,36,0.9),rgba(52,30,20,0.1))' }} />
              <span style={{ marginTop: 8, fontSize: 10.5, color: W.muted, whiteSpace: 'nowrap' }}>{SHORT[key] || t(`salesmanPremium.proDash.${key}`)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
