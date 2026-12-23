// "Ulasan Google" card inside Settings > Media sosial (GOOGLE-REVIEWS, 2026-12-23).
//
// What it is: a seller connects their own Google Business Profile and chooses whether its reviews
// show on their seller page. Off until they turn it on. They cannot pick which reviews show.
// Shown by: SellerSocialSettings.jsx (Salesman Premium Settings, key "socials").
// Talks to: edge function `zernio-seller` (reviews_status, reviews_sync, disconnect) and the DB
// function set_seller_google_reviews() (migration 20270102a). Connecting uses the parent's
// connect('googlebusiness'). Until the function and migration are live, nothing renders.
// The public side: src/components/reviews/GoogleReviews.jsx.
//
// Look: premiumDark tokens, no tint, no pill, no badge; the long explanation sits behind the "i".
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { premiumDark as P } from '../../theme/tokens';
import InfoHint from '../ui/InfoHint';
import { callSeller, explainSeller } from './sellerZernioApi';

const font = 'var(--xd-font-body, Outfit, system-ui, sans-serif)';
const btn = { height: 36, padding: '0 14px', borderRadius: 10, border: `1px solid ${P.line}`, background: 'transparent', color: P.textSec, fontSize: 12.5, fontWeight: 600, fontFamily: font, cursor: 'pointer', whiteSpace: 'nowrap' };
const red = { ...btn, border: 'none', background: P.accent, color: P.onAccent };
const row = { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 12, paddingTop: 12, borderTop: `1px solid ${P.line}` };

export default function GoogleReviewsCard({ busy, onConnect }) {
  const { t } = useTranslation();
  const [g, setG] = useState(null); // null = loading or not available yet
  const [working, setWorking] = useState(false);
  const [ask, setAsk] = useState(false);
  const [note, setNote] = useState('');

  const load = useCallback(async (action = 'reviews_status') => {
    const { data, err } = await callSeller({ action });
    if (err || !data?.ready) return null;
    setG(data);
    return data;
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!g) return null;

  const sync = async () => {
    setWorking(true); setNote('');
    const data = await load('reviews_sync');
    setWorking(false);
    if (!data || data.sync === 'failed' || data.sync === 'not_ready') setNote(t('sellerSocial.google.syncFailed'));
    else if (data.sync === 'too_soon') setNote(t('sellerSocial.google.tooSoon'));
  };

  const toggle = async () => {
    const next = !g.shown;
    setWorking(true); setNote('');
    const { error } = await supabase.rpc('set_seller_google_reviews', { p_on: next });
    if (error) { setWorking(false); setNote(t('sellerSocial.auto.saveFailed')); return; }
    setG({ ...g, shown: next });
    if (next) await sync(); else setWorking(false);
  };

  const disconnect = async () => {
    setWorking(true); setNote(''); setAsk(false);
    const { err } = await callSeller({ action: 'disconnect', platform: 'googlebusiness' });
    if (err) setNote(explainSeller(t, err)); else await load();
    setWorking(false);
  };

  const off = working || !!busy;
  const connected = g.connected && g.state === 'connected';

  return (
    <div style={{ padding: 18, background: P.card, borderRadius: P.radius.card }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 180 }}>
          <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: P.text }}>
            {t('sellerSocial.google.title')} <InfoHint title={t('sellerSocial.google.title')} text={t('sellerSocial.google.hint')} />
          </p>
          <p style={{ margin: '2px 0 0', fontSize: 11.5, color: connected ? P.up : g.connected ? P.accentText : P.textMuted }}>
            {connected ? t('sellerSocial.stateConnected', { name: g.name })
              : g.connected ? t('sellerSocial.stateReconnect', { name: g.name })
                : t(g.full ? 'sellerSocial.google.full' : 'sellerSocial.google.need')}
          </p>
        </div>
        {ask ? (
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={disconnect} disabled={off} style={{ ...btn, color: P.accentText }}>{t('sellerSocial.disconnectYes')}</button>
            <button type="button" onClick={() => setAsk(false)} style={btn}>{t('sellerSocial.cancel')}</button>
          </div>
        ) : connected ? (
          <button type="button" onClick={() => setAsk(true)} disabled={off} style={btn}>{t('sellerSocial.disconnect')}</button>
        ) : (
          <button type="button" className="lk-red" onClick={() => onConnect('googlebusiness')} disabled={off || g.full} style={{ ...red, opacity: g.full ? 0.5 : 1 }}>
            {busy === 'googlebusiness' ? t('sellerSocial.opening') : g.connected ? t('sellerSocial.reconnect') : t('sellerSocial.connect')}
          </button>
        )}
      </div>
      {connected && (
        <div style={row}>
          <div style={{ flex: 1, minWidth: 180 }}>
            <p style={{ margin: 0, fontSize: 13, color: P.text }}>{t('sellerSocial.google.show')}</p>
            {g.shown && g.synced_at && (
              <p style={{ margin: '2px 0 0', fontSize: 11.5, color: P.textMuted }}>
                {g.total != null && `${t('sellerSocial.google.count', { n: g.total })} · `}
                {t('sellerSocial.google.updated', { date: new Date(g.synced_at).toLocaleDateString() })}
              </p>
            )}
          </div>
          {g.shown && <button type="button" onClick={sync} disabled={off} style={btn}>{t('sellerSocial.google.refresh')}</button>}
          <button type="button" role="switch" aria-checked={g.shown} disabled={off} onClick={toggle} style={g.shown ? btn : red}>
            {t(g.shown ? 'sellerSocial.auto.turnOff' : 'sellerSocial.auto.turnOn')}
          </button>
        </div>
      )}
      {note && <p role="status" style={{ margin: '8px 0 0', fontSize: 12.5, color: P.accentText }}>{note}</p>}
    </div>
  );
}
