// PRO-DASH, top left: total visits from every source, with WhatsApp + call taps.
// Shown by pages/salesmanPremium/ProDashboardTab.jsx. Data: `rows` from useProTraffic;
// when that is null, `week` = the last 7 days the panel already loaded (no period buttons).
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import StatSkeleton from '../../ui/StatSkeleton';
import InfoDot from './InfoDot';
import { months, series } from './proTraffic';
import { W, panel, title, figure } from './proTheme';

const PERIODS = [['y1', 365], ['m6', 183], ['m3', 92], ['m1', 30]];
const at = (key) => new Date(`${key}T00:00:00Z`);

export default function ProVisitsChart({ rows, week = [], ready = true, style }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('en') ? 'en-MY' : 'ms-MY';
  const [days, setDays] = useState(183);
  const full = rows !== null;
  const data = full ? series(rows, days) : null;
  const points = full ? data.points : week;
  const total = full ? data.total : week.reduce((n, p) => n + p.visits, 0);
  const delta = full ? data.delta : null;
  const span = full ? days : 7;
  const day = (key, opts) => at(key).toLocaleDateString(locale, { timeZone: 'UTC', ...opts });
  const nf = (n) => n.toLocaleString('en-MY');

  const tip = ({ active, payload }) => {
    const p = active && payload?.[0]?.payload;
    if (!p) return null;
    return (
      <div style={{ background: '#faf8f6', color: '#1e1612', borderRadius: 12, padding: '8px 12px', boxShadow: '0 8px 24px rgba(0,0,0,0.35)' }}>
        <p style={{ margin: 0, fontSize: 11, color: '#78685e' }}>
          {p.from === p.to ? day(p.to, { day: 'numeric', month: 'short', year: 'numeric' }) : `${day(p.from, { day: 'numeric', month: 'short' })} - ${day(p.to, { day: 'numeric', month: 'short' })}`}
        </p>
        <p style={{ margin: '3px 0 0', fontSize: 14, fontWeight: 600 }}>{nf(p.visits)} {t('salesmanPremium.proDash.visitsWord')}</p>
        <p style={{ margin: '1px 0 0', fontSize: 11.5, color: '#15803d' }}>{nf(p.taps)} {t('salesmanPremium.proDash.tapsSeries')}</p>
      </div>
    );
  };

  return (
    <section style={{ ...panel, ...style }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h2 style={title}>{t('salesmanPremium.proDash.visits')}<InfoDot label={t('salesmanPremium.proDash.more')} text={t('salesmanPremium.proDash.visitsInfo')} /></h2>
          <p style={{ margin: '4px 0 0', display: 'flex', alignItems: 'baseline', gap: 10 }}>
            {ready ? <span style={figure}>{nf(total)}</span> : <StatSkeleton width={80} height={26} />}
            {ready && delta !== null && (
              <span style={{ fontSize: 12, fontWeight: 600, color: delta < 0 ? W.red : W.green }}>{delta < 0 ? '↓' : '↑'} {Math.abs(delta).toFixed(1)}%</span>
            )}
          </p>
        </div>
        {full ? (
          <div style={{ display: 'flex', padding: 3, gap: 2, borderRadius: 999, border: `1px solid ${W.line}`, background: 'rgba(0,0,0,0.3)' }}>
            {PERIODS.map(([key, n]) => (
              <button key={key} type="button" aria-pressed={days === n} onClick={() => setDays(n)}
                style={{ height: 32, padding: '0 11px', borderRadius: 999, border: 'none', background: days === n ? 'rgba(255,255,255,0.13)' : 'transparent', color: days === n ? W.text : W.sec, fontSize: 12, fontWeight: days === n ? 500 : 400, fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                {t(`salesmanPremium.proDash.${key}`)}
              </button>
            ))}
          </div>
        ) : (
          <span style={{ fontSize: 12, color: W.muted }}>{t('salesmanPremium.proDash.days', { n: 7 })}</span>
        )}
      </div>

      <div style={{ height: 180, marginTop: 8 }}>
        {!ready ? <StatSkeleton width="100%" height={170} style={{ display: 'block' }} />
          : total === 0 ? <p style={{ margin: 0, paddingTop: 60, textAlign: 'center', fontSize: 13, color: W.muted }}>{t('salesmanPremium.proDash.noVisits')}</p>
            : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={points} margin={{ top: 8, right: 0, bottom: 0, left: 4 }}>
                  <defs>
                    <linearGradient id="proVisitsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={W.orange} stopOpacity={0.8} />
                      <stop offset="100%" stopColor={W.orange} stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="to" hide={span > 31} tickFormatter={(k) => day(k, { day: 'numeric', month: 'short' })}
                    tick={{ fill: W.muted, fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis orientation="right" width={34} allowDecimals={false} tick={{ fill: W.muted, fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip content={tip} cursor={{ stroke: 'rgba(255,255,255,0.25)', strokeDasharray: '3 3' }} />
                  <Area type="monotone" dataKey="visits" stroke="#f08c46" strokeWidth={1.6} fill="url(#proVisitsFill)" dot={false} activeDot={{ r: 4, fill: '#fff', strokeWidth: 0 }} isAnimationActive={false} />
                  <Line type="monotone" dataKey="taps" stroke={W.green} strokeWidth={1.6} dot={false} activeDot={{ r: 3, strokeWidth: 0 }} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
      </div>

      {full && days > 31 && (
        <div style={{ display: 'flex', gap: 4, marginTop: 6, paddingRight: 34 }}>
          {months(rows, days).map((m) => (
            <span key={m.key} style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', height: 4, borderRadius: 2, background: m.tapped ? (m.current ? W.green : '#2f7a4d') : 'rgba(255,255,255,0.12)' }} />
              <span style={{ display: 'block', marginTop: 6, fontSize: 11, color: W.muted, overflow: 'hidden', whiteSpace: 'nowrap' }}>{day(`${m.key}-01`, { month: days > 200 ? 'narrow' : 'short' })}</span>
            </span>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginTop: 14, fontSize: 12, color: W.sec }}>
        <span>{full && <>{t('salesmanPremium.proDash.avgMonth')} <b style={{ marginLeft: 4, color: W.text }}>{nf(data.perMonth)}</b></>}</span>
        <span style={{ display: 'flex', gap: 14 }}>
          {[[W.orange, 'visitsSeries'], [W.green, 'tapsSeries']].map(([c, k]) => (
            <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 9, height: 9, borderRadius: 3, background: c }} />{t(`salesmanPremium.proDash.${k}`)}
            </span>
          ))}
        </span>
      </div>
    </section>
  );
}
