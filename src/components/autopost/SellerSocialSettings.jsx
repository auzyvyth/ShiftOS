// Settings > Media sosial in Salesman Premium (SELLER-SOCIAL step 1, 2026-12-22).
//
// What it is: where a seller connects their OWN Facebook Page, Instagram (business or creator)
// and TikTok, and sees the posts they sent from Drevo in the last 30 days.
// Shown by: src/pages/SalesmanPremium.jsx, Settings section key "socials", only when the
// `zernio-seller` edge function says this login is allowed (`useSellerSocial`).
// Also shows CommentDmCard.jsx (comment on a post -> DM with the car link) and SocialInboxCard.jsx
// (comments / DMs with a buying word -> Leads).
// Talks to: edge function `zernio-seller` (status, connect, disconnect, recent, takedown) through
// sellerZernioApi.js. Connect opens Zernio's hosted sign-in, then the platform's own login page;
// it comes back to /salesman-premium/socials?social=<platform>&connected=... (or &error=...).
// Zernio holds the connection, we hold nothing. The "Siar automatik" card (AutoPostCard.jsx) reads
// seller_autopost_settings / seller_social_queue (migration 20261228a).
//
// Look: the panel's premiumDark tokens; no tint, no pill, no badge. A state is a coloured WORD.
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { premiumDark as P } from '../../theme/tokens';
import { callSeller, explainSeller, SOCIAL_PLATFORMS } from './sellerZernioApi';
import AutoPostCard from './AutoPostCard';
import PostDesignCard from './PostDesignCard';
import CommentDmCard from './CommentDmCard';
import SocialInboxCard from './SocialInboxCard';
import GoogleReviewsCard from './GoogleReviewsCard';

const font = 'var(--xd-font-body, Outfit, system-ui, sans-serif)';
const card = { padding: 18, background: P.card, borderRadius: P.radius.card };
const btn = { height: 36, padding: '0 14px', borderRadius: 10, border: `1px solid ${P.line}`, background: 'transparent', color: P.text, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: font, whiteSpace: 'nowrap' };
const redBtn = { ...btn, border: 'none', background: P.accent, color: P.onAccent };

// The words the seller reads after Zernio sends them back (?social=facebook&connected=... / &error=...).
function readReturn() {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search);
  const platform = q.get('social');
  // googlebusiness is not a posting network: GoogleReviewsCard.jsx connects it for reviews only.
  if (!platform || ![...SOCIAL_PLATFORMS, 'googlebusiness'].includes(platform)) return null;
  const out = { platform, ok: !!q.get('connected') && !q.get('error'), error: q.get('error') || '' };
  // Clean the address so a refresh does not show the message again.
  ['social', 'connected', 'profileId', 'accountId', 'username', 'error', 'platform', 'error_message', 'is_user_fixable',
    'reason', 'dashboard_url', 'missing_scopes', 'missing_permissions', 'granted_permissions', 'error_reason', 'request_id', 'stage', 'accountNotice', 'billingNotice']
    .forEach((k) => q.delete(k));
  const rest = q.toString();
  window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : ''));
  return out;
}

export default function SellerSocialSettings({ access, reload, userId }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState('');
  const [ask, setAsk] = useState('');        // platform waiting for "Putuskan?" confirm
  const [note, setNote] = useState(null);    // { tone: 'good' | 'bad', text }
  const [posts, setPosts] = useState(null);

  useEffect(() => {
    const back = readReturn();
    if (!back) return;
    const name = t(`sellerSocial.net.${back.platform}`);
    if (back.ok) setNote({ tone: 'good', text: t('sellerSocial.connectedOk', { name }) });
    else if (back.error === 'no_facebook_pages') setNote({ tone: 'bad', text: t('sellerSocial.noPages') });
    else setNote({ tone: 'bad', text: t('sellerSocial.connectFailed', { name }) });
    reload();
  }, [reload, t]);

  const loadPosts = useCallback(async () => {
    const { data, err } = await callSeller({ action: 'recent' });
    setPosts(err ? [] : data.posts || []);
  }, []);
  useEffect(() => { loadPosts(); }, [loadPosts]);

  const byPlatform = Object.fromEntries((access?.accounts || []).map((a) => [a.platform, a]));

  // grant: sign in again on a connected account to allow comment replies (COMMENT-DM).
  const connect = async (platform, grant = false) => {
    setBusy(platform); setNote(null);
    const { data, err } = await callSeller({ action: 'connect', platform, grant, return_to: '/salesman-premium/socials' });
    if (err) { setBusy(''); setNote({ tone: 'bad', text: explainSeller(t, err) }); return; }
    if (data.reconnected) { setBusy(''); reload(); return; }
    // Zernio's hosted sign-in, then Facebook's / TikTok's own page. Same tab, so it comes back here.
    window.location.assign(data.auth_url);
  };

  const disconnect = async (platform) => {
    setBusy(platform); setNote(null); setAsk('');
    const { err } = await callSeller({ action: 'disconnect', platform });
    setBusy('');
    if (err) { setNote({ tone: 'bad', text: explainSeller(t, err) }); return; }
    setNote({ tone: 'good', text: t('sellerSocial.disconnectedOk', { name: t(`sellerSocial.net.${platform}`) }) });
    reload();
  };

  const takeDown = async (post) => {
    setBusy(post.post_id); setNote(null);
    const { err } = await callSeller({ action: 'takedown', post_id: post.post_id });
    setBusy('');
    if (err) { setNote({ tone: 'bad', text: explainSeller(t, err) }); return; }
    loadPosts();
  };

  return (
    <>
      <div style={card}>
        <p style={{ margin: '0 0 6px', fontSize: 12.5, color: P.textSec, lineHeight: 1.6 }}>{t('sellerSocial.intro')}</p>
        <p style={{ margin: '0 0 14px', fontSize: 11.5, color: P.textMuted, lineHeight: 1.6 }}>{t('sellerSocial.noPassword')}</p>
        {access?.account_limit > 0 && (
          <p style={{ margin: '0 0 10px', fontSize: 11.5, color: P.textSec }}>
            {access.pro_until
              ? t('sellerSocial.pro.planLine', { date: new Date(access.pro_until).toLocaleDateString(), n: access.account_limit })
              : t('sellerSocial.pro.testLine', { n: access.account_limit })}
          </p>
        )}
        {SOCIAL_PLATFORMS.map((pf, i) => {
          const acc = byPlatform[pf];
          const state = acc?.state;
          return (
            <div key={pf} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderTop: i ? `1px solid ${P.line}` : 'none', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 180 }}>
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: P.text }}>{t(`sellerSocial.net.${pf}`)}</p>
                <p style={{ margin: '2px 0 0', fontSize: 11.5, lineHeight: 1.5, color: state === 'reconnect' ? P.accentText : state ? P.up : P.textMuted }}>
                  {state === 'reconnect' ? t('sellerSocial.stateReconnect', { name: acc.name })
                    : state ? t('sellerSocial.stateConnected', { name: acc.name })
                      : t(`sellerSocial.hint.${pf}`)}
                </p>
              </div>
              {ask === pf ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" onClick={() => disconnect(pf)} disabled={!!busy} style={{ ...btn, color: P.accentText }}>{t('sellerSocial.disconnectYes')}</button>
                  <button type="button" onClick={() => setAsk('')} style={btn}>{t('sellerSocial.cancel')}</button>
                </div>
              ) : state === 'connected' ? (
                <button type="button" onClick={() => setAsk(pf)} disabled={!!busy} style={{ ...btn, color: P.textSec }}>{t('sellerSocial.disconnect')}</button>
              ) : (
                <button type="button" className="lk-red" onClick={() => connect(pf)} disabled={!!busy} style={{ ...redBtn, opacity: busy && busy !== pf ? 0.5 : 1 }}>
                  {busy === pf ? t('sellerSocial.opening') : state === 'reconnect' ? t('sellerSocial.reconnect') : t('sellerSocial.connect')}
                </button>
              )}
            </div>
          );
        })}
        {note && (
          <p role="status" style={{ margin: '10px 0 0', fontSize: 12.5, lineHeight: 1.5, color: note.tone === 'good' ? P.up : P.accentText }}>{note.text}</p>
        )}
      </div>

      {/* Step 2: posting by itself (renders nothing until migration 20261228a is applied). */}
      <AutoPostCard userId={userId} accounts={access?.accounts} />

      {/* A comment on a post gets the car link by DM (renders nothing until migration 20261230a). */}
      <CommentDmCard userId={userId} accounts={access?.accounts} busy={busy} onGrant={(pf) => connect(pf, true)} />

      {/* Comments and DMs with a buying word land in Leads (renders nothing until migration 20261231a). */}
      <SocialInboxCard userId={userId} accounts={access?.accounts} busy={busy} onGrant={(pf) => connect(pf, true)} />

      {/* Google Business Profile reviews on the seller page (renders nothing until migration 20270102a). */}
      <GoogleReviewsCard busy={busy} onConnect={connect} />

      {/* The saved post design (renders nothing until migration 20261229a is applied). */}
      <PostDesignCard userId={userId} />

      <div style={card}>
        <p style={{ margin: '0 0 4px', fontSize: 13.5, fontWeight: 600, color: P.text }}>{t('sellerSocial.recentTitle')}</p>
        <p style={{ margin: '0 0 10px', fontSize: 11.5, color: P.textMuted, lineHeight: 1.6 }}>{t('sellerSocial.recentHint')}</p>
        {posts === null ? (
          <p style={{ margin: 0, fontSize: 12.5, color: P.textMuted }}>{t('sellerSocial.loading')}</p>
        ) : posts.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12.5, color: P.textMuted }}>{t('sellerSocial.recentNone')}</p>
        ) : posts.map((p, i) => (
          <div key={p.post_id} style={{ padding: '10px 0', borderTop: i ? `1px solid ${P.line}` : 'none' }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: P.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.title}</p>
            <p style={{ margin: '2px 0 6px', fontSize: 11.5, color: P.textMuted }}>{p.when ? new Date(p.when).toLocaleString() : ''}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {(p.platforms || []).map((x) => {
                const s = String(x.status || '').toLowerCase();
                const color = s === 'published' ? P.up : ['failed', 'error'].includes(s) ? P.accentText : P.textSec;
                return (
                  <span key={x.platform} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <span style={{ color: P.textSec }}>{t(`sellerSocial.net.${x.platform}`, { defaultValue: x.platform })}:</span>
                    <span style={{ color }}>{t(`sellerSocial.postState.${s}`, { defaultValue: s })}</span>
                    {x.url && <a href={x.url} target="_blank" rel="noopener noreferrer" style={{ color: P.text, display: 'inline-flex' }} aria-label={t('sellerSocial.open')}><ExternalLink size={12} /></a>}
                    {x.platform === 'facebook' && s === 'published' && (
                      <button type="button" onClick={() => takeDown(p)} disabled={!!busy} style={{ ...btn, height: 28, padding: '0 10px', fontSize: 11.5, color: P.textSec }}>
                        {busy === p.post_id ? t('sellerSocial.working') : t('sellerSocial.takeDown')}
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
