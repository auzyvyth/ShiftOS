// "Siar automatik" card inside Settings > Media sosial (SELLER-SOCIAL step 2, 2026-12-22).
//
// What it is: one switch that lets the seller's cars post themselves to their OWN connected
// Facebook Page and Instagram: when a car goes live and when its price goes down. Part of the Pro
// plan for recon and used sellers (docs/PRO.md). TikTok is never automatic: with TikTok ticked the seller gets a
// "ready for TikTok" alert and posts it by hand. Sold cars: the Facebook post is taken down, however old.
// A post that did not reach every network shows as partly failed or failed, with the network's name.
// Facebook and Instagram each offer a normal post and a Story, one or both (owner, 2026-12-22);
// a Story is saved as "facebook_story" / "instagram_story" in the same platforms list.
// Shown by: SellerSocialSettings.jsx (Salesman Premium Settings, key "socials").
// Reads: public.seller_autopost_settings (own row, RLS) and public.seller_social_queue (own rows).
// Writes: only through set_seller_autopost() (migration 20261228a). Before that migration is
// applied the read fails and this card renders nothing.
// The posting itself happens on the server: trg_seller_social_queue -> cron -> zernio-seller sweep.
//
// Look: premiumDark tokens, no tint, no pill, no badge; a picked choice has a red border.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { premiumDark as P } from '../../theme/tokens';

const font = 'var(--xd-font-body, Outfit, system-ui, sans-serif)';
// [saved value, network, format]; format null = TikTok (hand-post alert only)
const NETS = [
  ['facebook', 'facebook', 'feed'], ['facebook_story', 'facebook', 'story'],
  ['instagram', 'instagram', 'feed'], ['instagram_story', 'instagram', 'story'],
  ['tiktok', 'tiktok', null],
];
const RULES = [['post_new', 'ruleNew'], ['post_price', 'rulePrice']];

export default function AutoPostCard({ userId, accounts }) {
  const { t } = useTranslation();
  const [row, setRow] = useState(undefined); // undefined = loading, null = not available yet
  const [queue, setQueue] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (!userId) return undefined;
    let dead = false;
    (async () => {
      const s = await supabase.from('seller_autopost_settings').select('*').eq('seller_id', userId).maybeSingle();
      if (dead) return;
      if (s.error) { setRow(null); return; } // migration not applied yet
      setRow(s.data || { enabled: false, platforms: ['facebook', 'instagram'], post_new: true, post_price: true });
      const q = await supabase.from('seller_social_queue').select('id, kind, status, error, created_at, listing_id')
        .eq('seller_id', userId).order('created_at', { ascending: false }).limit(5);
      if (!dead && !q.error) setQueue(q.data || []);
    })();
    return () => { dead = true; };
  }, [userId]);

  if (!row) return null;

  const save = async (next) => {
    const prev = row;
    setRow(next); setSaving(true); setMsg(null);
    const { error } = await supabase.rpc('set_seller_autopost', {
      p_enabled: next.enabled, p_platforms: next.platforms, p_new: next.post_new, p_price: next.post_price,
    });
    setSaving(false);
    if (error) { setRow(prev); setMsg({ bad: true, text: t('sellerSocial.auto.saveFailed') }); return; }
    setMsg({ bad: false, text: t('sellerSocial.auto.saved') });
  };

  const connected = new Set((accounts || []).filter((a) => a.state === 'connected').map((a) => a.platform));
  const card = { padding: 18, background: P.card, borderRadius: P.radius.card };
  const choice = (on, disabled) => ({
    display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 12px', marginTop: 6, borderRadius: 10,
    background: 'transparent', border: `1px solid ${on ? P.accent : P.line}`, color: disabled ? P.textMuted : P.text,
    fontSize: 13, fontFamily: font, textAlign: 'left', cursor: disabled ? 'default' : 'pointer',
  });
  const box = (on) => ({ width: 16, height: 16, borderRadius: 4, flexShrink: 0, border: `1.5px solid ${on ? P.accent : P.textMuted}`,
    background: on ? P.accent : 'transparent' });

  return (
    <div style={card}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: P.text }}>{t('sellerSocial.auto.title')}</p>
          <p style={{ margin: '2px 0 0', fontSize: 11.5, color: row.enabled ? P.up : P.textMuted }}>
            {row.enabled ? t('sellerSocial.auto.on') : t('sellerSocial.auto.off')}
          </p>
        </div>
        <button type="button" role="switch" aria-checked={row.enabled} disabled={saving}
          onClick={() => save({ ...row, enabled: !row.enabled })}
          style={{ height: 36, padding: '0 14px', borderRadius: 10, fontSize: 12.5, fontWeight: 600, fontFamily: font, cursor: 'pointer',
            border: row.enabled ? `1px solid ${P.line}` : 'none', background: row.enabled ? 'transparent' : P.accent, color: row.enabled ? P.textSec : P.onAccent }}>
          {row.enabled ? t('sellerSocial.auto.turnOff') : t('sellerSocial.auto.turnOn')}
        </button>
      </div>
      <p style={{ margin: '10px 0 4px', fontSize: 11.5, color: P.textMuted, lineHeight: 1.6 }}>{t('sellerSocial.auto.intro')}</p>

      <p style={{ margin: '12px 0 0', fontSize: 11.5, color: P.textMuted }}>{t('sellerSocial.auto.where')}</p>
      {NETS.map(([val, net, fmt]) => {
        const on = row.platforms.includes(val);
        const off = !connected.has(net);
        return (
          <button key={val} type="button" disabled={saving || off} aria-pressed={on}
            onClick={() => save({ ...row, platforms: on ? row.platforms.filter((x) => x !== val) : [...row.platforms, val] })}
            style={choice(on && !off, off)}>
            <span style={box(on && !off)} />
            <span style={{ flex: 1 }}>{t(`sellerSocial.net.${net}`)}{fmt ? `: ${t(`sellerSocial.format.${fmt}`)}` : ''}</span>
            <span style={{ fontSize: 11.5, color: P.textMuted }}>{off ? t('sellerSocial.auto.notConnected') : net === 'tiktok' ? t('sellerSocial.auto.tiktokAlert') : ''}</span>
          </button>
        );
      })}
      {(row.platforms.includes('facebook_story') || row.platforms.includes('instagram_story')) && (
        <p style={{ margin: '8px 0 0', fontSize: 11.5, color: P.textMuted, lineHeight: 1.6 }}>{t('sellerSocial.format.storyNote')}</p>
      )}

      <p style={{ margin: '12px 0 0', fontSize: 11.5, color: P.textMuted }}>{t('sellerSocial.auto.when')}</p>
      {RULES.map(([key, label]) => (
        <button key={key} type="button" disabled={saving} aria-pressed={!!row[key]} onClick={() => save({ ...row, [key]: !row[key] })} style={choice(!!row[key], false)}>
          <span style={box(!!row[key])} />
          <span style={{ flex: 1 }}>{t(`sellerSocial.auto.${label}`)}</span>
        </button>
      ))}
      <p style={{ margin: '10px 0 0', fontSize: 11.5, color: P.textMuted, lineHeight: 1.6 }}>{t('sellerSocial.auto.limits')}</p>
      {msg && <p role="status" style={{ margin: '8px 0 0', fontSize: 12.5, color: msg.bad ? P.accentText : P.up }}>{msg.text}</p>}

      {queue.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <p style={{ margin: 0, fontSize: 11.5, color: P.textMuted }}>{t('sellerSocial.auto.lately')}</p>
          {queue.map((q) => {
            // 'partial:Instagram' / 'platform_failed:Facebook,Instagram' (_shared/postFailures.js).
            const [word, nets] = String(q.error || '').split(':');
            const why = q.status === 'failed' && nets ? nets.split(',').join(', ')
              : q.status === 'skipped' || word === 'takedown_failed' ? (word ? t(`sellerSocial.auto.why.${word}`, { defaultValue: word }) : '') : '';
            return (
              <p key={q.id} style={{ margin: '6px 0 0', fontSize: 12.5, color: P.textSec }}>
                {t(`sellerSocial.auto.kind.${q.kind}`)}: <span style={{ color: q.status === 'sent' ? P.up : q.status === 'failed' ? P.accentText : P.textSec }}>
                  {t(`sellerSocial.auto.status.${q.status === 'failed' && word === 'partial' ? 'partial' : q.status}`)}</span>
                {why ? ` (${why})` : ''}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}
