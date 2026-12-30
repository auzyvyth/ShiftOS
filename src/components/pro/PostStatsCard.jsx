// Pro: views and likes of each car post (POST-STATS, 2026-12-23).
//
// What it is: one card in Salesman Premium > Analytics > Listings, only for a seller whose
// `zernio-seller` status says they may post (Seller Pro, or testing) and has an account connected.
// Three network totals, then one row per post (top 5, the rest behind "show all").
// Each total also lists what that network reports: comments, shares, saves, reach, link clicks
// (_shared/postStats.js NET_METRICS). A post's own numbers open when its row is tapped.
// Data: `zernio-seller` action `post_stats` (supabase/functions/zernio-seller/stats.ts), read when
// the card opens and kept in memory for 10 minutes. The server picks the seller from the login.
// A network signed in without statistics gets one "allow" button (connect {grant:true}).
//
// Look: premiumDark card; each network in its own colour on the BORDER and the bar (owner's
// blue / red / black look). White on dark for TikTok's edge. No tint, no pill, no badge.
import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { premiumDark as P, panelType as T } from '../../theme/tokens';
import { callSeller, explainSeller } from '../autopost/sellerZernioApi';
import InfoHint from '../ui/InfoHint';
import { EXTRA_METRICS } from '../../../supabase/functions/_shared/postStats.js';

const NETS = [
  { key: 'facebook', label: 'Facebook', fill: 'var(--sp-accent,#3b82f6)', edge: 'var(--sp-accent,#3b82f6)' },
  { key: 'instagram', label: 'Instagram', fill: '#e4405f', edge: '#e4405f' },
  { key: 'tiktok', label: 'TikTok', fill: '#000000', edge: 'var(--sp-text,#f2f4f7)' },
];
const TOP = 5;
const KEEP_MS = 10 * 60 * 1000;
let cache = null; // { userId, at, data }

const num = (v) => (v === null || v === undefined ? '—' : Number(v).toLocaleString('en-US'));
const EYEBROW = { fontSize: T.size.xs, fontWeight: T.weight.semibold, color: P.textMuted, textTransform: 'uppercase', letterSpacing: T.track.label };
const plainBtn = { height: 36, padding: '0 14px', borderRadius: 10, fontSize: T.size.sm, fontWeight: T.weight.semibold, fontFamily: 'inherit', cursor: 'pointer', border: `1px solid ${P.line}`, background: 'transparent', color: P.textSec };
const swatch = (n) => ({ width: 8, height: 8, borderRadius: 2, background: n.fill, border: `1px solid ${n.edge}`, flexShrink: 0 });

// `demo` = ready-made data: draws the card without reading anything (the /for-salesmen Apex sample).
export default function PostStatsCard({ userId, cars = [], isMobile, style, demo }) {
  const { t, i18n } = useTranslation();
  const kept = demo || (cache && cache.userId === userId && Date.now() - cache.at < KEEP_MS ? cache.data : null);
  const [data, setData] = useState(kept); // null = loading
  useEffect(() => { if (demo) setData(demo); }, [demo]); // the sample counts up
  const [error, setError] = useState(false);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(''); // the post whose extra numbers are showing
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (kept) return undefined;
    let dead = false;
    callSeller({ action: 'post_stats' }).then(({ data: d, err }) => {
      if (dead) return;
      if (err || !d?.ok) { setError(true); return; }
      cache = { userId, at: Date.now(), data: d };
      setData(d);
    });
    return () => { dead = true; };
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const allow = async (platform) => {
    setBusy(platform); setNote('');
    const { data: d, err } = await callSeller({ action: 'connect', platform, grant: true, return_to: '/salesman-premium/socials' });
    cache = null;
    if (err) { setBusy(''); setNote(explainSeller(t, err)); return; }
    if (d.auth_url) window.location.assign(d.auth_url); else setBusy('');
  };

  const byId = new Map(cars.map((c) => [c.slug, [c.year, c.brand, c.model].filter(Boolean).join(' ')]));
  const posts = data?.posts || [];
  const shown = all ? posts : posts.slice(0, TOP);
  const most = posts.reduce((m, p) => Math.max(m, p.views || 0), 0) || 1;
  const used = NETS.filter((n) => data?.totals?.[n.key]);
  const extras = (net) => EXTRA_METRICS.filter((m) => net && m in net).map((m) => [m, `${num(net[m])} ${t(`sellerSocial.stats.${m}`)}`]);
  const more = (p) => Object.values(p.nets).some((net) => extras(net).length); // the sample has none
  const day = (iso) => (iso ? new Date(iso).toLocaleDateString(i18n.language?.startsWith('ms') ? 'ms-MY' : 'en-MY', { day: 'numeric', month: 'short' }) : '');

  return (
    <div style={{ background: P.card, borderRadius: P.radius.card, padding: isMobile ? 16 : '18px 20px', fontVariantNumeric: 'tabular-nums', minWidth: 0, ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={EYEBROW}>{t('sellerSocial.stats.title')}<InfoHint text={t('sellerSocial.stats.info')} /></span>
        <span style={{ fontSize: T.size.sm, color: P.textMuted, flexShrink: 0 }}>{t('sellerSocial.stats.period')}</span>
      </div>

      {(data?.needs_grant || []).map((key) => (
        <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
          <p style={{ flex: 1, minWidth: 180, margin: 0, fontSize: T.size.sm, color: P.accentText, lineHeight: 1.5 }}>
            {t('sellerSocial.stats.needsGrant', { name: t(`sellerSocial.net.${key}`) })}
          </p>
          <button type="button" disabled={!!busy} onClick={() => allow(key)} style={plainBtn}>{t('sellerSocial.commentDm.grant')}</button>
        </div>
      ))}
      {note && <p role="status" style={{ margin: '8px 0 0', fontSize: T.size.sm, color: P.accentText }}>{note}</p>}

      {!data || !posts.length ? (
        <p style={{ margin: '14px 0 0', fontSize: T.size.base, color: P.textMuted }}>
          {t(`sellerSocial.stats.${error ? 'failed' : data ? 'none' : 'loading'}`)}
        </p>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${used.length}, minmax(0, 1fr))`, gap: 8, marginTop: 14 }}>
            {used.map((n) => (
              <div key={n.key} style={{ border: `1.5px solid ${n.edge}`, borderRadius: P.radius.row, background: n.key === 'tiktok' ? n.fill : 'transparent', padding: isMobile ? '10px' : '12px 14px', minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: T.size.sm, fontWeight: T.weight.semibold, color: P.text }}>{n.label}</p>
                <p style={{ margin: '6px 0 0', fontSize: isMobile ? T.size.lg : T.size.stat, fontWeight: T.weight.bold, color: P.text, lineHeight: 1 }}>{num(data.totals[n.key].views)}</p>
                <p style={{ margin: '3px 0 0', fontSize: T.size.xs, color: P.textMuted }}>{t('sellerSocial.stats.views')}</p>
                <p style={{ margin: '8px 0 0', fontSize: T.size.sm, color: P.textSec }}>{num(data.totals[n.key].likes)} {t('sellerSocial.stats.likes')}</p>
                {extras(data.totals[n.key]).map(([m, text]) => (
                  <p key={m} style={{ margin: '2px 0 0', fontSize: T.size.sm, color: P.textSec }}>{text}</p>
                ))}
              </div>
            ))}
          </div>

          <div style={{ marginTop: 6 }}>
            {shown.map((p, i) => (
              <div key={p.post_id} style={{ padding: '12px 0 2px', borderTop: i ? `1px solid ${P.line}` : 'none' }}>
                <button type="button" className="ps-row" disabled={!more(p)} aria-expanded={more(p) ? open === p.post_id : undefined} onClick={() => setOpen((v) => (v === p.post_id ? '' : p.post_id))}
                  style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, width: '100%', padding: 0, border: 'none', background: 'transparent', textAlign: 'left', fontFamily: 'inherit', color: 'inherit', cursor: more(p) ? 'pointer' : 'default' }}>
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: T.size.base, color: P.text }}>
                    {byId.get(p.slug) || p.title} <span style={{ color: P.textMuted, fontSize: T.size.sm }}>{day(p.when)}</span>
                  </span>
                  <span style={{ flexShrink: 0, fontSize: T.size.sm, color: P.textSec }}>
                    <b style={{ color: P.text, fontSize: T.size.base }}>{num(p.views)}</b> {t('sellerSocial.stats.views')}
                  </span>
                  {more(p) && <ChevronDown size={14} aria-hidden style={{ flexShrink: 0, alignSelf: 'center', color: P.textMuted, transform: open === p.post_id ? 'rotate(180deg)' : 'none' }} />}
                </button>
                {/* Bar length = this post against the most viewed one; colours = where the views were. */}
                <div className="ps-bar" style={{ display: 'flex', gap: 2, height: 7, margin: '7px 0 6px' }}>
                  {NETS.filter((n) => p.nets[n.key]?.views > 0).map((n) => (
                    <span key={n.key} style={{ width: `${(p.nets[n.key].views / most) * 100}%`, minWidth: 4, boxSizing: 'border-box', background: n.fill, border: `1px solid ${n.edge}`, borderRadius: 2 }} />
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 12, rowGap: 4, fontSize: T.size.sm, color: P.textMuted }}>
                  {NETS.filter((n) => p.nets[n.key]).map((n) => (
                    <span key={n.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <span style={swatch(n)} />{n.label} {num(p.nets[n.key].views)} · {num(p.nets[n.key].likes)} {t('sellerSocial.stats.likes')}
                    </span>
                  ))}
                </div>
                {open === p.post_id && NETS.filter((n) => extras(p.nets[n.key]).length).map((n) => (
                  <p key={n.key} style={{ margin: '6px 0 0', fontSize: T.size.sm, color: P.textSec, lineHeight: 1.5 }}>
                    {n.label}: {extras(p.nets[n.key]).map(([, text]) => text).join(' · ')}
                  </p>
                ))}
              </div>
            ))}
          </div>
          {posts.length > TOP && (
            <button type="button" onClick={() => setAll((v) => !v)} style={{ ...plainBtn, width: '100%', marginTop: 12 }}>
              {all ? t('sellerSocial.stats.showLess') : t('sellerSocial.stats.showAll', { count: posts.length })}
            </button>
          )}
        </>
      )}
    </div>
  );
}
