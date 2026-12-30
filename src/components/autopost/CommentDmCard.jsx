// "Balas komen secara automatik" card inside Settings > Media sosial (COMMENT-DM, 2026-12-23).
//
// What it is: the switch for "a buyer comments HARGA / LOAN / MINAT / INFO on a car post and gets
// the car link by DM". Facebook Page and Instagram only. On unless the seller turns it off.
// Shown by: SellerSocialSettings.jsx (Salesman Premium Settings, key "socials").
// Reads: seller_autopost_settings.comment_dm (own row, RLS). Writes: only set_seller_comment_dm()
// (migration 20261230a). Before that migration is applied the read fails and nothing renders.
// The work happens on the server: zernio-seller/comments.ts.
// DmLog.jsx under it shows whether each DM went (DM-LOG), once the deployed function says `dm_log`.
// An account connected for posting only (dm === false) gets a button to sign in again and allow
// comments and messages: onGrant -> `zernio-seller` connect {grant:true}.
//
// Look: premiumDark tokens, no tint, no pill, no badge.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { premiumDark as P } from '../../theme/tokens';
import DmLog from './DmLog';

const font = 'var(--xd-font-body, Outfit, system-ui, sans-serif)';
const NETS = ['facebook', 'instagram'];

export default function CommentDmCard({ userId, accounts, busy, onGrant, canLog }) {
  const { t } = useTranslation();
  const [on, setOn] = useState(undefined); // undefined = loading, null = not available yet
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!userId) return undefined;
    let dead = false;
    (async () => {
      const { data, error } = await supabase.from('seller_autopost_settings').select('comment_dm').eq('seller_id', userId).maybeSingle();
      if (!dead) setOn(error ? null : data?.comment_dm !== false);
    })();
    return () => { dead = true; };
  }, [userId]);

  if (on === undefined || on === null) return null;

  const toggle = async () => {
    const next = !on;
    setOn(next); setSaving(true); setFailed(false);
    const { error } = await supabase.rpc('set_seller_comment_dm', { p_on: next });
    setSaving(false);
    if (error) { setOn(!next); setFailed(true); }
  };

  const needsGrant = (accounts || []).filter((a) => NETS.includes(a.platform) && a.state === 'connected' && a.dm === false);
  const button = { height: 36, padding: '0 14px', borderRadius: 10, fontSize: 12.5, fontWeight: 600, fontFamily: font, cursor: 'pointer' };
  const plain = { ...button, border: `1px solid ${P.line}`, background: 'transparent', color: P.textSec };

  return (
    <div style={{ padding: 18, background: P.card, borderRadius: P.radius.card }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: P.text }}>{t('sellerSocial.commentDm.title')}</p>
          <p style={{ margin: '2px 0 0', fontSize: 11.5, color: on ? P.up : P.textMuted }}>{t(on ? 'sellerSocial.commentDm.on' : 'sellerSocial.commentDm.off')}</p>
        </div>
        <button type="button" role="switch" aria-checked={on} disabled={saving} onClick={toggle}
          style={on ? plain : { ...button, border: 'none', background: P.accent, color: P.onAccent }}>
          {t(on ? 'sellerSocial.auto.turnOff' : 'sellerSocial.auto.turnOn')}
        </button>
      </div>
      <p style={{ margin: '10px 0 0', fontSize: 11.5, color: P.textMuted, lineHeight: 1.6 }}>{t('sellerSocial.commentDm.intro')}</p>
      {on && needsGrant.map((a) => (
        <div key={a.platform} style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
          <p style={{ flex: 1, minWidth: 180, margin: 0, fontSize: 12, color: P.accentText, lineHeight: 1.5 }}>
            {t('sellerSocial.commentDm.needsGrant', { name: t(`sellerSocial.net.${a.platform}`) })}
          </p>
          <button type="button" disabled={!!busy} onClick={() => onGrant(a.platform)} style={plain}>{t('sellerSocial.commentDm.grant')}</button>
        </div>
      ))}
      {canLog && <DmLog buttonStyle={plain} />}
      {failed && <p role="status" style={{ margin: '8px 0 0', fontSize: 12.5, color: P.accentText }}>{t('sellerSocial.auto.saveFailed')}</p>}
    </div>
  );
}
