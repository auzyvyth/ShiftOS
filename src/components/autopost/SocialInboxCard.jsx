// "Soalan pembeli masuk ke Lead" card inside Settings > Media sosial (SOCIAL-INBOX, 2026-12-23).
//
// What it is: the switch for "a comment or DM with a buying word lands in Leads". OFF until the
// seller turns it on, because it lets Drevo read messages (and, once someone is a lead, show their
// conversation in the normal chat screen: components/chat/social/). One short line stays on screen while it is
// off; the full text (what is kept, what is not, what Zernio can see) is behind the "i" circle.
// Shown by: SellerSocialSettings.jsx (Salesman Premium Settings, key "socials").
// Reads: seller_autopost_settings (own row, RLS). Writes: only set_seller_social_inbox()
// (migration 20261231a). Before that migration is applied there is no column and nothing renders.
// The work happens on the server: zernio-webhook + _shared/socialInbox.js.
// An account connected for posting only (dm === false) gets the same "allow" button as
// CommentDmCard.jsx; it is shown here only when that card is not already showing it.
//
// Look: premiumDark tokens, no tint, no pill, no badge.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { premiumDark as P } from '../../theme/tokens';
import InfoHint from '../ui/InfoHint';

const font = 'var(--xd-font-body, Outfit, system-ui, sans-serif)';
const NETS = ['facebook', 'instagram'];

export default function SocialInboxCard({ userId, accounts, busy, onGrant }) {
  const { t } = useTranslation();
  const [row, setRow] = useState(null); // null = loading or not available yet
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!userId) return undefined;
    let dead = false;
    (async () => {
      // select('*'): this card must not fail when only one of the two comment columns exists yet.
      const { data, error } = await supabase.from('seller_autopost_settings').select('*').eq('seller_id', userId).maybeSingle();
      if (dead || error) return;
      if (data) { if ('social_inbox' in data) setRow(data); return; }
      // No settings row yet: ask for the column alone to see whether the migration has run.
      const probe = await supabase.from('seller_autopost_settings').select('social_inbox').eq('seller_id', userId).maybeSingle();
      if (!dead && !probe.error) setRow({ social_inbox: false });
    })();
    return () => { dead = true; };
  }, [userId]);

  if (!row) return null;
  const on = row.social_inbox === true;

  const toggle = async () => {
    const next = !on;
    setRow({ ...row, social_inbox: next }); setSaving(true); setFailed(false);
    const { error } = await supabase.rpc('set_seller_social_inbox', { p_on: next });
    setSaving(false);
    if (error) { setRow({ ...row, social_inbox: on }); setFailed(true); }
  };

  // CommentDmCard shows the button when its switch exists and is on (default on).
  const otherShowsIt = 'comment_dm' in row && row.comment_dm !== false;
  const needsGrant = otherShowsIt ? [] : (accounts || []).filter((a) => NETS.includes(a.platform) && a.state === 'connected' && a.dm === false);
  const button = { height: 36, padding: '0 14px', borderRadius: 10, fontSize: 12.5, fontWeight: 600, fontFamily: font, cursor: 'pointer' };
  const plain = { ...button, border: `1px solid ${P.line}`, background: 'transparent', color: P.textSec };

  return (
    <div style={{ padding: 18, background: P.card, borderRadius: P.radius.card }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: P.text }}>{t('sellerSocial.inbox.title')}<InfoHint text={t('sellerSocial.inbox.intro')} /></p>
          <p style={{ margin: '2px 0 0', fontSize: 11.5, color: on ? P.up : P.textMuted }}>{t(on ? 'sellerSocial.inbox.on' : 'sellerSocial.inbox.off')}</p>
        </div>
        <button type="button" role="switch" aria-checked={on} disabled={saving} onClick={toggle}
          style={on ? plain : { ...button, border: 'none', background: P.accent, color: P.onAccent }}>
          {t(on ? 'sellerSocial.auto.turnOff' : 'sellerSocial.auto.turnOn')}
        </button>
      </div>
      {!on && <p style={{ margin: '10px 0 0', fontSize: 11.5, color: P.textMuted }}>{t('sellerSocial.inbox.consent')}</p>}
      {on && needsGrant.map((a) => (
        <div key={a.platform} style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
          <p style={{ flex: 1, minWidth: 180, margin: 0, fontSize: 12, color: P.accentText, lineHeight: 1.5 }}>
            {t('sellerSocial.inbox.needsGrant', { name: t(`sellerSocial.net.${a.platform}`) })}
          </p>
          <button type="button" disabled={!!busy} onClick={() => onGrant(a.platform)} style={plain}>{t('sellerSocial.commentDm.grant')}</button>
        </div>
      ))}
      {failed && <p role="status" style={{ margin: '8px 0 0', fontSize: 12.5, color: P.accentText }}>{t('sellerSocial.auto.saveFailed')}</p>}
    </div>
  );
}
