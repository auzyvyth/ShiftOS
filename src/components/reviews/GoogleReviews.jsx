// A seller's Google reviews on their seller page (GOOGLE-REVIEWS, 2026-12-23), under Drevo's own
// buyer reviews (ReviewsSection.jsx), so the cars stay first.
// Shown by: src/pages/SalesmanProfilePage.jsx (reviewsSec).
// Reads: get_seller_google_reviews() (migration 20270102a), which answers only when the seller turned
// it on and the copy is under 30 days old. Before that migration it errors and nothing renders.
// Rules: Google's words as sent, every rating, named as Google's, never mixed into Drevo's average.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Star } from 'lucide-react';
import { publicClient } from '../../supabaseClient';
import { safeGoogleUrl } from '../../../supabase/functions/_shared/googleReviews.js';
import InfoHint from '../ui/InfoHint';

const STAR = '#f59e0b';
const FIRST = 3;
const fmtDate = (d) => {
  const x = new Date(d);
  return d && !Number.isNaN(x.getTime()) ? x.toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};
const Stars = ({ value, size = 12 }) => (
  <span role="img" aria-label={`${value}/5`} style={{ display: 'inline-flex', gap: 1 }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star key={n} size={size} fill={n <= value ? STAR : 'none'} strokeWidth={2} style={{ color: n <= value ? STAR : 'rgba(148,163,184,0.45)' }} />
    ))}
  </span>
);

function Review({ r, th, t }) {
  const [open, setOpen] = useState(false);
  const long = (r.body || '').length > 220;
  const text = { fontSize: 13, color: th.textSec, lineHeight: 1.7, margin: 0, whiteSpace: 'pre-line', wordBreak: 'break-word' };
  return (
    <div style={{ borderTop: `1px solid ${th.borderSec || th.border}`, paddingTop: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: th.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
          <Stars value={r.rating} />
        </div>
        <span style={{ fontSize: 11, color: th.textMuted, flexShrink: 0 }}>{fmtDate(r.at)}</span>
      </div>
      {r.body && (
        <p style={long && !open ? { ...text, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : text}>{r.body}</p>
      )}
      {long && !open && (
        <button type="button" onClick={() => setOpen(true)} style={{ background: 'none', border: 'none', padding: '6px 0', cursor: 'pointer', fontSize: 12, fontWeight: 700, color: th.textSec }}>{t('rv.google.readMore')}</button>
      )}
      {r.reply && <p style={{ ...text, marginTop: 8, paddingLeft: 14 }}><b style={{ color: th.text }}>{t('rv.google.reply')}: </b>{r.reply}</p>}
    </div>
  );
}

export default function GoogleReviews({ sellerId, th, preview = null }) {
  const { t } = useTranslation();
  const [data, setData] = useState(preview);
  const [all, setAll] = useState(false);

  useEffect(() => {
    if (preview || !sellerId) return undefined;
    let dead = false;
    publicClient.rpc('get_seller_google_reviews', { p_seller: sellerId })
      .then(({ data: d, error }) => { if (!dead) setData(error ? null : d); });
    return () => { dead = true; };
  }, [sellerId, preview]);

  const list = data?.reviews || [];
  if (!list.length) return null;
  // The reviews' own links point at Google; the first one that passes the check is "see on Google".
  const link = list.map((r) => safeGoogleUrl(r.url)).find(Boolean);
  const more = { background: 'none', cursor: 'pointer', border: `1px solid ${th.border}`, borderRadius: 10, padding: '10px 16px', minHeight: 44, fontSize: 13, fontWeight: 700, color: th.textSec };

  return (
    <div style={{ marginTop: 32, paddingTop: 28, borderTop: `1px solid ${th.border}` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <p style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.18em', color: th.textMuted, fontWeight: 700, margin: 0 }}>
          {t('rv.google.title')} <InfoHint light title={t('rv.google.title')} text={t('rv.google.hint')} />
        </p>
        {data.average != null && data.total > 0 && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: '1.5rem', color: th.text, lineHeight: 1 }}>{Number(data.average).toFixed(1)}</span>
            <Stars value={Math.round(data.average)} size={15} />
            <span style={{ fontSize: 12, color: th.textMuted }}>({data.total})</span>
          </div>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {(all ? list : list.slice(0, FIRST)).map((r) => <Review key={r.id} r={r} th={th} t={t} />)}
      </div>
      {(list.length > FIRST || link) && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 16 }}>
          {!all && list.length > FIRST && <button type="button" onClick={() => setAll(true)} style={more}>{t('rv.google.showAll', { n: list.length })}</button>}
          {link && <a href={link} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, fontWeight: 700, color: th.textSec }}>{t('rv.google.onGoogle')}</a>}
        </div>
      )}
    </div>
  );
}
